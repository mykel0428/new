'use strict';
const express = require('express'), os = require('os'), path = require('path'), fs = require('fs'), QR = require('qrcode');
const store = require('./store'), conv = require('./convert'), printer = require('./printer'), queue = require('./queue'), tunnel = require('./tunnel'), exp = require('./export');
const { upload, nameOf, dropUploads, uploadError, wrap, fail } = require('./customer');
const PUB = path.join(__dirname, '..', 'public');

function lanIps() {
  const out = [];
  for (const [name, list] of Object.entries(os.networkInterfaces())) for (const a of list) {
    if (a.family !== 'IPv4' || a.internal || a.address.startsWith('169.254.')) continue;
    out.push({ ip: a.address, name, rank: (/virtual|vethernet|vmware|vbox|docker|wsl|tailscale|vpn/i.test(name) ? 10 : 0) + (a.address.startsWith('192.168.') ? 0 : 1) });
  }
  return out.sort((a, b) => a.rank - b.rank);
}
function links(port) {
  const s = store.db.settings, ips = lanIps(), t = tunnel.state();
  const ip = (ips.find(i => i.ip === s.lanIp) || ips[0] || { ip: '127.0.0.1' }).ip, tail = '/p/' + s.token + '/', pub = s.publicUrl || t.url;
  return { local: `http://${ip}:${port}${tail}`, mobile: pub ? pub + tail : '', pc: `http://127.0.0.1:${port}${tail}`, ips };
}
const day = d => { const p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
function filterJobs(q) {
  const from = /^\d{4}-\d\d-\d\d$/.test(q.from) ? q.from : '', to = /^\d{4}-\d\d-\d\d$/.test(q.to) ? q.to : '', s = String(q.q || '').toLowerCase();
  return store.db.jobs.filter(j => {
    const d = day(new Date(j.time));
    return (!from || d >= from) && (!to || d <= to) && (!s || (j.name + ' ' + j.id).toLowerCase().includes(s)) && (!q.status || j.status === q.status || j.payment === q.status);
  });
}
const counted = j => !['rejected', 'failed'].includes(j.status);
const summary = jobs => {
  const c = jobs.filter(counted), sum = (l, f) => l.reduce((n, j) => n + f(j), 0);
  return { jobs: jobs.length, pages: sum(c, j => j.pageCount * j.copies), total: sum(c, j => j.payment === 'free' ? 0 : j.amount), paid: sum(c.filter(j => j.payment === 'paid'), j => j.amount) };
};
const pub = ({ sid, file, ...j }) => ({ ...j, hasFile: !!file });
const pubT = ({ sid, file, ...t }) => t;

function build(ports) {
  const app = express(), hosts = [`127.0.0.1:${ports.admin}`, `localhost:${ports.admin}`];
  app.disable('x-powered-by');
  // This port listens on this PC only. The checks stop other websites open in the same browser from reaching it.
  app.use((req, res, next) => {
    if (!hosts.includes(req.headers.host)) return res.status(403).end();
    if (req.method !== 'GET' && req.get('x-s2p') !== '1') return res.status(403).end();
    res.set({ 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'" });
    next();
  });
  app.use('/shared', express.static(path.join(PUB, 'shared')));
  app.use(express.static(path.join(PUB, 'admin')));
  const json = express.json({ limit: '1mb' });

  app.get('/api/state', (req, res) => {
    const { passHash, ...s } = store.db.settings, now = day(new Date());
    res.json({
      settings: { ...s, hasPassword: !!passHash }, links: links(ports.customer), tunnel: tunnel.state(), printers: printer.known(), testPrinter: printer.TEST,
      sumatra: conv.WIN ? printer.findSumatra() : '(gamit ang CUPS)', office: conv.findOffice(), windows: conv.WIN,
      today: summary(filterJobs({ from: now, to: now })), recent: store.db.jobs.slice(0, 5).map(pub),
      approvals: store.db.jobs.filter(j => j.status === 'approval').length, unread: store.db.transfers.filter(t => t.dir === 'received' && !t.read).length,
      lastJob: (store.db.jobs[0] || {}).id || '', lastFile: (store.db.transfers.find(t => t.dir === 'received') || {}).id || ''
    });
  });

  app.post('/api/settings', json, (req, res) => {
    try {
      const b = req.body || {}, s = store.cleanSettings(b), merged = { ...store.db.settings, ...s };
      if (b.password && !/^\d{3,6}$/.test(b.password)) throw new Error('3 hanggang 6 na numero ang password');
      if (merged.requirePassword && !merged.passHash && !b.password) throw new Error('Maglagay muna ng print password');
      Object.assign(store.db.settings, s);
      if (b.password) store.setPassword(b.password);
      store.save(); res.json({ ok: 1 });
    } catch (e) { fail(res, e.message); }
  });
  app.post('/api/token', (req, res) => { store.db.settings.token = store.id(9); store.save(); res.json({ ok: 1 }); });
  app.post('/api/printers', wrap(async (req, res) => res.json(await printer.listPrinters())));
  app.post('/api/test-print', wrap(async (req, res) => {
    const s = store.db.settings, name = store.id(6) + '-test.pdf';
    if (!s.printer) return fail(res, 'Pumili muna ng printer');
    try {
      await conv.testPage(store.filePath(name), s.shopName, s.printer);
      await printer.printPdf(store.filePath(name), { printer: s.printer, size: 'A4', color: 'color', copies: 1, paperType: 'plain', quality: 'standard' });
      res.json({ ok: 1 });
    } catch (e) { fail(res, e.message); } finally { store.removeFile(name); }
  }));
  app.post('/api/tunnel', json, (req, res) => { req.body.on ? tunnel.start(store.db.settings.cloudflaredPath, ports.customer) : tunnel.stop(); res.json({ ok: 1 }); });

  app.get('/api/qr/:kind', wrap(async (req, res) => {
    const u = links(ports.customer)[req.params.kind === 'mobile' ? 'mobile' : 'local'];
    if (!u) return fail(res, 'Hindi pa bukas ang internet tunnel', 404);
    res.set('Cache-Control', 'no-store').type('png');
    if (req.query.dl) res.attachment('scan2print-qr.png');
    res.send(await QR.toBuffer(u, { width: 900, margin: 2, errorCorrectionLevel: 'M' }));
  }));

  app.get('/api/jobs', (req, res) => {
    const all = filterJobs(req.query), days = {};
    for (const j of all) { const k = day(new Date(j.time)); (days[k] = days[k] || []).push(j); }
    res.json({ summary: summary(all), jobs: all.slice(0, 300).map(pub), days: Object.entries(days).map(([d, l]) => ({ day: d, ...summary(l) })) });
  });
  app.post('/api/jobs/:id/:act', (req, res) => {
    const j = store.db.jobs.find(x => x.id === req.params.id), a = req.params.act;
    if (!j) return fail(res, 'Wala na ang job', 404);
    if (['paid', 'unpaid', 'free'].includes(a) && j.mode === 'business') j.payment = a;
    else if (a === 'approve' && j.status === 'approval') j.status = 'queued';
    else if (a === 'reject' && j.status === 'approval') { j.status = 'rejected'; store.removeFile(j.file); j.file = ''; }
    else if (a === 'retry' && j.status === 'failed' && j.file) j.status = 'queued';
    else return fail(res, 'Hindi pwede ito sa job na ito');
    store.save(); queue.work(); res.json({ ok: 1 });
  });
  app.post('/api/jobs-clear', json, (req, res) => {
    const gone = new Set(filterJobs(req.body || {}).filter(j => !['queued', 'printing', 'approval'].includes(j.status)));
    gone.forEach(j => store.removeFile(j.file));
    store.db.jobs = store.db.jobs.filter(j => !gone.has(j)); store.save(); res.json({ removed: gone.size });
  });
  app.get('/api/export.:ext(csv|xlsx)', (req, res) => {
    const l = filterJobs(req.query);
    res.attachment(`print-jobs-${day(new Date())}.${req.params.ext}`).send(req.params.ext === 'csv' ? exp.csv(l) : exp.xlsx(l));
  });
  app.get('/api/backup', (req, res) => {
    const { token, passHash, ...settings } = store.db.settings;
    res.attachment(`scan2print-backup-${day(new Date())}.json`).send(JSON.stringify({ app: 'scan2print', settings, jobs: store.db.jobs.map(({ sid, file, ...j }) => j) }, null, 1));
  });
  app.post('/api/restore', express.json({ limit: '50mb' }), (req, res) => {
    try {
      const b = req.body || {};
      if (b.app !== 'scan2print' || !Array.isArray(b.jobs)) throw new Error('Hindi ito Scan 2 Print backup');
      const s = store.cleanSettings(b.settings || {}), have = new Set(store.db.jobs.map(j => j.id)), C = require('../public/shared/core.js');
      if (!store.db.settings.passHash) delete s.requirePassword;
      const jobs = b.jobs.filter(j => j && /^[A-F0-9]{6}$/.test(j.id) && !have.has(j.id) && !isNaN(Date.parse(j.time)) && C.PAPER_TYPES[j.paperType] && C.QUALITIES[j.quality] && ['amount', 'pageCount', 'copies'].every(k => Number.isFinite(j[k])))
        .map(j => ({ ...j, file: '', sid: '', status: ['sent', 'failed', 'rejected'].includes(j.status) ? j.status : 'failed', payment: ['paid', 'unpaid', 'free'].includes(j.payment) ? j.payment : 'unpaid' }));
      Object.assign(store.db.settings, s);
      store.db.jobs = [...store.db.jobs, ...jobs].sort((a, c) => a.time < c.time ? 1 : -1);
      store.save(); res.json({ added: jobs.length });
    } catch (e) { fail(res, e.message); }
  });

  app.get('/api/transfers', (req, res) => res.json(store.db.transfers.map(pubT)));
  app.post('/api/transfers-read', (req, res) => { store.db.transfers.forEach(t => { t.read = true; }); store.save(); res.json({ ok: 1 }); });
  app.get('/api/transfers/:id', (req, res) => {
    const t = store.db.transfers.find(x => x.id === req.params.id);
    if (!t) return fail(res, 'Wala na ang file', 404);
    t.read = true; store.save();
    res.type('application/octet-stream').download(store.filePath(t.file), t.name);
  });
  app.post('/api/transfers/:id/reply', upload.array('files'), (req, res) => {
    const t = store.db.transfers.find(x => x.id === req.params.id), up = req.files || [];
    if (!t || !up.length) { dropUploads(up); return fail(res, t ? 'Pumili ng file' : 'Wala na ang file'); }
    for (const f of up) store.db.transfers.unshift({ id: store.id(8), sid: t.sid, code: t.code, dir: 'sent', name: nameOf(f), file: f.filename, size: f.size, time: new Date().toISOString(), read: true });
    t.read = true; store.save(); res.json({ ok: 1 });
  });
  app.delete('/api/transfers/:id', (req, res) => {
    const t = store.db.transfers.find(x => x.id === req.params.id);
    if (t) { store.removeFile(t.file); store.db.transfers = store.db.transfers.filter(x => x !== t); store.save(); }
    res.json({ ok: 1 });
  });
  app.use((e, req, res, next) => { dropUploads(req.files); const m = uploadError(e); if (!m) console.error(e); if (!res.headersSent) fail(res, m || 'May problema sa server', m ? 400 : 500); });
  return app;
}
module.exports = { build, links };
