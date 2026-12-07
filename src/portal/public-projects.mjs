import {db,el,result} from './shared.mjs';
import {projectPhotoSource,projectPhotoUrls} from './project-photos.mjs';

const cards=[...document.querySelectorAll('[data-project-card]')];
const detail=document.querySelector('[data-project-detail]');
const lang=document.documentElement.lang;

function updateFields(container,project){
 for(const field of container.querySelectorAll('[data-project-field]')){
  const value=project[field.dataset.projectField]??'';
  if(value!==field.dataset.original)field.textContent=value;
  if(field.tagName==='DD')field.parentElement.hidden=!value;
 }
}

async function updateCards(){
 const slugs=[...new Set(cards.map(card=>card.dataset.projectCard))];
 const rows=await result(db.from('projects').select('slug,title,category,year,period,photos').in('slug',slugs));
 const projects=new Map(rows.map(project=>[project.slug,project]));
 for(const card of cards){
  const project=projects.get(card.dataset.projectCard);
  if(!project)continue;
  updateFields(card,project);
  card.dataset.year=String(project.year);
  card.dataset.category=project.category;
  const form=card.closest('[data-filter]')?.querySelector('form');
  for(const name of ['year','category']){
   const select=form?.elements[name], value=String(project[name]);
   if(select&&![...select.options].some(option=>option.value===value))select.add(new Option(value,value));
  }
 }
 for(const form of new Set(cards.map(card=>card.closest('[data-filter]')?.querySelector('form')).filter(Boolean)))
  form.dispatchEvent(new Event('input'));
 const urls=await projectPhotoUrls(rows.flatMap(project=>project.photos.slice(0,1)));
 for(const card of cards){
  const project=projects.get(card.dataset.projectCard);
  if(!project)continue;
  const link=card.querySelector('[data-project-cover]');
  const photo=project.photos[0];
  if(!photo){link.hidden=true;continue;}
  if(photo.asset===link.dataset.projectCover)continue;
  const source=projectPhotoSource(photo,urls);
  if(source)link.replaceChildren(projectImage(photo,source,'(max-width: 700px) 100vw, 33vw',''));
 }
}

function projectImage(photo,source,sizes,alt=photo.alt??''){
 const attrs={src:source.src,alt,loading:'lazy',decoding:'async'};
 if(source.srcset)Object.assign(attrs,{srcset:source.srcset,sizes,width:source.width,height:source.height});
 return el('img',null,attrs);
}

async function updateDetail(){
 const project=await result(db.from('projects').select('*').eq('slug',detail.dataset.projectDetail).maybeSingle());
 if(!project)return;
 updateFields(detail,project);
 document.title=detail.querySelector('h1').textContent+' | KALEM e.V.';
 const section=detail.querySelector('[data-project-album]');
 const oldGrid=section.querySelector('[data-gallery]');
 if(!project.photos.length){section.hidden=true;return;}
 const original=new Map([...section.querySelectorAll('[data-project-asset]')].map(figure=>[figure.dataset.projectAsset,figure]));
 const urls=await projectPhotoUrls(project.photos);
 const gallery=el('div',null,{class:'photo-grid','data-gallery':''});
 for(const [index,photo] of project.photos.entries()){
  const previous=original.get(photo.asset);
  if(previous&&!photo.title&&photo.alt===previous.dataset.originalAlt&&photo.description===previous.dataset.originalDescription){
   gallery.append(previous.cloneNode(true));
   continue;
  }
  const source=projectPhotoSource(photo,urls);
  if(!source)continue;
  const figure=el('figure',null,{class:'event-photo'});
  const title=photo.title||({de:'Foto',en:'Photo',tr:'Fotoğraf'}[lang]??'Foto')+' '+(index+1);
  const link=el('a',null,{href:source.href,'data-photo':'','data-caption':[title,photo.description].filter(Boolean).join(' – ')});
  link.append(projectImage(photo,source,'(max-width: 700px) 48vw, 240px',photo.alt||title));
  const caption=el('figcaption');
  caption.append(el('h3',title));
  if(photo.description)caption.append(el('p',photo.description));
  figure.append(link,caption);
  gallery.append(figure);
 }
 if(oldGrid)oldGrid.replaceWith(gallery);
 else section.append(gallery);
 section.hidden=!gallery.childElementCount;
}

// Keep the generated project content available if the API is unreachable.
if(detail||cards.length) void (detail?updateDetail():updateCards()).catch(()=>{});
