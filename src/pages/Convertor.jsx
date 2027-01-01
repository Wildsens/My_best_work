import { t, statusText } from '../i18n';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, Download, FileImage, FileText, Film, Files, FileAudio, LockKeyhole, Plus, X, Sheet, Sparkles } from 'lucide-react';
import { canScale, scaleSize } from '../converter/upscale';
import { CompareImage, CompareVideo, UpscaleSettings } from './Upscale';
import { SiteFooter, SiteHeader } from '../SiteChrome';
import { archive, download, outputNames, size } from '../convertImages';
import { audioFormats, videoFormats, checkFile, convertFile, examples, extension, kinds, kindOf, label, limits, optionsFor, outputs, resultNames } from '../converter/files';
import sample from '../IMAGES/Convertor.webp';
import './Convertor.css';

const icons = { video: Film, audio: FileAudio, image: FileImage, document: FileText, table: Sheet, other: Files, upscale: Sparkles };
const aiPreset = { kind:'upscale', scale:2, pixelArt:false, ai:true };
const hints = {
  upscale: 'AI upscaling for images and videos up to 4×',
  video: 'MP4, MOV, MKV, WebM, AVI and more',
  audio: 'MP3, WAV, FLAC, AAC, M4A, OGG and more',
  image: 'JPG, PNG, WebP, SVG, AVIF, GIF and more',
  document: 'PDF, DOCX, PPTX, ODT, TXT or Markdown',
  table: 'CSV, TSV, JSON or XLSX',
  other: 'ZIP, GZIP or Base64 for any file type',
};

function Preview({ item, onSize }) {
  const [url, setUrl] = useState('');
  const [failed, setFailed] = useState(false);
  const file = item.result?.blob ?? item.file;
  const name = item.result?.name ?? file.name;
  const kind = kindOf(name);
  const Icon = icons[kind];
  useEffect(() => {
    const src = URL.createObjectURL(file);
    setUrl(src);
    setFailed(false);
    return () => URL.revokeObjectURL(src);
  }, [file]);
  const props = { src: url, onError: () => setFailed(true) };
  if (!failed && url && kind === 'image') return <img {...props} alt={t("Selected image")}
    onLoad={({target}) => !item.result && onSize({file, width:target.naturalWidth, height:target.naturalHeight})} />;
  if (!failed && url && kind === 'video') return <video {...props} controls playsInline preload="metadata"
    onLoadedMetadata={({target}) => !item.result && onSize({file, width:target.videoWidth, height:target.videoHeight})} />;
  return <div className="cv-preview">
    <Icon className="cv-icon" size={52} strokeWidth={1.3} />
    <strong>{name}</strong>
    <p>{statusText(size(file.size))}{failed && ' ' + t("· Preview unavailable")}</p>
    {kind === 'audio' && !failed && url && <audio {...props} controls preload="metadata" />}
  </div>;
}

function description(name, format) {
  const ext = extension(name);
  if (format === 'zip') return 'Package the original file in a ZIP archive.';
  if (format === 'gz') return 'Compress the original file with GZIP.';
  if (format === 'b64') return 'Encode the file as Base64 text. Add the .b64 file here to restore it.';
  if (format === 'unpack') return 'Restore the original bytes. Only open files from sources you trust.';
  if (format === 'gif') return 'Animated GIF · first 12 seconds, up to 640 px wide, without sound.';
  if (audioFormats.includes(format)) return kindOf(name) === 'video' ? 'Extract the first audio track, without video.' :
    ['flac','wav'].includes(format) ? 'Lossless encoding preserves the available audio quality.' : 'Stereo audio. Higher bitrates produce larger files.';
  if (videoFormats.includes(format)) return format === 'webm' ? 'VP8 video with Opus audio.' : 'H.264 video with AAC audio when available.';
  if (ext === 'pdf' && ['jpg','png'].includes(format)) return 'Export the first page as an image.';
  if (kindOf(name) === 'document') return 'Text only. Layout, embedded images and scanned text are not preserved.';
  if (kindOf(name) === 'table') return ext === 'xlsx' ? 'First worksheet only. Exports stored values without styles.' :
    ext === 'json' ? 'Use a JSON array of objects or rows.' : 'Use a header row. Table values are exported as text.';
  return 'Aspect ratio is preserved. Animated images export as stills.';
}

