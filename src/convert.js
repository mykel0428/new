'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const { execFile } = require('child_process');
const { PDFDocument, StandardFonts, rgb } = require('pdf-lib');
const MM = 72 / 25.4;

const WIN = process.platform === 'win32';
const run = (cmd, args, timeout = 120000, env = {}) => new Promise((ok, no) =>
  execFile(cmd, args, { timeout, windowsHide: true, maxBuffer: 1 << 24, env: { ...process.env, ...env } }, (e, out, err) =>
    e ? no(new Error(e.killed ? 'It took too long and was stopped' : (String(err).trim() || e.message).slice(0, 400))) : ok(String(out))));
const powershell = (args, t, env) => run('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', ...args], t, env);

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
      if (!so) errors.push('LibreOffice is not installed');
      else try {
        await run(so, ['-env:UserInstallation=' + require('url').pathToFileURL(path.join(tmp, 'profile')).href, '--headless', '--convert-to', 'pdf', '--outdir', tmp, input]);
        if (fs.existsSync(path.join(tmp, 'in.pdf'))) { fs.copyFileSync(path.join(tmp, 'in.pdf'), out); return 'LibreOffice'; }
        errors.push('LibreOffice: no PDF was made');
      } catch (e) { errors.push('LibreOffice: ' + e.message); }
    }
    throw new Error(errors.join(' | ') || 'Microsoft Word is not installed on this PC');
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

async function loadPdf(file) {
  try { const d = await PDFDocument.load(fs.readFileSync(file)); if (!d.getPageCount()) throw new Error('no pages'); return d; }
  catch (e) { throw new Error(/encrypt/i.test(e.message) ? 'This PDF is locked with a password. Remove the lock first.' : 'This PDF is damaged or cannot be read'); }
}

// A frame on the margin line and a centre cross show at a glance whether the paper is lined up.
async function testPage(out, shop, printer, margin) {
  const pdf = await PDFDocument.create(), f = await pdf.embedFont(StandardFonts.HelveticaBold), W = 210 * MM, H = 297 * MM, p = pdf.addPage([W, H]), m = margin * MM;
  const mid = (t, y, size) => { t = t.replace(/[^\x20-\x7e]/g, '?').slice(0, 70); p.drawText(t, { x: (W - f.widthOfTextAtSize(t, size)) / 2, y, size, font: f }); };
  p.drawRectangle({ x: m + 0.5, y: m + 0.5, width: W - 2 * m - 1, height: H - 2 * m - 1, borderWidth: 1, borderColor: rgb(0, 0, 0) });
  p.drawLine({ start: { x: W / 2 - 25, y: H / 2 }, end: { x: W / 2 + 25, y: H / 2 } }); p.drawLine({ start: { x: W / 2, y: H / 2 - 25 }, end: { x: W / 2, y: H / 2 + 25 } });
  mid('Test print OK', 740, 34); mid(shop, 705, 16); mid(printer, 682, 12); mid(`The frame should be ${margin} mm from every edge of the paper.`, 330, 12);
  [[0, 0.65, 0.85], [0.85, 0.1, 0.5], [0.98, 0.85, 0.1], [0.1, 0.1, 0.1]].forEach((c, i) => p.drawRectangle({ x: W / 2 - 215 + i * 110, y: 540, width: 100, height: 100, color: rgb(...c) }));
  fs.writeFileSync(out, await pdf.save());
}
module.exports = { WIN, run, powershell, sniff, findOffice, wordToPdf, loadPdf, testPage };
