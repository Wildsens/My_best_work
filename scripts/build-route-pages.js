import { mkdir, readFile, writeFile, readdir } from 'node:fs/promises';
import { getCanonicalUrl, pageMetadata } from '../src/pageMetadata.js';
import { t } from '../src/i18n.js';

const dist = new URL('../dist/', import.meta.url);
const template = await readFile(new URL('index.html', dist), 'utf8');
const assets = await readdir(new URL('assets/',dist));
const previews = {
  '/':'ribbon', '/work/programs':'Convertor', '/work/designs':'wildsen-ad-creative-medium',
  '/work/dnd':'valley', '/tail-bot':'tail-avatar-medium', '/convertor':'Convertor',
  '/wildsen-today':'today-share', '/wildsen-today/setup':'today-share', '/info':'info-doter-logo-medium', '/wildsen-ads':'catalog', '/upscaler':'Convertor',
};
const modules = { '/wildsen-today':'WildsenToday', '/wildsen-today/setup':'TodaySetup', '/info':'Info_git_Dota', '/convertor':'Convertor', '/upscaler':'Convertor', '/tail-bot':'TailBot', '/wildsen-ads':'WildsenAds' };
function shareTags(path) {
  const image = assets.find(name=>name.startsWith(previews[path]+'-') && name.endsWith('.webp'));
  if (!image) throw new Error('Missing preview for '+path);
  const prefix = modules[path] || (path.startsWith('/work/') && 'Work');
  const route = prefix && assets.find(name=>name.startsWith(prefix+'-') && name.endsWith('.js'));
  const tags = [
    '<meta property="og:url" content="'+getCanonicalUrl(path)+'" />',
    '<meta property="og:image" content="'+new URL('assets/'+image,getCanonicalUrl('/')).href+'" />',
    '<meta name="twitter:card" content="summary_large_image" />',
  ];
  if (route) tags.push('<link rel="modulepreload" href="/My_best_work/assets/'+route+'" />');
  if (path==='/work/dnd') {
    const dice = assets.find(name=>name.startsWith('Dice-') && name.endsWith('.js'));
    if (!dice) throw new Error('Missing tabletop physics bundle');
    tags.push('<link rel="modulepreload" href="/My_best_work/assets/'+dice+'" />');
  }
  if (path==='/') {
    for (const font of assets.filter(name=>name.startsWith('instrument-serif-latin-400-') && name.endsWith('.woff2'))) {
      tags.push('<link rel="preload" as="font" type="font/woff2" crossorigin href="/My_best_work/assets/'+font+'" />');
    }
  }
  return tags.join('\n    ');
}
const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const escapeHtml = (value) => value.replace(/[&<>"]/g, (character) => entities[character]);

function render(path, { title, description, language = 'en' }) {
  title=t(title,'en'); description=t(description,'en');
  return template
    .replace('</head>', shareTags(path)+'\n  </head>')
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
const urls = Object.keys(pageMetadata).map(path=>'<url><loc>'+getCanonicalUrl(path)+'</loc></url>');
await writeFile(new URL('sitemap.xml',dist),'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+urls.join('\n')+'\n</urlset>\n');
