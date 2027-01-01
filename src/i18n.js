import { messages } from './translations.js';

export const languages = { en: 'EN', uk: 'UA', ru: 'RU' };
const key = 'wildsen-language';

export function detectLanguage(saved, preferences = []) {
  if (Object.hasOwn(languages, saved)) return saved;
  for (const locale of preferences) {
    const code = locale.toLowerCase().split(/[-_]/)[0];
    if (Object.hasOwn(languages, code)) return code;
  }
  return 'en';
}

function readLanguage() {
  let saved;
  try { saved = localStorage.getItem(key); } catch { /* Storage can be blocked. */ }
  return detectLanguage(saved, globalThis.navigator?.languages);
}

let current = readLanguage();
export const language = () => current;
const listeners = new Set();
export function subscribeLanguage(notify) {
  listeners.add(notify);
  return () => listeners.delete(notify);
}

export function selectLanguage(code) {
  if (!Object.hasOwn(languages, code)) return;
  current = code;
  try { localStorage.setItem(key, code); } catch { /* Retain this session's choice. */ }
  for (const notify of listeners) notify();
}

export function t(text, code = current) {
  if (code === 'en') return Object.hasOwn(englishLabels, text) ? englishLabels[text] : text;
  if (!Object.hasOwn(messages, text)) return text;
  return messages[text][code === 'uk' ? 0 : 1];
}

// File workers send English progress and errors. Keep their wire format independent
// of the current language, even for jobs started before a language switch.
const englishLabels = { 'About prefix':'About', 'video label':'video', 'dice count':'dice', 'About time':'About' };
const fragments = [
  'This browser cannot export', 'Try PNG or JPG.', 'Could not join AI video and audio. Try another format than',
  'Skipped files over', 'Skipped extra files. Choose up to', 'at a time.',
  'Skipped files that would exceed the', 'GB batch limit.', 'Choose a document or table up to',
  'left for this clip', 'Packing ZIP', 'Upscaling', 'ready', 'failed', 'AI', 'GB', 'MB', 'KB', 'B', 'min', 'sec'
];
const tokens = new RegExp('\\b(?:' + fragments.map(s=>s.replaceAll('.', '\\.')).join('|') + ')(?=\\s|[.…]|$)', 'g');
export function statusText(text) {
  if (!text || current === 'en') return text;
  if (Object.hasOwn(messages, text)) return t(text);
  return text.split(/( · |\n)/).map(part => {
    if (Object.hasOwn(messages, part)) return t(part);
    const failure = part.match(/^(\d+) failed(?:\. (.+))?$/);
    if (failure) return t('Failed files')+' '+failure[1]+(failure[2] ? '. '+statusText(failure[2]) : '');
    return part.replace(/^About /, t('About time')+' ').replace(tokens, word => t(word));
  }).join('');
}
