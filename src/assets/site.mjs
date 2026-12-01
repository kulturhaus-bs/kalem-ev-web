const menu = document.querySelector('.menu');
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

const normalize = text => text.toLocaleLowerCase('de').normalize('NFD').replace(/\p{Diacritic}/gu,'');
for (const root of document.querySelectorAll('[data-filter]')) {
  const form = root.querySelector('form');
  if (!form) continue;
  const items = [...root.querySelectorAll('[data-item]')];
  const apply = () => {
    const { query, year, category } = Object.fromEntries(new FormData(form));
    let found = 0;
    for (const item of items) {
      item.hidden = !((!year || item.dataset.year === year) && (!category || item.dataset.category === category) &&
        normalize(item.textContent).includes(normalize(query.trim())));
      found += Number(!item.hidden);
    }
    form.querySelector('output').textContent = found + (found === 1 ? ' Ergebnis' : ' Ergebnisse');
    root.querySelector('.no-results').hidden = found > 0;
  };
  form.addEventListener('input', apply);
  form.addEventListener('submit', event => { event.preventDefault(); apply(); });
  form.addEventListener('reset', () => requestAnimationFrame(apply));
  form.hidden = false;
  apply();
}

const galleries = document.querySelectorAll('[data-gallery]');
if (galleries.length && typeof HTMLDialogElement !== 'undefined') {
  const dialog = document.createElement('dialog');
  dialog.setAttribute('aria-label','Fotoansicht');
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
    caption.textContent = (photo.dataset.caption || picture.alt) + ' (' + (index + 1) + ' von ' + photos.length + ')';
  }
  const previous = button('Vorheriges Foto', () => show(-1));
  const next = button('Nächstes Foto', () => show(1));
  const close = button('Schließen', () => dialog.close());
  dialog.append(controls,figure);
  document.body.append(dialog);
  dialog.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      show(event.key === 'ArrowLeft' ? -1 : 1);
    }
  });
  dialog.addEventListener('close', () => { picture.removeAttribute('src'); trigger?.focus(); });
  for (const gallery of galleries) {
    const links = [...gallery.querySelectorAll('[data-photo]')];
    links.forEach((photo,i) => photo.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
      event.preventDefault();
      photos = links;
      index = i;
      trigger = photo;
      previous.hidden = next.hidden = photos.length < 2;
      show(0);
      dialog.showModal();
      close.focus();
    }));
  }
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
        output.textContent = 'Link kopiert.';
      }
    } catch (error) {
      if (error.name !== 'AbortError') output.textContent = 'Link zum Kopieren: ' + url;
    }
  });
}

const legacy = { '#satzungModal':'/satzung/', '#datenschutzModal':'/datenschutz/', '#impressumModal':'/impressum/' };
if (location.pathname === '/' && Object.hasOwn(legacy, location.hash)) location.replace(legacy[location.hash]);

for (const button of document.querySelectorAll('[data-print]')) {
  button.hidden = false;
  button.addEventListener('click', () => window.print());
}