function Settings({ name, settings, change, busy, source, upscaler }) {
  const { format, quality, limit, background, kind, height, bitrate } = settings;
  if (kind === 'upscale') return <fieldset disabled={busy} className="cv-settings">
    <UpscaleSettings settings={settings} change={change} />
    <p className="cv-upscale-hint">{t("Images start as PNG and videos as MP4. You can change the format after choosing a file.")}</p>
  </fieldset>;
  const enlarged = canScale(settings) && settings.scale > 1;
  const choices = outputs(name).filter(format => !upscaler || canScale({kind, format}));
  const image = kind === 'image' && ['jpg','png','webp','pdf'].includes(format);
  const video = ['mp4','webm','mov','mkv'].includes(format);
  const audio = audioFormats.includes(format);
  const quick = kind === 'video' && !upscaler ? ['mp4','webm','mp3'] : choices.slice(0,3);
  return (
    <fieldset disabled={busy} className="cv-settings">
      <legend className="sr-only">{t("Conversion settings")}</legend>
      <label>{t("Output format")}
        <select value={format} onChange={e => change({format:e.target.value})}>
          {choices.map(ext => <option value={ext} key={ext}>{t(label(ext))}{kind === 'video' && audioFormats.includes(ext) ? ' ' + t("· Audio only") : ''}</option>)}
        </select>
      </label>
      <div className="cv-formats" role="group" aria-label={t("Quick formats")}>
        {quick.map(ext => (
          <button key={ext} type="button" aria-pressed={format === ext} onClick={() => change({ format: ext })}>
            {t(label(ext))}
          </button>
        ))}
      </div>
      {canScale(settings) && <UpscaleSettings settings={settings} change={change} source={source} required={upscaler} />}
      {image && ['jpg','webp'].includes(format) && <>
        <label>{t("Maximum file size")}
          <select value={settings.maxKB} onChange={e => change({ maxKB:Number(e.target.value) })}>
            <option value="0">{t("No limit")}</option>
            {[100, 250, 500, 1024, 2048, 5120, 10240].map(n => <option key={n} value={n}>{n < 1024 ? n + ' ' + t("KB") : n / 1024 + ' ' + t("MB")}</option>)}
          </select>
        </label>
        <label className="cv-quality">{settings.maxKB ? t("Quality up to") : t("Quality")} <span>{quality}%</span>
          <input type="range" min="1" max="100" value={quality} onChange={e => change({ quality: Number(e.target.value) })} />
        </label>
      </>}
      {image && format === 'jpg' && <label className="cv-color">{t("Fill transparent areas")}
        <input type="color" value={background} onChange={e => change({ background: e.target.value })} />
      </label>}
      {image && !enlarged && <label>{t("Longest side")}
        <select value={limit} onChange={e => change({ limit: Number(e.target.value) })}>
          <option value="0">{t("Original size")}</option>
          {[7680, 5120, 3840, 2560, 1920, 1280, 1024, 800, 512, 256].map(n => <option key={n} value={n}>{t("Up to")} {n} {t("px")}</option>)}
        </select>
      </label>}
      {video && !enlarged && <label>{t("Video resolution")}
        <select value={height} onChange={e => change({height:Number(e.target.value)})}>
          <option value="0">{t("Original size")}</option>
          {[2160,1440,1080,720,480,360].map(n => <option key={n} value={n}>{t("Up to")} {n}p</option>)}
        </select>
      </label>}
      {video && <label>{t("Video quality")}
        <select value={settings.compression} onChange={e => change({compression:e.target.value})}>
          <option value="compact">{t("Compact · Smaller files")}</option>
          <option value="balanced">{t("Balanced")}</option>
          <option value="high">{t("High · More detail")}</option>
        </select>
      </label>}
      {audio && !['wav','flac'].includes(format) && <label>{t("Audio bitrate")}
        <select value={bitrate} onChange={e => change({bitrate:Number(e.target.value)})}>
          {[96,128,192,256,320].map(n => <option key={n} value={n}>{n} {t("kbps")}</option>)}
        </select>
      </label>}
      <p>{t(description(name, format))}</p>
    </fieldset>
  );
}

