import { t, language, formatText } from '../i18n';
import { todayRelease as build } from '../todayRelease';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, ArrowDownToLine, CalendarCheck, Timer, BookOpen, Sparkles, ShieldCheck, ChevronDown, CheckCircle2 } from 'lucide-react';
import { ProjectLayout } from '../SiteChrome';
import cover from '../assets/today/today-share.webp';
import home from '../assets/today/today-home.webp';
import widget from '../assets/today/today-widget.webp';
import english from '../assets/today/today-english.webp';
import focus from '../assets/today/today-focus.webp';
import release from '../assets/today/today-release.webp';
import wisp from '../assets/today/today-wisp.webp';
import fox from '../assets/today/today-fox.webp';
import phantom from '../assets/today/today-phantom.webp';
import motion from '../assets/today/today-motion.mp4';
import './wildsen-today.css';
import './today-setup.css';

const official = 'https://wildsens.github.io/';
const features = [
  { icon: CalendarCheck, title: 'One task at a time', copy: 'See the checkboxes in your daily Obsidian note and keep track of your routine.' },
  { icon: Timer, title: 'Make time visible', copy: 'Track focus sessions and save activity time to your own vault.' },
  { icon: BookOpen, title: 'Build your English', copy: 'today English updated' },
  { icon: Sparkles, title: 'A little company', copy: 'Choose Wisp, Fox or Phantom. Original 3D animation makes progress feel rewarding.' },
];

function Resource({ href, children }) {
  return <a className="wt-resource" href={href}>{children}<ArrowUpRight size={17} aria-hidden="true"/></a>;
}
function Screenshot({ src, caption, alt }) {
  return <figure className="wt-shot"><a href={src} target="_blank" rel="noreferrer" aria-label={t('View full-size screenshot') + ': ' + caption}><img src={src} alt={alt} loading="lazy" width="360" height="640"/></a><figcaption>{caption}</figcaption></figure>;
}

