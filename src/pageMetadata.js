export const pageMetadata = {
  '/': {
    title: 'Wildsen — Developer & Designer',
    description: 'Explore Makar’s browser tools, visual identities, Telegram projects and Dungeons & Dragons tabletop tools.',
  },
  '/work/programs': {
    title: 'Programs & Scripts | WILDSEN',
    description: 'Explore WILDSEN Today, AI Upscaler, File Converter, Info Doter, Tail Bot and WILDSEN Ads.',
  },
  '/convertor': {
    title: 'File Converter | WILDSEN',
    description: 'Convert video, audio, images, documents and spreadsheets in your browser.',
  },
  '/upscaler': {
    title: 'AI Upscaler | WILDSEN',
    description: 'Upscale images and videos up to 4× with AI on your device. Compare the original with the result before downloading.',
  },
  '/work/designs': {
    title: 'Designs | WILDSEN',
    description: 'Visual identity and artwork from Wildsen’s projects.',
  },
  '/work/dnd': {
    title: 'D&D | WILDSEN',
    description: 'Roll tabletop dice with modifiers and recent roll history on Wildsen’s Dungeons & Dragons page.',
  },
  '/info': {
    title: 'Info Doter — Dota 2 Updates and Bug Reports | WILDSEN',
    description: 'Browse Dota 2 update history and commit diffs, and search Valve’s public bug tracker.',
  },
  '/tail-bot': {
    title: 'Tail Bot — Telegram Bot | WILDSEN',
    description: 'A Telegram bot for group rules, moderation reports, and a tail-ranking game.',
  },
  '/wildsen-today': {
    title: 'WILDSEN Today | Android app',
    description: 'WILDSEN Today: a local-first Android companion for tasks, Obsidian notes, focus, technical English and streaks.',
  },
  '/wildsen-today/setup': {
    title: 'today guide route title',
    description: 'today guide route description',
  },
  '/wildsen-ads': {
    title: 'WILDSEN Ads — Screenshot archive',
    description: 'Screenshots of the retired WILDSEN Ads Telegram Mini App.',
  },
};

export function findPagePath(pathname) {
  const path = pathname.replace(/\/+$/, '').replace(/(?:\/index)?\.html$/, '') || '/';
  return Object.hasOwn(pageMetadata, path) ? path : null;
}

export function getPageMetadata(pathname) {
  return pageMetadata[findPagePath(pathname) ?? '/'];
}

export function getCanonicalUrl(pathname) {
  const path = findPagePath(pathname);
  return new URL(path && path !== '/' ? `${path.slice(1)}/` : './', 'https://wildsens.github.io/My_best_work/').href;
}
