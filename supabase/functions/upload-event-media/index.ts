import {createClient} from 'npm:@supabase/supabase-js@2.120.0';
const headers={'Access-Control-Allow-Origin':'https://kalem-ev.de','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Content-Type':'application/json','Cache-Control':'no-store'};
const reply=(status:number,message:string)=>new Response(JSON.stringify({message}),{status,headers});
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{headers});
 if(req.method!=='POST')return reply(405,'POST erforderlich');
 const url=Deno.env.get('SUPABASE_URL')!;
 const client=createClient(url,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false}});
 const token=req.headers.get('Authorization')?.replace(/^Bearer /,'');
 if(!token)return reply(401,'Anmeldung erforderlich');
 const {data:{user}}=await client.auth.getUser(token);
 if(!user)return reply(401,'Sitzung abgelaufen');
 const {data:profile}=await client.from('profiles').select('role,active').eq('id',user.id).maybeSingle();
 if(!profile?.active||!['admin','editor'].includes(profile.role))return reply(403,'Kein Zugriff');
 try{
  const form=await req.formData(),file=form.get('file'),kind=String(form.get('kind')),id=String(form.get('id'));
  if(!(file instanceof File)||!file.size||file.size>8388608||!['documents','cover','gallery'].includes(kind))return reply(400,'Datei prüfen');
  const field=(name:string)=>{const value=form.get(name);return typeof value==='string'?value.trim():'';};
  const media_title=field('title'),media_description=field('description'),media_alt=field('alt');
  if(media_title.length>160||media_description.length>2000||media_alt.length>1000)return reply(400,'Bildangaben sind zu lang');
  const bytes=new Uint8Array(await file.arrayBuffer()),ascii=(start:number,end:number)=>new TextDecoder().decode(bytes.slice(start,end));
  const pdf=kind==='documents';
  if(pdf?file.type!=='application/pdf'||ascii(0,5)!=='%PDF-':file.type!=='image/webp'||ascii(0,4)!=='RIFF'||ascii(8,12)!=='WEBP')return reply(400,'Dateiinhalt ungültig');
  const {data:event}=await client.from('events').select('id').eq('id',id).is('deleted_at',null).maybeSingle();
  if(!event)return reply(404,'Veranstaltung fehlt');
  const path='events/'+event.id+'/'+kind+'/'+crypto.randomUUID()+(pdf?'.pdf':'.webp');
  const bucket=client.storage.from('event-media');
  const {error}=await bucket.upload(path,bytes,{contentType:file.type});
  if(error)return reply(400,'Speichern fehlgeschlagen');
  const caller=createClient(url,Deno.env.get('SUPABASE_ANON_KEY')!,{global:{headers:{Authorization:'Bearer '+token}},auth:{persistSession:false}});
  const media={target:id,media_kind:kind,object_path:path,media_position:Number(form.get('position'))||0};
  const attached=media_title||media_description||media_alt
   ? await caller.rpc('attach_event_media_with_details',{...media,media_title,media_description,media_alt})
   : await caller.rpc('attach_event_media',media);
  if(attached.error){await bucket.remove([path]);return reply(409,'Zuordnung fehlgeschlagen');}
  if(attached.data)await bucket.remove([attached.data]);
  return reply(201,'Datei gespeichert');
 }catch{return reply(400,'Datei prüfen');}
});
