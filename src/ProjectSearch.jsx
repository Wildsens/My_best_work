import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Search, X } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { tools, directions } from './portfolio';

const destinations = [
  { name:'AI Upscaler', to:'/convertor/?mode=ai', description:'Enlarge images and video', terms:'neural anime4k 2x 3x 4x photos upscale' },
  ...tools.map(item => item.name === 'Convertor' ? {...item, name:'File Convertor', terms:'converter audio pdf mp4 webp jpg convert'} : item),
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
  const results=destinations.filter(({name,description,terms})=>
    query.trim().toLowerCase().split(/\s+/).every(term=>
      [name,description,terms].join(' ').toLowerCase().includes(term)));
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
    <button type="button" className="find-open" onClick={open} aria-label="Search projects" aria-keyshortcuts="/" aria-haspopup="dialog" title="Search projects (/)">
      <Search size={19}/><kbd>/</kbd>
    </button>
    <dialog ref={dialog} className="finder" aria-label="Search Wildsen" onClick={e=>{if(e.target===dialog.current) dialog.current.close();}}
      onClose={()=>{setQuery('');setActive(0);}}>
      <div>
        <div className="find-head"><Search size={21}/>
          <input ref={input} type="search" aria-label="Search projects and tools" placeholder="Find a project or tool" value={query}
            onChange={e=>{setQuery(e.target.value);setActive(0);}} onKeyDown={key} autoComplete="off"/>
          <button type="button" aria-label="Close search" onClick={()=>dialog.current.close()}><X size={21}/></button>
        </div>
        <div className="find-list">
          {results.map(({name,to,description},i)=><Link to={to} key={to} data-highlight={active===i?'':undefined}
            onClick={()=>dialog.current.close()}>
            <span>{name}<small>{description}</small></span><ArrowUpRight size={18}/>
          </Link>)}
          {!results.length && <p>No matches. Try “video”, “bot” or “design”.</p>}
        </div>
        <div className="find-help"><span role="status">{results.length ? results.length + (results.length===1?' result · ':' results · ') + results[active].name : 'No results'}</span><span>↑ ↓ Select · Enter Open</span></div>
      </div>
    </dialog>
  </>;
}
