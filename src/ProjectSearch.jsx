import { t, language } from './i18n';
import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Search, X } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { tools, directions } from './portfolio';

const aliases = {
  '/wildsen-today/setup/': 'wildsen setup guide instruction install obsidian plugin wallpaper engine daily hud pairing timer general english technical android apk інструкція налаштування підключення встановлення плагін шпалери таймер обліку синхронізація инструкция настройка подключение установка плагин обои анимация таймер синхронизация',
  '/wildsen-today/': 'андроид андроїд додаток застосунок приложение завдання задачи фокус таймер компанйон компаньйон компаньон лис лиса фантом вісп висп серія серии стрік стрик англійська английский обсидиан обсидіан',
  '/convertor/': 'конвертер конвертор файлов файлів конвертація конвертация перетворення преобразовать видео відео музыка музика аудио аудіо фото документы документи таблицы таблиці зображення изображения формат архів архив mp3 png',
  '/upscaler/': 'апскейлер апскейл увеличить збільшити збільшення увеличение покращити улучшить качество якість зображення изображения фото видео відео ші ии',
  '/work/dnd': 'днд д н д кубик кубики кости кості гральні бросок бросить кидок кинути преимущество перевага помеха перешкода advantage disadvantage d4 d6 d8 d10 d12 d100',
  '/work/designs': 'дизайн галерея логотипы логотипи аватары аватари графика графіка',
  '/work/programs': 'программы програми скрипты скрипти инструменты інструменти',
  '/info': 'дота дота2 оновлення обновления баги патчі патчи',
  '/tail-bot': 'бот телеграм телеграмм хвост хвіст модерація модерация',
  '/wildsen-ads': 'реклама архив архів скриншоты скриншоти телеграм',
  '/work/designs?preview=info-doter': 'логотип дота',
  '/work/designs?preview=henchman': 'аватар помічник помощник',
  '/work/designs?preview=wildsen-news': 'новости новини реклама',
  '/work/designs?preview=minecraft': 'майнкрафт шаблон сервер',
  '/#about': 'макар про мене обо мне контакты контакти',
};
const normalize = text => text.toLowerCase().replaceAll('ё','е').replace(/[^\p{L}\p{N}]+/gu,' ').trim();

const destinations = [
  ...tools,
  { name:'today guide link', description:'today guide route description', to:'/wildsen-today/setup/', terms:'WILDSEN Today guide Obsidian Activity Timer Wallpaper Sync Daily HUD pairing' },
  ...directions.map(d => ({name:d.title, description:d.description, to:'/work/'+d.slug, terms:d.slug==='dnd'?'dice roll d20 dnd':''})),
  ...[['Info Doter logo','info-doter'],['Henchman avatar','henchman'],['Wildsen News','wildsen-news'],['Minecraft server template','minecraft']].map(([name,slug]) =>
    ({name,to:'/work/designs?preview='+slug,description:'Design gallery'})),
  {name:'About Makar',description:'Wildsen · Developer and designer',to:'/#about'},
];

export default function ProjectSearch() {
  const dialog=useRef(null);
  const input=useRef(null);
  const [query,setQuery]=useState('');
  const [active,setActive]=useState(0);
  const location=useLocation();
  const navigate=useNavigate();
  const words=normalize(query).split(' ');
  const results=destinations.filter(({name,description,terms,to})=>{
    const searchable = normalize([name,description,t(name),t(description),terms,aliases[to]].join(' '));
    return words.every(word=>searchable.includes(word));
  });
  function open() {
    dialog.current.showModal();
    input.current.focus();
  }
  useEffect(()=>{
    function hotkey(e) {
      if (e.defaultPrevented || e.altKey || e.metaKey || e.ctrlKey || e.key!=='/' ||
        e.target.closest('input,textarea,select,[contenteditable]') || document.querySelector('dialog[open]')) return;
      e.preventDefault();
      open();
    }
    document.addEventListener('keydown',hotkey);
    return ()=>document.removeEventListener('keydown',hotkey);
  },[]);
  useEffect(()=>{ dialog.current.close(); },[location]);
  useEffect(()=>{
    if (dialog.current.open) dialog.current.querySelector('[data-highlight]')?.scrollIntoView({block:'nearest'});
  },[active,query]);
  function key(e) {
    if (!results.length || e.isComposing) return;
    if (e.key==='Enter') {
      e.preventDefault();
      dialog.current.close();
      navigate(results[active].to);
    } else if (['ArrowUp','ArrowDown'].includes(e.key)) {
      e.preventDefault();
      setActive((active+(e.key==='ArrowDown'?1:-1)+results.length)%results.length);
    }
  }
  return <>
    <button type="button" className="find-open" onClick={open} aria-label={t("Search projects")} aria-keyshortcuts="/" aria-haspopup="dialog" title={t("Search projects (/)")}>
      <Search size={19}/><kbd>/</kbd>
    </button>
    <dialog ref={dialog} className="finder" aria-label={t("Search Wildsen")} onClick={e=>{if(e.target===dialog.current) dialog.current.close();}}
      onClose={()=>{setQuery('');setActive(0);}}>
      <div>
        <div className="find-head"><Search size={21}/>
          <input ref={input} type="search" aria-label={t("Search projects and tools")} placeholder={t("Find a project or tool")} value={query}
            onChange={e=>{setQuery(e.target.value);setActive(0);}} onKeyDown={key} autoComplete="off"/>
          <button type="button" aria-label={t("Close search")} onClick={()=>dialog.current.close()}><X size={21}/></button>
        </div>
        <div className="find-list">
          {results.map(({name,to,description},i)=><Link to={to} key={to} data-highlight={active===i?'':undefined}
            onClick={()=>dialog.current.close()}>
            <span>{t(name)}<small>{t(description)}</small></span><ArrowUpRight size={18}/>
          </Link>)}
          {!results.length && <p>{t("No matches. Try “video”, “кубики” or “зображення”.")}</p>}
        </div>
        <div className="find-help"><span role="status">{results.length ? (language()==='en' ? results.length + (results.length===1?' result':' results') : t('Matches')+' '+results.length) + ' · ' + t(results[active].name) : t("No results")}</span><span>{t("↑ ↓ Select · Enter Open")}</span></div>
      </div>
    </dialog>
  </>;
}
