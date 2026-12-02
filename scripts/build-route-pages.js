import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { getCanonicalUrl, pageMetadata } from '../src/pageMetadata.js';

const dist = new URL('../dist/', import.meta.url);
const template = await readFile(new URL('index.html', dist), 'utf8');
const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const escapeHtml = (value) => value.replace(/[&<>"]/g, (character) => entities[character]);

function render(path, { title, description, language = 'en' }) {
  return template
    .replace(/(<html lang=")[^"]*/, (_, tag) => tag + language)
    .replace(/<title>[^<]*<\/title>/, () => `<title>${escapeHtml(title)}</title>`)
    .replace(/(name="description" content=")[^"]*/, (_, tag) => tag + escapeHtml(description))
    .replace(/(rel="canonical" href=")[^"]*/, (_, tag) => tag + escapeHtml(getCanonicalUrl(path)))
    .replace(/(property="og:title" content=")[^"]*/, (_, tag) => tag + escapeHtml(title))
    .replace(/(property="og:description" content=")[^"]*/, (_, tag) => tag + escapeHtml(description));
}

for (const [path, metadata] of Object.entries(pageMetadata)) {
  const directory = new URL(path === '/' ? './' : `./${path.slice(1)}/`, dist);
  await mkdir(directory, { recursive: true });
  const html = render(path, metadata);
  await writeFile(new URL('index.html', directory), html);
  if (path !== '/') {
    await writeFile(new URL(`./${path.slice(1)}.html`, dist), html);
  }
}

const fallback = render('/', pageMetadata['/'])
  .replace(/    <link rel="canonical"[^\n]*\n/, '')
  .replace('</head>', '  <meta name="robots" content="noindex" />\n  </head>');
await writeFile(new URL('404.html', dist), fallback);
