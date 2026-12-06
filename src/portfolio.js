import convertorImg from './IMAGES/Convertor.webp';
import tailImg from './IMAGES/tail-avatar.jpg';
import infoImg from './IMAGES/info-doter-logo.jpg';
import wildsenImg from './IMAGES/wildsen_channel_image.jpg';
import djabImg from './IMAGES/DJAB_channel_image.jpg';
import fixImg from './IMAGES/FID3_channel_image.jpg';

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

export const channels = [
  { name: 'Wildsen News', img: wildsenImg, url: 'https://t.me/WildsenNews', label: 'Open in Telegram' },
  { name: 'Djab', img: djabImg, url: 'https://t.me/djab_memes', label: 'Open in Telegram' },
  { name: 'Fix in Dota 3?', img: fixImg, url: 'https://t.me/F_I_D3', label: 'Open in Telegram' },
];

export const directions = [
  { slug: 'programs', title: 'Programs & Scripts', legacyAnchor: 'tools',
    description: 'Dota 2 bug reports, Telegram tools and software projects.' },
  { slug: 'designs', title: 'Designs', description: 'Selected promotional graphics and templates.' },
  { slug: 'posts', title: 'Posts', legacyAnchor: 'channels',
    description: 'Updates, memes and Dota 2 discussions across my Telegram channels.' },
  { slug: 'dnd', title: 'D&D', description: 'I run Dungeons & Dragons sessions as a Dungeon Master.' },
  { slug: 'emoji', title: 'Emoji', description: 'There are no emoji projects in this portfolio yet.' },
];
