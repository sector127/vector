// Files made from the CAD page: a cutting SVG at real size, an A4 PDF drawing and a picture for the inquiry
import { samplePath } from './signGeometry.js';

const mm = (v) => +v.toFixed(2);

/** The sign in millimetres: its outer size, the frame of a box or billboard, and where the outlines go */
export function layoutSign({ geometry, metrics, productType, width, height }) {
  const isLetters = productType === 'letters';
  const k = metrics.metresPerUnit * 1000;
  const w = isLetters ? metrics.lettersW * 1000 : width * 1000;
  const h = isLetters ? metrics.lettersH * 1000 : height * 1000;
  return {
    w,
    h,
    k,
    framed: !isLetters,
    x: w / 2 - (geometry.vbMinX + geometry.vbWidth / 2) * k,
    y: h / 2 - (geometry.vbMinY + geometry.vbHeight / 2) * k,
  };
}

/** 1 unit = 1 mm, outlines only, so it opens in CAD software at real size. pictureWidth: for a preview, with thicker lines */
export function buildCutSvg({ geometry, layout, pictureWidth }) {
  const { w, h, k, x, y, framed } = layout;
  const pad = pictureWidth ? Math.max(w, h) * 0.05 : 0;
  const line = pictureWidth ? Math.max(w, h) / 220 : 0.5;
  // An element's own scale must not make its line thicker or thinner than the rest
  const own = (m) => (m ? ` transform="matrix(${m.join(' ')})" stroke-width="${(line / k / Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]) || 1)).toFixed(6)}"` : '');
  const [vw, vh] = [mm(w + pad * 2), mm(h + pad * 2)];
  const size = pictureWidth
    ? `width="${pictureWidth}" height="${Math.round((pictureWidth * vh) / vw)}"`
    : `width="${vw}mm" height="${vh}mm"`;
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<svg xmlns="http://www.w3.org/2000/svg" ${size} viewBox="${mm(-pad)} ${mm(-pad)} ${vw} ${vh}">`,
    pictureWidth && `<rect x="${mm(-pad)}" y="${mm(-pad)}" width="${vw}" height="${vh}" fill="#ffffff"/>`,
    framed && `<rect id="frame" width="${mm(w)}" height="${mm(h)}" fill="none" stroke="#000000" stroke-width="${mm(line)}"/>`,
    `<g id="outlines" transform="translate(${x.toFixed(4)} ${y.toFixed(4)}) scale(${k.toFixed(6)})" fill="none" stroke="#000000" stroke-width="${(line / k).toFixed(6)}">`,
    ...geometry.paths.map(({ d, m }) => `<path d="${d.replace(/[^\w\s.,+-]/g, '')}"${own(m)}/>`),
    '</g>',
    '</svg>',
  ].filter(Boolean).join('\n');
}

/** The drawing as a small JPEG that travels with the inquiry */
export async function signPicture(geometry, layout) {
  // Tall signs get a narrower picture, so neither side passes 1200 px
  const pictureWidth = Math.round(1200 * Math.min(1, layout.w / layout.h));
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(buildCutSvg({ geometry, layout, pictureWidth }))}`;
  await img.decode();
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  canvas.getContext('2d').drawImage(img, 0, 0);
  return { dataUrl: canvas.toDataURL('image/jpeg', 0.85), width: canvas.width, height: canvas.height };
}

const SCALES = [1, 2, 5, 10, 15, 20, 25, 30, 40, 50, 75, 100, 150, 200];
export const pickScale = (w, h, maxW, maxH) => SCALES.find((s) => w / s <= maxW && h / s <= maxH) || SCALES.at(-1);

const GEORGIAN = /[\u10a0-\u10ff\u1c90-\u1cbf]+/;

