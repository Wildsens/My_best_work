import { useEffect, useState, useRef } from 'react';
import { ChevronsLeftRight } from 'lucide-react';
import { scales, scaleSize } from '../converter/upscale';

export function UpscaleSettings({ settings, change, source, required = false }) {
  const { scale, pixelArt, kind, ai } = settings;
  const video = kind === 'video';
  const output = source && scaleSize(source.width, source.height, scale, video);
  return <div className="cv-scale">
    <div className="cv-scale-title">
      <span>Upscale</span>
      {source && <small>{source.width} × {source.height}
        {scale > 1 && <> → <b>{output.width} × {output.height}</b></>}</small>}
    </div>
    <div className="cv-formats" role="group" aria-label="Scale factor">
      {scales.filter(n => n !== 1 || (!required && kind !== 'upscale')).map(n =>
        <button type="button" key={n} aria-pressed={scale === n}
          onClick={() => change({ scale: n, height: 0, limit: 0 })}>{n === 1 ? 'Off' : n + '×'}</button>)}
    </div>
    {scale > 1 && <>
      <label>Method
        <select value={ai ? 'ai' : pixelArt ? 'pixel' : 'smooth'} onChange={e => change({ ai: e.target.value === 'ai', pixelArt: e.target.value === 'pixel' })}>
          <option value="ai">AI · Anime4K CNN</option>
          <option value="smooth">Smooth · Lanczos</option>
          <option value="pixel">Pixel art · Nearest neighbor</option>
        </select>
      </label>
      {output && !output.valid
        ? <p role="alert">Above the {video ? '4K video' : '64 MP image'} limit. Choose a smaller factor.</p>
        : <p>{ai ? 'Best for illustrations and animation. Runs locally.' + (video || kind === 'upscale' ? ' Try a short clip first.' : '') :
          pixelArt ? 'Keeps hard pixel edges on sprites and icons.' : 'Smooths edges on photos and video.'}</p>}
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
  const name = original ? 'Original' : 'Upscaled';
  return <>
    {failed ? <div className="cv-preview"><p>{name} preview unavailable in this browser.</p></div>
      : <video ref={video} src={urls[original ? 0 : 1]} controls playsInline preload="metadata" aria-label={name + ' video'}
          onError={() => setFailed(true)}
          onLoadedMetadata={({target}) => { target.currentTime = Math.min(time.current, target.duration || 0); }} />}
    <button className="cv-video-switch" type="button" aria-label={original ? 'Show ' + item.settings.scale + '× video' : 'Show original video'}
      onClick={() => {
        if (video.current?.readyState) time.current = video.current.currentTime;
        setOriginal(!original);
        setFailed(false);
      }}>{original ? 'Show ' + item.settings.scale + '×' : 'Show original'}</button>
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
      <img src={url} alt={i ? 'Upscaled' : 'Original'}
        style={zoom ? {width:result.width, height:result.height, maxWidth:'none', imageRendering:i ? 'auto' : 'pixelated'} : undefined} />
    </div>)}
    <span className="cv-divider"><ChevronsLeftRight size={24} /></span>
    <input type="range" aria-label="Compare original on the left and upscaled on the right"
      min="0" max="100" value={split} aria-valuetext={split + '% original, ' + (100-split) + '% upscaled'} onChange={e => setSplit(Number(e.target.value))} />
    <span className="cv-before">Original</span>
    <span className="cv-after">{settings.ai && 'AI '}{settings.scale}×</span>
    <button type="button" className="cv-zoom" aria-pressed={zoom} onClick={() => setZoom(!zoom)}>
      {zoom ? 'Fit image' : '100% crop'}
    </button>
  </div>;
}
