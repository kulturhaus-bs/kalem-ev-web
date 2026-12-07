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

async function thumbnail(url) {
  try {
    const response=await fetch(url,{signal:AbortSignal.timeout(3500)});
    if (!response.ok) return null;
    const image=await createImageBitmap(await response.blob());
    try {
      const canvas=document.createElement('canvas');
      canvas.width=canvas.height=12;
      const context=canvas.getContext('2d',{willReadFrequently:true});
      context.drawImage(image,0,0,12,12);
      return context.getImageData(0,0,12,12).data;
    } finally { image.close(); }
  } catch { return null; }
}

export async function matchAlbumPhotos(saved, uploaded) {
  if (!saved.length || !uploaded.length) return new Map();
  const originals=await Promise.all(saved.map(photo=>thumbnail(photo.querySelector('img')?.src)));
  const matches=await Promise.all(uploaded.map(async url=>{
    const pixels=await thumbnail(url);
    if (!pixels) return null;
    const candidates=originals.flatMap((original,index)=>original &&
      pixels.reduce((sum,value,i)=>sum+Math.abs(value-original[i]),0)/pixels.length<5 ? [saved[index]] : []);
    return candidates.length===1 ? [url,candidates[0]] : null;
  }));
  return new Map(matches.filter(Boolean));
}
