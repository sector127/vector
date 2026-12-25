import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { MEDIUMS, formatSpec, formatWaMessage, mediumLabel } from '../src/i18n/translations.js';

describe('inquiry texts', () => {
  it('names every product in every language', () => {
    for (const lang of ['ka', 'en', 'ru']) {
      const unsure = mediumLabel(lang, '');
      for (const medium of MEDIUMS) assert.notEqual(mediumLabel(lang, medium), unsure, `${lang}: ${medium}`);
    }
  });

  it('writes one line for a hero name and the known parameters for a full spec', () => {
    assert.equal(formatSpec('en', null), '');
    assert.equal(formatSpec('en', { brandText: 'Bar Luna' }), 'Sign text: Bar Luna');
    assert.equal(formatSpec('en', { sample: 'halo' }), 'Sample: Halo-lit letters');
    assert.equal(formatSpec('en', { brandText: 'Bar Luna', sample: 'halo' }), 'Sign text: Bar Luna\nSample: Halo-lit letters');
    const text = formatSpec('en', { brandText: 'Bar Luna', dimensions: '3.6m × 1.2m', returnDepth: null, material: 'brass' });
    assert.ok(text.includes('• Size: 3.6m × 1.2m') && text.includes('• Material: brass'));
    assert.ok(!/null|undefined|Return depth/.test(text));
  });

  it('leaves empty fields out of the WhatsApp message', () => {
    const text = formatWaMessage('en', { name: 'Ann', phone: '', company: '', email: '', city: 'Batumi', medium: '', notes: '' });
    assert.equal(text, 'Hello! I would like a price.\n\n*Name:* Ann\n*Installation city:* Batumi');
  });
});
