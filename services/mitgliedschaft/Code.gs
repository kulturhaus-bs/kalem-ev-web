const CLUB = 'e.v.kalem@gmail.com';
const WEBSITE = 'https://kalem-ev.de';
const CONTACT_LINKS = [
  ['Website',WEBSITE+'/'],
  ['Instagram','https://www.instagram.com/kalem.ev/'],
  ['WhatsApp-Kanal','https://whatsapp.com/channel/0029VbACQQT05MUhsqski038'],
  ['Facebook','https://www.facebook.com/share/1CEiz4VTes/']
];
const PHONE = '0170 462 25 60';
const PHONE_URL = '+491704622560';
const ADDRESS = 'Im Heidland 11B, 38518 Gifhorn';
const TERMS = 'Ich beantrage die Mitgliedschaft bei KALEM e.V. und erkenne die Vereinssatzung an. Der monatliche Mitgliedsbeitrag beträgt 10 Euro. Über die Aufnahme entscheidet der Vorstand.';
const SIGNATURE = 'Mit der Eingabe meines vollständigen Namens unterschreibe ich diesen Antrag online.';
const VERSION = '2026-12-11';

function doGet() {
  const view = HtmlService.createTemplateFromFile('Form');
  view.terms = TERMS;
  view.signature = SIGNATURE;
  view.logo = WEBSITE+'/media/logo-480.webp';
  view.contact = {email:CLUB,phone:PHONE,phoneUrl:PHONE_URL,address:ADDRESS,links:CONTACT_LINKS};
  return view.evaluate().setTitle('Mitgliedsantrag | KALEM e.V.').addMetaTag('viewport','width=device-width, initial-scale=1');
}