async function toBase64(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Font failed to load: ${url}`);
  const bytes = new Uint8Array(await res.arrayBuffer());
  let s = '';
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(s);
}

/** A4 landscape drawing, true to the scale it names. rows: [label, value]; copy: { title, scale, note, contacts } */
export async function buildPdf({ geometry, layout, rows, copy, cm }) {
  const [{ jsPDF }, georgian, latin] = await Promise.all([
    import('jspdf'),
    toBase64('/fonts/sign/NotoSansGeorgian-Bold-sign.ttf'),
    toBase64('/fonts/sign/NotoSans-Bold-sign.ttf'),
  ]);
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  doc.addFileToVFS('ka.ttf', georgian);
  doc.addFont('ka.ttf', 'ka', 'normal');
  doc.addFileToVFS('la.ttf', latin);
  doc.addFont('la.ttf', 'la', 'normal');

  // Georgian and Latin letters live in two fonts, so a line is written piece by piece
  const write = (text, x, y, { size = 10, gray = 20, align = 'left', angle = 0 } = {}) => {
    doc.setFontSize(size);
    doc.setTextColor(gray);
    const parts = String(text).split(/([\u10a0-\u10ff\u1c90-\u1cbf]+)/).filter(Boolean).map((part) => {
      const font = GEORGIAN.test(part) ? 'ka' : 'la';
      doc.setFont(font, 'normal');
      return { part, font, w: doc.getTextWidth(part) };
    });
    const total = parts.reduce((sum, p) => sum + p.w, 0);
    let at = align === 'right' ? -total : align === 'center' ? -total / 2 : 0;
    parts.forEach(({ part, font, w }) => {
      doc.setFont(font, 'normal');
      if (angle) doc.text(part, x, y - at, { angle });
      else doc.text(part, x + at, y);
      at += w;
    });
    return total;
  };
  const wrap = (text, x, y, maxW, opts) => {
    let line = '';
    let row = y;
    const width = (s) => {
      doc.setFontSize(opts.size);
      return s.split(/([\u10a0-\u10ff\u1c90-\u1cbf]+)/).filter(Boolean).reduce((sum, p) => {
        doc.setFont(GEORGIAN.test(p) ? 'ka' : 'la', 'normal');
        return sum + doc.getTextWidth(p);
      }, 0);
    };
    text.split(' ').forEach((word) => {
      const next = line ? `${line} ${word}` : word;
      if (width(next) > maxW && line) {
        write(line, x, row, opts);
        row += opts.size * 0.5;
        line = word;
      } else line = next;
    });
    write(line, x, row, opts);
  };

  write('VECTOR HUB', 15, 20, { size: 16 });
  write(copy.title, 282, 20, { size: 11, align: 'right' });
  doc.setDrawColor(20);
  doc.setLineWidth(0.4);
  doc.line(15, 25, 282, 25);

  // Drawing: 15–195 mm across, 25–180 mm down
  const area = { cx: 109, cy: 107, w: 158, h: 118 };
  const scale = pickScale(layout.w, layout.h, area.w, area.h);
  const [w, h] = [layout.w / scale, layout.h / scale];
  const [left, top] = [area.cx - w / 2, area.cy - h / 2];
  const k = layout.k / scale;
  doc.setLineWidth(0.3);
  if (layout.framed) doc.rect(left, top, w, h);
  geometry.paths.forEach((path) => {
    samplePath(path, 0.25 / k).forEach((line) => {
      const pts = line.map(([px, py]) => [left + layout.x / scale + px * k, top + layout.y / scale + py * k]);
      doc.lines(pts.slice(1).map((p, i) => [p[0] - pts[i][0], p[1] - pts[i][1]]), pts[0][0], pts[0][1]);
    });
  });

  doc.setLineWidth(0.2);
  const dimY = top - 7;
  doc.line(left, dimY, left + w, dimY);
  [left, left + w].forEach((x) => doc.line(x, dimY - 1.5, x, dimY + 1.5));
  write(`${Math.round(layout.w / 10)} ${cm}`, area.cx, dimY - 2.5, { align: 'center' });
  const dimX = left + w + 7;
  doc.line(dimX, top, dimX, top + h);
  [top, top + h].forEach((y) => doc.line(dimX - 1.5, y, dimX + 1.5, y));
  write(`${Math.round(layout.h / 10)} ${cm}`, dimX + 5, area.cy, { align: 'center', angle: 90 });

  // Data
  doc.setDrawColor(200);
  let y = 36;
  [...rows, [copy.scale, `1:${scale}`]].forEach(([label, value]) => {
    write(label, 207, y, { size: 9, gray: 90 });
    write(value, 282, y, { size: 9, align: 'right' });
    doc.line(207, y + 3, 282, y + 3);
    y += 9;
  });

  doc.setDrawColor(20);
  doc.line(15, 184, 282, 184);
  wrap(copy.note, 15, 191, 170, { size: 9, gray: 90 });
  copy.contacts.forEach((c, i) => write(c, 282, 191 + i * 5, { size: 9, gray: 90, align: 'right' }));
  return doc;
}
