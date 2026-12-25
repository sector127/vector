// Sizes, cutting length and weight for the CAD page

const MATERIAL_DENSITIES = {
  brass: 8.5,
  stainless: 7.9,
  acrylic: 1.19,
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

export function toAsciiSafe(str) {
  if (!str) return '';
  return String(str).split('').map((c) => ASCII_TRANSLIT_MAP[c] ?? c).join('');
}

/**
 * width × height: the space the sign takes, in metres. geometry: outlines from signGeometry.js.
 * Letters fill that space as far as their proportions allow; on a lightbox or a billboard they take 80 % of it.
 */
export function calculateBomMetrics({ width, height, depthMm, material, productType, geometry }) {
  const areaSqM = width * height;
  if (!geometry) return { areaSqM };

  const isLetters = productType === 'letters';
  const metresPerUnit = Math.min(width / geometry.vbWidth, height / geometry.vbHeight) * (isLetters ? 1 : 0.8);
  const toolpathMm = Math.round(geometry.totalLengthPx * metresPerUnit * 1000);

  // Letters: their faces and the side strip. Lightbox: its face and sides. A drawing without a known face counts as a full sheet
  const lettersW = geometry.vbWidth * metresPerUnit;
  const lettersH = geometry.vbHeight * metresPerUnit;
  const faceSqM = !isLetters ? areaSqM : geometry.areaPx ? geometry.areaPx * metresPerUnit ** 2 : lettersW * lettersH;
  const sideSqM = ((isLetters ? toolpathMm / 1000 : 2 * (width + height)) * depthMm) / 1000;

  return {
    areaSqM,
    metresPerUnit,
    lettersW,
    lettersH,
    toolpathMm,
    contourCount: geometry.contourCount,
    estWeightKg: (faceSqM + sideSqM) * SHEET_THICKNESS_M * (MATERIAL_DENSITIES[material] || 8.0) * 1000,
    totalWatts: Math.round(areaSqM * 35 + (toolpathMm / 1000) * 8),
  };
}
