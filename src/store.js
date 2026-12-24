'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const Core = require('../public/shared/core.js');

const DATA = path.resolve(process.env.S2P_DATA || path.join(__dirname, '..', 'data'));
const FILES = path.join(DATA, 'files');
const DB = path.join(DATA, 'db.json');
fs.mkdirSync(FILES, { recursive: true });

const id = (n = 6) => crypto.randomBytes(n).toString('hex');
const defaults = () => ({
  setupDone: false, mode: 'business', shopName: 'Scan 2 Print', theme: 'light',
  printer: '', customerPrinters: [], allowPrinterChoice: true,
  sumatraPath: '', cloudflaredPath: '', publicUrl: '', lanIp: '',
  autoPrint: true, deleteAfterPrint: true, enableWord: true, wordEngine: 'auto', approveOthers: true,
  priceBw: 500, priceColor: 1000, rates: [], presets: [],
  requirePassword: false, passHash: '', token: id(9)
});

let db = { settings: defaults(), jobs: [], transfers: [] };
if (fs.existsSync(DB)) {
  try {
    const d = JSON.parse(fs.readFileSync(DB, 'utf8'));
    db = { settings: { ...defaults(), ...d.settings }, jobs: d.jobs || [], transfers: d.transfers || [] };
  } catch (e) {
    const bad = DB + '.sira-' + Date.now();
    fs.copyFileSync(DB, bad);
    console.error('Hindi mabasa ang db.json. Itinabi sa ' + bad + ' at nagsimula ng bago.');
  }
}
function save() {
  fs.writeFileSync(DB + '.tmp', JSON.stringify(db, null, 1));
  fs.renameSync(DB + '.tmp', DB);
}
save();

const str = (v, max = 260) => String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, '').trim().slice(0, max);
const cents = v => {
  if (v === '' || v == null) return null;
  const n = Math.round(Number(v));
  if (!Number.isFinite(n) || n < 0 || n > 10000000) throw new Error('Mali ang presyo');
  return n;
};
const oneOf = (v, list, what) => { if (!list.includes(v)) throw new Error('Mali ang ' + what); return v; };

// Checks every field before anything is applied; unknown fields are ignored.
function cleanSettings(p) {
  const o = {}, has = k => Object.prototype.hasOwnProperty.call(p, k);
  const pt = Object.keys(Core.PAPER_TYPES), sz = ['', ...Object.keys(Core.SIZES)];
  if (has('mode')) o.mode = oneOf(p.mode, ['business', 'personal'], 'mode');
  if (has('theme')) o.theme = oneOf(p.theme, ['light', 'dark'], 'theme');
  if (has('wordEngine')) o.wordEngine = oneOf(p.wordEngine, ['auto', 'word', 'libreoffice'], 'document engine');
  if (has('shopName')) o.shopName = str(p.shopName, 60) || 'Scan 2 Print';
  for (const k of ['printer', 'sumatraPath', 'cloudflaredPath', 'lanIp']) if (has(k)) o[k] = str(p[k]);
  if (has('publicUrl')) {
    o.publicUrl = str(p.publicUrl).replace(/\/+$/, '');
    if (o.publicUrl && !/^https:\/\/[^\s/]+$/.test(o.publicUrl)) throw new Error('Dapat https://pangalan.com ang public URL');
  }
  for (const k of ['setupDone', 'allowPrinterChoice', 'autoPrint', 'deleteAfterPrint', 'enableWord', 'approveOthers', 'requirePassword']) if (has(k)) o[k] = !!p[k];
  for (const k of ['priceBw', 'priceColor']) if (has(k)) { o[k] = cents(p[k]); if (o[k] == null) throw new Error('Lagyan ng presyo ang B&W at Colored'); }
  if (has('customerPrinters')) o.customerPrinters = [].concat(p.customerPrinters).map(x => str(x)).filter(Boolean).slice(0, 50);
  if (has('rates')) o.rates = [].concat(p.rates).slice(0, 200).map(r => ({
    paperType: oneOf(r.paperType, pt, 'paper type'), size: oneOf(r.size || '', sz, 'paper size'), printer: str(r.printer), bw: cents(r.bw), color: cents(r.color)
  })).filter(r => r.bw != null || r.color != null);
  if (has('presets')) o.presets = [].concat(p.presets).slice(0, 100).map(r => ({
    paperType: oneOf(r.paperType || '', ['', ...pt], 'paper type'), size: oneOf(r.size || '', sz, 'paper size'),
    quality: oneOf(r.quality || '', ['', ...Object.keys(Core.QUALITIES)], 'quality'), printer: str(r.printer), target: str(r.target)
  })).filter(r => r.target);
  return o;
}

function setPassword(pw) {
  if (!/^\d{3,6}$/.test(pw)) throw new Error('3 hanggang 6 na numero ang password');
  const salt = id(8);
  db.settings.passHash = salt + ':' + crypto.scryptSync(pw, salt, 32).toString('hex');
}
function checkPassword(pw) {
  const [salt, h] = db.settings.passHash.split(':');
  if (!h) return false;
  return crypto.timingSafeEqual(Buffer.from(h, 'hex'), crypto.scryptSync(String(pw || ''), salt, 32));
}
const filePath = name => path.join(FILES, path.basename(name));
const removeFile = name => { if (name) fs.rm(filePath(name), { force: true }, () => {}); };

module.exports = { get db() { return db; }, save, id, str, cleanSettings, setPassword, checkPassword, filePath, removeFile, DATA, FILES };
