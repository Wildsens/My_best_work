
import { t, formatText, language } from '../i18n';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowDownToLine, ArrowUpRight, Smartphone, Timer, Monitor, ShieldCheck, CircleHelp, FileCode2 } from 'lucide-react';
import { ProjectLayout } from '../SiteChrome';
import { todayRelease as build, ecosystem } from '../todayRelease';
import './wildsen-today.css';
import './today-setup.css';

const choices = [
  { id: 'setup-android', Icon: Smartphone, title: 'setup Android title', badge: 'setup Android badge', description: 'setup Android short' },
  { id: 'setup-timer', Icon: Timer, title: 'setup Timer title', badge: 'setup Timer badge', description: 'setup Timer short' },
  { id: 'setup-wallpaper', Icon: Monitor, title: 'setup HUD title', badge: 'setup HUD badge', description: 'setup HUD short' },
];

function Resource({href,children}) {
  return <a className="wt-resource" href={href}>{children}<ArrowUpRight size={17} aria-hidden="true"/></a>;
}
function Step({title,children}) {
  return <li><div className="ws-step-content"><h3>{t(title)}</h3>{children}</div></li>;
}
function Kit({plugin}) {
  return <div className="ws-kit">
    <code className="ws-folder">{plugin.folder}</code>
    <ul className="ws-file-list">{plugin.files.map(file=><li key={file.name}>
      <a href={file.href} aria-label={file.name}><FileCode2 size={18} aria-hidden="true"/><span>{file.name}</span><ArrowDownToLine size={17} aria-hidden="true"/></a>
    </li>)}</ul>
    <Resource href={plugin.release}>{t('setup plugin release')}</Resource>
  </div>;
}
function Section({ id, Icon, number, heading, title, badge, children }) {
  return <section className="ws-section" id={id} aria-labelledby={id+'-title'}>
    <header className="ws-section-head"><div><p className="wt-tag ws-eyebrow">{number} / {t(badge)}</p>
      <h2 id={id+'-title'}>{t(heading)}</h2><p className="ws-product">{t(title)}</p></div><Icon size={40} strokeWidth={1.15} aria-hidden="true"/></header>
    {children}
  </section>;
}
function Notice({title,children}) {
  return <aside className="ws-notice"><ShieldCheck size={22} aria-hidden="true"/><div>{title && <h3>{t(title)}</h3>}{children}</div></aside>;
}

