import {copyFile, mkdir, readFile, readdir, writeFile} from 'node:fs/promises';
import {dirname, join} from 'node:path';
import {load} from 'cheerio';

const root = 'dist';
const prefix = '/app';
const target = join(root, 'app');
const config = await readFile('src/assets/push-config.mjs', 'utf8');
const installLabels = {
  de:'mein Kalem installieren',
  en:'Install mein Kalem',
  tr:'mein Kalem’i yükle'
};
function installContent($,control,label) {
  const icon=$('<img>').attr({src:'/android-chrome-192x192.png',width:32,height:32,alt:''});
  return control.addClass('button button-outline app-install-button').append(icon,$('<span>').text(label));
}

async function* pages(directory, path = '') {
  for (const entry of await readdir(directory, {withFileTypes:true})) {
    if (['admin', 'app', 'event-content'].includes(entry.name) && entry.isDirectory()) continue;
    const next = join(path, entry.name);
    if (entry.isDirectory()) yield* pages(join(directory, entry.name), next);
    else if (entry.name.endsWith('.html') && !entry.name.startsWith('google')) yield next;
  }
}

const files = [];
for await (const path of pages(root)) files.push(path);
const routes = new Set(files.map(path => '/' + path.replaceAll('\\', '/').replace(/index\.html$/, '')));
const scopedAssets = new Set(['/site.css','/site.mjs','/site.webmanifest','/public-events.mjs']);
for (const path of files) {
  const source = join(root,path);
  const html = await readFile(source, 'utf8');
  const $ = load(html);
  const lang = $('html').attr('lang');
  const installLabel = installLabels[lang] ?? installLabels.de;
  const homeActions = $('main > .hero .hero-actions').first();
  $('meta[name="robots"]').attr('content','noindex,follow');
  $('head').append('<meta name="apple-mobile-web-app-title" content="mein Kalem">');
  $('.header-actions > .menu').before('<span id="push-control"></span>');
  $('[href], [src]').each(function () {
    const node = $(this);
    for (const attr of ['href','src']) {
      const value = node.attr(attr);
      if (!value?.startsWith('/') || value.startsWith('//')) continue;
      const clean = value.split(/[?#]/, 1)[0];
      if (routes.has(clean) || scopedAssets.has(clean)) node.attr(attr, prefix + value);
    }
  });
  const homeEvents = $('[data-home-events]').closest('section');
  if (homeEvents.length) $('main > .hero').after(homeEvents);
  const install = installContent($,$('<button type="button" id="app-install" hidden></button>'),installLabel);
  if (homeActions.length) homeActions.append(install);
  else $('.site-footer .copyright').before($('<div class="shell footer-install"></div>').append(install));
  $('head').append('<script type="module" src="/app/install.mjs"></script>');
  const destination = join(target,path);
  await mkdir(dirname(destination), {recursive:true});
  await writeFile(destination, $.html());

  if (homeActions.length) {
    const main = load(html);
    const locale = lang && lang !== 'de' ? lang+'/' : '';
    const entry = installContent(main,main('<a></a>').attr('href',prefix+'/'+locale+'#app-install'),installLabel);
    main('main > .hero .hero-actions').first().append(entry);
    await writeFile(source, main.html());
  }
}

const manifest = JSON.parse(await readFile(join(root,'site.webmanifest'),'utf8'));
Object.assign(manifest,{id:'/app/',start_url:'/app/',scope:'/app/',name:'mein Kalem',short_name:'mein Kalem'});
await writeFile(join(target,'site.webmanifest'), JSON.stringify(manifest));
await writeFile(join(target,'site.css'), (await readFile(join(root,'site.css'),'utf8'))+'\n'+
  await readFile('src/assets/visitor.css','utf8'));
await writeFile(join(target,'push-config.mjs'), config);
for (const file of ['site.mjs','push.mjs','sw.js','public-events.mjs']) {
  const source = file === 'push.mjs' ? 'src/assets/push.mjs' : join(root,file);
  await copyFile(source,join(target,file));
}
await copyFile('src/assets/install.mjs',join(target,'install.mjs'));
await mkdir(join(root,'.well-known'), {recursive:true});
await copyFile('src/content/assetlinks.json',join(root,'.well-known/assetlinks.json'));
