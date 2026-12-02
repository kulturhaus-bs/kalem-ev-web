import { createClient } from 'npm:@supabase/supabase-js@2';
const domain = 'https://kalem-ev.de';
const url = Deno.env.get('SUPABASE_URL')!;
const redirectTo = domain + '/admin/';
Deno.serve(async request => {
 const headers = {'Access-Control-Allow-Origin':domain,'Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Content-Type':'application/json','Cache-Control':'no-store'};
 const reply=(status:number,message:string)=>new Response(JSON.stringify({message}),{status,headers});
 if(request.method==='OPTIONS') return new Response(null,{headers});
 if(request.method!=='POST') return reply(405,'POST erforderlich');
 const client=createClient(url,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false,autoRefreshToken:false}});
 const token=request.headers.get('Authorization')?.replace(/^Bearer /,'');
 if(!token) return reply(401,'Anmeldung erforderlich');
 const {data:{user},error}=await client.auth.getUser(token);
 if(error||!user) return reply(401,'Sitzung abgelaufen');
 const {data:profile}=await client.from('profiles').select('role,active').eq('id',user.id).maybeSingle();
 if(!profile?.active||profile.role!=='admin') return reply(403,'Administrator erforderlich');
 const caller=createClient(url,Deno.env.get('SUPABASE_ANON_KEY')!,{global:{headers:{Authorization:'Bearer '+token}},auth:{persistSession:false}});
 try {
  const {action,email,id,role,active}=await request.json();
  if(action==='invite'){
   if(!['admin','editor'].includes(role)||typeof email!=='string'||email.length>254) return reply(400,'Eingaben prüfen');
   const invitation=await client.auth.admin.inviteUserByEmail(email,{redirectTo});
   if(invitation.error||!invitation.data.user) return reply(400,'Einladung fehlgeschlagen. SMTP und Benutzerliste prüfen.');
   const result=await caller.rpc('finish_invitation',{target:invitation.data.user.id,new_role:role});
   if(result.error) return reply(409,'Einladung erstellt. Profil im Dashboard prüfen.');
  } else {
   const {data:target}=await client.from('profiles').select('id,email').eq('id',id).maybeSingle();
   if(!target) return reply(404,'Profil fehlt');
   if(action==='reset'){
    const result=await client.auth.resetPasswordForEmail(target.email,{redirectTo});
    if(result.error) return reply(400,'Versand fehlgeschlagen');
   } else if(action==='update'&&id!==user.id&&['admin','editor'].includes(role)&&typeof active==='boolean'){
    const result=await caller.rpc('admin_profile_change',{target:id,new_role:role,new_active:active});
    if(result.error) return reply(409,'Änderung fehlgeschlagen');
   } else return reply(400,'Aktion nicht zulässig');
  }
  return reply(200,'Gespeichert');
 } catch {return reply(400,'Anfrage prüfen');}
});
