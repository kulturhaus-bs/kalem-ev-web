alter table public.events add column imported_at timestamptz;
create function public.admin_profile_change(target uuid,new_role text,new_active boolean)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not kalem_private.staff(true) or auth.uid()=target then raise exception 'Administrator erforderlich' using errcode='42501';end if;
 perform pg_advisory_xact_lock(64722193);
 if not kalem_private.staff(true) then raise exception 'Zugang nicht aktiv';end if;
 update public.profiles set role=new_role,active=new_active where id=target;
end $$;
revoke all on function public.admin_profile_change(uuid,text,boolean) from public;
grant execute on function public.admin_profile_change(uuid,text,boolean) to authenticated;
