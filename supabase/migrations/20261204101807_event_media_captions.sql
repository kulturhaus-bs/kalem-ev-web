alter table public.event_media
  add column title text not null default '' check (char_length(title) <= 160),
  add column description text not null default '' check (char_length(description) <= 2000);

grant update (title, description) on public.event_media to authenticated;

create function public.attach_event_media_with_details(
  target uuid, media_kind text, object_path text, media_position integer,
  media_title text, media_description text, media_alt text
) returns text language plpgsql security invoker set search_path='' as $$
declare previous text;
begin
  previous := public.attach_event_media(target,media_kind,object_path,media_position);
  update public.event_media
  set title=btrim(coalesce(media_title,'')),
      description=btrim(coalesce(media_description,'')),
      alt=btrim(coalesce(media_alt,''))
  where path=object_path and event_id=target;
  return previous;
end;
$$;
revoke all on function public.attach_event_media_with_details(uuid,text,text,integer,text,text,text) from public, anon, authenticated;
grant execute on function public.attach_event_media_with_details(uuid,text,text,integer,text,text,text) to authenticated;
