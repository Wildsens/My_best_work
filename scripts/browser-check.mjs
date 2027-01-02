import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const browser = await chromium.launch({ channel: 'chrome' });
try {
  for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
    for (const theme of ['dark', 'light']) {
      const page = await browser.newPage({ viewport, locale:'en-US', reducedMotion: 'reduce' });
      page.setDefaultTimeout(15000);
      const errors = [];
      const chooseLanguage = async code => {
        await page.locator('.language-picker select').selectOption(code);
        await page.locator('html[lang="'+code+'"]').waitFor({state:'attached'});
      };
      page.on('pageerror', error => errors.push(error.message));
      await page.addInitScript(value => localStorage.setItem('wildsen-theme', value), theme);
      for (const route of ['', 'work/programs/', 'work/designs/', 'convertor/', 'upscaler/', 'work/dnd/', 'wildsen-today/', 'wildsen-today/setup/']) {
        const response = await page.goto((process.env.WILDSEN_TEST_URL || 'http://127.0.0.1:4199/My_best_work/') + route, { waitUntil: 'domcontentloaded' });
        assert.equal(response.status(), 200, route);
        await page.locator('#main-content').waitFor();
        assert.equal(await page.evaluate(() => document.documentElement.dataset.theme || 'dark'), theme);
        if (!route) {
          const cover = page.locator('.features li a').first();
          await cover.hover({position:{x:20,y:20}});
          assert.equal(await cover.evaluate(element => element.style.getPropertyValue('--pitch')), '');
          await cover.focus();
          assert.equal(await cover.evaluate(element => [
            element.style.getPropertyValue('--pitch'),
            element.style.getPropertyValue('--yaw'),
            element.style.getPropertyValue('--shine'),
          ].join('|')), '||');
          await page.getByRole('button', {name:'Search projects'}).click();
          const finder = page.getByRole('dialog', {name:'Search Wildsen'});
          for (const [query, name] of [['кубики','D&D'],['збільшити фото','AI Upscaler'],['конвертер pdf','File Converter']]) {
            await finder.getByRole('searchbox').fill(query);
            await finder.getByRole('link', {name: new RegExp(name)}).waitFor();
          }
          await page.keyboard.press('Escape');
        }
        if (route === 'convertor/' || route === 'upscaler/') {
          await page.locator('input[type=file]').first().waitFor({state:'attached'});
        }
        if (route === 'convertor/') {
          await page.locator('input[type=file]').setInputFiles([
            {name:'sample.webp', mimeType:'image/webp', buffer:await readFile('src/IMAGES/Convertor.webp')},
            {name:'bad.png', mimeType:'image/png', buffer:Buffer.from('not a png')},
          ]);
          await page.getByRole('button', {name:'Convert files'}).click();
          const retry = page.getByRole('button', {name:'Retry failed (1)'});
          await retry.click();
          await page.getByRole('button', {name:'Download file',exact:true}).waitFor();
          await chooseLanguage('uk');
          await page.getByRole('button', {name:'Завантажити файл',exact:true}).waitFor();
          await chooseLanguage('ru');
          await page.getByRole('button', {name:'Повторить обработку (1)',exact:true}).waitFor();
          await chooseLanguage('en');
          await page.getByRole('navigation', {name:'File tools'}).getByText('AI Upscaler').click();
          await page.getByRole('link', {name:/File Converter.*1 ready.*1 failed/}).click();
          await retry.waitFor();
        }
        if (route === 'work/dnd/') {
          const button = name => page.getByRole('button', { name, exact: true });
          await button('Use 1d20 + 2d6 preset').click();
          await button('Full screen').click();
          const dialog = page.getByRole('dialog', { name: 'Roll the dice' });
          assert.equal(await dialog.getAttribute('aria-labelledby'), 'dice-title');
          await button('Roll 1d20 + 2d6').click();
          const total = Number(await page.getByRole('status').locator('strong').innerText());
          assert.ok(total >= 3 && total <= 32, 'Mixed dice total');
          await button('Exit full screen').click();
          await button('Full screen').waitFor();
          // Exercise a same-document Back navigation while the table is expanded.
          const tabs = page.getByRole('navigation', {name: 'Portfolio directions'});
          await tabs.getByRole('link', {name: 'Designs'}).click();
          await page.getByRole('heading', {name: 'Designs', exact: true}).waitFor();
          await tabs.getByRole('link', {name: 'D&D'}).click();
          await button('Full screen').click();
          await dialog.waitFor();
          await page.goBack();
          await page.getByRole('heading', {name: 'Designs', exact: true}).waitFor();
          await page.waitForFunction(() => !document.fullscreenElement && !document.querySelector('header[inert]'));
          await tabs.getByRole('link', {name: 'D&D'}).focus();
          await page.keyboard.press('Enter');
          await button('Full screen').waitFor();
          for (const mode of ['Advantage','Disadvantage']) {
            await button(mode).click();
            await button('Roll 2d20 · '+mode.toLowerCase()).click();
            const status = page.getByRole('status');
            const total = Number(await status.locator('strong').innerText());
            const [,a,b] = (await status.innerText()).match(/(\d+) \/ (\d+) → kept/);
            assert.equal(total, mode === 'Advantage' ? Math.max(a,b) : Math.min(a,b));
            await chooseLanguage('uk');
            assert.equal(Number(await status.locator('strong').innerText()),total);
            assert.ok((await status.innerText()).includes(mode==='Advantage' ? 'перевага' : 'перешкода'));
            await chooseLanguage('en');
          }
          await chooseLanguage('ru');
          await page.reload();
          await button('Преимущество').waitFor();
          await chooseLanguage('en');
        }
        if (route === 'wildsen-today/') {
          const download = page.locator('.wt-download');
          assert.equal(await download.getAttribute('href'), 'https://github.com/Wildsens/wildsen-today/releases/download/v1.45/Wildsen-Today-1.45.apk');
          await page.locator('#wt-install-toggle').click();
          await page.locator('#wt-install-guide ol').waitFor();
          assert.equal(await page.locator('#wt-install-guide li').count(), 5);
          await page.locator('#wt-install-guide summary').click();
          assert.equal(await page.locator('#wt-install-guide code').innerText(), 'adab0755a447c8c334d0106a41cb39d3c0b1753f5cd015f7485b8494a');
          for (const [code, text] of [['uk','Завантажити APK для Android'],['ru','Скачать APK для Android'],['en','Download Android APK']]) {
            await chooseLanguage(code);
            assert.equal((await download.innerText()).trim(), text);
            assert.equal(await page.locator('#wt-install-toggle').getAttribute('aria-expanded'), 'true');
            assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
          }
          assert.equal(await page.locator('video').getAttribute('preload'), 'none');
          assert.equal(await page.locator('video').getAttribute('autoplay'), null);
        }
        if (route === 'wildsen-today/setup/') {
          assert.equal(await page.locator('#setup-choices .ws-choice').count(),3);
          assert.equal(await page.locator('#setup-timer .ws-file-list a').count(),3);
          assert.equal(await page.locator('#setup-wallpaper .ws-file-list a').count(),2);
          assert.equal(await page.locator('#setup-android .wt-download').getAttribute('href'),'https://github.com/Wildsens/wildsen-today/releases/download/v1.45/Wildsen-Today-1.45.apk');
          assert.equal(await page.locator('#setup-wallpaper .ws-step-content a[href="https://steamcommunity.com/sharedfiles/filedetails/?id=3861554113"]').count(),1);
          assert.ok((await page.locator('#setup-wallpaper').innerText()).includes('Send to Obsidian'));
          await page.locator('#setup-android .ws-verify summary').click();
          assert.equal(await page.locator('#setup-android .ws-verify code').innerText(),'adab0755a447c8c334d0106a41cb39d3c0b1753f5cd015f7485b8494a');
          for(const code of ['uk','ru','en']){
            await chooseLanguage(code);
            assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
            assert.equal(await page.locator('#setup-timer .ws-file-list a').count(),3);
            assert.equal(await page.locator('#setup-wallpaper .ws-file-list a').count(),2);
          }
        }
        assert.deepEqual(errors, [], route);
        console.log(viewport.width, theme, route || '/', 'OK');
      }
      await page.close();
    }
  }
} finally {
  await browser.close();
}
