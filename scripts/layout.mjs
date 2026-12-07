import { images } from './assets.mjs';
import { readFileSync } from 'node:fs';
export const escape = value => String(value ?? '').replace(/[&<>"']/g,char => ({
  '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
})[char]);
export const link = (url,text,kind='') => '<a' + (kind ? ' class="' + kind + '"' : '') + ' href="' + escape(url) + '">' + escape(text) + '</a>';
const socialProfiles = [
  ['instagram','Instagram · @kalem.ev'],['facebook','Facebook'],['whatsapp','WhatsApp-Kanal']
].map(([key,label])=>({
  key,label,icon:readFileSync(new URL('../src/assets/social/'+key+'.svg',import.meta.url),'utf8')
    .replace('role="img"','aria-hidden="true" focusable="false" width="20" height="20" fill="currentColor"')
    .replace(/<title>[^<]*<\/title>/,'')
}));
export const socialLinks = site => '<div class="social-links">'+socialProfiles
  .filter(({key})=>site[key])
  .map(({key,label,icon})=>'<a class="social-'+key+'" href="'+escape(site[key])+'">'+icon+escape(label)+'</a>')
  .join('')+'</div>';
export const jsonLd = data => '<script type="application/ld+json">' + JSON.stringify(data).replaceAll('<','\\u003c') + '</script>';
export function image(file,alt='',options={}) {
  if (!file) return '';
  const {width,height,variants} = images.get(file);
  const chosen = variants[Math.min(1,variants.length-1)];
  return '<img src="' + chosen.url + '" srcset="' + variants.map(v=>v.url+' '+v.size+'w').join(', ') +
    '" sizes="' + (options.sizes ?? '(max-width: 700px) 100vw, 45vw') + '" width="' + width + '" height="' + height +
    '" alt="' + escape(alt) + '" decoding="async" ' + (options.priority ? 'fetchpriority="high"' : 'loading="lazy"') + '>';
}
export const contact = site => '<address>' + escape(site.street) + '<br>' + escape(site.city) + '<br>' +
  link('tel:'+site.phoneUrl,site.phone) + '<br>' + link('mailto:'+site.email,site.email) + '</address>';
export const legal = [['/satzung/','Satzung'],['/datenschutz/','Datenschutz'],['/impressum/','Impressum']];
export function layout(site,page,year,styleRevision) {
  const { path,title,description,content,crumbs=[],schema=[],noindex=false } = page;
  const canonical = site.domain + (page.canonical ?? path);
  const social = site.domain + (images.get(page.image)?.variants.at(-1).url ?? '/media/social.jpg');
  const current = url => path === url ? ' aria-current="page"' : path.startsWith(url) ? ' aria-current="location"' : '';
  const nav = items => items.map(([url,label])=>'<li><a href="'+url+'"'+current(url)+'>'+escape(label)+'</a></li>').join('');
  const breadcrumb = crumbs.length ? [['/','Startseite'],...crumbs,[path,title]] : [];
  const structured = [...schema];
  if (breadcrumb.length) structured.push({'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:breadcrumb.map(([url,name],i)=>({'@type':'ListItem',position:i+1,name,item:site.domain+url}))});
  const fullTitle = title + (title.includes(site.name) ? '' : ' | ' + site.name);
  return '<!doctype html><html lang="'+site.lang+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'+
    '<title>'+escape(fullTitle)+'</title><meta name="description" content="'+escape(description)+'"><link rel="canonical" href="'+canonical+'">'+
    '<meta name="robots" content="'+(noindex?'noindex,follow':'index,follow')+'">'+
    Object.entries({'og:title':fullTitle,'og:description':description,'og:image':social,'og:url':canonical,'og:type':page.type??'website','og:locale':'de_DE'})
      .map(([key,value])=>'<meta property="'+key+'" content="'+escape(value)+'">').join('')+
    Object.entries({'twitter:card':'summary_large_image','twitter:title':fullTitle,'twitter:description':description,'twitter:image':social})
      .map(([key,value])=>'<meta name="'+key+'" content="'+escape(value)+'">').join('')+
    '<link rel="icon" href="/favicon.ico" sizes="any"><link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">'+
    '<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png"><link rel="apple-touch-icon" href="/apple-touch-icon.png">'+
    '<link rel="manifest" href="/site.webmanifest"><meta name="theme-color" content="#183D36"><link rel="stylesheet" href="/site.css?v='+styleRevision+'">'+
    '<script>document.documentElement.classList.add("js")</script><script src="/site.mjs" type="module"></script>'+structured.map(jsonLd).join('')+'</head><body>'+
    '<a class="skip" href="#inhalt">Zum Inhalt</a><header class="site-header"><div class="shell header-inner">'+
    '<a class="brand" href="/" aria-label="KALEM e.V. – Startseite">'+image('images/logo.png','KALEM e.V. – Kultur Miteinander Erleben',{priority:true,sizes:'180px'})+'</a>'+
    '<div class="header-actions">'+
    '<button type="button" class="menu" aria-controls="navigation" aria-expanded="false"><span aria-hidden="true">☰</span> Menü</button></div>'+
    '<nav id="navigation" aria-label="Hauptnavigation"><ul>'+nav(site.navigation)+'</ul></nav></div></header>'+
    '<main id="inhalt" tabindex="-1">'+(breadcrumb.length?'<nav class="shell crumbs" aria-label="Brotkrumennavigation"><ol>'+nav(breadcrumb)+'</ol></nav>':'')+content+'</main>'+
    '<footer class="site-footer"><div class="shell footer-grid"><div><a class="brand" href="/" aria-label="Startseite">'+image('images/logo.png','KALEM e.V.',{sizes:'180px'})+
    '</a><p>Bildung und kulturelle Begegnung in Gifhorn.</p></div><nav aria-label="Weitere Seiten"><ul>'+
    nav([['/mitgliedsantrag/','Mitgliedsantrag'],['/spenden/','Spenden'],['/projekte/','Projekte'],['/partner/','Kooperationspartner'],['/veranstaltungen/archiv/','Veranstaltungsarchiv'],...legal])+
    '</ul></nav><div>'+contact(site)+socialLinks(site)+'</div></div><div class="shell copyright">© '+year+' KALEM e.V.</div></footer></body></html>';
}
