create table public.projects (
 id uuid primary key default gen_random_uuid(),
 slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
 title text not null check (length(btrim(title)) between 1 and 200),
 description text not null check (length(btrim(description)) between 1 and 16000),
 category text not null check (length(btrim(category)) between 1 and 120),
 year integer not null check (year between 1900 and 2200),
 period text not null default '' check (length(period) <= 200),
 status text not null default '' check (length(status) <= 120),
 photos jsonb not null default '[]'::jsonb
   check (jsonb_typeof(photos) = 'array' and jsonb_array_length(photos) <= 40),
 updated_at timestamptz not null default now()
);

create function kalem_private.stamp_project() returns trigger
language plpgsql set search_path = '' as $$
begin
 new.updated_at := clock_timestamp();
 return new;
end
$$;
create trigger stamp_projects before update on public.projects
for each row execute function kalem_private.stamp_project();
create trigger audit_projects after update on public.projects
for each row execute function kalem_private.audit();

alter table public.projects enable row level security;
revoke all on public.projects from public, anon, authenticated;
grant select on public.projects to anon, authenticated;
grant update (title, description, category, year, period, status, photos)
 on public.projects to authenticated;
create policy read_projects on public.projects for select to anon, authenticated using (true);
create policy edit_projects on public.projects for update to authenticated
 using ((select kalem_private.staff())) with check ((select kalem_private.staff()));

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('project-media','project-media',false,8388608,array['image/webp']);

create policy read_project_photos on storage.objects for select to anon, authenticated
 using (bucket_id = 'project-media' and exists (
   select 1 from public.projects p where p.slug = split_part(name, '/', 1)
   and p.photos @> jsonb_build_array(jsonb_build_object('path', name))
 ));
create policy staff_read_project_photos on storage.objects for select to authenticated
 using (bucket_id = 'project-media' and (select kalem_private.staff()));
create policy add_project_photos on storage.objects for insert to authenticated
 with check (bucket_id = 'project-media' and (select kalem_private.staff())
   and name ~ '^[a-z0-9-]+/[0-9a-f-]{36}\.webp$'
   and exists (select 1 from public.projects p where p.slug = split_part(name, '/', 1)));
create policy remove_unused_project_photos on storage.objects for delete to authenticated
 using (bucket_id = 'project-media' and (select kalem_private.staff()) and not exists (
   select 1 from public.projects p
   where p.photos @> jsonb_build_array(jsonb_build_object('path', name))
 ));

