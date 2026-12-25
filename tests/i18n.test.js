import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { SIGN_SAMPLES } from '../src/data/signSamples.js';
import { translations, getTranslation } from '../src/i18n/translations.js';

describe('i18n locales parity and accessor', () => {
  const locales = ['ka', 'en', 'ru'];

  it('keeps identical top-level keys across ka, en, and ru', () => {
    const kaKeys = Object.keys(translations.ka).sort();
    for (const loc of ['en', 'ru']) {
      const locKeys = Object.keys(translations[loc]).sort();
      assert.deepEqual(locKeys, kaKeys, `Locale "${loc}" keys diverged from "ka"`);
    }
  });

  it('keeps identical nested sign3d, cad and samples keys across locales', () => {
    const kaSign3d = Object.keys(translations.ka.sign3d).sort();
    for (const loc of ['en', 'ru']) {
      assert.deepEqual(Object.keys(translations[loc].cad), Object.keys(translations.ka.cad));
      assert.deepEqual(Object.keys(translations[loc].sign3d).sort(), kaSign3d);
      assert.deepEqual(Object.keys(translations[loc].samples).sort(), SIGN_SAMPLES.map((s) => s.id).sort());
      for (const { time } of SIGN_SAMPLES) assert.ok(translations[loc][time]);
    }
  });

  it('supports property access, interpolation, and fallback to ka', () => {
    for (const loc of locales) {
      const t = getTranslation(loc);
      assert.ok(typeof t.brandTagline === 'string' && t.brandTagline.length > 0);
      assert.ok(t('toastFileAttached', { name: 'logo.svg' }).includes('logo.svg'));
    }
    const fallback = getTranslation('fr');
    assert.equal(fallback.brandTagline, translations.ka.brandTagline);
  });
});