function account_() {
  if (Session.getEffectiveUser().getEmail().toLowerCase() !== CLUB) throw Error('Der Vereinsversand ist noch nicht eingerichtet.');
}
function email_(value) {
  const email = String(value || '').trim().toLowerCase();
  if (email.length > 254 || !/^[^\s<>,;@"\\]+@[^\s<>,;@"\\]+\.[^\s<>,;@"\\]+$/.test(email)) throw Error('Bitte prüfen Sie die E-Mail-Adresse.');
  return email;
}
function locked_(callback) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try { return callback(); } finally { lock.releaseLock(); }
}
function digest_(value) {
  return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,value,Utilities.Charset.UTF_8));
}
function requestCode(address) {
  account_();
  const email = email_(address);
  return locked_(() => {
    const cache = CacheService.getScriptCache();
    const key = 'user-'+digest_(email);
    const day = Utilities.formatDate(new Date(),'Europe/Berlin','yyyy-MM-dd');
    const props = PropertiesService.getScriptProperties();
    const count = props.getProperty('sendDay') === day ? Number(props.getProperty('sendCount') || 0) : 0;
    if (cache.get(key) || count >= 40 || MailApp.getRemainingDailyQuota() < 4) throw Error('Bitte versuchen Sie es später erneut. Bei Fragen erreichen Sie uns unter '+CLUB+'.');
    const id = Utilities.getUuid();
    const random = parseInt(Utilities.getUuid().replace(/-/g,'').slice(0,12),16);
    const code = String(random%1000000).padStart(6,'0');
    cache.put(key,'1',120);
    cache.put('verify-'+id,JSON.stringify({email,code:digest_(code),attempts:0,expires:Date.now()+600000}),600);
    props.setProperties({sendDay:day,sendCount:String(count+1)});
    MailApp.sendEmail({to:email,replyTo:CLUB,subject:'Bestätigungscode für Ihren KALEM-Mitgliedsantrag',...codeMail_(code),name:'KALEM e.V.'});
    return id;
  });
}
function escaped_(value) {
  return String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function applicationNumber_(now) {
  const year=Utilities.formatDate(now,'Europe/Berlin','yyyy');
  const key='applicationSequence-'+year;
  const props=PropertiesService.getScriptProperties();
  const next=Number(props.getProperty(key)||0)+1;
  props.setProperties({[key]:String(next)});
  return 'KALEM-'+year+'-'+String(next).padStart(4,'0');
}
function mail_(title, plain, content) {
  const body=[
    title,plain,'Freundliche Grüße\nIhr Team von KALEM e.V.',
    ['KALEM e.V.',ADDRESS,'E-Mail: '+CLUB,'Telefon: '+PHONE,...CONTACT_LINKS.map(([label,url])=>label+': '+url)].join('\n')
  ].join('\n\n');
  const links=CONTACT_LINKS.map(([label,url])=>'<a style="color:#183d36" href="'+escaped_(url)+'">'+escaped_(label)+'</a>').join(' &nbsp;·&nbsp; ');
  const htmlBody='<div style="font:16px/1.6 Arial,sans-serif;color:#243a33;max-width:620px;margin:auto">'+
    '<h1 style="font-size:25px;border-bottom:3px solid #183d36;padding-bottom:10px">'+escaped_(title)+'</h1>'+
    content+'<p>Freundliche Grüße<br>Ihr Team von KALEM e.V.</p>'+
    '<div style="border-top:1px solid #c9d4cd;padding-top:12px;font-size:14px"><strong>KALEM e.V.</strong><br>'+
    escaped_(ADDRESS)+'<br><a href="mailto:'+CLUB+'">'+CLUB+'</a><br><a href="tel:'+PHONE_URL+'">'+PHONE+'</a>'+
    '<p>'+links+'</p></div></div>';
  return {body,htmlBody};
}
function codeMail_(code) {
  const instructions='Geben Sie diesen sechsstelligen Code im Online-Mitgliedsantrag ein. Er ist zehn Minuten gültig.';
  const unexpected='Falls Sie keinen Mitgliedsantrag begonnen haben, können Sie diese E-Mail ignorieren.';
  return mail_('Ihre E-Mail-Adresse bestätigen',
    'Ihr Code lautet '+code+'.\n\n'+instructions+'\n\n'+unexpected,
    '<p>'+instructions+'</p><p style="background:#edf3ee;border-left:4px solid #183d36;padding:12px">'+
    '<strong style="font:700 26px monospace;letter-spacing:.1em">'+escaped_(code)+'</strong></p><p>'+unexpected+'</p>');
}
function confirmationMail_(number) {
  const greeting='Guten Tag,';
  const thanks='vielen Dank für Ihren Mitgliedsantrag bei KALEM e.V.';
  const attachment='Ihr Antrag wurde online unterschrieben. Eine Kopie für Ihre Unterlagen finden Sie als PDF im Anhang.';
  const next='Der Vorstand prüft Ihren Antrag. Wenn Sie Fragen haben, antworten Sie einfach auf diese E-Mail und nennen Sie bitte Ihre Antragsnummer.';
  return mail_('Ihr Mitgliedsantrag ist eingegangen',
    [greeting,thanks,'Antragsnummer: '+number,attachment,next].join('\n\n'),
    '<p>'+greeting+'</p><p>'+thanks+'</p>'+
    '<p style="background:#edf3ee;padding:12px"><strong>Antragsnummer '+escaped_(number)+'</strong></p>'+
    '<p>'+attachment+'</p><p>'+next+'</p>');
}
function applicationHtml_(number, rows, signer, date) {
  return '<!doctype html><html lang="de"><head><meta charset="UTF-8"><style>'+
    '@page{size:A4;margin:18mm}body{font:11pt Arial,sans-serif;color:#243a33;line-height:1.45}'+
    'h1{font-size:25pt;margin:5px 0 8px}h2{font-size:14pt;margin:22px 0 8px}'+
    '.header{border-bottom:3px solid #183d36;padding-bottom:15px}.meta{color:#40554c}'+
    'table{width:100%;border-collapse:collapse;table-layout:fixed}th,td{text-align:left;vertical-align:top;padding:6px;border-bottom:1px solid #d5dfd8;overflow-wrap:anywhere}th{width:36%}'+
    '.signature{background:#edf3ee;border-left:4px solid #183d36;padding:12px;page-break-inside:avoid}'+
    '</style></head><body><div class="header"><strong>KALEM e.V.</strong><h1>Mitgliedsantrag</h1>'+
    '<div class="meta">Antragsnummer <strong>'+escaped_(number)+'</strong></div></div>'+
    '<h2>Angaben zur Mitgliedschaft</h2><table>'+rows.filter(row=>row[1]).map(([label,value])=>
      '<tr><th scope="row">'+escaped_(label)+'</th><td>'+escaped_(value)+'</td></tr>').join('')+'</table>'+
    '<h2>Erklärung</h2><p>'+escaped_(TERMS)+'</p><p>'+escaped_(SIGNATURE)+'</p>'+
    '<div class="signature"><strong>Online unterschrieben</strong><br>'+escaped_(signer)+'<br>'+escaped_(date)+'</div>'+
    '<p class="meta">Textfassung '+VERSION+'</p></body></html>';
}
function paymentRows_(input) {
  const rows=[];
  if (input.payment==='request') {
    const holder=String(input.accountHolder??'').trim();
    const bank=String(input.bank??'').trim();
    const iban=String(input.iban??'').replace(/\s/g,'').toUpperCase();
    const bic=String(input.bic??'').replace(/\s/g,'').toUpperCase();
    if ([holder,bank].some(value=>!value||value.length>120||/[\x00-\x1f]/.test(value))) {
      throw Error('Bitte prüfen Sie Kontoinhaber und Bank.');
    }
    const digits=(iban.slice(4)+iban.slice(0,4)).replace(/[A-Z]/g,letter=>String(letter.charCodeAt(0)-55));
    if (!/^[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}$/.test(iban) ||
        [...digits].reduce((remainder,digit)=>(remainder*10+Number(digit))%97,0)!==1 ||
        (iban.startsWith('DE')&&!/^DE[0-9]{20}$/.test(iban))) throw Error('Bitte prüfen Sie die IBAN.');
    if (!/^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(bic)) throw Error('Bitte prüfen Sie den BIC.');
    rows.push(['Kontoinhaber',holder],['Bank',bank],['IBAN',iban.match(/.{1,4}/g).join(' ')],['BIC',bic]);
  }
  const frequency=String(input.donationFrequency??'');
  if (frequency) {
    const frequencies=new Map([['once','einmalig'],['monthly','monatlich'],['yearly','jährlich']]);
    const amount=String(input.donationAmount??'').trim().replace(',','.');
    if (!frequencies.has(frequency)||!/^[0-9]{1,9}(\.[0-9]{1,2})?$/.test(amount)||Number(amount)<=0) {
      throw Error('Bitte prüfen Sie Betrag und Häufigkeit der freiwilligen Spende.');
    }
    rows.push(['Freiwillige Spende',Number(amount).toFixed(2).replace('.',',')+' Euro · '+frequencies.get(frequency)]);
  }
  return rows;
}
function submitApplication(input) {
  account_();
  const email = email_(input.email);
  const fields = [['Vorname','first'],['Nachname','last'],['Straße und Hausnummer','street'],['Postleitzahl','zip'],['Ort','city'],['Telefon','phone'],['Geburtsort','birthplace'],['Geburtsdatum','birthdate'],['Name für die Online-Unterschrift','signed']];
  const rows = fields.map(([label,key])=>{
    const value = String(input[key] || '').trim();
    if (value.length > 160 || /[\x00-\x1f]/.test(value) || (!value && !['phone','birthplace','birthdate'].includes(key))) throw Error('Bitte prüfen Sie das Feld '+label+'.');
    return [label,value];
  });
  const clean = s => s.trim().replace(/\s+/g,' ').toLocaleLowerCase('de');
  if (clean(input.signed)!==clean(input.first+' '+input.last) || input.agree!==true) throw Error('Bitte bestätigen Sie den Antrag mit Ihrem vollständigen Namen.');
  if (!['transfer','request'].includes(input.payment)) throw Error('Bitte wählen Sie eine Zahlungsart.');
  const paymentRows=paymentRows_(input);
  if (!/^[\da-f-]{36}$/i.test(input.id) || !/^[0-9]{6}$/.test(input.code)) throw Error('Bitte geben Sie den sechsstelligen Bestätigungscode ein.');
  return locked_(()=>{
    const key='verify-'+input.id;
    const cache=CacheService.getScriptCache();
    const sentNumber=cache.get('done-'+input.id);
    if (sentNumber) return sentNumber==='1'?'Dieser Antrag wurde bereits versandt.':'Antrag '+sentNumber+' wurde bereits versandt.';
    const record=JSON.parse(cache.get(key)||'null');
    if (!record || Date.now()>record.expires || record.email!==email) throw Error('Bitte fordern Sie einen neuen Code an.');
    if (record.code!==digest_(input.code)) {
      record.attempts++;
      if (record.attempts >= 5) cache.remove(key); else cache.put(key,JSON.stringify(record),Math.max(1,Math.floor((record.expires-Date.now())/1000)));
      throw Error('Der Bestätigungscode stimmt nicht.');
    }
    const done='done-'+input.id;

    if (MailApp.getRemainingDailyQuota()<2) throw Error('Versand derzeit nicht verfügbar. Bitte versuchen Sie es später erneut.');
    if (!record.number) {
      const now=new Date();
      record.number=applicationNumber_(now);
      record.signedAt=Utilities.formatDate(now,'Europe/Berlin','dd.MM.yyyy HH:mm:ss z');
      cache.put(key,JSON.stringify(record),Math.max(1,Math.floor((record.expires-Date.now())/1000)));
    }
    const [,signer]=rows.pop();
    rows.push(['Bestätigte E-Mail-Adresse',email],['Mitgliedsbeitrag','10,00 Euro monatlich'],
      ['Zahlung',input.payment==='request'?'Bitte SEPA-Lastschriftmandat zusenden. Keine Einzugsermächtigung erteilt.':'Überweisung'],
      ...paymentRows,['Spendenbescheinigung gewünscht',input.receipt?'Ja':'Nein']);
    const html=applicationHtml_(record.number,rows,signer,record.signedAt);
    const pdf=Utilities.newBlob(html,'text/html','Antrag.html').getAs(MimeType.PDF).setName(record.number+'-Mitgliedsantrag.pdf');
    MailApp.sendEmail({to:CLUB,bcc:email,replyTo:CLUB,subject:'KALEM-Mitgliedsantrag '+record.number,
      ...confirmationMail_(record.number),attachments:[pdf],name:'KALEM e.V.'});
    cache.put(done,record.number,600);
    cache.remove(key);
    return 'Antrag '+record.number+' versandt. Eine Kopie mit PDF-Anhang geht an Ihre bestätigte E-Mail-Adresse.';
  });
}
