export const pageMetadata = {
  '/': {
    title: 'WILDSEN — Portfolio',
    description: 'Wildsen’s portfolio of programs, designs and digital work, including Info Doter and Telegram projects.',
  },
  '/work/programs': {
    title: 'Programs & Scripts | WILDSEN',
    description: 'Explore Wildsen’s software projects, including Info Doter, Tail Bot, and WILDSEN Ads.',
  },
  '/work/designs': {
    title: 'Designs | WILDSEN',
    description: 'Visual identity and artwork from Wildsen’s projects.',
  },
  '/work/posts': {
    title: 'Posts | WILDSEN',
    description: 'Discover Wildsen’s Telegram channels for Dota 2 news, discussions, and memes.',
  },
  '/work/dnd': {
    title: 'D&D | WILDSEN',
    description: 'Dungeons & Dragons sessions run by Wildsen as Dungeon Master.',
  },
  '/work/emoji': {
    title: 'Emoji | WILDSEN',
    description: 'The emoji section of Wildsen’s portfolio.',
  },
  '/info': {
    title: 'Info Doter — Dota 2 Updates and Bug Reports | WILDSEN',
    description: 'Browse Dota 2 update history and commit diffs, and search Valve’s public bug tracker.',
  },
  '/tail-bot': {
    title: 'Tail Bot — Telegram Bot | WILDSEN',
    description: 'A Telegram bot for group rules, moderation reports, and a tail-ranking game.',
  },
  '/wildsen-ads': {
    language: 'ru',
    title: 'WILDSEN Ads — реклама в Telegram',
    description: 'Закажите рекламу в Telegram-каналах с оплатой в USDT через CryptoBot или подайте заявку на участие в закрытом тестировании для продавцов.',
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
