import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { escapeXml, toAsciiSafe, calculateBomMetrics } from '../src/utils/workbench.js';

describe('workbench utilities', () => {
  it('escapes XML special characters safely for SVG export', () => {
    assert.equal(escapeXml('Cafe & Bar <3D> "Pro" \'A\''), 'Cafe &amp; Bar &lt;3D&gt; &quot;Pro&quot; &apos;A&apos;');
    assert.equal(escapeXml(null), '');
  });

  it('transliterates Georgian (Mkhedruli & Mtavruli) and Cyrillic to ASCII for jsPDF', () => {
    assert.equal(toAsciiSafe('თბილისი'), 'tbilisi');
    assert.equal(toAsciiSafe('ᲕᲔᲥᲢᲝᲠᲘ'), 'VEKTORI');
    assert.equal(toAsciiSafe('Тбилиси и Вывеска'), 'Tbilisi i Vyveska');
    assert.equal(toAsciiSafe('VECTOR HUB 2026'), 'VECTOR HUB 2026');
  });

  it('calculates consistent BOM metrics for text channel letters', () => {
    const bom = calculateBomMetrics({
      width: 3.6,
      height: 1.2,
      depthMm: 60,
      material: 'brass',
      productType: 'letters',
      inputMode: 'text',
      customSvg: null,
      brandText: 'VECTOR',
    });

    assert.equal(bom.areaSqM, '4.32');
    assert.equal(bom.contourCount, 6);
    assert.ok(bom.toolpathMm > 0);
    assert.ok(parseFloat(bom.estWeightKg) > 0);
    assert.ok(bom.psuDriver.startsWith('Mean Well'));
  });

  it('scales SVG toolpath length by physical width', () => {
    const bom = calculateBomMetrics({
      width: 3.0,
      height: 2.0,
      depthMm: 60,
      material: 'stainless',
      productType: 'letters',
      inputMode: 'svg',
      customSvg: { vbWidth: 300, totalLengthPx: 500, contourCount: 4 },
      brandText: '',
    });

    assert.equal(bom.toolpathMm, 5000);
    assert.equal(bom.contourCount, 4);
    assert.equal(bom.piercingPoints, 4);
  });
});
