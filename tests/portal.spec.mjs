import {test,expect} from '@playwright/test';
const api='https://icvuybjcwixvemlyuvpt.supabase.co';
const id='20000000-0000-4000-8000-000000000002';
const event={id,slug:'vereinsabend',title:'Vereinsabend',status:'published',start_date:'2030-01-02',category:'Kultur',summary:'Programm im Vereinshaus',event_media:[]};
const project={id,slug:'coding-kurse',title:'Coding-Kurse',description:'Das neue Kursprogramm.',
 category:'Digitalisierung',year:2023,period:'Juli bis Dezember 2023',status:'abgeschlossen',
 updated_at:'2026-01-01T12:00:00Z',photos:[{asset:'images/blog/coding-course/00-coding-course.png',
  title:'Programmieren im Vereinshaus',description:'Die Gruppe lernt gemeinsam.',alt:'Jugendliche arbeiten gemeinsam an Technik'}]};
test('Entfernte Termine werden in Website und App nach dem Laden ausgeblendet',async({page})=>{
 const removedCard='[data-legacy="asure-tag-2025-07-08"]';
 const archived={...event,status:'archived',start_date:'2025-07-08'};
 await page.route(api+'/**',r=>r.fulfill({json:[archived]}));
 for(const prefix of ['', '/app']){
  const path=prefix+'/veranstaltungen/archiv/';
  const initial=await page.request.get(path);
  expect(await initial.text()).toContain(removedCard.slice(1,-1));
  await page.goto(path);
  await expect(page.getByRole('link',{name:archived.title})).toBeVisible();
  await expect(page.locator(removedCard)).toHaveCount(0);
 }
});
test('Öffentlicher Direktaufruf auf Pages zeigt den angefragten Datensatz',async({page})=>{
 const channel='https://whatsapp.com/channel/0029VbACQQT05MUhsqski038';
 await page.route(api+'/**',r=>r.fulfill({json:{...event,registration_url:channel}}));
 await page.goto('/veranstaltungen/?event=vereinsabend');await expect(page.getByRole('heading',{level:1})).toHaveText(event.title);
 await expect(page.getByText(event.summary)).toBeVisible();
 await expect(page.getByRole('link',{name:'Zum WhatsApp-Kanal'})).toHaveAttribute('href',channel);
 await expect(page.locator('.language-picker a[lang="tr"]')).toHaveAttribute('href',/event=vereinsabend/);
});
test('Projektänderungen erscheinen auf Website und App',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.route(api+'/rest/v1/projects?*',r=>r.fulfill({json:r.request().url().includes('slug=eq.')?project:[project]}));
 for(const prefix of ['', '/app']){
  await page.goto(prefix+'/projekte/coding-kurse/');
  await expect(page.getByText(project.description)).toBeVisible();
  await expect(page.getByRole('heading',{name:project.photos[0].title})).toBeVisible();
  await page.getByRole('link',{name:project.photos[0].alt}).click();
  await expect(page.getByRole('dialog')).toContainText(project.photos[0].description);
  await page.getByRole('button',{name:'Schließen',exact:true}).click();
  await page.goto(prefix+'/projekte/');
  await expect(page.getByRole('link',{name:project.title,exact:true})).toBeVisible();
 }
});
test('Veranstaltungsbilder stehen im Beitrag und der Termin lässt sich hinzufügen',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 const archive={...event,slug:'iftar-abend',legacy_id:'iftar-abend-2026-02-27',description:'Ausführliche Beschreibung.'};
 await page.route(api+'/rest/v1/events?*',r=>r.fulfill({json:archive}));
 for(const prefix of ['', '/app']){
  await page.goto(prefix+'/veranstaltungen/?event=iftar-abend');
  await expect(page.getByRole('heading',{level:1})).toHaveText(archive.title);
  await expect(page.getByText(archive.description)).toBeVisible();
  await expect(page.getByRole('heading',{name:'Programm',exact:true})).toBeVisible();
  await expect(page.locator('main article [data-event-album] + dl')).toBeVisible();
  await expect(page.getByRole('button',{name:'Zum Kalender hinzufügen'})).toBeVisible();
  await expect(page.locator('[data-event-album] img').first()).toBeVisible();
  await expect(page.getByRole('button',{name:'Fotoalbum',exact:true})).toHaveCount(0);
  await expect(page.getByRole('link',{name:/Fotoalbum|Weitere Veranstaltungsinfos/})).toHaveCount(0);
  await page.locator('[data-event-album] a[data-photo]').first().click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('button',{name:'Nächstes Foto'}).click();
  await expect(page.getByRole('dialog')).toContainText('2 von');
 }
});
test('Redakteur meldet sich an, speichert einen Entwurf und meldet sich ab',async({page})=>{
 const user={id,email:'editor@example.test',aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{},created_at:'2026-01-01T10:00:00Z'};
 const encode=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
 const token=encode({alg:'HS256',typ:'JWT'})+'.'+encode({sub:id,exp:Math.floor(Date.now()/1000)+3600,role:'authenticated',session_id:id})+'.dGVzdA';
 let saved,savedProject,uploaded=false,projectUploaded=false;
 await page.route(api+'/**',async r=>{
  const url=new URL(r.request().url()),path=url.pathname;
  if(path.endsWith('/token'))return r.fulfill({json:{access_token:token,token_type:'bearer',expires_in:3600,refresh_token:'mock-refresh',user}});
  if(path.endsWith('/user'))return r.fulfill({json:user});
  if(path.endsWith('/profiles'))return r.fulfill({json:{id,active:true,role:'editor'}});
  if(path.endsWith('/event_media'))return r.fulfill({json:[]});
  if(path.endsWith('/projects')&&r.request().method()==='PATCH'){
   savedProject=r.request().postDataJSON();return r.fulfill({json:{...project,...savedProject}});
  }
  if(path.endsWith('/projects'))return r.fulfill({json:[project]});
  if(path.includes('/object/project-media/')){
   projectUploaded=r.request().method()==='POST';
   return r.fulfill({json:{Key:path}});
  }
  if(path.endsWith('/object/sign/project-media'))return r.fulfill({json:[]});
  if(path.endsWith('/upload-event-media')){
   uploaded=r.request().postDataBuffer().includes(Buffer.from('image/webp'));
   return r.fulfill({status:201,json:{message:'Gespeichert'}});
  }
  if(path.endsWith('/events')&&r.request().method()==='POST'){saved=r.request().postDataJSON();return r.fulfill({json:{...saved,id,updated_at:'2026-01-01T12:00:00Z'}});}
  if(path.endsWith('/events'))return r.fulfill({json:[{...event,legacy_id:'gifhorn-international-2026-2026-09-12'}]});
  return r.fulfill({status:200,json:{}});
 });
 await page.goto('/admin/');await page.getByLabel('E-Mail-Adresse').fill(user.email);await page.getByLabel('Passwort',{exact:true}).fill('mock-password-123');
 await page.getByRole('button',{name:'Anmelden',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Übersicht'})).toBeVisible();
 await expect(page.getByRole('button',{name:'Benutzerverwaltung'})).toHaveCount(0);
 await page.getByRole('button',{name:'Veranstaltungen',exact:true}).click();
 const thumbnail=page.locator('.admin-event-thumbnail');
 await expect(thumbnail).toHaveAttribute('src',/veranstaltung-gifhorn-international-2026/);
 await page.getByLabel('Ansicht').selectOption('cards');
 await expect(page.locator('article .admin-event-thumbnail')).toBeVisible();
 await page.getByRole('button',{name:'Veranstaltung erstellen'}).click();await page.getByLabel('Titel',{exact:true}).fill(event.title);
 await page.getByLabel('Anmeldeweg').selectOption('whatsapp');
 await expect(page.getByLabel('Anmeldelink',{exact:true})).toBeHidden();
 await page.getByLabel('Startdatum').fill(event.start_date);await page.getByRole('button',{name:'Vorschau'}).click();await expect(page.getByRole('heading',{name:event.title})).toBeVisible();
 await page.getByRole('button',{name:'Speichern',exact:true}).click();await expect(page.getByRole('heading',{name:'Veranstaltung bearbeiten'})).toBeVisible();
 expect(saved.status).toBe('draft');
 expect(saved.registration_url).toBe('https://whatsapp.com/channel/0029VbACQQT05MUhsqski038');
 await page.getByRole('button',{name:'Medien bearbeiten'}).click();
 const picker=page.getByLabel('Dateien auswählen oder hier ablegen');
 await picker.setInputFiles({name:'invalid.txt',mimeType:'text/plain',buffer:Buffer.from('Test')});
 await expect(page.getByRole('status')).toContainText('JPEG');
 await picker.setInputFiles('images/vereinsgebaeude.webp');
 await expect.poll(()=>uploaded).toBe(true);
 await page.getByRole('button',{name:'Projekte',exact:true}).click();
 await page.getByRole('button',{name:'Bearbeiten',exact:true}).click();
 await page.getByLabel('Titel',{exact:true}).fill('Coding-Kurse im Vereinshaus');
 await page.getByLabel('Fotos hinzufügen').setInputFiles('images/vereinsgebaeude.webp');
 await expect(page.getByRole('heading',{name:'Foto 2'})).toBeVisible();
 await page.getByRole('button',{name:'Projekt speichern',exact:true}).click();
 await expect(page.getByRole('status')).toContainText('Projekt gespeichert.');
 expect(projectUploaded).toBe(true);
 expect(savedProject.title).toBe('Coding-Kurse im Vereinshaus');
 expect(savedProject.photos[1].path).toMatch(/^coding-kurse\/.*\.webp$/);
 await page.getByRole('button',{name:'Abmelden'}).click();await expect(page.getByRole('heading',{name:'Anmelden'})).toBeVisible();
});
