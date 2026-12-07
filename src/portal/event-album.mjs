// Audited storage objects superseded by individual photos or the event logo.
const supersededMedia = new Set([
  'events/2009d0b8-5df7-427a-a4ae-17075ecf541b/gallery/bb4d39b226312f629ad334c5b85cda7f.webp',
  'events/febcffd9-48bd-4c78-a99a-ea65a31160d8/gallery/b89a7922b44aad9f09d6847bf20db8d0.webp',
  'events/c961dbf3-3807-4532-9fab-3b6764ceaa3a/gallery/45afef5370c218f364442986c548e6ff.webp',
  'events/0b0bf2b7-6c21-4bc4-b9f1-f231a480462f/gallery/c5ddb19c619962a88b215e53bb6a09ba.webp',
  'events/329eb790-f7c6-4e33-a0ee-52372a97fe29/gallery/01f2472601310a50f1d37fee67b2ff82.webp',
  'events/fba9ca4d-d088-49b1-b728-a93934c06aeb/gallery/2005977a43ba1a32b3d2c6a0be325010.webp',
  'events/d5b3c168-9f26-42df-976c-7877ab113db5/gallery/c3c77284934fc28be48fec8ab9e9c62f.webp',
  'events/3113b28e-4b41-4093-96c2-4506919bdaa5/gallery/763dcae9668728b9e3917ffb743de34a.webp',
  'events/334afad9-909b-4fd1-83c1-9c8c1bc1374d/cover/3354b165f4878b39519a1d6a4822f038.webp',
  'events/d64f3fb6-e214-4e3c-bc12-5e19ab779a07/gallery/7e99919bd7100f1b9ec3f643b28fd7c4.webp',
  'events/91c7c8ea-e6a8-45ed-9d7a-4e93fda7d2bb/gallery/763d33ee1a360fc19a26fadfcc72aa9c.webp',
  'events/984f39c4-f987-4d76-8690-d32435804ee0/cover/87accb65-8472-47cc-9698-1115535da383.webp',
  'events/52d1b181-0e47-496c-a348-1cf7811f899b/gallery/69f52f544a97eb6cc990ebe94dddab60.webp',
  'events/9c695ae9-c623-4895-b6a3-be47f0f14476/cover/307bce415547a5bbb3e691fe8fe0acd1.webp',
  'events/0d31bc11-b06b-4400-ae8e-223de1974d54/gallery/92137b0d8d087d9d8aea9cb709a0137a.webp',
  'events/3e1aa12f-e8fb-4e48-8f44-c5e0d6535083/gallery/ec8d2b0801a4cf0bd96153b22b3ac06f.webp',
  'events/88a29900-f027-4d1c-a6d9-7639284e17e3/gallery/9e919c2e6e9371f64a4369bc7189d0dd.webp'
]);

export function isSupersededEventMedia(item) {
  return supersededMedia.has(item.path);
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
