'use strict';
const store = require('./store'), printer = require('./printer');
const busy = new Set(); // one job at a time per printer, so a stuck printer never blocks the others

function work() {
  for (const p of new Set(store.db.jobs.filter(j => j.status === 'queued').map(j => j.printer))) if (!busy.has(p)) run(p);
}
async function run(name) {
  busy.add(name);
  try {
    let j;
    while ((j = store.db.jobs.findLast(x => x.status === 'queued' && x.printer === name))) {
      j.status = 'printing'; j.error = ''; store.save();
      try {
        j.sentTo = await printer.printPdf(store.filePath(j.file), j);
        j.status = 'sent';
        if (store.db.settings.deleteAfterPrint) { store.removeFile(j.file); j.file = ''; }
      } catch (e) { j.status = 'failed'; j.error = e.message; console.error('Print', j.id, e.message); }
      store.save();
    }
  } finally { busy.delete(name); }
}
// A job cut off by a restart may already be on paper, so it is never re-sent by itself.
function recover() {
  for (const j of store.db.jobs) if (j.status === 'printing') { j.status = 'failed'; j.error = 'The server restarted while printing. Check the printer before you retry.'; }
  store.save(); work();
}
module.exports = { work, recover };
