import sharp from 'sharp';
import {checkAsset,images} from './assets.mjs';
import {coverLogo,eventCoverPhoto} from '../src/portal/event-photos.mjs';

async function buildCover(event) {
  const photo=eventCoverPhoto(event);
  const file=photo||coverLogo;
  checkAsset(file);
  const source=sharp(file).rotate();
  const variants=await Promise.all([480,960].map(async width=>{
    const height=width*9/16;
    const url='/media/veranstaltung-'+event.id+'-'+width+'.webp';
    if(photo){
      await source.clone().resize(width,height,{fit:'cover',position:sharp.strategy.attention}).webp({quality:82}).toFile('dist'+url);
    }else{
      const logo=await source.clone().resize({width:Math.round(width*.65),height:Math.round(height*.65),fit:'inside'}).png().toBuffer();
      await sharp({create:{width,height,channels:3,background:'#f7f7f2'}}).composite([{input:logo,gravity:'center'}]).webp({quality:90}).toFile('dist'+url);
    }
    return {url,size:width};
  }));
  images.set(event.id,{width:960,height:540,variants});
  return [event.id,variants[0].url];
}

export async function buildEventCovers(events) {
  return Object.fromEntries(await Promise.all(events.map(buildCover)));
}
