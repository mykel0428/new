'use strict';
const fs = require('fs'), path = require('path');
const store = require('./store'), { WIN, run, powershell } = require('./convert');

const TEST = 'TEST PRINTER (PDF)';
let cache = [];

async function listPrinters() {
  let names = [];
  try {
    if (WIN) {
      const out = await powershell(['-Command', '[Console]::OutputEncoding=[Text.Encoding]::UTF8; ConvertTo-Json -Compress @(Get-CimInstance Win32_Printer | ForEach-Object { $_.Name })'], 20000);
      names = [].concat(JSON.parse(out.trim() || '[]'));
    } else names = (await run('lpstat', ['-e'], 8000)).split('\n').map(s => s.trim()).filter(Boolean);
  } catch (e) { console.error('Printer detect:', e.message); }
  return (cache = [...names, TEST]);
}
const known = () => cache;

function findSumatra() {
  const s = store.db.settings.sumatraPath;
  if (s) return fs.existsSync(s) ? s : '';
  const c = [process.env.LOCALAPPDATA, process.env.ProgramFiles, process.env['ProgramFiles(x86)']].filter(Boolean).map(p => path.join(p, 'SumatraPDF', 'SumatraPDF.exe'));
  try { // copy that comes with the pdf-to-printer package
    const d = path.dirname(require.resolve('pdf-to-printer'));
    for (const f of fs.readdirSync(d)) if (/^sumatra.*\.exe$/i.test(f)) c.push(path.join(d, f));
  } catch {}
  return c.find(f => fs.existsSync(f)) || '';
}

// A preset sends a paper/quality choice to another installed Windows printer that has those preferences saved.
function targetPrinter(o) {
  let best = o.printer, score = -1;
  for (const p of store.db.settings.presets) {
    if (p.printer && p.printer !== o.printer) continue;
    if (['paperType', 'size', 'quality'].some(k => p[k] && p[k] !== o[k])) continue;
    const s = ['paperType', 'size', 'quality', 'printer'].filter(k => p[k]).length;
    if (s > score) { best = p.target; score = s; }
  }
  return best;
}

function sumatraArgs(printer, file, o) {
  const s = ['fit', o.color === 'color' ? 'color' : 'monochrome', o.copies + 'x'];
  // Sumatra only knows the standard names. 4R, 5R and Custom use the size saved in the printer's own preferences.
  if (['A4', 'A5', 'A6', 'Letter', 'Legal'].includes(o.size)) s.push('paper=' + (o.size[0] === 'A' ? o.size : o.size.toLowerCase()));
  return ['-print-to', printer, '-print-settings', s.join(','), '-silent', file];
}

async function printPdf(file, o) {
  const printer = targetPrinter(o);
  if (printer === TEST) {
    const d = path.join(store.DATA, 'test-prints');
    fs.mkdirSync(d, { recursive: true });
    fs.copyFileSync(file, path.join(d, path.basename(file)));
    return printer;
  }
  if (WIN) {
    const exe = findSumatra();
    if (!exe) throw new Error('Walang SumatraPDF. Tingnan ang path sa Printer Settings.');
    if (!(await listPrinters()).includes(printer)) throw new Error('Hindi makita ang printer: ' + printer);
    await run(exe, sumatraArgs(printer, file, o), 180000);
  } else {
    const a = ['-d', printer, '-n', String(o.copies), '-o', 'fit-to-page', '-o', 'print-color-mode=' + (o.color === 'color' ? 'color' : 'monochrome')];
    if (['A4', 'A5', 'A6', 'Letter', 'Legal'].includes(o.size)) a.push('-o', 'media=' + o.size);
    await run('lp', [...a, file], 60000);
  }
  return printer;
}
module.exports = { TEST, listPrinters, known, findSumatra, targetPrinter, sumatraArgs, printPdf };
