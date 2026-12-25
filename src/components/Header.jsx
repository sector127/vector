import React, { useState, useEffect } from 'react';
import { Sun, Moon, ArrowUpRight, Menu, X, Phone } from 'lucide-react';
import { getTranslation } from '../i18n/translations';
import { CAD_PATH } from '../utils/route';
import { PHONE_DISPLAY, PHONE_TEL } from '../config/contact';

const NAV_SECTIONS = ['disciplines', 'mockup-studio', 'archive', 'machinery'];

export default function Header({ theme, toggleTheme, lang, toggleLang, route }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState('');
  const t = getTranslation(lang);

  const closeMenu = () => setMobileMenuOpen(false);

  useEffect(() => {
    if (route !== 'home' || !('IntersectionObserver' in window)) return undefined;

    const observed = new Map();
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          observed.set(entry.target.id, entry.isIntersecting ? entry.intersectionRatio : 0);
        });
        let bestId = '';
        let bestRatio = 0;
        for (const id of NAV_SECTIONS) {
          const ratio = observed.get(id) || 0;
          if (ratio > bestRatio) {
            bestRatio = ratio;
            bestId = id;
          }
        }
        if (bestId) setActiveSection(bestId);
      },
      { rootMargin: '-20% 0px -55% 0px', threshold: [0, 0.1, 0.25, 0.5] }
    );

    const attach = () => {
      NAV_SECTIONS.forEach((id) => {
        const el = document.getElementById(id);
        if (el) observer.observe(el);
      });
    };

    attach();
    // Re-attach once lazy-loaded sections replace their placeholders
    const retry = setTimeout(attach, 1200);
    return () => {
      clearTimeout(retry);
      observer.disconnect();
    };
  }, [route]);

  const navItems = [
    { id: 'disciplines', num: '01', label: t.navDisciplines },
    { id: 'mockup-studio', num: '02', label: t.navMockup },
    { id: 'archive', num: '03', label: t.navArchive },
    { id: 'machinery', num: '04', label: t.navFacility },
    { id: 'cad', num: '05', label: t.navStudio, href: CAD_PATH },
  ].map((item) => ({
    ...item,
    href: item.href || `/#${item.id}`,
    // on the home page the section in view, on the CAD page its own link
    current: route === 'cad' ? (item.id === 'cad' && 'page') : (activeSection === item.id && 'location'),
  }));

  return (
    <header className="swiss-header">
      <div className="container header-inner">
        {/* Brand Name & Studio */}
        <a href="/" className="brand-vector" onClick={closeMenu}>
          <div className="brand-glyph-box">
            <span>V</span>
          </div>
          <div className="brand-info-col">
            <span className="brand-title">VECTOR HUB</span>
            <span className="brand-location">{t.brandTagline}</span>
          </div>
        </a>

        {/* Desktop Nav - One Single Clean Line */}
        <nav className="header-nav-single-line" aria-label="Primary">
          {navItems.map((item) => (
            <a
              key={item.id}
              href={item.href}
              className={`header-nav-item ${item.current ? 'active' : ''}`}
              aria-current={item.current || undefined}
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Right HUD Controls */}
        <div className="header-hud">
          {/* Direct Contact Phone */}
          <a href={`tel:${PHONE_TEL}`} className="header-phone-link" aria-label={PHONE_DISPLAY}>
            <Phone size={13} />
            <span>{PHONE_DISPLAY}</span>
          </a>

          {/* Direct Language Switcher (KA / EN / RU) */}
          <div className="lang-segment" role="group" aria-label="Language">
            {['ka', 'en', 'ru'].map((l) => (
              <button
                key={l}
                type="button"
                className={`lang-segment-btn ${lang === l ? 'active' : ''}`}
                onClick={() => lang !== l && toggleLang(l)}
                aria-pressed={lang === l}
              >
                {l.toUpperCase()}
              </button>
            ))}
          </div>

          {/* Theme Inversion */}
          <button
            type="button"
            className="theme-toggle-btn"
            onClick={toggleTheme}
            title={theme === 'dark' ? t.toastThemeLight : t.toastThemeDark}
            aria-label={theme === 'dark' ? t.toastThemeLight : t.toastThemeDark}
          >
            {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
          </button>

          {/* Direct CTA (Desktop only) */}
          <a href="#inquiry" className="btn-swiss btn-swiss-sm btn-swiss-solid header-cta-desktop">
            <span>{t.inquireBtn}</span>
            <ArrowUpRight size={13} />
          </a>

          {/* Mobile Menu Toggle Button */}
          <button
            type="button"
            className="mobile-menu-btn"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav-drawer"
          >
            {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {/* Responsive Mobile Drawer Menu */}
      <div
        id="mobile-nav-drawer"
        className={`mobile-nav-drawer ${mobileMenuOpen ? 'open' : ''}`}
        aria-hidden={!mobileMenuOpen}
        inert={!mobileMenuOpen}
      >
        <div className="mobile-nav-links">
          {navItems.map((item) => (
            <a
              key={item.id}
              href={item.href}
              className={`mobile-nav-link ${item.current ? 'active' : ''}`}
              aria-current={item.current || undefined}
              onClick={closeMenu}
            >
              <span>{item.num}</span>
              <span>{item.label}</span>
            </a>
          ))}
          <a href="#inquiry" className="mobile-nav-link cta" onClick={closeMenu}>
            <span>06</span>
            <span>{t.inquireBtn} →</span>
          </a>
        </div>

        <div className="mobile-drawer-footer">
          <a href={`tel:${PHONE_TEL}`} className="btn-swiss btn-swiss-sm mobile-phone-btn" onClick={closeMenu}>
            <Phone size={14} />
            <span>{PHONE_DISPLAY}</span>
          </a>

          {/* Mobile Direct Language Selector */}
          <div className="mobile-lang-row">
            {['ka', 'en', 'ru'].map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => { toggleLang(l); closeMenu(); }}
                className={`btn-swiss btn-swiss-sm mobile-lang-btn ${lang === l ? 'btn-swiss-solid' : ''}`}
                aria-pressed={lang === l}
              >
                {l.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
      </div>
    </header>
  );
}