export default function Convertor() {
  const { pathname } = useLocation();
  const upscale = pathname.startsWith('/upscaler');
  const [converterStatus, setConverterStatus] = useState(null);
  const [upscaleStatus, setUpscaleStatus] = useState(null);
  const background = upscale ? converterStatus : upscaleStatus;
  // Keep independent queues alive while switching between the two tools.
  return <>
    <div className="hero-band"><SiteHeader /></div>
    <main className="work-page work-body cv" id="main-content">
      <div className="shell">
        <div className="cv-tools">
          <Link className="back-link" to="/work/programs">{t("← Programs & Scripts")}</Link>
          <nav className="tool-tabs" aria-label={t("File tools")}>
            <Link to="/convertor/" aria-current={!upscale ? 'page' : undefined}><Files size={16}/>{t("File Converter")}</Link>
            <Link to="/upscaler/" aria-current={upscale ? 'page' : undefined}><Sparkles size={16}/>{t("AI Upscaler")}</Link>
          </nav>
        </div>
        <header className="cv-heading">
          <h1 key={pathname}>{upscale ? <>{t("AI")} <em>{t("Upscaler")}</em></> : <>{t("File")} <em>{t("Converter")}</em></>}</h1>
          <span><LockKeyhole size={15} /> {t("Files stay on your device")}</span>
        </header>
        {background && <Link className="cv-background" to={upscale ? '/convertor/' : '/upscaler/'}>
          {upscale ? <Files size={18}/> : <Sparkles size={18}/>}
          <span><b>{upscale ? t("File Converter") : t("AI Upscaler")}</b> · {statusText(background.label)}</span>
          {background.busy && <progress aria-label={t("Background progress")} max="1" value={background.progress || undefined}/>}
          <ArrowRight size={17}/>
        </Link>}
        <Workspace visible={!upscale} upscaler={false} onStatus={setConverterStatus} />
        <Workspace visible={upscale} upscaler onStatus={setUpscaleStatus} />
      </div>
    </main>
    <SiteFooter />
  </>;
}

