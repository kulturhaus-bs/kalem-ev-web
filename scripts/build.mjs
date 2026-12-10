import { membership, donations } from './membership.mjs';
import { buildPortal } from './portal-build.mjs';
import { publishedEvents } from './public-events.mjs';
import { isWhatsAppRegistration } from '../src/portal/event-registration.mjs';
import { buildEventCovers } from './event-covers.mjs';
import { coverLogo, eventCoverPhoto } from '../src/portal/event-photos.mjs';
import { languages, localize, localizedPath, missing } from './languages.mjs';
import { readFile as read, writeFile, readdir, mkdir, rm, copyFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { createHash } from 'node:crypto';
import { load } from 'cheerio';
import { berlinClock, calendar, calendarCutoff, eventUrl, sortEvents, classify, registrationOpen, validateEvents } from './events.mjs';
import { buildAssets, checkAsset, images, copyFlyer } from './assets.mjs';
import { layout, escape as e, link, image, contact, legal, socialLinks } from './layout.mjs';

const data = async file => JSON.parse(await read('src/data/' + file + '.json','utf8'));
const [siteStyles,appStyles]=await Promise.all(['site','visitor'].map(file=>read('src/assets/'+file+'.css')));
const styleRevision=createHash('sha256').update(siteStyles).update(appStyles).digest('hex').slice(0,12);
const [site, about, activities, projects, partners] = await Promise.all(['site','about','activities','projects','partners'].map(data));
const publicPartners = partners.filter(partner => !partner.eventOnly && partner.visible !== false);
const eventFiles = (await readdir('src/data/events')).filter(file => file.endsWith('.json')).sort();
const allEvents = await Promise.all(eventFiles.map(file => data('events/' + file.slice(0,-5))));
validateEvents(allEvents,checkAsset);
const cmsPrimary = process.env.KALEM_CMS_PRIMARY === 'true';
const events = cmsPrimary ? [] : allEvents.filter(event => !event.directLink);
const now = berlinClock(process.env.KALEM_BUILD_DATE ? new Date(process.env.KALEM_BUILD_DATE) : undefined);
const year = now.slice(0,4);
const {upcoming,past,notice} = sortEvents(events,now);
const donationSettings = await data('donations');
const [firstVisit,...offers] = await data('visit');
const visitCards = items => grid(items.map(item=>'<article class="tile"><h3>'+link(item.path,item.title)+'</h3><p>'+e(item.text)+'</p></article>'));
const projectUrl = p => '/projekte/' + p.slug + '/';
const buildingPhoto = 'images/vereinsgebaeude.webp';
const allImages = ['images/logo.png',buildingPhoto,about.hero.image,...projects.flatMap(p=>p.images),...partners.map(p=>p.logo),
  ...activities.map(a=>a.image),...allEvents.flatMap(event=>[event.image,event.flyerImage,...(event.gallery??[])])];
await rm('dist',{recursive:true,force:true});
await buildAssets(allImages);
const eventCovers=await buildEventCovers(allEvents.filter(event=>!event.directLink));
await copyFile('googlef89358da9d166450.html','dist/googlef89358da9d166450.html');

const date = value => new Intl.DateTimeFormat('de-DE',{dateStyle:'long',timeZone:'UTC'}).format(new Date(value));
const description = value => value.length > 155 ? value.slice(0,152).replace(/\s+\S*$/,'')+'…' : value;
const paragraphs = items => items.map(item=>'<p>'+e(item)+'</p>').join('');
const meta = (label,value) => value ? '<div><dt>'+e(label)+'</dt><dd>'+e(value)+'</dd></div>' : '';
const section = (title,content,style='') => '<section class="section '+style+'"><div class="shell"><h2>'+e(title)+'</h2>'+content+'</div></section>';
const lead = (title,intro='') => '<div class="page-lead"><div class="shell"><h1>'+e(title)+'</h1>'+(intro?'<p>'+e(intro)+'</p>':'')+'</div></div>';
const body = content => '<div class="shell section">'+content+'</div>';
const prose = content => '<div class="prose">'+content+'</div>';
const grid = items => '<div class="grid">'+items.join('')+'</div>';
const button = (url,text) => link(url,text,'button');
const pages = [];
function page(path,title,description,content,options={}) {
  pages.push({path,title,description,content,...options});
}
const eventState = event => event.status === 'abgesagt' ? 'Abgesagt' : event.status === 'verschoben' ? 'Verschoben' : '';
const eventDates = event => date(event.startDate)+(event.startTime?' · '+event.startTime+' Uhr':'')+
  (event.endDate && event.endDate !== event.startDate?' bis '+date(event.endDate):'')+(event.endTime?' · Ende '+event.endTime+' Uhr':'');
const filterAttributes = (year,category) => ' data-item data-year="'+e(year)+'" data-category="'+e(category)+'"';
function eventCard(event) {
  return '<article class="event-row" data-legacy="'+e(event.id)+'" data-date="'+e(event.startDate)+'"'+filterAttributes(event.startDate.slice(0,4),event.category)+'>'+
    '<a class="event-card-cover" href="'+e(eventUrl(event))+'" aria-hidden="true" tabindex="-1">'+
    image(event.id,'',{sizes:'(max-width: 600px) 100vw, 33vw'})+'</a><div><p class="eyebrow"><time datetime="'+event.startDate+'">'+date(event.startDate)+'</time> · '+e(event.category)+'</p>'+
    '<h3>'+link(eventUrl(event),event.title)+'</h3>'+paragraphs([eventState(event),event.venue,event.description].filter(Boolean))+'</div>'+
    (registrationOpen(event,now)?button(eventUrl(event)+'#anmeldung','Zur Anmeldung'):'')+'</article>';
}
function filters(items) {
  const values = key => [...new Set(items.map(item=>item[key]))].sort();
  const select = (name,label,list) => '<label>'+label+'<select name="'+name+'"><option value="">Alle</option>'+
    list.map(text=>'<option>'+e(text)+'</option>').join('')+'</select></label>';
  return items.length || cmsPrimary ? '<form class="filters" hidden><label>Suche<input name="query" type="search"></label>'+
    select('year','Jahr',values('year').reverse())+select('category','Kategorie',values('category'))+
    '<button type="reset">Filter zurücksetzen</button><output aria-live="polite"></output></form>'+
    '<p class="no-results" hidden>Zu diesen Filtern gibt es keine Ergebnisse.</p>' : '';
}
const filterEvent = event => ({year:event.startDate.slice(0,4),category:event.category});
const list = (items,empty) => items.length ? items.map(eventCard).join('') : '<p>'+e(empty)+'</p>';
const gallery = (files, title, alt=[], captions=[], type='project', cover) => files?.length ? '<div class="photo-grid" data-gallery>'+files.map((file,i)=>{
  const label = alt[i] ?? (title+' – Foto '+(i+1));
  const caption = type==='event' ? '<figcaption><h3>'+e(label)+'</h3>'+(captions[i]&&captions[i]!==label?'<p>'+e(captions[i])+'</p>':'')+'</figcaption>' :
    (captions[i]?'<figcaption>'+e(captions[i])+'</figcaption>':'');
  const attrs = type==='event' ? ' class="event-photo"'+(file===cover?' data-static-cover':'') : ' data-project-asset="'+e(file)+'" data-original-alt="'+e(label)+'" data-original-description="'+e(captions[i]??'')+'"';
  return '<figure'+attrs+'><a href="'+images.get(file).variants.at(-1).url+'" data-photo'+(captions[i]?' data-caption="'+e(captions[i])+'"':'')+'>'+image(file,label,{sizes:'(max-width: 700px) 48vw, 240px'})+'</a>'+caption+'</figure>';
}).join('')+'</div>' : '';
const sponsors = items => grid(items.filter(p=>p.visible !== false).sort((a,b)=>(a.order??0)-(b.order??0)).map(p=>
  '<article class="partner">'+(p.logo?image(p.logo,'Logo von '+p.name,{sizes:'170px'}):'')+
  '<p><strong>'+(p.website?link(p.website,p.name):e(p.name))+'</strong></p>'+paragraphs([p.description].filter(Boolean))+'</article>'));
const projectField = (name,value) => ' data-project-field="'+name+'" data-original="'+e(value??'')+'"';
const projectCard = p => '<article class="story" data-project-card="'+e(p.slug)+'"'+filterAttributes(p.year,p.category)+'><a href="'+projectUrl(p)+'" data-project-cover="'+e(p.images[0]??'')+'" tabindex="-1" aria-hidden="true">'+
  image(p.images[0],'',{sizes:'(max-width: 700px) 100vw, 33vw'})+'</a><p class="eyebrow"'+projectField('category',p.category)+'>'+e(p.category)+'</p><h3>'+
  '<a href="'+projectUrl(p)+'"'+projectField('title',p.title)+'>'+e(p.title)+'</a></h3><p'+projectField('period',p.period)+'>'+e(p.period)+'</p></article>';
const activityCard = a => '<article class="tile">'+image(a.image,a.imageAlt??'')+'<h3>'+e(a.title)+'</h3><p>'+e(a.description)+'</p>'+
  '<dl class="facts">'+[['Kategorie',a.category===a.title?'':a.category],['Zielgruppe',a.audience],['Ort',a.venue],['Termine',a.schedule],
    ['Teilnahme',a.requirements],['Kosten',a.fee],['Ansprechperson',a.contactPerson],['Status',a.status]].map(([k,v])=>meta(k,v)).join('')+'</dl>'+
  (a.registrationUrl?link(a.registrationUrl,'Zur Anmeldung'):'')+(a.contactUrl?link(a.contactUrl,'Kontakt zum Angebot'):'')+'</article>';
const org = {'@context':'https://schema.org','@type':'Organization','@id':site.domain+'/#verein',name:site.name,url:site.domain,
  logo:site.domain+images.get('images/logo.png').variants.at(-1).url,email:site.email,telephone:site.phoneUrl,sameAs:[site.instagram,site.facebook,site.whatsapp]};
const featured = [...upcoming.filter(a=>a.featured),...upcoming.filter(a=>!a.featured)].slice(0,3).sort((a,b)=>upcoming.indexOf(a)-upcoming.indexOf(b));
const recent = [...past.filter(event=>event.report).slice(0,2).map(eventCard),...projects.slice(0,3).map(projectCard)].slice(0,3);
page('/','KALEM e.V. – Kulturverein in Gifhorn','KALEM e.V. fördert Bildung, Integration und kulturellen Austausch in Gifhorn. Entdecken Sie unsere Aktivitäten, Projekte und Veranstaltungen.',
  '<section class="hero"><div class="shell hero-grid"><div><p class="eyebrow">KALEM e.V. · Kulturverein in Gifhorn</p><h1>Kultur miteinander erleben.</h1>'+
  '<p>Wir verbinden Menschen, fördern Bildung und schaffen Räume für Begegnung und kulturellen Austausch.</p><div class="hero-actions">'+
  link('/veranstaltungen/','Veranstaltungen entdecken','button hero-events')+
  link('/mitgliedsantrag/','Mitglied werden','button button-outline')+link('/spenden/','Spenden','button button-donate')+'</div></div><figure>'+
  image(buildingPhoto,'Straßenansicht des KALEM-Vereinsgebäudes in Gifhorn',{priority:true,sizes:'240px'})+'<figcaption>Unser Vereinshaus in Gifhorn</figcaption></figure></div></section>'+
  section('Gemeinsam in Gifhorn',prose('<p>Seit 2012 engagieren wir uns in Gifhorn für Bildung, Integration und den Austausch zwischen Kulturen.</p>'+
    '<p>Wir fördern Sprachkenntnisse, begleiten Menschen bei Fragen zu Schule, Beruf und Alltag und organisieren Angebote für Kinder, Jugendliche und Erwachsene.</p>'))+
  section('Kommende Veranstaltungen','<div data-home-events>'+list(featured,'Zurzeit sind keine kommenden Veranstaltungen veröffentlicht.')+'</div><p>'+link('/veranstaltungen/','Alle Veranstaltungen')+'</p>','tinted')+
  section('Was möchten Sie bei KALEM machen?',visitCards([firstVisit,...offers]))+
  section('Aus dem Vereinsleben',grid(recent)+'<p>'+link('/blog-galerie/','Berichte und Fotoalben')+'</p>')+
  section('Unsere Aktivitäten',grid(activities.slice(0,3).map(activityCard))+'<p>'+link('/aktivitaeten/','Alle Aktivitäten')+'</p>')+
  (publicPartners.length?section('Kooperationspartner',sponsors(publicPartners)):'')+
  section('Mitmachen',prose('<p>Sie möchten Mitglied werden, bei einem Projekt helfen oder eine Veranstaltung mitorganisieren?</p>'+button('/mitmachen/','Möglichkeiten kennenlernen')),'tinted'),
  {schema:[org,{'@context':'https://schema.org','@type':'WebSite',url:site.domain,name:site.name,inLanguage:site.lang}]});
for (const item of [firstVisit,...offers]) {
  const project = projects.find(p=>projectUrl(p)===item.link);
  const photo = project?.images[0] ?? buildingPhoto;
  page(item.path,item.title,item.text,lead(item.title,item.text)+body(prose(image(photo,'',{priority:true})+
    '<div class="actions">'+button(item.link,item.label)+(item===firstVisit?'':link('/kontakt/','Kontakt aufnehmen'))+'</div>')),{image:photo});
}
page('/ueber-uns/','Über uns','Wie KALEM e.V. in Gifhorn entstand und wofür der Verein sich einsetzt.',
  '<section class="about-intro section"><div class="shell about-split"><div><p class="eyebrow">Über uns</p>'+
  '<h1>'+e(about.hero.title)+'</h1><p>'+e(about.hero.description)+'</p><div class="actions">'+
  link('/aktivitaeten/','Alle Aktivitäten','button button-outline')+link('/mitmachen/','Mitmachen','button about-outline')+
  '</div></div><figure>'+image(about.hero.image,about.hero.imageAlt,{priority:true,sizes:'(max-width: 860px) 92vw, 40vw'})+
  '<figcaption>'+e(about.hero.caption)+'</figcaption></figure></div></section>'+
  '<section class="section"><div class="shell"><h2 id="about">'+e(about.examplesHeading)+'</h2><div class="about-examples">'+
  about.examples.map(example=>'<article><h3>'+link(example.url,example.title)+'</h3><p>'+e(example.description)+'</p></article>').join('')+
  '</div></div></section>'+
  '<section class="section tinted"><div class="shell about-split about-story"><div><h2 id="warum">'+e(about.story.title)+'</h2>'+
  paragraphs(about.story.paragraphs)+'</div><figure>'+
  image(buildingPhoto,'Straßenansicht des KALEM-Vereinsgebäudes in Gifhorn',{sizes:'(max-width: 860px) 92vw, 36vw'})+
  '<figcaption>Unser Vereinshaus in Gifhorn</figcaption></figure></div></section>'+
  section(about.participation.title,prose(
    '<p>'+e(about.participation.description)+'</p><div class="actions">'+button('/mitmachen/','Möglichkeiten kennenlernen')+
    link('/satzung/','Vereinssatzung lesen')+'</div>')),
  {image:about.hero.image});
page('/aktivitaeten/','Aktivitäten','Bildungsangebote, kulturelle Begegnung und Beratung bei KALEM e.V.',
  lead('Aktivitäten','Unser Verein organisiert Kurse, Besuche, Ausstellungen, kulturelle Dialoge, Ethikkurse, Programmierkurse und E-Sport-Turniere.')+
  section('Angebote und Schwerpunkte',grid(activities.map(activityCard))+'<p>'+link('/kontakt/','Aktuelle Teilnahmebedingungen erfragen')+'</p>'));
const archive = '/veranstaltungen/archiv/';
const eventCrumbs = [['/veranstaltungen/','Veranstaltungen']];
page('/veranstaltungen/','Veranstaltungen','Termine und Rückblicke zu Veranstaltungen von KALEM e.V. in Gifhorn.',
  lead('Veranstaltungen','Termine und Rückblicke aus dem Vereinsleben.')+body('<div data-filter>'+filters(events.map(filterEvent))+
    '<section><h2>Kommende Veranstaltungen</h2>'+list(upcoming,'Zurzeit sind keine kommenden Veranstaltungen veröffentlicht.')+'</section>'+
    (notice.length?'<section><h2>Terminänderungen</h2>'+notice.map(eventCard).join('')+'</section>':'')+
    '<section><h2>Vergangene Veranstaltungen</h2>'+list(past,'Zurzeit sind keine vergangenen Veranstaltungen veröffentlicht.')+'</section></div><p>'+
    link(archive,'Zum Veranstaltungsarchiv')+'</p>'));
page(archive,'Veranstaltungsarchiv','Vergangene Veranstaltungen von KALEM e.V. nach Jahr und Kategorie.',
  lead('Veranstaltungsarchiv')+body('<div data-filter>'+filters(past.map(filterEvent))+list(past,'Zurzeit sind keine vergangenen Veranstaltungen veröffentlicht.')+'</div>'),
  {crumbs:eventCrumbs});
for (const event of allEvents) {
  const url = eventUrl(event);
  const calendarUntil=calendarCutoff(event.startDate,event.endDate,event.endTime);
  const eventPartners = partners.filter(p=>p.events?.includes(event.id));
  const open = registrationOpen(event,now);
  const viaWhatsApp=isWhatsAppRegistration(event.registrationUrl);
  const actions = (open?'<div id="anmeldung">'+button(event.registrationUrl,viaWhatsApp?'Zum WhatsApp-Kanal':new URL(event.registrationUrl).hostname === 'docs.google.com' ? 'Bei Google Forms anmelden' : 'Jetzt anmelden')+
    '<p>'+(viaWhatsApp?'Der Link öffnet den WhatsApp-Kanal des Vereins.':'Beim Öffnen des externen Formulars werden Verbindungsdaten an den Anbieter übertragen.')+' '+link('/datenschutz/','Datenschutzhinweise')+'</p></div>':
    event.registrationUrl?'<p id="anmeldung">Die Anmeldung ist geschlossen.</p>':'');
  await mkdir('dist'+url,{recursive:true});
  await writeFile('dist'+url+'termin.ics',calendar(event,site.domain));
  const flyer = await copyFlyer(event.flyer);
  const hasIndividualPhotos = (event.gallery??[]).some(file=>file.startsWith('images/veranstaltungen/'));
  const isAlbumPhoto = file => !hasIndividualPhotos || !file.startsWith('images/vereinschronik/');
  const album = (event.gallery??[])
    .map((file,i)=>({file,alt:event.galleryAlt?.[i],caption:event.galleryCaptions?.[i]}))
    .filter(photo=>isAlbumPhoto(photo.file))
    .filter((photo,i,photos)=>photos.findIndex(other=>other.file===photo.file)===i);
  if(event.image&&isAlbumPhoto(event.image)&&event.albumCover!==false&&!album.some(photo=>photo.file===event.image))
    album.unshift({file:event.image,alt:event.imageAlt||event.title,caption:event.subtitle});
  const cover = !event.directLink&&!eventCoverPhoto(event)
    ? '<div data-event-extra>'+image(event.id,'',{sizes:'720px'})+'</div>' : '';
  const inlinePhotos=album.length?'<div class="event-inline" data-event-album>'+
    gallery(album.map(p=>p.file),event.title,album.map(p=>p.alt),album.map(p=>p.caption),'event',event.image)+'</div>':'';
  const flyerVisual=event.flyerImage?'<div class="event-flyer" data-event-extra data-gallery><a data-photo href="'+images.get(event.flyerImage).variants.at(-1).url+'">'+
    image(event.flyerImage,event.subtitle??event.title,{priority:true,sizes:'(max-width: 600px) 100vw, 34rem'})+'</a></div>':'';
  const content = lead(event.title,event.subtitle)+body(prose(cover+
    (eventState(event)?'<p class="notice">'+e(eventState(event))+'</p>':'')+paragraphs(event.description.split(/\n\s*\n/))+flyerVisual+inlinePhotos+
    '<dl class="facts">'+meta('Datum',eventDates(event))+meta('Ort',event.venue)+meta('Adresse',event.address)+
    meta('Zielgruppe',event.audience)+meta('Teilnahmegebühr',event.fee)+meta('Veranstalter',event.organizer)+
    meta('Teilnehmende',event.attendance)+meta('Anmeldeschluss',event.registrationDeadline?date(event.registrationDeadline)+(event.registrationDeadlineTime?' · '+event.registrationDeadlineTime+' Uhr':''):'')+
    '</dl>'+(event.directions?'<p data-event-extra>'+link(event.directions,'Route planen')+'</p>':'')+
    (event.program?.length?'<section data-event-extra><h2>Programm</h2><ul>'+event.program.map(item=>'<li>'+e(item)+'</li>').join('')+'</ul></section>':'')+
    (event.report?'<section data-event-extra><h2 id="bericht">Veranstaltungsbericht</h2>'+paragraphs(event.report.split(/\n\s*\n/))+'</section>':'')+
    (flyer?'<p data-event-extra>'+link(flyer,'Veranstaltungsflyer öffnen')+'</p>':'')+actions+
    (event.contact?'<section data-event-extra><h2>Kontakt</h2>'+contact(site)+'</section>':'')+
    (event.website?'<p data-event-extra>'+link(event.website,'Weitere Informationen')+'</p>':'')+
    '<div class="actions">'+(now+':00'<calendarUntil?'<a class="button" href="'+e(url+'termin.ics')+'" data-calendar-until="'+e(calendarUntil)+'">Zum Kalender hinzufügen</a>':'')+
    '<button type="button" data-share hidden>Veranstaltung teilen</button><output data-share-status aria-live="polite"></output>'+
    link('/veranstaltungen/','Zur Veranstaltungsübersicht')+'</div>'))+
    ['Sponsor','Förderer','Veranstaltungspartner','Kooperationspartner'].map(category=>{
      const group = eventPartners.filter(p=>p.category===category&&p.visible!==false);
      return group.length?'<div data-event-extra>'+section({Sponsor:'Sponsoren',Förderer:'Förderer',Veranstaltungspartner:'Veranstaltungspartner',Kooperationspartner:'Kooperationspartner'}[category],sponsors(group),'tinted')+'</div>':'';
    }).join('');
  const schema = !event.directLink && event.venue && event.address && event.status!=='verschoben' ? [{ '@context':'https://schema.org','@type':'Event',
    name:event.title,description:event.description,url:site.domain+url,startDate:event.startDate+(event.startTime?'T'+event.startTime+':00':''),
    ...(event.endDate||event.endTime?{endDate:(event.endDate??event.startDate)+(event.endTime?'T'+event.endTime+':00':'')}:{}),
    ...(event.image?{image:site.domain+images.get(event.image).variants.at(-1).url}:{}),
    eventStatus:'https://schema.org/'+(event.status==='abgesagt'?'EventCancelled':'EventScheduled'),
    location:{'@type':'Place',name:event.venue,address:event.address},
    ...(event.organizer?{organizer:{'@type':'Organization',name:event.organizer}}:{}) }] : [];
  page(url,event.seoTitle??event.title,description(event.seoDescription??event.description),content,{crumbs:event.directLink ? [] : eventCrumbs,noindex:Boolean(event.directLink),schema,image:event.directLink?event.image:event.id});
  if(!event.directLink)pages.at(-1).legacyEventId=event.id;
}
const galleryItems = [...projects.filter(p=>p.images.length),...past.filter(event=>event.gallery?.length||event.report).map(event=>({year:event.startDate.slice(0,4),category:event.category}))];
page('/blog-galerie/','Vereinsleben und Galerie','Berichte und Fotoalben von Projekten und Veranstaltungen des KALEM e.V.',
  lead('Vereinsleben und Galerie','Einblicke in unsere Veranstaltungen, Kurse und Projekte.')+body('<div data-filter>'+filters(galleryItems)+
    '<h2>Projekte und Fotoalben</h2>'+grid(projects.filter(p=>p.images.length).map(projectCard))+
    (galleryItems.length>projects.filter(p=>p.images.length).length?'<h2>Veranstaltungsberichte</h2>'+past.filter(event=>event.gallery?.length||event.report).map(eventCard).join(''):'')+'</div>'));
page('/projekte/','Projekte','Dokumentierte Bildungs-, Kultur- und Begegnungsprojekte von KALEM e.V.',
  lead('Projekte','Angebote und Erfahrungen aus der Vereinsarbeit.')+body('<div data-filter>'+filters(projects)+grid(projects.map(projectCard))+'</div>'));
for (const p of projects) {
  const fact = (label,key) => '<div'+(p[key]?'':' hidden')+'><dt>'+label+'</dt><dd'+projectField(key,p[key])+'>'+e(p[key]??'')+'</dd></div>';
  page(projectUrl(p),p.title,description(p.description),'<div data-project-detail="'+e(p.slug)+'"><div class="page-lead"><div class="shell"><h1'+projectField('title',p.title)+'>'+e(p.title)+'</h1><p'+projectField('category',p.category)+'>'+e(p.category)+'</p></div></div>'+body(prose(
    '<p class="event-copy"'+projectField('description',p.description)+'>'+e(p.description)+'</p>'+
    '<dl class="facts">'+fact('Zeitraum','period')+fact('Status','status')+meta('Zielgruppe',p.audience)+meta('Zielsetzung',p.goal)+
    meta('Ergebnisse',p.results)+meta('Förderer',p.funding)+'</dl>'+
    (p.links?.length?'<ul>'+p.links.map(item=>'<li>'+link(item.url,item.label)+'</li>').join('')+'</ul>':'')+
    '<section data-project-album'+(p.images.length?'':' hidden')+'><h2>Fotoalbum</h2>'+gallery(p.images,p.title,p.galleryAlt,p.galleryCaptions)+'</section>'))+'</div>'+
    (partners.some(item=>item.projects?.includes(p.slug)&&item.visible!==false)?section('Projektpartner',sponsors(partners.filter(item=>item.projects?.includes(p.slug)))):''),
    {crumbs:[['/projekte/','Projekte']],image:p.images[0]});
}
page('/partner/','Kooperationspartner','Die Kooperationspartner von KALEM e.V. in Gifhorn.',
  lead('Kooperationspartner')+body(sponsors(publicPartners))+section('Kooperation anfragen',prose('<p>Sie möchten eine Veranstaltung unterstützen oder eine gemeinsame Idee entwickeln?</p>'+button('/kontakt/','Kontakt aufnehmen')),'tinted'));
page('/mitgliedsantrag/','Mitgliedsantrag','Mitgliedschaft bei KALEM e.V. online beantragen.',lead('Mitgliedsantrag')+body(prose(membership(site))));
page('/spenden/','Spenden','KALEM e.V. in Gifhorn mit einer Spende unterstützen.',lead('Spenden')+body(prose(donations(donationSettings))));
page('/mitmachen/','Mitmachen','Mitglied werden, ehrenamtlich mitarbeiten oder mit KALEM e.V. zusammenarbeiten.',
  lead('Mitmachen','Gestalten Sie das Vereinsleben mit.')+body(prose('<h2>Mitglied werden</h2>'+
    '<p>Wer die Ziele des Vereins unterstützt, kann online einen Mitgliedsantrag stellen. Über die Aufnahme entscheidet der Vorstand.</p>'+
    '<p>'+link('/satzung/#abschnitt-5','Regelungen zur Mitgliedschaft')+' · '+button('/mitgliedsantrag/','Mitgliedsantrag ausfüllen')+'</p>'+
    '<h2>Ehrenamtlich engagieren</h2><p>Sie können sich bei Veranstaltungen, Bildungsangeboten und Projekten einbringen. Schreiben Sie uns, welche Aufgaben Sie interessieren.</p>'+
    '<h2>Verein unterstützen</h2><p>Für Kooperationen oder Unterstützung bei einer Veranstaltung sprechen Sie uns gerne an.</p>'+button('/kontakt/','Kontakt aufnehmen')+' · '+link('/spenden/','Für KALEM e.V. spenden'))));
page('/kontakt/','Kontakt','Adresse, Telefon, E-Mail und Anfahrt zu KALEM e.V. in Gifhorn.',
  lead('Kontakt','Wir freuen uns auf Ihre Nachricht.')+section('So erreichen Sie uns','<div class="actions"><figure>'+image(buildingPhoto,'Straßenansicht des Vereinsgebäudes von KALEM e.V. in Gifhorn',{sizes:'120px'})+'</figure><div>'+contact(site)+
    socialLinks(site)+button(site.directions,'Route bei Google Maps planen')+'</div></div>'));
for (const [path,title] of legal) {
  const key = path.slice(1,-1);
  let html = await read('src/content/'+key+'.html','utf8');
  if (key==='satzung') {
    const toc = [...html.matchAll(/<h2 id="([^"]+)">([^<]+)<\/h2>/g)];
    html = '<nav aria-label="Inhaltsverzeichnis"><ol>'+toc.map(([,id,label])=>'<li>'+link('#'+id,label)+'</li>').join('')+'</ol></nav>'+html;
  }
  page(path,title,title+' von KALEM e.V. in Gifhorn.',lead(title)+body(prose(html)));
}
page('/404.html','Seite nicht gefunden','Die angeforderte Seite ist nicht verfügbar.',lead('Seite nicht gefunden')+
  body('<p>'+link('/','Zur Startseite')+' · '+link('/veranstaltungen/','Zu den Veranstaltungen')+' · '+link('/kontakt/','Kontakt')+'</p>'),{noindex:true});
const home = pages.find(page=>page.path==='/');
home.content += '<div class="legacy-links"><a id="satzungModal" href="/satzung/">Satzung</a><a id="datenschutzModal" href="/datenschutz/">Datenschutz</a><a id="impressumModal" href="/impressum/">Impressum</a></div>';
const cmsRoutes = Object.create(null);
if (cmsPrimary) {
  for (const event of await publishedEvents()) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(event.slug)) continue;
    const path = '/veranstaltungen/'+event.slug+'/';
    if (pages.some(item=>item.path===path)) continue;
    cmsRoutes[event.slug]=path;
    await mkdir('dist'+path,{recursive:true});
    await writeFile('dist'+path+'termin.ics',calendar({
      id:event.id,slug:event.slug,title:event.title,description:event.description||event.summary||'',
      startDate:event.start_date,startTime:event.start_time?.slice(0,5),endDate:event.end_date,
      endTime:event.end_time?.slice(0,5),venue:event.venue,address:event.address,directLink:path
    },site.domain));
    const calendarUntil=calendarCutoff(event.start_date,event.end_date,event.end_time);
    page(path,'Veranstaltungen','Veranstaltungen',lead('Veranstaltungen'),{cmsEvent:event,image:coverLogo,calendarUntil:now+':00'<calendarUntil?calendarUntil:null});
  }
}
const paths = new Set(pages.map(page=>page.path));
const locales = Object.keys(languages);
for (const item of pages) {
 const html = layout(site,item,year,styleRevision);
 for (const lang of locales) {
  const file = 'dist' + localizedPath(item.path,lang) + (item.path.endsWith('/')?'index.html':'');
  await mkdir(dirname(file),{recursive:true});
  const localized=localize(html,item,lang,paths,site.domain);
  if(item.legacyEventId){
   const $=load(localized);
   const assets=$('main [data-event-extra], main [data-event-album]').toArray().map(node=>$.html(node)).join('');
   const fragment='dist/event-content/'+lang+'/'+item.legacyEventId+'.json';
   await mkdir(dirname(fragment),{recursive:true});
   await writeFile(fragment,JSON.stringify({html:assets}));
  }
  if(cmsPrimary&&item.legacyEventId){
   const shell={...item,title:'Veranstaltungen',description:'Veranstaltungen',image:undefined,schema:[],noindex:true,
    content:lead('Veranstaltungen')+'<div data-legacy-detail="'+e(item.legacyEventId)+'"></div>'};
   await writeFile(file,localize(layout(site,shell,year,styleRevision),shell,lang,paths,site.domain));
  }else await writeFile(file,localized);
 }
}
if (missing.size) {
  await writeFile('dist/missing-translations.json',JSON.stringify([...missing].sort(),null,2));
  throw Error('Übersetzungen ergänzen: dist/missing-translations.json');
}
await Promise.all([
  writeFile('dist/sitemap.xml','<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+
    pages.filter(page=>!page.noindex&&!(cmsPrimary&&page.legacyEventId)).flatMap(page=>locales.map(lang=>'<url><loc>'+site.domain+localizedPath(page.path,lang)+'</loc></url>')).join('')+'</urlset>\n'),
  writeFile('dist/robots.txt','User-agent: *\nAllow: /\nSitemap: '+site.domain+'/sitemap.xml\n'),
  writeFile('dist/.nojekyll',''),writeFile('dist/CNAME',new URL(site.domain).hostname+'\n'),
  writeFile('dist/event-routes.json',JSON.stringify(cmsRoutes)),
  writeFile('dist/site.webmanifest',JSON.stringify({name:site.name,short_name:'KALEM',lang:site.lang,start_url:'/',
    display:'standalone',background_color:'#F7F7F2',theme_color:'#183D36',icons:[192,512].map(size=>({src:'/android-chrome-'+size+'x'+size+'.png',sizes:size+'x'+size,type:'image/png'}))})),
  writeFile('dist/sw.js',(await read('src/portal/sw.js','utf8')).replace('__KALEM_STYLE_REVISION__',styleRevision)),
  copyFile('images/paypal-mark.jpg','dist/media/paypal-mark.jpg'),writeFile('dist/site.css',siteStyles),copyFile('src/assets/site.mjs','dist/site.mjs')
]);
console.log(pages.length*locales.length+' HTML-Seiten erzeugt.');
await buildPortal(images.get('images/logo.png').variants[0],
  Object.fromEntries(allEvents.filter(event=>!event.directLink).map(event=>[event.id,eventUrl(event)])),
  [...new Set(projects.flatMap(project=>project.images))],eventCovers);
await import('./visitor-site.mjs');
