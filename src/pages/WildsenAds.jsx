import { t } from '../i18n';
import { Link } from 'react-router-dom';
import ImageGallery from '../ImageGallery';
import { SiteFooter, SiteHeader } from '../SiteChrome';
import { adsScreens } from '../portfolio';

export default function WildsenAds() {
  return (
    <>
      <div className="hero-band"><SiteHeader /></div>
      <main className="work-page work-body" id="main-content">
        <header className="shell archive-header">
          <Link className="back-link" to="/#work">{t("← All work")}</Link>
          <div>
            <h1>WILDSEN <em>Ads</em></h1>
            <span>{t("Archived")}</span>
          </div>
        </header>
        <div className="shell work-inner">
          <ImageGallery items={adsScreens} label={t("WILDSEN Ads screenshots")} className="ads-screens" />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
