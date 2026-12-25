import ka from './locales/ka.js';
import en from './locales/en.js';
import ru from './locales/ru.js';

export const translations = { ka, en, ru };

/**
 * Enhanced Translation Accessor
 * Returns a Proxy supporting both:
 * 1. Property access: `t.brandTagline` with automatic fallback: `lang` -> `ka` -> `en`
 * 2. Function call interpolation: `t('toastFileAttached', { name: 'file.dxf' })`
 */
export function getTranslation(lang) {
  const currentLang = (lang && translations[lang]) ? lang : 'ka';
  const primary = translations[currentLang] || translations.ka;
  const fallbackKa = translations.ka;
  const fallbackEn = translations.en;

  const tFunc = function (key, params) {
    let val = primary[key] ?? fallbackKa[key] ?? fallbackEn[key] ?? key;
    if (typeof val === 'string' && params && typeof params === 'object') {
      Object.entries(params).forEach(([k, v]) => {
        val = val.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
      });
    }
    return val;
  };

  return new Proxy(tFunc, {
    get(target, prop) {
      if (prop in target) return target[prop];
      if (typeof prop === 'symbol') return target[prop];
      const val = primary[prop] ?? fallbackKa[prop] ?? fallbackEn[prop];
      return val;
    }
  });
}

// What the inquiry form offers; "install" and the rest of the services are named as in the services section
export const MEDIUMS = ['letters', 'lightbox', 'billboard', 'print', 'install', 'turnkey'];

export function mediumLabel(lang, medium) {
  const t = getTranslation(lang);
  return t.services[medium]?.name || (medium === 'turnkey' ? t.optionTurnkey : t.optionUnsure);
}

const SPEC_COPY = {
  ka: { header: 'საიტზე შერჩეული პარამეტრები:', object: 'ობიექტი', svg: 'SVG ფაილიდან', size: 'ზომები', depth: 'ბორტის სიღრმე', path: 'ჭრის სიგრძე', mm: 'მმ', contours: 'კონტურები', material: 'მასალა', light: 'განათება', time: 'დამზადების ვადა' },
  en: { header: 'Parameters chosen on the site:', object: 'Object', svg: 'from an SVG file', size: 'Size', depth: 'Return depth', path: 'Cutting length', mm: 'mm', contours: 'Contours', material: 'Material', light: 'Lighting', time: 'Production time' },
  ru: { header: 'Параметры, выбранные на сайте:', object: 'Объект', svg: 'из SVG-файла', size: 'Размеры', depth: 'Глубина борта', path: 'Длина реза', mm: 'мм', contours: 'Контуры', material: 'Материал', light: 'Подсветка', time: 'Срок изготовления' },
};

/**
 * The sign set up on the site as text for the engineer: one line for a name typed in the hero
 * and for a chosen sample, the full list for a spec from the visualizer or the CAD generator
 */
export function formatSpec(lang, spec) {
  const t = getTranslation(lang);
  const sampleName = t.samples[spec?.sample]?.name;
  const sampleLine = sampleName && `${t.sampleLabel}: ${sampleName}`;
  if (!spec?.dimensions) {
    return [spec?.brandText && `${t.signTextLabel}: ${spec.brandText}`, sampleLine].filter(Boolean).join('\n');
  }
  const c = SPEC_COPY[lang] || SPEC_COPY.ka;
  const lines = [
    [c.object, `"${spec.brandText}"${spec.inputMode === 'svg' ? ` (${c.svg})` : ''}`],
    [c.size, spec.dimensions],
    [c.depth, spec.returnDepth],
    [c.path, spec.toolpathMm && `${spec.toolpathMm.toLocaleString()} ${c.mm}`],
    [c.contours, spec.contourCount],
    [c.material, spec.material],
    [c.light, spec.lighting],
    [null, spec.structure],
    [c.time, spec.turnaround],
  ];
  return [c.header, ...lines.filter(([, v]) => v).map(([k, v]) => `• ${k ? `${k}: ` : ''}${v}`), sampleLine].filter(Boolean).join('\n');
}

/**
 * The same inquiry as a WhatsApp message; fields left empty are left out
 */
export function formatWaMessage(lang, { name, company, phone, email, city, medium, notes }) {
  const t = getTranslation(lang);
  const lines = [
    [t.formMedium, medium && mediumLabel(lang, medium)],
    [t.formName, name],
    [t.formPhone, phone],
    [t.formCompany, company],
    [t.formEmail, email],
    [t.formCity, city],
  ];
  const fields = lines.filter(([, v]) => v?.trim()).map(([k, v]) => `*${k.replace(/\?$/, '')}:* ${v.trim()}`);
  return [t.waGreeting, fields.join('\n'), notes?.trim()].filter(Boolean).join('\n\n');
}
