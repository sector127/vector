// Outlines for the CAD page. A name and an SVG file both become the same thing:
// { paths, vbMinX, vbMinY, vbWidth, vbHeight, contourCount, totalLengthPx, areaPx, solid }
// paths: [{ d, m }], where m is the element's own transform [a, b, c, d, e, f] in an SVG file, if any
import { pickFont } from './signFonts.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const SHAPES = 'path, polygon, polyline, circle, rect, ellipse, line';
const num = (el, name) => parseFloat(el.getAttribute(name)) || 0;

function shapeToPath(el) {
  switch (el.tagName.toLowerCase()) {
    case 'path': return el.getAttribute('d') || '';
    case 'polygon':
    case 'polyline': {
      const pts = (el.getAttribute('points') || '').trim().split(/[\s,]+/);
      if (pts.length < 4) return '';
      let d = `M ${pts[0]} ${pts[1]}`;
      for (let i = 2; i + 1 < pts.length; i += 2) d += ` L ${pts[i]} ${pts[i + 1]}`;
      return el.tagName.toLowerCase() === 'polygon' ? `${d} Z` : d;
    }
    case 'rect': {
      const [x, y, w, h] = ['x', 'y', 'width', 'height'].map((n) => num(el, n));
      const r = Math.min(num(el, 'rx') || num(el, 'ry'), w / 2, h / 2);
      if (!w || !h) return '';
      if (!r) return `M ${x} ${y} h ${w} v ${h} h ${-w} Z`;
      const arc = (dx, dy) => `a ${r} ${r} 0 0 1 ${dx} ${dy}`;
      return `M ${x + r} ${y} h ${w - 2 * r} ${arc(r, r)} v ${h - 2 * r} ${arc(-r, r)} h ${2 * r - w} ${arc(-r, -r)} v ${2 * r - h} ${arc(r, -r)} Z`;
    }
    case 'circle':
    case 'ellipse': {
      const cx = num(el, 'cx');
      const cy = num(el, 'cy');
      const rx = num(el, 'r') || num(el, 'rx');
      const ry = num(el, 'r') || num(el, 'ry');
      if (!rx || !ry) return '';
      return `M ${cx - rx} ${cy} A ${rx} ${ry} 0 1 0 ${cx + rx} ${cy} A ${rx} ${ry} 0 1 0 ${cx - rx} ${cy} Z`;
    }
    case 'line': return `M ${num(el, 'x1')} ${num(el, 'y1')} L ${num(el, 'x2')} ${num(el, 'y2')}`;
    default: return '';
  }
}

// A path as polylines, step units apart (400 pieces if not given); a jump longer than one step starts another contour
export function samplePath({ d, m }, step) {
  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('d', d);
  const length = path.getTotalLength();
  if (!(length > 0)) return [];
  const n = step ? Math.min(4000, Math.max(24, Math.ceil(length / step))) : 400;
  const lines = [];
  let prev = null;
  for (let i = 0; i <= n; i++) {
    const { x, y } = path.getPointAtLength((length * i) / n);
    if (!prev || Math.hypot(x - prev[0], y - prev[1]) > (length / n) * 1.5) lines.push([]);
    prev = [x, y];
    lines[lines.length - 1].push(prev);
  }
  const move = m ? ([x, y]) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]] : (p) => p;
  return lines.filter((l) => l.length > 1).map((l) => l.map(move));
}

// The element's own and inherited transform="…" as one matrix, or null
function matrixOf(el, root) {
  let m = null;
  for (let node = el; node && node !== root; node = node.parentElement) {
    const value = node.getAttribute('transform');
    if (!value) continue;
    const g = document.createElementNS(SVG_NS, 'g');
    g.setAttribute('transform', value);
    const own = g.transform.baseVal.consolidate()?.matrix;
    if (own) m = m ? own.multiply(m) : own;
  }
  return m && [m.a, m.b, m.c, m.d, m.e, m.f];
}

const transformedLength = (path) => samplePath(path)
  .reduce((sum, l) => sum + l.slice(1).reduce((s, [x, y], i) => s + Math.hypot(x - l[i][0], y - l[i][1]), 0), 0);

