create schema if not exists kalem_push_internal;
revoke all on schema kalem_push_internal from public, anon, authenticated;
grant usage on schema kalem_push_internal to service_role;

create function kalem_push_internal.read_settings()
returns jsonb language sql stable security definer set search_path='' as $$
  select case when current_setting('role', true) = 'service_role' then
    (select jsonb_object_agg(name, decrypted_secret)
     from vault.decrypted_secrets
     where name in ('kalem_push_public_key','kalem_push_private_key','kalem_push_cron_token'))
  end
$$;
revoke all on function kalem_push_internal.read_settings() from public, anon, authenticated;
grant execute on function kalem_push_internal.read_settings() to service_role;

create function public.read_app_push_settings()
returns jsonb language sql stable security invoker set search_path='' as $$
  select kalem_push_internal.read_settings()
$$;
revoke all on function public.read_app_push_settings() from public, anon, authenticated;
grant execute on function public.read_app_push_settings() to service_role;
