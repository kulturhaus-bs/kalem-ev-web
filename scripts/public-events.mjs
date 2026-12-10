import { createClient } from '@supabase/supabase-js';

export async function publishedEvents() {
  const url = process.env.SUPABASE_URL || 'https://icvuybjcwixvemlyuvpt.supabase.co';
  const key = process.env.SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_7DxiEKfSiMhFYk44mmiPBg_6UbjyyTo';
  if (!key.startsWith('sb_publishable_')) throw Error('Publishable Key erforderlich');
  const db = createClient(url, key, {auth:{persistSession:false}});
  const rows = [];
  for (let offset=0;;offset+=500) {
    const { data,error } = await db.from('events')
      .select('id,slug,title,summary,description,start_date,start_time,end_date,end_time,venue,address')
      .in('status',['published','archived']).is('deleted_at',null).is('legacy_id',null)
      .order('slug').range(offset,offset+499);
    if (error) throw Error('Öffentliche Veranstaltungen konnten nicht geladen werden: '+error.message);
    rows.push(...data);
    if (data.length<500) return rows;
  }
}
