import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Download, FileImage, ImagePlus, LockKeyhole, Plus, X } from 'lucide-react';
import { SiteFooter, SiteHeader } from '../SiteChrome';
import { archive, convertImage, download, formats, inputs, outputNames, size } from '../convertImages';
import sample from '../IMAGES/Convertor.webp';
import './Convertor.css';

function Preview({ file }) {
  const [url, setUrl] = useState('');
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const src = URL.createObjectURL(file);
    setUrl(src);
    setFailed(false);
    return () => URL.revokeObjectURL(src);
  }, [file]);
  return failed ? <p>Preview unavailable</p> : url && <img src={url} alt="Selected image" onError={() => setFailed(true)} />;
}

function Settings({ settings, change, busy }) {
  const { format, quality, limit, background } = settings;
  return (
    <fieldset disabled={busy} className="cv-settings">
      <legend className="sr-only">Conversion settings</legend>
      <span>Output format</span>
      <div className="cv-formats" role="group" aria-label="Output format">
        {Object.keys(formats).map(ext => (
          <button key={ext} type="button" aria-pressed={format === ext} onClick={() => change({ format: ext })}>
            {ext === 'webp' ? 'WebP' : ext.toUpperCase()}
          </button>
        ))}
      </div>
      {format === 'png' ? <p>Lossless PNG preserves transparency.</p> : (
        <label className="cv-quality">Quality <span>{quality}%</span>
          <input type="range" min="1" max="100" value={quality} onChange={e => change({ quality: Number(e.target.value) })} />
        </label>
      )}
      {format === 'jpg' && <label className="cv-color">Fill transparent areas
        <input type="color" value={background} onChange={e => change({ background: e.target.value })} />
      </label>}
      <label>Longest side
        <select value={limit} onChange={e => change({ limit: Number(e.target.value) })}>
          <option value="0">Original size</option>
          {[3840, 2560, 1920, 1280, 1024, 800, 512, 256].map(n => <option key={n} value={n}>Up to {n} px</option>)}
        </select>
      </label>
      <p>Proportions stay the same. Smaller images keep their original size.</p>
    </fieldset>
  );
}

