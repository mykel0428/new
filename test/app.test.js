'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path');
const { spawn, spawnSync } = require('child_process');
const { PDFDocument } = require('pdf-lib');
const Core = require('../public/shared/core.js');

const DATA = fs.mkdtempSync(path.join(os.tmpdir(), 's2p-test-')), A = 'http://127.0.0.1:18788', H = { 'x-s2p': '1', 'Content-Type': 'application/json' };
let srv, token, printerName, cookie;
const state = async () => (await fetch(A + '/api/state')).json();
const set = b => fetch(A + '/api/settings', { method: 'POST', headers: H, body: JSON.stringify(b) });
const base = () => `http://127.0.0.1:18789/p/${token}/api/`;
const cust = async (p, body, c = cookie) => { const f = body instanceof FormData, r = await fetch(base() + p, { method: body ? 'POST' : 'GET', headers: { cookie: c, ...(body && !f ? { 'Content-Type': 'application/json' } : {}) }, body: f ? body : body && JSON.stringify(body) }); return { status: r.status, body: await r.json() }; };
const pdf = async n => { const d = await PDFDocument.create(); for (let i = 1; i <= n; i++) d.addPage([500, 700 + i]); return new Blob([await d.save()]); };
const send = async (blob, name) => { const f = new FormData(); f.append('files', blob, name); return cust('prepare', f); };
const opt = { paperType: 'plain', quality: 'standard', size: 'A4', color: 'bw', copies: 1, pages: '' };
const settle = async id => { for (let i = 0; i < 60; i++) { const j = (await cust('job/' + id)).body; if (!['queued', 'printing'].includes(j.status)) return j; await new Promise(r => setTimeout(r, 100)); } };

test.before(async () => {
  srv = spawn(process.execPath, ['server.js'], { cwd: path.join(__dirname, '..'), env: { ...process.env, S2P_DATA: DATA, ADMIN_PORT: 18788, CUSTOMER_PORT: 18789, NO_OPEN: 1 }, stdio: ['ignore', 'ignore', 'inherit'] });
  for (let i = 0; ; i++) { try { const s = await state(); if (s.printers.length) { token = s.settings.token; printerName = s.testPrinter; break; } } catch (e) { if (i > 80) throw e; } await new Promise(r => setTimeout(r, 100)); }
  assert.equal((await set({ mode: 'business', printer: printerName, setupDone: true })).status, 200);
  cookie = (await fetch(base() + 'config')).headers.get('set-cookie').split(';')[0];
});
test.after(() => { srv.kill(); fs.rmSync(DATA, { recursive: true, force: true }); });

