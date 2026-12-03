import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { getTranslation } from '../i18n/translations';

// Architectural Schematic SVGs for Project Blueprints
const SCHEMATICS = {
  0: (
    <svg viewBox="0 0 280 160" className="archive-schematic-svg">
      <text x="140" y="85" fill="var(--bg-main)" stroke="var(--ink-primary)" strokeWidth="2" fontSize="30" fontFamily="Oxanium" fontWeight="900" textAnchor="middle">
        BOUTIQUE
      </text>
      <line x1="30" y1="120" x2="250" y2="120" stroke="var(--ink-hairline)" strokeWidth="1" />
      <line x1="30" y1="115" x2="30" y2="125" stroke="var(--ink-primary)" strokeWidth="1" />
      <line x1="250" y1="115" x2="250" y2="125" stroke="var(--ink-primary)" strokeWidth="1" />
      <text x="140" y="138" fill="var(--ink-muted)" fontSize="9" fontFamily="JetBrains Mono" textAnchor="middle">Span 4600mm • Brass 2.5mm</text>
    </svg>
  ),
  1: (
    <svg viewBox="0 0 280 160" className="archive-schematic-svg">
      <path d="M 40 40 Q 140 20, 240 40 L 240 100 Q 140 80, 40 100 Z" fill="none" stroke="var(--ink-primary)" strokeWidth="2" />
      <line x1="140" y1="100" x2="140" y2="145" stroke="var(--ink-primary)" strokeWidth="3" />
      <text x="140" y="70" fill="var(--ink-primary)" fontSize="16" fontFamily="Oxanium" fontWeight="700" textAnchor="middle">120 m² Curved LED</text>
      <text x="140" y="152" fill="var(--ink-muted)" fontSize="9" fontFamily="JetBrains Mono" textAnchor="middle">P3.9 LED • 8500 Nits</text>
    </svg>
  ),
  2: (
    <svg viewBox="0 0 280 160" className="archive-schematic-svg">
      <rect x="50" y="25" width="180" height="100" fill="none" stroke="var(--ink-primary)" strokeWidth="2" />
      <rect x="58" y="33" width="164" height="84" fill="none" stroke="var(--ink-hairline)" strokeWidth="1" strokeDasharray="3 3" />
      <text x="140" y="80" fill="var(--ink-primary)" fontSize="14" fontFamily="JetBrains Mono" textAnchor="middle">22mm Profile</text>
      <text x="140" y="145" fill="var(--ink-muted)" fontSize="9" fontFamily="JetBrains Mono" textAnchor="middle">SEG Fabric • 5500K</text>
    </svg>
  ),
  3: (
    <svg viewBox="0 0 280 160" className="archive-schematic-svg">
      <text x="140" y="70" fill="var(--bg-main)" stroke="var(--ink-primary)" strokeWidth="2" fontSize="26" fontFamily="Oxanium" fontWeight="900" textAnchor="middle">
        SKYLINE
      </text>
      <line x1="30" y1="85" x2="250" y2="85" stroke="var(--ink-primary)" strokeWidth="2" />
      <line x1="50" y1="85" x2="70" y2="135" stroke="var(--ink-hairline)" strokeWidth="1" />
      <line x1="140" y1="85" x2="140" y2="135" stroke="var(--ink-hairline)" strokeWidth="1" />
      <line x1="230" y1="85" x2="210" y2="135" stroke="var(--ink-hairline)" strokeWidth="1" />
      <text x="140" y="150" fill="var(--ink-muted)" fontSize="9" fontFamily="JetBrains Mono" textAnchor="middle">Elevation +90m • Crane Lift</text>
    </svg>
  ),
  4: (
    <svg viewBox="0 0 280 160" className="archive-schematic-svg">
      <rect x="60" y="25" width="160" height="100" fill="none" stroke="var(--ink-primary)" strokeWidth="1.5" />
      <line x1="140" y1="25" x2="140" y2="125" stroke="var(--ink-hairline)" strokeWidth="1" strokeDasharray="3 3" />
      <circle cx="140" cy="75" r="16" fill="none" stroke="var(--ink-primary)" strokeWidth="1" />
      <text x="140" y="145" fill="var(--ink-muted)" fontSize="9" fontFamily="JetBrains Mono" textAnchor="middle">450 GSM • Gold Foil Stamp</text>
    </svg>
  ),
  5: (
    <svg viewBox="0 0 280 160" className="archive-schematic-svg">
      <rect x="40" y="30" width="200" height="70" fill="none" stroke="var(--ink-primary)" strokeWidth="2" />
      <line x1="140" y1="100" x2="140" y2="145" stroke="var(--ink-primary)" strokeWidth="4" />
      <text x="140" y="70" fill="var(--ink-primary)" fontSize="14" fontFamily="Oxanium" fontWeight="700" textAnchor="middle">14m × 5m Unipolar</text>
      <text x="140" y="152" fill="var(--ink-muted)" fontSize="9" fontFamily="JetBrains Mono" textAnchor="middle">Highway • Airport Route</text>
    </svg>
  )
};

