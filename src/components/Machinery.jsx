import React from 'react';
import { getTranslation } from '../i18n/translations';

// Where each part's number sits on the picture, in % of its size; the order matches machineryList
const MARKS = [[28.5, 10], [47, 13], [72, 17]];

/** A lit letter taken apart: every part next to the machine of ours that makes it */
export default function Machinery({ lang }) {
  const t = getTranslation(lang);

  return (
    <section className="section-block" id="machinery">
      <div className="container">
        <header className="services-header">
          <h2 className="section-title">{t.machineryTitle}</h2>
          <p className="services-note">{t.servicesNote}</p>
        </header>

        <div className="making">
          <div className="making-stage">
            <img
              src="/assets/facility/letter-parts.webp"
              srcSet="/assets/facility/letter-parts-768.webp 768w, /assets/facility/letter-parts.webp 1520w"
              sizes="(max-width: 900px) 100vw, 760px"
              width="1520"
              height="960"
              loading="lazy"
              decoding="async"
              alt={t.machineryImageAlt}
            />
            {MARKS.map(([x, y], i) => (
              <span key={x} className="making-mark" style={{ left: `${x}%`, top: `${y}%` }} aria-hidden="true">{i + 1}</span>
            ))}
          </div>

          <div className="making-text">
            <p className="making-sub">{t.machinerySub}</p>
            <ol>
              {t.machineryList.map((m) => (
                <li key={m.name}>
                  <h3>{m.part}</h3>
                  <p>{m.name}. {m.specs}</p>
                </li>
              ))}
            </ol>
            <p className="making-end">{t.machineryEnd}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
