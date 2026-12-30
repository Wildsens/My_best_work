import { useLayoutEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';

export default function ImageGallery({ items, label, className = "" }) {
  const dialog = useRef(null);
  const [params, setParams] = useSearchParams();
  const index = items.findIndex(item => item.slug === params.get('preview'));
  const current = items[index];
  function setIndex(nextIndex) {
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
  function preview(event, i) {
    if (event.ctrlKey || event.shiftKey || event.metaKey || event.altKey || !dialog.current?.showModal) return;
    event.preventDefault();
    setIndex(i);
  }
  return (
    <section className={'design-gallery ' + className} aria-label={label}>
      {items.map(({ title, image, thumb, alt, description }, i) => (
        <figure key={title}>
          <a href={image} onClick={event => preview(event, i)} target="_blank" rel="noreferrer"
            aria-haspopup="dialog" aria-label={`Preview ${title}`}>
            <img src={thumb ?? image} alt={alt} loading={i === 0 ? 'eager' : 'lazy'} />
          </a>
          {description && <figcaption>
            <h2>{title}</h2>
            <p>{description}</p>
          </figcaption>}
        </figure>
      ))}
      <dialog ref={dialog} className="art-viewer" aria-labelledby="art-title" onClose={() => setIndex(null)} onKeyDown={event => {
        if (event.key === 'ArrowRight') step(1);
        if (event.key === 'ArrowLeft') step(-1);
      }}>
        {current && <>
        <div className="viewer-bar">
          <h2 id="art-title" aria-live="polite">{current.title} <span>· {index + 1} / {items.length}</span></h2>
          <button type="button" onClick={() => dialog.current.close()}>Close</button>
        </div>
        <img key={current.slug} src={current.image} alt={current.alt} />
        <div className="viewer-bar">
          <button type="button" onClick={() => step(-1)}>Previous</button>
          <a href={current.image} target="_blank" rel="noreferrer">Full size ↗</a>
          <button type="button" onClick={() => step(1)}>Next</button>
        </div>
        </>}
      </dialog>
    </section>
  );
}
