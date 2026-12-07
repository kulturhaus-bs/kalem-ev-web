import test from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFile,readdir} from 'node:fs/promises';
test('PostgreSQL erzwingt Rollen, Entwurfsschutz, Uploadpfade und stabile Veranstaltungsslugs',async()=>{
 const pg=new PGlite(),admin='10000000-0000-4000-8000-000000000001',editor='20000000-0000-4000-8000-000000000002';
 const run=sql=>pg.exec(sql);
 const identity=async(role,id='')=>{await run('reset role');await pg.query("select set_config('app.uid',$1,false)",[id]);await run('set role '+role);};
 try{
 await run(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create schema storage;
 create schema vault;
 create table vault.decrypted_secrets(name text,decrypted_secret text);
 insert into vault.decrypted_secrets values ('kalem_push_public_key','test'),('unrelated','excluded');
 create table auth.users(id uuid primary key,email text);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('app.uid',true),'')::uuid$$;
 create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text);
 alter table storage.objects enable row level security; grant usage on schema auth,storage to anon,authenticated;
 grant select,insert,delete on storage.objects to anon,authenticated;
 insert into auth.users values ('${admin}'),('${editor}');`);
 for(const f of (await readdir('supabase/migrations')).sort()){
  // PGlite does not ship hosted Supabase's scheduler or HTTP extensions.
  if(!f.endsWith('_app_push_cron_extensions.sql'))await run(await readFile('supabase/migrations/'+f,'utf8'));
 }
 await run(`insert into public.profiles(id,email,role) values('${admin}','admin@example.test','admin'),('${editor}','editor@example.test','editor')`);
 await identity('authenticated',editor);const insert="insert into events(title,start_date) values ('Küche & Öl','2027-01-01') returning id,slug";
 const {id,slug}=(await pg.query(insert)).rows[0];assert.equal(slug,'kueche-oel');assert.notEqual((await pg.query(insert)).rows[0].slug,slug);
 await assert.rejects(run("update profiles set role='admin'"));await assert.rejects(run("delete from events"));
 const path='events/'+id+'/gallery/'+admin+'.webp';
 await assert.rejects(pg.query("insert into storage.objects(bucket_id,name) values('event-media',$1)",[path]));
 await run('reset role');await pg.query("insert into storage.objects(bucket_id,name) values('event-media',$1)",[path]);await identity('authenticated',editor);
 await pg.query("select attach_event_media_with_details($1,'gallery',$2,0,'Vereinsraum','Stühle im Kreis','Innenansicht')",[id,path]);
 await assert.rejects(run("insert into storage.objects(bucket_id,name) values ('event-media','bad.exe')"));
 await identity('anon');assert.equal((await pg.query('select * from events')).rows.length,0);
 assert.equal((await pg.query('select * from storage.objects')).rows.length,0);
 await assert.rejects(run(insert));await assert.rejects(pg.query("insert into storage.objects(bucket_id,name) values('event-media',$1)",[path]));
 await assert.rejects(pg.query("select attach_event_media_with_details($1,'gallery',$2,0,'Titel','','')",[id,path]));
 await identity('authenticated',editor);await pg.query("update events set title='Neu',status='published' where id=$1",[id]);
 await assert.rejects(pg.query('select event_trash($1)',[id]));
 await assert.rejects(pg.query('select purge_event($1)',[id]));
 await identity('anon');assert.equal((await pg.query('select slug from events')).rows[0].slug,slug);assert.equal((await pg.query('select * from storage.objects')).rows.length,1);
 assert.deepEqual((await pg.query('select title,description,alt from event_media where event_id=$1',[id])).rows[0],
  {title:'Vereinsraum',description:'Stühle im Kreis',alt:'Innenansicht'});
 await assert.rejects(run("update event_media set title='Nicht erlaubt'"));
 await identity('authenticated',admin);await pg.query('select event_trash($1)',[id]);await identity('anon');assert.equal((await pg.query('select * from events')).rows.length,0);
 await identity('authenticated',admin);await pg.query('select event_trash($1,true)',[id]);assert.ok((await pg.query('select * from audit_logs')).rows.length);
 await identity('anon');
 await assert.rejects(run('select * from app_push_subscriptions'));
 await assert.rejects(run('select * from claim_app_push_jobs()'));
 await assert.rejects(run('select read_app_push_settings()'));
 await identity('service_role');
 const settings=(await pg.query('select read_app_push_settings() as settings')).rows[0].settings;
 assert.deepEqual(settings,{kalem_push_public_key:'test'});
 await pg.query('select save_app_push($1,$2,$3,$4)',['https://fcm.googleapis.com/fcm/send/test','auth','key','de']);
 await identity('authenticated',admin);
 const upcoming=(await pg.query(`insert into events(title,start_date,status)
  values ('Push-Test',(now() at time zone 'Europe/Berlin')::date + 30,'published') returning slug`)).rows[0];
 await identity('service_role');
 const jobs=(await pg.query('select * from claim_app_push_jobs()')).rows;
 assert.ok(jobs.some(job=>job.slug===upcoming.slug&&job.kind===0));
 assert.equal((await pg.query('select * from claim_app_push_jobs()')).rows.length,0);
 const projectPath='coding-kurse/'+admin+'.webp';
 await identity('anon');
 assert.equal((await pg.query('select slug from projects')).rows.length,6);
 await assert.rejects(run("update projects set title='Nicht erlaubt'"));
 await identity('authenticated',editor);
 await pg.query("insert into storage.objects(bucket_id,name) values('project-media',$1)",[projectPath]);
 await identity('anon');
 assert.equal((await pg.query("select * from storage.objects where bucket_id='project-media'")).rows.length,0);
 await identity('authenticated',editor);
 const project=(await pg.query("select id,photos,updated_at::text from projects where slug='coding-kurse'")).rows[0];
 const updated=(await pg.query("update projects set title='Coding-Kurse neu',photos=$1 where id=$2 and updated_at=$3 returning title,updated_at::text",
  [JSON.stringify([...project.photos,{path:projectPath}]),project.id,project.updated_at])).rows[0];
 assert.notEqual(updated.updated_at,project.updated_at);
 assert.equal((await pg.query("delete from storage.objects where name=$1 returning name",[projectPath])).rows.length,0);
 await identity('anon');
 assert.equal((await pg.query("select title from projects where slug='coding-kurse'")).rows[0].title,'Coding-Kurse neu');
 assert.equal((await pg.query("select name from storage.objects where name=$1",[projectPath])).rows.length,1);
 await run("reset role;update profiles set active=false where role='editor'");await identity('authenticated',editor);await assert.rejects(run(insert));
 assert.equal((await pg.query("update projects set title='Nicht erlaubt' returning title")).rows.length,0);
 }finally{await pg.close();}
});
