import { t } from './i18n';
import { useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Expand, Link2, X } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';

export default function ImageGallery({ items, label, className = "" }) {
  const dialog = useRef(null);
  const pointer = useRef(null);
  const [copy, setCopy] = useState('');
  const [params, setParams] = useSearchParams();
  const index = items.findIndex(item => item.slug === params.get('preview'));
  const current = items[index];
  function setIndex(nextIndex) {
    setCopy('');
    const updated = new URLSearchParams(params);
    if (nextIndex === null) updated.delete('preview');
    else updated.set('preview', items[nextIndex].slug);
    setParams(updated, { replace: true });
  }
  useLayoutEffect(() => {
    if (current && !dialog.current.open) dialog.current.showModal?.();
    if (!current && dialog.current.open) dialog.current.close();
  }, [current]);
  function step(by) {
    setIndex((index + by + items.length) % items.length);
  }
  async function share() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopy('Copied');
    } catch { setCopy('Copy the page URL'); }
  }
  function preview(event, i) {
    if (event.ctrlKey || event.shiftKey || event.metaKey || event.altKey || !dialog.current?.showModal) return;
    event.preventDefault();
    setIndex(i);
  }
  return (
    <section className={'design-gallery ' + className} aria-label={label}>
      {items.map(({ title, image, thumb, alt, description }, i) => (
        <figure key={t(title)}>
          <a href={image} onClick={event => preview(event, i)} target="_blank" rel="noreferrer"
            aria-haspopup="dialog" aria-label={`${t("Preview")} ${t(title)}`}>
            <img src={thumb ?? image} alt={t(alt)} loading={i === 0 ? 'eager' : 'lazy'} />
            <span className="art-expand"><Expand size={17} aria-hidden="true"/></span>
          </a>
          {description && <figcaption>
            <h2>{t(title)}</h2>
            <p>{t(description)}</p>
          </figcaption>}
        </figure>
      ))}
      <dialog ref={dialog} className="art-viewer" aria-labelledby="art-title"
        onClick={e=>{ if (e.target===dialog.current) dialog.current.close(); }}
        onClose={() => { if (current) setIndex(null); }} onKeyDown={event => {
        if (event.key === 'ArrowRight') step(1);
        if (event.key === 'ArrowLeft') step(-1);
      }}>
        {current && <>
        <div className="viewer-bar">
          <h2 id="art-title" aria-live="polite">{t(current.title)} <span>· {index + 1} / {items.length}</span></h2>
          <button type="button" aria-label={t("Close preview")} onClick={() => dialog.current.close()}><X size={21}/></button>
        </div>
        <img key={current.slug} src={current.image} alt={t(current.alt)} draggable={false}
          onPointerDown={e=>{ if(e.isPrimary) pointer.current=[e.clientX,e.clientY]; }}
          onPointerCancel={()=>{pointer.current=null;}}
          onPointerUp={e=>{
            if (!pointer.current || !e.isPrimary) return;
            const [x,y]=pointer.current;
            pointer.current=null;
            if(Math.abs(e.clientX-x)>55 && Math.abs(e.clientY-y)<40) step(e.clientX<x?1:-1);
          }} />
        <div className="viewer-bar">
          <button type="button" aria-label={t("Previous image")} onClick={() => step(-1)}><ArrowLeft size={19}/></button>
          <button type="button" onClick={share}><Link2 size={16}/><span role="status">{t(copy) || t("Copy link")}</span></button>
          <a href={current.image} target="_blank" rel="noreferrer">{t("Full size ↗")}</a>
          <button type="button" aria-label={t("Next image")} onClick={() => step(1)}><ArrowRight size={19}/></button>
        </div>
        </>}
      </dialog>
    </section>
  );
}
