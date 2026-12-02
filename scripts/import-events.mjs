import {readFile,readdir,access} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createClient} from '@supabase/supabase-js';
import sharp from 'sharp';
const apply=process.argv.includes('--apply');
const db=apply?createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false}}):null;
const result=async query=>{const {data,error}=await query;if(error)throw error;return data;};
const files=(await readdir('src/data/events')).filter(f=>f.endsWith('.json')).sort();
const partners=JSON.parse(await readFile('src/data/partners.json','utf8'));
const site=JSON.parse(await readFile('src/data/site.json','utf8'));
let count=0,mediaCount=0;
for(const file of files){
 const e=JSON.parse(await readFile('src/data/events/'+file,'utf8'));
 if(e.directLink)continue;
 const fields={legacy_id:e.id,title:e.title,start_date:e.startDate,summary:e.description,
 description:[e.subtitle,e.audience,e.organizer,e.status,e.attendance,...(e.program||[]),e.report,e.website,e.directions].filter(Boolean).join('\n\n'),
 end_date:e.endDate,start_time:e.startTime,end_time:e.endTime,venue:e.venue,address:e.address,category:e.category,registration_url:['abgesagt','verschoben'].includes(e.status)?undefined:e.registrationUrl,deadline:e.registrationDeadline,deadline_time:e.registrationDeadlineTime,price:e.fee,contact:e.contact===true?site.email:e.contact,
 sponsors:partners.filter(p=>p.events?.includes(e.id)).map(p=>p.name).join(', ')};
 const assets=[[e.image,'cover',e.imageAlt],...(e.gallery||[]).map((path,i)=>[path,'gallery',e.galleryAlt?.[i]||e.galleryCaptions?.[i]]),[e.flyer,'documents','Flyer']].filter(([p])=>p);
 for(const [path] of assets)await access(path);
 count++;mediaCount+=assets.length;
 if(!apply)continue;
 let row=await result(db.from('events').select('id,imported_at').eq('legacy_id',e.id).maybeSingle());
 if(row?.imported_at)continue;
 if(!row)row=await result(db.from('events').insert(fields).select('id').single());
 for(const [i,[source,kind,alt]] of assets.entries()){
  const pdf=kind==='documents';
  if(pdf&&!source.toLowerCase().endsWith('.pdf'))throw Error('Flyer prüfen: '+source);
  const digest=createHash('sha256').update(source+'-'+i).digest('hex').slice(0,32);
  const path='events/'+row.id+'/'+kind+'/'+digest+(pdf?'.pdf':'.webp');
  if(await result(db.from('event_media').select('id').eq('path',path).maybeSingle()))continue;
  const bytes=pdf?await readFile(source):await sharp(source).resize({width:1800,withoutEnlargement:true}).webp({quality:84}).toBuffer();
  await result(db.storage.from('event-media').upload(path,bytes,{contentType:pdf?'application/pdf':'image/webp',upsert:true}));
  await result(db.from('event_media').insert({event_id:row.id,path,kind,alt:alt||'',position:i}));
 }
 await result(db.from('events').update({status:'published',imported_at:new Date().toISOString()}).eq('id',row.id).is('imported_at',null));
}
console.log((apply?'Import abgeschlossen':'Trockenlauf')+' – '+count+' öffentliche Termine, '+mediaCount+' Mediendateien.');
