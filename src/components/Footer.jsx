import React from 'react';
import { getTranslation } from '../i18n/translations';
import { CAD_PATH } from '../utils/route';
import { PHONE_DISPLAY, PHONE_TEL, EMAIL, MAPS_URL } from '../config/contact';

const CURRENT_YEAR = new Date().getFullYear();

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
          {/* Brand Info */}
          <div>
            <h2 className="footer-huge-title">VECTOR HUB.</h2>
            <p className="footer-desc">
              {t.footerDesc}
            </p>
          </div>

          {/* Col 2 */}
          <div>
            <div className="footer-col-head">{t.navDisciplines}</div>
            <div className="footer-list">
              <a href="/#disciplines" data-cursor-text="LETTERS">{t.services.letters.name}</a>
              <a href="/#disciplines" data-cursor-text="LIGHTBOXES">{t.services.lightbox.name}</a>
              <a href="/#disciplines" data-cursor-text="MEGABOARDS">{t.services.billboard.name}</a>
              <a href="/#disciplines" data-cursor-text="PRINT">{t.services.print.name}</a>
              <a href="/#disciplines" data-cursor-text="RIGGING">{t.services.install.name}</a>
            </div>
          </div>

          {/* Col 3 */}
          <div>
            <div className="footer-col-head">{t.footerNavTitle}</div>
            <div className="footer-list">
              <a href="/#mockup-studio" data-cursor-text="VISUALIZER">{t.navMockup}</a>
              <a href="/#samples" data-cursor-text="SAMPLES">{t.navSamples}</a>
              <a href="/#machinery" data-cursor-text="FACILITY">{t.navFacility}</a>
              <a href={CAD_PATH} data-cursor-text="STUDIO">{t.navStudio}</a>
              <a href="#inquiry" data-cursor-text="INQUIRE">{t.inquireBtn}</a>
            </div>
          </div>

          {/* Col 4 */}
          <div>
            <div className="footer-col-head">{t.footerDeskTitle}</div>
            <div className="footer-list">
              <a href={`tel:${PHONE_TEL}`}>{PHONE_DISPLAY}</a>
              <a href={`mailto:${EMAIL}`}>{EMAIL}</a>
              <a
                href={MAPS_URL}
                target="_blank"
                rel="noopener noreferrer"
              >
                {t.addressValShort}
              </a>
              <button 
                type="button"
                onClick={scrollToTop} 
                className="footer-top-btn"
              >
                {t.backToTop}
              </button>
            </div>
          </div>
        </div>

        {/* Bottom Line */}
        <div className="footer-bottom-line">
          <div>
            © {CURRENT_YEAR} {t.companyLegal} — {t.companyCity}. {t.rights}
          </div>
        </div>
      </div>
    </footer>
  );
}
