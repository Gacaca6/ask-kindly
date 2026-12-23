// Everything stays in this browser. There is no server to send it to.
const open = () => new Promise((yes, no) => { const r = indexedDB.open('ask-kindly', 1); r.onupgradeneeded = () => r.result.createObjectStore('lists'); r.onsuccess = () => yes(r.result); r.onerror = () => no(r.error); });
const run = async (mode, fn) => { const db = await open(); try { return await new Promise((yes, no) => { const t = db.transaction('lists', mode), r = fn(t.objectStore('lists')); t.oncomplete = () => yes(r?.result); t.onabort = t.onerror = () => no(t.error); }); } finally { db.close(); } };
export const load = key => run('readonly', s => s.get(key));
export const save = (key, value) => run('readwrite', s => s.put(value, key));
export const clear = () => run('readwrite', s => s.clear());

export const empty = () => ({ v: 1, me: { name: '', country: '', dial: '', money: '', pay: '' }, people: [], animals: [], need: null, never: [], drafts: {}, day: { date: '', sent: [], skipped: [] } });
/** Accepts a backup only if it has the right shape, and keeps only the fields the app knows. */
export function fromBackup(text) {
  const d = JSON.parse(text), str = (s, n = 400) => String(s ?? '').slice(0, n), day = s => /^\d{4}-\d\d-\d\d/.test(s) ? String(s).slice(0, 10) : null;
  if (d?.app !== 'ask-kindly' || !Array.isArray(d.data?.people) || !Array.isArray(d.data?.animals)) throw new Error('not a backup');
  const s = d.data, e = empty();
  e.me = Object.fromEntries(Object.keys(e.me).map(k => [k, str(s.me?.[k])])); e.me.check = s.me?.check !== false;
  e.people = s.people.map(p => ({ id: str(p.id, 60) || crypto.randomUUID(), name: str(p.name, 80), full: str(p.full || p.name, 80), phone: str(p.phone, 30), never: Boolean(p.never), gifts: (p.gifts || []).filter(g => day(g.date) && g.amount > 0).map(g => ({ date: day(g.date), amount: Number(g.amount), animal: str(g.animal, 60), need: str(g.need, 60) })), asked: (p.asked || []).filter(a => day(a.date)).map(a => ({ date: day(a.date), animal: str(a.animal, 60), by: a.by === 'chance' ? 'chance' : 'pick' })) })).filter(p => p.name);
  e.animals = s.animals.map(a => ({ id: str(a.id, 60) || crypto.randomUUID(), name: str(a.name, 40), kind: str(a.kind, 80), they: ['him', 'her', 'them'].includes(a.they) ? a.they : 'them', news: str(a.news), newsDate: day(a.newsDate) || '', photo: /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(a.photo) ? a.photo : '' })).filter(a => a.name);
  if (s.need?.what && s.need.cost > 0) e.need = { id: str(s.need.id, 60) || crypto.randomUUID(), animal: str(s.need.animal, 60), what: str(s.need.what, 80), cost: Number(s.need.cost) };
  return e;
}

export async function shrink(file, max = 1000) {
  const bmp = await createImageBitmap(file), k = Math.min(1, max / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); bmp.close(); return c.toDataURL('image/jpeg', .8);
}
