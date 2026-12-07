import {db,el,result,past,renderEvent,isImportedPhoto} from './shared.mjs';
import {fallbackPhoto} from './event-photos.mjs';
import {calendar} from '../../scripts/events.mjs';
import './public-projects.mjs';
const main=document.querySelector('main');
const lang=document.documentElement.lang;
const word=(de,en,tr)=>({de,en,tr})[lang]||de;
const legacyId=document.querySelector('[data-legacy-detail]')?.dataset.legacyDetail;
const scope=new URL('.',import.meta.url).pathname.replace(/\/$/,'');
const base=scope+(lang==='de'?'':'/'+lang)+'/veranstaltungen/';
const eventsPage=location.pathname===base;
const archive=location.pathname===base+'archiv/';
const slug=eventsPage?new URLSearchParams(location.search).get('event'):null;
const home=document.querySelector('[data-home-events]');
const root=home||((eventsPage||archive)?document.querySelector('[data-filter]'):null);
const originalPhotos=new Map([...root?.querySelectorAll('[data-legacy]')||[]].map(card=>[
 card.dataset.legacy,card.querySelector('img')?.cloneNode()
]));
const originalMessages=[...root?.querySelectorAll(':scope > p:not([class]), :scope > section > p:not([class])')||[]];
let lastDetail;
let lastList;
let loading=false;
async function loadLegacyDetails(id){
 if(!id||!Object.hasOwn(LEGACY_EVENT_PATHS,id))return;
 try{
  const response=await fetch('/event-content/'+lang+'/'+encodeURIComponent(id)+'.json');
  if(!response.ok)return;
  const {html}=await response.json();
  const page=new DOMParser().parseFromString(html,'text/html');
  const extras=[...page.querySelectorAll('[data-event-extra]')];
  const photos=[...page.querySelectorAll('[data-event-album] [data-gallery] > figure')];
  return {extras,photos};
 }catch{return;}
}
async function load(){
 if(slug||legacyId){
  const event=await result(db.from('events').select('*,event_media(*)').eq(slug?'slug':'legacy_id',slug||legacyId).maybeSingle());
  const signature=JSON.stringify([event,event?past(event):null, event?.deadline && new Date().toLocaleString('sv-SE',{timeZone:'Europe/Berlin'}).replace(' ','T')<=event.deadline+'T'+(event.deadline_time||'23:59:59')]);
  if(signature===lastDetail)return;
  const box=el('article',null,{class:'shell section prose'});
  if(!event){
   box.append(el('h1',word('Veranstaltung nicht verfügbar','Event unavailable','Etkinlik bulunamadı')));
   main.replaceChildren(box);
   lastDetail=signature;
   return;
  }
  document.title=event.title+' | KALEM e.V.';
  document.querySelector('[rel="canonical"]').href=location.origin+base+'?event='+encodeURIComponent(event.slug);
  if(slug)for(const a of document.querySelectorAll('.language-picker a'))a.search=new URLSearchParams({event:slug});
  const actions=el('div',null,{class:'actions'});
  if(event.status==='published'&&!past(event)){
   const file=calendar({
    id:event.id,slug:event.slug,title:event.title,description:event.description||event.summary||'',
    startDate:event.start_date,startTime:event.start_time?.slice(0,5),endDate:event.end_date,
    endTime:event.end_time?.slice(0,5),venue:event.venue,address:event.address,
    directLink:base+'?event='+encodeURIComponent(event.slug)
   },location.origin);
   const download=el('button',word('Kalenderdatei herunterladen','Download calendar file','Takvim dosyasını indir'),{type:'button'});
   download.addEventListener('click',()=>{
    const href=URL.createObjectURL(new Blob([file],{type:'text/calendar;charset=utf-8'}));
    const link=el('a',null,{href,download:event.slug+'.ics'});
    link.click();
    setTimeout(()=>URL.revokeObjectURL(href),30_000);
   });
   actions.append(download);
  }
  actions.append(el('a',word('Alle Veranstaltungen','All events','Tüm etkinlikler'),{href:base}));
  const legacy=await loadLegacyDetails(event.legacy_id||legacyId);
  await renderEvent(box,event,event.event_media,lang,{actions,legacy});
  box.querySelector('h2').replaceWith(el('h1',event.title));
  main.replaceChildren(box);
  lastDetail=signature;
  return;
 }
 const rows=await result(db.from('events').select('id,title,slug,category,start_date,end_date,end_time,summary,status,legacy_id,event_media(kind,path,alt,position)').order('start_date'));
 const routes=await fetch('/event-routes.json').then(response=>response.ok?response.json():{}).catch(()=>({}));
 if(!root)return;
 const signature=JSON.stringify(rows.map(row=>[row,past(row)]));
 if(signature===lastList)return;
 const pendingPhotos=new Map();
 for(const card of root.querySelectorAll('[data-legacy]'))if(Object.hasOwn(LEGACY_EVENT_PATHS,card.dataset.legacy))card.remove();
 for(const card of root.querySelectorAll('[data-live-event]'))card.remove();
 const form=root.querySelector('form');
 const sections=root.querySelectorAll('section');
 for(const r of rows){
  const ended=r.status==='archived'||past(r);
  if((archive&&!ended)||(home&&ended))continue;
  const picture=originalPhotos.get(r.legacy_id)?.cloneNode()||el('img',null,{src:(Object.hasOwn(EVENT_COVERS,r.legacy_id)?EVENT_COVERS[r.legacy_id]:EVENT_PHOTOS[fallbackPhoto(r.category)]),alt:'',loading:'lazy'});
  const target=home|| (archive?root:(ended?sections[sections.length-1]:sections[0]));
  const card=el('article',null,{class:'event-row','data-live-event':'','data-item':'','data-year':r.start_date.slice(0,4),'data-category':r.category,'data-date':r.start_date});
  const path=Object.hasOwn(routes,r.slug)?(lang==='de'?'':'/'+lang)+routes[r.slug]:base+'?event='+encodeURIComponent(r.slug);
  const body=el('div');const h=el('h3');h.append(el('a',r.title,{href:path}));
  const date=new Intl.DateTimeFormat(lang,{dateStyle:'long',timeZone:'UTC'}).format(new Date(r.start_date+'T12:00:00Z'));
  body.append(el('time',date,{datetime:r.start_date,class:'eyebrow'}),h,el('p',r.summary));const coverLink=el("a",null,{class:"event-card-cover",href:h.firstChild.href,"aria-hidden":"true",tabindex:"-1"});coverLink.append(picture);card.append(coverLink,body);
  const hasStaticCover=Object.hasOwn(EVENT_COVERS,r.legacy_id);
  const media=(r.event_media||[]).filter(item=>!hasStaticCover||!isImportedPhoto(item));
  const photo=media.find(m=>m.kind==='cover')||(!hasStaticCover&&media.filter(m=>m.kind==='gallery').sort((a,b)=>a.position-b.position)[0]);
  if(photo)pendingPhotos.set(photo.path,{picture,photo});
  const sibling=[...target.querySelectorAll(':scope > [data-item]')].find(x=>ended?x.dataset.date<r.start_date:x.dataset.date>r.start_date);
  target.insertBefore(card,sibling||null);
  for(const [name,value] of [['category',r.category],['year',r.start_date.slice(0,4)]]){
   const select=form?.elements[name];if(select&&value&&![...select.options].some(o=>o.value===value))select.add(new Option(value,value));
  }
 }
 if(home)[...home.querySelectorAll('[data-item]')].slice(3).forEach(item=>item.remove());
 for(const message of originalMessages)message.hidden=Boolean(message.parentElement.querySelector(':scope > [data-item]'));
 form?.dispatchEvent(new Event('input'));
 lastList=signature;
 const paths=[...pendingPhotos.keys()].filter(path=>pendingPhotos.get(path).picture.isConnected);
 if(paths.length){
  const signed=await result(db.storage.from('event-media').createSignedUrls(paths,60));
  for(const item of signed){
   if(!item.signedUrl||!pendingPhotos.has(item.path))continue;
   const {picture,photo}=pendingPhotos.get(item.path);
   const image=new Image();image.alt=photo.alt||'';image.decoding='async';image.loading='lazy';
   image.onerror=()=>image.replaceWith(picture);image.src=item.signedUrl;picture.replaceWith(image);
  }
 }
}
async function refresh(){
 if(loading||document.hidden)return;
 loading=true;
 try{await load();}
 catch{
  if(slug&&lastDetail===undefined)main.replaceChildren(el('p',word('Die Veranstaltung konnte nicht geladen werden.','Unable to load event.','Etkinlik yüklenemedi.'),{class:'shell'}));
 }finally{loading=false;}
}
if(root||slug||legacyId){
 refresh();
 setInterval(refresh,60_000);
 document.addEventListener('visibilitychange',refresh);
 window.addEventListener('online',refresh);
}