export default function WildsenToday() {
  const [install, setInstall] = useState(false);
  return (
    <ProjectLayout className="wt-page">
      <main className="shell wt-inner" id="main-content">
        <header className="wt-heading">
          <Link className="back-link" to="/#work">{t('← All work')}</Link>
          <p className="wt-tag"><span className="wt-dot"/> {formatText('today current version',{version:build.version})}</p>
          <h1>WILDSEN <em>Today</em></h1>
        </header>
        <section className="wt-hero" aria-labelledby="wt-tagline">
          <div>
            <p className="wt-tag wt-yellow">{t("LOCAL-FIRST PRODUCTIVITY")}</p>
            <h2 id="wt-tagline">{t('Your day.')}<br/><em>{t('Your vault.')}</em></h2>
            <p className="wt-body">{t('today updated product description')}</p>
            <div className="wt-actions">
              <a className="wt-download" href={build.apk}><ArrowDownToLine size={20} aria-hidden="true"/> {t('Download Android APK')}</a>
              <Resource href={build.release}>{t("Release notes")}</Resource><Link className="wt-resource" to="/wildsen-today/setup/">{t("today guide link")} <ArrowUpRight size={17} aria-hidden="true"/></Link>
            </div>
            <p className="wt-facts"><ShieldCheck size={17} aria-hidden="true"/> {t('Version label')} {build.version} · {t('Signed APK')} {(build.bytes/1048576).toLocaleString(language()==='uk'?'uk-UA':language()==='ru'?'ru-RU':'en-US',{minimumFractionDigits:1,maximumFractionDigits:1})} {t('MiB')} · Android 8+</p>
            <p className="wt-note">{t("Uses a local Obsidian vault. Google Drive synchronization is optional; Google verification is pending and access may be restricted.")}</p>
          </div>
          <figure className="wt-hero-art"><img src={cover} alt={t("WILDSEN Today brand, original Wisp, Fox and Phantom mascots, and app dashboard")} width="1200" height="675" fetchPriority="high"/><figcaption>{formatText('today screenshot cover caption',{version:build.version})}</figcaption></figure>
        </section>
        <section className="wt-install" aria-labelledby="wt-install-toggle">
          <button id="wt-install-toggle" type="button" aria-expanded={install} aria-controls="wt-install-guide" onClick={()=>setInstall(!install)}>
            <span><ShieldCheck size={21} aria-hidden="true"/> {t('How to install safely')}</span><ChevronDown className={install?'wt-chevron wt-open':'wt-chevron'} aria-hidden="true"/>
          </button>
          <div id="wt-install-guide" hidden={!install}>
            <ol>
              <li>{t("Download the original signed APK from the official GitHub release above.")}</li>
              <li>{t("Open the downloaded file on Android and follow the system installer. If Android requires permission for that installation source, grant it only to the source you trust and turn it off afterward.")}</li>
              <li>{t("For updates, install over the existing app. Do not uninstall your existing copy. Keep your notes backed up before updating.")}</li>
              <li>{t('After opening the app, choose your existing Obsidian vault or a local folder you control. Review the settings before granting optional Google Drive access.')}</li>
              <li>{t('If Android reports a signature conflict, stop and consult the release notes. Do not uninstall the app or clear its data just to make the installation work.')}</li>
            </ol>
            <details><summary>{t("Release verification (SHA-256)")}</summary><code>{build.sha256}</code><p>{t('Exact APK size:')} {build.bytes.toLocaleString(language()==='uk'?'uk-UA':language()==='ru'?'ru-RU':'en-US')} {t('bytes.')} <a href={build.release}>{t("View official release.")}</a></p></details>
          </div>
        </section>
        <section className="wt-features" aria-label={t("What you can do")}>
          {features.map(({icon: Icon,title,copy})=><article key={title}><Icon size={24} aria-hidden="true"/><h3>{t(title)}</h3><p>{t(copy)}</p></article>)}
        </section>
        <section className="wt-ecosystem-teaser" aria-labelledby="wt-ecosystem-heading">
          <div><p className="wt-tag">{t('today ecosystem kicker')}</p><h2 id="wt-ecosystem-heading">{t('today ecosystem title')}</h2><p>{t('today ecosystem summary')}</p></div>
          <Link className="wt-resource" to="/wildsen-today/setup/">{t('today guide link')} <ArrowUpRight size={18} aria-hidden="true"/></Link>
        </section>
        <section className="wt-block wt-split" aria-labelledby="wt-companions">
          <div className="wt-block-copy">
            <p className="wt-tag wt-yellow">{t("01 / ORIGINAL CHARACTERS")}</p>
            <h2 id="wt-companions">{t('Meet the companions.')}</h2>
            <p>{t("Wisp, Fox and Phantom react to your progress. Drag them with your finger and watch their movement follow your direction naturally. Choose your companion and give it a name.")}</p>
            <div className="wt-character-row">
              {[['Wisp',wisp],['Fox',fox],['Phantom',phantom]].map(([name,img])=><figure key={name}><img src={img} alt="" width="512" height="512" loading="lazy"/><figcaption>{name}</figcaption></figure>)}
            </div>
            <p className="wt-note">{t("The animation preference can be changed in Settings. The preview here is manual-play to keep the site quiet and lightweight.")}</p>
          </div>
          <figure className="wt-native-video"><div><video controls muted playsInline preload="none" poster={release} aria-label={t("WILDSEN Today 1.41 companion movement demonstration")}><source src={motion} type="video/mp4"/></video></div><figcaption>{t("v1.41: Android test-environment capture of actual movement. Not a recording from a physical handset.")}</figcaption></figure>
        </section>
        <section className="wt-block" aria-labelledby="wt-routines">
          <div className="wt-section-head">
            <div><p className="wt-tag wt-yellow">{t("02 / EVERYDAY PROGRESS")}</p><h2 id="wt-routines">{t("Small steps.")}<br/>{t("Real progress.")}</h2></div>
            <p>{t("Tasks, timer and English stay close together. Home-screen streak widgets show daily progress and a neutral flame when today's goal is unfinished.")}</p>
          </div>
          <div className="wt-screens">
            <Screenshot src={home} alt={t("Today dashboard test capture showing tasks and English streaks")} caption={t("Daily dashboard · v1.40")}/>
            <Screenshot src={english} alt={t("Technical English lesson overview with flashcards and quiz")} caption={t("Guided English · v1.35")}/>
            <Screenshot src={focus} alt={t("Activity timer with recent activities and fullscreen focus")} caption={t("Activity timer · v1.35")}/>
            <figure className="wt-widget"><img src={widget} alt={t("Two streaks and the previous week of task completion")} width="320" height="240" loading="lazy"/><figcaption>{t("Home-screen widget · v1.40 sample data")}</figcaption></figure>
          </div>
        </section>
        <section className="wt-block wt-end" aria-labelledby="wt-more">
          <div><p className="wt-tag wt-yellow">{t("03 / TRANSPARENT BY DESIGN")}</p><h2 id="wt-more">{t("Your notes.")}<br/>{t("Your choice.")}</h2><p>{t("Use a local vault without a Google account, or choose to connect Drive. Explore the product information, policies and release history before installing.")}</p></div>
          <div className="wt-resources">
            <Resource href={official}>{t("Official product website")}</Resource>
            <Resource href={official+'privacy.html'}>{t("Privacy policy")}</Resource>
            <Resource href={official+'terms.html'}>{t("Terms of use")}</Resource>
            <Resource href="https://github.com/Wildsens/wildsen-today/releases">{t("All releases")}</Resource>
            <span className="wt-status"><CheckCircle2 size={17} aria-hidden="true"/> {t('Independent project · Early public release')}</span>
          </div>
        </section>
        <section className="wt-feedback" aria-labelledby="wt-feedback-title"><h3 id="wt-feedback-title">{t('Help shape the project')}</h3><p>{t('Found a bug or have an idea? Share a reproducible report on GitHub. Never include your private notes, credentials or sensitive screenshots.')}</p><Resource href="https://github.com/Wildsens/wildsen-today/issues">{t('Share feedback on GitHub')}</Resource></section>
        <div className="wt-return"><Link to="/work/programs">{t('Browse other programs & scripts')} <ArrowUpRight size={18} aria-hidden="true"/></Link></div>
      </main>
    </ProjectLayout>
  );
}