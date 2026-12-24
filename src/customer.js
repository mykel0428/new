'use strict';
const express = require('express'), multer = require('multer'), crypto = require('crypto'), path = require('path'), fs = require('fs');
const store = require('./store'), conv = require('./convert'), queue = require('./queue'), lay = require('./layout');
const Core = require('../public/shared/core.js');

const PUB = path.join(__dirname, '..', 'public'), MAX = 25 * 1048576;
const prepared = new Map(); // id -> {sid, kind, files|pdf, pages, name, time}
const tries = new Map();    // ip -> {n, until}
const code = sid => crypto.createHash('sha256').update(sid).digest('hex').slice(0, 6).toUpperCase();
const fail = (res, msg, status = 400) => res.status(status).json({ error: msg });
const wrap = fn => (req, res, next) => fn(req, res, next).catch(next);

const upload = multer({ dest: store.FILES, limits: { fileSize: MAX, files: 20 } });
const nameOf = f => store.str(path.basename(Buffer.from(f.originalname, 'latin1').toString('utf8').replace(/\\/g, '/')), 160) || 'file';
const dropUploads = fs_ => (fs_ || []).forEach(f => store.removeFile(f.filename));
const uploadError = e => e.code === 'LIMIT_FILE_SIZE' ? 'Files can be up to 25 MB' : e.code === 'LIMIT_FILE_COUNT' ? 'Send up to 20 files at a time' : '';

function dropPrepared(id) {
  const p = prepared.get(id); if (!p) return;
  prepared.delete(id);
  [p.pdf, ...(p.files || [])].filter(Boolean).forEach(f => store.removeFile(path.basename(f)));
}
function cleanup() {
  for (const [id, p] of prepared) if (Date.now() - p.time > 3600e3) dropPrepared(id);
  for (const [k, t] of tries) if (Date.now() > t.until + 600e3) tries.delete(k);
  const old = store.db.transfers.filter(t => Date.now() - Date.parse(t.time) > 86400e3);
  if (old.length) {
    old.forEach(t => store.removeFile(t.file));
    store.db.transfers = store.db.transfers.filter(t => !old.includes(t)); store.save();
  }
  // Files nobody refers to any more, such as those left by a restart
  const keep = new Set([...store.db.jobs, ...store.db.transfers].map(x => x.file));
  for (const p of prepared.values()) [p.pdf, ...(p.files || [])].filter(Boolean).forEach(f => keep.add(path.basename(f)));
  for (const f of fs.readdirSync(store.FILES)) try {
    if (!keep.has(f) && Date.now() - fs.statSync(store.filePath(f)).mtimeMs > 3600e3) store.removeFile(f);
  } catch {}
}

function options(b, printer) {
  const o = {
    paperType: b.paperType, quality: b.quality, size: b.size, color: b.color, copies: Number(b.copies),
    fit: b.fit === 'original' ? 'original' : 'fill', printer, note: store.str(b.note, 120)
  };
  if (!Object.hasOwn(Core.PAPER_TYPES, o.paperType) || !Object.hasOwn(Core.QUALITIES, o.quality) || !Object.hasOwn(Core.SIZES, o.size) || !['bw', 'color'].includes(o.color)) throw new Error('Some print settings are missing');
  if (!Number.isInteger(o.copies) || o.copies < 1 || o.copies > 99) throw new Error('Copies must be 1 to 99');
  if (o.size === 'Custom') {
    o.customW = Number(b.customW); o.customH = Number(b.customH);
    if (!(o.customW >= 40 && o.customW <= 330 && o.customH >= 40 && o.customH <= 1200)) throw new Error('Custom size: width 40-330 mm, height 40-1200 mm');
  }
  return o;
}

