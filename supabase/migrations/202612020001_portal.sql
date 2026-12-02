create schema if not exists kalem_private;
revoke all on schema kalem_private from public;
grant usage on schema kalem_private to authenticated;

create table public.profiles (
 id uuid primary key references auth.users on delete cascade,
 email text not null, role text not null default 'editor' check(role in ('admin','editor')),
 active boolean not null default true
);
create function kalem_private.staff(admin_only boolean default false) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select from public.profiles where id=(select auth.uid()) and active and (not admin_only or role='admin'))
$$;
revoke all on function kalem_private.staff(boolean) from public;
grant execute on function kalem_private.staff(boolean) to authenticated;

create table public.events (
 id uuid primary key default gen_random_uuid(), legacy_id text unique,
 title text not null check(length(trim(title)) between 1 and 200), slug text unique not null check(slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
 summary text not null default '', description text not null default '',
 start_date date not null, end_date date, start_time time, end_time time,
 venue text not null default '', address text not null default '', category text not null default '',
 registration_url text not null default '' check(registration_url='' or registration_url ~ '^https://[^[:space:]/]+'),
 deadline date, deadline_time time, price text not null default '', contact text not null default '', sponsors text not null default '',
 status text not null default 'draft' check(status in ('draft','published','archived')),
 deleted_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 created_by uuid references auth.users, updated_by uuid references auth.users,
 check(end_date is null or end_date>=start_date),
 check(end_time is null or start_time is null or end_date>start_date or end_time>=start_time)
);
create index events_dates on public.events(status,start_date) where deleted_at is null;
create table public.event_media (
 id uuid primary key default gen_random_uuid(),event_id uuid not null references public.events on delete cascade,
 kind text not null check(kind in ('cover','gallery','documents')), path text unique not null,
 alt text not null default '', position integer not null default 0,
 check(path like 'events/'||event_id::text||'/'||kind||'/%'),
 check(path ~ '^events/[a-f0-9-]+/(cover|gallery)/[a-f0-9-]+\.(webp|jpg|jpeg|png)$' or path ~ '^events/[a-f0-9-]+/documents/[a-f0-9-]+\.pdf$')
);
create unique index one_cover on public.event_media(event_id) where kind='cover';
create table public.audit_logs (
 id bigint generated always as identity primary key, at timestamptz not null default now(),
 actor uuid, action text not null, entity text not null, record_id uuid not null
);
create function kalem_private.audit() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.audit_logs(actor,action,entity,record_id) values(auth.uid(),tg_op,tg_table_name,coalesce(new.id,old.id));
 return null;
end $$;
create trigger audit_events after insert or update or delete on public.events for each row execute function kalem_private.audit();
create trigger audit_media after insert or update or delete on public.event_media for each row execute function kalem_private.audit();
create trigger audit_profiles after insert or update or delete on public.profiles for each row execute function kalem_private.audit();

create function kalem_private.stamp() returns trigger language plpgsql set search_path='' as $$
declare base text;
begin
 if tg_op='INSERT' then
 base:=trim(both '-' from regexp_replace(replace(replace(replace(replace(lower(new.title),'ä','ae'),'ö','oe'),'ü','ue'),'ß','ss'),'[^a-z0-9]+','-','g'));
 if base='' then base:='veranstaltung'; end if;
 perform pg_advisory_xact_lock(hashtext(base));
 new.slug:=base;
 if exists(select from public.events where slug=base) then new.slug:=base||'-'||new.id::text; end if;
 new.created_at:=now(); new.created_by:=auth.uid();
 else
 new.id:=old.id; new.slug:=old.slug; new.legacy_id:=old.legacy_id; new.created_at:=old.created_at; new.created_by:=old.created_by;
 end if;
 new.updated_at:=clock_timestamp(); new.updated_by:=auth.uid(); return new;
end $$;
create trigger stamp_events before insert or update on public.events for each row execute function kalem_private.stamp();

alter table public.events enable row level security;
alter table public.profiles enable row level security;
alter table public.event_media enable row level security;
alter table public.audit_logs enable row level security;
revoke all on public.events,public.event_media,public.profiles,public.audit_logs from anon,authenticated;
grant select on public.events,public.event_media to anon,authenticated;
grant select on public.profiles,public.audit_logs to authenticated;
grant insert(title,summary,description,start_date,end_date,start_time,end_time,venue,address,category,registration_url,deadline,deadline_time,price,contact,sponsors,status),
update(title,summary,description,start_date,end_date,start_time,end_time,venue,address,category,registration_url,deadline,deadline_time,price,contact,sponsors,status) on public.events to authenticated;
grant insert(event_id,kind,path,alt,position),update(alt,position),delete on public.event_media to authenticated;
create policy public_events on public.events for select to anon,authenticated using(deleted_at is null and status in ('published','archived'));
create policy staff_events on public.events for select to authenticated using(kalem_private.staff());
create policy add_events on public.events for insert to authenticated with check(kalem_private.staff() and deleted_at is null);
create policy edit_events on public.events for update to authenticated using(kalem_private.staff() and deleted_at is null) with check(kalem_private.staff() and deleted_at is null);
create policy media_read on public.event_media for select using(exists(select from public.events e where e.id=event_id));
create policy media_manage on public.event_media for all to authenticated using(kalem_private.staff()) with check(kalem_private.staff());
create policy profile_read on public.profiles for select to authenticated using(id=auth.uid() or kalem_private.staff(true));
create policy audit_read on public.audit_logs for select to authenticated using(kalem_private.staff(true));
create function public.event_trash(target uuid, restore boolean default false) returns void language plpgsql security definer set search_path='' as $$
begin
 if not kalem_private.staff(true) then raise exception 'Administrator erforderlich' using errcode='42501'; end if;
 update public.events set deleted_at=case when restore then null else now() end where id=target;
end $$;
revoke all on function public.event_trash(uuid,boolean) from public;
grant execute on function public.event_trash(uuid,boolean) to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('event-media','event-media',false,8388608,array['image/webp','image/jpeg','image/png','application/pdf']);
create policy read_event_objects on storage.objects for select using(bucket_id='event-media' and exists(select from public.event_media m where m.path=name));
create policy staff_read_objects on storage.objects for select to authenticated using(bucket_id='event-media' and kalem_private.staff());
create policy add_event_objects on storage.objects for insert to authenticated with check(bucket_id='event-media' and kalem_private.staff()
 and exists(select from public.events e where e.id::text=split_part(name,'/',2) and e.deleted_at is null)
 and name ~ '^events/[a-f0-9-]+/((cover|gallery)/[a-f0-9-]+\.(webp|jpg|jpeg|png)|documents/[a-f0-9-]+\.pdf)$');
create policy remove_event_objects on storage.objects for delete to authenticated using(bucket_id='event-media' and kalem_private.staff());
