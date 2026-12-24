'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const { execFile } = require('child_process');
const { PDFDocument, StandardFonts, rgb } = require('pdf-lib');
const { SIZES } = require('../public/shared/core.js');

const WIN = process.platform === 'win32';
const run = (cmd, args, timeout = 120000) => new Promise((ok, no) =>
  execFile(cmd, args, { timeout, windowsHide: true, maxBuffer: 1 << 24 }, (e, out, err) =>
    e ? no(new Error(e.killed ? 'Masyadong matagal, itinigil na' : (String(err).trim() || e.message).slice(0, 400))) : ok(String(out))));
const powershell = (args, t) => run('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', ...args], t);

// Real file type from its first bytes, never from its name.
function sniff(file) {
  const b = Buffer.alloc(1024), fd = fs.openSync(file, 'r');
  fs.readSync(fd, b, 0, 1024, 0); fs.closeSync(fd);
  if (b.includes('%PDF-')) return 'pdf';
  if (b[0] === 0xff && b[1] === 0xd8) return 'jpg';
  if (b.readUInt32BE(0) === 0x89504e47) return 'png';
  if (b.readUInt32BE(0) === 0x504b0304) return 'docx';
  if (b.readUInt32BE(0) === 0xd0cf11e0) return 'doc';
  return '';
}

function findOffice() {
  const c = WIN ? [process.env.ProgramFiles, process.env['ProgramFiles(x86)']].filter(Boolean).map(p => path.join(p, 'LibreOffice', 'program', 'soffice.exe'))
    : ['/usr/bin/soffice', '/Applications/LibreOffice.app/Contents/MacOS/soffice'];
  return c.find(f => fs.existsSync(f)) || '';
}

let chain = Promise.resolve(); // one conversion at a time; Word and LibreOffice both dislike company
function wordToPdf(src, out, ext, engine) {
  const job = chain.then(() => convertWord(src, out, ext, engine));
  chain = job.catch(() => {});
  return job;
}
async function convertWord(src, out, ext, engine) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 's2p-')), input = path.join(tmp, 'in.' + ext), errors = [];
  try {
    fs.copyFileSync(src, input);
    if (WIN && engine !== 'libreoffice') {
      try {
        await powershell(['-File', path.join(__dirname, '..', 'scripts', 'word2pdf.ps1'), input, out], 90000);
        if (fs.existsSync(out)) return 'Microsoft Word';
      } catch (e) { errors.push('Word: ' + e.message); }
    }
    if (engine !== 'word') {
      const so = findOffice();
      if (!so) errors.push('Walang LibreOffice');
      else try {
        await run(so, ['-env:UserInstallation=' + require('url').pathToFileURL(path.join(tmp, 'profile')).href, '--headless', '--convert-to', 'pdf', '--outdir', tmp, input]);
        if (fs.existsSync(path.join(tmp, 'in.pdf'))) { fs.copyFileSync(path.join(tmp, 'in.pdf'), out); return 'LibreOffice'; }
        errors.push('LibreOffice: walang nagawang PDF');
      } catch (e) { errors.push('LibreOffice: ' + e.message); }
    }
    throw new Error(errors.join(' | ') || 'Walang Microsoft Word sa PC');
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

async function loadPdf(file) {
  try { const d = await PDFDocument.load(fs.readFileSync(file)); if (!d.getPageCount()) throw new Error('walang page'); return d; }
  catch (e) { throw new Error(/encrypt/i.test(e.message) ? 'May password o naka-lock ang PDF. Alisin muna ang lock.' : 'Sira o hindi mabasa ang PDF'); }
}

const MM = 72 / 25.4;
const dims = o => (o.size === 'Custom' ? [o.customW, o.customH] : SIZES[o.size] || SIZES.A4).map(x => x * MM);

// One image per page, whole image visible, page turned to match the image.
async function imagesToPdf(files, o) {
  const pdf = await PDFDocument.create(), photo = ['4R', '5R', 'Custom'].includes(o.size);
  for (const f of files) {
    const img = await (sniff(f) === 'png' ? pdf.embedPng(fs.readFileSync(f)) : pdf.embedJpg(fs.readFileSync(f)));
    let [w, h] = dims(o);
    if (img.width > img.height !== w > h) [w, h] = [h, w];
    const m = photo ? 0 : 14, k = Math.min((w - 2 * m) / img.width, (h - 2 * m) / img.height);
    pdf.addPage([w, h]).drawImage(img, { x: (w - img.width * k) / 2, y: (h - img.height * k) / 2, width: img.width * k, height: img.height * k });
  }
  return pdf;
}

async function buildPrintPdf(prepared, o, pages, out) {
  const src = prepared.kind === 'images' ? await imagesToPdf(prepared.files, o) : await loadPdf(prepared.pdf);
  const pdf = await PDFDocument.create();
  for (const p of await pdf.copyPages(src, pages.map(n => n - 1))) pdf.addPage(p);
  fs.writeFileSync(out, await pdf.save());
}

async function testPage(out, shop, printer) {
  const pdf = await PDFDocument.create(), f = await pdf.embedFont(StandardFonts.HelveticaBold), p = pdf.addPage(dims({ size: 'A4' }));
  const ascii = s => s.replace(/[^\x20-\x7e]/g, '?');
  p.drawText('Test print OK', { x: 60, y: 740, size: 34, font: f });
  p.drawText(ascii(shop), { x: 60, y: 705, size: 16, font: f });
  p.drawText(ascii(printer), { x: 60, y: 680, size: 12, font: f });
  [[0, 0.65, 0.85], [0.85, 0.1, 0.5], [0.98, 0.85, 0.1], [0.1, 0.1, 0.1]].forEach((c, i) => p.drawRectangle({ x: 60 + i * 110, y: 540, width: 100, height: 100, color: rgb(...c) }));
  fs.writeFileSync(out, await pdf.save());
}
module.exports = { WIN, run, powershell, sniff, findOffice, wordToPdf, loadPdf, imagesToPdf, buildPrintPdf, testPage };
