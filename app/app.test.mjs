import test from 'node:test'; import assert from 'node:assert/strict';
import { WORDS, message, thanks } from './words.js'; import { waNumber, PLACES } from './places.js'; import { sample } from './sample.js'; import { fromBackup, empty } from './store.js'; import { rank } from './model.js';
test('both languages have exactly the same words', () => { assert.deepEqual(Object.keys(WORDS.ms).sort(), Object.keys(WORDS.en).sort()); for (const k in WORDS.en) assert.equal(typeof WORDS.ms[k], typeof WORDS.en[k], k); });
test('WhatsApp numbers', () => { const c = [['012-345 6789', '60', '60123456789'], ['+60 12 345 6789', '60', '60123456789'], ['60123456789', '60', '60123456789'], ['0788 123 456', '250', '250788123456'], ['+44 (0)7700 900123', '60', '4407700900123'], ['+44 (0)7700 900123', '44', '447700900123'], ['0060123456789', '60', '60123456789'], ['123', '60', ''], ['', '60', ''], ['0123456789', '', ''], ['98765 43210', '91', '919876543210'], ['6012345678', '60', '60 12345678'.replace(' ', '')]]; for (const [a, d, want] of c) assert.equal(waNumber(a, d), want, a); });
test('messages leave out what is missing', () => {
  const base = { person: 'Tom', me: 'Mei', amount: 'RM50', when: 'July', raised: '', cost: 'RM180', ask: 'RM50', pay: '' };
  for (const lang of ['en', 'ms']) for (const animal of [null, { name: 'Boss', kind: '', they: 'him', news: 'Home' }]) for (const need of [null, { what: 'food', who: '' }]) for (const theirs of [true, false]) { const m = message(lang, { ...base, animal, need, theirs }); assert.doesNotMatch(m, /undefined|null|NaN|\s,|\.\.|  /, m); if (!need) assert.doesNotMatch(m, /180/); }
  assert.match(message('en', { ...base, animal: null, need: null }), /^Hi Tom, it's Mei\. Thank you again for the RM50 you gave in July\.$/); assert.match(thanks('en', { person: 'Tom', me: '', amount: 'RM50', need: null }), /^Hi Tom\. Your RM50 arrived\. /);
});
test('sample is complete in both languages and never in the future', () => { for (const l of ['en', 'ms']) { const s = sample(l); assert.equal(rank(s.people).filter(p => !p.resting).length, 11); assert.ok(s.people.every(p => p.gifts.every(g => g.date <= new Date().toISOString().slice(0, 10)))); } });
test('a backup comes back the same, and junk or tricks are refused', () => {
  const s = empty(); s.me.name = 'Mei'; s.people = [{ id: 'a', name: 'Tom', full: 'Tom', phone: '', never: true, gifts: [{ date: '2026-01-02', amount: 5, animal: '', need: '' }], asked: [{ date: '2026-02-02', animal: '', by: 'chance' }] }];
  const back = fromBackup(JSON.stringify({ app: 'ask-kindly', data: s })); assert.deepEqual(back.people, s.people);
  for (const t of ['{}', 'x', '[]', 'null', '{"app":"ask-kindly"}']) assert.throws(() => fromBackup(t));
  assert.equal(fromBackup(JSON.stringify({ app: 'ask-kindly', data: { people: [], animals: [{ name: 'x', photo: 'https://evil.example/x.png' }] } })).animals[0].photo, '');
});
test('people never to be written to stay out, and one written to rests', () => { const p = [{ id: 1, gifts: [{ date: '2025-01-01', amount: 5 }], asked: [{ date: '2026-12-01' }] }]; assert.equal(rank(p, new Date('2026-12-22'))[0].resting, true); assert.equal(rank(p, new Date('2027-03-22'))[0].resting, false); assert.deepEqual(rank([]), []); });
test('country list is clean', () => assert.ok(PLACES.length > 45 && PLACES.every(p => /^[A-Z]{2}$/.test(p.code) && /^\d+$/.test(p.dial) && p.money)));
import { draw, tally } from './check.js';
test('chance draws are fair, about every other day, and never on tiny lists', () => {
  const free = Array.from({ length: 10 }, (_, i) => ({ id: 'p' + i })), n = {}; for (let i = 0; i < 40000; i++) { const d = draw(free); n[d] = (n[d] || 0) + 1; }
  assert.ok(Math.abs(n[''] / 40000 - .5) < .02); for (const p of free) assert.ok(Math.abs(n[p.id] / 40000 - .05) < .01, p.id); assert.equal(draw(free.slice(0, 5), true, () => 0), ''); assert.equal(draw(free, false, () => 0), '');
});
test('gifts are credited once, to the right message, within 30 days', () => {
  const p = (asked, gifts) => ({ asked: asked.map(([date, by]) => ({ date, by })), gifts: gifts.map(([date, amount]) => ({ date, amount })) });
  const t = tally([p([['2026-01-01', 'pick'], ['2026-03-05', 'chance']], [['2025-12-31', 9], ['2026-01-31', 50], ['2026-02-01', 7], ['2026-03-05', 20]]), p([['2026-06-20', 'pick']], [['2026-06-21', 5]]), p([], [['2026-01-01', 3]])], '2026-07-01');
  assert.deepEqual(t, { pick: { asked: 1, gave: 1, money: 50 }, chance: { asked: 1, gave: 1, money: 20 } });
});
test('a number in the local style opens the right chat, even when it begins like the country code', () => { for (const [n, dial, out] of [['98765 43210', '91', '919876543210'], ['9198765432', '91', '919198765432'], ['+91 91987 65432', '91', '919198765432'], ['(604) 555-0142', '1', '16045550142'], ['1 604 555 0142', '1', '16045550142'], ['391 234 5678', '39', '393912345678'], ['017-222 3344', '60', '60172223344'], ['60172223344', '60', '60172223344'], ['07700 900123', '44', '447700900123']]) assert.equal(waNumber(n, dial), out, n); });
