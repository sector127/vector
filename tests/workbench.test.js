import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import opentype from 'opentype.js';
import { toAsciiSafe, calculateBomMetrics } from '../src/utils/workbench.js';
import { textOutlines } from '../src/utils/signGeometry.js';

describe('workbench utilities', () => {
  it('transliterates Georgian (Mkhedruli & Mtavruli) and Cyrillic to ASCII for jsPDF', () => {
    assert.equal(toAsciiSafe('თბილისი'), 'tbilisi');
    assert.equal(toAsciiSafe('ᲕᲔᲥᲢᲝᲠᲘ'), 'VEKTORI');
    assert.equal(toAsciiSafe('Тбилиси и Вывеска'), 'Tbilisi i Vyveska');
    assert.equal(toAsciiSafe('VECTOR HUB 2026'), 'VECTOR HUB 2026');
  });

  const square = { vbWidth: 100, vbHeight: 100, totalLengthPx: 400, contourCount: 1, areaPx: 10_000 };
  const base = { width: 2, height: 1, depthMm: 100, material: 'stainless', productType: 'letters', geometry: square };

  it('fits letters into the given space without stretching them', () => {
    const m = calculateBomMetrics(base);
    assert.equal(m.lettersW, 1); // the height is what limits a square
    assert.equal(m.lettersH, 1);
    assert.equal(m.toolpathMm, 4000);
    assert.equal(m.areaSqM, 2);
  });

  it('weighs the faces and the sides of letters, not the empty space around them', () => {
    const m = calculateBomMetrics(base);
    // 1 m² face + 4 m × 0.1 m sides, 2 mm steel at 7.9 g/cm³
    assert.ok(Math.abs(m.estWeightKg - 1.4 * 2 * 7.9) < 1e-9);
  });

  it('leaves a margin around letters on a lightbox', () => {
    const m = calculateBomMetrics({ ...base, productType: 'lightbox' });
    assert.ok(Math.abs(m.lettersH - 0.8) < 1e-9);
    assert.equal(m.toolpathMm, 3200);
  });

  it('gives no cutting data without outlines', () => {
    assert.deepEqual(calculateBomMetrics({ ...base, geometry: null }), { areaSqM: 2 });
  });

  it('outlines Georgian and Latin text as letters with counters', () => {
    const font = (file) => {
      const b = readFileSync(new URL(`../public/fonts/sign/${file}`, import.meta.url));
      return opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
    };
    const fonts = { georgian: font('NotoSansGeorgian-Bold-sign.ttf'), latin: font('NotoSans-Bold-sign.ttf') };
    const o = textOutlines(fonts, 'O');
    assert.equal(o.paths[0].match(/M/g).length, 2); // the ring and its hole
    assert.ok(o.areaPx > 500 && o.areaPx < 5000);
    assert.equal(textOutlines(fonts, 'თბილისი HUB').paths.length, 10);
    assert.equal(textOutlines(fonts, '  ').paths.length, 0);
  });
});
