import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Download, Link2, Loader2, Upload } from 'lucide-react';
import { getTranslation } from '../i18n/translations';
import { EMAIL, PHONE_DISPLAY } from '../config/contact';
import { CAD_PATH } from '../utils/route';
import { loadSignFonts } from '../utils/signFonts';
import { svgGeometry, textGeometry } from '../utils/signGeometry';
import { calculateBomMetrics, toAsciiSafe } from '../utils/workbench';
import { layoutSign, buildCutSvg, buildPdf, signPicture } from '../utils/cadExport';
import { Segmented, SizeStepper } from './Controls';

// Sample drawings to try the page without a file
const SAMPLE_PRESETS = {
  monogram: {
    id: 'monogram',
    rawSvg: `<svg viewBox="0 0 300 200" xmlns="http://www.w3.org/2000/svg">
      <path d="M 50 35 L 110 35 L 150 145 L 190 35 L 250 35 L 175 175 L 125 175 Z" fill="none" stroke="currentColor" stroke-width="5" />
      <path d="M 85 65 L 115 65 L 150 145 L 185 65 L 215 65 L 165 160 L 135 160 Z" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="3 3" />
      <circle cx="150" cy="95" r="14" fill="none" stroke="currentColor" stroke-width="3" />
      <line x1="130" y1="95" x2="170" y2="95" stroke="currentColor" stroke-width="2" />
      <line x1="150" y1="75" x2="150" y2="115" stroke="currentColor" stroke-width="2" />
    </svg>`
  },
  emblem: {
    id: 'emblem',
    rawSvg: `<svg viewBox="0 0 300 200" xmlns="http://www.w3.org/2000/svg">
      <polygon points="150,20 245,68 245,142 150,188 55,142 55,68" fill="none" stroke="currentColor" stroke-width="4.5" />
      <polygon points="150,40 225,80 225,130 150,168 75,130 75,80" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="4 4" />
      <path d="M 150 40 L 150 168 M 75 80 L 225 130 M 75 130 L 225 80" fill="none" stroke="currentColor" stroke-width="2" />
      <circle cx="150" cy="105" r="22" fill="none" stroke="currentColor" stroke-width="3" />
    </svg>`
  },
  signage: {
    id: 'signage',
    rawSvg: `<svg viewBox="0 0 300 200" xmlns="http://www.w3.org/2000/svg">
      <rect x="25" y="35" width="250" height="130" rx="10" fill="none" stroke="currentColor" stroke-width="4" />
      <rect x="35" y="45" width="230" height="110" rx="6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="3 3" />
      <path d="M 45 135 L 85 75 L 125 135 L 165 90 L 205 135 L 235 65 L 255 135" fill="none" stroke="currentColor" stroke-width="3.5" />
      <circle cx="215" cy="45" r="10" fill="none" stroke="currentColor" stroke-width="2.5" />
    </svg>`
  }
};

const W = { min: 30, max: 1500 }; // cm
const H = { min: 5, max: 500 }; // cm
const DEPTH = { min: 30, max: 180, step: 10 }; // mm
const MAX_FILE = 5 * 1024 * 1024;
const LOCALES = { ka: 'ka-GE', en: 'en-GB', ru: 'ru-RU' };

const clamp = (v, { min, max }) => Math.min(max, Math.max(min, v));

// The page can be opened from a shared link that carries the whole setup
function readLink() {
  const q = new URLSearchParams(window.location.search);
  const pick = (key, values, fallback) => (values.includes(q.get(key)) ? q.get(key) : fallback);
  const number = (key, factor, range, fallback) => {
    const v = parseFloat(q.get(key)) * factor;
    return Number.isFinite(v) ? Math.round(clamp(v, range)) : fallback;
  };
  return {
    productType: pick('product', ['letters', 'lightbox', 'billboard'], 'letters'),
    inputMode: pick('mode', ['text', 'svg'], 'text'),
    preset: pick('preset', Object.keys(SAMPLE_PRESETS), 'monogram'),
    text: q.get('text')?.slice(0, 24),
    size: { w: number('w', 100, W, 360), h: number('h', 100, H, 80), by: pick('by', ['w', 'h'], 'w') },
    depth: number('depth', 1, DEPTH, 60),
    material: pick('mat', ['brass', 'stainless', 'acrylic'], 'brass'),
    lighting: pick('light', ['halo3000', 'front6500', 'none'], 'halo3000'),
  };
}

