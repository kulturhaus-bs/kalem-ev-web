import {db,el,result,past,renderEvent,isImportedPhoto} from './shared.mjs';
import {coverEditor} from './cover-editor.mjs';
import {isWhatsAppRegistration,whatsappChannel} from './event-registration.mjs';
import {isSupersededEventMedia,matchAlbumPhotos,savedAlbum} from './event-album.mjs';
import {projectMedia,projectPhotoSource,projectPhotoUrls} from './project-photos.mjs';
const main=document.querySelector('main'),nav=document.querySelector('#admin-nav'),notice=document.querySelector('#notice');
let profile,events=[],version=0;
let cleanupView;
const notify=text=>notice.textContent=text;
const run=fn=>async(...args)=>{try{notify('');await fn(...args);}catch(e){notify(e.message||'Aktion fehlgeschlagen');}};
function button(label,fn){const b=el('button',label,{type:'button'});b.onclick=run(fn);return b;}
function view(title){cleanupView?.();cleanupView=undefined;main.replaceChildren(el('h1',title));notify('');}
function input(parent,label,name,type='text',value='',options=[]){
 const wrapper=el('label',label),field=el(type==='select'?'select':type==='textarea'?'textarea':'input');
 field.name=name;if(field.tagName==='INPUT')field.type=type;
 for(const [key,text] of options)field.add(new Option(text,key));
 field.value=value??'';wrapper.append(field);parent.append(wrapper);return field;
}
function form(fn){const f=el('form');f.onsubmit=run(async e=>{e.preventDefault();if(!f.reportValidity())return;const submit=f.querySelector('[type=submit]');if(submit)submit.disabled=true;try{await fn(new FormData(f));}finally{if(submit)submit.disabled=false;}});return f;}
const submit=(f,name)=>f.append(el('button',name,{type:'submit'}));
const statuses=[['draft','Entwurf'],['published','Veröffentlicht'],['archived','Archiviert']];
function login(){
 profile=null;events=[];nav.replaceChildren();view('Anmelden');
 const f=form(async data=>{await result(db.auth.signInWithPassword({email:data.get('email'),password:data.get('password')}));await enter();});
 const email=input(f,'E-Mail-Adresse','email','email');email.required=true;email.autocomplete='username';
 const password=input(f,'Passwort','password','password');password.required=true;password.autocomplete='current-password';
 submit(f,'Anmelden');main.append(f,button('Passwort vergessen',async()=>{if(!email.value||!email.reportValidity())return;await result(db.auth.resetPasswordForEmail(email.value,{redirectTo:location.origin+'/admin/'}));notify('Bitte prüfe dein Postfach.');}));
}
function settings(){view('Passwort ändern');const f=form(async d=>{await result(db.auth.updateUser({password:d.get('password')}));notify('Passwort geändert.');});
 const p=input(f,'Neues Passwort','password','password');p.minLength=12;p.required=true;p.autocomplete='new-password';submit(f,'Passwort speichern');main.append(f);}
async function refresh(columns='*'){events=await result(db.from('events').select(columns).order('start_date',{ascending:false}));}
async function overview(){view('Übersicht');await refresh();const active=events.filter(r=>!r.deleted_at);const list=el('dl',null,{class:'stats'});
 for(const [n,v] of [['Alle Veranstaltungen',active.length],['Anstehend',active.filter(r=>!past(r)).length],['Vergangen',active.filter(r=>past(r)).length],['Entwürfe',active.filter(r=>r.status==='draft').length]]){const box=el('div');box.append(el('dt',n),el('dd',v));list.append(box);}main.append(list);}
