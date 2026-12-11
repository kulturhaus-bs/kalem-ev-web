import { createClient } from '@supabase/supabase-js';
import {isSupersededEventMedia,matchAlbumPhotos} from './event-album.mjs';
import {isWhatsAppRegistration} from './event-registration.mjs';
export const db=createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY,{auth:{persistSession:location.pathname==='/admin/',storage:sessionStorage,detectSessionInUrl:location.pathname==='/admin/',storageKey:location.pathname==='/admin/'?'kalem-staff':'kalem-public'}});
export function el(tag,text,attrs={}) {
 const node=document.createElement(tag);
 if(text!=null)node.textContent=text;
 for(const [key,val] of Object.entries(attrs))node.setAttribute(key,val);
 return node;
}
export async function result(query) {
 const {data,error}=await query;
 if(error)throw new Error(error.message);
 return data;
}
export function berlinNow() {
 const parts=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin',dateStyle:'short',timeStyle:'medium'}).formatToParts(new Date());
 const get=type=>parts.find(p=>p.type===type)?.value;
 return get('year')+'-'+get('month')+'-'+get('day')+'T'+get('hour')+':'+get('minute')+':'+get('second');
}
export function past(row,now=berlinNow()){return (row.end_date||row.start_date)+'T'+(row.end_time||'23:59:59')<now;}
export function safeUrl(value){try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password?u.href:null;}catch{return null;}}
const mediaBucket=()=>db.storage.from('event-media');

// The original import used a hash without hyphens; editor uploads use UUIDs.
export const isImportedPhoto = item => /\/(?:cover|gallery)\/[a-f0-9]{32}\.webp$/i.test(item.path);

async function mediaUrl(path){
 const {signedUrl}=await result(mediaBucket().createSignedUrl(path,60));
 return signedUrl;
}

function eventPhoto(item,title,src) {
 const figure=el('figure',null,{class:'event-photo'});
 const heading=item.title||title;
 const copy=item.description||(!item.title?item.alt:'');
 const link=el('a',null,{href:src,'data-photo':'','data-caption':[heading,copy].filter(Boolean).join(' – ')});
 const img=el('img',null,{src,alt:item.alt||heading,loading:'lazy',decoding:'async'});
 img.addEventListener('error',async()=>{
  try{link.href=img.src=await mediaUrl(item.path);}catch{link.remove();}
 },{once:true});
 link.append(img);
 const caption=el('figcaption');
 caption.append(el('h3',heading));
 if(copy)caption.append(el('p',copy));
 figure.append(link,caption);
 return figure;
}

function eventDate(row,lang) {
 const format=new Intl.DateTimeFormat(lang,{dateStyle:'long',timeZone:'UTC'});
 const day=value=>value?format.format(new Date(value+'T12:00:00Z')):'';
 const start=[day(row.start_date),row.start_time?.slice(0,5)].filter(Boolean).join(' · ');
 const end=[row.end_date!==row.start_date?day(row.end_date):'',row.end_time?.slice(0,5)].filter(Boolean).join(' · ');
 return [start,end].filter(Boolean).join(' – ');
}

export async function renderEvent(root,row,media=[],lang='de',{actions,legacy}={}){
 const label=(de,en,tr)=>({de,en,tr})[lang]||de;
 root.append(el('h2',row.title));
 if(row.summary)root.append(el('p',row.summary,{class:'event-copy'}));
 if(row.description&&row.description.trim()!==row.summary?.trim())root.append(el('p',row.description,{class:'event-copy'}));
 const gallery=el('div',null,{class:'photo-grid','data-gallery':''});
 const inline=el('div',null,{class:'event-inline','data-event-album':''});
 inline.append(gallery);
 root.append(inline);
 const facts=el('dl',null,{class:'facts'});
 for(const [name,value] of [
  [label('Datum','Date','Tarih'),eventDate(row,lang)],
  [label('Ort','Venue','Yer'),[row.venue,row.address].filter(Boolean).join(' · ')],
  [label('Kategorie','Category','Kategori'),row.category],
  [label('Eintritt','Admission','Giriş'),row.price],
  [label('Kontakt','Contact','İletişim'),row.contact],
  [label('Sponsoren','Sponsors','Sponsorlar'),row.sponsors]
 ])if(value){const fact=el('div');fact.append(el('dt',name),el('dd',value));facts.append(fact);}
 if(facts.childElementCount)root.append(facts);
 const now=berlinNow();
 if(row.status==='published'&&!past(row,now)&&(!row.deadline||row.deadline+'T'+(row.deadline_time||'23:59:59')>=now)&&safeUrl(row.registration_url))
  root.append(el('a',isWhatsAppRegistration(row.registration_url)?
   label('Zum WhatsApp-Kanal','Open WhatsApp channel','WhatsApp kanalını aç'):
   label('Zur Anmeldung','Register','Kayıt ol'),{href:safeUrl(row.registration_url),class:'button'}));
 root.append(...(legacy?.extras??[]));
 const unique=new Map((media??[]).map(item=>[item.path,item]));
 const ordered=[...unique.values()]
  .filter(item=>!isSupersededEventMedia(item)&&(!legacy?.photos?.length||!isImportedPhoto(item)))
  .sort((a,b)=>a.position-b.position);
 const signed=ordered.length?await result(mediaBucket().createSignedUrls(ordered.map(item=>item.path),3600)).catch(()=>[]):[];
 const urls=new Map(signed.filter(item=>item.signedUrl).map(item=>[item.path,item.signedUrl]));
 for(const item of ordered.filter(item=>item.kind==='documents'&&urls.has(item.path))){
  const link=el('a',item.title||item.alt||'PDF',{href:urls.get(item.path)});
  link.addEventListener('click',async event=>{
   if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
   event.preventDefault();
   location.assign(await mediaUrl(item.path).catch(()=>link.href));
  });
  const paragraph=el('p');paragraph.append(link);root.append(paragraph);
  if(item.description)root.append(el('p',item.description,{class:'event-copy'}));
 }
 if(actions)root.append(actions);
 const cover=ordered.find(item=>item.kind==='cover'&&urls.has(item.path));
 if(cover)gallery.append(eventPhoto(cover,label('Veranstaltungsbild','Event photo','Etkinlik görseli'),urls.get(cover.path)));
 const photos=ordered.filter(item=>item.kind==='gallery'&&urls.has(item.path));
 gallery.append(...(legacy?.photos??[]));
 const collages=new Set();
 const duplicates=await matchAlbumPhotos(legacy?.photos??[],photos.map(item=>urls.get(item.path)),collages);
 photos.filter(item=>!duplicates.has(urls.get(item.path))&&!collages.has(urls.get(item.path))).forEach((item,index)=>gallery.append(eventPhoto(item,label('Foto','Photo','Fotoğraf')+' '+(index+1),urls.get(item.path))));
 if(!gallery.childElementCount)inline.remove();
}
