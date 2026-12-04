import {copyFile, mkdir, readFile, readdir, writeFile} from 'node:fs/promises';
import {dirname, join} from 'node:path';
import {load} from 'cheerio';

const root = 'dist';
const prefix = '/app';
const target = join(root, 'app');
const config = await readFile('src/assets/push-config.mjs', 'utf8');

async function* pages(directory, path = '') {
  for (const entry of await readdir(directory, {withFileTypes:true})) {
    if (['admin', 'app'].includes(entry.name) && entry.isDirectory()) continue;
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
  const $ = load(await readFile(join(root,path), 'utf8'));
  $('meta[name="robots"]').attr('content','noindex,follow');
  $('head').append('<meta name="apple-mobile-web-app-title" content="mein Kalem">');
  $('.header-inner > .menu').before('<span id="push-control"></span>');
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
  const destination = join(target,path);
  await mkdir(dirname(destination), {recursive:true});
  await writeFile(destination, $.html());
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
await mkdir(join(root,'.well-known'), {recursive:true});
await copyFile('src/content/assetlinks.json',join(root,'.well-known/assetlinks.json'));
