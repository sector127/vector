import React from 'react';
import { ArrowUpRight, ChevronDown } from 'lucide-react';
import { getTranslation } from '../i18n/translations';

// medium: matches an <option> in the inquiry form; visualizer: the scene to open; image: [file, width, height]
const SERVICES = [
  { id: 'letters', medium: 'letters', visualizer: 'letters', image: ['letters', 1518, 854], time: 'estDaysLetters', specs: 'd1Specs' },
  { id: 'lightbox', medium: 'lightbox', visualizer: 'rustaveli', image: ['lightbox', 997, 854], time: 'estDaysLightbox', specs: 'd2Specs' },
  { id: 'billboard', medium: 'billboard', visualizer: 'kakheti', image: ['billboard', 1518, 854], time: 'estDaysBillboard', specs: 'd4Specs' },
  { id: 'print', medium: 'print', time: 'estDaysPrint', specs: 'd3Specs' },
  { id: 'install', medium: 'install', specs: 'd5Specs' },
];

export default function Disciplines({ lang, onTryVisualizer, onRequestQuote }) {
  const t = getTranslation(lang);

  const renderService = ({ id, medium, visualizer, image, time, specs }) => {
    const { name, desc } = t.services[id];
    return (
      <article key={id} id={`service-${id}`} className={`service service-${id}`}>
        {image && (
          <img
            className="service-image"
            src={`/assets/services/${image[0]}.webp`}
            srcSet={`/assets/services/${image[0]}-768.webp 768w, /assets/services/${image[0]}.webp ${image[1]}w`}
            sizes={id === 'lightbox' ? '(max-width: 900px) 100vw, 500px' : '(max-width: 900px) 100vw, 820px'}
            width={image[1]}
            height={image[2]}
            loading="lazy"
            decoding="async"
            alt=""
          />
        )}
        <div className="service-head">
          <h3 className="service-name">{name}</h3>
          {time && <p className="service-time">{t.serviceTime}: {t[time]}</p>}
        </div>
        <p className="service-desc">{desc}</p>
        <div className="service-actions">
          <button type="button" className="service-price" onClick={() => onRequestQuote?.(medium)} aria-label={`${t.heroCta}: ${name}`}>
            <span>{t.heroCta}</span>
            <ArrowUpRight size={16} />
          </button>
          {visualizer && (
            <button type="button" className="service-link" onClick={() => onTryVisualizer?.(visualizer)} aria-label={`${t.serviceTry}: ${name}`}>
              {t.serviceTry}
            </button>
          )}
        </div>
        <details className="service-details">
          <summary>
            <span>{t.serviceDetails}</span>
            <ChevronDown size={16} aria-hidden="true" />
          </summary>
          <dl>
            {t[specs].map((s) => (
              <div key={s.k} className="service-spec">
                <dt>{s.k}</dt>
                <dd>{s.v}</dd>
              </div>
            ))}
          </dl>
        </details>
      </article>
    );
  };

  return (
    <section className="section-block services" id="disciplines">
      <div className="container">
        <header className="services-header">
          <h2 className="section-title">{t.servicesTitle}</h2>
          <p className="services-note">{t.servicesNote}</p>
        </header>

        <div className="services-grid">
          {SERVICES.filter((s) => s.image).map(renderService)}
          {/* Services without a picture share the space beside the billboard */}
          <div className="services-text">
            {SERVICES.filter((s) => !s.image).map(renderService)}
          </div>
        </div>
      </div>
    </section>
  );
}
