import convertorImg from './IMAGES/Convertor.webp';
import tailImg from './assets/tail-avatar-medium.webp';
import infoImg from './assets/info-doter-logo-medium.webp';

import catalog from './assets/ads/catalog.webp';
import channel from './assets/ads/channel.webp';
import editor from './assets/ads/editor.webp';

export const adsScreens = [
  { slug: 'directory', title: 'Seller directory', image: catalog, alt: 'WILDSEN Ads directory of sellers and Telegram channels.' },
  { slug: 'channel', title: 'Channel details', image: channel, alt: 'Channel selection and placement options for Wildsen News.' },
  { slug: 'editor', title: 'Post editor', image: editor, alt: 'Post editor with space for an image, text and a publishing date.' },
];

export const tools = [
  { name: 'Info Doter', img: infoImg, to: '/info', label: 'Updates and reports',
    description: 'Browse Dota 2 update history, open commit diffs, and search bug reports from Valve’s tracker.' },
  { name: 'Tail Bot', img: tailImg, to: '/tail-bot', label: 'Project details',
    description: 'A Telegram bot for group rules, reports and a tail-ranking game.' },
  { name: 'WILDSEN Ads', img: catalog, screens: adsScreens, to: '/wildsen-ads', label: 'View screenshots',
    description: 'Archived Telegram Mini App.' },
  { name: 'Convertor', img: convertorImg, label: 'Open Convertor', to: '/convertor/',
    description: 'Upscale images and video with AI. Convert media, documents and spreadsheets in your browser.' },
];

export const telegramUrl = 'https://t.me/WildsenNews';

export const directions = [
  { slug: 'programs', title: 'Programs & Scripts', legacyAnchor: 'tools',
    description: 'A local file converter, a Dota 2 tracker and two Telegram projects.' },
  { slug: 'designs', title: 'Designs', description: 'Logos, avatars and graphics for the communities I build tools for.' },
  { slug: 'dnd', title: 'D&D', description: 'I run Dungeons & Dragons sessions as a Dungeon Master. Try a roll below.' },
];
