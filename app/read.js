// Turns the lists people really keep (notes, chat exports, bank statements, spreadsheets) into people and gifts. Runs only on this device.
const MONTHS = { jan: 0, january: 0, januari: 0, feb: 1, february: 1, februari: 1, mar: 2, march: 2, mac: 2, apr: 3, april: 3, may: 4, mei: 4, jun: 5, june: 5, jul: 6, july: 6, julai: 6, aug: 7, august: 7, ogos: 7, ogo: 7, sep: 8, sept: 8, september: 8, oct: 9, october: 9, okt: 9, oktober: 9, nov: 10, november: 10, dec: 11, december: 11, dis: 11, disember: 11 };
const M = Object.keys(MONTHS).sort((a, b) => b.length - a.length).join('|'), YEAR = "(?:['’]?\\d{4}|['’]\\d{2}|\\d{2})";
const NUM = '\\d{1,3}(?:[,.]\\d{3})+(?:[.,]\\d{1,2})?(?!\\d)|\\d+(?:[.,]\\d{1,2})?(?!\\d)';
const CODE = '(?:[$€£¥₹₱₦₫฿₩₺]|\\b(?:RM|Rp|MYR|IDR|USD|EUR|GBP|SGD|AUD|CAD|NZD|INR|PHP|THB|VND|ZAR|KES|KSh|TZS|TSh|UGX|USh|RWF|Frw|NGN|GHS|BRL|MXN|Rs)\\b\\.?|\\b(?:RM|Rp|Rs|KSh)(?=\\d))';
const NOISE = /\b(?:duitnow|ibg|instant|interbank|giro|tnfr|trf|fund|funds|fpx|transfer(?:red)?|payment|pymt|received|receive|credit|cr|qr|online|banking|from|dari|daripada|to|kepada|ref(?:erence)?|no|gave|gives|beri|bagi|sent|hantar|donat(?:ed|ion|e)|derma|sumbangan|gift|paid|thanks|for|untuk|on|at|by|the)\b/gi;

export const number = s => { s = String(s).replace(/[^\d.,]/g, ''); const cut = s.match(/[.,](\d{1,2})$/); const whole = (cut ? s.slice(0, -cut[0].length) : s).replace(/[.,]/g, ''); return Number(whole + (cut ? '.' + cut[1] : '')); };
const iso = (y, m, d) => { const t = new Date(Date.UTC(y, m, d)); return t.getUTCMonth() === m && t.getUTCDate() === d ? t.toISOString().slice(0, 10) : null; };
const year = s => { const n = Number(s.replace(/\D/g, '')); return n < 100 ? 2000 + n : n; };

