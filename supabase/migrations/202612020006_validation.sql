alter table public.events add check (
 length(summary)<=4000 and length(description)<=50000 and length(venue)<=500 and length(address)<=1000 and
 length(category)<=150 and length(price)<=250 and length(contact)<=500 and length(sponsors)<=3000 and
 length(registration_url)<=2048 and (deadline_time is null or deadline is not null) and
 (end_time is null or start_time is null or coalesce(end_date,start_date)>start_date or end_time>=start_time)
);
alter table public.event_media add check(length(alt)<=1000 and position>=0);
create function public.purge_event(target uuid) returns text[] language plpgsql security definer set search_path='' as $$
declare objects text[];
begin
 if not kalem_private.staff(true) then raise exception 'Administrator erforderlich' using errcode='42501';end if;
 perform 1 from public.events where id=target and deleted_at is not null for update;
 if not found then raise exception 'Zuerst in den Papierkorb verschieben';end if;
 select array_agg(path) into objects from public.event_media where event_id=target;
 delete from public.events where id=target;
 return coalesce(objects,array[]::text[]);
end $$;
revoke all on function public.purge_event(uuid) from public;
grant execute on function public.purge_event(uuid) to authenticated;
