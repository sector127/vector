// The sign fonts, shared by the 3D visualizer and the CAD page (no three.js here)
import opentype from 'opentype.js';

const LATIN_URL = '/fonts/sign/NotoSans-Bold-sign.ttf';

// Georgian sign fonts. Text is set in Mtavruli (capitals) so every letter sits
// between two lines, with no ascenders or descenders, as on real channel letters.
export const GEORGIAN_FONTS = {
  sans: '/fonts/sign/NotoSansGeorgian-Bold-sign.ttf',
  square: '/fonts/TG-Square-Regular.ttf',
  serif: '/fonts/sign/NotoSerifGeorgian-Bold-sign.ttf',
};

const fontCache = new Map();

function loadFont(url) {
  if (!fontCache.has(url)) {
    const p = fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`Sign font failed to load: ${url}`);
        return res.arrayBuffer();
      })
      .then((buf) => opentype.parse(buf))
      .catch((err) => {
        fontCache.delete(url);
        throw err;
      });
    fontCache.set(url, p);
  }
  return fontCache.get(url);
}

// Each font loads once per page and is shared by every sign rebuild
export async function loadSignFonts(georgianId = 'sans') {
  const [georgian, latin] = await Promise.all([
    loadFont(GEORGIAN_FONTS[georgianId] || GEORGIAN_FONTS.sans),
    loadFont(LATIN_URL),
  ]);
  return { georgian, latin };
}

// Mkhedruli → Mtavruli: same letters, capital forms (U+10D0 → U+1C90)
function toMtavruli(ch) {
  const c = ch.codePointAt(0);
  if ((c >= 0x10d0 && c <= 0x10fa) || (c >= 0x10fd && c <= 0x10ff)) return String.fromCodePoint(c + 0xbc0);
  return ch;
}

const isGeorgian = (ch) => {
  const c = ch.codePointAt(0);
  return (c >= 0x10a0 && c <= 0x10ff) || (c >= 0x1c90 && c <= 0x1cbf) || (c >= 0x2d00 && c <= 0x2d2f);
};

export function pickFont(fonts, ch) {
  const order = isGeorgian(ch) ? [fonts.georgian, fonts.latin] : [fonts.latin, fonts.georgian];
  // Prefer the capital form; fall back to the original letter if a font lacks it
  const candidates = isGeorgian(ch) ? [toMtavruli(ch), ch] : [ch];
  for (const c of candidates) {
    for (const font of order) {
      const glyph = font.charToGlyph(c);
      if (glyph && glyph.index > 0) return { font, glyph };
    }
  }
  return null;
}
