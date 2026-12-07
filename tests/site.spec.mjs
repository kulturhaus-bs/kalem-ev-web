import { test,expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('Sprachwechsel behält die Seite und die Veranstaltungsfilter funktionieren',async ({page})=>{
  await page.goto('/veranstaltungen/');
  for (const [lang,name,heading] of [['en','English','Events'],['tr','Türkçe','Etkinlikler'],['de','Deutsch','Veranstaltungen']]) {
    await page.locator('.language-picker').getByRole('link',{name}).click();
    await expect(page.locator('html')).toHaveAttribute('lang',lang);
    await expect(page.getByRole('heading',{level:1})).toHaveText(heading);
    const select=page.locator('select[name="category"]');
    await select.selectOption({index:1});
    expect(await page.locator('[data-item]:visible').count()).toBeGreaterThan(0);
    expect(await page.locator('[data-item][hidden]').count()).toBeGreaterThan(0);
  }
});

test('Navigation bei sieben Bildschirmbreiten und ohne horizontales Scrollen',async ({page})=>{
  const paths = ['/','/ueber-uns/','/aktivitaeten/','/veranstaltungen/','/veranstaltungen/archiv/','/iftar-anmeldung-2027/',
    '/blog-galerie/','/projekte/','/projekte/coding-kurse/','/partner/','/mitmachen/','/kontakt/','/satzung/','/impressum/','/datenschutz/','/404.html'];
  const errors = [];
  page.on('pageerror',error=>errors.push(error.message));
  for (const width of [320,375,390,768,1024,1440,1920]) {
    await page.setViewportSize({width,height:900});
    for (const path of paths) {
      await page.goto(path);
      expect(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth),width+' '+path).toBe(true);
    }
  }
  expect(errors).toEqual([]);
  await page.setViewportSize({width:320,height:780});
  await page.goto('/');
  const menu = page.getByRole('button',{name:'Menü'});
  await menu.focus();
  await page.keyboard.press('Enter');
  await expect(menu).toHaveAttribute('aria-expanded','true');
  await page.keyboard.press('Escape');
  await expect(menu).toBeFocused();
  await expect(menu).toHaveAttribute('aria-expanded','false');
  await menu.click();
  await page.locator('h1').click();
  await expect(menu).toHaveAttribute('aria-expanded','false');
});
test('Veranstaltungssuche, Jahresfilter, Kategorie und Zurücksetzen',async ({page})=>{
  await page.goto('/veranstaltungen/');
  await page.getByLabel('Suche').fill('Pädagogische');
  await expect(page.getByText('1 Ergebnis',{exact:true})).toBeVisible();
  await page.getByLabel('Kategorie').selectOption({label:'Kultur und Begegnung'});
  await expect(page.getByText('Zu diesen Filtern gibt es keine Ergebnisse.')).toBeVisible();
  await page.getByRole('button',{name:'Filter zurücksetzen'}).click();
  await page.getByLabel('Jahr').selectOption('2023');
  await expect(page.getByText('2 Ergebnisse',{exact:true})).toBeVisible();
  await page.goto('/veranstaltungen/archiv/');
  await expect(page.getByRole('link',{name:'Interkultureller Leseclub',exact:true})).toBeVisible();
});
test('Startseitenbuttons passen aufs Handy und öffnen Spendeninfos auf einer eigenen Seite',async ({page})=>{
  await page.setViewportSize({width:320,height:780});
  for (const prefix of ['', '/app']){
    for (const locale of ['', '/en', '/tr']){
      const base=prefix+locale;
      await page.goto(base+'/');
      const actions=page.locator('.hero-actions');
      await expect(actions.locator('.button:visible')).toHaveCount(4);
      expect(await actions.evaluate(el=>el.scrollWidth===el.clientWidth)).toBe(true);
      const [first,second,third,fourth]=await actions.locator('.button:visible').evaluateAll(buttons=>buttons.map(button=>button.offsetTop));
      expect(second).toBe(first);
      expect(fourth).toBe(third);
      expect(third).toBeGreaterThan(first);
      await expect(actions.locator('.app-install-button img')).toHaveAttribute('src','/android-chrome-192x192.png');
      const donate=actions.locator('.button-donate');
      await expect(donate).toHaveAttribute('href',base+'/spenden/');
      await expect(donate).not.toContainText('♡');
      await expect(page.locator('.header-inner a[href$="/spenden/"], main .paypal-link')).toHaveCount(0);
      await expect(page.getByText('IBAN',{exact:true})).toHaveCount(0);
      await donate.click();
      await expect(page.getByText('IBAN',{exact:true})).toBeVisible();
      await expect(page.locator('.header-inner a[href$="/spenden/"]')).toHaveCount(0);
    }
  }
  await page.goto('/app/');
  await expect(page.locator('#app-install')).toBeVisible();
  await page.evaluate(()=>window.dispatchEvent(new Event('appinstalled')));
  await expect(page.locator('#app-install')).toBeHidden();
  await expect(page.locator('.hero-actions .button-donate')).toBeVisible();
});
test('Fotoansicht per Tastatur, Escape und Fokuswiederherstellung',async ({page})=>{
  await page.goto('/projekte/coding-kurse/');
  const photo = page.locator('[data-photo]').first();
  await photo.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog',{name:'Fotoansicht'});
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('figcaption')).toContainText('1 von 7');
  await page.keyboard.press('ArrowRight');
  await expect(dialog.locator('figcaption')).toContainText('2 von 7');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(photo).toBeFocused();
});
test('Öffentliche Inhalte und Navigation funktionieren ohne JavaScript',async ({browser})=>{
  const context = await browser.newContext({javaScriptEnabled:false,viewport:{width:320,height:800}});
  const page = await context.newPage();
  await page.goto('http://127.0.0.1:8080/');
  await page.getByRole('navigation',{name:'Hauptnavigation'}).getByRole('link',{name:'Veranstaltungen'}).click();
  await page.getByRole('link',{name:'Interkultureller Leseclub',exact:true}).click();
  await expect(page.locator('h1')).toHaveText('Interkultureller Leseclub');
  await context.close();
});
for (const path of ['/','/ueber-uns/','/veranstaltungen/','/iftar-anmeldung-2027/','/projekte/coding-kurse/','/satzung/','/kontakt/']) {
  test('axe '+path,async ({page})=>{
    await page.goto(path);
    const result = await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']).analyze();
    expect(result.violations.map(({id,nodes})=>[id,nodes.map(node=>node.target)])).toEqual([]);
  });
}
