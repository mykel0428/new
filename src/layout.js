'use strict';
// Places every page on the chosen paper: same margin on all sides, always centred.
const fs = require('fs'), zlib = require('zlib');
const { PDFDocument } = require('pdf-lib'), { PDFiumLibrary } = require('@hyzyla/pdfium');
const { SIZES, PHOTO_SIZES } = require('../public/shared/core.js');

const MM = 72 / 25.4;
const MAX_ZOOM = 1.45;    // enough to use up wide document margins; a page with one short line must not become a banner
const MAX_STRETCH = 1.25;  // evens out the shape difference between paper sizes, such as an A4 file on Letter
let lib;
const pdfium = () => (lib = lib || PDFiumLibrary.init({}));

async function withPdf(bytes, fn) {
  const doc = await (await pdfium()).loadDocument(bytes);
  try { return await fn(doc); } finally { doc.destroy(); }
}

// Printed area of each page as seen by a reader: {w, h, box:[left, top, right, bottom]} in points. box is null when blank.
const inkBoxes = async bytes => {
  // PDFium rounds page sizes to whole points, so the exact ones come from the file itself
  const exact = (await PDFDocument.load(bytes)).getPages().map(p => { const c = p.getCropBox(); return p.getRotation().angle % 180 ? [c.height, c.width] : [c.width, c.height]; });
  return withPdf(bytes, async doc => {
  const out = [];
  for (let i = 0; i < doc.getPageCount(); i++) {
    const page = doc.getPage(i), [w, h] = exact[i];
    const scale = Math.min(1.5, 1400 / Math.max(w, h));
    const r = await page.render({ scale, render: 'bitmap', colorSpace: 'Gray', renderFormFields: true });
    let x0 = r.width, y0 = r.height, x1 = -1, y1 = -1;
    const stride = r.data.length / r.height;
    for (let y = 0; y < r.height; y++) for (let x = 0; x < r.width; x++) if (r.data[y * stride + x] < 248) {
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    const kx = w / r.width, ky = h / r.height;
    out.push({ w, h, box: x1 < 0 ? null : [Math.max(0, (x0 - 1) * kx), Math.max(0, (y0 - 1) * ky), Math.min(w, (x1 + 2) * kx), Math.min(h, (y1 + 2) * ky)] });
  }
  return out;
  });
};

const sheetFor = (o, landscape) => {
  const [w, h] = (o.size === 'Custom' ? [o.customW, o.customH] : SIZES[o.size]).map(x => x * MM);
  return landscape === (w > h) ? [w, h] : [h, w];
};
const marginFor = (o, mm) => (PHOTO_SIZES.includes(o.size) ? 0 : mm * MM);

// Horizontal and vertical scale that make `w` x `h` fill the space inside the margins without cutting anything.
function fillScale(w, h, availW, availH, cap = Infinity) {
  const a = Math.min(availW / w, cap), b = Math.min(availH / h, cap), s = Math.min(a, b);
  // A clearly different shape, such as half a page of text, keeps its proportions
  return Math.max(a, b) / s > 1.6 ? [s, s] : [Math.min(a, s * MAX_STRETCH), Math.min(b, s * MAX_STRETCH)];
}

async function layoutPdf(bytes, boxes, o, pages, marginMm) {
  const src = await PDFDocument.load(bytes), pdf = await PDFDocument.create(), m = marginFor(o, marginMm);
  // Pages of the same shape share one printed area, so text size and position stay the same from page to page.
  const groups = {}, key = b => Math.round(b.w) + 'x' + Math.round(b.h);
  for (const n of pages) {
    const b = boxes[n - 1]; if (!b.box) continue;
    const g = groups[key(b)];
    groups[key(b)] = g ? [Math.min(g[0], b.box[0]), Math.min(g[1], b.box[1]), Math.max(g[2], b.box[2]), Math.max(g[3], b.box[3])] : b.box;
  }
  const copied = await pdf.copyPages(src, pages.map(n => n - 1));
  copied.forEach((page, i) => {
    const b = boxes[pages[i] - 1], [W, H] = sheetFor(o, b.w > b.h), base = Math.min(W / b.w, H / b.h);
    let u = [0, 0, b.w, b.h], sx = base, sy = base;
    if (o.fit !== 'original' && groups[key(b)]) {
      u = groups[key(b)];
      [sx, sy] = fillScale(u[2] - u[0], u[3] - u[1], W - 2 * m, H - 2 * m, base * MAX_ZOOM);
      // A full page fills its own height exactly, even when it starts lower because of a heading.
      // A partly filled last page starts at the same top line as the others.
      const all = u[3] - u[1], own = b.box ? b.box[3] - b.box[1] : all;
      if (own >= all * 0.85) { if (b.box) u = [u[0], b.box[1], u[2], b.box[3]]; sy *= all / own; }
      else u = [u[0], b.box[1], u[2], b.box[1] + all];
    }
    // Sheet edges in the reader's coordinates (origin top left, original scale)
    const L = (u[0] + u[2]) / 2 - W / sx / 2, T = (u[1] + u[3]) / 2 - H / sy / 2, R = L + W / sx, B = T + H / sy;
    const c = page.getCropBox(), rot = ((page.getRotation().angle % 360) + 360) % 360;
    let x0, y0, x1, y1, kx = sx, ky = sy;
    if (rot === 90) { x0 = c.x + T; x1 = c.x + B; y0 = c.y + L; y1 = c.y + R; }
    else if (rot === 180) { x0 = c.x + b.w - R; x1 = c.x + b.w - L; y0 = c.y + T; y1 = c.y + B; }
    else if (rot === 270) { x0 = c.x + b.h - B; x1 = c.x + b.h - T; y0 = c.y + b.w - R; y1 = c.y + b.w - L; }
    else { x0 = c.x + L; x1 = c.x + R; y0 = c.y + b.h - B; y1 = c.y + b.h - T; }
    if (rot % 180) { kx = sy; ky = sx; }
    // Scale the page, and clip to its old edges so hidden bleed or crop marks do not appear
    const ctx = pdf.context, n = v => v.toFixed(5), stream = t => ctx.register(ctx.stream(t));
    page.node.normalize();
    page.node.wrapContentStreams(stream(`q ${n(kx)} 0 0 ${n(ky)} 0 0 cm ${n(c.x)} ${n(c.y)} ${n(c.width)} ${n(c.height)} re W n\n`), stream('\nQ'));
    page.scaleAnnotations(kx, ky);
    const box = [x0 * kx, y0 * ky, (x1 - x0) * kx, (y1 - y0) * ky];
    page.setMediaBox(...box); page.setCropBox(...box); page.setBleedBox(...box); page.setTrimBox(...box); page.setArtBox(...box);
    pdf.addPage(page);
  });
  return Buffer.from(await pdf.save());
}

async function layoutImages(files, o, pages, marginMm, isScan) {
  const pdf = await PDFDocument.create(), m = marginFor(o, marginMm);
  const { pushGraphicsState, popGraphicsState, rectangle, clip, endPath } = require('pdf-lib');
  for (const n of pages) {
    const bytes = fs.readFileSync(files[n - 1]), img = await (bytes[0] === 0x89 ? pdf.embedPng(bytes) : pdf.embedJpg(bytes));
    const [W, H] = sheetFor(o, img.width > img.height), aw = W - 2 * m, ah = H - 2 * m, fits = Math.min(aw / img.width, ah / img.height);
    let sx = fits, sy = fits;
    if (o.fit !== 'original') {
      if (isScan) [sx, sy] = fillScale(img.width, img.height, aw, ah);        // never cut a document
      else sx = sy = Math.max(aw / img.width, ah / img.height);                // photo: fill the frame, trim the overflow evenly
    }
    const w = img.width * sx, h = img.height * sy, p = pdf.addPage([W, H]);
    p.pushOperators(pushGraphicsState(), rectangle(m, m, aw, ah), clip(), endPath());
    p.drawImage(img, { x: (W - w) / 2, y: (H - h) / 2, width: w, height: h });
    p.pushOperators(popGraphicsState());
  }
  return Buffer.from(await pdf.save());
}

async function layout(p, o, pages, marginMm) {
  if (p.kind === 'images') return layoutImages(p.files, o, pages, marginMm, p.isScan);
  const bytes = fs.readFileSync(p.pdf);
  p.boxes = p.boxes || await inkBoxes(bytes);
  return layoutPdf(bytes, p.boxes, o, pages, marginMm);
}

function crc32(buf) { let c = ~0; for (const b of buf) { c ^= b; for (let k = 0; k < 8; k++) c = c >>> 1 ^ (c & 1 ? 0xedb88320 : 0); } return ~c >>> 0; }
function png(data, w, h, ch) {
  const raw = Buffer.alloc((w * ch + 1) * h), src = Buffer.from(data.buffer, data.byteOffset, data.length);
  for (let y = 0; y < h; y++) src.copy(raw, y * (w * ch + 1) + 1, y * w * ch, (y + 1) * w * ch);
  const chunk = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), o = Buffer.alloc(8 + b.length); o.writeUInt32BE(d.length, 0); b.copy(o, 4); o.writeUInt32BE(crc32(b), 4 + b.length); return o; };
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = ch === 1 ? 0 : 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw, { level: 3 })), chunk('IEND', Buffer.alloc(0))]);
}
// Picture of the first page exactly as it will be printed
const previewPng = (bytes, color) => withPdf(bytes, async doc => {
  const page = doc.getPage(0), s = page.getOriginalSize ? page.getOriginalSize() : page.getSize(), r = await page.render({ scale: 760 / Math.max(s.originalWidth, s.originalHeight), render: 'bitmap', colorSpace: color ? 'RGBA' : 'Gray', renderFormFields: true });
  return png(r.data, r.width, r.height, color ? 4 : 1);
});

module.exports = { layout, inkBoxes, previewPng, sheetFor, MM };
