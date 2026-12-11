import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync,readFileSync,readdirSync } from 'node:fs';
import { join } from 'node:path';
import { load } from 'cheerio';
import { berlinClock } from '../scripts/events.mjs';
const domain = 'https://kalem-ev.de';
const verificationFile = 'googlef89358da9d166450.html';
const parse = path => load(readFileSync(path,'utf8'));
const targets = new Map(readdirSync('dist',{recursive:true})
  .filter(name=>name.endsWith('.html') && name!==verificationFile).map(name=>{
    const route = ('/'+name.replaceAll('\\','/')).replace(/index\.html$/,'');
    return [route,parse(join('dist',name))];
  }));
test('Produktionsseiten, interne Links, Assets, Sprungmarken und Metadaten',()=>{
  assert.ok(targets.size >= 23);
  for (const [route,$] of targets) {
    const lang = route.match(/^\/(?:app\/)?(en|tr)\//)?.[1] ?? 'de';
    assert.equal($('html').attr('lang'),lang,route);
    if(route!=='/admin/'){
      assert.equal($('.language-picker a').length,3,route);
      assert.equal($('.language-picker [aria-current]').attr('href'),route);
    }
    assert.equal($('main h1').length,1,route);
    assert.equal($('title').length,1,route);
    assert.ok($('meta[name="description"]').attr('content'),route);
    const canonical = $('link[rel="canonical"]').attr('href');
    assert.ok(canonical.startsWith(domain+'/'),route);
    if (!$('meta[name="robots"]').attr('content').includes('noindex')) assert.equal(canonical,domain+route);
    const ids = $('[id]').map((_,el)=>$(el).attr('id')).get();
    assert.equal(new Set(ids).size,ids.length,route);
    $('script[type="application/ld+json"]').each((_,el)=>assert.ok(JSON.parse($(el).text())['@type'],route));
    $('[href],[src],[srcset]').each((_,el)=>{
      const element = $(el);
      for (const value of [element.attr('href'),element.attr('src'),
        ...(element.attr('srcset')??'').split(',').map(part=>part.trim().split(' ')[0])].filter(Boolean)) {
        const url = new URL(value,domain+route);
        assert.ok(!['javascript:','http:'].includes(url.protocol),route+' '+value);
        if (url.origin !== domain) {
          assert.ok(!el.attribs.src,route+' lädt externen Inhalt '+value);
          continue;
        }
        const target = targets.get(url.pathname);
        assert.ok(target || existsSync('dist'+url.pathname),route+' '+value);
        if (target && url.hash) {
          const id = decodeURIComponent(url.hash.slice(1));
          assert.ok(target('[id]').toArray().some(el=>el.attribs.id===id),route+' '+value);
        }
      }
      if (el.name==='img') assert.ok('alt' in el.attribs && el.attribs.width && el.attribs.height,route);
    });
  }
});
test('Sitemap, robots.txt, CNAME, Satzung und öffentliche Dateien',()=>{
  const sitemap = load(readFileSync('dist/sitemap.xml','utf8'),{xmlMode:true});
  const urls = sitemap('loc').map((_,el)=>sitemap(el).text()).get();
  for (const [route,$] of targets) assert.equal(urls.includes(domain+route),!$('meta[name="robots"]').attr('content').includes('noindex'),route);
  assert.match(readFileSync('dist/robots.txt','utf8'),/Sitemap: https:\/\/kalem-ev.de\/sitemap.xml/);
  assert.equal(readFileSync('dist/CNAME','utf8').trim(),'kalem-ev.de');
  assert.equal(readFileSync('dist/'+verificationFile,'utf8').trimEnd(),'google-site-verification: '+verificationFile);
  assert.equal(targets.get('/satzung/')('main h2').length,15);
  for (const path of ['dist/docs','dist/src','dist/.github','dist/package.json']) assert.ok(!existsSync(path),path);
});

test('Iftar-Einladung ist ausschließlich über den Direktlink erreichbar',()=>{
  const path = '/iftar-anmeldung-2027/';
  const invitation = targets.get(path);
  assert.equal(invitation('h1').text(),'Sharing Ramadan');
  assert.match(invitation('meta[name="robots"]').attr('content'),/noindex/);
  assert.ok(!existsSync('dist/veranstaltungen/2027/iftar-abend'));
  assert.match(readFileSync('dist'+path+'termin.ics','utf8'),/DTSTART;TZID=Europe\/Berlin:20270219T170000/);
  assert.match(readFileSync('dist'+path+'termin.ics','utf8'),/DTEND;TZID=Europe\/Berlin:20270219T203000/);
  const calendarButton=invitation('a[href="'+path+'termin.ics"]');
  const beforeEnd=berlinClock(process.env.KALEM_BUILD_DATE?new Date(process.env.KALEM_BUILD_DATE):undefined)<'2027-02-19T20:30';
  assert.equal(calendarButton.text(),beforeEnd?'Zum Kalender hinzufügen':'');
  if(beforeEnd)assert.equal(calendarButton.attr('data-calendar-until'),'2027-02-19T20:30:00');
  assert.match(invitation('.event-flyer img').attr('src'),/interkultureller-iftar-2027-flyer-2030/);
  for (const [route,$] of targets) {
    if (route.replace(/^\/app(?=\/)/,'').replace(/^\/(en|tr)(?=\/)/,'') !== path) assert.ok(!$.html().includes(path),route);
    else assert.match($('meta[name="robots"]').attr('content'),/noindex/);
  }
  assert.ok(!readFileSync('dist/sitemap.xml','utf8').includes(path));
});

test('Besucher-App behält Navigation, Sprache und Installation unter /app/',()=>{
  assert.equal(targets.get('/app/')('.header-inner #push-control').length,1);
  assert.equal(targets.get('/')('#push-control').length,0);
  assert.equal(targets.get('/app/en/')('#navigation a[href="/app/en/veranstaltungen/"]').length,1);
  const manifest=JSON.parse(readFileSync('dist/app/site.webmanifest','utf8'));
  assert.equal(manifest.scope,'/app/');
  assert.equal(manifest.start_url,'/app/');
  const [android]=JSON.parse(readFileSync('dist/.well-known/assetlinks.json','utf8'));
  assert.equal(android.target.package_name,'de.kalemev.meinkalem');
});
