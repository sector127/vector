import React, { useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { getTranslation } from '../i18n/translations';
import { SIGN_SAMPLES } from '../data/signSamples';

const TIMES = ['night', 'dusk'];

/** One facade, four builds of the same sign, by night and at dusk: helps to choose the lighting before asking for a price */
export default function SignSamples({ lang, onTry, onRequestPrice }) {
  const t = getTranslation(lang);
  const [selectedId, setSelectedId] = useState(SIGN_SAMPLES[0].id);
  const [time, setTime] = useState('night');
  const selected = SIGN_SAMPLES.find((s) => s.id === selectedId);
  const copy = t.samples[selectedId];

  return (
    <section className="section-block samples" id="samples">
      <div className="container">
        <header className="services-header">
          <h2 className="section-title">{t.samplesTitle}</h2>
          <p className="services-note">{t.servicesNote}</p>
        </header>

        <div className="samples-layout">
          {/* Every picture shares one camera, so stacking them turns a choice into a direct comparison */}
          <div className="samples-stage">
            <div role="img" aria-label={`${copy.name}, ${t.samplesTime[time]}`}>
              {TIMES.flatMap((tm) => SIGN_SAMPLES.map(({ id }) => (
                <img
                  key={`${id}-${tm}`}
                  className={id === selectedId && tm === time ? 'active' : ''}
                  src={`/assets/samples/${id}-${tm}.webp`}
                  srcSet={`/assets/samples/${id}-${tm}-768.webp 768w, /assets/samples/${id}-${tm}.webp 1518w`}
                  sizes="(max-width: 900px) 100vw, 860px"
                  width="1518"
                  height="854"
                  loading="lazy"
                  decoding="async"
                  alt=""
                />
              )))}
            </div>
            <div className="samples-time" role="group" aria-label={t.samplesTimeLabel}>
              {TIMES.map((tm) => (
                <button key={tm} type="button" aria-pressed={time === tm} onClick={() => setTime(tm)}>
                  {t.samplesTime[tm]}
                </button>
              ))}
            </div>
          </div>

          <div className="samples-side">
            <div className="samples-options" role="group" aria-label={t.samplesTitle}>
              {SIGN_SAMPLES.map(({ id }) => (
                <button key={id} type="button" aria-pressed={id === selectedId} onClick={() => setSelectedId(id)}>
                  {t.samples[id].name}
                </button>
              ))}
            </div>

            <div aria-live="polite">
              <p className="samples-desc">{copy.desc}</p>
              <dl className="samples-facts">
                <div><dt>{t.samplesSize}</dt><dd>{selected.size.join(' × ')} {t.samplesMetre}</dd></div>
                <div><dt>{t.samplesMaterial}</dt><dd>{copy.material}</dd></div>
                <div><dt>{t.serviceTime}</dt><dd>{t[selected.time]}</dd></div>
              </dl>
            </div>

            <div className="service-actions">
              <button type="button" className="service-price" onClick={() => onRequestPrice(selected)}>
                <span>{t.heroCta}</span>
                <ArrowUpRight size={16} aria-hidden="true" />
              </button>
              <button type="button" className="service-link" onClick={() => onTry({ ...selected.look, night: time === 'night' })}>
                {t.serviceTry}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
