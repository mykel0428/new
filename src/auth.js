'use strict';
const crypto = require('crypto'), store = require('./store');

// Only these email addresses can own this installation. They are stored as hashes because the source code is public.
const OWNERS = ['85e28f690f231dc15dd3836aaccfc98254a17b02c5648d91877a428a69e2d622','728053c42a4645743d3ed47d667c507c69872f6d1c1d8a34ac73ea49e0b668e1'];
const norm = e => String(e || '').trim().toLowerCase();
const isOwnerEmail = e => OWNERS.includes(crypto.scryptSync(norm(e), 'scan2print-owner', 32).toString('hex'));

const sessions = new Map(), tries = new Map(); // memory only: a restart signs everyone out
const HOURS = 12;

function hash(pw) {
  if (typeof pw !== 'string' || pw.length < 8 || pw.length > 200) throw new Error('The password must have at least 8 characters');
  const salt = store.id(16); return salt + ':' + crypto.scryptSync(pw, salt, 64).toString('hex');
}
const DUMMY = hash('not-a-real-password');
function matches(pw, saved) {
  const [salt, h] = (saved || DUMMY).split(':');
  return crypto.timingSafeEqual(Buffer.from(h, 'hex'), crypto.scryptSync(String(pw || '').slice(0, 200), salt, 64)) && !!saved;
}
const users = () => store.db.users;
const owner = () => users().find(u => u.role === 'owner');

function setupOwner(email, pw) {
  if (owner()) throw new Error('The owner account already exists');
  if (!isOwnerEmail(email)) throw new Error('This email is not allowed to own this app');
  users().push({ id: store.id(6), role: 'owner', name: 'Owner', email: norm(email), pass: hash(pw), stations: [] }); store.save();
}
function login(email, pw, ip) {
  const t = tries.get(ip) || { n: 0, until: 0 };
  if (Date.now() < t.until) throw new Error(`Too many wrong passwords. Wait ${Math.ceil((t.until - Date.now()) / 1000)} seconds.`);
  // Either owner address opens the one owner account
  const u = isOwnerEmail(email) ? owner() : users().find(x => x.email === norm(email));
  if (!matches(pw, u && u.pass)) {
    if (++t.n % 5 === 0) t.until = Date.now() + 60e3 * Math.min(30, t.n / 5);
    tries.set(ip, t); throw new Error('Wrong email or password');
  }
  tries.delete(ip);
  const sid = store.id(32); sessions.set(sid, { uid: u.id, exp: Date.now() + HOURS * 3600e3 });
  return sid;
}
const sidOf = req => (/(?:^|;\s*)s2padmin=([a-f0-9]{64})/.exec(req.headers.cookie || '') || [])[1];
function userOf(req) {
  const sid = sidOf(req), s = sid && sessions.get(sid);
  if (!s) return null;
  if (Date.now() > s.exp) { sessions.delete(sid); return null; }
  return users().find(u => u.id === s.uid) || null;
}
const logout = req => sessions.delete(sidOf(req));
const endSessions = (uid, except) => { for (const [k, s] of sessions) if (s.uid === uid && k !== except) sessions.delete(k); };
module.exports = { isOwnerEmail, norm, hash, matches, owner, setupOwner, login, logout, userOf, sidOf, endSessions, HOURS };
