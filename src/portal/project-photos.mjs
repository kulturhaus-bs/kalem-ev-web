import {db,result} from './shared.mjs';

export const projectMedia=()=>db.storage.from('project-media');

export async function projectPhotoUrls(photos){
 const paths=[...new Set(photos.map(photo=>photo.path).filter(Boolean))];
 if(!paths.length)return new Map();
 const signed=await result(projectMedia().createSignedUrls(paths,3600));
 return new Map(signed.filter(item=>item.signedUrl).map(item=>[item.path,item.signedUrl]));
}

export function projectPhotoSource(photo,urls){
 if(photo.asset && Object.hasOwn(PROJECT_IMAGES,photo.asset)){
  const {variants,width,height}=PROJECT_IMAGES[photo.asset];
  return {
   src:variants[0].url,href:variants.at(-1).url,width,height,
   srcset:variants.map(({url,size})=>url+' '+size+'w').join(', ')
  };
 }
 const url=urls.get(photo.path);
 return url?{src:url,href:url}:null;
}
