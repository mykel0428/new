// Shared by the server and both web pages, so the price shown is the price charged.
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.Core = make();
})(typeof self !== 'undefined' ? self : this, function () {
  const PAPER_TYPES = { plain: 'Plain Paper', glossy: 'Glossy Photo Paper', premium: 'Premium Glossy', matte: 'Matte Photo Paper', sticker: 'Sticker Paper', others: 'Others' };
  const QUALITIES = { standard: 'Standard', draft: 'Draft', high: 'High quality', photo: 'Best Photo Print' };
  // Portrait width and height in millimetres
  const SIZES = { A4: [210, 297], A5: [148, 210], Letter: [215.9, 279.4], Folio: [215.9, 330.2], Legal: [215.9, 355.6], A6: [105, 148], '4R': [102, 152], '5R': [127, 178], Custom: null };
  const SIZE_LABELS = { A4: 'A4 (210 × 297 mm)', A5: 'A5 (148 × 210 mm)', Letter: 'Letter / Short (8.5 × 11 in)', Folio: 'Folio / Long (8.5 × 13 in)', Legal: 'Legal (8.5 × 14 in)', A6: 'A6 (105 × 148 mm)', '4R': '4R (4 × 6 in)', '5R': '5R (5 × 7 in)', Custom: 'Custom' };
  const PHOTO_SIZES = ['4R', '5R'];

  // "1-3, 5" -> [1,2,3,5]. Empty means every page. Throws when the text is not valid.
  function parsePages(text, total) {
    const s = String(text || '').trim();
    if (!s) return Array.from({ length: total }, (_, i) => i + 1);
    const out = new Set();
    for (const part of s.split(',')) {
      const m = part.trim().match(/^(\d{1,5})(?:\s*-\s*(\d{1,5}))?$/);
      if (!m) throw new Error('Check the pages. Example: 1-3, 5, 8-10');
      const a = +m[1], b = m[2] ? +m[2] : a;
      if (a < 1 || b < a || b > total) throw new Error('Choose pages from 1 to ' + total);
      for (let i = a; i <= b; i++) out.add(i);
    }
    return [...out].sort((x, y) => x - y);
  }

  // Price of one printed page in centavos. The most specific matching rate wins.
  function pagePrice(cfg, o) {
    if (cfg.mode !== 'business') return 0;
    const key = o.color === 'color' ? 'color' : 'bw';
    let best = null, score = -1;
    for (const r of cfg.rates || []) {
      if (r[key] == null || r.paperType !== o.paperType) continue;
      if (r.size && r.size !== o.size) continue;
      if (r.printer && r.printer !== o.printer) continue;
      const s = (r.size ? 1 : 0) + (r.printer ? 2 : 0);
      if (s > score) { best = r[key]; score = s; }
    }
    return best == null ? (key === 'color' ? cfg.priceColor : cfg.priceBw) : best;
  }

  const peso = c => '₱' + ((c || 0) / 100).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const size = b => b < 1048576 ? Math.max(1, Math.round(b / 1024)) + ' KB' : (b / 1048576).toFixed(2) + ' MB';
  return { PAPER_TYPES, QUALITIES, SIZES, SIZE_LABELS, PHOTO_SIZES, parsePages, pagePrice, peso, size };
});
