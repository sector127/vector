import React, { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, SlidersHorizontal } from 'lucide-react';
import { getTranslation } from '../i18n/translations';
import { metalFinish } from '../data/finishes';

// three.js stays out of the first load: the hero opens on a pre-rendered still and
// swaps to the live scene once the visitor goes for the name field
const loadStage = () => import('./SignStage3D');
const SignStage3D = lazy(loadStage);

const DEFAULT_NAME = 'VECTOR HUB'; // what the still shows
const MAX_NAME = 28;
const BRASS = metalFinish('brass');

// The still and the live scene share this crop (see `fit` in SignStage3D), so the swap is seamless
const CROPS = {
  wide: { fit: { x: 0.508, y: 0.56 }, zoom: 1.35 },
  tall: { fit: { x: 0.504, y: 0.34 }, zoom: 1.35 },
};
const TALL_QUERY = '(max-width: 768px)';

const isTall = () => typeof window !== 'undefined' && !!window.matchMedia?.(TALL_QUERY).matches;

function useCrop() {
  const [tall, setTall] = useState(isTall);
  useEffect(() => {
    const mq = window.matchMedia(TALL_QUERY);
    const update = () => setTall(mq.matches);
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  return tall ? CROPS.tall : CROPS.wide;
}

export default function Hero({ lang, onCustomize, onRequestPrice }) {
  const t = getTranslation(lang);
  const crop = useCrop();
  const [name, setName] = useState('');
  const [stage, setStage] = useState('still'); // 'still' → 'loading' → 'live' | 'failed'
  const stageRef = useRef(null);
  const metricsRef = useRef(null); // real letter size on the wall, handed on to the visualizer

  const wake = () => setStage((s) => (s === 'still' ? 'loading' : s));
  const handleMetrics = useCallback((m) => { metricsRef.current = m; }, []);
  const handleReady = useCallback(() => setStage('live'), []);
  const handleError = useCallback(() => setStage('failed'), []);

  const brand = name.trim();
  const shown = brand || DEFAULT_NAME;
  const items = useMemo(() => [{ kind: 'text', text: shown }], [shown]);
  const photo = { src: '/assets/mockups/letters_facade.webp', alt: t.heroImageAlt, ...crop };

  const stillStyle = {
    objectPosition: `${crop.fit.x * 100}% ${crop.fit.y * 100}%`,
    transformOrigin: `${crop.fit.x * 100}% ${crop.fit.y * 100}%`,
    transform: `scale(${crop.zoom})`,
  };
  // sign-on / sign-off come from SignStage3D itself: exportPng(1.5) of this scene at 1376×768, zoom 1.
  // Re-render both if the facade photo or the sign's look changes.
  const still = (state) => ({
    src: `/assets/hero/sign-${state}-1100.webp`,
    srcSet: `/assets/hero/sign-${state}-1100.webp 1100w, /assets/hero/sign-${state}-2064.webp 2064w`,
    sizes: '(max-width: 768px) 190vw, 140vw',
    width: 2064,
    height: 1152,
    style: stillStyle,
    decoding: 'async',
  });

  const handleCustomize = () => onCustomize?.({
    text: brand,
    letterHeightCm: stage === 'live' && metricsRef.current ? Math.round(metricsRef.current.letterH * 100) : null,
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    let preview = null;
    if (brand && stage === 'live') {
      try {
        preview = await stageRef.current?.exportPreview();
      } catch (err) {
        console.warn('Hero preview capture failed:', err);
      }
    }
    onRequestPrice?.({ brand, preview });
  };

  return (
    // The hero is a night scene in both themes, so it always takes the dark tokens
    <section className="hero" id="hero" data-theme="dark">
      <div className={`hero-scene is-${stage}`}>
        <img {...still('off')} alt="" className="hero-still" fetchPriority="high" />
        <img {...still('on')} alt={t.heroImageAlt} className="hero-still hero-still-lit" fetchPriority="high" />
        {(stage === 'loading' || stage === 'live') && (
          <div className="hero-live" aria-hidden="true">
            <Suspense fallback={null}>
              <SignStage3D
                ref={stageRef}
                photo={photo}
                items={items}
                logo={null}
                letterHeightCm={46}
                fitWidthM={3.9}
                signType="letters"
                depthMm={60}
                face={BRASS}
                side={BRASS}
                boxFinish={BRASS}
                lighting="front"
                ledTemp={3000}
                night
                interactive={false}
                onMetrics={handleMetrics}
                onReady={handleReady}
                onError={handleError}
              />
            </Suspense>
          </div>
        )}
      </div>

      <div className="container hero-content">
        <div className="hero-copy">
          <h1 className="hero-headline-title">{t.heroTitle}</h1>
          <p className="hero-lead">{t.heroDesc}</p>
        </div>

        <form className="hero-form" onSubmit={handleSubmit} onPointerEnter={loadStage}>
          <label className="hero-form-label" htmlFor="hero-brand">{t.heroInputLabel}</label>
          <div className="hero-form-row">
            <input
              id="hero-brand"
              type="text"
              className="hero-input"
              value={name}
              maxLength={MAX_NAME}
              placeholder={t.heroInputPlaceholder}
              autoComplete="organization"
              enterKeyHint="go"
              onFocus={wake}
              onChange={(e) => { wake(); setName(e.target.value); }}
            />
            <button type="submit" className="hero-cta">
              <span>{t.heroCta}</span>
              <ArrowUpRight size={18} />
            </button>
          </div>
          <div className="hero-form-foot">
            <button type="button" className="hero-link" onClick={handleCustomize}>
              <SlidersHorizontal size={16} />
              <span>{t.heroCustomize}</span>
            </button>
            <span className="hero-status" role="status">
              {stage === 'loading' && t.heroLoading}
              {stage === 'failed' && t.hero3dError}
            </span>
          </div>
        </form>

        <dl className="hero-facts">
          {t.heroFacts.map((f) => (
            <div key={f.l} className="hero-fact">
              <dt>{f.l}</dt>
              <dd>{f.v}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
