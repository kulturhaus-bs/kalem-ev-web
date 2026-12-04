import {el} from './shared.mjs';

const width=1280,height=720;
const formats=['image/jpeg','image/png','image/webp'];

export function coverEditor() {
 const panel=el('fieldset',null,{class:'cover-editor'});
 panel.append(el('legend','1. Titelbild für die Startseitenkarte'));
 panel.append(el('p','Empfohlen: Querformat 16:9, mindestens 1280 × 720 Pixel. JPEG, PNG oder WebP bis 8 MB. Wichtige Motive und Schrift möglichst mittig platzieren.'));
 const picker=el('input',null,{type:'file',accept:formats.join(',')});
 const pickerLabel=el('label','Titelbild auswählen');
 pickerLabel.append(picker);
 panel.append(pickerLabel);

 const canvas=el('canvas',null,{width,height,'aria-label':'Vorschau des Titelbilds in 16:9'});
 const current=el('img',null,{alt:'Aktuelles Titelbild'});
 const frame=el('div',null,{class:'cover-frame',hidden:''});
 canvas.hidden=true;current.hidden=true;
 frame.append(canvas,current);
 const feedback=el('p',null,{'aria-live':'polite'});
 panel.append(frame,feedback);

 function field(container,label,tag,attributes={}) {
  const control=el(tag,null,attributes),wrapper=el('label',label);
  wrapper.append(control);container.append(wrapper);
  return control;
 }
 const crop=el('div',null,{class:'cover-options',hidden:''});
 const x=field(crop,'Ausschnitt horizontal','input',{type:'range',min:0,max:100,value:50});
 const y=field(crop,'Ausschnitt vertikal','input',{type:'range',min:0,max:100,value:50});
 const title=field(crop,'Bildtitel für das Titelbild','input',{type:'text',maxlength:160});
 const description=field(crop,'Bildbeschreibung für das Titelbild','textarea',{maxlength:2000});
 const alt=field(crop,'Alternativtext für das Titelbild (optional)','input',{type:'text',maxlength:1000});
 panel.append(crop);
 const undo=el('button','Bildauswahl entfernen',{type:'button',hidden:''});
 panel.append(undo);
 let bitmap,selected,pending=0,existing=false;

 function draw() {
  if(!bitmap)return;
  const cropWidth=Math.min(bitmap.width,bitmap.height*width/height);
  const cropHeight=Math.min(bitmap.height,bitmap.width*height/width);
  x.disabled=bitmap.width-cropWidth<1;
  y.disabled=bitmap.height-cropHeight<1;
  const context=canvas.getContext('2d',{alpha:false});
  context.fillStyle='#fff';
  context.fillRect(0,0,width,height);
  context.drawImage(bitmap,(bitmap.width-cropWidth)*Number(x.value)/100,
   (bitmap.height-cropHeight)*Number(y.value)/100,cropWidth,cropHeight,0,0,width,height);
 }
 function reset() {
  pending++;
  bitmap?.close();bitmap=undefined;selected=undefined;
  canvas.hidden=true;crop.hidden=true;undo.hidden=true;
  frame.hidden=!existing;current.hidden=!existing;
  title.required=false;description.required=false;
  x.value=y.value=50;
  picker.setCustomValidity('');
  feedback.textContent='';
 }
 undo.onclick=()=>{picker.value='';reset();};
 x.oninput=y.oninput=draw;
 picker.onchange=async()=>{
  reset();
  const file=picker.files[0];
  if(!file)return;
  const request=pending;
  undo.hidden=false;
  picker.setCustomValidity('Titelbild wird vorbereitet.');
  try{
   if(file.size>8*1024*1024||!formats.includes(file.type))throw Error('Bitte JPEG, PNG oder WebP mit höchstens 8 MB wählen.');
   const decoded=await createImageBitmap(file);
   if(request!==pending){decoded.close();return;}
   bitmap=decoded;selected=file;
   frame.hidden=false;current.hidden=true;canvas.hidden=false;crop.hidden=false;
   title.required=description.required=true;
   picker.setCustomValidity('');
   feedback.textContent=`Vorschau 16:9 · Original: ${bitmap.width} × ${bitmap.height} Pixel`;
   draw();
  }catch(error){
   if(request!==pending)return;
   const message=formats.includes(file.type)&&file.size<=8*1024*1024?'Das Bild konnte nicht geöffnet werden.':error.message;
   picker.setCustomValidity(message);feedback.textContent=message;
  }
 };
 return {
  panel,
  dispose(){pending++;bitmap?.close();bitmap=undefined;},
  get selected(){return Boolean(selected);},
  showCurrent(url,details={}) {
   if(!url)return;
   existing=true;current.src=url;current.alt=details.alt||details.title||'Aktuelles Titelbild';
   if(!selected){current.hidden=false;frame.hidden=false;}
  },
  async payload() {
   if(!selected)return;
   const imageTitle=title.value.trim(),imageDescription=description.value.trim();
   if(!imageTitle||!imageDescription)throw Error('Bitte Bildtitel und Bildbeschreibung ausfüllen.');
   const file=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',.9));
   if(!file||file.type!=='image/webp')throw Error('Das Titelbild konnte nicht als WebP gespeichert werden.');
   return {file,title:imageTitle,description:imageDescription,alt:alt.value.trim()};
  }
 };
}