insert into public.projects (slug, title, description, category, year, period, status, photos)
values
 ('deutsch-im-alltag', 'Deutsch im Alltag', 'Sprachliche Kompetenzen werden durch einfache Übungen erweitert, die beim Alltag helfen. Neue Wörter und Redewendungen werden gelernt und direkt benutzt. Mit kurzen Texten, Gesprächen und einfachen Geschichten verbessern die Lernenden ihr Sprechen, Verstehen und Schreiben. So können sie sich besser in der neuen Umgebung verständigen.', 'Sprachförderung', 2023, 'Juli bis Dezember 2023 und seit August 2024', '', '[{"asset":"images/blog/deutsch-im-alltag/00-deutsch-im-alltag.png","alt":"Deutsch im Alltag – Foto 1","title":"","description":""},{"asset":"images/blog/deutsch-im-alltag/01.jpg","alt":"Deutsch im Alltag – Foto 2","title":"","description":""},{"asset":"images/blog/deutsch-im-alltag/02.jpg","alt":"Deutsch im Alltag – Foto 3","title":"","description":""},{"asset":"images/blog/deutsch-im-alltag/03.jpg","alt":"Deutsch im Alltag – Foto 4","title":"","description":""}]'),
 ('coding-kurse', 'Coding-Kurse', 'Dieser Kurs vermittelt die Grundlagen der Logik und Problemlösung und führt in die Basis von Programmiersprachen ein. Die Teilnehmenden lernen, Algorithmen zu entwickeln und mit Flussdiagrammen darzustellen, um Probleme systematisch anzugehen. Ein weiterer Schwerpunkt liegt auf Debugging-Techniken und der Entwicklung von Ausdauer, um Herausforderungen erfolgreich zu meistern. Darüber hinaus fördert der Kurs Kreativität und Zusammenarbeit, damit Lernende gemeinsam innovative Lösungen erarbeiten können.', 'Digitalisierung', 2023, 'Juli bis Dezember 2023', 'abgeschlossen', '[{"asset":"images/blog/coding-course/00-coding-course.png","alt":"Jugendliche arbeiten gemeinsam an Technik","title":"","description":""},{"asset":"images/blog/coding-course/01.jpg","alt":"Flyer Coding for Kids","title":"","description":""},{"asset":"images/blog/coding-course/02.jpg","alt":"Flyer Coding for Teens","title":"","description":""},{"asset":"images/blog/coding-course/03.jpg","alt":"Computerkurs mit einer Präsentation an der Leinwand","title":"","description":""},{"asset":"images/blog/coding-course/04.jpg","alt":"Teilnehmende sitzen an Computern in Reihen","title":"","description":""},{"asset":"images/blog/coding-course/05.jpg","alt":"Kursgruppe vor Bildschirmen und Leinwand","title":"","description":""},{"asset":"images/blog/coding-course/06.jpg","alt":"Teilnehmende arbeiten an Laptops in einem Kursraum","title":"","description":""}]'),
 ('bildungsreisen', 'Bildungsreisen', 'Der Verein organisiert Ausflüge im Rahmen seiner Bildungsarbeit.', 'Bildung', 2023, 'Seit Oktober 2023', '', '[{"asset":"images/blog/bildungsreisen/00-bildungsreisen.png","alt":"Reisegruppe steigt mit Rucksäcken aus einem Bus","title":"","description":""},{"asset":"images/blog/bildungsreisen/01.jpg","alt":"Frau mit Smartphone vor einem Säulengang","title":"","description":""},{"asset":"images/blog/bildungsreisen/02.jpg","alt":"Frau mit aufgefalteter Karte auf einer Straße","title":"","description":""},{"asset":"images/vereinschronik/seite-18.webp","alt":"Serengeti-Park: Löwen, Nashörner und das Parkgelände","title":"","description":""}]'),
 ('origami', 'Origami lernen', 'Beim Origami-Falten üben die Teilnehmenden Konzentration und Kreativität.', 'Kreativität', 2023, 'Juli bis Dezember 2023', 'abgeschlossen', '[{"asset":"images/blog/origami-course/00-origami-course.png","alt":"Origami lernen – Foto 1","title":"","description":""}]'),
 ('leseclub', 'Interkultureller Leseclub', 'Mehrsprachige Kinderbücher helfen Kindern aus Einwandererfamilien, ihre Muttersprache zu bewahren und gleichzeitig die neue Umgebungssprache spielerisch zu entdecken. Sie fördern Sprachkompetenz, Selbstbewusstsein und ein Gefühl der Zugehörigkeit. So werden Brücken gebaut, die Integration in die Gemeinschaft erleichtern.', 'Begegnung', 2023, '18. Juni 2023', '', '[{"asset":"images/blog/interkultureller-leseclub/00-interkultureller-leseclub.jpg","alt":"Interkultureller Leseclub – Foto 1","title":"","description":""},{"asset":"images/blog/interkultureller-leseclub/01.jpg","alt":"Interkultureller Leseclub – Foto 2","title":"","description":""},{"asset":"images/blog/interkultureller-leseclub/02.jpg","alt":"Interkultureller Leseclub – Foto 3","title":"","description":""}]'),
 ('seminare', 'Pädagogische Seminare', 'Die Seminare vermitteln Wissen über Erziehung und das Bildungssystem.', 'Bildung', 2023, '29. Juli 2023', '', '[{"asset":"images/blog/seminare/00-seminare.jpg","alt":"Pädagogische Seminare – Foto 1","title":"","description":""},{"asset":"images/blog/seminare/01.jpg","alt":"Pädagogische Seminare – Foto 2","title":"","description":""}]');
