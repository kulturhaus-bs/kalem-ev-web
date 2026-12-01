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
    Utilities:{getUuid:randomUUID,formatDate:()=> '2026-12-02',DigestAlgorithm:{SHA_256:'sha256'},Charset:{UTF_8:'utf8'},
      computeDigest:(alg,val)=>createHash(alg).update(val).digest(),base64EncodeWebSafe:b=>b.toString('base64url'),
      newBlob:html=>({getAs:()=>({setName:name=>({name,html})})})},MimeType:{PDF:'application/pdf'}
  });
  vm.runInContext(readFileSync('services/mitgliedschaft/Code.gs','utf8'),api);
  const email='person@example.org', id=api.requestCode(email);
  const input={id,email,code:'XXXXXXXX',first:'Test',last:'Person',signed:'Test Person',agree:true,street:'Musterweg 1',zip:'38518',city:'Gifhorn',payment:'request'};
  assert.throws(()=>api.submitApplication(input));
  input.code=messages[0].body.match(/lautet ([A-F0-9]{8})/)[1];
  assert.throws(()=>api.submitApplication({...input,email:'andere@example.org'}));
  api.submitApplication(input);api.submitApplication(input);
  assert.equal(messages.length,2);
  assert.equal(messages[1].to,'e.v.kalem@gmail.com');
  assert.equal(messages[1].bcc,email);
  assert.match(messages[1].attachments[0].html,/Keine Einzugsermächtigung/);
  assert.match(messages[1].attachments[0].html,/Test Person/);
});
