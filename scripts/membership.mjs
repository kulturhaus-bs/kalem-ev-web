import { escape as e,link } from './layout.mjs';

export function membership(site) {
  let online = '';
  if (site.membershipEndpoint) {
    if (!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(site.membershipEndpoint)) throw Error('Ungültiger Formular-Endpunkt');
    online = '<section><h2>Online beantragen</h2><p>Bestätigen Sie Ihre E-Mail-Adresse und unterzeichnen Sie mit Ihrem Namen. Sie und der Verein erhalten den Antrag als PDF.</p>'+link(site.membershipEndpoint,'Onlineantrag öffnen','button')+'</section>';
  }
  const fields = ['Vorname','Nachname','E-Mail','Telefon','Straße','Hausnummer','Postleitzahl','Ort','Geburtsort','Geburtsdatum'];
  return online+'<h2>Antrag zum Ausdrucken</h2><p>Füllen Sie den Antrag aus, drucken Sie ihn und schicken Sie ihn unterschrieben an den Vorstand von '+e(site.name)+', '+e(site.street)+', '+e(site.city)+'. Über die Aufnahme entscheidet der Vorstand.</p>'+
    '<form class="membership" autocomplete="off" onsubmit="return false"><fieldset><legend>Persönliche Angaben</legend>'+
    fields.map(label=>'<label>'+label+'<input type="'+({'E-Mail':'email',Telefon:'tel',Geburtsdatum:'date'}[label]??'text')+'"></label>').join('')+
    '</fieldset><p>Ich beantrage die Mitgliedschaft bei KALEM e.V. und habe die '+link('/satzung/','Vereinssatzung')+' zur Kenntnis genommen. Der monatliche Mitgliedsbeitrag beträgt 10 Euro. Für den Austritt gilt § 6 der Satzung.</p>'+
    '<fieldset><legend>Zahlung des Mitgliedsbeitrags</legend><label><input type="radio" name="payment" checked> Überweisung</label><label><input type="radio" name="payment"> Bitte senden Sie mir ein SEPA-Lastschriftmandat.</label></fieldset>'+
    '<label><input type="checkbox"> Ich wünsche eine Spendenbescheinigung.</label>'+
    '<p class="signature">Ort, Datum und Unterschrift</p><button hidden type="button" data-print>Antrag drucken oder als PDF speichern</button></form>'+
    '<aside class="original-form"><h2>Vereinsformular mit Einzugsermächtigung</h2><p>Das Original enthält auch Felder für Spenden und Bankeinzug. Die Angabe zum jederzeitigen Austritt weicht von § 6 der Satzung ab. Bitte klären Sie die Kündigungsfrist vor der Unterschrift mit dem Vorstand.</p>'+link('/downloads/mitgliedsantrag-kalem.docx','Originalformular herunterladen (Word)')+'</aside>';
}

export function donations(settings) {
  const {recipient,iban,bic,bank,paypalUrl} = settings;
  const normalized = iban.replaceAll(' ','');
  if (!/^DE[0-9]{20}$/.test(normalized) || BigInt(normalized.slice(4)+'1314'+normalized.slice(2,4))%97n!==1n) throw Error('Ungültige Spenden-IBAN');
  let paypal='';
  if (paypalUrl) {
    const url=new URL(paypalUrl);
    if(url.protocol!=='https:' || !['paypal.me','www.paypal.com','www.paypal.me','www.paypalobjects.com','paypal.com'].includes(url.hostname) || url.username || url.password) throw Error('PayPal-Link prüfen');
    paypal='<h2>Mit PayPal spenden</h2>'+'<a class="button paypal-link" href="'+e(url.href)+'"><img src="/media/paypal-mark.jpg" alt="" width="150" height="94">Bei PayPal spenden</a>';
  }
  return '<h2>Per Überweisung spenden</h2><p>Den Betrag wählen Sie selbst. Für regelmäßige Spenden können Sie bei Ihrer Bank einen Dauerauftrag einrichten.</p><dl class="facts">'+
    [['Empfänger',recipient],['IBAN',iban],['BIC',bic],['Bank',bank],['Verwendungszweck','Spende']].map(([label,value])=>'<div><dt>'+label+'</dt><dd>'+e(value)+'</dd></div>').join('')+'</dl>'+paypal;
}
