create function public.attach_event_media(target uuid,media_kind text,object_path text,media_position integer) returns text
language plpgsql set search_path='' as $$
declare previous text;
begin
 if not kalem_private.staff() then raise exception 'Zugang erforderlich' using errcode='42501'; end if;
 perform 1 from public.events where id=target and deleted_at is null for update;
 if not found or not exists(select from storage.objects where bucket_id='event-media' and name=object_path) then raise exception 'Datei oder Veranstaltung fehlt';end if;
 if media_kind='cover' then delete from public.event_media where event_id=target and kind='cover' returning path into previous;end if;
 insert into public.event_media(event_id,kind,path,position) values(target,media_kind,object_path,media_position);
 return previous;
end $$;
revoke all on function public.attach_event_media(uuid,text,text,integer) from public;
grant execute on function public.attach_event_media(uuid,text,text,integer) to authenticated;
