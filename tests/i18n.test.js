import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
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

  it('keeps identical nested sign3d keys and archiveProjects count across locales', () => {
    const kaSign3d = Object.keys(translations.ka.sign3d).sort();
    for (const loc of ['en', 'ru']) {
      assert.deepEqual(Object.keys(translations[loc].sign3d).sort(), kaSign3d);
      assert.equal(translations[loc].archiveProjects.length, translations.ka.archiveProjects.length);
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
