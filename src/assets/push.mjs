import {pushApiBase} from './push-config.mjs';

const lang = document.documentElement.lang;
const api = path => new URL(path, pushApiBase);
const phrase = (de, en, tr) => ({de, en, tr})[lang] || de;
const label = phrase('Benachrichtigungen', 'Notifications', 'Bildirimler');
const button = document.createElement('button');
button.type = 'button';
button.className = 'push-toggle';
button.textContent = '🔔';
button.setAttribute('aria-label', label);
button.title = label;
document.querySelector('#push-control').append(button);

const dialog = document.createElement('dialog');
dialog.className = 'push-dialog';
dialog.setAttribute('aria-label', label);
dialog.innerHTML = '<h2></h2><p></p><p role="status"></p><form method="dialog" class="actions"><button type="button" disabled></button><button></button></form>';
const [description, status] = dialog.querySelectorAll('p');
const [toggle, close] = dialog.querySelectorAll('button');
dialog.querySelector('h2').textContent = label;
description.textContent = phrase(
  'Neue Veranstaltungen und Erinnerungen 7, 3 und 1 Tag vorher.',
  'New events and reminders 7, 3 and 1 day before.',
  'Yeni etkinlikler ve 7, 3 ve 1 gün önce hatırlatmalar.');
close.textContent = phrase('Schließen', 'Close', 'Kapat');
document.body.append(dialog);

let registration, key, subscription;
const enable = phrase('Aktivieren', 'Enable', 'Etkinleştir');
const disable = phrase('Deaktivieren', 'Disable', 'Devre dışı bırak');
const failed = phrase('Das hat nicht geklappt. Bitte versuche es erneut.', 'Please try again.', 'Lütfen tekrar deneyin.');
function update() {
  toggle.textContent = subscription ? disable : enable;
  button.setAttribute('aria-pressed', String(Boolean(subscription)));
}
update();

button.addEventListener('click', async () => {
  dialog.showModal();
  toggle.disabled = true;
  status.textContent = '';
  if (!('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window)) {
    status.textContent = phrase(
      'Auf dem iPhone öffne „mein Kalem“ über den Home-Bildschirm. Verwende sonst einen Browser mit Web Push.',
      'On iPhone, open mein Kalem from the Home Screen. Otherwise, use a browser with Web Push.',
      'iPhone’da mein Kalem’i ana ekrandan açın. Diğer cihazlarda Web Push destekli tarayıcı kullanın.');
    return;
  }
  try {
    const response = await fetch(api('config'), {cache:'no-store'});
    if (!response.ok) throw Error();
    const config = await response.json();
    const raw = config.publicKey.replace(/-/g, '+').replace(/_/g, '/');
    key = Uint8Array.from(atob(raw.padEnd(Math.ceil(raw.length / 4) * 4, '=')), char => char.charCodeAt(0));
    await navigator.serviceWorker.register('/sw.js');
    registration = await navigator.serviceWorker.ready;
    subscription = await registration.pushManager.getSubscription();
    update();
    toggle.disabled = false;
  } catch {
    status.textContent = phrase(
      'Der Benachrichtigungsdienst ist noch nicht verfügbar.',
      'The notification service is not available yet.',
      'Bildirim hizmeti henüz kullanılamıyor.');
  }
});

toggle.addEventListener('click', async () => {
  toggle.disabled = true;
  status.textContent = '';
  try {
    if (subscription) {
      const response = await fetch(api('subscription'), {
        method:'DELETE', headers:{'Content-Type':'application/json'}, body:JSON.stringify(subscription)
      });
      if (!response.ok) throw Error();
      await subscription.unsubscribe();
      subscription = null;
      status.textContent = phrase('Benachrichtigungen aus.', 'Notifications off.', 'Bildirimler kapalı.');
    } else {
      const next = await registration.pushManager.subscribe({userVisibleOnly:true, applicationServerKey:key});
      try {
        const response = await fetch(api('subscription'), {
          method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({subscription:next, lang})
        });
        if (!response.ok) throw Error();
      } catch (error) {
        await next.unsubscribe();
        throw error;
      }
      subscription = next;
      status.textContent = phrase('Benachrichtigungen aktiv.', 'Notifications on.', 'Bildirimler açık.');
    }
  } catch {
    status.textContent = Notification.permission === 'denied'
      ? phrase('Erlaube Benachrichtigungen in den Geräteeinstellungen.', 'Allow notifications in your device settings.', 'Cihaz ayarlarından bildirimlere izin verin.')
      : failed;
  } finally {
    update();
    toggle.disabled = false;
  }
});