function measure(paths, extra) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.style.cssText = 'position:absolute;visibility:hidden;width:0;height:0';
  document.body.appendChild(svg);
  let totalLengthPx = 0;
  paths.forEach(({ d, m }) => {
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', d);
    if (m) path.setAttribute('transform', `matrix(${m.join(' ')})`);
    svg.appendChild(path);
    totalLengthPx += m ? transformedLength({ d, m }) : path.getTotalLength();
  });
  const box = svg.getBBox();
  svg.remove();
  if (!(totalLengthPx > 0) || !(box.width > 0) || !(box.height > 0)) return null;
  return {
    paths,
    vbMinX: box.x,
    vbMinY: box.y,
    vbWidth: box.width,
    vbHeight: box.height,
    contourCount: paths.reduce((sum, { d }) => sum + (d.match(/m/gi) || []).length, 0),
    totalLengthPx,
    ...extra,
  };
}

/** Outlines of an SVG file; null when there is nothing to cut in it */
export function svgGeometry(svgText) {
  try {
    const svg = new DOMParser().parseFromString(svgText, 'image/svg+xml').querySelector('svg');
    if (!svg) return null;
    const paths = [];
    svg.querySelectorAll(SHAPES).forEach((el) => {
      if (el.closest('defs, clipPath, mask, symbol, pattern, marker')) return;
      const d = shapeToPath(el);
      if (d) paths.push({ d, m: matrixOf(el, svg) });
    });
    return paths.length ? measure(paths, { hasText: !!svg.querySelector('text') }) : null;
  } catch (err) {
    console.error('Failed to read the SVG:', err);
    return null;
  }
}

// Signed area of one glyph contour; counters run the other way round, so a sum gives the face
function contourArea(commands) {
  let area = 0;
  let x0 = 0;
  let y0 = 0;
  let start = [0, 0];
  const to = (x, y) => {
    area += (x0 * y - x * y0) / 2;
    x0 = x;
    y0 = y;
  };
  commands.forEach((c) => {
    if (c.type === 'M') {
      [x0, y0] = [c.x, c.y];
      start = [c.x, c.y];
    } else if (c.type === 'L') to(c.x, c.y);
    else if (c.type === 'Q' || c.type === 'C') {
      const [sx, sy] = [x0, y0];
      for (let i = 1; i <= 8; i++) {
        const t = i / 8;
        const u = 1 - t;
        if (c.type === 'Q') to(u * u * sx + 2 * u * t * c.x1 + t * t * c.x, u * u * sy + 2 * u * t * c.y1 + t * t * c.y);
        else {
          to(
            u ** 3 * sx + 3 * u * u * t * c.x1 + 3 * u * t * t * c.x2 + t ** 3 * c.x,
            u ** 3 * sy + 3 * u * u * t * c.y1 + 3 * u * t * t * c.y2 + t ** 3 * c.y,
          );
        }
      }
    } else to(start[0], start[1]);
  });
  return area;
}

/** Outlines of a name, one path per letter, 100 units to the em. fonts: from loadSignFonts() */
export function textOutlines(fonts, text) {
  const EM = 100;
  const paths = [];
  let areaPx = 0;
  let x = 0;
  let prev = null;
  for (const ch of Array.from(text)) {
    const hit = ch === ' ' ? null : pickFont(fonts, ch);
    if (!hit) {
      if (ch === ' ') x += 0.3 * EM;
      prev = null;
      continue;
    }
    const scale = EM / hit.font.unitsPerEm;
    if (prev?.font === hit.font) x += hit.font.getKerningValue(prev.glyph, hit.glyph) * scale;
    const path = hit.glyph.getPath(x, 0, EM);
    if (path.commands.length) {
      paths.push(path.toPathData(2));
      areaPx += Math.abs(contourArea(path.commands));
    }
    x += hit.glyph.advanceWidth * scale + 0.02 * EM;
    prev = hit;
  }
  return { paths, areaPx };
}

export function textGeometry(fonts, text) {
  const { paths, areaPx } = textOutlines(fonts, text);
  return paths.length ? measure(paths.map((d) => ({ d })), { areaPx, solid: true }) : null;
}
