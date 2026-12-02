import {db,el,result,past,renderEvent} from './shared.mjs';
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
 const rows=await result(db.from('events').select('id,title,slug,category,start_date,end_date,end_time,summary,status,legacy_id').order('start_date'));
 if(!rows.length)return;
 const home=document.querySelector('[data-home-events]');
 const root=home||document.querySelector('[data-filter]');
 if(!root)return;
 const form=root.querySelector('form');
 const sections=root.querySelectorAll('section');
 for(const r of rows){
  const ended=r.status==='archived'||past(r);
  if((archive&&!ended)||(home&&ended))continue;
  const legacy=root.querySelector('[data-legacy="'+CSS.escape(r.legacy_id||'__none')+'"]');
  legacy?.remove();
  const target=home|| (archive?root:(ended?sections[sections.length-1]:sections[0]));
  target.querySelector(':scope > p:not([class])')?.remove();
  const card=el('article',null,{class:'event-row','data-item':'','data-year':r.start_date.slice(0,4),'data-category':r.category,'data-date':r.start_date});
  const body=el('div');const h=el('h3');h.append(el('a',r.title,{href:base+'?event='+encodeURIComponent(r.slug)}));
  body.append(el('time',r.start_date,{datetime:r.start_date}),h,el('p',r.summary));card.append(body);
  const sibling=[...target.querySelectorAll(':scope > [data-item]')].find(x=>ended?x.dataset.date<r.start_date:x.dataset.date>r.start_date);
  target.insertBefore(card,sibling||null);
  for(const [name,value] of [['category',r.category],['year',r.start_date.slice(0,4)]]){
   const select=form?.elements[name];if(select&&value&&![...select.options].some(o=>o.value===value))select.add(new Option(value,value));
  }
 }
 if(home)[...home.querySelectorAll('[data-item]')].slice(3).forEach(item=>item.remove());
 form?.dispatchEvent(new Event('input'));
}
load().catch(()=>{if(slug)main.replaceChildren(el('p',word('Die Veranstaltung konnte nicht geladen werden.','Unable to load event.','Etkinlik yüklenemedi.'),{class:'shell'}));});
