import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { legacyCadUrl, routeFromPath } from '../src/utils/route.js';

describe('routes', () => {
  it('opens the CAD page on /cad and the home page everywhere else', () => {
    assert.equal(routeFromPath('/cad'), 'cad');
    assert.equal(routeFromPath('/cad/'), 'cad');
    assert.equal(routeFromPath('/'), 'home');
    assert.equal(routeFromPath('/cadillac'), 'home');
  });

  it('sends spec links shared before the move to the CAD page with their parameters', () => {
    assert.equal(legacyCadUrl({ pathname: '/', search: '?w=4&text=A%25', hash: '#workbench' }), '/cad?w=4&text=A%25');
    assert.equal(legacyCadUrl({ pathname: '/', search: '?w=4', hash: '#archive' }), null);
    assert.equal(legacyCadUrl({ pathname: '/cad', search: '', hash: '#workbench' }), null);
  });
});
