import { createClient } from '@supabase/supabase-js';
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
export async function renderEvent(root,row,media,lang='de'){
 const label=(de,en,tr)=>({de,en,tr})[lang]||de;
 root.append(el('h2',row.title),el('p',[row.start_date,row.start_time,row.end_date,row.end_time].filter(Boolean).join(' · ')));
 for(const value of [row.summary,row.description,row.venue,row.address,row.category,row.price,row.contact,row.sponsors])if(value)root.append(el('p',value));
 const now=berlinNow();
 if(row.status==='published'&&!past(row,now)&&(!row.deadline||row.deadline+'T'+(row.deadline_time||'23:59:59')>=now)&&safeUrl(row.registration_url))
  root.append(el('a',label('Zur Anmeldung','Register','Kayıt ol'),{href:safeUrl(row.registration_url),class:'button'}));
 for(const item of [...media].sort((a,b)=>(a.kind==='cover'?-1:b.kind==='cover'?1:a.position-b.position))){
  const {signedUrl}=await result(db.storage.from('event-media').createSignedUrl(item.path,60));
  root.append(item.kind==='documents'?el('a',item.alt||'PDF',{href:signedUrl}):el('img',null,{src:signedUrl,alt:item.alt,loading:'lazy'}));
 }
}
