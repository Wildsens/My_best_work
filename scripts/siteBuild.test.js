import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import { getCanonicalUrl, pageMetadata } from '../src/pageMetadata.js';
import { t } from '../src/i18n.js';

const dist = new URL('../dist/',import.meta.url);
test('every published portfolio route has metadata and a working preview and entry point', async () => {
  const sitemap = await readFile(new URL('sitemap.xml',dist),'utf8');
  for (const [path, meta] of Object.entries(pageMetadata)) {
    const canonical = getCanonicalUrl(path);
    const html = await readFile(new URL('.'+path+(path==='/'?'':'/')+'index.html',dist),'utf8');
    assert.ok(sitemap.includes('<loc>'+canonical+'</loc>'));
    assert.ok(html.includes('rel="canonical" href="'+canonical+'"'));
    assert.ok(html.includes('property="og:url" content="'+canonical+'"'));
    assert.ok(html.includes('<title>'+t(meta.title,'en').replaceAll('&','&amp;')+'</title>'));
    const image=html.match(/property="og:image" content="([^"]+)"/)[1];
    assert.ok(image.startsWith(getCanonicalUrl('/')+'assets/'));
    await access(new URL(image.slice(getCanonicalUrl('/').length),dist));
    if(path!=='/') assert.ok(html.includes('rel="modulepreload"'),path);
    for (const [, asset] of html.matchAll(/(?:href|src)="\/My_best_work\/(assets\/[^"]+)"/g)) {
      await access(new URL(asset,dist));
    }
  }
});
