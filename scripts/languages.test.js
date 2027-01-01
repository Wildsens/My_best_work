import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectLanguage, selectLanguage, statusText, t } from '../src/i18n.js';
import { messages } from '../src/translations.js';
import { pageMetadata } from '../src/pageMetadata.js';

test('saved language wins over region and browser fallback languages', ()=>{
  assert.equal(detectLanguage('en',['ru-RU']),'en');
  assert.equal(detectLanguage(null,['it','uk-UA','ru-RU']),'uk');
  assert.equal(detectLanguage('bad',['ru-UA','en']),'ru');
  assert.equal(detectLanguage(null,['fr-FR']),'en');
  assert.equal(detectLanguage(null,[]),'en');
});
test('all localized entries and route descriptions have Ukrainian and Russian versions', ()=>{
  for (const [key,pair] of Object.entries(messages)) {
    assert.equal(pair.length,2,key);
    assert.ok(pair.every(text=>text.trim().length>0),key);
    assert.equal(t(key,'uk'),pair[0]);
    assert.equal(t(key,'ru'),pair[1]);
  }
  for (const meta of Object.values(pageMetadata)) {
    for (const lang of ['uk','ru']) assert.notEqual(t(meta.description,lang),meta.description);
  }
});
test('worker messages can be translated after processing without changing file data', ()=>{
  const failure='1 failed. No data found.';
  selectLanguage('ru');
  assert.equal(statusText('1/2 · Preparing download…'),'1/2 · Готовим к скачиванию…');
  assert.equal(statusText('1 ready · 2 failed'),'1 готово · Ошибок 2');
  assert.equal(statusText(failure),'Ошибок 1. Данные не найдены.');
  selectLanguage('uk');
  assert.equal(statusText('AI · 5/8 · 62%'),'ШІ · 5/8 · 62%');
  assert.equal(statusText('About 3 min left for this clip'),'Приблизно 3 хв до кінця обробки');
  selectLanguage('en');
  assert.equal(statusText(failure),failure);
});
