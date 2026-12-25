// The site has two pages: the home page and the CAD generator.
export const CAD_PATH = '/cad';

// Unknown paths show the home page, as the server rewrite does
export function routeFromPath(pathname) {
  return pathname.replace(/\/+$/, '') === CAD_PATH ? 'cad' : 'home';
}

// The generator used to be a section of the home page, and spec links shared back then
// end in #workbench. Returns the address such a link should open now, or null.
export function legacyCadUrl({ pathname, search, hash }) {
  return routeFromPath(pathname) === 'home' && hash === '#workbench' ? `${CAD_PATH}${search}` : null;
}
