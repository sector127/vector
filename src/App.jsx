import React, { Activity, useState, useEffect, useRef, lazy, Suspense } from 'react';
import { ArrowRight } from 'lucide-react';
import Header from './components/Header';
import Hero from './components/Hero';
import Disciplines from './components/Disciplines';
import SignSamples from './components/SignSamples';
import Machinery from './components/Machinery';
import SpecInquiry from './components/SpecInquiry';
import MobileDock from './components/MobileDock';
import Footer from './components/Footer';
import ErrorBoundary from './components/ErrorBoundary';
import useRoute from './hooks/useRoute';
import { CAD_PATH } from './utils/route';
import { getTranslation } from './i18n/translations';

// The two interactive studios are the heaviest components;
// splitting them out lets the hero paint before their code has downloaded.
const loadWorkbench = () => import('./components/VectorWorkbench');
const loadMockup = () => import('./components/BillboardMockup');
const VectorWorkbench = lazy(loadWorkbench);
const BillboardMockup = lazy(loadMockup);

// Keeps the anchor target and roughly the final height in place while a studio chunk loads
function SectionPlaceholder({ id }) {
  return <section id={id} className="section-block section-placeholder" aria-busy="true" />;
}

const HOME_TITLE = document.title; // from index.html

export default function App() {
  const route = useRoute();
  // Each page mounts on its first visit and then stays, hidden, so going back finds the work as it was left
  const [visited, setVisited] = useState({ [route]: true });
  if (!visited[route]) setVisited({ ...visited, [route]: true });

  const [theme, setTheme] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('vector_hub_theme');
      if (saved) return saved;
      if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
        return 'dark';
      }
    }
    return 'light';
  });

  const [lang, setLang] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('vector_hub_lang');
      if (saved && ['ka', 'en', 'ru'].includes(saved)) return saved;
    }
    return 'ka';
  });

  const [transferredSpec, setTransferredSpec] = useState(null);
  const [requestedLoc, setRequestedLoc] = useState(null);
  const [requestedSign, setRequestedSign] = useState(null); // brand name typed in the hero
  const [requestedMedium, setRequestedMedium] = useState(null);
  const [toastMessage, setToastMessage] = useState(null);
  const toastTimeoutRef = useRef(null);

  const t = getTranslation(lang);

  useEffect(() => {
    // Swap every color in one frame — per-element `transition: all` would otherwise
    // fade each surface at its own pace and show a half-inverted page.
    const root = document.documentElement;
    root.classList.add('theme-switching');
    root.setAttribute('data-theme', theme);
    const frame = requestAnimationFrame(() => {
      requestAnimationFrame(() => root.classList.remove('theme-switching'));
    });
    try {
      localStorage.setItem('vector_hub_theme', theme);
    } catch { }
    return () => cancelAnimationFrame(frame);
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute('lang', lang);
    try {
      localStorage.setItem('vector_hub_lang', lang);
    } catch { }
  }, [lang]);

  useEffect(() => {
    document.title = route === 'cad' ? `${t.workbenchTitle} | VECTOR HUB` : HOME_TITLE;
  }, [route, t]);

  useEffect(() => {
    return () => {
      if (toastTimeoutRef.current) {
        clearTimeout(toastTimeoutRef.current);
      }
    };
  }, []);

  const toggleTheme = () => {
    const nextTheme = theme === 'light' ? 'dark' : 'light';
    setTheme(nextTheme);
    showToast(nextTheme === 'dark' ? t.toastThemeDark : t.toastThemeLight);
  };

  const toggleLang = (targetLang) => {
    let nextLang;
    if (typeof targetLang === 'string') {
      nextLang = targetLang;
    } else {
      if (lang === 'ka') nextLang = 'en';
      else if (lang === 'en') nextLang = 'ru';
      else nextLang = 'ka';
    }
    setLang(nextLang);
    const nextT = getTranslation(nextLang);
    showToast(nextT.toastLangSwitched);
  };

  const showToast = (msg) => {
    if (toastTimeoutRef.current) {
      clearTimeout(toastTimeoutRef.current);
    }
    setToastMessage(msg);
    toastTimeoutRef.current = setTimeout(() => {
      setToastMessage(null);
      toastTimeoutRef.current = null;
    }, 4000);
  };

  const handleTransferSpec = (spec) => {
    setTransferredSpec(spec);
    const el = document.getElementById('inquiry');
    if (el) {
      el.scrollIntoView(); // smoothness comes from CSS scroll-behavior (off under reduced motion)
    }
  };

  const handleTryVisualizer = (locId) => {
    setRequestedLoc({ id: locId, seq: Date.now() });
    document.getElementById('mockup-studio')?.scrollIntoView();
  };

  const handleHeroCustomize = (sign) => {
    setRequestedSign({ ...sign, seq: Date.now() });
    document.getElementById('mockup-studio')?.scrollIntoView();
  };

  const handleHeroPrice = ({ brand, preview }) => {
    setRequestedMedium({ medium: 'letters', brand, preview, seq: Date.now() });
    document.getElementById('inquiry')?.scrollIntoView();
  };

  const handleTrySample = (look) => {
    setRequestedSign({ look, seq: Date.now() });
    document.getElementById('mockup-studio')?.scrollIntoView();
  };

  const handleSamplePrice = ({ id, medium }) => {
    setRequestedMedium({ medium, sample: id, seq: Date.now() });
    document.getElementById('inquiry')?.scrollIntoView();
  };

  const handleRequestQuote = (medium) => {
    setRequestedMedium({ medium, seq: Date.now() });
    document.getElementById('inquiry')?.scrollIntoView();
  };

  return (
    <div className="app-root">
      <a href="#main-content" className="skip-link">
        {t.skipToContent}
      </a>

      {/* Global Header */}
      <Header
        theme={theme}
        toggleTheme={toggleTheme}
        lang={lang}
        toggleLang={toggleLang}
        route={route}
      />

      {/* Main Content Sections */}
      <main id="main-content" tabIndex={-1}>
        {visited.home && (
          <Activity mode={route === 'home' ? 'visible' : 'hidden'}>
            <Hero lang={lang} onCustomize={handleHeroCustomize} onRequestPrice={handleHeroPrice} />

            <Disciplines
              lang={lang}
              onTryVisualizer={handleTryVisualizer}
              onRequestQuote={handleRequestQuote}
            />

            <ErrorBoundary id="mockup-studio" lang={lang}>
              <Suspense fallback={<SectionPlaceholder id="mockup-studio" />}>
                <BillboardMockup
                  lang={lang}
                  requestedLoc={requestedLoc}
                  requestedSign={requestedSign}
                  onBookBillboard={handleTransferSpec}
                  onShowToast={showToast}
                />
              </Suspense>
            </ErrorBoundary>

            <aside className="cad-strip">
              <div className="container cad-strip-inner">
                <p>{t.cadStripText}</p>
                <a href={CAD_PATH}>
                  <span>{t.cadStripLink}</span>
                  <ArrowRight size={16} aria-hidden="true" />
                </a>
              </div>
            </aside>

            <SignSamples lang={lang} onTry={handleTrySample} onRequestPrice={handleSamplePrice} />

            <Machinery lang={lang} />
          </Activity>
        )}

        {visited.cad && (
          <Activity mode={route === 'cad' ? 'visible' : 'hidden'}>
            <ErrorBoundary id="workbench" lang={lang}>
              <Suspense fallback={<SectionPlaceholder id="workbench" />}>
                <VectorWorkbench
                  lang={lang}
                  onTransferSpec={handleTransferSpec}
                  onShowToast={showToast}
                />
              </Suspense>
            </ErrorBoundary>
          </Activity>
        )}

        {/* One form for both pages: what the client typed survives switching between them */}
        <SpecInquiry
          lang={lang}
          transferredSpec={transferredSpec}
          requestedMedium={requestedMedium}
          onShowToast={showToast}
        />
      </main>

      {/* Footer */}
      <Footer lang={lang} />

      {/* Mobile Quick Action Dock */}
      <MobileDock lang={lang} />

      {/* Minimalist Toast */}
      {toastMessage && (
        <div className="minimal-toast" role="status" aria-live="polite">
          {toastMessage}
        </div>
      )}
    </div>
  );
}
