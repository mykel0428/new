'use strict';
const express = require('express'), multer = require('multer'), crypto = require('crypto'), path = require('path'), fs = require('fs');
const store = require('./store'), conv = require('./convert'), printer = require('./printer'), queue = require('./queue');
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
const uploadError = e => e.code === 'LIMIT_FILE_SIZE' ? '25 MB lang ang pinakamalaking file' : e.code === 'LIMIT_FILE_COUNT' ? '20 files lang bawat bagsak' : '';

function printersFor(s) {
  const list = s.allowPrinterChoice ? s.customerPrinters.filter(p => p !== s.printer) : [];
  return [s.printer, ...list].filter(Boolean);
}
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

function options(b, s) {
  const o = {
    paperType: b.paperType, quality: b.quality, size: b.size, color: b.color, copies: Number(b.copies),
    printer: printersFor(s).includes(b.printer) ? b.printer : s.printer, note: store.str(b.note, 120)
  };
  if (!Object.hasOwn(Core.PAPER_TYPES, o.paperType) || !Object.hasOwn(Core.QUALITIES, o.quality) || !Object.hasOwn(Core.SIZES, o.size) || !['bw', 'color'].includes(o.color)) throw new Error('Kulang ang print settings');
  if (!Number.isInteger(o.copies) || o.copies < 1 || o.copies > 99) throw new Error('1 hanggang 99 copies lang');
  if (o.size === 'Custom') {
    o.customW = Number(b.customW); o.customH = Number(b.customH);
    if (!(o.customW >= 40 && o.customW <= 330 && o.customH >= 40 && o.customH <= 1200)) throw new Error('Custom size: lapad 40-330 mm, haba 40-1200 mm');
  }
  if (!o.printer) throw new Error('Wala pang printer na naka-setup. Sabihan ang operator.');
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
    const a = Buffer.from(req.params.token), b = Buffer.from(store.db.settings.token);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return res.status(404).type('html').send('<!doctype html><meta name=viewport content="width=device-width"><p style="font:18px sans-serif;padding:24px">Luma na ang QR code na ito. I-scan ulit ang bagong QR sa counter.</p>');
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
      shopName: s.shopName, theme: s.theme, mode: s.mode, printers: printersFor(s), enableWord: s.enableWord, requirePassword: s.requirePassword, session: code(req.sid),
      ...(biz ? { priceBw: s.priceBw, priceColor: s.priceColor, rates: s.rates } : {}),
      newFiles: store.db.transfers.filter(t => t.sid === req.sid && t.dir === 'sent' && !t.got).length
    });
  });

  r.post('/api/prepare', upload.array('files'), wrap(async (req, res) => {
    const up = req.files || [], s = store.db.settings;
    let pdf = '';
    try {
      if (!up.length) throw new Error('Pumili muna ng file');
      const mine = [...prepared].filter(([, p]) => p.sid === req.sid);
      while (mine.length >= 5) dropPrepared(mine.shift()[0]);
      if (prepared.size >= 200) throw new Error('Maraming gumagamit ngayon. Subukan ulit mamaya.');
      const kinds = up.map(f => conv.sniff(f.path)), id = store.id(12);
      const p = { sid: req.sid, name: nameOf(up[0]), time: Date.now() };
      if (kinds.every(k => k === 'jpg' || k === 'png')) {
        Object.assign(p, { kind: 'images', files: up.map(f => f.path), pages: up.length });
        if (up.length > 1) p.name += ` (+${up.length - 1})`;
        await conv.imagesToPdf(p.files, { size: 'A4' }).catch(() => { throw new Error('Hindi mabasa ang larawan'); });
      } else {
        if (up.length > 1) throw new Error('Isang PDF o Word file lang bawat print');
        pdf = store.filePath(id + '.pdf');
        if (kinds[0] === 'pdf') fs.renameSync(up[0].path, pdf);
        else if (['doc', 'docx'].includes(kinds[0]) && /\.docx?$/i.test(p.name)) {
          if (!s.enableWord) throw new Error('Naka-off ang Word files dito. PDF o larawan ang i-upload.');
          await conv.wordToPdf(up[0].path, pdf, kinds[0], s.wordEngine).catch(e => { console.error('Word:', e.message); throw new Error('Hindi na-convert ang Word file. I-save muna bilang PDF.'); });
          store.removeFile(up[0].filename);
        } else throw new Error('PDF, Word (.doc, .docx), JPG o PNG lang ang pwede');
        Object.assign(p, { kind: 'pdf', pdf, pages: (await conv.loadPdf(pdf)).getPageCount() });
      }
      prepared.set(id, p);
      res.json({ id, pages: p.pages, name: p.name });
    } catch (e) { dropUploads(up); if (pdf) store.removeFile(path.basename(pdf)); fail(res, e.message); }
  }));

  r.get('/api/prepared/:id.pdf', wrap(async (req, res) => {
    const p = prepared.get(req.params.id);
    if (!p || p.sid !== req.sid) return fail(res, 'Wala na ang file', 404);
    res.type('pdf').set('Content-Disposition', 'inline; filename="preview.pdf"');
    if (p.kind === 'pdf') return res.sendFile(p.pdf);
    res.send(Buffer.from(await (await conv.imagesToPdf(p.files, { size: 'A4' })).save()));
  }));

  r.post('/api/print', express.json(), wrap(async (req, res) => {
    const s = store.db.settings, b = req.body || {}, p = prepared.get(b.id);
    if (!p || p.sid !== req.sid) return fail(res, 'Nag-expire na ang file. I-upload ulit.', 404);
    if (p.busy) return fail(res, 'Ipinapadala na', 409);
    if (s.requirePassword) {
      // Tunnel visitors all arrive from this PC, so use the address Cloudflare reports for them.
      const ra = req.socket.remoteAddress || '', ip = /127\.0\.0\.1$|^::1$/.test(ra) && req.get('cf-connecting-ip') || ra;
      const t = tries.get(ip) || { n: 0, until: 0 };
      if (Date.now() < t.until) return fail(res, `Maraming maling password. Maghintay ng ${Math.ceil((t.until - Date.now()) / 1000)} segundo.`, 429);
      if (!store.checkPassword(b.password)) {
        if (++t.n % 5 === 0) t.until = Date.now() + 60e3 * Math.min(30, t.n / 5);
        tries.set(ip, t);
        return fail(res, 'Mali ang print password. Itanong sa operator.', 403);
      }
      tries.delete(ip);
    }
    let o, pages;
    try { o = options(b, s); pages = Core.parsePages(b.pages, p.pages); } catch (e) { return fail(res, e.message); }
    const price = Core.pagePrice(s, o), amount = price * pages.length * o.copies;
    if (s.mode === 'business' && Number.isFinite(b.expect) && b.expect !== amount) return fail(res, 'Nagbago ang presyo. Bagong total: ' + Core.peso(amount), 409);
    p.busy = true;
    const file = store.id(8) + '-print.pdf';
    try { await conv.buildPrintPdf(p, o, pages, store.filePath(file)); }
    catch (e) { p.busy = false; store.removeFile(file); return fail(res, e.message); }
    const hold = !s.autoPrint || (s.approveOthers && (o.paperType === 'others' || o.size === 'Custom'));
    const job = {
      id: store.id(3).toUpperCase(), sid: req.sid, time: new Date().toISOString(), name: p.name, file, ...o,
      totalPages: p.pages, pageCount: pages.length, pages: b.pages ? store.str(b.pages, 100) : '',
      mode: s.mode, price, amount, payment: s.mode === 'business' && amount ? 'unpaid' : 'free', status: hold ? 'approval' : 'queued', error: ''
    };
    store.db.jobs.unshift(job); store.save();
    dropPrepared(b.id); queue.work();
    res.json({ id: job.id });
  }));

  r.get('/api/job/:id', (req, res) => {
    const j = store.db.jobs.find(x => x.id === req.params.id && x.sid === req.sid);
    if (!j) return fail(res, 'Wala ang job', 404);
    res.json({ id: j.id, status: j.status, amount: j.amount, mode: j.mode, printer: j.printer, pages: j.pageCount, copies: j.copies });
  });

  r.post('/api/transfer', upload.array('files'), (req, res) => {
    const up = req.files || [];
    if (!up.length) return fail(res, 'Pumili muna ng file');
    if (store.db.transfers.filter(t => t.sid === req.sid).length + up.length > 40 || store.db.transfers.length > 1000) { dropUploads(up); return fail(res, 'Puno na. Subukan ulit pag nabura na ang mga luma.'); }
    for (const f of up) store.db.transfers.unshift({ id: store.id(8), sid: req.sid, code: code(req.sid), dir: 'received', name: nameOf(f), file: f.filename, size: f.size, time: new Date().toISOString(), read: false });
    store.save(); res.json({ ok: up.length });
  });
  r.get('/api/transfers', (req, res) => res.json(store.db.transfers.filter(t => t.sid === req.sid && t.dir === 'sent').map(({ id, name, size, time, got }) => ({ id, name, size, time, got: !!got }))));
  r.get('/api/transfer/:id', (req, res) => {
    const t = store.db.transfers.find(x => x.id === req.params.id && x.sid === req.sid && x.dir === 'sent');
    if (!t) return fail(res, 'Wala na ang file', 404);
    t.got = true; store.save();
    res.type('application/octet-stream').download(store.filePath(t.file), t.name);
  });

  app.use((req, res) => res.status(404).type('text').send('I-scan ang QR code sa counter.'));
  app.use((e, req, res, next) => { dropUploads(req.files); const m = uploadError(e); if (!m) console.error(e); if (!res.headersSent) fail(res, m || 'May problema sa server', m ? 400 : 500); });
  return app;
}
module.exports = { build, cleanup, upload, nameOf, dropUploads, uploadError, wrap, fail };
