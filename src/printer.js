'use strict';
const fs = require('fs'), path = require('path');
const { SIZES, PHOTO_SIZES } = require('../public/shared/core.js');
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
  let best = o.printer, score = 0;
  for (const p of store.db.settings.presets) {
    if (p.printer && p.printer !== o.printer) continue;
    if (['paperType', 'size', 'quality'].some(k => p[k] && p[k] !== o[k])) continue;
    const s = ['paperType', 'size', 'quality', 'printer'].filter(k => p[k]).length;
    if (s >= score) { best = p.target; score = s; }
  }
  return best;
}

// Paper sizes the driver really offers: [{kind, name, w, h}] in millimetres
const papers = new Map();
async function paperList(printer) {
  const c = papers.get(printer);
  if (c && Date.now() - c.time < 600e3) return c.list;
  const out = await powershell(['-Command', '[Console]::OutputEncoding=[Text.Encoding]::UTF8; Add-Type -AssemblyName System.Drawing; $s=New-Object System.Drawing.Printing.PrinterSettings; $s.PrinterName=$env:S2P_PRINTER; ConvertTo-Json -Compress @($s.PaperSizes | ForEach-Object { @{kind=$_.RawKind;name=$_.PaperName;w=$_.Width*0.254;h=$_.Height*0.254} })'], 30000, { S2P_PRINTER: printer });
  const list = [].concat(JSON.parse(out.trim() || '[]'));
  papers.set(printer, { time: Date.now(), list });
  return list;
}
// Match by measurement because every brand names Folio and photo paper differently.
function matchPaper(list, o) {
  const [w, h] = o.size === 'Custom' ? [o.customW, o.customH] : SIZES[o.size], photo = PHOTO_SIZES.includes(o.size);
  const off = p => Math.min(Math.max(Math.abs(p.w - w), Math.abs(p.h - h)), Math.max(Math.abs(p.w - h), Math.abs(p.h - w)));
  const rank = p => off(p) + (/border\s*less|no margin/i.test(p.name) === photo ? 0 : 1.5);
  return list.filter(p => off(p) <= 2.5).sort((a, b) => rank(a) - rank(b))[0] || null;
}
function sumatraArgs(printer, file, o, paper) {
  // "fit" keeps our finished page at full size and centres it on the physical paper
  const s = [o.size === 'Custom' && !paper ? 'shrink' : 'fit', o.color === 'color' ? 'color' : 'monochrome', o.copies + 'x'];
  if (paper) s.push('paperkind=' + paper.kind);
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
    if (!exe) throw new Error('SumatraPDF was not found. Check its path in Settings.');
    if (!(await listPrinters()).includes(printer)) throw new Error('Printer not found: ' + printer);
    const list = await paperList(printer).catch(e => { console.error('Paper sizes:', e.message); return []; });
    const paper = matchPaper(list, o);
    // Printing on whatever paper happens to be the default would spoil the margins. A preset or a custom size is set by hand.
    if (!paper && list.length && printer === o.printer && o.size !== 'Custom') throw new Error(`${printer} has no ${o.size} paper size. Add it in the Windows printer preferences, or set a preset in Settings.`);
    await run(exe, sumatraArgs(printer, file, o, paper || (list.length ? null : { A4: { kind: 9 }, A5: { kind: 11 }, Letter: { kind: 1 }, Folio: { kind: 14 }, Legal: { kind: 5 }, A6: { kind: 70 } }[o.size])), 180000);
  } else {
    const a = ['-d', printer, '-n', String(o.copies), '-o', 'fit-to-page', '-o', 'print-color-mode=' + (o.color === 'color' ? 'color' : 'monochrome')];
    const [w, h] = o.size === 'Custom' ? [o.customW, o.customH] : SIZES[o.size];
    a.push('-o', `media=Custom.${w}x${h}mm`);
    await run('lp', [...a, file], 60000);
  }
  return printer;
}
module.exports = { TEST, listPrinters, known, findSumatra, matchPaper, targetPrinter, sumatraArgs, printPdf };
