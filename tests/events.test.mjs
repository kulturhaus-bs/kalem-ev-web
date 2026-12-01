import test from 'node:test';
import assert from 'node:assert/strict';
import { berlinClock, calendar, classify, registrationOpen, sortEvents, validateEvents } from '../scripts/events.mjs';
const iftar = {id:'iftar-2027',slug:'iftar',title:'Iftar',description:'Gemeinsam essen',startDate:'2027-02-19',startTime:'17:00',
  category:'Kultur und Begegnung',registrationUrl:'https://example.org/form',registrationDeadline:'2027-01-31'};
test('Berlin berücksichtigt Tagesgrenzen und Sommerzeit',()=>{
  assert.equal(berlinClock(new Date('2027-01-31T23:00:00Z')),'2027-02-01T00:00');
  assert.equal(berlinClock(new Date('2027-07-12T22:00:00Z')),'2027-07-13T00:00');
});
test('Frist, Archivierung, Mehrtagesveranstaltung und Terminänderung',()=>{
  assert.equal(registrationOpen(iftar,'2027-01-31T23:59'),true);
  assert.equal(registrationOpen(iftar,'2027-02-01T00:00'),false);
  assert.equal(classify(iftar,'2027-02-20T00:00'),'past');
  assert.equal(classify({...iftar,endDate:'2027-02-21'},'2027-02-20T00:00'),'upcoming');
  for (const status of ['abgesagt','verschoben']) {
    assert.equal(classify({...iftar,status},'2027-01-01T00:00'),'notice');
    assert.equal(registrationOpen({...iftar,status},'2027-01-01T00:00'),false);
  }
});
test('Chronologische Sortierung vor und nach dem Stichtag',()=>{
  const events = ['2023-07-15','2027-02-01','2024-06-05','2027-01-01'].map(startDate=>({...iftar,startDate}));
  const {upcoming,past} = sortEvents(events,'2026-01-01T00:00');
  assert.deepEqual(upcoming.map(event=>event.startDate),['2027-01-01','2027-02-01']);
  assert.deepEqual(past.map(event=>event.startDate),['2024-06-05','2023-07-15']);
});
test('Datenprüfung weist ungültige Daten, Links, Status, Dubletten und Assets zurück',()=>{
  validateEvents([iftar],()=>{});
  for (const bad of [{startDate:'2027-02-29'},{category:'Unbekannt'},{status:'invalid'},{registrationUrl:'javascript:void(0)'},{startTime:'24:00'},{endDate:'2027-01-01'}]) {
    assert.throws(()=>validateEvents([{...iftar,...bad}],()=>{}));
  }
  assert.throws(()=>validateEvents([iftar,iftar],()=>{}),/doppelte/);
  assert.throws(()=>validateEvents([{...iftar,image:'missing.jpg'}],()=>{throw Error('Asset fehlt');}),/Asset fehlt/);
});
test('Kalenderdatei enthält stabile ID, Zeitzone und lokale Uhrzeit',()=>{
  const file = calendar(iftar,'https://kalem-ev.de',new Date('2026-12-01T13:00:00Z'));
  assert.match(file,/DTSTART;TZID=Europe\/Berlin:20270219T170000\r\n/);
  assert.match(file,/DTSTAMP:20261201T130000Z\r\n/);
  assert.match(file,/UID:iftar-2027@kalem-ev.de\r\n/);
  assert.ok(file.endsWith('END:VCALENDAR\r\n'));
});