export default function Convertor() {
  const picker = useRef(null);
  const stopped = useRef(false);
  const [items, setItems] = useState([]);
  const [active, setActive] = useState(0);
  const [drag, setDrag] = useState(false);
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState('');
  const [settings, setSettings] = useState({ format: 'webp', quality: 85, limit: 0, background: '#ffffff' });
  const current = items[active];
  const ready = items.filter(i => i.result).map(i => i.result);
  const pending = items.some(i => !i.result && !i.error);

  useEffect(() => {
    stopped.current = false;
    return () => { stopped.current = true; };
  }, []);

  function add(files) {
    if (busy) return;
    const next = [...items];
    let bytes = items.reduce((total, i) => total + i.file.size, 0);
    const issues = new Set();
    for (const file of files) {
      if (!inputs.includes(file.name.toLowerCase().split('.').pop())) {
        issues.add('Unsupported files skipped.');
      } else if (!file.size) {
        issues.add('Empty files skipped.');
      } else if (next.length >= 20 || bytes + file.size > 100 * 1024 ** 2) {
        issues.add('Batch limit reached. Extra files skipped.');
      } else {
        bytes += file.size;
        next.push({ file });
      }
    }
    if (next.length > items.length) {
      setActive(items.length);
      setItems(next);
    }
    setNotice([...issues].join(' '));
  }

  async function example() {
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
    setItems(next);
    setActive(Math.max(0, Math.min(active - Number(index < active), next.length - 1)));
    setNotice('');
  }

  function change(patch) {
    setSettings({ ...settings, ...patch });
    setItems(items.map(({ file }) => ({ file })));
    setNotice('');
  }

  async function convert() {
    const names = outputNames(items.map(item => item.file), settings.format);
    const next = [...items];
    setNotice('');
    for (const [index, item] of items.entries()) {
      if (stopped.current) return;
      setBusy(`Converting ${index + 1} of ${items.length}…`);
      try {
        const result = await convertImage(item.file, settings);
        next[index] = { file: item.file, result: { ...result, name: names[index] } };
      } catch (err) {
        next[index] = { file: item.file, error: err.message };
      }
      setItems([...next]);
    }
    const first = next.findIndex(item => item.result);
    if (first !== -1 && !next[active].result) setActive(first);
    setBusy('');
  }

  async function save() {
    if (ready.length === 1) return download(ready[0].blob, ready[0].name);
    setBusy('Packing ZIP…');
    try { download(await archive(ready), 'Wildsen-images.zip'); }
    catch { setNotice('Could not create the ZIP. Download each image separately.'); }
    finally { setBusy(''); }
  }

  const canSave = !pending && ready.length > 0;
  return (
    <>
      <div className="hero-band"><SiteHeader /></div>
      <main className="work-page work-body cv" id="main-content">
        <div className="shell">
          <Link className="back-link" to="/work/programs">← Programs &amp; Scripts</Link>
          <header className="cv-heading">
            <h1>Image <em>Convertor</em></h1>
            <span><LockKeyhole size={15} /> Files stay on your device</span>
          </header>
          <div className="cv-grid">
            <section className="cv-source" aria-label="Source images">
              <input type="file" ref={picker} hidden multiple disabled={!!busy}
                accept={inputs.map(ext => '.' + ext).join(',')}
                onChange={e => { add(e.target.files); e.target.value = ''; }} />
              <div className={'cv-drop' + (drag ? ' dragging' : '') + (current ? ' loaded' : '')}
                onDragOver={e => { e.preventDefault(); if (!busy) setDrag(true); }}
                onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget)) setDrag(false); }}
                onDrop={e => { e.preventDefault(); setDrag(false); add(e.dataTransfer.files); }}>
                {current ? <>
                  <Preview file={current.result?.blob ?? current.file} />
                  <button className="cv-add" type="button" disabled={!!busy} onClick={() => picker.current.click()}>
                    <Plus size={17} /> Add files
                  </button>
                </> : <>
                  <svg className="cv-waves" viewBox="0 0 700 380" preserveAspectRatio="none" aria-hidden="true">
                    {Array.from({ length: 26 }, (_, n) => (
                      <path key={n} d={`M-20 ${130 + n * 10} C120 ${525 - n * 4}, 510 ${540 - n * 3}, 720 ${120 + n * 11}`} />
                    ))}
                  </svg>
                  <ImagePlus className="cv-icon" size={46} strokeWidth={1.25} />
                  <h2>Drop images here</h2>
                  <p>JPG, PNG, WebP, AVIF, GIF or BMP</p>
                  <button type="button" className="cv-pick" disabled={!!busy} onClick={() => picker.current.click()}>Choose images</button>
                  <button type="button" className="cv-example" disabled={!!busy} onClick={example}>Try a sample</button>
                </>}
              </div>
              <div className="cv-notes">
                <span>{items.length ? `${items.length} / 20 files` : 'Up to 20 files · 100 MB total'}</span>
                {current ? <button type="button" disabled={!!busy} onClick={() => { setItems([]); setActive(0); setNotice(''); }}>Clear all</button>
                  : <span>Animated images export as stills</span>}
              </div>
              {notice && <p role="alert">{notice}</p>}
              <ul className="cv-files">
                {items.map(({ file, result, error }, index) => (
                  <li key={index} className={active === index ? 'selected' : ''}>
                    <button className="cv-file" type="button" aria-pressed={active === index} onClick={() => setActive(index)}>
                      <FileImage size={20} />
                      <span><strong>{result?.name ?? file.name}</strong>
                        {error ? <small role="alert">{error}</small> :
                          <small>{size(file.size)} {result && `→ ${size(result.blob.size)} · ${result.width} × ${result.height}`}</small>}
                      </span>
                    </button>
                    {result && <button type="button" aria-label={'Download ' + result.name} onClick={() => download(result.blob, result.name)}><Download size={18} /></button>}
                    <button type="button" disabled={!!busy} aria-label={'Remove ' + file.name} onClick={() => remove(index)}><X size={18} /></button>
                  </li>
                ))}
              </ul>
            </section>
            <section className="cv-panel" aria-label="Output">
              <Settings settings={settings} change={change} busy={!!busy} />
              <button type="button" className="cv-action" disabled={!current || !!busy} onClick={canSave ? save : convert}>
                <span aria-live="polite">{busy || (canSave ? ready.length === 1 ? 'Download image' : `Download ZIP (${ready.length})`
                  : 'Convert to ' + (settings.format === 'webp' ? 'WebP' : settings.format.toUpperCase()))}</span>
                {canSave ? <Download size={19} /> : <ArrowRight size={19} />}
              </button>
            </section>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
