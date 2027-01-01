import { useEffect, useLayoutEffect, useRef, useState } from 'react';

export function useTableScreen() {
  const table = useRef(null);
  const [expanded,setExpanded] = useState(false);
  const [editing,setEditing] = useState(false);

  function toggle() {
    const el = table.current;
    setEditing(false);
    if (expanded) {
      if (document.fullscreenElement===el) document.exitFullscreen().catch(()=>setExpanded(false));
      else setExpanded(false);
    } else {
      // The fixed layout also works in embedded browsers without element fullscreen.
      setExpanded(true);
      if (document.fullscreenEnabled && el.requestFullscreen) {
        el.requestFullscreen().catch(()=>{ /* keep the viewport layout */ });
      }
    }
  }

  useEffect(()=>{
    function sync() {
      setExpanded(document.fullscreenElement===table.current);
      setEditing(false);
    }
    document.addEventListener('fullscreenchange',sync);
    return ()=>document.removeEventListener('fullscreenchange',sync);
  },[]);

  useLayoutEffect(()=>{
    if (!expanded) return;
    const el = table.current;
    const previous = document.activeElement;
    const scroll = window.scrollY;
    const hidden = [];
    for (let node=el;node && node!==document.body;node=node.parentElement) {
      for (const sibling of node.parentElement.children) {
        if (sibling!==node && !sibling.inert) {
          sibling.inert=true;
          hidden.push(sibling);
        }
      }
    }
    el.querySelector('.screen-toggle')?.focus({preventScroll:true});
    function key(event) {
      if (event.key==='/') event.stopPropagation();
      if (event.key!=='Escape' || el.dataset.aiming==='true') return;
      if (el.querySelector('.pool-panel.is-open')) setEditing(false);
      else if (!document.fullscreenElement) setExpanded(false);
    }
    document.addEventListener('keydown',key,true);
    return ()=>{
      document.removeEventListener('keydown',key,true);
      hidden.forEach(s=>{s.inert=false;});
      previous?.focus({preventScroll:true});
      window.scrollTo({top:scroll,behavior:'instant'});
    };
  },[expanded]);

  useLayoutEffect(()=>{
    // A passive cleanup runs after React has cleared the ref. Only exit our own table.
    const el = table.current;
    return ()=>{
      if (el && document.fullscreenElement===el) document.exitFullscreen?.().catch(()=>{});
    };
  },[]);

  return {table,expanded,toggle,editing,setEditing};
}
