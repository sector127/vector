// Pure CAD / BOM engineering and export helpers for VectorWorkbench

const MATERIAL_DENSITIES = {
  brass: 8.5,
  stainless: 7.9,
  acrylic: 1.19,
  carbon: 1.6,
}; // g/cm³

const SHEET_THICKNESS_M = 0.002; // 2mm sheet standard

const ASCII_TRANSLIT_MAP = {
  // Georgian Mkhedruli
  'ა': 'a', 'ბ': 'b', 'გ': 'g', 'დ': 'd', 'ე': 'e', 'ვ': 'v', 'ზ': 'z', 'თ': 't', 'ი': 'i', 'კ': 'k', 'ლ': 'l', 'მ': 'm',
  'ნ': 'n', 'ო': 'o', 'პ': 'p', 'ჟ': 'zh', 'რ': 'r', 'ს': 's', 'ტ': 't', 'უ': 'u', 'ფ': 'p', 'ქ': 'k', 'ღ': 'gh', 'ყ': 'q',
  'შ': 'sh', 'ჩ': 'ch', 'ც': 'ts', 'ძ': 'dz', 'წ': 'ts', 'ჭ': 'ch', 'ხ': 'kh', 'ჯ': 'j', 'ჰ': 'h',
  // Georgian Mtavruli
  'Ა': 'A', 'Ბ': 'B', 'Გ': 'G', 'Დ': 'D', 'Ე': 'E', 'Ვ': 'V', 'Ზ': 'Z', 'Თ': 'T', 'Ი': 'I', 'Კ': 'K', 'Ლ': 'L', 'Მ': 'M',
  'Ნ': 'N', 'Ო': 'O', 'Პ': 'P', 'Ჟ': 'ZH', 'Რ': 'R', 'Ს': 'S', 'Ტ': 'T', 'Უ': 'U', 'Ფ': 'P', 'Ქ': 'K', 'Ღ': 'GH', 'Ყ': 'Q',
  'Შ': 'SH', 'Ჩ': 'CH', 'Ც': 'TS', 'Ძ': 'DZ', 'Წ': 'TS', 'Ჭ': 'CH', 'Ხ': 'KH', 'Ჯ': 'J', 'Ჰ': 'H',
  // Cyrillic
  'а': 'a', 'б': 'b', 'в': 'v', 'г': 'g', 'д': 'd', 'е': 'e', 'ё': 'yo', 'ж': 'zh', 'з': 'z', 'и': 'i', 'й': 'y', 'к': 'k',
  'л': 'l', 'м': 'm', 'н': 'n', 'о': 'o', 'п': 'p', 'р': 'r', 'с': 's', 'т': 't', 'у': 'u', 'ф': 'f', 'х': 'kh', 'ц': 'ts',
  'ч': 'ch', 'ш': 'sh', 'щ': 'shch', 'ъ': '', 'ы': 'y', 'ь': '', 'э': 'e', 'ю': 'yu', 'я': 'ya',
  'А': 'A', 'Б': 'B', 'В': 'V', 'Г': 'G', 'Д': 'D', 'Е': 'E', 'Ё': 'YO', 'Ж': 'ZH', 'З': 'Z', 'И': 'I', 'Й': 'Y', 'К': 'K',
  'Л': 'L', 'М': 'M', 'Н': 'N', 'О': 'O', 'П': 'P', 'Р': 'R', 'С': 'S', 'Т': 'T', 'У': 'U', 'Ф': 'F', 'Х': 'KH', 'Ц': 'TS',
  'Ч': 'CH', 'Ш': 'SH', 'Щ': 'SHCH', 'Ъ': '', 'Ы': 'Y', 'Ь': '', 'Э': 'E', 'Ю': 'YU', 'Я': 'YA',
};

export function escapeXml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function toAsciiSafe(str) {
  if (!str) return '';
  return String(str).split('').map((c) => ASCII_TRANSLIT_MAP[c] ?? c).join('');
}

export function calculateBomMetrics({
  width,
  height,
  depthMm,
  material,
  productType,
  inputMode,
  customSvg,
  brandText = '',
}) {
  const areaNum = width * height;
  const areaSqM = areaNum.toFixed(2);

  let toolpathMm;
  let contourCount;
  let piercingPoints;

  if (inputMode === 'svg' && customSvg && customSvg.vbWidth > 0) {
    const scaleFactor = (width * 1000) / customSvg.vbWidth;
    toolpathMm = Math.round(customSvg.totalLengthPx * scaleFactor);
    contourCount = customSvg.contourCount;
    piercingPoints = customSvg.contourCount;
  } else {
    toolpathMm = Math.round(width * height * 1420 + (brandText.length * 380));
    contourCount = Math.max(1, brandText.length);
    piercingPoints = Math.max(1, Math.round(brandText.length * 1.3));
  }

  const returnAreaSqM = (toolpathMm * depthMm) / 1_000_000;
  const totalMaterialAreaSqM = (parseFloat(areaSqM) + (productType === 'letters' ? returnAreaSqM : 0)).toFixed(2);
  const estWeightKg = (parseFloat(totalMaterialAreaSqM) * SHEET_THICKNESS_M * (MATERIAL_DENSITIES[material] || 8.0) * 1000).toFixed(1);
  const cutDurationMin = ((toolpathMm / 1400) + ((piercingPoints || 1) * 0.8 / 60)).toFixed(1);
  const totalWatts = Math.round(parseFloat(areaSqM) * 35 + (toolpathMm / 1000) * 8);
  const psuDriver = totalWatts <= 60 ? 'Mean Well LPV-60-24'
    : (totalWatts <= 100 ? 'Mean Well LPV-100-24'
    : (totalWatts <= 150 ? 'Mean Well HLG-150H-24' : 'Mean Well HLG-240H-24'));
  const depthOffset = (depthMm / 12).toFixed(1);

  return {
    areaSqM,
    toolpathMm,
    contourCount,
    piercingPoints,
    returnAreaSqM,
    totalMaterialAreaSqM,
    estWeightKg,
    cutDurationMin,
    totalWatts,
    psuDriver,
    depthOffset,
  };
}

export function generateCadDocNumber() {
  return `VH-EST-${new Date().getFullYear()}-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;
}

export function getTodayIsoDateString() {
  return new Date().toISOString().split('T')[0];
}
