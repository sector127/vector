import React, { useState, useEffect, useRef } from 'react';
import { Sun, Moon, Menu, X, Phone } from 'lucide-react';
import { getTranslation } from '../i18n/translations';
import { CAD_PATH } from '../utils/route';
import { PHONE_DISPLAY, PHONE_TEL } from '../config/contact';

const LANGS = [['ka', 'ქა', 'ქართული'], ['en', 'EN', 'English'], ['ru', 'RU', 'Русский']];
const NAV_SECTIONS = ['disciplines', 'mockup-studio', 'samples', 'machinery'];

export default function Header({ theme, toggleTheme, lang, toggleLang, route }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState('');
  const t = getTranslation(lang);

  const menuButtonRef = useRef(null);
  const closeMenu = () => setMobileMenuOpen(false);

  useEffect(() => {
    if (!mobileMenuOpen) return undefined;
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      setMobileMenuOpen(false);
      menuButtonRef.current?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [mobileMenuOpen]);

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
        setActiveSection(bestId); // none at the form and the footer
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
    { id: 'disciplines', label: t.navDisciplines },
    { id: 'mockup-studio', label: t.navMockup },
    { id: 'samples', label: t.navSamples },
    { id: 'machinery', label: t.navFacility },
    { id: 'cad', label: t.navStudio, href: CAD_PATH },
  ].map((item) => ({
    ...item,
    href: item.href || `/#${item.id}`,
    // on the home page the section in view, on the CAD page its own link
    current: route === 'cad' ? (item.id === 'cad' && 'page') : (activeSection === item.id && 'location'),
  }));

  const themeLabel = theme === 'dark' ? t.themeLight : t.themeDark;
  const themeIcon = theme === 'dark' ? <Sun size={20} aria-hidden="true" /> : <Moon size={20} aria-hidden="true" />;
  const langButtons = (full) => LANGS.map(([code, short, name]) => (
    <button key={code} type="button" lang={code} onClick={() => toggleLang(code)} aria-pressed={lang === code} aria-label={full ? undefined : `${short}, ${name}`}>
      {full ? name : short}
    </button>
  ));

  return (
    <header className="swiss-header">
      <div className="container header-inner">
        <a href="/" className="brand-vector" onClick={closeMenu}>
          <span className="brand-glyph-box" aria-hidden="true">V</span>
          <span className="brand-info-col">
            <span className="brand-title">VECTOR HUB</span>
            <span className="brand-location">{t.brandTagline}</span>
          </span>
        </a>

        <nav className="header-nav" aria-label={t.navLabel}>
          {navItems.map((item) => (
            <a key={item.id} href={item.href} aria-current={item.current || undefined}>{item.label}</a>
          ))}
        </nav>

        <div className="header-hud">
          <a href={`tel:${PHONE_TEL}`} className="header-phone-link" aria-label={PHONE_DISPLAY}>
            <Phone size={18} aria-hidden="true" />
            <span>{PHONE_DISPLAY}</span>
          </a>
          <div className="lang-switch" role="group" aria-label={t.languageLabel}>{langButtons(false)}</div>
          <button type="button" className="header-icon-btn header-theme" onClick={toggleTheme} title={themeLabel} aria-label={themeLabel}>
            {themeIcon}
          </button>
          <a href="#inquiry" className="header-cta">{t.inquireBtn}</a>
          <button
            type="button"
            ref={menuButtonRef}
            className="header-icon-btn mobile-menu-btn"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label={mobileMenuOpen ? t.menuClose : t.menuOpen}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav-drawer"
          >
            {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </div>

      <div id="mobile-nav-drawer" className={`mobile-nav-drawer ${mobileMenuOpen ? 'open' : ''}`} inert={!mobileMenuOpen}>
        <nav aria-label={t.navLabel}>
          {navItems.map((item) => (
            <a key={item.id} href={item.href} aria-current={item.current || undefined} onClick={closeMenu}>{item.label}</a>
          ))}
        </nav>
        <a href="#inquiry" className="header-cta" onClick={closeMenu}>{t.inquireBtn}</a>
        <a href={`tel:${PHONE_TEL}`} className="drawer-phone" onClick={closeMenu}>
          <Phone size={20} aria-hidden="true" />
          {PHONE_DISPLAY}
        </a>
        <div className="drawer-settings">
          <div className="lang-switch" role="group" aria-label={t.languageLabel}>{langButtons(true)}</div>
          <button type="button" className="drawer-theme" onClick={toggleTheme}>
            {themeIcon}
            {themeLabel}
          </button>
        </div>
      </div>
    </header>
  );
}
