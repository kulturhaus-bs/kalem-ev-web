import { escape as e,link } from './layout.mjs';

export function membership(site) {
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(site.membershipEndpoint)) throw Error('Ungültiger Formular-Endpunkt');
  return '<section><h2>Online beantragen</h2><p>Bestätigen Sie Ihre E-Mail-Adresse und unterzeichnen Sie mit Ihrem Namen. Sie und der Verein erhalten den Antrag als PDF.</p>'+link(site.membershipEndpoint,'Onlineantrag öffnen','button')+'</section>';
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
