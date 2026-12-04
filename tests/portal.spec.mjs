import {test,expect} from '@playwright/test';
const api='https://icvuybjcwixvemlyuvpt.supabase.co';
const id='20000000-0000-4000-8000-000000000002';
const event={id,slug:'vereinsabend',title:'Vereinsabend',status:'published',start_date:'2030-01-02',category:'Kultur',summary:'Programm im Vereinshaus',event_media:[]};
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
 await page.route(api+'/**',r=>r.fulfill({json:event}));
 await page.goto('/veranstaltungen/?event=vereinsabend');await expect(page.getByRole('heading',{level:1})).toHaveText(event.title);
 await expect(page.getByText(event.summary)).toBeVisible();
 await expect(page.locator('.language-picker a[lang="tr"]')).toHaveAttribute('href',/event=vereinsabend/);
});
test('Redakteur meldet sich an, speichert einen Entwurf und meldet sich ab',async({page})=>{
 const user={id,email:'editor@example.test',aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{},created_at:'2026-01-01T10:00:00Z'};
 const encode=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
 const token=encode({alg:'HS256',typ:'JWT'})+'.'+encode({sub:id,exp:Math.floor(Date.now()/1000)+3600,role:'authenticated',session_id:id})+'.dGVzdA';
 let saved,uploaded=false;
 await page.route(api+'/**',async r=>{
  const url=new URL(r.request().url()),path=url.pathname;
  if(path.endsWith('/token'))return r.fulfill({json:{access_token:token,token_type:'bearer',expires_in:3600,refresh_token:'mock-refresh',user}});
  if(path.endsWith('/user'))return r.fulfill({json:user});
  if(path.endsWith('/profiles'))return r.fulfill({json:{id,active:true,role:'editor'}});
  if(path.endsWith('/event_media'))return r.fulfill({json:[]});
  if(path.endsWith('/upload-event-media')){
   uploaded=r.request().postDataBuffer().includes(Buffer.from('image/webp'));
   return r.fulfill({status:201,json:{message:'Gespeichert'}});
  }
  if(path.endsWith('/events')&&r.request().method()==='POST'){saved=r.request().postDataJSON();return r.fulfill({json:{...saved,id,updated_at:'2026-01-01T12:00:00Z'}});}
  if(path.endsWith('/events'))return r.fulfill({json:[]});
  return r.fulfill({status:200,json:{}});
 });
 await page.goto('/admin/');await page.getByLabel('E-Mail-Adresse').fill(user.email);await page.getByLabel('Passwort',{exact:true}).fill('mock-password-123');
 await page.getByRole('button',{name:'Anmelden',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Übersicht'})).toBeVisible();
 await expect(page.getByRole('button',{name:'Benutzerverwaltung'})).toHaveCount(0);
 await page.getByRole('button',{name:'Veranstaltung erstellen'}).click();await page.getByLabel('Titel',{exact:true}).fill(event.title);
 await page.getByLabel('Startdatum').fill(event.start_date);await page.getByRole('button',{name:'Vorschau'}).click();await expect(page.getByRole('heading',{name:event.title})).toBeVisible();
 await page.getByRole('button',{name:'Speichern',exact:true}).click();await expect(page.getByRole('heading',{name:'Veranstaltung bearbeiten'})).toBeVisible();
 expect(saved.status).toBe('draft');
 await page.getByRole('button',{name:'Medien bearbeiten'}).click();
 const picker=page.getByLabel('Dateien auswählen oder hier ablegen');
 await picker.setInputFiles({name:'invalid.txt',mimeType:'text/plain',buffer:Buffer.from('Test')});
 await expect(page.getByRole('status')).toContainText('JPEG');
 await picker.setInputFiles('images/vereinsgebaeude.webp');
 await expect.poll(()=>uploaded).toBe(true);
 await page.getByRole('button',{name:'Abmelden'}).click();await expect(page.getByRole('heading',{name:'Anmelden'})).toBeVisible();
});
