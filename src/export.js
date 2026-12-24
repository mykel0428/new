'use strict';
const { zipSync, strToU8 } = require('fflate');
const Core = require('../public/shared/core.js');
const COLS = ['Job', 'Date', 'File', 'Pages', 'Printer no.', 'Printer', 'Paper type', 'Paper size', 'Quality', 'Color', 'Copies', 'Mode', 'Amount (PHP)', 'Payment', 'Status'];
const local = t => { const d = new Date(t), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`; };
const row = j => [j.id, local(j.time), j.name, j.pageCount, '#' + (j.stationNo || 1), j.printer, Core.PAPER_TYPES[j.paperType], j.size === 'Custom' ? `${j.customW}x${j.customH}mm` : j.size, Core.QUALITIES[j.quality], j.color === 'color' ? 'Color' : 'B&W', j.copies, j.mode, j.amount / 100, j.mode === 'personal' ? 'free' : j.payment, j.status];

// A leading quote stops Excel from running a file name as a formula.
const cell = v => { let s = String(v ?? ''); if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
const csv = jobs => '\ufeff' + [COLS, ...jobs.map(row)].map(r => r.map(cell).join(',')).join('\r\n');

const x = s => String(s ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function xlsx(jobs) {
  const c = (v, s) => typeof v === 'number' ? `<c${s}><v>${v}</v></c>` : `<c${s} t="inlineStr"><is><t xml:space="preserve">${x(v)}</t></is></c>`;
  const rows = [`<row>${COLS.map(v => c(v, ' s="1"')).join('')}</row>`, ...jobs.map(j => `<row>${row(j).map((v, i) => c(v, i === 12 ? ' s="2"' : '')).join('')}</row>`)].join('');
  const widths = [10, 17, 42, 8, 11, 24, 20, 14, 16, 8, 8, 10, 14, 10, 12].map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('');
  const H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', M = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', O = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', P = 'http://schemas.openxmlformats.org/package/2006', T = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
  const f = {
    '[Content_Types].xml': `${H}<Types xmlns="${P}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${T}sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${T}worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${T}styles+xml"/></Types>`,
    '_rels/.rels': `${H}<Relationships xmlns="${P}/relationships"><Relationship Id="rId1" Type="${O}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `${H}<workbook xmlns="${M}" xmlns:r="${O}"><sheets><sheet name="Print jobs" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `${H}<Relationships xmlns="${P}/relationships"><Relationship Id="rId1" Type="${O}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${O}/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml': `${H}<styleSheet xmlns="${M}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs></styleSheet>`,
    'xl/worksheets/sheet1.xml': `${H}<worksheet xmlns="${M}"><cols>${widths}</cols><sheetData>${rows}</sheetData></worksheet>`
  };
  return Buffer.from(zipSync(Object.fromEntries(Object.entries(f).map(([k, v]) => [k, strToU8(v)]))));
}
module.exports = { csv, xlsx };
