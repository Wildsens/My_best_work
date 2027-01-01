import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const browser = await chromium.launch({ channel: 'chrome' });
try {
  for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
    for (const theme of ['dark', 'light']) {
      const page = await browser.newPage({ viewport, reducedMotion: 'reduce' });
      page.setDefaultTimeout(15000);
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.addInitScript(value => localStorage.setItem('wildsen-theme', value), theme);
      for (const route of ['', 'work/programs/', 'work/designs/', 'convertor/', 'upscaler/', 'work/dnd/']) {
        const response = await page.goto('http://127.0.0.1:4199/My_best_work/' + route, { waitUntil: 'domcontentloaded' });
        assert.equal(response.status(), 200, route);
        await page.locator('#main-content').waitFor();
        assert.equal(await page.evaluate(() => document.documentElement.dataset.theme || 'dark'), theme);
        if (route === 'convertor/' || route === 'upscaler/') {
          await page.locator('input[type=file]').first().waitFor({state:'attached'});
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