const useTextShape = (fonts, text) => useMemo(() => (fonts ? textGeometry(fonts, text) : null), [fonts, text]);

export default function VectorWorkbench({ lang, onTransferSpec, onShowToast }) {
  const t = getTranslation(lang);
  const c = t.cad;
  const ts = t.sign3d;

  const [link] = useState(readLink);
  const [productType, setProductType] = useState(link.productType);
  const [inputMode, setInputMode] = useState(link.inputMode);
  const [typedText, setTypedText] = useState(link.text ?? null); // null: the sample name in the page's language
  const [preset, setPreset] = useState(link.preset); // null while the client's own file is shown
  const [file, setFile] = useState(null); // { name, geometry }
  const [fileError, setFileError] = useState(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [size, setSize] = useState(link.size);
  const [depthMm, setDepthMm] = useState(link.depth);
  const [material, setMaterial] = useState(link.material);
  const [lighting, setLighting] = useState(link.lighting);
  const [fonts, setFonts] = useState(null);
  const [fontError, setFontError] = useState(false);
  const [isMakingPdf, setIsMakingPdf] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);

  useEffect(() => {
    let alive = true;
    loadSignFonts().then((f) => alive && setFonts(f), () => alive && setFontError(true));
    return () => { alive = false; };
  }, []);

  const isLetters = productType === 'letters';
  const isBillboard = productType === 'billboard';
  const text = typedText ?? t.brandTextDefault;
  const textShape = useTextShape(fonts, text);
  const sampleShape = useMemo(() => (preset ? svgGeometry(SAMPLE_PRESETS[preset].rawSvg) : null), [preset]);
  const geometry = inputMode === 'text' ? textShape : sampleShape || file?.geometry;

  // Letters keep their proportions: the side changed last leads and the other follows. A box has two free sides
  let { w, h } = size;
  if (isLetters && geometry) {
    const ratio = geometry.vbHeight / geometry.vbWidth;
    if (size.by === 'w') h = w * ratio;
    else w = h / ratio;
    const fit = Math.min(1, W.max / w, H.max / h);
    w *= fit;
    h *= fit;
  }
  const setSide = (side) => (v) => setSize((prev) => (isLetters ? { ...prev, [side]: v, by: side } : { ...prev, [side]: v }));
  const chooseType = (type) => {
    // The box starts from the letters on screen, with room around them
    if (isLetters && type !== 'letters') setSize({ w: Math.round(w), h: Math.round(clamp(h * 1.6, H)), by: 'w' });
    setProductType(type);
  };

  const depth = isBillboard ? 0 : depthMm;
  const metrics = calculateBomMetrics({ width: w / 100, height: h / 100, depthMm: depth, material, productType, geometry });
  const layout = geometry && layoutSign({ geometry, metrics, productType, width: w / 100, height: h / 100 });

  // A halo behind the letters exists only for letters; on a box the same choice means "lit"
  const light = !isLetters && lighting === 'halo3000' ? 'front6500' : lighting;
  const lightOptions = [
    isLetters && { val: 'halo3000', label: ts.lightBack },
    { val: 'front6500', label: isLetters ? ts.lightFront : c.lit },
    { val: 'none', label: ts.lightOff },
  ].filter(Boolean);
  const typeOptions = [
    { val: 'letters', label: ts.typeLetters },
    { val: 'lightbox', label: ts.typeBox },
    { val: 'billboard', label: c.billboard },
  ];
  const labelOf = (options, val) => options.find((o) => o.val === val)?.label;
  const materialOptions = Object.entries(c.materials).map(([val, label]) => ({ val, label }));
  const buildTime = { letters: t.estDaysLetters, lightbox: t.estDaysLightbox, billboard: t.estDaysBillboard }[productType];

  const nf = (v, digits = 0) => new Intl.NumberFormat(LOCALES[lang] || LOCALES.ka, { maximumFractionDigits: digits }).format(v);
  const title = inputMode === 'text' ? text.trim() : preset ? c.presets[preset] : file?.name || '';
  const sizeLine = `${nf(w)} × ${nf(h)} ${ts.cm}`;
  const cutting = geometry ? [
    [c.area, `${nf(metrics.areaSqM, 2)} ${c.m2}`],
    [c.cutLength, `${nf(metrics.toolpathMm / 1000, 1)} ${ts.m}`],
    [c.contours, nf(metrics.contourCount)],
    !isBillboard && [c.weight, `${geometry.areaPx || !isLetters ? '~' : `${c.upTo} `}${nf(metrics.estWeightKg, metrics.estWeightKg < 10 ? 1 : 0)} ${c.kg}`],
    light !== 'none' && [c.power, `~${nf(metrics.totalWatts)} ${c.watt}`],
  ].filter(Boolean) : [];

  const readFile = async (picked) => {
    if (!picked) return;
    setFileError(null);
    if (!/\.svg$/i.test(picked.name) && picked.type !== 'image/svg+xml') return setFileError(c.notSvg);
    if (picked.size > MAX_FILE) return setFileError(c.tooBig);
    const parsed = svgGeometry(await picked.text());
    if (!parsed) return setFileError(c.noOutlines);
    setFile({ name: picked.name, geometry: parsed });
    return setPreset(null);
  };

  const download = (href, extension) => {
    const name = toAsciiSafe(title.replace(/\.svg$/i, '')).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'sign';
    const a = document.createElement('a');
    a.href = href;
    a.download = `vector-hub-${name}.${extension}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const saveSvg = () => {
    const url = URL.createObjectURL(new Blob([buildCutSvg({ geometry, layout })], { type: 'image/svg+xml' }));
    download(url, 'svg');
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const savePdf = async () => {
    setIsMakingPdf(true);
    try {
      const doc = await buildPdf({
        geometry,
        layout,
        cm: ts.cm,
        rows: [
          [ts.typeTitle, labelOf(typeOptions, productType)],
          [ts.sizeTitle, sizeLine],
          !isBillboard && [c.depth, `${depthMm} ${ts.mm}`],
          !isBillboard && [t.footMaterial, c.materials[material]],
          [ts.step3, labelOf(lightOptions, light)],
          ...cutting,
          [t.serviceTime, buildTime],
          [c.date, new Date().toLocaleDateString('en-GB').replaceAll('/', '.')],
        ].filter(Boolean),
        copy: { title: title.length > 40 ? `${title.slice(0, 39)}…` : title, scale: c.scale, note: c.note, contacts: [PHONE_DISPLAY, EMAIL] },
      });
      const url = doc.output('bloburl');
      download(url, 'pdf');
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (err) {
      console.error('PDF drawing failed:', err);
      onShowToast?.(c.pdfError);
    } finally {
      setIsMakingPdf(false);
    }
  };

  const copyLink = async () => {
    const url = new URL(CAD_PATH, window.location.origin);
    const set = (key, value) => url.searchParams.set(key, value);
    set('product', productType);
    if (inputMode === 'text') set('text', text);
    else {
      set('mode', 'svg');
      set('preset', preset);
    }
    set('w', +(w / 100).toFixed(2));
    set('h', +(h / 100).toFixed(2));
    set('by', size.by);
    set('depth', depthMm);
    set('mat', material);
    set('light', light);
    try {
      await navigator.clipboard.writeText(url.toString());
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 3000);
    } catch {
      onShowToast?.(c.linkError);
    }
  };

  const requestPrice = async () => {
    const spec = {
      productType,
      inputMode,
      title: title || labelOf(typeOptions, productType),
      brandText: title || labelOf(typeOptions, productType),
      dimensions: sizeLine,
      material: isBillboard ? null : c.materials[material],
      lighting: labelOf(lightOptions, light),
      returnDepth: isBillboard ? null : `${depthMm} ${ts.mm}`,
      toolpathMm: metrics.toolpathMm,
      contourCount: metrics.contourCount,
      turnaround: buildTime,
    };
    if (geometry) {
      try {
        spec.previewImage = { ...await signPicture(geometry, layout), name: 'vector-hub-drawing.jpg' };
      } catch (err) {
        console.warn('Drawing picture failed:', err);
      }
    }
    onTransferSpec(spec);
  };

  const emptyMessage = inputMode === 'svg' ? c.chooseFile : fontError ? ts.fontError : fonts ? c.typeName : ts.loading;

  return (
    <section className="section-block workbench-section" id="workbench">
      <div className="container">
        <div className="services-header">
          <h1 className="section-title">{t.workbenchTitle}</h1>
          <p className="services-note">{t.workbenchSub}</p>
        </div>

        <div className="cad-layout">
          <div className="cad-stage">
            {geometry ? (
              <SignDrawing
                geometry={geometry}
                layout={layout}
                depth={depth}
                widthLabel={`${nf(w)} ${ts.cm}`}
                heightLabel={`${nf(h)} ${ts.cm}`}
                label={`${title}: ${sizeLine}`}
              />
            ) : <p className="cad-empty">{emptyMessage}</p>}
          </div>

          <div className="cad-controls">
            <Segmented label={ts.typeTitle} value={productType} onChange={chooseType} options={typeOptions} />

            <div className="control-block">
              <Segmented
                label={c.source}
                value={inputMode}
                onChange={(mode) => { setInputMode(mode); setFileError(null); }}
                options={[{ val: 'text', label: c.typeText }, { val: 'svg', label: c.uploadFile }]}
              />
              {inputMode === 'text' ? (
                <>
                  <input
                    type="text"
                    className="swiss-input"
                    value={text}
                    onChange={(e) => setTypedText(e.target.value)}
                    placeholder={c.typeName}
                    aria-label={c.typeName}
                    maxLength={24}
                  />
                  {lang === 'ka' && <p className="sign-hint">{ts.fontHint}</p>}
                </>
              ) : (
                <>
                  <label
                    className={`form-file ${isDragOver ? 'drag-over' : ''}`}
                    onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
                    onDragLeave={() => setIsDragOver(false)}
                    onDrop={(e) => { e.preventDefault(); setIsDragOver(false); readFile(e.dataTransfer.files?.[0]); }}
                  >
                    <input type="file" accept=".svg,image/svg+xml" onChange={(e) => { readFile(e.target.files?.[0]); e.target.value = ''; }} />
                    <Upload size={20} aria-hidden="true" />
                    <span className="cad-file-text">
                      <span className="form-file-title">{file && !preset ? file.name : c.chooseFile}</span>
                      <span className="form-file-hint">{file && !preset ? c.otherFile : c.fileHint}</span>
                    </span>
                  </label>
                  {fileError && <p className="form-error" role="alert">{fileError}</p>}
                  {!fileError && !preset && file?.geometry.hasText && <p className="sign-hint">{c.hasText}</p>}
                  <div className="cad-presets">
                    <span>{c.samples}</span>
                    {Object.keys(SAMPLE_PRESETS).map((key) => (
                      <button key={key} type="button" className="service-link" aria-pressed={preset === key} onClick={() => { setPreset(key); setFileError(null); }}>
                        {c.presets[key]}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>

            <div className="control-block">
              <SizeStepper label={isLetters && inputMode === 'text' ? c.signWidth : t.widthLabel} value={Math.round(w)} {...W} step={10} onChange={setSide('w')} ts={ts} />
              <SizeStepper label={isLetters && inputMode === 'text' ? ts.letterHeight : t.heightLabel} value={Math.round(h)} {...H} step={5} onChange={setSide('h')} ts={ts} />
              {!isBillboard && <SizeStepper label={c.depth} value={depthMm} {...DEPTH} onChange={setDepthMm} ts={ts} unit={ts.mm} />}
              {isLetters && <p className="sign-hint">{c.proportions}</p>}
            </div>

            {!isBillboard && (
              <div className="control-block">
                <div className="control-title">{t.footMaterial}</div>
                <Segmented label={t.footMaterial} value={material} onChange={setMaterial} options={materialOptions} />
              </div>
            )}

            <div className="control-block">
              <div className="control-title">{isLetters ? t.lightingTitle : ts.step3}</div>
              <Segmented label={ts.step3} value={light} onChange={setLighting} options={lightOptions} />
            </div>

            <button className="visualizer-submit" type="button" onClick={requestPrice}>{t.mockupBookBtn}</button>
            <p className="cad-time">{t.serviceTime}: {buildTime}</p>
          </div>

          <div className="cad-data">
            <h2>{c.dataTitle}</h2>
            <dl>
              {cutting.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
            </dl>
            <p className="sign-hint">{c.note}</p>
            <div className="cad-actions">
              <button type="button" className="service-price" onClick={savePdf} disabled={!geometry || isMakingPdf}>
                {isMakingPdf ? <Loader2 size={17} className="spin-icon" aria-hidden="true" /> : <Download size={17} aria-hidden="true" />}
                {c.pdf}
              </button>
              <button type="button" className="service-price" onClick={saveSvg} disabled={!geometry}>
                <Download size={17} aria-hidden="true" />
                {c.svg}
              </button>
              {/* A file stays on the client's computer, so a link could not show it */}
              {(inputMode === 'text' || preset) && (
                <button type="button" className="service-link" onClick={copyLink}>
                  {linkCopied ? <Check size={17} aria-hidden="true" /> : <Link2 size={17} aria-hidden="true" />}
                  <span role="status">{linkCopied ? c.linkCopied : c.copyLink}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// Line drawing at true proportions, 1 unit = 1 screen pixel so the labels never shrink on a phone
function SignDrawing({ geometry, layout, depth, widthLabel, heightLabel, label }) {
  const ref = useRef(null);
  const [box, setBox] = useState({ w: 640, h: 420 });
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width && height) setBox({ w: width, h: height });
    });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  const m = { top: 52, right: 60, bottom: 24, left: 24 };
  // The depth goes up and to the right at 45°, at the drawing's own scale
  const back = depth * 0.7;
  const s = Math.min((box.w - m.left - m.right) / (layout.w + back), (box.h - m.top - m.bottom) / (layout.h + back));
  const [w, h, o] = [layout.w * s, layout.h * s, back * s];
  const x = m.left + (box.w - m.left - m.right - w - o) / 2;
  const y = m.top + (box.h - m.top - m.bottom - h - o) / 2 + o;
  const k = layout.k * s;
  const place = `translate(${layout.x * s} ${layout.y * s}) scale(${k})`;
  const faces = geometry.paths.map(({ d, m: own }, i) => <path key={i} d={d} transform={own ? `matrix(${own.join(' ')})` : undefined} />);
  const fill = geometry.solid && !layout.framed ? 'var(--bg-main)' : 'none';
  const dimY = y - o - 16;
  const dimX = x + w + o + 16;

  return (
    <div className="cad-drawing" ref={ref}>
      <svg viewBox={`0 0 ${box.w} ${box.h}`} role="img" aria-label={label}>
        <g className="cad-dim">
          <path d={`M ${x} ${dimY} h ${w} M ${x} ${dimY - 5} v 10 M ${x + w} ${dimY - 5} v 10 M ${dimX} ${y} v ${h} M ${dimX - 5} ${y} h 10 M ${dimX - 5} ${y + h} h 10`} />
          <text x={x + w / 2} y={dimY - 10} textAnchor="middle">{widthLabel}</text>
          <text transform={`translate(${dimX + 20} ${y + h / 2}) rotate(90)`} textAnchor="middle">{heightLabel}</text>
        </g>
        <g transform={`translate(${x} ${y})`}>
          {layout.framed ? (
            <>
              {o > 0 && <path className="cad-back" d={`M 0 0 l ${o} ${-o} h ${w} v ${h} l ${-o} ${o} M ${w} 0 l ${o} ${-o}`} />}
              <rect className="cad-face" width={w} height={h} fill="var(--bg-main)" />
            </>
          ) : (
            <g className="cad-back" transform={`translate(${o} ${-o}) ${place}`}>{faces}</g>
          )}
          <g className="cad-face" transform={place} fill={fill}>{faces}</g>
        </g>
      </svg>
    </div>
  );
}
