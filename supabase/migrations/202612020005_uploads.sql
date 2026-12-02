-- Uploads go through the Edge Function for server-side format checks.
drop policy add_event_objects on storage.objects;
