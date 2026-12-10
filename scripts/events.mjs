const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
export const statuses = ['geplant', 'abgesagt', 'verschoben'];
export const categories = ['Kultur und Begegnung', 'Bildung', 'Jugend', 'Vereinsleben', 'Freizeit'];
export function validDate(date) {
  return typeof date === 'string' && datePattern.test(date) &&
    Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0, 10) === date;
}
export function eventUrl(event) {
  if (event.directLink) return event.directLink;
  return '/veranstaltungen/' + event.startDate.slice(0, 4) + '/' + event.slug + '/';
}
export function berlinClock(date = new Date()) {
  const values = Object.fromEntries(new Intl.DateTimeFormat('sv-SE', {
    timeZone:'Europe/Berlin', year:'numeric', month:'2-digit', day:'2-digit',
    hour:'2-digit', minute:'2-digit', hourCycle:'h23'
  }).formatToParts(date).map(({ type, value }) => [type, value]));
  return values.year + '-' + values.month + '-' + values.day + 'T' + values.hour + ':' + values.minute;
}
export function validateEvents(events, checkAsset) {
  const ids = new Set(), urls = new Set();
  for (const event of events) {
    for (const key of ['id', 'slug', 'title', 'description', 'startDate', 'category']) {
      if (typeof event[key] !== 'string' || !event[key].trim()) throw Error('Veranstaltungsfeld fehlt: ' + key);
    }
    const fail = field => { throw Error(event.id + ': ungültiges Feld ' + field); };
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(event.id) || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(event.slug)) fail('ID oder Slug');
    if (event.directLink !== undefined && !/^\/[a-z0-9-]+\/$/.test(event.directLink)) fail('directLink');
    if (!validDate(event.startDate)) fail('startDate');
    for (const key of ['endDate','registrationDeadline','published','updated']) {
      if (event[key] !== undefined && !validDate(event[key])) fail(key);
    }
    for (const key of ['startTime','endTime','registrationDeadlineTime']) {
      if (event[key] !== undefined && !timePattern.test(event[key])) fail(key);
    }
    if (event.endDate && event.endDate < event.startDate) fail('endDate');
    if (event.endTime && event.startTime && (!event.endDate || event.endDate === event.startDate) && event.endTime <= event.startTime) fail('endTime');
    if (event.registrationDeadlineTime && !event.registrationDeadline) fail('registrationDeadlineTime');
    if (!categories.includes(event.category)) fail('category');
    if (!statuses.includes(event.status ?? 'geplant')) fail('status');
    if (ids.has(event.id) || urls.has(eventUrl(event))) fail('doppelte ID oder URL');
    ids.add(event.id);
    urls.add(eventUrl(event));
    for (const key of ['registrationUrl','directions','website']) {
      if (event[key] !== undefined && (!URL.canParse(event[key]) || new URL(event[key]).protocol !== 'https:')) fail(key);
    }
    for (const asset of [event.image,event.flyer,...(event.gallery ?? [])].filter(Boolean)) checkAsset(asset);
  }
}
export function calendarCutoff(startDate,endDate,endTime) {
  const time=endTime?.length===5?endTime+':00':endTime||'23:59:59';
  return (endDate||startDate)+'T'+time;
}
export function classify(event, now) {
  const end = (event.endDate ?? event.startDate) + 'T' + (event.endTime ?? '23:59');
  if (end < now) return 'past';
  return ['abgesagt','verschoben'].includes(event.status) ? 'notice' : 'upcoming';
}
export function registrationOpen(event, now) {
  return Boolean(event.registrationUrl && classify(event,now) === 'upcoming' &&
    (!event.registrationDeadline || now <= event.registrationDeadline + 'T' + (event.registrationDeadlineTime ?? '23:59')));
}
export function sortEvents(events, now) {
  const order = (a,b) => (a.startDate + (a.startTime ?? '')).localeCompare(b.startDate + (b.startTime ?? ''));
  const selected = type => events.filter(event => classify(event,now) === type).sort(order);
  return { upcoming:selected('upcoming'), past:selected('past').reverse(), notice:selected('notice') };
}
const icsText = value => String(value).replaceAll('\\','\\\\').replace(/\r?\n/g,'\\n').replaceAll(',','\\,').replaceAll(';','\\;');
const utf8 = new TextEncoder();
export function calendar(event, domain, now = new Date()) {
  const compact = value => value.replace(/[-:]/g,'');
  const nextDay = date => new Date(Date.parse(date) + 86400000).toISOString().slice(0,10);
  const local = (key,date,time) => key + (time ? ';TZID=Europe/Berlin:' + compact(date) + 'T' + compact(time) + '00' : ';VALUE=DATE:' + compact(date));
  const lines = [
    'BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//KALEM e.V.//Veranstaltungen//DE','CALSCALE:GREGORIAN',
    'BEGIN:VTIMEZONE','TZID:Europe/Berlin','BEGIN:DAYLIGHT','DTSTART:19960331T020000',
    'TZOFFSETFROM:+0100','TZOFFSETTO:+0200','RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU','END:DAYLIGHT',
    'BEGIN:STANDARD','DTSTART:19961027T030000','TZOFFSETFROM:+0200','TZOFFSETTO:+0100',
    'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU','END:STANDARD','END:VTIMEZONE','BEGIN:VEVENT',
    'UID:' + event.id + '@' + new URL(domain).hostname,
    'DTSTAMP:' + compact(now.toISOString().replace(/\.\d+Z$/,'Z')),
    local('DTSTART',event.startDate,event.startTime),
    event.startTime ? (event.endTime ? local('DTEND',event.endDate ?? event.startDate,event.endTime) : '') :
      local('DTEND',nextDay(event.endDate ?? event.startDate)),
    'SUMMARY:' + icsText(event.title),'DESCRIPTION:' + icsText(event.description),
    event.venue ? 'LOCATION:' + icsText([event.venue,event.address].filter(Boolean).join(', ')) : '',
    'URL:' + domain + eventUrl(event),'END:VEVENT','END:VCALENDAR'
  ].filter(Boolean);
  return lines.map(line => {
    let output = '', bytes = 0;
    for (const character of line) {
      const size = utf8.encode(character).length;
      if (bytes + size > 75) { output += '\r\n '; bytes = 1; }
      output += character;
      bytes += size;
    }
    return output;
  }).join('\r\n') + '\r\n';
}