function Workspace({visible, upscaler, onStatus}) {
  const picker = useRef(null);
  const job = useRef(null);
  const [items, setItems] = useState([]);
  const [active, setActive] = useState(0);
  const [drag, setDrag] = useState(false);
  const [busy, setBusy] = useState('');
  const [progress, setProgress] = useState(0);
  const [notice, setNotice] = useState('');
  const [measured, setMeasured] = useState(null);
  const [preset, setPreset] = useState(() => upscaler ? aiPreset : optionsFor(examples.video));
  const [remaining, setRemaining] = useState('');
  const current = items[active];
  const settings = current?.settings ?? preset;
  const { kind, format } = settings;
  const source = measured && measured.file === current?.file ? measured : null;
  const enlarged = kind === 'upscale' || (canScale(settings) && settings.scale > 1);
  const tooLarge = enlarged && source && !scaleSize(source.width, source.height, settings.scale, kind === 'video').valid;
  const Icon = icons[kind];
  const ready = items.filter(i => i.result).map(i => i.result);
  const pending = items.some(i => !i.result && !i.error);
  const failed = items.filter(i => i.error).length;
  useEffect(() => {
    const summary = [ready.length && ready.length + ' ready', failed && failed + ' failed'].filter(Boolean).join(' · ');
    const label = busy || summary;
    onStatus(label ? {label, busy, progress} : null);
  }, [busy, progress, ready.length, failed, onStatus]);
  const totalBytes = items.reduce((total, i) => total + i.file.size, 0);

  function cancel() {
    const batch = job.current;
    job.current = null;
    batch?.controller.abort();
    batch?.media?.close();
  }
  useEffect(() => cancel, []);
  useEffect(() => {
    if (!visible) return;
    function paste(event) {
      const files = event.clipboardData?.files;
      if (!files?.length || busy || event.defaultPrevented || document.querySelector('dialog[open]') ||
        event.target.closest('input, textarea, select, [contenteditable]')) return;
      event.preventDefault();
      add(files);
    }
    document.addEventListener('paste', paste);
    return () => document.removeEventListener('paste', paste);
  });

  function add(files) {
    if (busy) return;
    const next = [...items];
    let bytes = totalBytes;
    const issues = new Set();
    for (const file of files) {
      const issue = checkFile(file, next.length, bytes);
      if (issue) {
        issues.add(issue);
      } else {
        const defaults = optionsFor(file.name);
        if (upscaler && !canScale(defaults)) {
          issues.add('Choose images or videos for upscaling.');
          continue;
        }
        bytes += file.size;
        const compatible = (settings.kind === defaults.kind || (!current && settings.kind === 'other')) && outputs(file.name).includes(format);
        const options = compatible ? { ...settings, kind: defaults.kind } : defaults;
        if (settings.kind === 'upscale' || (enlarged && canScale(options))) {
          options.scale = settings.scale;
          options.pixelArt = settings.pixelArt;
          options.ai = settings.ai;
          if (!compatible && options.kind === 'image') options.format = 'png';
        }
        next.push({ file, settings: options });
      }
    }
    if (next.length > items.length) {
      setActive(items.length);
      setItems(next);
    }
    setNotice([...issues].join(' · '));
  }

  async function example() {
    setProgress(0);
    setBusy('Opening sample…');
    try {
      const response = await fetch(sample);
      if (!response.ok) throw new Error();
      add([new File([await response.blob()], 'Wildsen.webp', { type: 'image/webp' })]);
    } catch {
      setNotice('Could not load the sample. Choose an image instead.');
    } finally {
      setBusy('');
    }
  }

  function remove(index) {
    const next = items.filter((_, i) => i !== index);
    if (measured?.file === items[index].file) setMeasured(null);
    setItems(next);
    setActive(Math.max(0, Math.min(active - Number(index < active), next.length - 1)));
    setNotice('');
  }

  function change(patch, all = false) {
    const options = { ...settings, ...patch };
    if (!current) setPreset(options);
    else setItems(items.map((item, i) =>
      (i === active || (all && item.settings.kind === kind && outputs(item.file.name).includes(options.format)))
        ? { file: item.file, settings: options } : item));
    setNotice('');
  }

  async function convert(onlyFailed = false) {
    const batch = { controller: new AbortController() };
    job.current = batch;
    const names = resultNames(items);
    const next = [...items];
    const queue = items.map((item,index) => ({item,index})).filter(({item}) =>
      onlyFailed ? !!item.error : !item.result);
    // Keep cached blobs even when removing a duplicate changes the output names.
    items.forEach((item,index) => {
      if (item.result && item.result.name !== names[index])
        next[index] = {...item, result:{...item.result, name:names[index]}};
    });
    setNotice('');
    setProgress(0);
    try {
      for (const [position, {index, item}] of queue.entries()) {
        const report = (stage, estimate = '') => {
          if (job.current !== batch) return;
          setRemaining(estimate);
          const fraction = Number(stage.match(/(\d+)%$/)?.[1] ?? 0) / 100;
          setProgress(prev => Math.max(prev, (position + fraction) / queue.length));
          setBusy((queue.length > 1 ? (position+1) + '/' + queue.length + ' · ' : '') + stage);
        };
        report('Converting…');
        try {
          const result = await convertFile(item, batch, report);
          next[index] = { ...item, error: '', result: { ...result, name: names[index] } };
        } catch (err) {
          next[index] = { file: item.file, settings: item.settings,
            error: err.message || 'Could not read the file. Try another format.' };
        }
        if (batch.controller.signal.aborted) return;
        setItems([...next]);
      }
      const failures = next.filter(i => i.error);
      if (failures.length) setNotice(failures.length + ' failed. ' + failures[0].error);
    } finally {
      if (job.current === batch) {
        batch.media?.close();
        job.current = null;
        setBusy('');
      }
    }
  }

  async function save() {
    if (ready.length === 1) return download(ready[0].blob, ready[0].name);
    const batch = { controller: new AbortController() };
    job.current = batch;
    setProgress(0);
    setRemaining('');
    setBusy('Packing ZIP…');
    try {
      // When every target is ZIP, bundle originals together instead of nesting archives.
      const flat = items.every(item => item.settings.format === 'zip' && item.result);
      const names = flat && outputNames(items.map(item => item.file));
      const files = flat ? items.map((item, i) => ({name: names[i], blob: item.file})) : ready;
      const zip = await archive(files, batch.controller.signal, stage => {
        setProgress(Number(stage.match(/(\d+)%$/)[1]) / 100);
        setBusy(stage);
      });
      if (job.current === batch) download(zip, 'Wildsen-files.zip');
    } catch {
      if (job.current === batch) setNotice('Could not create the ZIP. Download each file separately.');
    } finally {
      if (job.current === batch) {
        job.current = null;
        setBusy('');
      }
    }
  }

  if (!visible) return null;
  const canSave = !pending && ready.length > 0;
  return (
    <>
      {!current && !upscaler && <div className="cv-kinds" role="group" aria-label={t("Conversion presets")}>
        {Object.entries(kinds).map(([key, title]) => {
          const Symbol = icons[key];
          return <button key={key} type="button" aria-pressed={kind === key} onClick={() => { setPreset(optionsFor(examples[key])); setNotice(''); }}>
            <Symbol size={17} /> {t(title)}
          </button>;
        })}
      </div>}
      <div className="cv-grid">
        <section className="cv-source" aria-label={t("Source files")}>
          <input type="file" ref={picker} hidden multiple disabled={!!busy}
            accept={upscaler ? 'image/*,video/*' : undefined}
            onChange={e => { add(e.target.files); e.target.value = ''; }} />
          <div className={'cv-drop' + (drag ? ' dragging' : '') + (current ? ' loaded' : '')}
            onDragOver={e => { e.preventDefault(); if (!busy) setDrag(true); }}
            onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget)) setDrag(false); }}
            onDrop={e => { e.preventDefault(); setDrag(false); add(e.dataTransfer.files); }}>
            {current ? <>
              {enlarged && kind === 'image' && current.result
                ? <CompareImage item={current} />
                : enlarged && kind === 'video' && current.result
                ? <CompareVideo key={active} item={current} />
                : <Preview item={current} onSize={setMeasured} />}
              <button className="cv-add" type="button" disabled={!!busy} onClick={() => picker.current.click()}>
                <Plus size={17} /> {t("Add files")}
              </button>
            </> : <>
              <svg className="cv-waves" viewBox="0 0 700 380" preserveAspectRatio="none" aria-hidden="true">
                {Array.from({ length: 26 }, (_, n) => (
                  <path key={n} d={`M-20 ${130 + n * 10} C120 ${525 - n * 4}, 510 ${540 - n * 3}, 720 ${120 + n * 11}`} />
                ))}
              </svg>
              <Icon className="cv-icon" size={46} strokeWidth={1.25} />
              <h2>{kind === 'upscale' ? t("Drop an image or video") : t("Drop or paste files")}</h2>
              <p>{t(hints[kind])}</p>
              <button type="button" className="cv-pick" aria-describedby="cv-limits" disabled={!!busy} onClick={() => picker.current.click()}>{t("Choose files")}</button>
              <button type="button" className="cv-example" disabled={!!busy} onClick={example}>{t("Try a sample image")}</button>
            </>}
          </div>
          <div className="cv-notes">
            <span id="cv-limits">{items.length
              ? `${items.length} / ${limits.files} ${t("files ·")} ${statusText(size(totalBytes))} / ${limits.batchGB} ${t("GB")}`
              : `${limits.files} ${t("files ·")} ${limits.fileGB} ${t("GB each ·")} ${limits.batchGB} ${t("GB total")}`}</span>
            {current ? <button type="button" disabled={!!busy} onClick={() => { setItems([]); setMeasured(null); setActive(0); setNotice(''); }}>{t("Clear all")}</button>
              : <span>{t("Paste a screenshot or choose files")}</span>}
          </div>

          <ul className="cv-files">
            {items.map(({ file, result, error, settings: output }, index) => (
              <li key={index} className={active === index ? 'selected' : ''}>
                <button className="cv-file" type="button" aria-pressed={active === index} onClick={() => setActive(index)}>
                  <span className="cv-ext">{canScale(output) && output.scale > 1 && (output.ai ? t("AI") + ' ' : '') + output.scale + '× '}{t(label(output.format))}</span>
                  <span><strong>{result?.name ?? file.name}</strong>
                    {error ? <small role="alert">{statusText(error)}</small> :
                      <small>{statusText(size(file.size))} {result && `→ ${statusText(size(result.blob.size))}`} {result?.width && `· ${result.width} × ${result.height}`}</small>}
                  </span>
                </button>
                {result && <button type="button" aria-label={t("Download") + ' ' + result.name} onClick={() => download(result.blob, result.name)}><Download size={18} /></button>}
                <button type="button" disabled={!!busy} aria-label={t("Remove") + ' ' + file.name} onClick={() => remove(index)}><X size={18} /></button>
              </li>
            ))}
          </ul>
        </section>
        <section className="cv-panel" aria-label={t("Output")}>
          {current && <div className="cv-current">
            <Icon size={20} /><strong title={current.file.name}>{current.file.name}</strong>
            {items.length > 1 && <select aria-label={t("Selected file")} value={active} onChange={e => setActive(Number(e.target.value))}>
              {items.map(({file},i) => <option value={i} key={i}>{i+1}. {file.name}</option>)}
            </select>}
          </div>}
          <Settings name={current?.file.name ?? examples[kind]} settings={settings} change={change} busy={!!busy} source={source} upscaler={upscaler} />
          {items.filter(i => i.settings.kind === kind && outputs(i.file.name).includes(format)).length > 1 &&
            <button className="cv-apply" type="button" disabled={!!busy} onClick={() => change({},true)}>{t("Apply to all compatible files of this type")}</button>}
          {notice && <p role="alert">{statusText(notice)}</p>}
          {failed > 0 && (pending || canSave) &&
            <button type="button" className="cv-apply" disabled={!!busy} onClick={() => convert(true)}>{t("Retry failed (")}{failed})</button>}
          <button type="button" className="cv-action" disabled={!current || !!busy || (!!tooLarge && !canSave && items.length === 1)} onClick={canSave ? save : () => convert()}>
            <span>{statusText(busy) || (canSave ? ready.length === 1 ? t("Download file") : `${t("Download ZIP (")}${ready.length})`
              : failed && !pending ? `${t("Retry failed (")}${failed})`
              : items.length > 1 ? (upscaler ? t("Upscale files") : t("Convert files")) : enlarged ? (settings.ai ? t("AI upscale") + ' ' : t("Upscale") + ' ') + settings.scale + '×' : format === 'unpack' ? t("Restore file") : t("Convert to") + ' ' + t(label(format)))}</span>
            {canSave ? <Download size={19} /> : <ArrowRight size={19} />}
          </button>
          <span role="status" className="sr-only">{busy ? t("Processing files") : canSave ? ready.length + ' ' + t("ready to download") : ''}</span>
          {busy && job.current && <>
            <progress className="cv-progress" aria-label={t("Batch progress")} max="1" value={progress || undefined} />
            {remaining && <p className="cv-eta">{statusText(remaining)}</p>}
            <button type="button" className="cv-cancel" onClick={() => { cancel(); setBusy(''); setNotice('Stopped. Your files are still here.'); }}>{t("Cancel")}</button>
          </>}
        </section>
      </div>
      <details className="cv-info">
        <summary>{upscaler ? t("Upscaling methods & limits") : t("Supported conversions & limits")}</summary>
        <p>{t("Choose up to")} {limits.files} {t("files,")} {limits.fileGB} {t("GB each and")} {limits.batchGB} {t("GB total. Files are processed one at a time. If your device runs low on memory, try a lower resolution or a smaller batch.")}</p>
        <p>{t("Upscale by 2×, 3× or 4× per side. Images support up to 64 megapixels and 16,384 px per side. Video upscaling supports up to 4K (4096 × 2160 pixels or equivalent, 4096 px per side).")}</p>
        <p>{t("Anime4K runs on your device and estimates detail. It works best on line art and animation. 2× uses one neural pass, 4× uses two, and 3× reduces the 4× result. Video is processed frame by frame at a constant rate with the first audio track. Long clips may take time and fine details may flicker.")}</p>
        <p>{t("For JPG and WebP, choose a maximum file size to automatically lower quality as needed. If the image still exceeds the limit, reduce the longest side.")}</p>
        {upscaler ? <p>{t("Video processing loads a 35 MB engine on first use. Animated images export a single frame.")}</p> : <>
        <p>{t("Choose any file. Select each item in a batch to change its output. For other file types, use ZIP, GZIP or Base64 to keep the original contents.")}</p>
        <p>{t("Video and audio load a 35 MB engine on first use. Large files can take time or exceed your device’s memory. Video to GIF exports up to 12 seconds. Animated images converted to still formats keep one frame.")}</p>
        <p>{t("Document and table conversions support up to")} {limits.documentMB} {t("MB per file. Documents export text only. PDF image export uses page one. Tables use the first worksheet and export values as text. Password-protected files and OCR are unsupported.")}</p>
        </>}
        <a href={import.meta.env.BASE_URL + 'converter-licenses.txt'}>{t("Open-source credits")}</a>
      </details>
    </>
  );
}