function build() {
  const app = express();
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    res.set({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'SAMEORIGIN', 'Content-Security-Policy': "default-src 'self'; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'self'" });
    next();
  });
  app.use('/shared', express.static(path.join(PUB, 'shared')));
  app.use('/assets', express.static(path.join(PUB, 'customer')));

  const r = express.Router({ mergeParams: true });
  app.use('/p/:token', (req, res, next) => {
    const a = Buffer.from(req.params.token);
    req.station = store.db.settings.stations.find(x => { const b = Buffer.from(x.token); return a.length === b.length && crypto.timingSafeEqual(a, b); });
    if (!req.station) return res.status(404).type('html').send('<!doctype html><meta name=viewport content="width=device-width"><p style="font:18px sans-serif;padding:24px">This QR code is no longer valid. Please scan the new one at the counter.</p>');
    const m = /(?:^|;\s*)s2p=([a-f0-9]{32})/.exec(req.headers.cookie || '');
    req.sid = m ? m[1] : store.id(16);
    if (!m) res.cookie('s2p', req.sid, { httpOnly: true, sameSite: 'lax', maxAge: 7 * 86400e3 });
    next();
  }, r);

  r.get('/', (req, res) => {
    if (!req.originalUrl.split('?')[0].endsWith('/')) return res.redirect(req.baseUrl + '/');
    res.set('Cache-Control', 'no-store').sendFile(path.join(PUB, 'customer', 'index.html'));
  });

  r.get('/api/config', (req, res) => {
    const s = store.db.settings, biz = s.mode === 'business';
    res.json({
      shopName: s.shopName, theme: s.theme, mode: s.mode, printerNo: req.station.no, printerName: req.station.name, printer: req.station.printer, ready: !!req.station.printer, margin: s.margin, enableWord: s.enableWord, requirePassword: s.requirePassword, session: code(req.sid),
      ...(biz ? { priceBw: s.priceBw, priceColor: s.priceColor, rates: s.rates } : {}),
      newFiles: store.db.transfers.filter(t => t.sid === req.sid && t.dir === 'sent' && !t.got).length
    });
  });

  r.post('/api/prepare', upload.array('files'), wrap(async (req, res) => {
    const up = req.files || [], s = store.db.settings;
    let pdf = '';
    try {
      if (!up.length) throw new Error('Choose a file first');
      const mine = [...prepared].filter(([, p]) => p.sid === req.sid);
      while (mine.length >= 5) dropPrepared(mine.shift()[0]);
      if (prepared.size >= 200) throw new Error('Many people are printing now. Please try again later.');
      const kinds = up.map(f => conv.sniff(f.path)), id = store.id(12);
      const p = { sid: req.sid, name: nameOf(up[0]), time: Date.now() };
      if (kinds.every(k => k === 'jpg' || k === 'png')) {
        Object.assign(p, { kind: 'images', isScan: req.body.scan === '1', files: up.map(f => f.path), pages: up.length });
        if (up.length > 1) p.name += ` (+${up.length - 1})`;
        await lay.layout(p, { size: 'A4' }, up.map((f, i) => i + 1), 5).catch(() => { throw new Error('This picture cannot be read'); });
      } else {
        if (up.length > 1) throw new Error('Print one PDF or Word file at a time');
        pdf = store.filePath(id + '.pdf');
        if (kinds[0] === 'pdf') fs.renameSync(up[0].path, pdf);
        else if (['doc', 'docx'].includes(kinds[0]) && /\.docx?$/i.test(p.name)) {
          if (!s.enableWord) throw new Error('Word files are turned off here. Upload a PDF or a picture.');
          await conv.wordToPdf(up[0].path, pdf, kinds[0], s.wordEngine).catch(e => { console.error('Word:', e.message); throw new Error('The Word file could not be converted. Save it as PDF first.'); });
          store.removeFile(up[0].filename);
        } else throw new Error('Only PDF, Word (.doc, .docx), JPG and PNG files can be printed');
        Object.assign(p, { kind: 'pdf', pdf, pages: (await conv.loadPdf(pdf)).getPageCount() });
        p.boxes = await lay.inkBoxes(fs.readFileSync(pdf)).catch(e => { console.error('PDF:', e.message); throw new Error('This PDF is damaged or cannot be read'); });
      }
      prepared.set(id, p);
      res.json({ id, pages: p.pages, name: p.name });
    } catch (e) { dropUploads(up); if (pdf) store.removeFile(path.basename(pdf)); fail(res, e.message); }
  }));

  // The preview is made by the same code as the print, so margins and centring are what comes out.
  r.get('/api/prepared/:id.:ext(pdf|png)', wrap(async (req, res) => {
    const p = prepared.get(req.params.id), q = req.query, isPng = req.params.ext === 'png';
    if (!p || p.sid !== req.sid) return fail(res, 'This file is no longer here', 404);
    let o, pages;
    try { o = options(q, req.station.printer); pages = Core.parsePages(q.pages, p.pages); } catch (e) { return fail(res, e.message); }
    // The PNG shows the first page but is laid out with every chosen page, because they share one printed area.
    const out = await lay.layout(p, o, isPng && p.kind === 'images' ? pages.slice(0, 1) : pages, store.db.settings.margin);
    res.set({ 'Cache-Control': 'no-store', 'Content-Disposition': `inline; filename="preview.${req.params.ext}"` }).type(req.params.ext);
    res.send(isPng ? await lay.previewPng(out, o.color === 'color') : out);
  }));

  r.post('/api/print', express.json(), wrap(async (req, res) => {
    const s = store.db.settings, b = req.body || {}, p = prepared.get(b.id);
    if (!p || p.sid !== req.sid) return fail(res, 'The file has expired. Please upload it again.', 404);
    if (p.busy) return fail(res, 'Already sending', 409);
    if (!req.station.printer) return fail(res, 'This printer is not set up yet. Please tell the operator.');
    if (s.requirePassword) {
      // Tunnel visitors all arrive from this PC, so use the address Cloudflare reports for them.
      const ra = req.socket.remoteAddress || '', ip = /127\.0\.0\.1$|^::1$/.test(ra) && req.get('cf-connecting-ip') || ra;
      const t = tries.get(ip) || { n: 0, until: 0 };
      if (Date.now() < t.until) return fail(res, `Too many wrong passwords. Wait ${Math.ceil((t.until - Date.now()) / 1000)} seconds.`, 429);
      if (!store.checkPassword(b.password)) {
        if (++t.n % 5 === 0) t.until = Date.now() + 60e3 * Math.min(30, t.n / 5);
        tries.set(ip, t);
        return fail(res, 'Wrong print password. Please ask the operator.', 403);
      }
      tries.delete(ip);
    }
    let o, pages;
    try { o = options(b, req.station.printer); pages = Core.parsePages(b.pages, p.pages); } catch (e) { return fail(res, e.message); }
    const price = Core.pagePrice(s, o), amount = price * pages.length * o.copies;
    if (s.mode === 'business' && Number.isFinite(b.expect) && b.expect !== amount) return res.status(409).json({ code: 'price', error: 'The price has changed. New total: ' + Core.peso(amount) });
    p.busy = true;
    const file = store.id(8) + '-print.pdf';
    try { fs.writeFileSync(store.filePath(file), await lay.layout(p, o, pages, s.margin)); }
    catch (e) { p.busy = false; store.removeFile(file); return fail(res, e.message); }
    const hold = !s.autoPrint || (s.approveOthers && (o.paperType === 'others' || o.size === 'Custom'));
    const job = {
      id: store.id(3).toUpperCase(), sid: req.sid, station: req.station.id, stationNo: req.station.no, time: new Date().toISOString(), name: p.name, file, ...o,
      totalPages: p.pages, pageCount: pages.length, pages: b.pages ? store.str(b.pages, 100) : '',
      mode: s.mode, price, amount, payment: s.mode === 'business' && amount ? 'unpaid' : 'free', status: hold ? 'approval' : 'queued', error: ''
    };
    store.db.jobs.unshift(job); store.save();
    dropPrepared(b.id); queue.work();
    res.json({ id: job.id });
  }));

  r.get('/api/job/:id', (req, res) => {
    const j = store.db.jobs.find(x => x.id === req.params.id && x.sid === req.sid);
    if (!j) return fail(res, 'Job not found', 404);
    res.json({ id: j.id, status: j.status, amount: j.amount, mode: j.mode, printerNo: j.stationNo || 1, pages: j.pageCount, copies: j.copies });
  });

  r.post('/api/transfer', upload.array('files'), (req, res) => {
    const up = req.files || [];
    if (!up.length) return fail(res, 'Choose a file first');
    if (store.db.transfers.filter(t => t.sid === req.sid).length + up.length > 40 || store.db.transfers.length > 1000) { dropUploads(up); return fail(res, 'The inbox is full. Try again after old files are removed.'); }
    for (const f of up) store.db.transfers.unshift({ id: store.id(8), sid: req.sid, station: req.station.id, stationNo: req.station.no, code: code(req.sid), dir: 'received', name: nameOf(f), file: f.filename, size: f.size, time: new Date().toISOString(), read: false });
    store.save(); res.json({ ok: up.length });
  });
  r.get('/api/transfers', (req, res) => res.json(store.db.transfers.filter(t => t.sid === req.sid && t.dir === 'sent').map(({ id, name, size, time, got }) => ({ id, name, size, time, got: !!got }))));
  r.get('/api/transfer/:id', (req, res) => {
    const t = store.db.transfers.find(x => x.id === req.params.id && x.sid === req.sid && x.dir === 'sent');
    if (!t) return fail(res, 'This file is no longer here', 404);
    t.got = true; store.save();
    res.type('application/octet-stream').download(store.filePath(t.file), t.name);
  });

  app.use((req, res) => res.status(404).type('text').send('Please scan the QR code at the counter.'));
  app.use((e, req, res, next) => { dropUploads(req.files); const m = uploadError(e); if (!m) console.error(e); if (!res.headersSent) fail(res, m || 'Something went wrong on the server', m ? 400 : 500); });
  return app;
}
module.exports = { build, cleanup, upload, nameOf, dropUploads, uploadError, wrap, fail };