test('page ranges', () => {
  assert.deepEqual(Core.parsePages('5, 1-3,2', 6), [1, 2, 3, 5]); assert.equal(Core.parsePages('', 4).length, 4);
  for (const bad of ['0', '7', '3-1', 'x', '1,,2']) assert.throws(() => Core.parsePages(bad, 6));
});
test('most specific price wins, personal is always free', () => {
  const c = { mode: 'business', priceBw: 500, priceColor: 1000, rates: [{ paperType: 'glossy', size: '', printer: '', bw: null, color: 3000 }, { paperType: 'glossy', size: '4R', printer: '', bw: null, color: 2000 }] };
  assert.equal(Core.pagePrice(c, { paperType: 'glossy', size: '4R', color: 'color' }), 2000); assert.equal(Core.pagePrice(c, { paperType: 'glossy', size: 'A4', color: 'color' }), 3000);
  assert.equal(Core.pagePrice(c, { paperType: 'glossy', size: 'A4', color: 'bw' }), 500); assert.equal(Core.pagePrice({ ...c, mode: 'personal' }, { paperType: 'glossy', size: 'A4', color: 'color' }), 0);
});
test('Sumatra arguments', () => {
  const { sumatraArgs } = require('../src/printer');
  assert.deepEqual(sumatraArgs('EPSON', 'a.pdf', { color: 'bw', copies: 2, size: 'Legal' }), ['-print-to', 'EPSON', '-print-settings', 'fit,monochrome,2x,paper=legal', '-silent', 'a.pdf']);
  assert.ok(!sumatraArgs('E', 'a', { color: 'color', copies: 1, size: '4R' })[3].includes('paper='));
});
test('business job: prints only the chosen page and records the price', async () => {
  const p = (await send(await pdf(3), 'Résumé ñ.pdf')).body; assert.equal(p.pages, 3); assert.equal(p.name, 'Résumé ñ.pdf');
  assert.equal((await cust('print', { ...opt, id: p.id, pages: '2', copies: 2, expect: 1 })).status, 409);
  const r = await cust('print', { ...opt, id: p.id, pages: '2', copies: 2, expect: 1000 }); assert.equal(r.status, 200, r.body.error);
  const j = await settle(r.body.id); assert.equal(j.status, 'sent'); assert.equal(j.amount, 1000);
  const out = fs.readdirSync(DATA + '/test-prints').map(f => DATA + '/test-prints/' + f).pop(), d = await PDFDocument.load(fs.readFileSync(out));
  assert.equal(d.getPageCount(), 1); assert.equal(d.getPage(0).getHeight(), 702);
  await fetch(`${A}/api/jobs/${r.body.id}/paid`, { method: 'POST', headers: H }); assert.equal((await state()).today.paid, 1000);
});
test('personal mode is free and sends no prices to phones', async () => {
  await set({ mode: 'personal' });
  const c = (await cust('config')).body; assert.equal(c.mode, 'personal'); assert.ok(!('priceBw' in c) && !('rates' in c));
  const p = (await send(await pdf(1), 'a.pdf')).body, j = await settle((await cust('print', { ...opt, id: p.id, color: 'color' })).body.id);
  assert.equal(j.amount, 0); assert.equal(j.status, 'sent'); await set({ mode: 'business' });
});
test('approval, other sessions, password and lockout', async () => {
  await set({ autoPrint: false });
  let p = (await send(await pdf(1), 'a.pdf')).body; const other = 's2p=' + 'a'.repeat(32);
  assert.equal((await cust('print', { ...opt, id: p.id }, other)).status, 404);
  const id = (await cust('print', { ...opt, id: p.id })).body.id;
  assert.equal((await cust('job/' + id)).body.status, 'approval'); assert.equal((await cust('job/' + id, null, other)).status, 404);
  await fetch(`${A}/api/jobs/${id}/approve`, { method: 'POST', headers: H }); assert.equal((await settle(id)).status, 'sent');
  assert.equal((await set({ requirePassword: true })).status, 400); assert.equal((await set({ requirePassword: true, password: '2468', autoPrint: true })).status, 200);
  p = (await send(await pdf(1), 'a.pdf')).body;
  for (let i = 0; i < 5; i++) assert.equal((await cust('print', { ...opt, id: p.id, password: '000' })).status, 403);
  assert.equal((await cust('print', { ...opt, id: p.id, password: '2468' })).status, 429);
  await set({ requirePassword: false });
});
test('bad files are refused with a message', async () => {
  assert.match((await send(new Blob(['MZ hello'.repeat(200)]), 'x.pdf')).body.error, /lang ang pwede/);
  assert.match((await send(new Blob(['%PDF-1.4 broken']), 'x.pdf')).body.error, /PDF/);
});
test('Word file becomes a PDF', { skip: spawnSync('soffice', ['--version']).error ? 'no LibreOffice' : false }, async () => {
  fs.writeFileSync(DATA + '/w.txt', 'Kumusta'); spawnSync('soffice', ['--headless', '--convert-to', 'docx', '--outdir', DATA, DATA + '/w.txt']);
  const r = await send(new Blob([fs.readFileSync(DATA + '/w.docx')]), 'w.docx'); assert.equal(r.body.pages, 1, r.body.error);
});
test('file goes to the PC and back to the same phone only', async () => {
  const f = new FormData(); f.append('files', new Blob(['hello']), 'x.txt'); assert.equal((await cust('transfer', f)).body.ok, 1);
  const t = (await (await fetch(A + '/api/transfers')).json())[0], g = new FormData(); g.append('files', new Blob(['edited']), 'y.txt');
  assert.equal((await fetch(`${A}/api/transfers/${t.id}/reply`, { method: 'POST', headers: { 'x-s2p': '1' }, body: g })).status, 200);
  const mine = (await cust('transfers')).body; assert.equal(mine[0].name, 'y.txt'); assert.equal((await cust('transfers', null, 's2p=' + 'b'.repeat(32))).body.length, 0);
  assert.equal(await (await fetch(base() + 'transfer/' + mine[0].id, { headers: { cookie } })).text(), 'edited');
});
test('admin is closed to phones and other websites; QR reset works', async () => {
  assert.equal((await fetch('http://127.0.0.1:18789/api/state')).status, 404);
  assert.equal((await fetch(A + '/api/settings', { method: 'POST', body: '{}' })).status, 403);
  const code = await new Promise(ok => require('http').get(A + '/api/state', { headers: { host: 'evil.example' } }, r => { r.resume(); ok(r.statusCode); })); assert.equal(code, 403);
  const st = await (await fetch(A + '/api/state')).text(); assert.ok(!st.includes('passHash'));
  const old = base(); await fetch(A + '/api/token', { method: 'POST', headers: H }); assert.equal((await fetch(old + 'config')).status, 404); token = (await state()).settings.token;
});
test('export, backup, clear, restore', async () => {
  const csv = await (await fetch(A + '/api/export.csv')).text(); assert.match(csv, /"10"/);
  fs.writeFileSync(DATA + '/x.xlsx', Buffer.from(await (await fetch(A + '/api/export.xlsx')).arrayBuffer()));
  const b = await (await fetch(A + '/api/backup')).json(); assert.ok(!('passHash' in b.settings) && !('token' in b.settings));
  await fetch(A + '/api/jobs-clear', { method: 'POST', headers: H, body: '{}' }); assert.equal((await state()).today.jobs, 0);
  const r = await fetch(A + '/api/restore', { method: 'POST', headers: H, body: JSON.stringify(b) }); assert.equal((await r.json()).added, b.jobs.length); assert.equal((await state()).today.paid, 1000);
  if (process.env.KEEP_XLSX) fs.copyFileSync(DATA + '/x.xlsx', process.env.KEEP_XLSX);
});
