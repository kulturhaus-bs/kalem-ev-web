import sharp from 'sharp';
import { mkdir, copyFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { basename, extname } from 'node:path';
export const images = new Map();
export function checkAsset(file) {
  if (typeof file !== 'string' || !/^images\/[a-z0-9_./-]+$/i.test(file) ||
      file.split('/').includes('..') || !existsSync(file)) throw Error('Bilddatei fehlt: ' + file);
}
export async function buildAssets(files) {
  await mkdir('dist/media', { recursive:true });
  await Promise.all([...new Set(files.filter(Boolean))].map(async file => {
    checkAsset(file);
    const stem = file.slice(7, -extname(file).length).replaceAll('/','-');
    const source = sharp(file).rotate();
    const meta = await source.metadata();
    const { width, height } = meta.autoOrient ?? meta;
    const variants = await Promise.all([...new Set([Math.min(480,width),Math.min(960,width),Math.min(1600,width)])].map(async size => {
      const url = '/media/' + stem + '-' + size + '.webp';
      const bytes = await source.clone().resize({width:size}).webp({quality:82}).toBuffer();
      await writeFile('dist' + url,bytes);
      const revision = createHash('sha256').update(bytes).digest('hex').slice(0,12);
      return {url:url+'?v='+revision,size};
    }));
    images.set(file,{width,height,variants});
  }));
  const icon = sharp('images/favicon.png').trim();
  const names = new Map([[16,'favicon-16x16'],[32,'favicon-32x32'],[180,'apple-touch-icon'],[192,'android-chrome-192x192'],[512,'android-chrome-512x512']]);
  const squares = new Map(await Promise.all([16,32,48,180,192,512].map(async size => {
    const png = await icon.clone().resize(size,size,{fit:'contain',background:'#00000000'}).png().toBuffer();
    if (names.has(size)) await writeFile('dist/' + names.get(size) + '.png',png);
    return [size,png];
  })));
  const header = Buffer.alloc(54);
  header.writeUInt16LE(1,2);
  header.writeUInt16LE(3,4);
  let offset = header.length;
  [16,32,48].forEach((size,i) => {
    const index = 6 + i * 16;
    header[index] = header[index + 1] = size;
    header.writeUInt16LE(1,index + 4);
    header.writeUInt16LE(32,index + 6);
    header.writeUInt32LE(squares.get(size).length,index + 8);
    header.writeUInt32LE(offset,index + 12);
    offset += squares.get(size).length;
  });
  await writeFile('dist/favicon.ico',Buffer.concat([header,...[16,32,48].map(size=>squares.get(size))]));
  const logo = await sharp('images/logo.png').resize(880,450,{fit:'inside'}).png().toBuffer();
  await sharp({create:{width:1200,height:630,channels:3,background:'#ffffff'}})
    .composite([{input:logo,gravity:'center'}]).jpeg({quality:87}).toFile('dist/media/social.jpg');
}
export async function copyFlyer(file) {
  if (!file) return '';
  checkAsset(file);
  const target = '/media/' + basename(file);
  await copyFile(file,'dist' + target);
  return target;
}