export default function TodaySetup() {
  const locale = language()==='uk'?'uk-UA':language()==='ru'?'ru-RU':'en-US';
  return <ProjectLayout className="wt-page ws-page">
    <main className="shell wt-inner ws-inner" id="main-content">
      <header className="ws-heading">
        <Link className="back-link" to="/wildsen-today/">{t('setup back')}</Link>
        <p className="wt-tag wt-yellow">{t('setup guide eyebrow')}</p>
        <h1>{t('setup guide heading first')} <em>{t('setup guide heading accent')}</em></h1>
        <p className="ws-lead">{t('setup intro')}</p>
      </header>

      <nav id="setup-choices" className="ws-choices" aria-label={t('setup jump label')}>
        {choices.map(({id,Icon,title,badge,description},i)=><a className="ws-choice" key={id} href={'#'+id}>
          <span className="ws-choice-top"><Icon size={26} strokeWidth={1.6} aria-hidden="true"/><span>0{i+1}</span></span>
          <span className="ws-badge">{t(badge)}</span><strong>{t(title)}</strong>
          <span className="ws-choice-desc">{t(description)}</span>
          <span className="ws-choice-action">{t('setup choose link')} <ArrowDown size={17} aria-hidden="true"/></span>
        </a>)}
      </nav>

      <section className="ws-map" aria-labelledby="setup-map-title">
        <div><h2 id="setup-map-title">{t('setup architecture title')}</h2>
          <ul>
            <li><Smartphone size={20} aria-hidden="true"/>{t('setup architecture Android')}</li>
            <li><Timer size={20} aria-hidden="true"/>{t('setup architecture timer')}</li>
            <li><Monitor size={20} aria-hidden="true"/>{t('setup architecture wallpaper')}</li>
          </ul>
        </div><Notice><p>{t('setup architecture limit')}</p></Notice>
      </section>

      <Section id="setup-android" Icon={Smartphone} number="01" heading="setup Android heading" title="setup Android title" badge="setup Android badge">
        <ol className="ws-steps">
          <Step title="setup Android install title"><p>{formatText('setup Android install',{version:build.version})}</p>
            <div className="ws-actions"><a className="wt-download" href={build.apk}><ArrowDownToLine size={20} aria-hidden="true"/>{t('Download Android APK')}</a><Resource href={build.release}>{t('Release notes')}</Resource></div>
            <details className="ws-verify"><summary>{t('Release verification (SHA-256)')}</summary><code>{build.sha256}</code><p>{formatText('setup Android exact size',{size:build.bytes.toLocaleString(locale)})}</p></details>
          </Step>
          <Step title="setup Android update title"><p>{t('setup Android update')}</p></Step>
          <Step title="setup Android mode title"><p>{t('setup Android mode')}</p></Step>
          <Step title="setup Android note title"><p>{t('setup Android note')}</p><code className="ws-folder">- [ ] {t('setup example task')}</code></Step>
          <Step title="setup Android English title"><p>{t('setup Android English')}</p></Step>
        </ol>
        <Notice><p>{t('setup Android drive')}</p></Notice>
      </Section>

      <Section id="setup-timer" Icon={Timer} number="02" heading="setup timer heading" title="setup Timer title" badge="setup Timer badge">
        <ol className="ws-steps">
          <Step title="setup files heading"><p>{t('setup timer files')}</p><Kit plugin={ecosystem.timer}/><p className="ws-note">{t('setup plugin caution')}</p></Step>
          <Step title="setup timer enable title"><p>{t('setup timer enable')}</p></Step>
          <Step title="setup timer open title"><p>{t('setup timer open')}</p><code className="ws-command">Open Activity Timer</code></Step>
          <Step title="setup timer save title"><p>{t('setup timer save')}</p></Step>
        </ol>
        <Notice title="setup state file"><code className="ws-folder">All/systems/Activity Timer State.md</code><p>{t('setup timer privacy')}</p></Notice>
        <Resource href={ecosystem.timer.docs}>{t('setup timer readme')}</Resource>
      </Section>

      <Section id="setup-wallpaper" Icon={Monitor} number="03" heading="setup HUD heading" title="setup HUD title" badge="setup HUD badge">
        <ol className="ws-steps">
          <Step title="setup HUD wallpaper title"><p>{t('setup HUD wallpaper')}</p><Resource href={ecosystem.hud}>{t('setup workshop link')}</Resource></Step>
          <Step title="setup HUD bridge title"><p>{t('setup HUD bridge')}</p><Kit plugin={ecosystem.wallpaper}/><p className="ws-note">{t('setup plugin caution')}</p><p>{t('setup HUD enable')}</p></Step>
          <Step title="setup HUD pair title"><ol className="ws-substeps">
            <li>{t('setup HUD pair 1')}<code className="ws-command">Pair wallpaper with local code</code></li>
            <li>{t('setup HUD pair 2')}</li><li>{t('setup HUD pair 3')}</li><li>{t('setup HUD pair 4')}</li>
          </ol></Step>
          <Step title="setup HUD use title"><p>{t('setup HUD use')}</p><code className="ws-command">Open synchronized task editor</code></Step>
        </ol>
        <Notice title="setup HUD privacy title"><p>{t('setup HUD privacy')}</p></Notice>
        <Resource href={ecosystem.wallpaper.docs}>{t('setup HUD readme')}</Resource>
      </Section>

      <section className="ws-trouble" id="setup-troubleshooting" aria-labelledby="setup-trouble-title">
        <h2 id="setup-trouble-title"><CircleHelp size={32} aria-hidden="true"/>{t('setup troubleshoot heading')}</h2>
        {[['setup no note title','setup no note body'],['setup no plugin title','setup no plugin body'],['setup pair trouble title','setup pair trouble body'],['setup stop title','setup stop body']].map(([title,body])=><details key={title}><summary>{t(title)}</summary><p>{t(body)}</p></details>)}
        <p className="ws-note">{t('setup current limits')}</p>
      </section>
      <section className="ws-support"><h2>{t('setup no answer')}</h2><p>{t('setup issue advice')}</p>
        <div className="ws-actions ws-support-links"><Resource href={ecosystem.android.issues}>{t('setup issue app')}</Resource><Resource href={ecosystem.timer.issues}>{t('setup issue timer')}</Resource><Resource href={ecosystem.wallpaper.issues}>{t('setup issue wallpaper')}</Resource></div>
      </section>
      <div className="ws-return"><Link className="wt-resource" to="/wildsen-today/">{t('setup back')}</Link><a className="wt-resource" href="#setup-choices">{t('setup back to choices')} <ArrowUpRight size={16} aria-hidden="true"/></a></div>
    </main>
  </ProjectLayout>;
}
