'use strict';
const store = require('./store'), printer = require('./printer');
let busy = false;

async function work() {
  if (busy) return;
  busy = true;
  try {
    let j;
    while ((j = [...store.db.jobs].reverse().find(x => x.status === 'queued'))) {
      j.status = 'printing'; j.error = ''; store.save();
      try {
        j.sentTo = await printer.printPdf(store.filePath(j.file), j);
        j.status = 'sent';
        if (store.db.settings.deleteAfterPrint) { store.removeFile(j.file); j.file = ''; }
      } catch (e) { j.status = 'failed'; j.error = e.message; console.error('Print', j.id, e.message); }
      store.save();
    }
  } finally { busy = false; }
}
// A job cut off by a restart may already be on paper, so it is never re-sent by itself.
function recover() {
  for (const j of store.db.jobs) if (j.status === 'printing') { j.status = 'failed'; j.error = 'Nag-restart ang server habang nagpi-print. Tingnan ang printer bago mag-Retry.'; }
  store.save(); work();
}
module.exports = { work, recover };
