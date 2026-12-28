import convertorImg from './IMAGES/Convertor.webp';
import tailImg from './assets/tail-avatar-medium.webp';
import infoImg from './assets/info-doter-logo-medium.webp';

export const tools = [
  { name: 'Info Doter', img: infoImg, to: '/info', label: 'Updates and reports',
    description: 'Browse Dota 2 update history, open commit diffs, and search bug reports from Valve’s tracker.' },
  { name: 'Tail Bot', img: tailImg, to: '/tail-bot', label: 'Project details',
    description: 'A Telegram bot for group rules, reports and a tail-ranking game.' },
  { name: 'WILDSEN Ads', wordmark: 'W', to: '/wildsen-ads', label: 'Project details',
    description: 'A Telegram Mini App for booking channel ads and preparing posts for placement.' },
  { name: 'Convertor', img: convertorImg, label: 'Inactive', disabled: true,
    description: 'A visual prototype built around a dithering shader.' },
];

export const telegramUrl = 'https://t.me/WildsenNews';

export const directions = [
  { slug: 'programs', title: 'Programs & Scripts', legacyAnchor: 'tools',
    description: 'Dota 2 bug reports, Telegram tools and software projects.' },
  { slug: 'designs', title: 'Designs', description: 'Selected promotional graphics and templates.' },
  { slug: 'dnd', title: 'D&D', description: 'I run Dungeons & Dragons sessions as a Dungeon Master.' },
  { slug: 'emoji', title: 'Emoji', description: 'There are no emoji projects in this portfolio yet.' },
];
