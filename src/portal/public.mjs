import {db,el,result,past,renderEvent} from './shared.mjs';
import {fallbackPhoto} from './event-photos.mjs';
const main=document.querySelector('main');
const lang=document.documentElement.lang;
const word=(de,en,tr)=>({de,en,tr})[lang]||de;
const slug=new URLSearchParams(location.search).get('event');
const legacyId=document.querySelector('[data-legacy-detail]')?.dataset.legacyDetail;
const archive=location.pathname.endsWith('/archiv/');
const base=(lang==='de'?'':'/'+lang)+'/veranstaltungen/';
async function load(){
 if(slug||legacyId){
  main.replaceChildren();
  const box=el('article',null,{class:'shell section prose'});main.append(box);
  const event=await result(db.from('events').select('*,event_media(*)').eq(slug?'slug':'legacy_id',slug||legacyId).maybeSingle());
  if(!event){box.append(el('h1',word('Veranstaltung nicht verfügbar','Event unavailable','Etkinlik bulunamadı')));return;}
  document.title=event.title+' | KALEM e.V.';
  document.querySelector('[rel="canonical"]').href=location.origin+base+'?event='+encodeURIComponent(event.slug);
  if(slug)for(const a of document.querySelectorAll('.language-picker a'))a.search=new URLSearchParams({event:slug});
  await renderEvent(box,event,event.event_media,lang);
  const heading=el('h1',event.title);box.querySelector('h2').replaceWith(heading);
  box.append(el('a',word('Alle Veranstaltungen','All events','Tüm etkinlikler'),{href:base}));
  return;
 }
 const rows=await result(db.from('events').select('id,title,slug,category,start_date,end_date,end_time,summary,status,legacy_id,event_media(kind,path,alt,position)').order('start_date'));
 const pendingPhotos=new Map();
 if(!rows.length)return;
 const routes=await fetch('/event-routes.json').then(response=>response.ok?response.json():{}).catch(()=>({}));
 const home=document.querySelector('[data-home-events]');
 const root=home||document.querySelector('[data-filter]');
 if(!root)return;
 const form=root.querySelector('form');
 const sections=root.querySelectorAll('section');
 for(const r of rows){
  const ended=r.status==='archived'||past(r);
  if((archive&&!ended)||(home&&ended))continue;
  const legacy=root.querySelector('[data-legacy="'+CSS.escape(r.legacy_id||'__none')+'"]');
  const picture=legacy?.querySelector('img')?.cloneNode()||el('img',null,{src:EVENT_PHOTOS[fallbackPhoto(r.category)],alt:'',loading:'lazy'});
  legacy?.remove();
  const target=home|| (archive?root:(ended?sections[sections.length-1]:sections[0]));
  target.querySelector(':scope > p:not([class])')?.remove();
  const card=el('article',null,{class:'event-row','data-item':'','data-year':r.start_date.slice(0,4),'data-category':r.category,'data-date':r.start_date});
  const path=Object.hasOwn(routes,r.slug)?(lang==='de'?'':'/'+lang)+routes[r.slug]:base+'?event='+encodeURIComponent(r.slug);
  const body=el('div');const h=el('h3');h.append(el('a',r.title,{href:path}));
  const date=new Intl.DateTimeFormat(lang,{dateStyle:'long',timeZone:'UTC'}).format(new Date(r.start_date+'T12:00:00Z'));
  body.append(el('time',date,{datetime:r.start_date,class:'eyebrow'}),h,el('p',r.summary));card.append(picture,body);
  const media=r.event_media||[];
  const photo=media.find(m=>m.kind==='cover')||media.filter(m=>m.kind==='gallery').sort((a,b)=>a.position-b.position)[0];
  if(photo)pendingPhotos.set(photo.path,{picture,photo});
  const sibling=[...target.querySelectorAll(':scope > [data-item]')].find(x=>ended?x.dataset.date<r.start_date:x.dataset.date>r.start_date);
  target.insertBefore(card,sibling||null);
  for(const [name,value] of [['category',r.category],['year',r.start_date.slice(0,4)]]){
   const select=form?.elements[name];if(select&&value&&![...select.options].some(o=>o.value===value))select.add(new Option(value,value));
  }
 }
 if(home)[...home.querySelectorAll('[data-item]')].slice(3).forEach(item=>item.remove());
 form?.dispatchEvent(new Event('input'));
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
load().catch(()=>{if(slug)main.replaceChildren(el('p',word('Die Veranstaltung konnte nicht geladen werden.','Unable to load event.','Etkinlik yüklenemedi.'),{class:'shell'}));});
