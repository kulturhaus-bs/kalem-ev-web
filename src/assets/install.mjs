const installBlock = document.querySelector('#app-install');
const button = installBlock.querySelector('[data-install-app]');
const standalone = matchMedia('(display-mode: standalone), (display-mode: fullscreen), (display-mode: minimal-ui)');
const inAndroidApp = document.referrer.startsWith('android-app://de.kalemev.meinkalem');
let promptEvent;
let installed = false;
let dialog;

const translations = {
  de:{
    close:'Schließen',
    ios:'Öffne diese Seite in Safari. Tippe auf „Teilen“ und dann auf „Zum Home-Bildschirm“. Falls „Als Web-App öffnen“ angeboten wird, aktiviere es. Tippe anschließend auf „Hinzufügen“.',
    other:'Öffne das Browsermenü. Wähle „App installieren“ oder „Zum Startbildschirm hinzufügen“. Die Bezeichnung hängt vom Browser ab.'
  },
  en:{
    close:'Close',
    ios:'Open this page in Safari. Tap Share, then Add to Home Screen. Turn on Open as Web App if offered, then tap Add.',
    other:'Open your browser menu and choose Install app or Add to Home screen. The label depends on your browser.'
  },
  tr:{
    close:'Kapat',
    ios:'Bu sayfayı Safari’de aç. Paylaş’a, ardından Ana Ekrana Ekle’ye dokun. Varsa Web Uygulaması Olarak Aç’ı etkinleştir ve Ekle’ye dokun.',
    other:'Tarayıcı menüsünü aç. Uygulamayı yükle veya Ana ekrana ekle seçeneğini seç. Seçeneğin adı tarayıcıya göre değişebilir.'
  }
};
const labels = translations[document.documentElement.lang] ?? translations.de;
const isAppleMobile = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

function isInstalled() {
  return installed || standalone.matches || navigator.standalone || inAndroidApp;
}

function update() {
  installBlock.hidden = Boolean(isInstalled());
  if (installBlock.hidden && dialog?.open) dialog.close();
}

function showInstructions() {
  if (!dialog) {
    dialog = document.createElement('dialog');
    dialog.className = 'install-dialog';
    dialog.setAttribute('aria-labelledby','install-title');
    const title = document.createElement('h2');
    title.id = 'install-title';
    title.textContent = button.textContent;
    const message = document.createElement('p');
    message.textContent = isAppleMobile ? labels.ios : labels.other;
    const form = document.createElement('form');
    form.method = 'dialog';
    const close = document.createElement('button');
    close.textContent = labels.close;
    close.autofocus = true;
    form.append(close);
    dialog.append(title,message,form);
    document.body.append(dialog);
  }
  if (!dialog.open) dialog.showModal();
}

window.addEventListener('beforeinstallprompt',event => {
  event.preventDefault();
  promptEvent = event;
});
window.addEventListener('appinstalled',() => {
  promptEvent = undefined;
  installed = true;
  update();
});
standalone.addEventListener('change',update);

button.addEventListener('click',async () => {
  if (isInstalled()) return;
  if (!promptEvent) {
    showInstructions();
    return;
  }
  const availablePrompt = promptEvent;
  promptEvent = undefined;
  button.disabled = true;
  try {
    const choice = await availablePrompt.prompt();
    if (choice?.outcome === 'accepted') installed = true;
  } catch {
    if (!isInstalled()) showInstructions();
  } finally {
    button.disabled = false;
    update();
  }
});
update();
if (!installBlock.hidden && location.hash === '#app-install') {
  installBlock.scrollIntoView({block:'nearest'});
}