function findDate(text, order, now) {
  const guess = (m, d) => { const y = now.getFullYear(), a = iso(y, m, d); return a && a > now.toISOString().slice(0, 10) ? iso(y - 1, m, d) : a; };
  const tries = [
    [/\b(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:T[\d:.]+Z?)?\b/, m => iso(+m[1], m[2] - 1, +m[3])],
    [/(?<!\d[.,]?)(\d{1,2})([-/.])(\d{1,2})\2(\d{4}|\d{2})(?![\d])/, m => order === 'mdy' ? iso(year(m[4]), m[1] - 1, +m[3]) : iso(year(m[4]), m[3] - 1, +m[1])],
    [new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th|hb)?[\\s.-]*(${M})\\b\\.?[\\s,-]*(${YEAR})(?![\\d.,])`, 'i'), m => iso(year(m[3]), MONTHS[m[2].toLowerCase()], +m[1])],
    [new RegExp(`\\b(${M})\\b\\.?\\s*(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{4})\\b`, 'i'), m => iso(+m[3], MONTHS[m[1].toLowerCase()], +m[2])],
    [new RegExp(`\\b(${M})\\b\\.?[\\s,-]*(\\d{4}|['’]\\d{2})(?![\\d.,])`, 'i'), m => iso(year(m[2]), MONTHS[m[1].toLowerCase()], 15)],
    [new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th|hb)?\\s*(${M})\\b`, 'i'), m => guess(MONTHS[m[2].toLowerCase()], +m[1])],
    [new RegExp(`\\b(${M})\\b\\.?\\s*(\\d{1,2})(?:st|nd|rd|th)?(?![\\d.,])`, 'i'), m => guess(MONTHS[m[1].toLowerCase()], +m[2])],
    [/(?<![\d.,/])(\d{1,2})\/(\d{1,2})(?![\d/])/, m => order === 'mdy' ? guess(m[1] - 1, +m[2]) : guess(m[2] - 1, +m[1])],
    [new RegExp(`\\b(${M})\\b`, 'i'), m => guess(MONTHS[m[1].toLowerCase()], 15)],
  ];
  for (const [re, make] of tries) { const m = text.match(re), date = m && make(m); if (date) return { date, hit: m[0], rest: text.replace(m[0], ' | ') }; }
  return { date: null, rest: text };
}

/** Mobile numbers people write without a leading 0 or +, by dialling code. */
const LOCAL = { 1: /^1?[2-9]\d\d[2-9]\d{6}$/, 30: /^69\d{8}$/, 34: /^[67]\d{8}$/, 39: /^3\d{8,9}$/, 48: /^[4-8]\d{8}$/, 51: /^9\d{8}$/, 52: /^[1-9]\d{9}$/, 55: /^[1-9]\d9\d{8}$/, 56: /^9\d{8}$/, 57: /^3\d{9}$/, 65: /^[689]\d{7}$/, 91: /^[6-9]\d{9}$/, 351: /^9\d{8}$/, 852: /^[4-9]\d{7}$/, 977: /^9[78]\d{8}$/ };
function localPhone(text, dial) {
  const re = LOCAL[dial]; if (!re) return null;
  for (const m of text.matchAll(/(?<![\d.,])\(?\d+\)?(?:[ .-]{1,2}\(?\d+\)?)*/g)) {
    if (/(?:\bref\w*|\btxn|\btrans\w*|\bacc\w*|\bid|\bno|#)[ .:#-]*$/i.test(text.slice(Math.max(0, m.index - 30), m.index))) continue; // a bank reference, not a phone
    const g = [...m[0].matchAll(/\(?\d+\)?/g)];
    for (let len = Math.min(g.length, 6); len > 0; len--) for (let i = 0; i + len <= g.length; i++) {
      const end = g[i + len - 1], s = m[0].slice(g[i].index, end.index + end[0].length); if (s.length < 24 && re.test(s.replace(/\D/g, ''))) return s;
    }
  }
  return null;
}

export function phoneIn(text, dial) {
  for (const m of text.matchAll(/(?<!\d[.,]?)(?:\+\s?\d|0\d|60\d)[\d]*(?:[ ()-]{1,2}\d{2,})*/g)) {
    let s = m[0]; const max = /^(?:\+|00)/.test(s) ? 15 : 12;
    while (s.replace(/\D/g, '').length > max && /[ ()-]+\d+$/.test(s)) s = s.replace(/[ ()-]+\d+$/, '');
    const n = s.replace(/\D/g, '').length; if (n >= 9 && n <= max) return { phone: s.trim(), rest: text.replace(s, ' | ') };
  }
  const s = localPhone(text, dial); if (s) return { phone: s, rest: text.replace(s, ' | ') };
  return { phone: '', rest: text };
}

const tidy = s => { s = s.replace(/["“”*_#•·()[\]<>=]+/g, ' ').replace(/\s+/g, ' ').replace(/^[\s\-–—:,;.|/&+]+|[\s\-–—:,;.|/&+]+$/g, '').trim(); return s.length > 3 && s === s.toUpperCase() ? s.toLowerCase().replace(/(^|[\s'’-])\p{L}/gu, c => c.toUpperCase()) : s; };
const nameFrom = rest => { for (const part of rest.replace(NOISE, ' ').split(/[|:;,\t]|\s[-–—]\s/)) { const s = tidy(part.replace(/\b\w*\d\w*\b/g, ' ')); if (/\p{L}{2}/u.test(s)) return s.slice(0, 48); } return ''; };
/** The name you would use to greet someone: stops before "bin", "binti", "a/l" and similar. */
export const greet = full => full.split(/\s+(?:bin|binti|bte|bt|a\/l|a\/p|s\/o|d\/o)\b/i)[0].trim() || full;

function readLine(line, order, now, header, dial) {
  if (/\bDR\b|\bdebit\b|(?:^|\s)-\s?(?:RM\s?)?\d[\d,]*\.\d{2}\b/.test(line)) return { out: true };
  const chat = line.match(/^\[?([\d/.-]+,?\s+[\d:.]+(?:\s?[ap]\.?m\.?)?)\]?\s*(?:-\s*)?([^:]{2,48}):\s*(.*)$/i);
  const time = /\b\d{1,2}[:.]\d{2}(?::\d{2})?\s*(?:[ap]\.?m\.?)\b|\b\d{1,2}:\d{2}(?::\d{2})?\b/gi;
  const pull = text => {
    const money = text.match(new RegExp(`${CODE}\\s*(${NUM})`, 'i')) || text.match(new RegExp(`(?<!\\d[.,]?)(${NUM})\\s*${CODE}`, 'i'));
    if (money) { const p = phoneIn(text.replace(money[0], ' | '), dial); return { amount: number(money[1]), sure: true, ...p }; }
    const p = phoneIn(text, dial), all = [...p.rest.matchAll(new RegExp(`(?<!\\d[.,]?|\\p{L})(${NUM})(?![\\p{L}])`, 'gu'))], cents = all.find(m => /[.,]\d{2}$/.test(m[1])), hit = cents || all.at(-1);
    return { amount: hit ? number(hit[1]) : null, sure: Boolean(cents) || all.length === 1, phone: p.phone, rest: hit ? p.rest.replace(hit[1], ' | ') : p.rest };
  };
  if (chat) { const d = findDate(chat[1], order, now), a = pull(chat[3]); if (!a.amount) return { chatter: true }; return { name: tidy(chat[2]), date: d.date, amount: a.amount, phone: phoneIn(chat[2], dial).phone || a.phone, note: chat[3], sure: a.sure }; }
  // commas that separate things, not thousands: "2026-04-01,20" or "50,0123456789"
  line = line.replace(/(\p{L}|\d[-/.]\d{1,2}[-/.]\d{1,4}|(?<![\p{L}\d.,])20\d\d),(?=\d)/gu, '$1 | ').replace(/(\d),(?=\d{4}-\d|\d{1,2}[-/.]\d{1,2}[-/.]\d|0\d{8}|\d{1,2} ?\p{L})/gu, '$1 | ');
  let d = findDate(line.replace(time, ' '), order, now), a = pull(d.rest);
  if (d.date && !a.amount) { const again = pull(line), who = nameFrom(again.rest); if (!nameFrom(d.rest) && !(who && again.amount && !/\b(?:19|20)\d{2}\b|\d[/.-]\d/.test(line))) return { header: d.date }; d = { date: null, rest: line }; a = again; }
  if (d.hit && MONTHS[d.hit.toLowerCase()] !== undefined && !nameFrom(a.rest)) { a.rest += ' | ' + d.hit; d = { date: null }; } // someone called May or Mei
  return { name: nameFrom(a.rest), date: d.date || header, amount: a.amount, phone: a.phone, note: line, sure: a.sure };
}

const split = (line, by) => { const out = []; let cell = '', q = false; for (const c of line) { if (c === '"') q = !q; else if (c === by && !q) { out.push(cell); cell = ''; } else cell += c; } return [...out, cell].map(s => s.trim()); };
const HEADS = { animal: /animal|\bpet\b|haiwan|for whom|^(?:for|untuk)$/i, phone: /phone|mobile|\btel|whatsapp|handphone|^hp$/i, date: /date|tarikh|when|month|bulan/i, debit: /debit|money out|withdraw|paid out|keluar/i, credit: /credit|kredit|money in|deposit|paid in|masuk/i, amount: /amount|jumlah|amaun|gift|donat|\bderma\b|total|value|\bsum\b/i, name: /name|nama|donor|penderma|sender|payer|contact|^from$|^dari(?:pada)?$/i, about: /desc|detail|particular|butiran|narrative|remark|note|catatan|memo/i };
const headers = cells => { const at = {}; cells.forEach((c, i) => { for (const k in HEADS) if (at[k] === undefined && HEADS[k].test(c)) { at[k] = i; return; } }); return (at.name ?? at.about) !== undefined && (at.amount ?? at.credit) !== undefined ? at : null; };
const serial = v => /^\d{5}(?:\.\d+)?$/.test(v) && v > 30000 && v < 70000 ? new Date(Date.UTC(1899, 11, 30) + Math.floor(v) * 864e5).toISOString().slice(0, 10) : v;

function order(text) {
  let dmy = 0, mdy = 0, either = 0;
  for (const m of text.matchAll(/(?<![\d.,/-])(\d{1,2})([-/.])(\d{1,2})\2(?:\d{4}|\d{2})(?!\d)/g)) { if (+m[1] > 12) dmy++; else if (+m[3] > 12) mdy++; else if (m[1] !== m[3]) either++; }
  return { order: mdy > dmy ? 'mdy' : 'dmy', unclear: !dmy && !mdy && either > 0 };
}

/** @returns {{people: object[], fix: object[], out: number, unclear: boolean, order: string}} fix holds lines that need a hand. */
export function readList(input, opts = {}) {
  const now = opts.now || new Date(), limit = new Date(+now + 864e5).toISOString().slice(0, 10);
  const table = Array.isArray(input) ? input.map(r => r.map(c => String(c ?? '').trim())) : null;
  const lines = table ? table.map(r => r.join('\t')) : String(input).replace(/\r/g, '').replace(/[\u200e\u200f\u202a-\u202e]/g, '').replace(/[\u00a0\u202f]/g, ' ').split('\n');
  const found = order(lines.join('\n')), use = opts.order || found.order, gifts = [], fix = []; let out = 0, header = null, cols = null, by = null;
  lines.forEach((raw, i) => {
    if (!raw.trim()) return; let g;
    if (!cols) { for (const sep of table ? ['\t'] : ['\t', ',', ';', '|']) { const c = table ? table[i] : split(raw, sep), h = c.length > 1 && headers(c); if (h) { cols = h; by = sep; return; } } }
    if (cols) {
      const c = table ? table[i] : split(raw, by), at = k => cols[k] === undefined ? '' : c[cols[k]] || '', cash = at('credit') || at('amount');
      if (!/[1-9]/.test(cash)) { if (/[1-9]/.test(at('debit'))) out++; return; }
      if (/^\s*[-(]/.test(cash) || /DR$/i.test(cash)) { out++; return; }
      g = { name: tidy(at('name')) || nameFrom(at('about')), date: findDate(serial(at('date')), use, now).date, amount: number(cash), phone: at('phone').replace(/^(\d{9,11})$/, '$1'), note: at('animal') || at('about'), sure: true };
      if (!g.name && !g.date) return;
    } else g = readLine(raw, use, now, header, opts.dial);
    if (g.out) return void out++; if (g.chatter) return; if (g.header) return void (header = g.header);
    if (!g.amount && !g.date && !g.phone && !/\d/.test(raw)) return;
    if (g.name && g.amount > 0 && g.date && g.date <= limit && g.sure) gifts.push(g);
    else fix.push({ line: raw.trim().slice(0, 140), name: g.name || '', amount: g.amount || '', date: g.date && g.date <= limit ? g.date : '', phone: g.phone || '' });
  });
  return { people: group(gifts), fix, out, unclear: found.unclear, order: use };
}

const key = s => s.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]/gu, '');
const digits = s => (s || '').replace(/\D/g, '').slice(-8);
/** Same person if the full name matches, or the last eight digits of the phone do. */
export const same = (a, b) => key(a.full || a.name) === key(b.full || b.name) || (digits(a.phone).length === 8 && digits(a.phone) === digits(b.phone));
export function group(gifts) {
  const people = [];
  for (const g of gifts) {
    let p = people.find(x => same(x, g)); if (!p) people.push(p = { full: g.name, name: greet(g.name), phone: g.phone || '', gifts: [] });
    p.phone ||= g.phone || ''; p.gifts.push({ date: g.date, amount: g.amount, note: g.note });
  }
  return people;
}