const fields=[['Titel','title'],['Kurzbeschreibung','summary','textarea'],['Ausführliche Beschreibung','description','textarea'],['Startdatum','start_date','date'],['Enddatum','end_date','date'],['Startzeit','start_time','time'],['Endzeit','end_time','time'],['Veranstaltungsort','venue'],['Adresse','address'],['Kategorie','category'],['Anmeldelink','registration_url','url'],['Anmeldefrist','deadline','date'],['Anmeldeschluss (Uhrzeit)','deadline_time','time'],['Eintrittspreis','price'],['Ansprechpartner','contact'],['Sponsoren','sponsors']];
function edit(row={}){
 view(row.id?'Veranstaltung bearbeiten':'Veranstaltung erstellen');
 let current=row;
 const cover=coverEditor();
 cleanupView=()=>cover.dispose();
 const values=()=>{
  const data=Object.fromEntries(new FormData(f));
  delete data.registration_method;
  if(registrationMethod.value==='whatsapp')data.registration_url=whatsappChannel;
  for(const [,key,type] of fields)if(['time','date'].includes(type)&&!data[key])data[key]=null;
  return data;
 };
 const f=form(async()=>{const data=values();
  const artwork=await cover.payload();
  const deferPublish=artwork&&data.status==='published'&&current.status!=='published';
  const details=deferPublish?{...data,status:current.status||'draft'}:data;
  const save=current.id?db.from('events').update(details).eq('id',current.id).eq('updated_at',current.updated_at):db.from('events').insert(details);
  const updated=await result(save.select().maybeSingle());
  if(!updated)throw Error('Der Eintrag wurde inzwischen geändert. Bitte neu öffnen.');
  current=updated;
  if(artwork){
   try{await uploadMedia(current.id,'cover',artwork.file,0,artwork);}
   catch(error){throw Error('Veranstaltungsdaten gespeichert. Das Titelbild ist noch nicht gespeichert. Bitte erneut versuchen. '+error.message);}
  }
  if(deferPublish){
   const published=await result(db.from('events').update({status:'published'}).eq('id',current.id).eq('updated_at',current.updated_at).select().maybeSingle());
   if(!published)throw Error('Titelbild gespeichert. Der Status konnte nicht geändert werden, weil der Eintrag inzwischen bearbeitet wurde.');
   current=published;
  }
  edit(current);notify('Veranstaltung gespeichert.');
 });
 f.append(cover.panel);
 if(row.id)void (async()=>{
  try{
   const media=await result(db.from('event_media').select('*').eq('event_id',row.id).eq('kind','cover').maybeSingle());
   if(!media?.path||!cover.panel.isConnected)return;
   const {signedUrl}=await result(db.storage.from('event-media').createSignedUrl(media.path,60));
   if(cover.panel.isConnected)cover.showCurrent(signedUrl,media);
  }catch{ /* A cover can still be selected if the previous thumbnail is unavailable. */ }
 })();
 let registrationMethod;
 for(const [label,key,type] of fields){
  if(key==='registration_url'){
   registrationMethod=input(f,'Anmeldeweg','registration_method','select',isWhatsAppRegistration(row[key])?'whatsapp':'link',
    [['link','Eigener Anmeldelink oder keine Anmeldung'],['whatsapp','WhatsApp-Kanal von KALEM']]);
  }
  const field=input(f,label,key,type,key==='registration_url'&&isWhatsAppRegistration(row[key])?'':row[key]);field.required=['title','start_date'].includes(key);
  if(key==='registration_url'){
   const update=()=>{field.disabled=field.parentElement.hidden=registrationMethod.value==='whatsapp';};
   registrationMethod.addEventListener('change',update);update();
  }
 }
 input(f,'Status','status','select',row.status||'draft',statuses);submit(f,'Speichern');
 const preview=el('section');main.append(f,button('Vorschau',async()=>{if(!f.reportValidity())return;preview.replaceChildren();const media=current.id?await result(db.from('event_media').select('*').eq('event_id',current.id)):[];await renderEvent(preview,values(),media);preview.scrollIntoView();}),preview);
 if(row.id)main.append(button('Medien bearbeiten',()=>mediaView(row)));
}
async function listing(){
 view('Veranstaltungen');
 const heading=main.firstElementChild;
 await refresh('*,event_media(kind,path,position)');
 if(!heading.isConnected)return;
 const rows=events;
 const covers=new Map();
 const pathsByEvent=new Map();
 for(const row of rows){
  const local=Object.hasOwn(EVENT_COVERS,row.legacy_id)?EVENT_COVERS[row.legacy_id]:null;
  const eligible=(row.event_media??[]).filter(media=>!isSupersededEventMedia(media)&&(!local||!isImportedPhoto(media)));
  const cover=eligible.find(media=>media.kind==='cover')||(!local&&eligible.filter(media=>media.kind==='gallery').sort((a,b)=>a.position-b.position)[0]);
  covers.set(row.id,local||EVENT_LOGO);
  if(cover)pathsByEvent.set(row.id,cover.path);
 }
 const controls=el('div'),q=input(controls,'Suche','q'),status=input(controls,'Status','filter','select','',[['','Alle'],...statuses]),order=input(controls,'Sortierung','sort','select','date',[['date','Datum'],['title','Titel']]),mode=input(controls,'Ansicht','layout','select','table',[['table','Tabelle'],['cards','Karten']]),out=el('div');
 const draw=()=>{out.replaceChildren();const table=el('table');if(mode.value==='table')out.append(table);
 for(const r of rows.filter(r=>r.title.toLowerCase().includes(q.value.toLowerCase())&&(!status.value||r.status===status.value)).sort((a,b)=>order.value==='title'?a.title.localeCompare(b.title,'de'):b.start_date.localeCompare(a.start_date))){
  const entry=el(mode.value==='table'?'tr':'article');const cell=()=>el(mode.value==='table'?'td':'div');
  const coverCell=cell();
  const thumbnail=el('img',null,{class:'admin-event-thumbnail',src:covers.get(r.id),alt:'',loading:'lazy',width:'144',height:'81'});
  const fallback=Object.hasOwn(EVENT_COVERS,r.legacy_id)?EVENT_COVERS[r.legacy_id]:EVENT_LOGO;
  thumbnail.addEventListener('error',()=>{thumbnail.src=fallback;},{once:true});
  coverCell.append(thumbnail);entry.append(coverCell);
  for(const s of [r.title,r.start_date,r.deleted_at?'Papierkorb':statuses.find(v=>v[0]===r.status)[1]]){const c=cell();c.textContent=s;entry.append(c);}
  const actions=cell();if(!r.deleted_at)actions.append(button('Bearbeiten',()=>edit(r)));
  if(profile.role==='admin')actions.append(button(r.deleted_at?'Wiederherstellen':'In Papierkorb',async()=>{if(!confirm(r.title+' – Aktion bestätigen?'))return;await result(db.rpc('event_trash',{target:r.id,restore:Boolean(r.deleted_at)}));await listing();}));
  if(profile.role==='admin'&&r.deleted_at)actions.append(button('Endgültig löschen',async()=>{
   if(prompt('Zum endgültigen Löschen den Veranstaltungstitel eingeben:')!==r.title)return;
   const paths=await result(db.rpc('purge_event',{target:r.id}));
   if(paths.length)await result(db.storage.from('event-media').remove(paths));await listing();
  }));
  entry.append(actions);(mode.value==='table'?table:out).append(entry);
 }};
 controls.oninput=draw;main.append(controls,out);draw();
 if(pathsByEvent.size){
  const paths=[...new Set(pathsByEvent.values())];
  const signed=await result(db.storage.from('event-media').createSignedUrls(paths,3600)).catch(()=>[]);
  if(!out.isConnected)return;
  const urls=new Map(signed.filter(item=>item.signedUrl).map(item=>[item.path,item.signedUrl]));
  for(const [id,path] of pathsByEvent)if(urls.has(path))covers.set(id,urls.get(path));
  draw();
 }
}
async function compress(file){
 if(file.size>8*1024*1024)throw Error('Maximal 8 MB pro Datei.');
 if(file.type==='application/pdf'){if(await file.slice(0,5).text()!=='%PDF-')throw Error('Ungültige PDF-Datei');return file;}
 if(!['image/webp','image/jpeg','image/png'].includes(file.type))throw Error('Bitte JPEG, PNG, WebP oder PDF wählen.');
 const image=await createImageBitmap(file);try{const scale=Math.min(1,1800/Math.max(image.width,image.height));const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',.84));if(!blob||blob.type!=='image/webp')throw Error('WebP-Konvertierung fehlgeschlagen');return blob;}finally{image.close();}
}
async function uploadMedia(id,kind,file,position,details={}){
 const data=new FormData();
 data.set('file',file,file.type==='application/pdf'?'flyer.pdf':'bild.webp');
 data.set('id',id);data.set('kind',kind);data.set('position',String(position));
 for(const name of ['title','description','alt'])if(details[name])data.set(name,details[name]);
 await result(db.functions.invoke('upload-event-media',{body:data}));
}
async function mediaView(row){
 view('Medienbibliothek');if(!row){await refresh();for(const r of events.filter(e=>!e.deleted_at))main.append(button(r.title,()=>mediaView(r)));return;}
 main.append(el('h2',row.title));const items=(await result(db.from('event_media').select('*').eq('event_id',row.id).order('position'))).filter(item=>!isSupersededEventMedia(item));
 const saved=await savedAlbum(row.legacy_id);
 if(saved?.photos.length){
  const section=el('section');
  section.append(el('h3','Fotoalbum der Website'),el('p','Diese Fotos und Beschriftungen stammen aus den Website-Dateien.'));
  const gallery=el('div',null,{class:'photo-grid'});
  gallery.append(...saved.photos);
  section.append(gallery);
  main.append(section);
 }
 main.append(el('h3','Hochgeladene Medien'));
 main.append(button('Titelbild auswählen oder zuschneiden',()=>edit(row)));
 const kind=input(main,'Neue Dateien verwenden als','kind','select','gallery',[['gallery','Galerie'],['documents','Flyer (PDF)']]);
 const picker=input(main,'Dateien auswählen oder hier ablegen','files','file');picker.multiple=true;picker.accept='image/png,image/jpeg,image/webp,application/pdf';
 const progress=el('progress');main.append(progress);
 async function upload(files){
  files=Array.from(files);const selection=kind.value;
  progress.max=files.length;progress.value=0;
  let position=Math.max(0,...items.map(m=>m.position));
  for(const file of files){const blob=await compress(file),pdf=blob.type==='application/pdf';
   if((selection==='documents')!==pdf)throw Error('Dateityp und Verwendung passen nicht zusammen.');
   await uploadMedia(row.id,selection,blob,++position);
   progress.value++;
  }
  await mediaView(row);
 }
 picker.onchange=run(()=>upload(picker.files));picker.ondragover=e=>e.preventDefault();picker.ondrop=run(async e=>{e.preventDefault();await upload(e.dataTransfer.files);});
 const bucket=db.storage.from('event-media');
 const signed=items.length?await result(bucket.createSignedUrls(items.map(item=>item.path),3600)):[];
 const urls=new Map(signed.filter(item=>item.signedUrl).map(item=>[item.path,item.signedUrl]));
 const images=items.filter(item=>item.kind!=='documents'&&urls.has(item.path));
 const collages=new Set();
 const matches=await matchAlbumPhotos(saved?.photos??[],images.map(item=>urls.get(item.path)),collages);
 const suggestions=new Map();
 for(const item of images){
  const photo=matches.get(urls.get(item.path));
  if(!photo)continue;
  const title=photo.querySelector('figcaption h3')?.textContent?.trim();
  const description=photo.querySelector('figcaption p')?.textContent?.trim();
  if ((!item.title&&title)||(!item.description&&description)) suggestions.set(item.id,{title,description});
 }
 if(suggestions.size) main.append(button('Vorgeschlagene Beschriftungen speichern',async()=>{
  for(const item of items){
   const suggestion=suggestions.get(item.id);
   if(!suggestion)continue;
   for(const field of ['title','description']){
    if(item[field]||!suggestion[field])continue;
    const query=db.from('event_media').update({[field]:suggestion[field]}).eq('id',item.id);
    await result(item[field]===null?query.is(field,null):query.eq(field,item[field]??''));
   }
  }
  await mediaView(row);notify('Vorgeschlagene Beschriftungen gespeichert.');
 }));
 for(const m of items){const box=el('article');
  if(m.kind==='gallery'&&collages.has(urls.get(m.path))){
   const details=el('details');details.append(el('summary','Collage mit vier vorhandenen Einzelfotos'),box);main.append(details);
  }else main.append(box);
  const suggestion=suggestions.get(m.id);
  box.append(el('h3',m.title||suggestion?.title||(m.kind==='cover'?'Titelbild':m.kind==='gallery'?'Galeriebild':'Flyer')));
  const url=urls.get(m.path);
  if(url)box.append(m.kind==='documents'?el('a','PDF öffnen',{href:url}):el('img',null,{src:url,alt:m.alt,width:'160'}));
  else box.append(el('p','Dateivorschau derzeit nicht verfügbar.'));
  const fields=form(async data=>{
   const values=Object.fromEntries([...data].map(([key,value])=>[key,value.trim()]));
   await result(db.from('event_media').update({...values,position:Number(values.position)}).eq('id',m.id));
   await mediaView(row);notify('Medienangaben gespeichert.');
  });
  fields.className='media-fields';
  input(fields,'Bildtitel','title','text',m.title||suggestion?.title).maxLength=160;
  input(fields,'Bildbeschreibung','description','textarea',m.description||suggestion?.description).maxLength=2000;
  input(fields,'Alternativtext für Screenreader','alt','text',m.alt).maxLength=1000;
  const pos=input(fields,'Reihenfolge','position','number',m.position);
  pos.min=0;pos.step=1;pos.required=true;
  submit(fields,'Medienangaben speichern');
  box.append(fields,button('Entfernen',async()=>{if(!confirm('Datei entfernen?'))return;await result(db.from('event_media').delete().eq('id',m.id));await result(db.storage.from('event-media').remove([m.path]));await mediaView(row);}));
 }
}
const projectFields=[
 ['Titel','title','text',200],['Beschreibung','description','textarea',16000],
 ['Kategorie','category','text',120],['Jahr','year','number'],
 ['Zeitraum','period','text',200],['Status','status','text',120]
];

async function projectsView(){
 view('Projekte');
 const heading=main.firstChild;
 const projects=await result(db.from('projects').select('*').order('title'));
 if(!heading.isConnected)return;
 for(const project of projects){
  const entry=el('article');
  entry.append(el('h2',project.title),button('Bearbeiten',()=>editProject(project)));
  main.append(entry);
 }
}

function editProject(project){
 view('Projekt bearbeiten');
 const photos=project.photos.map(photo=>({...photo}));
 const previews=new Map();
 cleanupView=()=>{for(const url of previews.values())URL.revokeObjectURL(url);};
 const controls=el('fieldset',null,{class:'project-fields'});
 const album=el('div',null,{class:'project-album-editor'});
 let urls=new Map();
 const f=form(async data=>{
  const values=Object.fromEntries(projectFields.map(([,key])=>[key,data.get(key).trim()]));
  values.year=Number(values.year);
  const attempted=[];
  controls.disabled=true;
  try{
   const nextPhotos=[];
   for(const {file,asset,path,alt,title,description} of photos){
    let location=asset?{asset}:{path};
    if(file){
     const newPath=project.slug+'/'+crypto.randomUUID()+'.webp';
     attempted.push(newPath);
     await result(projectMedia().upload(newPath,file,{contentType:'image/webp'}));
     location={path:newPath};
    }
    nextPhotos.push({...location,alt,title,description});
   }
   const updated=await result(db.from('projects').update({...values,photos:nextPhotos})
    .eq('id',project.id).eq('updated_at',project.updated_at).select().maybeSingle());
   if(!updated)throw Error('Das Projekt wurde inzwischen bearbeitet. Bitte erneut öffnen.');
   const retained=new Set(nextPhotos.map(photo=>photo.path));
   const removed=project.photos.map(photo=>photo.path).filter(path=>path&&!retained.has(path));
   if(removed.length)await projectMedia().remove(removed).catch(()=>{});
   if(f.isConnected){editProject(updated);notify('Projekt gespeichert.');}
  }catch(error){
   if(attempted.length)await projectMedia().remove(attempted).catch(()=>{});
   throw error;
  }finally{controls.disabled=false;}
 });
 for(const [label,key,type,max] of projectFields){
  const field=input(controls,label,key,type,project[key]);
  field.required=['title','description','category','year'].includes(key);
  if(max)field.maxLength=max;
  if(key==='year'){field.min=1900;field.max=2200;field.step=1;}
 }
 const picker=input(controls,'Fotos hinzufügen','project-files','file');
 picker.multiple=true;picker.accept='image/jpeg,image/png,image/webp';
 picker.onchange=run(async()=>{
  const files=[...picker.files];
  if(files.length+photos.length>40)throw Error('Pro Projekt sind bis zu 40 Fotos möglich.');
  if(files.some(file=>!['image/webp','image/jpeg','image/png'].includes(file.type)))
   throw Error('Bitte JPEG, PNG oder WebP wählen.');
  f.querySelector('[type=submit]').disabled=true;
  picker.disabled=true;
  try{
   const compressed=await Promise.all(files.map(compress));
   if(!f.isConnected)return;
   for(const file of compressed){
    previews.set(file,URL.createObjectURL(file));
    photos.push({file,title:'',description:'',alt:''});
   }
   draw();
  }finally{picker.value='';picker.disabled=false;f.querySelector('[type=submit]').disabled=false;}
 });
 function draw(){
  album.replaceChildren();
  for(const [index,photo] of photos.entries()){
   const entry=el('section');
   const heading=el('h3','Foto '+(index+1));entry.append(heading);
   const src=photo.file?previews.get(photo.file):projectPhotoSource(photo,urls)?.src;
   const preview=el('img',null,{alt:photo.alt??'',width:'160'});
   if(src)preview.src=src;
   preview.hidden=!src;
   entry.append(preview);
   for(const [label,key,type,max] of [
    ['Bildtitel','title','text',160],['Bildbeschreibung','description','textarea',2000],
    ['Alternativtext','alt','text',1000]
   ]){
    const field=input(entry,label,'photo-'+key,type,photo[key]);
    field.maxLength=max;
    field.oninput=()=>{photo[key]=field.value;if(key==='alt')preview.alt=field.value;};
   }
   const actions=el('div',null,{class:'actions'});
   for(const [label,step] of [['Nach oben',-1],['Nach unten',1]]){
    const target=index+step;
    const move=button(label,()=>{
     [photos[index],photos[target]]=[photos[target],photos[index]];
     draw();
     album.children[target].querySelector('input').focus();
    });
    move.disabled=target<0||target>=photos.length;actions.append(move);
   }
   actions.append(button('Foto entfernen',()=>{
    if(photo.file){URL.revokeObjectURL(previews.get(photo.file));previews.delete(photo.file);}
    photos.splice(index,1);draw();picker.focus();
   }));
   entry.append(actions);album.append(entry);
  }
 }
 controls.append(el('h2','Fotoalbum'),el('p','Das erste Foto erscheint auch auf der Projektkarte.'),album);
 f.append(controls);submit(f,'Projekt speichern');
 main.append(f,button('Zurück zu Projekten',projectsView));draw();
 void projectPhotoUrls(photos).then(signed=>{
  if(!f.isConnected)return;
  urls=signed;
  photos.forEach((photo,index)=>{
   if(!photo.path||!urls.has(photo.path))return;
   const preview=album.children[index].querySelector('img');
   preview.src=urls.get(photo.path);
   preview.hidden=false;
  });
 }).catch(()=>{});
}
async function users(){view('Benutzerverwaltung');const invoke=body=>result(db.functions.invoke('manage-users',{body}));
 const roles=[['editor','Redakteur'],['admin','Administrator']];
 const invite=form(async data=>{await invoke({action:'invite',...Object.fromEntries(data)});await users();notify('Einladung versendet.');});
 input(invite,'E-Mail','email','email').required=true;input(invite,'Rolle','role','select','editor',roles);submit(invite,'Einladen');main.append(invite);
 for(const u of await result(db.from('profiles').select('*').order('email'))){const box=el('article');box.append(el('h2',u.email));main.append(box);
 const role=input(box,'Rolle','role','select',u.role,roles),active=input(box,'Zugang','active','select',String(u.active),[['true','Aktiv'],['false','Deaktiviert']]);
 box.append(button('Änderung speichern',async()=>{await invoke({action:'update',id:u.id,role:role.value,active:active.value==='true'});await users();}),button('Passwort-Reset senden',async()=>{await invoke({action:'reset',id:u.id});notify('Versand angefordert.');}));}}
async function history(){view('Änderungsverlauf');for(const r of await result(db.from('audit_logs').select('*').order('at',{ascending:false}).limit(150))) main.append(el('p',[new Date(r.at).toLocaleString('de'),r.actor||'System',r.action,r.entity,r.record_id].join(' · ')));}
async function enter(recovery=false){const seq=++version;const {user}=await result(db.auth.getUser());
 const p=await result(db.from('profiles').select('*').eq('id',user.id).maybeSingle());if(seq!==version)return;
 if(!p?.active){await db.auth.signOut({scope:'local'});login();notify('Kein aktiver Verwaltungszugang.');return;}
 profile=p;nav.replaceChildren();
 for(const [name,fn] of [['Übersicht',overview],['Veranstaltungen',listing],['Veranstaltung erstellen',()=>edit()],['Medienbibliothek',()=>mediaView()],['Projekte',projectsView],...(p.role==='admin'?[['Benutzerverwaltung',users],['Änderungsverlauf',history]]:[]),['Einstellungen',settings],['Abmelden',async()=>{await result(db.auth.signOut());login();}]])nav.append(button(name,fn));
 if(recovery)settings();else await overview();
}
const fromMail=/type=(recovery|invite)/.test(location.hash);
db.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT'){version++;login();}});
run(async()=>{const {session}=await result(db.auth.getSession());if(session)await enter(fromMail);else login();})();
