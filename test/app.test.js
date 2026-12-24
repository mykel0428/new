'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path');
const { spawn, spawnSync } = require('child_process');
const { PDFDocument } = require('pdf-lib');
const Core = require('../public/shared/core.js');

const DATA = process.env.S2P_DATA = fs.mkdtempSync(path.join(os.tmpdir(), 's2p-test-')), A = 'http://127.0.0.1:18788', H = { 'x-s2p': '1', 'Content-Type': 'application/json' };
const auth = require('../src/auth'), lay = require('../src/layout'), printing = require('../src/printer');
let srv, token, printerName, cookie, st1, st2;
const get = (p, h = H) => fetch(A + '/api/' + p, { headers: h }), post = (p, b, h = H) => fetch(A + '/api/' + p, { method: 'POST', headers: h, body: JSON.stringify(b || {}) });
const state = async h => (await get('state', h)).json();
const signIn = async (email, password) => { const r = await post('login', { email, password }); return { ...H, cookie: (r.headers.get('set-cookie') || '').split(';')[0], status: r.status }; };
const set = b => fetch(A + '/api/settings', { method: 'POST', headers: H, body: JSON.stringify(b) });
const base = () => `http://127.0.0.1:18789/p/${token}/api/`;
const cust = async (p, body, c = cookie) => { const f = body instanceof FormData, r = await fetch(base() + p, { method: body ? 'POST' : 'GET', headers: { cookie: c, ...(body && !f ? { 'Content-Type': 'application/json' } : {}) }, body: f ? body : body && JSON.stringify(body) }); return { status: r.status, body: await r.json() }; };
const pdf = async n => { const d = await PDFDocument.create(); for (let i = 1; i <= n; i++) d.addPage([500, 700 + i]).drawRectangle({ x: 50, y: 50, width: 400, height: 600 }); return new Blob([await d.save()]); };
const send = async (blob, name) => { const f = new FormData(); f.append('files', blob, name); return cust('prepare', f); };
const opt = { paperType: 'plain', quality: 'standard', size: 'A4', color: 'bw', copies: 1, pages: '' };
const settle = async id => { for (let i = 0; i < 60; i++) { const j = (await cust('job/' + id)).body; if (!['queued', 'printing'].includes(j.status)) return j; await new Promise(r => setTimeout(r, 100)); } };

