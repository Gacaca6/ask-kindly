import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { score, features, rank } from './model.js'; import { sample } from './sample.js'; const PEOPLE = sample('en').people;
test('gives the same answers as the tested Python model', () => {
  const c = JSON.parse(readFileSync(new URL('../research/model_export.txt', import.meta.url), 'utf8').split('\n').find(l => l.startsWith('CHECK_JSON')).slice(11));
  c.rows.forEach((r, i) => { if (r[3] <= 3) return; const s = score(r); assert.ok(Math.abs(s.chance - c.give[i]) < 2e-4, `${s.chance} ${c.give[i]}`); assert.ok(Math.abs(s.amount / c.amount[i] - 1) < 2e-3, `${s.amount} ${c.amount[i]}`); });
});
test('currency does not change the order', () => {
  const k = PEOPLE.map(p => ({ ...p, gifts: p.gifts.map(g => ({ ...g, amount: g.amount * 350 })) }));
  assert.deepEqual(rank(k).map(p => p.id), rank(PEOPLE).map(p => p.id));
});
test('someone who gave last month is left alone', () => assert.equal(rank(PEOPLE).find(p => p.id === 'siti').resting, true));
test('a person with one gift works', () => assert.ok(features([{ date: new Date(2026, 0, 1), amount: 5 }], new Date(2026, 5, 1)).every(Number.isFinite)));
test('up to three gifts on the list uses the two-fact formula', () => { const s = score([8, 8, -1, 1, 20, 20, 20, 20, 20, 1, 20, 1]); assert.ok(Math.abs(s.chance - 0.062566) < 1e-5); assert.ok(Math.abs(s.amount - 20.32335) < 1e-4); });
test('of two people with one gift, the more recent comes first', () => { const p = (id, date) => ({ id, gifts: [{ date, amount: 20 }] }); assert.deepEqual(rank([p('old', '2025-01-01'), p('new', '2026-06-01')], new Date(2026, 11, 1)).map(x => x.id), ['new', 'old']); });
test('writing down an older gift never lowers a place', () => { for (const [gap, n] of [[6, 9], [12, 9], [3, 3]]) { let was = 0; for (let k = 1; k <= n; k++) { const gifts = Array.from({ length: k }, (_, i) => ({ date: new Date(2026, 8 - i * gap, 2), amount: 50 })), v = rank([{ gifts }], new Date(2026, 11, 23))[0].value; assert.ok(v >= was - 1e-9, `${gap} months apart, gift ${k}`); was = v; } } });
