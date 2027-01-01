import { t } from '../i18n';
import { useEffect, useState, useRef } from 'react';
import { ChevronsLeftRight } from 'lucide-react';
import { scales, scaleSize } from '../converter/upscale';

export function UpscaleSettings({ settings, change, source, required = false }) {
  const { scale, pixelArt, kind, ai } = settings;
  const video = kind === 'video';
  const output = source && scaleSize(source.width, source.height, scale, video);
  return <div className="cv-scale">
    <div className="cv-scale-title">
      <span>{t("Upscale")}</span>
      {source && <small>{source.width} × {source.height}
        {scale > 1 && <> → <b>{output.width} × {output.height}</b></>}</small>}
    </div>
    <div className="cv-formats" role="group" aria-label={t("Scale factor")}>
      {scales.filter(n => n !== 1 || (!required && kind !== 'upscale')).map(n =>
        <button type="button" key={n} aria-pressed={scale === n}
          onClick={() => change({ scale: n, height: 0, limit: 0 })}>{n === 1 ? t("Off") : n + '×'}</button>)}
    </div>
    {scale > 1 && <>
      <label>{t("Method")}
        <select value={ai ? 'ai' : pixelArt ? 'pixel' : 'smooth'} onChange={e => change({ ai: e.target.value === 'ai', pixelArt: e.target.value === 'pixel' })}>
          <option value="ai">{t("AI · Anime4K CNN")}</option>
          <option value="smooth">{t("Smooth · Lanczos")}</option>
          <option value="pixel">{t("Pixel art · Nearest neighbor")}</option>
        </select>
      </label>
      {output && !output.valid
        ? <p role="alert">{t("Above the")} {video ? t("4K video") : t("64 MP image")} {t("limit. Choose a smaller factor.")}</p>
        : <p>{ai ? t("Best for illustrations and animation. Runs locally.") + (video || kind === 'upscale' ? ' ' + t("Try a short clip first.") : '') :
          pixelArt ? t("Keeps hard pixel edges on sprites and icons.") : t("Smooths edges on photos and video.")}</p>}
    </>}
  </div>;
}

export function CompareVideo({ item }) {
  const [urls, setUrls] = useState(null);
  const [original, setOriginal] = useState(false);
  const [failed, setFailed] = useState(false);
  const video = useRef(null);
  const time = useRef(0);
  useEffect(() => {
    const pair = [item.file, item.result.blob].map(blob => URL.createObjectURL(blob));
    setUrls(pair);
    return () => pair.forEach(url => URL.revokeObjectURL(url));
  }, [item]);
  if (!urls) return null;
  const name = original ? t("Original") : t("Upscaled");
  return <>
    {failed ? <div className="cv-preview"><p>{name} {t("preview unavailable in this browser.")}</p></div>
      : <video ref={video} src={urls[original ? 0 : 1]} controls playsInline preload="metadata" aria-label={name + ' ' + t('video label')}
          onError={() => setFailed(true)}
          onLoadedMetadata={({target}) => { target.currentTime = Math.min(time.current, target.duration || 0); }} />}
    <button className="cv-video-switch" type="button" aria-label={original ? t("Show") + ' ' + item.settings.scale + t("× video") : t("Show original video")}
      onClick={() => {
        if (video.current?.readyState) time.current = video.current.currentTime;
        setOriginal(!original);
        setFailed(false);
      }}>{original ? t("Show") + ' ' + item.settings.scale + '×' : t("Show original")}</button>
  </>;
}

export function CompareImage({ item }) {
  const [urls, setUrls] = useState(null);
  const [split, setSplit] = useState(50);
  const [zoom, setZoom] = useState(false);
  const { file, result, settings } = item;
  useEffect(() => {
    const pair = [file, result.blob].map(blob => URL.createObjectURL(blob));
    setUrls(pair);
    return () => pair.forEach(url => URL.revokeObjectURL(url));
  }, [file, result]);
  if (!urls) return null;
  return <div className="cv-compare" style={{ '--split': split + '%' }}>
    {urls.map((url, i) => <div key={url} className="cv-layer">
      <img src={url} alt={i ? t("Upscaled") : t("Original")}
        style={zoom ? {width:result.width, height:result.height, maxWidth:'none', imageRendering:i ? 'auto' : 'pixelated'} : undefined} />
    </div>)}
    <span className="cv-divider"><ChevronsLeftRight size={24} /></span>
    <input type="range" aria-label={t("Compare original on the left and upscaled on the right")}
      min="0" max="100" value={split} aria-valuetext={split + t("% original,") + ' ' + (100-split) + t("% upscaled")} onChange={e => setSplit(Number(e.target.value))} />
    <span className="cv-before">{t("Original")}</span>
    <span className="cv-after">{settings.ai && t("AI") + ' '}{settings.scale}×</span>
    <button type="button" className="cv-zoom" aria-pressed={zoom} onClick={() => setZoom(!zoom)}>
      {zoom ? t("Fit image") : t("100% crop")}
    </button>
  </div>;
}
