'use strict';
const express = require('express'), os = require('os'), path = require('path'), fs = require('fs'), QR = require('qrcode');
const store = require('./store'), conv = require('./convert'), printer = require('./printer'), queue = require('./queue'), tunnel = require('./tunnel'), auth = require('./auth'), exp = require('./export');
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
function base(port) {
  const s = store.db.settings, ips = lanIps(), pub = s.publicUrl || tunnel.state().url;
  return { ips, local: `http://${(ips.find(i => i.ip === s.lanIp) || ips[0] || { ip: '127.0.0.1' }).ip}:${port}`, mobile: pub, pc: `http://127.0.0.1:${port}` };
}
// Every printer has its own QR links
const linksOf = (st, b) => ({ local: `${b.local}/p/${st.token}/`, mobile: b.mobile ? `${b.mobile}/p/${st.token}/` : '', pc: `${b.pc}/p/${st.token}/` });
const day = d => { const p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
const isOwner = u => u.role === 'owner';
const sees = (u, station) => isOwner(u) || u.stations.includes(station);
function filterJobs(q, u) {
  const from = /^\d{4}-\d\d-\d\d$/.test(q.from) ? q.from : '', to = /^\d{4}-\d\d-\d\d$/.test(q.to) ? q.to : '', s = String(q.q || '').toLowerCase();
  return store.db.jobs.filter(j => {
    const d = day(new Date(j.time));
    return sees(u, j.station) && (!q.station || j.station === q.station) && (!from || d >= from) && (!to || d <= to) && (!s || (j.name + ' ' + j.id).toLowerCase().includes(s)) && (!q.status || j.status === q.status || j.payment === q.status);
  });
}
const counted = j => !['rejected', 'failed'].includes(j.status);
const summary = jobs => {
  const c = jobs.filter(counted), sum = (l, f) => l.reduce((n, j) => n + f(j), 0);
  return { jobs: jobs.length, pages: sum(c, j => j.pageCount * j.copies), total: sum(c, j => j.payment === 'free' ? 0 : j.amount), paid: sum(c.filter(j => j.payment === 'paid'), j => j.amount) };
};
const pub = ({ sid, file, ...j }) => ({ ...j, hasFile: !!file });
const pubT = ({ sid, file, ...t }) => t;

const isLocal = req => /^(::1|(::ffff:)?127\.0\.0\.1)$/.test(req.socket.remoteAddress || '');

function build(ports) {
  const app = express();
  app.disable('x-powered-by');
  // Other devices are refused unless the owner turns that on. The host and header checks stop other websites
  // open in the same browser from reaching the dashboard.
  app.use((req, res, next) => {
    const hosts = [`127.0.0.1:${ports.admin}`, `localhost:${ports.admin}`], lan = store.db.settings.lanAdmin;
    if (lan) hosts.push(...lanIps().map(i => `${i.ip}:${ports.admin}`));
    if ((!lan && !isLocal(req)) || !hosts.includes(req.headers.host)) return res.status(403).type('text').send('This dashboard cannot be opened from this device.');
    if (req.method !== 'GET' && req.get('x-s2p') !== '1') return res.status(403).end();
    res.set({ 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'" });
    next();
  });
  app.use('/shared', express.static(path.join(PUB, 'shared')));
  app.use(express.static(path.join(PUB, 'admin')));
  const json = express.json({ limit: '1mb' }), attempt = (res, fn) => { try { res.json(fn() || { ok: 1 }); } catch (e) { fail(res, e.message); } };
  const signIn = (req, res) => res.cookie('s2padmin', auth.login((req.body || {}).email, (req.body || {}).password, req.socket.remoteAddress), { httpOnly: true, sameSite: 'strict', maxAge: auth.HOURS * 3600e3 });

  /* ---- Open to a signed-out browser ---- */
  app.get('/api/me', (req, res) => {
    const u = auth.userOf(req);
    res.json({ setup: !auth.owner(), canSetup: isLocal(req), shopName: store.db.settings.shopName, theme: store.db.settings.theme, mode: store.db.settings.mode, user: u && { name: u.name, email: u.email, role: u.role } });
  });
  app.post('/api/setup', json, (req, res) => attempt(res, () => {
    if (!isLocal(req)) throw new Error('Set up the owner account on the print PC itself');
    const b = req.body || {}, s = store.cleanSettings({ mode: b.mode, shopName: b.shopName });
    auth.setupOwner(b.email, b.password);
    Object.assign(store.db.settings, s, { setupDone: true }); store.save(); signIn(req, res);
  }));
  app.post('/api/login', json, (req, res) => attempt(res, () => { signIn(req, res); }));
  app.post('/api/logout', (req, res) => { auth.logout(req); res.clearCookie('s2padmin').json({ ok: 1 }); });

  /* ---- Signed in ---- */
  app.use('/api', (req, res, next) => { req.user = auth.userOf(req); req.user ? next() : fail(res, 'Please sign in', 401); });
  const ownerOnly = (req, res, next) => isOwner(req.user) ? next() : fail(res, 'Only the owner can do this', 403);
  const myStation = (req, id) => { const st = store.station(id); if (!st || !sees(req.user, id)) throw new Error('Printer not found'); return st; };

  app.post('/api/my-password', json, (req, res) => attempt(res, () => {
    if (!auth.matches(req.body.old, req.user.pass)) throw new Error('The current password is wrong');
    req.user.pass = auth.hash(req.body.password); store.save(); auth.endSessions(req.user.id, auth.sidOf(req));
  }));

  app.get('/api/state', (req, res) => {
    const u = req.user, own = isOwner(u), { passHash, ...s } = store.db.settings, now = day(new Date()), b = base(ports.customer);
    const jobs = store.db.jobs.filter(j => sees(u, j.station)), files = store.db.transfers.filter(t => t.dir === 'received' && sees(u, t.station));
    const stations = s.stations.filter(x => sees(u, x.id)).map(({ token, ...x }) => ({ ...x, links: linksOf({ token }, b), approvals: jobs.filter(j => j.station === x.id && j.status === 'approval').length }));
    res.json({
      user: { name: u.name, email: u.email, role: u.role }, stations, tunnel: tunnel.state(), testPrinter: printer.TEST,
      settings: own ? { ...s, stations: undefined, hasPassword: !!passHash } : { mode: s.mode, theme: s.theme, shopName: s.shopName, requirePassword: s.requirePassword, publicUrl: s.publicUrl },
      ...(own ? {
        printers: printer.known(), sumatra: conv.WIN ? printer.findSumatra() : '(using CUPS)', office: conv.findOffice(), ips: b.ips, customerPc: b.pc, adminUrls: b.ips.map(i => `http://${i.ip}:${ports.admin}`),
        admins: store.db.users.filter(x => x.role === 'admin').map(({ id, name, email, stations: st }) => ({ id, name, email, stations: st }))
      } : {}),
      today: summary(filterJobs({ from: now, to: now }, u)), recent: jobs.slice(0, 5).map(pub), approvals: jobs.filter(j => j.status === 'approval').length,
      unread: files.filter(t => !t.read).length, lastJob: (jobs[0] || {}).id || '', lastFile: (files[0] || {}).id || ''
    });
  });

  app.post('/api/settings', ownerOnly, json, (req, res) => {
    try {
      const b = req.body || {}, s = store.cleanSettings(b), merged = { ...store.db.settings, ...s };
      if (b.password && !/^\d{3,6}$/.test(b.password)) throw new Error('The print password must be 3 to 6 digits');
      if (merged.requirePassword && !merged.passHash && !b.password) throw new Error('Enter a print password first');
      Object.assign(store.db.settings, s);
      if (b.password) store.setPassword(b.password);
      store.save(); res.json({ ok: 1 });
    } catch (e) { fail(res, e.message); }
  });

  /* ---- Printers: one QR each ---- */
  app.post('/api/stations', ownerOnly, json, (req, res) => attempt(res, () => {
    if (store.db.settings.stations.length >= 50) throw new Error('You can add up to 50 printers');
    const st = store.newStation(store.str(req.body.name, 40) || 'New printer', store.str(req.body.printer));
    store.db.settings.stations.push(st); store.save(); return { id: st.id };
  }));
  app.post('/api/stations/:id', ownerOnly, json, (req, res) => attempt(res, () => {
    const st = myStation(req, req.params.id), b = req.body || {};
    st.name = store.str(b.name, 40) || st.name; st.printer = store.str(b.printer);
    if (Array.isArray(b.admins)) for (const u of store.db.users) if (u.role === 'admin') u.stations = [...u.stations.filter(x => x !== st.id), ...(b.admins.includes(u.id) ? [st.id] : [])];
    store.save();
  }));
  app.post('/api/stations/:id/qr', ownerOnly, (req, res) => attempt(res, () => { myStation(req, req.params.id).token = store.id(9); store.save(); }));
  app.delete('/api/stations/:id', ownerOnly, (req, res) => attempt(res, () => {
    const st = myStation(req, req.params.id), s = store.db.settings;
    if (s.stations.length === 1) throw new Error('Keep at least one printer');
    if (store.db.jobs.some(j => j.station === st.id && ['queued', 'printing', 'approval'].includes(j.status))) throw new Error('This printer still has waiting jobs');
    s.stations = s.stations.filter(x => x !== st); store.db.users.forEach(u => { u.stations = u.stations.filter(x => x !== st.id); }); store.save();
  }));

  /* ---- Admins: made by the owner only ---- */
  const stationIds = l => [].concat(l || []).filter(x => store.station(x));
  app.post('/api/admins', ownerOnly, json, (req, res) => attempt(res, () => {
    const b = req.body || {}, email = auth.norm(b.email), name = store.str(b.name, 60);
    if (!name) throw new Error('Enter the name of the admin');
    if (email.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Enter a valid email');
    if (auth.isOwnerEmail(email) || store.db.users.some(u => u.email === email)) throw new Error('This email already has an account');
    store.db.users.push({ id: store.id(6), role: 'admin', name, email, pass: auth.hash(b.password), stations: stationIds(b.stations) }); store.save();
  }));
  const adminOf = id => { const u = store.db.users.find(x => x.id === id && x.role === 'admin'); if (!u) throw new Error('Admin not found'); return u; };
  app.post('/api/admins/:id', ownerOnly, json, (req, res) => attempt(res, () => {
    const u = adminOf(req.params.id), b = req.body || {}, pass = b.password ? auth.hash(b.password) : '';
    if (b.stations) u.stations = stationIds(b.stations);
    if (pass) { u.pass = pass; auth.endSessions(u.id); }
    store.save();
  }));
  app.delete('/api/admins/:id', ownerOnly, (req, res) => attempt(res, () => { const u = adminOf(req.params.id); store.db.users = store.db.users.filter(x => x !== u); auth.endSessions(u.id); store.save(); }));

  app.post('/api/printers', ownerOnly, wrap(async (req, res) => res.json(await printer.listPrinters())));
  app.post('/api/test-print/:id', wrap(async (req, res) => {
    const s = store.db.settings, name = store.id(6) + '-test.pdf';
    try {
      const st = myStation(req, req.params.id);
      if (!st.printer) throw new Error('Choose a Windows printer first');
      await conv.testPage(store.filePath(name), s.shopName, `Printer #${st.no}: ${st.printer}`, s.margin);
      await printer.printPdf(store.filePath(name), { printer: st.printer, size: 'A4', color: 'color', copies: 1, paperType: 'plain', quality: 'standard' });
      res.json({ ok: 1 });
    } catch (e) { fail(res, e.message); } finally { store.removeFile(name); }
  }));
  app.post('/api/tunnel', ownerOnly, json, (req, res) => { req.body.on ? tunnel.start(store.db.settings.cloudflaredPath, ports.customer) : tunnel.stop(); res.json({ ok: 1 }); });

  app.get('/api/qr/:id/:kind', wrap(async (req, res) => {
    const st = store.station(req.params.id);
    if (!st || !sees(req.user, st.id)) return fail(res, 'Printer not found', 404);
    const u = linksOf(st, base(ports.customer))[req.params.kind === 'mobile' ? 'mobile' : 'local'];
    if (!u) return fail(res, 'The internet tunnel is not open', 404);
    res.set('Cache-Control', 'no-store').type('png');
    if (req.query.dl) res.attachment(`printer-${st.no}-qr.png`);
    res.send(await QR.toBuffer(u, { width: 900, margin: 2, errorCorrectionLevel: 'M' }));
  }));

  app.get('/api/jobs', (req, res) => {
    const all = filterJobs(req.query, req.user), days = {};
    for (const j of all) { const k = day(new Date(j.time)); (days[k] = days[k] || []).push(j); }
    res.json({ summary: summary(all), jobs: all.slice(0, 300).map(pub), days: Object.entries(days).map(([d, l]) => ({ day: d, ...summary(l) })) });
  });
  app.post('/api/jobs/:id/:act', (req, res) => {
    const j = store.db.jobs.find(x => x.id === req.params.id && sees(req.user, x.station)), a = req.params.act;
    if (!j) return fail(res, 'Job not found', 404);
    if (['paid', 'unpaid', 'free'].includes(a) && j.mode === 'business') j.payment = a;
    else if (a === 'approve' && j.status === 'approval') j.status = 'queued';
    else if (a === 'reject' && j.status === 'approval') { j.status = 'rejected'; store.removeFile(j.file); j.file = ''; }
    else if (a === 'retry' && j.status === 'failed' && j.file) j.status = 'queued';
    else return fail(res, 'This cannot be done to this job');
    j.by = req.user.name; store.save(); queue.work(); res.json({ ok: 1 });
  });
  app.post('/api/jobs-clear', ownerOnly, json, (req, res) => {
    const gone = new Set(filterJobs(req.body || {}, req.user).filter(j => !['queued', 'printing', 'approval'].includes(j.status)));
    gone.forEach(j => store.removeFile(j.file));
    store.db.jobs = store.db.jobs.filter(j => !gone.has(j)); store.save(); res.json({ removed: gone.size });
  });
  app.get('/api/export.:ext(csv|xlsx)', (req, res) => {
    const l = filterJobs(req.query, req.user);
    res.attachment(`print-jobs-${day(new Date())}.${req.params.ext}`).send(req.params.ext === 'csv' ? exp.csv(l) : exp.xlsx(l));
  });
  app.get('/api/backup', ownerOnly, (req, res) => {
    const { stations, passHash, ...settings } = store.db.settings;
    res.attachment(`scan2print-backup-${day(new Date())}.json`).send(JSON.stringify({ app: 'scan2print', settings, jobs: store.db.jobs.map(({ sid, file, ...j }) => j) }, null, 1));
  });
  app.post('/api/restore', ownerOnly, express.json({ limit: '50mb' }), (req, res) => {
    try {
      const b = req.body || {};
      if (b.app !== 'scan2print' || !Array.isArray(b.jobs)) throw new Error('This is not a Scan 2 Print backup');
      const s = store.cleanSettings(b.settings || {}), have = new Set(store.db.jobs.map(j => j.id)), C = require('../public/shared/core.js');
      if (!store.db.settings.passHash) delete s.requirePassword;
      const jobs = b.jobs.filter(j => j && /^[A-F0-9]{6}$/.test(j.id) && !have.has(j.id) && !isNaN(Date.parse(j.time)) && C.PAPER_TYPES[j.paperType] && C.QUALITIES[j.quality] && ['amount', 'pageCount', 'copies'].every(k => Number.isFinite(j[k])))
        .map(j => ({ ...j, file: '', sid: '', station: store.station(j.station) ? j.station : store.db.settings.stations[0].id, status: ['sent', 'failed', 'rejected'].includes(j.status) ? j.status : 'failed', payment: ['paid', 'unpaid', 'free'].includes(j.payment) ? j.payment : 'unpaid' }));
      Object.assign(store.db.settings, s);
      store.db.jobs = [...store.db.jobs, ...jobs].sort((a, c) => a.time < c.time ? 1 : -1);
      store.save(); res.json({ added: jobs.length });
    } catch (e) { fail(res, e.message); }
  });

  app.get('/api/transfers', (req, res) => res.json(store.db.transfers.filter(t => sees(req.user, t.station)).map(pubT)));
  app.post('/api/transfers-read', (req, res) => { store.db.transfers.forEach(t => { if (sees(req.user, t.station)) t.read = true; }); store.save(); res.json({ ok: 1 }); });
  app.get('/api/transfers/:id', (req, res) => {
    const t = store.db.transfers.find(x => x.id === req.params.id && sees(req.user, x.station));
    if (!t) return fail(res, 'This file is no longer here', 404);
    t.read = true; store.save();
    res.type('application/octet-stream').download(store.filePath(t.file), t.name);
  });
  app.post('/api/transfers/:id/reply', upload.array('files'), (req, res) => {
    const t = store.db.transfers.find(x => x.id === req.params.id && sees(req.user, x.station)), up = req.files || [];
    if (!t || !up.length) { dropUploads(up); return fail(res, t ? 'Choose a file' : 'This file is no longer here'); }
    for (const f of up) store.db.transfers.unshift({ id: store.id(8), sid: t.sid, station: t.station, stationNo: t.stationNo, code: t.code, dir: 'sent', name: nameOf(f), file: f.filename, size: f.size, time: new Date().toISOString(), read: true });
    t.read = true; store.save(); res.json({ ok: 1 });
  });
  app.delete('/api/transfers/:id', (req, res) => {
    const t = store.db.transfers.find(x => x.id === req.params.id && sees(req.user, x.station));
    if (t) { store.removeFile(t.file); store.db.transfers = store.db.transfers.filter(x => x !== t); store.save(); }
    res.json({ ok: 1 });
  });
  app.use((e, req, res, next) => { dropUploads(req.files); const m = uploadError(e); if (!m) console.error(e); if (!res.headersSent) fail(res, m || 'Something went wrong on the server', m ? 400 : 500); });
  return app;
}
module.exports = { build, base };
