create function public.finish_invitation(target uuid,new_role text) returns void language plpgsql security definer set search_path='' as $$
begin
 if not kalem_private.staff(true) then raise exception 'Administrator erforderlich' using errcode='42501';end if;
 insert into public.profiles(id,email,role) select id,email,new_role from auth.users where id=target;
end $$;
revoke all on function public.finish_invitation(uuid,text) from public;
grant execute on function public.finish_invitation(uuid,text) to authenticated;
