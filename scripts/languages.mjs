import { load } from 'cheerio';
import { readFileSync } from 'node:fs';
import { jsonLd } from './layout.mjs';

export const languages = {de:'Deutsch', en:'English', tr:'Türkçe'};
export const localizedPath = (path,lang) => lang === 'de' ? path : '/' + lang + path;
export const catalogue = JSON.parse(readFileSync('src/data/translations.json','utf8'));
export const missing = new Set();
const monthNames = 'Januar Februar März April Mai Juni Juli August September Oktober November Dezember'.split(' ');
const clean = value => value.trim().replace(/\s+/gu,' ');
function translate(raw,lang) {
  const key = clean(raw);
  if (!key || !/\p{L}/u.test(key)) return raw;
  const timed = /^(\d{1,2}\. \S+ \d{4}) · (\d\d:\d\d) Uhr(?: · Ende (\d\d:\d\d) Uhr)?$/.exec(key);
  if (timed) return translate(timed[1],lang)+' · '+timed[2]+(timed[3]?' – '+timed[3]:'');
  if (key.endsWith(' | KALEM e.V.')) return translate(key.slice(0,-' | KALEM e.V.'.length),lang)+' | KALEM e.V.';
  const date = /^(\d{1,2})\. (\S+) (\d{4})$/.exec(key);
  if (date && monthNames.includes(date[2])) {
    return new Intl.DateTimeFormat(lang,{dateStyle:'long',timeZone:'UTC'}).format(Date.UTC(+date[3],monthNames.indexOf(date[2]),+date[1]));
  }
  if (/^© \d{4} KALEM e\.V\.$/.test(key)) return raw;
  const entry = catalogue[key]?.[lang];
  if (!entry) { missing.add(key); return raw; }
  return raw.replace(/\S[\s\S]*\S|\S/u,()=>entry);
}

export function localize(html,item,lang,paths,domain) {
  const $ = load(html);
  const local = path => localizedPath(path,lang);
  const url = domain+local(item.path);
  if (lang !== 'de') {
    $('html').attr('lang',lang);
    $('title, body *').not('script,style').contents().each((_,node)=>{
      if (node.type==='text') node.data=translate(node.data,lang);
    });
    for (const attr of ['alt','aria-label','data-caption']) {
      $('['+attr+']').each((_,el)=>$(el).attr(attr,translate($(el).attr(attr),lang)));
    }
    $('a[href]').each((_,el)=>{
      const href=$(el).attr('href');
      const [path]=href.split(/[?#]/);
      if (paths.has(path)) $(el).attr('href',local(path)+href.slice(path.length));
    });
    $('link[rel="canonical"]').attr('href',url);
    $('meta[property="og:url"]').attr('content',url);
    $('meta[property="og:locale"]').attr('content',lang==='tr'?'tr_TR':'en_GB');
    $('meta[name="description"],meta[property="og:description"],meta[name="twitter:description"],meta[property="og:title"],meta[name="twitter:title"]').each((_,el)=>$(el).attr('content',translate($(el).attr('content'),lang)));
    $('script[type="application/ld+json"]').each((_,el)=>{
      const data=JSON.parse($(el).text(),(key,val)=>{
        if(typeof val!=='string') return val;
        if(val.startsWith(domain) && paths.has(val.slice(domain.length))) return domain+local(val.slice(domain.length));
        return ['name','description'].includes(key)?translate(val,lang):val;
      });
      $(el).text(JSON.stringify(data).replaceAll('<','\\u003c'));
    });
    // Preserve filter values across locales while translating the option labels.
    const options=load(html)('option').toArray();
    $('option').each((i,el)=>$(el).attr('value',options[i].attribs.value??$(options[i]).text()));
    if (['/satzung/','/datenschutz/','/impressum/'].includes(item.path)) {
      const notice=$('<p class="shell"></p>').text(lang==='en'?'Translation for reference. ':'Bilgilendirme amaçlı çeviri. ');
      notice.append($('<a lang="de">Deutsches Original</a>').attr('href',item.path));
      $('main .page-lead').after(notice);
    }
  }
  const nav=$('<nav class="language-picker"></nav>').attr('aria-label', {de:'Sprache',en:'Language',tr:'Dil'}[lang]);
  for (const [code,name] of Object.entries(languages)) {
    const href=localizedPath(item.path,code);
    const anchor=$('<a></a>').attr({href,lang:code,hreflang:code}).text(name);
    anchor.prepend($('<span aria-hidden="true"></span>').addClass('language-flag flag-'+code));
    if(code===lang) anchor.attr('aria-current','page');
    nav.append(anchor);
    $('head').append($('<link>').attr({rel:'alternate',hreflang:code,href:domain+href}));
  }
  $('.site-header').prepend($('<div class="shell language-row"></div>').append(nav));
  if (item.cmsEvent) {
    const event=item.cmsEvent;
    const title=event.title+' | KALEM e.V.';
    $('title').text(title);
    $('meta[property="og:title"],meta[name="twitter:title"]').attr('content',title);
    $('meta[name="description"],meta[property="og:description"],meta[name="twitter:description"]').attr('content',event.summary||event.title);
    $('main .page-lead h1').text(event.title);
    const details=$('<article class="shell section prose"></article>').attr('data-cms-event',event.slug);
    const date=new Intl.DateTimeFormat(lang,{dateStyle:'long',timeZone:'UTC'});
    const format=value=>date.format(new Date(value+'T12:00:00Z'));
    details.append($('<p></p>').text([format(event.start_date),event.start_time?.slice(0,5),event.end_date&&event.end_date!==event.start_date?format(event.end_date):null,event.end_time?.slice(0,5)].filter(Boolean).join(' · ')));
    for (const text of [event.venue,event.address,event.summary,...event.description.split(/\n+/)].filter(Boolean)) details.append($('<p></p>').text(text));
    const label={de:'Anmeldung und Bilder',en:'Registration and photos',tr:'Kayıt ve fotoğraflar'}[lang];
    details.append($('<a class="button"></a>').text(label).attr('href',local('/veranstaltungen/')+'?event='+encodeURIComponent(event.slug)));
    if(item.calendarUntil)details.append($('<a class="button"></a>').text({de:'Zum Kalender hinzufügen',en:'Add to calendar',tr:'Takvime ekle'}[lang])
      .attr({'href':item.path+'termin.ics','data-calendar-until':item.calendarUntil}));
    $('main').append(details);
    if (event.venue && event.address) {
      $('head').append(jsonLd({'@context':'https://schema.org','@type':'Event',name:event.title,
        description:event.summary||event.description,url,startDate:event.start_date,
        ...(event.end_date?{endDate:event.end_date}:{}),
        location:{'@type':'Place',name:event.venue,address:event.address},
        organizer:{'@type':'Organization',name:'KALEM e.V.',url:domain}}));
    }
  }
  return $.html();
}