export default function Archive({ lang }) {
  const t = getTranslation(lang);
  const [filter, setFilter] = useState('all');
  const [activeProjectId, setActiveProjectId] = useState(null);
  const closeBtnRef = useRef(null);
  const triggerElRef = useRef(null);

  const openProject = (id, triggerEl) => {
    triggerElRef.current = triggerEl || document.activeElement;
    setActiveProjectId(id);
  };

  const closeProject = () => {
    setActiveProjectId(null);
    requestAnimationFrame(() => triggerElRef.current?.focus?.());
  };

  // Handle ESC key, body scroll-locking, and initial focus for blueprint modal
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && activeProjectId !== null) {
        closeProject();
      }
    };

    if (activeProjectId !== null) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
      requestAnimationFrame(() => closeBtnRef.current?.focus?.());
    } else {
      document.body.style.overflow = '';
    }

    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [activeProjectId]);

  const rawProjects = t.archiveProjects || [];
  const projects = rawProjects.map((p, idx) => ({
    id: p.id || idx + 1,
    title: p.title,
    category: p.category,
    categoryName: p.categoryName,
    client: p.client,
    location: p.location,
    year: p.year,
    summary: p.summary,
    specs: {
      dimensions: p.dimensions,
      material: p.material,
      illumination: p.illumination,
      windRating: p.windRating,
      turnaround: p.turnaround
    },
    schematic: SCHEMATICS[idx] || SCHEMATICS[0]
  }));

  const activeProject = activeProjectId !== null
    ? projects.find(p => p.id === activeProjectId) || null
    : null;

  const filtered = filter === 'all' ? projects : projects.filter(p => p.category === filter);

  return (
    <section className="section-block" id="archive">
      <div className="container">
        {/* Section Header */}
        <div className="section-header-editorial">
          <div className="editorial-tag">{t.archiveTag}</div>
          <div>
            <h2 className="editorial-headline">
              {t.archiveTitle}
            </h2>
            <p className="editorial-sub">
              {t.archiveSub}
            </p>
          </div>
        </div>

        {/* Filter Controls */}
        <div className="archive-filters">
          <button 
            className={`btn-swiss btn-swiss-sm ${filter === 'all' ? 'btn-swiss-solid' : ''}`}
            onClick={() => setFilter('all')}
            data-cursor-text="ALL"
          >
            {t.allFilter}
          </button>
          <button 
            className={`btn-swiss btn-swiss-sm ${filter === 'letters' ? 'btn-swiss-solid' : ''}`}
            onClick={() => setFilter('letters')}
            data-cursor-text="3D LETTERS"
          >
            {t.modeLetters}
          </button>
          <button 
            className={`btn-swiss btn-swiss-sm ${filter === 'lightbox' ? 'btn-swiss-solid' : ''}`}
            onClick={() => setFilter('lightbox')}
            data-cursor-text="LIGHTBOXES"
          >
            {t.modeLightbox}
          </button>
          <button 
            className={`btn-swiss btn-swiss-sm ${filter === 'billboard' ? 'btn-swiss-solid' : ''}`}
            onClick={() => setFilter('billboard')}
            data-cursor-text="BILLBOARDS"
          >
            {t.modeBillboard}
          </button>
          <button 
            className={`btn-swiss btn-swiss-sm ${filter === 'print' ? 'btn-swiss-solid' : ''}`}
            onClick={() => setFilter('print')}
            data-cursor-text="PRINT"
          >
            {t.modePrint}
          </button>
        </div>

        {/* Projects Grid */}
        <div className="archive-grid">
          {filtered.map((proj) => (
            <div 
              key={proj.id} 
              className="archive-card"
              role="button"
              tabIndex={0}
              onClick={(e) => openProject(proj.id, e.currentTarget)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  openProject(proj.id, e.currentTarget);
                }
              }}
              data-cursor-text="VIEW"
            >
              <div className="archive-schematic-box">
                {proj.schematic}
              </div>

              <div className="archive-card-content">
                <span className="arch-client">{proj.client} • {proj.year}</span>
                <h3 className="arch-title">{proj.title}</h3>
                <p className="arch-summary">
                  {proj.summary}
                </p>
                <div className="arch-specs">
                  <span>{proj.location}</span>
                  <span className="arch-inspect">{t.inspectSpec}</span>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Modal Drawer for Detailed Project Blueprint */}
        {/* Portalled to <body>: .container creates a z-index:1 stacking context that let later sections paint over the modal */}
        {activeProject && createPortal(
          <div className="blueprint-modal-backdrop" onClick={closeProject}>
            <div
              className="blueprint-modal-box"
              role="dialog"
              aria-modal="true"
              aria-labelledby="archive-modal-title"
              onClick={(e) => e.stopPropagation()}
            >
              <button 
                ref={closeBtnRef}
                type="button"
                className="modal-close-cross" 
                onClick={closeProject} 
                aria-label="Close Blueprint Modal"
              >
                ✕
              </button>

              <div className="bp-eyebrow">
                {t.blueprintModalTitle} • {activeProject.year}
              </div>
              <h2 id="archive-modal-title" className="bp-title">
                {activeProject.title}
              </h2>
              <div className="bp-meta">
                {t.archiveClientLabel} <strong>{activeProject.client}</strong> • {t.archiveLocationLabel} <strong>{activeProject.location}</strong>
              </div>

              <div className="bp-schematic">
                {activeProject.schematic}
              </div>

              <p className="bp-summary">
                {activeProject.summary}
              </p>

              <div className="bp-tech">
                <div className="bp-tech-title">
                  {t.archiveTechDataTitle}
                </div>
                <div className="bp-tech-grid">
                  <div><span className="bp-tech-key">{t.specDimensions}:</span><br /><strong>{activeProject.specs.dimensions}</strong></div>
                  <div><span className="bp-tech-key">{t.specMaterial}:</span><br /><strong>{activeProject.specs.material}</strong></div>
                  <div><span className="bp-tech-key">{t.specIllumination}:</span><br /><strong>{activeProject.specs.illumination}</strong></div>
                  <div><span className="bp-tech-key">{t.specWindRating}:</span><br /><strong>{activeProject.specs.windRating}</strong></div>
                </div>
              </div>

              <div className="bp-footer">
                <span className="bp-turnaround">
                  {t.specTurnaround}: {activeProject.specs.turnaround}
                </span>
                <a 
                  href="#inquiry" 
                  onClick={() => setActiveProjectId(null)} 
                  className="btn-swiss btn-swiss-solid"
                  data-cursor-text="INQUIRE"
                >
                  {t.similarBuildBtn}
                </a>
              </div>
            </div>
          </div>,
          document.body
        )}
      </div>
    </section>
  );
}
