// This uploaded composite is represented by four individual photos in the website album.
const replacedCollages = new Set([
  'events/88a29900-f027-4d1c-a6d9-7639284e17e3/gallery/9e919c2e6e9371f64a4369bc7189d0dd.webp'
]);

export function isReplacedCollage(item) {
  return replacedCollages.has(item.path);
}

export async function savedAlbum(id, lang='de') {
  if (!id || !/^[a-z0-9-]+$/.test(id)) return;
  try {
    const response=await fetch('/event-content/'+lang+'/'+id+'.json');
    if (!response.ok) return;
    const {html}=await response.json();
    const page=new DOMParser().parseFromString(html,'text/html');
    return {
      extras:[...page.querySelectorAll('[data-event-extra]')],
      photos:[...page.querySelectorAll('[data-event-album] [data-gallery] > figure')]
    };
  } catch { return; }
}

async function thumbnail(url, includeQuadrants=false) {
  try {
    const response=await fetch(url,{signal:AbortSignal.timeout(3500)});
    if (!response.ok) return null;
    const image=await createImageBitmap(await response.blob());
    try {
      const canvas=document.createElement('canvas');
      canvas.width=canvas.height=12;
      const context=canvas.getContext('2d',{willReadFrequently:true});
      const sample=(x,y,width,height)=>{
        context.clearRect(0,0,12,12);
        context.drawImage(image,x*image.width,y*image.height,width*image.width,height*image.height,0,0,12,12);
        return context.getImageData(0,0,12,12).data;
      };
      return {whole:sample(0,0,1,1),quadrants:includeQuadrants?
        [[0,0],[.5,0],[0,.5],[.5,.5]].map(([x,y])=>sample(x,y,.5,.5)):[]};
    } finally { image.close(); }
  } catch { return null; }
}

export async function matchAlbumPhotos(saved, uploaded, collages=new Set()) {
  if (!saved.length || !uploaded.length) return new Map();
  const originals=await Promise.all(saved.map(photo=>thumbnail(photo.querySelector('img')?.src)));
  const matches=await Promise.all(uploaded.map(async url=>{
    const sample=await thumbnail(url,saved.length>=4);
    if (!sample) return null;
    const findMatches=pixels=>originals.flatMap((original,index)=>original &&
      pixels.reduce((sum,value,i)=>sum+Math.abs(value-original.whole[i]),0)/pixels.length<8 ? [saved[index]] : []);
    const candidates=findMatches(sample.whole);
    if (sample.quadrants.length) {
      const parts=sample.quadrants.map(findMatches);
      if(parts.every(part=>part.length===1)&&new Set(parts.flat()).size===4) collages.add(url);
    }
    return candidates.length===1 ? [url,candidates[0]] : null;
  }));
  return new Map(matches.filter(Boolean));
}
