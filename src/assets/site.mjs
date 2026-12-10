const menu = document.querySelector('.menu');
const scope = new URL('.', import.meta.url);
const pathInSite = '/' + location.pathname.slice(scope.pathname.length);
if (/\/(?:veranstaltungen|iftar-anmeldung-2027)\//.test(pathInSite)) {
  const berlinTime=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin',dateStyle:'short',timeStyle:'medium',hourCycle:'h23'});
  const hideExpiredCalendarActions=()=>{
    const now=berlinTime.format(new Date()).replace(' ','T');
    for (const action of document.querySelectorAll('[data-calendar-until]')) {
      if(now>=action.dataset.calendarUntil)action.hidden=true;
    }
  };
  hideExpiredCalendarActions();
  setInterval(hideExpiredCalendarActions,1000);
  document.addEventListener('visibilitychange',hideExpiredCalendarActions);
}
if (document.querySelector('#push-control')) import('./push.mjs');
if (/^\/(?:en\/|tr\/)?veranstaltungen\/(?:archiv\/)?$/.test(pathInSite)||
    document.querySelector('[data-legacy-detail],[data-cms-event],[data-home-events],[data-project-detail],[data-project-card]')) import('./public-events.mjs');
if ('serviceWorker' in navigator) window.addEventListener('load',()=>navigator.serviceWorker.register(new URL('sw.js',scope)).catch(()=>{}));
const nav = document.getElementById('navigation');
const wide = matchMedia('(min-width: 55rem)');
function toggleMenu(open, restore = false) {
  nav.toggleAttribute('data-open', open && !wide.matches);
  menu.setAttribute('aria-expanded', String(open && !wide.matches));
  if (restore) menu.focus();
}
toggleMenu(false);
wide.addEventListener('change', () => toggleMenu(false));
menu.addEventListener('click', () => toggleMenu(!nav.hasAttribute('data-open')));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true' && !document.querySelector('dialog[open]')) toggleMenu(false, true);
});
document.addEventListener('click', event => {
  if (!event.target.closest('.header-inner')) toggleMenu(false);
});

const lang = document.documentElement.lang;
const ui = (de,en,tr) => ({de,en,tr})[lang] ?? de;
const normalize = text => text.toLocaleLowerCase(lang).normalize('NFD').replace(/\p{Diacritic}/gu,'');
for (const root of document.querySelectorAll('[data-filter]')) {
  const form = root.querySelector('form');
  if (!form) continue;
  const apply = () => {
    const items = root.querySelectorAll('[data-item]');
    const { query, year, category } = Object.fromEntries(new FormData(form));
    let found = 0;
    for (const item of items) {
      item.hidden = !((!year || item.dataset.year === year) && (!category || item.dataset.category === category) &&
        normalize(item.textContent).includes(normalize(query.trim())));
      found += Number(!item.hidden);
    }
    form.querySelector('output').textContent = found + (found === 1 ? ui(' Ergebnis',' result',' sonuç') : ui(' Ergebnisse',' results',' sonuç'));
    root.querySelector('.no-results').hidden = found > 0;
  };
  form.addEventListener('input', apply);
  form.addEventListener('submit', event => { event.preventDefault(); apply(); });
  form.addEventListener('reset', () => requestAnimationFrame(apply));
  form.hidden = false;
  apply();
}

if (typeof HTMLDialogElement !== 'undefined') {
  const dialog = document.createElement('dialog');
  dialog.setAttribute('aria-label',ui('Fotoansicht','Photo viewer','Fotoğraf görüntüleyici'));
  const controls = document.createElement('div');
  controls.className = 'actions';
  const picture = document.createElement('img');
  const caption = document.createElement('figcaption');
  caption.setAttribute('aria-live','polite');
  const figure = document.createElement('figure');
  figure.append(picture,caption);
  function button(label, action) {
    const element = document.createElement('button');
    element.type = 'button';
    element.textContent = label;
    element.addEventListener('click', action);
    controls.append(element);
    return element;
  }
  let photos = [], index = 0, trigger;
  function show(step) {
    index = (index + step + photos.length) % photos.length;
    const photo = photos[index];
    picture.src = photo.href;
    picture.alt = photo.querySelector('img').alt;
    caption.textContent = (photo.dataset.caption || picture.alt) + ' (' + (index + 1) + ui(' von ',' of ',' / ') + photos.length + ')';
  }
  const previous = button(ui('Vorheriges Foto','Previous photo','Önceki fotoğraf'), () => show(-1));
  const next = button(ui('Nächstes Foto','Next photo','Sonraki fotoğraf'), () => show(1));
  const close = button(ui('Schließen','Close','Kapat'), () => dialog.close());
  dialog.append(controls,figure);
  dialog.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      show(event.key === 'ArrowLeft' ? -1 : 1);
    }
  });
  dialog.addEventListener('close', () => { picture.removeAttribute('src'); trigger?.focus(); });
  document.addEventListener('click', event => {
    const photo = event.target.closest('a[data-photo]');
    const gallery = photo?.closest('[data-gallery]');
    if (!gallery || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    photos = [...gallery.querySelectorAll('a[data-photo]')];
    index = photos.indexOf(photo);
    trigger = photo;
    previous.hidden = next.hidden = photos.length < 2;
    show(0);
    if (!dialog.isConnected) document.body.append(dialog);
    dialog.showModal();
    close.focus();
  });
}
const share = document.querySelector('[data-share]');
if (share && (navigator.share || navigator.clipboard)) {
  share.hidden = false;
  share.addEventListener('click', async () => {
    const url = document.querySelector('[rel="canonical"]').href;
    const output = document.querySelector('[data-share-status]');
    try {
      if (navigator.share) await navigator.share({ title: document.title, url });
      else {
        await navigator.clipboard.writeText(url);
        output.textContent = ui('Link kopiert.','Link copied.','Bağlantı kopyalandı.');
      }
    } catch (error) {
      if (error.name !== 'AbortError') output.textContent = ui('Link zum Kopieren: ','Link to copy: ','Kopyalanacak bağlantı: ') + url;
    }
  });
}

const legacy = { '#satzungModal':'/satzung/', '#datenschutzModal':'/datenschutz/', '#impressumModal':'/impressum/' };
if (pathInSite === '/' && Object.hasOwn(legacy, location.hash)) location.replace(new URL(legacy[location.hash].slice(1),scope));

for (const button of document.querySelectorAll('[data-print]')) {
  button.hidden = false;
  button.addEventListener('click', () => window.print());
}
