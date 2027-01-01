import todayImg from './assets/today/today-share.webp';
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
  { name: 'WILDSEN Today', img: todayImg, to: '/wildsen-today/', label: 'View app and installation guide', terms: 'Android productivity app APK tasks focus Obsidian English streak companions Wisp Fox Phantom', description: 'Organize tasks in Obsidian, track focus and learn technical English with animated companions.' },
  { name: 'AI Upscaler', img: convertorImg, label: 'Upscale media', to: '/upscaler/',
    terms: 'neural anime4k 2x 3x 4x photos upscale',
    description: 'Enlarge images and videos up to 4× with AI on your device.' },
  { name: 'File Converter', label: 'Convert files', to: '/convertor/',
    terms: 'convertor pdf mp4 webp jpg convert zip spreadsheets',
    description: 'Convert video, audio, images, documents and tables in your browser.' },
  { name: 'Info Doter', img: infoImg, to: '/info', label: 'Updates and reports',
    description: 'Browse Dota 2 update history, open commit diffs, and search bug reports from Valve’s tracker.' },
  { name: 'Tail Bot', img: tailImg, to: '/tail-bot', label: 'Project details',
    description: 'A Telegram bot for group rules, reports and a tail-ranking game.' },
  { name: 'WILDSEN Ads', img: catalog, screens: adsScreens, to: '/wildsen-ads', label: 'View screenshots',
    description: 'Archived Telegram Mini App.' },
];

export const telegramUrl = 'https://t.me/fildsen';

export const directions = [
  { slug: 'programs', title: 'Programs & Scripts', legacyAnchor: 'tools',
    description: 'An Android app, an AI upscaler, a file converter, a Dota 2 tracker and two Telegram projects.' },
  { slug: 'designs', title: 'Designs', description: 'Logos, avatars and graphics for the communities I build tools for.' },
  { slug: 'dnd', title: 'D&D', description: 'I run Dungeons & Dragons sessions as a Dungeon Master. Try a roll below.' },
];
