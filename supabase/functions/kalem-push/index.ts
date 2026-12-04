import {createClient} from 'npm:@supabase/supabase-js@2.120.0';
import webPush from 'npm:web-push@3.6.7';
import {timingSafeEqual} from 'node:crypto';

const origin = 'https://kalem-ev.de';
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth:{persistSession:false}
});
type Settings = {kalem_push_public_key:string; kalem_push_private_key:string; kalem_push_cron_token:string};
let cached: {expires:number; value:Settings} | undefined;
async function getSettings() {
  if(cached && cached.expires>Date.now()) return cached.value;
  const {data,error}=await db.rpc('read_app_push_settings');
  if(error) { console.error('Push settings unavailable',error.code); return null; }
  const value=data as Settings|null;
  if(!value?.kalem_push_public_key || !value.kalem_push_private_key || !value.kalem_push_cron_token) return null;
  cached={expires:Date.now()+60_000,value};
  return value;
}

type Sub = {endpoint:string; keys:{auth:string;p256dh:string}};
type Job = {job_id:string; subscription_id:string; endpoint:string; auth:string; p256dh:string;
  lang:'de'|'en'|'tr'; slug:string; title:string; kind:number; start_date:string;
  start_time:string|null; leased_until:string};

function isSubscription(value: unknown): value is Sub {
  try {
    const sub = value as Sub;
    const u = new URL(sub.endpoint);
    const allowed = u.hostname === 'fcm.googleapis.com' || u.hostname === 'updates.push.services.mozilla.com'
      || u.hostname === 'web.push.apple.com' || u.hostname.endsWith('.web.push.apple.com')
      || u.hostname.endsWith('.notify.windows.com');
    return allowed && u.protocol === 'https:' && !u.port && !u.username && !u.password
      && !u.hash && sub.endpoint.length <= 2048 && /^[\w-]{87}$/.test(sub.keys.p256dh)
      && /^[\w-]{22}$/.test(sub.keys.auth);
  } catch { return false; }
}

async function smallJson(req: Request) {
  if (!req.headers.get('content-type')?.startsWith('application/json')) throw Error('Expected JSON');
  const reader = req.body?.getReader();
  if (!reader) throw Error('Missing body');
  const decoder = new TextDecoder();
  let bytes = 0, text = '';
  try {
    for (;;) {
      const {value,done} = await reader.read();
      if (done) return JSON.parse(text + decoder.decode());
      bytes += value.length;
      if (bytes > 4096) { await reader.cancel(); throw Error('Request too large'); }
      text += decoder.decode(value,{stream:true});
    }
  } finally { reader.releaseLock(); }
}

const titles = {
  de:{fresh:'Neue Veranstaltung',reminder:(n:number)=>n===1?'Morgen findet die Veranstaltung statt':`Veranstaltung in ${n} Tagen`},
  en:{fresh:'New event',reminder:(n:number)=>n===1?'The event is tomorrow':`Event in ${n} days`},
  tr:{fresh:'Yeni etkinlik',reminder:(n:number)=>n===1?'Etkinlik yarın':`Etkinliğe ${n} gün kaldı`}
};

async function send(job: Job) {
  const prefix = job.lang === 'de' ? '/app/' : '/app/'+job.lang+'/';
  const date = new Intl.DateTimeFormat(job.lang,{dateStyle:'long',timeZone:'UTC'})
    .format(new Date(job.start_date+'T12:00:00Z'));
  const title = job.kind ? titles[job.lang].reminder(job.kind) : titles[job.lang].fresh;
  try {
    await webPush.sendNotification({endpoint:job.endpoint,keys:{auth:job.auth,p256dh:job.p256dh}},JSON.stringify({
      title, body:[job.title.slice(0,200),date,job.start_time?.slice(0,5)].filter(Boolean).join(' · '),
      tag:job.job_id, path:prefix+'veranstaltungen/?event='+encodeURIComponent(job.slug)
    }),{TTL:3600,timeout:6000});
  } catch (error) {
    const code = (error as {statusCode?:number}).statusCode;
    if (code === 404 || code === 410) {
      const result = await db.from('app_push_subscriptions').delete().eq('id',job.subscription_id);
      if (result.error) throw result.error;
    }
    return false;
  }
  const result = await db.from('app_push_jobs').update({sent_at:new Date().toISOString()})
    .eq('id',job.job_id).eq('leased_until',job.leased_until);
  if (result.error) throw result.error;
  return true;
}

function validCron(req: Request, cronToken:string) {
  const enc = new TextEncoder();
  const expected = enc.encode(cronToken);
  const actual = enc.encode(req.headers.get('x-kalem-cron') || '');
  return actual.length === expected.length && timingSafeEqual(actual,expected);
}

Deno.serve(async req => {
  const route = new URL(req.url).pathname.split('/').at(-1);
  const browser = req.headers.get('origin') === origin;
  const cors: Record<string,string> = {Vary:'Origin'};
  if (browser) cors['Access-Control-Allow-Origin'] = origin;
  const json = (status:number,data:unknown={}) => Response.json(data,{status,
    headers:{...cors,'Cache-Control':'no-store'}});
  if (req.method === 'OPTIONS' && browser) return new Response(null,{status:204,headers:{
    ...cors,'Access-Control-Allow-Methods':'GET, POST, DELETE',
    'Access-Control-Allow-Headers':'Content-Type','Access-Control-Max-Age':'600'
  }});
  if (!browser && (route !== 'dispatch' || req.method !== 'POST' || !req.headers.has('x-kalem-cron'))) return json(403);
  const settings=await getSettings();
  if (!settings) return json(503);
  if (route === 'dispatch' && req.method === 'POST') {
    if (!validCron(req,settings.kalem_push_cron_token)) return json(403);
    webPush.setVapidDetails('mailto:e.v.kalem@gmail.com',settings.kalem_push_public_key,settings.kalem_push_private_key);
    const {data,error} = await db.rpc('claim_app_push_jobs');
    if (error) { console.error('Push job claim failed',error.code); return json(500); }
    const jobs = (data || []) as Job[];
    let sent = 0;
    for (let i=0;i<jobs.length;i+=6) {
      const results = await Promise.allSettled(jobs.slice(i,i+6).map(send));
      sent += results.filter(result=>result.status==='fulfilled' && result.value).length;
    }
    return json(200,{claimed:jobs.length,sent});
  }
  if (!browser) return json(403);
  if (route === 'config' && req.method === 'GET') return json(200,{publicKey:settings.kalem_push_public_key});
  if (route !== 'subscription' || !['POST','DELETE'].includes(req.method)) return json(404);
  let data;
  try { data = await smallJson(req); } catch { return json(400); }
  const sub = req.method === 'POST' ? data?.subscription : data;
  if (!isSubscription(sub)) return json(400);
  if (req.method === 'DELETE') {
    const {error} = await db.from('app_push_subscriptions').delete().eq('endpoint',sub.endpoint).eq('auth',sub.keys.auth);
    return json(error ? 500 : 200);
  }
  const lang = ['de','en','tr'].includes(data.lang) ? data.lang : 'de';
  const saved = await db.rpc('save_app_push',{sub_endpoint:sub.endpoint,sub_auth:sub.keys.auth,sub_key:sub.keys.p256dh,sub_lang:lang});
  return json(saved.error ? 500 : saved.data ? 200 : 409);
});
