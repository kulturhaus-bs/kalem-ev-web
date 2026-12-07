import sharp from 'sharp';
import {checkAsset,images} from './assets.mjs';
import {fallbackPhoto} from '../src/portal/event-photos.mjs';

// Crop coordinates select the photograph within the printed chronicle page.
const chronicleCrops = {
  'abendbrot-mit-landrat-philipp-raulfs': [41,.58],
  'asure-tag': [17,.28],
  'austausch-mit-burgermeister-und-polizei': [48,.43],
  'austausch-mit-dem-kinderschutzbund-gifhorn': [33,.42],
  'austausch-mit-dem-kreisjugendring-gifhorn': ['images/people-discussing.jpg'],
  'austausch-zu-demokratie-leben': [40,.37],
  'baklava-und-turkischer-tee': [10,.34],
  'basketballabend-mit-enes-kanter-freedom': [14,.61],
  'besuch-der-griechisch-orthodoxen-kirche': [57,.29],
  'besuch-der-russisch-orthodoxen-kirche': [45,.26],
  'besuch-von-burgermeister-mathias-nerlich': [37,.35],
  'die-welt-tanzt': [25,.28],
  'drittes-gifhorner-sardellenfest': [27,.72],
  'ehrenamtsgala': [39,.29],
  'gesprach-mit-dem-diakonischen-werk-gifhorn': [38,.47],
  'gesprach-mit-lena-sophie-laue-und-frederick-meyer': [34,.42],
  'gifhorn-international-2025': [21,.30],
  'gifhorn-international-2026': [54,.26],
  'honig-und-garten': ['images/vereinschronik/seite-18.webp',.30],
  'iftar-abend-2026-02-27': [32,.66],
  'iftar-am-tisch-der-einheit-8-maerz': [7,.32],
  'iftar-am-tisch-der-einheit-13-maerz': [9,.31],
  'infoabend-zur-deutschen-rentenversicherung': [43,.28],
  'interkultureller-austausch-uber-religion': [36,.28],
  'kirchen-entdecken-st-nikolai-und-st-bernward': [45,.25],
  'kisir-und-tee': [23,.50],
  'laternen-basteln': ['images/blog/origami-course/00-origami-course.png'],
  'lustige-sommerolympiade': [50,.26],
  'niedersachsischer-integrationspreis': [55,.68],
  'origami-lernen-mit-petra-betscher': [13,.29],
  'origami-workshop': [13,.64],
  'projekttreffen-zur-sommerolympiade': [40,.49],
  'quartierfest': [47,.36],
  'sardellenfest-in-rotgesbuttel': ['images/veranstaltungen/sardellenfest-sardellen-mit-salat.png',.54],
  'teeabend-mit-christopher-finck': [52,.36],
  'weihnachtskarten-werkstatt': [13,.73],
  'weltkindertag-im-muhlenmuseum': [50,.31]
};

async function buildCover(event) {
  const photo=event.gallery?.find(file=>file.startsWith('images/veranstaltungen/'));
  const [selected,centre] = photo&&event.slug!=='sardellenfest-in-rotgesbuttel'
    ? [photo] : chronicleCrops[event.id] ?? chronicleCrops[event.slug] ?? [];
  const file = Number.isInteger(selected) ? 'images/vereinschronik/seite-'+selected+'.webp'
    : selected ?? event.image ?? event.gallery?.[0] ?? fallbackPhoto(event.category);
  checkAsset(file);
  const source = sharp(file).rotate();
  if(centre!==undefined){
    const meta=await source.metadata();
    const {width,height}=meta.autoOrient??meta;
    const cropWidth=Math.min(width,Math.floor(height*16/9));
    const cropHeight=Math.floor(cropWidth*9/16);
    const top=Math.max(0,Math.min(height-cropHeight,Math.round(height*centre-cropHeight/2)));
    source.extract({left:Math.floor((width-cropWidth)/2),top,width:cropWidth,height:cropHeight});
  }
  const variants=await Promise.all([480,960].map(async width=>{
    const url='/media/veranstaltung-'+event.id+'-'+width+'.webp';
    await source.clone().resize(width,width*9/16,{fit:'cover',position:sharp.strategy.attention}).webp({quality:82}).toFile('dist'+url);
    return {url,size:width};
  }));
  images.set(event.id,{width:960,height:540,variants});
  return [event.id,variants[0].url];
}

export async function buildEventCovers(events) {
  return Object.fromEntries(await Promise.all(events.map(buildCover)));
}
