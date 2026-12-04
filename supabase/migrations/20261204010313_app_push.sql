create table public.app_push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  endpoint text not null unique,
  auth text not null,
  p256dh text not null,
  lang text not null check (lang in ('de','en','tr')),
  created_at timestamptz not null default now()
);
create table public.app_push_seen (
  event_id uuid primary key references public.events(id) on delete cascade,
  first_seen timestamptz
);
create table public.app_push_jobs (
  id uuid primary key default gen_random_uuid(),
  subscription_id uuid not null references public.app_push_subscriptions(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  event_date date not null,
  kind integer not null check (kind in (0,1,3,7)),
  expires_at timestamptz not null,
  leased_until timestamptz,
  attempts integer not null default 0,
  sent_at timestamptz,
  unique (subscription_id, event_id, event_date, kind)
);
create index app_push_due on public.app_push_jobs(expires_at, leased_until) where sent_at is null;
alter table public.app_push_subscriptions enable row level security;
alter table public.app_push_seen enable row level security;
alter table public.app_push_jobs enable row level security;
revoke all on public.app_push_subscriptions, public.app_push_seen, public.app_push_jobs from public, anon, authenticated;
grant select, delete on public.app_push_subscriptions to service_role;
grant update on public.app_push_jobs to service_role;

-- Existing published events should get their scheduled reminders without an initial flood of announcements.
insert into public.app_push_seen(event_id)
select id from public.events where status='published' and deleted_at is null;

create function public.save_app_push(
  sub_endpoint text, sub_auth text, sub_key text, sub_lang text
) returns boolean language sql set search_path='' as $$
  with saved as (
    insert into public.app_push_subscriptions(endpoint,auth,p256dh,lang)
    values(sub_endpoint,sub_auth,sub_key,sub_lang)
    on conflict(endpoint) do update set p256dh=excluded.p256dh, lang=excluded.lang
    where app_push_subscriptions.auth=excluded.auth
    returning 1
  ) select exists(select 1 from saved);
$$;
grant insert, update on public.app_push_subscriptions to service_role;

create function public.claim_app_push_jobs()
returns table (job_id uuid, subscription_id uuid, endpoint text, auth text, p256dh text,
  lang text, slug text, title text, start_date date, start_time time, kind integer,
  leased_until timestamptz)
language plpgsql set search_path='' as $$
declare
  berlin_time timestamp := now() at time zone 'Europe/Berlin';
  berlin_day date := berlin_time::date;
begin
  delete from public.app_push_jobs j where j.expires_at < now() - interval '35 days';

  insert into public.app_push_seen(event_id, first_seen)
  select e.id, now() from public.events e
  where e.status='published' and e.deleted_at is null and e.start_date >= berlin_day
  on conflict do nothing;

  insert into public.app_push_jobs(subscription_id,event_id,event_date,kind,expires_at)
  select s.id,e.id,
    case when rule.kind=0 then date '1970-01-01' else e.start_date end,
    rule.kind,
    case when rule.kind=0 then seen.first_seen+interval '24 hours'
      else (berlin_day+1)::timestamp at time zone 'Europe/Berlin' end
  from public.events e
  join public.app_push_seen seen on seen.event_id=e.id
  cross join public.app_push_subscriptions s
  cross join (values(0),(1),(3),(7)) as rule(kind)
  where e.status='published' and e.deleted_at is null
    and (e.start_date + coalesce(e.start_time,time '23:59')) >= berlin_time
    and ((rule.kind=0 and seen.first_seen >= s.created_at and seen.first_seen > now()-interval '24 hours')
      or (rule.kind<>0 and berlin_time::time >= time '09:00' and e.start_date-berlin_day=rule.kind))
  on conflict do nothing;

  return query
  with due as (
    select j.id
    from public.app_push_jobs j join public.events e on e.id=j.event_id
    where j.sent_at is null and j.expires_at>now() and j.attempts<8
      and (j.leased_until is null or j.leased_until<now())
      and (j.kind=0 or j.event_date=e.start_date)
      and e.status='published' and e.deleted_at is null
      and (e.start_date + coalesce(e.start_time,time '23:59')) >= berlin_time
    order by j.expires_at, j.id
    limit 30 for update of j skip locked
  ), claimed as (
    update public.app_push_jobs j set leased_until=now()+interval '10 minutes',attempts=j.attempts+1
    from due where j.id=due.id returning j.*
  )
  select c.id,s.id,s.endpoint,s.auth,s.p256dh,s.lang,e.slug,e.title,e.start_date,e.start_time,c.kind,c.leased_until
  from claimed c join public.app_push_subscriptions s on s.id=c.subscription_id
  join public.events e on e.id=c.event_id;
end;
$$;

grant select, insert on public.app_push_seen to service_role;
grant select, insert, delete on public.app_push_jobs to service_role;
grant select on public.events to service_role;
revoke execute on function public.save_app_push(text,text,text,text), public.claim_app_push_jobs() from public, anon, authenticated;
grant execute on function public.save_app_push(text,text,text,text), public.claim_app_push_jobs() to service_role;
