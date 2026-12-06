import {build} from 'esbuild';
import {images} from './assets.mjs';
import {photoFiles} from '../src/portal/event-photos.mjs';
import {mkdir,writeFile,copyFile} from 'node:fs/promises';
export async function buildPortal(logo,legacyPaths,projectFiles,eventCovers){
 const url=process.env.SUPABASE_URL||'https://icvuybjcwixvemlyuvpt.supabase.co';
 const key=process.env.SUPABASE_PUBLISHABLE_KEY||'sb_publishable_7DxiEKfSiMhFYk44mmiPBg_6UbjyyTo';
 if(!key.startsWith('sb_publishable_'))throw Error('Publishable Key erforderlich');
 await mkdir('dist/admin',{recursive:true});
 const photos=Object.fromEntries(photoFiles.map(file=>[file,images.get(file).variants[0].url]));
 const projectImages=Object.fromEntries(projectFiles.map(file=>[file,images.get(file)]));
 await build({entryPoints:{'admin/portal':'src/portal/admin.mjs','public-events':'src/portal/public.mjs'},outdir:'dist',outExtension:{'.js':'.mjs'},bundle:true,format:'esm',target:'es2022',minify:true,define:{EVENT_PHOTOS:JSON.stringify(photos),EVENT_COVERS:JSON.stringify(eventCovers),LEGACY_EVENT_PATHS:JSON.stringify(legacyPaths),PROJECT_IMAGES:JSON.stringify(projectImages),SUPABASE_URL:JSON.stringify(url),SUPABASE_PUBLISHABLE_KEY:JSON.stringify(key)}});
 await writeFile('dist/admin/index.html','<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer"><meta name="description" content="Veranstaltungsverwaltung von KALEM e.V."><link rel="canonical" href="https://kalem-ev.de/admin/"><link rel="stylesheet" href="/site.css"><link rel="stylesheet" href="/admin/portal.css"><title>Verwaltung | KALEM e.V.</title></head><body><header class="site-header"><div class="shell header-inner"><a class="brand" href="/"><img src="'+logo.url+'" width="180" height="60" alt="KALEM e.V."></a><strong>Veranstaltungsverwaltung</strong></div></header><div class="shell workspace"><nav id="admin-nav" aria-label="Verwaltung"></nav><div><p id="notice" role="status"></p><main><h1>Verwaltung</h1><p>Anmeldung wird geladen …</p></main></div></div><script src="/admin/portal.mjs" type="module"></script></body></html>');
 await copyFile('src/portal/portal.css','dist/admin/portal.css');
}
