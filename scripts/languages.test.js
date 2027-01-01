import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectLanguage, selectLanguage, statusText, t, formatText, languageNames } from '../src/i18n.js';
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
  assert.equal(statusText('1 ready · 2 failed'),'Готово: 1 · Ошибки: 2');
  assert.equal(statusText(failure),'Ошибки: 1. Данные не найдены.');
  selectLanguage('uk');
  assert.equal(statusText('AI · 5/8 · 62%'),'ШІ · 5/8 · 62%');
  assert.equal(statusText('About 3 min left for this clip'),'До завершення: приблизно 3 хв');
  selectLanguage('en');
  assert.equal(statusText(failure),failure);
});

test('locale-specific sentences preserve word order and substitution without changing data',()=>{
  assert.deepEqual(languageNames,{en:'English',uk:'Українська',ru:'Русский'});
  for(const locale of ['en','uk','ru']) {
    const sent=formatText('Up to file limits',{files:100,each:1,total:2},locale);
    assert.match(sent,/100/); assert.match(sent,/1/); assert.match(sent,/2/);
    assert.ok(!sent.includes('{'));
  }
  assert.equal(t('Upscaler heading start','ru')+' '+t('Upscaler heading end','ru'),'Увеличение с помощью ИИ');
  assert.equal(t('Report heading first','uk')+' '+t('Report heading accent','uk')+' '+t('Report heading last','uk'),'Оновлення Dota 2 та звіти про помилки');
  assert.equal(t('Android productivity app','en'),'Daily planner for Android');
});

test('reviewed product version and scaling actions use complete localized phrases',()=>{
  assert.equal(formatText('today current version',{version:'1.45'},'en'),'ANDROID / VERSION 1.45');
  assert.equal(t('Version label','ru')+' 1.45 · '+t('Signed APK','ru'),'Версия 1.45 · Подписанный APK');
  assert.equal(t('Version label','uk')+' 1.45 · '+t('Signed APK','uk'),'Версія 1.45 · Підписаний APK');
  assert.equal(formatText('Upscale with AI factor',{factor:3},'en'),'Upscale 3× with AI');
  assert.equal(formatText('Upscale with AI factor',{factor:3},'uk'),'Збільшити 3× із ШІ');
  assert.equal(formatText('Upscale with AI factor',{factor:3},'ru'),'Увеличить в 3 раза с ИИ');
});