import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {createHash,randomUUID} from 'node:crypto';
test('Versandmodell prüft E-Mail-Code und adressiert denselben Anhang an Verein und Mitglied',()=>{
  const messages=[],cache=new Map(),props=new Map();
  const api=vm.createContext({
    Session:{getEffectiveUser:()=>({getEmail:()=>'e.v.kalem@gmail.com'})},
    CacheService:{getScriptCache:()=>({get:k=>cache.get(k),put:(k,v)=>cache.set(k,v),remove:k=>cache.delete(k)})},
    PropertiesService:{getScriptProperties:()=>({getProperty:k=>props.get(k),setProperties:obj=>Object.entries(obj).forEach(([k,v])=>props.set(k,v))})},
    LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},
    MailApp:{sendEmail:msg=>messages.push(msg),getRemainingDailyQuota:()=>100},
    Utilities:{getUuid:randomUUID,formatDate:(_date,_zone,format)=>format==='yyyy'?'2026':'08.12.2026 10:00 MEZ',DigestAlgorithm:{SHA_256:'sha256'},Charset:{UTF_8:'utf8'},
      computeDigest:(alg,val)=>createHash(alg).update(val).digest(),base64EncodeWebSafe:b=>b.toString('base64url'),
      newBlob:html=>({getAs:()=>({setName:name=>({name,html})})})},MimeType:{PDF:'application/pdf'}
  });
  vm.runInContext(readFileSync('services/mitgliedschaft/Code.gs','utf8'),api);
  const email='person@example.org', id=api.requestCode(email);
  const input={id,email,code:'12345',first:'Test',last:'Person',signed:'Test Person',agree:true,street:'Musterweg 1',zip:'38518',city:'Gifhorn',sepaRequested:true,
    accountHolder:'Test Person',bank:'Musterbank',iban:'DE89 3704 0044 0532 0130 00',bic:'COBADEFFXXX',donationFrequency:'monthly',donationAmount:'12.50'};
  assert.throws(()=>api.submitApplication(input));
  input.code=messages[0].body.match(/lautet ([0-9]{6})\./)[1];
  assert.throws(()=>api.submitApplication({...input,iban:'DE00 3704 0044 0532 0130 00'}),/IBAN/);
  assert.throws(()=>api.submitApplication({...input,donationAmount:'0'}),/freiwilligen Spende/);
  assert.throws(()=>api.submitApplication({...input,sepaRequested:false}),/SEPA-Lastschriftmandat/);
  assert.throws(()=>api.submitApplication({...input,code:input.code==='000000'?'000001':'000000'}),/stimmt nicht/);
  assert.ok(messages[0].htmlBody.includes(input.code));
  assert.match(messages[0].htmlBody,/zehn Minuten gültig/);
  assert.match(messages[0].htmlBody,/WhatsApp-Kanal/);
  assert.throws(()=>api.submitApplication({...input,email:'andere@example.org'}));
  assert.match(api.submitApplication(input),/KALEM-2026-0001/);
  assert.match(api.submitApplication(input),/KALEM-2026-0001 wurde bereits versandt/);
  assert.equal(messages.length,2);
  assert.equal(messages[1].to,'e.v.kalem@gmail.com');
  assert.equal(messages[1].bcc,email);
  assert.equal(messages[1].subject,'KALEM-Mitgliedsantrag KALEM-2026-0001');
  assert.equal(messages[1].attachments[0].name,'KALEM-2026-0001-Mitgliedsantrag.pdf');
  assert.match(messages[1].body,/online unterschrieben/);
  assert.match(messages[1].body,/WhatsApp-Kanal/);
  assert.match(messages[1].htmlBody,/Ihr Mitgliedsantrag ist eingegangen/);
  assert.match(messages[1].htmlBody,/href="tel:\+491704622560"/);
  assert.match(messages[1].htmlBody,/instagram\.com\/kalem\.ev/);
  assert.match(messages[1].attachments[0].html,/Online unterschrieben/);
  assert.match(messages[1].attachments[0].html,/Das Mandat wird separat erteilt/);
  assert.match(messages[1].attachments[0].html,/10,00 Euro monatlich/);
  assert.match(messages[1].attachments[0].html,/DE89 3704 0044 0532 0130 00/);
  assert.match(messages[1].attachments[0].html,/12,50 Euro · monatlich/);
  assert.match(messages[1].attachments[0].html,/Test Person/);
});