test.before(async () => {
  fs.writeFileSync(DATA + '/db.json', JSON.stringify({ settings: {}, users: [{ id: 'own', role: 'owner', name: 'Owner', email: 'owner@example.com', pass: auth.hash('owner-pass-1'), stations: [] }] }));
  srv = spawn(process.execPath, ['server.js'], { cwd: path.join(__dirname, '..'), env: { ...process.env, ADMIN_PORT: 18788, CUSTOMER_PORT: 18789, NO_OPEN: 1 }, stdio: ['ignore', 'ignore', 'inherit'] });
  for (let i = 0; ; i++) { try { await get('me'); break; } catch (e) { if (i > 80) throw e; await new Promise(r => setTimeout(r, 100)); } }
  Object.assign(H, await signIn('OWNER@example.com ', 'owner-pass-1')); delete H.status;
  let s; do { s = await state(); } while (!s.printers.length);
  printerName = s.testPrinter; st1 = s.stations[0].id; token = s.stations[0].links.pc.split('/p/')[1].slice(0, -1);
  assert.equal((await post('stations/' + st1, { name: 'Counter', printer: printerName })).status, 200);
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
test('paper is matched by measurement, whatever the driver calls it', () => {
  const l = [{ kind: 9, name: 'A4', w: 210, h: 297 }, { kind: 300, name: '8.5 x 13 in', w: 215.9, h: 330.2 }, { kind: 5, name: 'Legal', w: 215.9, h: 355.6 }, { kind: 1, name: 'Letter', w: 215.9, h: 279.4 }, { kind: 11, name: 'A5', w: 148, h: 210 }, { kind: 40, name: '4x6 in', w: 101.6, h: 152.4 }, { kind: 41, name: '4x6 in borderless', w: 101.6, h: 152.4 }];
  for (const [size, kind] of [['A4', 9], ['A5', 11], ['Letter', 1], ['Folio', 300], ['Legal', 5], ['4R', 41]]) assert.equal(printing.matchPaper(l, { size }).kind, kind, size);
  assert.equal(printing.matchPaper(l.slice(0, 1), { size: 'Folio' }), null);
  assert.deepEqual(printing.sumatraArgs('EPSON', 'a.pdf', { color: 'bw', copies: 2, size: 'Folio' }, { kind: 300 }), ['-print-to', 'EPSON', '-print-settings', 'fit,monochrome,2x,paperkind=300', '-silent', 'a.pdf']);
});

// Blank space on each side of a printed page, in millimetres
const edges = async bytes => (await lay.inkBoxes(bytes)).map(({ w, h, box: b }) => ({ w: w / lay.MM, h: h / lay.MM, l: b[0] / lay.MM, t: b[1] / lay.MM, r: (w - b[2]) / lay.MM, b: (h - b[3]) / lay.MM }));
const near = (a, b, what, tol = 0.9) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a.toFixed(2)} is not ${b}`);
const sample = async (size, rot, ink) => { const { degrees } = require('pdf-lib'), d = await PDFDocument.create(), p = d.addPage(size); for (const b of ink) p.drawRectangle({ x: b[0], y: b[1], width: b[2], height: b[3] }); p.setRotation(degrees(rot)); return Buffer.from(await d.save()); };
const pdfJob = async b => { fs.writeFileSync(DATA + '/s.pdf', b); return { kind: 'pdf', pdf: DATA + '/s.pdf' }; };

test('off-centre page: same margin on all four sides on every paper size and rotation', async () => {
  for (const rot of [0, 90, 180, 270]) for (const size of ['A4', 'A5', 'Letter', 'Folio']) {
    const turned = rot % 180, page = turned ? [842, 595] : [595, 842]; // seen upright, with uneven margins
    const p = await pdfJob(await sample(page, rot, turned ? [[40, 90, 740, 470]] : [[90, 40, 470, 740]]));
    const [e] = await edges(await lay.layout(p, { size, fit: 'fill' }, [1], 5)), what = `${size} turned ${rot}`, [w, h] = Core.SIZES[size];
    near(e.w, w, what + ' width', 0.1); near(e.h, h, what + ' height', 0.1);
    for (const k of 'ltrb') near(e[k], 5, `${what} ${k}`);
  }
});
test('original layout is centred at its own size; short pages are centred and not blown up', async () => {
  const same = (await edges(await lay.layout(await pdfJob(await sample([595.28, 841.89], 0, [[100, 100, 300, 300]])), { size: 'A4', fit: 'original' }, [1], 5)))[0]; near(same.l, 100 / lay.MM, 'left'); near(same.b, 100 / lay.MM, 'bottom');
  const e = (await edges(await lay.layout(await pdfJob(await sample([595, 842], 0, [[60, 700, 200, 30]])), { size: 'A4', fit: 'fill' }, [1], 5)))[0];
  near(e.l, e.r, 'sides'); near(e.t, e.b, 'top and bottom'); near(210 - e.l - e.r, 200 / lay.MM * 1.45, 'width', 1.5);
});
test('pages of one document keep the same scale and position', async () => {
  const d = await PDFDocument.create(); d.addPage([595, 842]).drawRectangle({ x: 72, y: 72, width: 451, height: 698 }); d.addPage([595, 842]).drawRectangle({ x: 72, y: 700, width: 451, height: 70 }); d.addPage([595, 842]).drawRectangle({ x: 72, y: 72, width: 451, height: 670 });
  const [a, b, c] = await edges(await lay.layout(await pdfJob(Buffer.from(await d.save())), { size: 'Letter', fit: 'fill' }, [1, 2, 3], 5));
  for (const k of 'ltr') { near(a[k], 5, 'page 1 ' + k); near(b[k], 5, 'page 2 ' + k); near(c[k], 5, 'page 3 ' + k); } near(a.b, 5, 'page 1 b'); near(c.b, 5, 'page 3 b');
});

test('business job: prints only the chosen page and records the price', async () => {
  const p = (await send(await pdf(3), 'Résumé ñ.pdf')).body; assert.equal(p.pages, 3); assert.equal(p.name, 'Résumé ñ.pdf');
  for (const color of ['bw', 'color']) { const r = await fetch(base() + `prepared/${p.id}.png?` + new URLSearchParams({ ...opt, color, size: 'Folio' }), { headers: { cookie } }), b = Buffer.from(await r.arrayBuffer()); assert.equal(r.status, 200); assert.ok(Math.abs(b.readUInt32BE(20) / b.readUInt32BE(16) - 330.2 / 215.9) < 0.01); }
  assert.equal((await cust('print', { ...opt, id: p.id, pages: '2', copies: 2, expect: 1 })).status, 409);
  const r = await cust('print', { ...opt, id: p.id, pages: '2', copies: 2, expect: 1000 }); assert.equal(r.status, 200, r.body.error);
  const j = await settle(r.body.id); assert.equal(j.status, 'sent'); assert.equal(j.amount, 1000);
  const out = fs.readdirSync(DATA + '/test-prints').map(f => DATA + '/test-prints/' + f).pop(), d = await PDFDocument.load(fs.readFileSync(out));
  assert.equal(d.getPageCount(), 1); assert.ok(Math.abs(d.getPage(0).getHeight() - 841.89) < 0.1);
  await post(`jobs/${r.body.id}/paid`); assert.equal((await state()).today.paid, 1000);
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
  await post(`jobs/${id}/approve`); assert.equal((await settle(id)).status, 'sent');
  assert.equal((await set({ requirePassword: true })).status, 400); assert.equal((await set({ requirePassword: true, password: '2468', autoPrint: true })).status, 200);
  p = (await send(await pdf(1), 'a.pdf')).body;
  for (let i = 0; i < 5; i++) assert.equal((await cust('print', { ...opt, id: p.id, password: '000' })).status, 403);
  assert.equal((await cust('print', { ...opt, id: p.id, password: '2468' })).status, 429);
  await set({ requirePassword: false });
});
test('bad files are refused with a message', async () => {
  assert.match((await send(new Blob(['MZ hello'.repeat(200)]), 'x.pdf')).body.error, /Only PDF/);
  assert.match((await send(new Blob(['%PDF-1.4 broken']), 'x.pdf')).body.error, /PDF/);
});
test('Word file becomes a PDF', { skip: spawnSync('soffice', ['--version']).error ? 'no LibreOffice' : false }, async () => {
  fs.writeFileSync(DATA + '/w.txt', 'Kumusta'); spawnSync('soffice', ['--headless', '--convert-to', 'docx', '--outdir', DATA, DATA + '/w.txt']);
  const r = await send(new Blob([fs.readFileSync(DATA + '/w.docx')]), 'w.docx'); assert.equal(r.body.pages, 1, r.body.error);
});
test('file goes to the PC and back to the same phone only', async () => {
  const f = new FormData(); f.append('files', new Blob(['hello']), 'x.txt'); assert.equal((await cust('transfer', f)).body.ok, 1);
  const t = (await (await get('transfers')).json())[0], g = new FormData(); g.append('files', new Blob(['edited']), 'y.txt');
  assert.equal((await fetch(`${A}/api/transfers/${t.id}/reply`, { method: 'POST', headers: { 'x-s2p': '1', cookie: H.cookie }, body: g })).status, 200);
  const mine = (await cust('transfers')).body; assert.equal(mine[0].name, 'y.txt'); assert.equal((await cust('transfers', null, 's2p=' + 'b'.repeat(32))).body.length, 0);
  assert.equal(await (await fetch(base() + 'transfer/' + mine[0].id, { headers: { cookie } })).text(), 'edited');
});
test('admin is closed to phones and other websites; QR reset works', async () => {
  assert.equal((await fetch('http://127.0.0.1:18789/api/state')).status, 404);
  assert.equal((await fetch(A + '/api/settings', { method: 'POST', body: '{}' })).status, 403);
  const code = await new Promise(ok => require('http').get(A + '/api/state', { headers: { host: 'evil.example' } }, r => { r.resume(); ok(r.statusCode); })); assert.equal(code, 403);
  const st = await (await get('state')).text(); assert.ok(!/passHash|scrypt|"pass"/.test(st));
  const old = base(); await post(`stations/${st1}/qr`); assert.equal((await fetch(old + 'config')).status, 404); token = (await state()).stations[0].links.pc.split('/p/')[1].slice(0, -1);
});
test('export, backup, clear, restore', async () => {
  const csv = await (await get('export.csv')).text(); assert.match(csv, /"10"/);
  fs.writeFileSync(DATA + '/x.xlsx', Buffer.from(await (await get('export.xlsx')).arrayBuffer()));
  const b = await (await get('backup')).json(); assert.ok(!('passHash' in b.settings) && !('stations' in b.settings) && !b.users);
  await fetch(A + '/api/jobs-clear', { method: 'POST', headers: H, body: '{}' }); assert.equal((await state()).today.jobs, 0);
  const r = await fetch(A + '/api/restore', { method: 'POST', headers: H, body: JSON.stringify(b) }); assert.equal((await r.json()).added, b.jobs.length); assert.equal((await state()).today.paid, 1000);
  if (process.env.KEEP_XLSX) fs.copyFileSync(DATA + '/x.xlsx', process.env.KEEP_XLSX);
});

test('only the owner emails can create the owner account', () => {
  assert.throws(() => auth.setupOwner('someone@example.com', 'long-enough-1'), /exists|not allowed/); assert.equal(auth.isOwnerEmail('someone@example.com'), false);
});
test('signed-out visitors get nothing', async () => {
  for (const p of ['state', 'jobs', 'transfers', 'backup', 'export.csv', `qr/${st1}/local`]) assert.equal((await fetch(`${A}/api/${p}`)).status, 401, p);
  for (const p of ['settings', 'stations', 'admins', 'tunnel', 'jobs-clear', 'restore', 'test-print/' + st1]) assert.equal((await post(p, {}, { 'x-s2p': '1', 'Content-Type': 'application/json' })).status, 401, p);
});
test('an admin works only with the assigned printer, which has its own QR', async () => {
  st2 = (await (await post('stations', { name: 'Room 2' })).json()).id; await post('stations/' + st2, { name: 'Room 2', printer: printerName });
  const s = await state(), t2 = s.stations[1].links.pc.split('/p/')[1].slice(0, -1); assert.equal(s.stations[1].no, 2); assert.notEqual(t2, token);
  assert.equal((await post('admins', { name: 'Ana', email: 'ana@example.com', password: 'short', stations: [st2] })).status, 400);
  assert.equal((await post('admins', { name: 'Ana', email: 'ana@example.com', password: 'ana-password', stations: [st2] })).status, 200);
  const one = (await send(await pdf(1), 'one.pdf')).body, j1 = (await cust('print', { ...opt, id: one.id })).body.id;
  token = t2; const two = (await send(await pdf(1), 'two.pdf')).body, j2 = (await cust('print', { ...opt, id: two.id })).body.id;
  const ana = await signIn('ana@example.com', 'ana-password'); assert.equal(ana.status, 200);
  const as = await state(ana); assert.deepEqual(as.stations.map(x => x.no), [2]); assert.ok(!('admins' in as) && !('rates' in as.settings) && !('cloudflaredPath' in as.settings));
  const jobs = (await (await get('jobs', ana)).json()).jobs; assert.deepEqual(jobs.map(j => j.id), [j2]);
  assert.equal((await post(`jobs/${j1}/paid`, {}, ana)).status, 404); assert.equal((await post(`jobs/${j2}/paid`, {}, ana)).status, 200);
  assert.equal((await get(`qr/${st1}/local`, ana)).status, 404); assert.equal((await get(`qr/${st2}/local`, ana)).status, 200); assert.ok(!(await (await get('export.csv', ana)).text()).includes('one.pdf'));
  for (const p of ['settings', 'stations', 'stations/' + st2, 'admins', 'tunnel', 'jobs-clear', 'restore']) assert.equal((await post(p, {}, ana)).status, 403, p);
  assert.equal((await get('backup', ana)).status, 403);
  const id = (await state()).admins[0].id; await fetch(`${A}/api/admins/${id}`, { method: 'DELETE', headers: H }); assert.equal((await get('state', ana)).status, 401);
});
test('dashboard refuses other devices until the owner allows it; wrong passwords lock', async () => {
  const ip = Object.values(os.networkInterfaces()).flat().find(a => a.family === 'IPv4' && !a.internal);
  if (ip) { const u = `http://${ip.address}:18788/api/me`; assert.equal((await fetch(u)).status, 403); await set({ lanAdmin: true }); assert.equal((await fetch(u)).status, 200); await set({ lanAdmin: false }); }
  for (let i = 0; i < 5; i++) assert.match((await (await post('login', { email: 'owner@example.com', password: 'nope' })).json()).error, /Wrong/);
  assert.match((await (await post('login', { email: 'owner@example.com', password: 'owner-pass-1' })).json()).error, /Too many/);
});
