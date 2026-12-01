const CLUB = 'e.v.kalem@gmail.com';
const TERMS = 'Ich beantrage die Mitgliedschaft bei KALEM e.V. und erkenne die Vereinssatzung an. Der monatliche Mitgliedsbeitrag beträgt 10 Euro. Über die Aufnahme entscheidet der Vorstand.';
const SIGNATURE = 'Mit der Eingabe meines vollständigen Namens unterzeichne ich diesen Antrag elektronisch.';
const VERSION = '2026-12-02';

function doGet() {
  const view = HtmlService.createTemplateFromFile('Form');
  view.terms = TERMS;
  view.signature = SIGNATURE;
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
    if (cache.get(key) || count >= 40 || MailApp.getRemainingDailyQuota() < 4) throw Error('Bitte versuchen Sie es später erneut oder nutzen Sie den Antrag zum Ausdrucken.');
    const id = Utilities.getUuid();
    const code = Utilities.getUuid().replace(/-/g,'').slice(0,8).toUpperCase();
    cache.put(key,'1',120);
    cache.put('verify-'+id,JSON.stringify({email,code:digest_(code),attempts:0,expires:Date.now()+600000}),600);
    props.setProperties({sendDay:day,sendCount:String(count+1)});
    MailApp.sendEmail({to:email,subject:'Bestätigungscode für Ihren KALEM-Mitgliedsantrag',body:'Ihr Code lautet '+code+'. Er ist zehn Minuten gültig. Falls Sie keinen Antrag begonnen haben, können Sie diese E-Mail ignorieren.',name:'KALEM e.V.'});
    return id;
  });
}
function escaped_(value) {
  return String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function submitApplication(input) {
  account_();
  const email = email_(input.email);
  const fields = [['Vorname','first'],['Nachname','last'],['Straße und Hausnummer','street'],['Postleitzahl','zip'],['Ort','city'],['Telefon','phone'],['Geburtsort','birthplace'],['Geburtsdatum','birthdate'],['Elektronische Unterschrift','signed']];
  const rows = fields.map(([label,key])=>{
    const value = String(input[key] || '').trim();
    if (value.length > 160 || /[\x00-\x1f]/.test(value) || (!value && !['phone','birthplace','birthdate'].includes(key))) throw Error('Bitte prüfen Sie das Feld '+label+'.');
    return [label,value];
  });
  const clean = s => s.trim().replace(/\s+/g,' ').toLocaleLowerCase('de');
  if (clean(input.signed)!==clean(input.first+' '+input.last) || input.agree!==true) throw Error('Bitte bestätigen Sie den Antrag mit Ihrem vollständigen Namen.');
  if (!['transfer','request'].includes(input.payment)) throw Error('Bitte wählen Sie eine Zahlungsart.');
  if (!/^[\da-f-]{36}$/i.test(input.id) || !/^[\da-f]{8}$/i.test(input.code)) throw Error('Bitte prüfen Sie Ihren Bestätigungscode.');
  return locked_(()=>{
    const key='verify-'+input.id;
    const cache=CacheService.getScriptCache();
    if (cache.get('done-'+input.id)) return 'Dieser Antrag wurde bereits versandt.';
    const record=JSON.parse(cache.get(key)||'null');
    if (!record || Date.now()>record.expires || record.email!==email) throw Error('Bitte fordern Sie einen neuen Code an.');
    if (record.code!==digest_(input.code.toUpperCase())) {
      record.attempts++;
      if (record.attempts >= 5) cache.remove(key); else cache.put(key,JSON.stringify(record),Math.max(1,Math.floor((record.expires-Date.now())/1000)));
      throw Error('Der Bestätigungscode stimmt nicht.');
    }
    const done='done-'+input.id;

    const date=Utilities.formatDate(new Date(),'Europe/Berlin','dd.MM.yyyy HH:mm:ss z');
    rows.push(['Bestätigte E-Mail-Adresse',email],['Zahlung',input.payment==='request'?'Bitte SEPA-Lastschriftmandat zusenden. Keine Einzugsermächtigung erteilt.':'Überweisung'],['Spendenbescheinigung gewünscht',input.receipt?'Ja':'Nein'],['Zeitpunkt',date],['Antragsnummer',input.id],['Textfassung',VERSION]);
    const html='<html><head><meta charset="UTF-8"></head><body><h1>Mitgliedsantrag KALEM e.V.</h1><p>'+TERMS+'</p><p>'+SIGNATURE+'</p>'+rows.filter(row=>row[1]).map(([label,value])=>'<p><strong>'+escaped_(label)+'</strong><br>'+escaped_(value)+'</p>').join('')+'</body></html>';
    const pdf=Utilities.newBlob(html,'text/html','Antrag.html').getAs(MimeType.PDF).setName('KALEM-Mitgliedsantrag-'+input.id+'.pdf');
    if (MailApp.getRemainingDailyQuota()<2) throw Error('Versand derzeit nicht verfügbar. Bitte versuchen Sie es später erneut.');
    MailApp.sendEmail({to:CLUB,bcc:email,replyTo:CLUB,subject:'KALEM-Mitgliedsantrag '+input.id,body:'Anbei der elektronisch unterzeichnete Mitgliedsantrag. Über die Aufnahme entscheidet der Vorstand. Für Rückfragen antworten Sie bitte an '+CLUB+'.',attachments:[pdf],name:'KALEM e.V.'});
    cache.put(done,'1',600);
    cache.remove(key);
    return 'Antrag versandt. Eine Kopie mit PDF-Anhang geht an Ihre bestätigte E-Mail-Adresse.';
  });
}
