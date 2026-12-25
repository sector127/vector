import React from 'react';
import { ArrowUp } from 'lucide-react';
import { getTranslation } from '../i18n/translations';
import { CAD_PATH } from '../utils/route';
import { PHONE_DISPLAY, PHONE_TEL, EMAIL, MAPS_URL } from '../config/contact';

const CURRENT_YEAR = new Date().getFullYear();
const SERVICE_IDS = ['letters', 'lightbox', 'billboard', 'print', 'install'];

export default function Footer({ lang }) {
  const t = getTranslation(lang);

  const scrollToTop = () => {
    // 'auto' defers to the CSS scroll-behavior, which honours prefers-reduced-motion
    window.scrollTo({ top: 0 });
  };

  return (
    <footer className="swiss-footer">
      <div className="container">
        <div className="footer-main-row">
          <div className="footer-brand">
            <p className="footer-title">VECTOR HUB</p>
            <p className="footer-desc">{t.footerDesc}</p>
          </div>

          <nav className="footer-list" aria-labelledby="footer-services">
            <h2 id="footer-services">{t.navDisciplines}</h2>
            {SERVICE_IDS.map((id) => <a key={id} href={`/#service-${id}`}>{t.services[id].name}</a>)}
          </nav>

          <nav className="footer-list" aria-labelledby="footer-pages">
            <h2 id="footer-pages">{t.footerNavTitle}</h2>
            <a href="/#mockup-studio">{t.navMockup}</a>
            <a href="/#samples">{t.navSamples}</a>
            <a href="/#machinery">{t.navFacility}</a>
            <a href={CAD_PATH}>{t.navStudio}</a>
          </nav>

          <div className="footer-list footer-contact">
            <h2>{t.footerDeskTitle}</h2>
            <a href={`tel:${PHONE_TEL}`} className="footer-phone">{PHONE_DISPLAY}</a>
            <a href={`mailto:${EMAIL}`}>{EMAIL}</a>
            <a href={MAPS_URL} target="_blank" rel="noopener noreferrer">{t.addressValShort}</a>
            <p>{t.hoursVal}</p>
          </div>
        </div>

        <div className="footer-bottom-line">
          <p>© {CURRENT_YEAR} {t.companyLegal}</p>
          <button type="button" onClick={scrollToTop}>
            <ArrowUp size={18} aria-hidden="true" />
            {t.backToTop}
          </button>
        </div>
      </div>
    </footer>
  );
}
