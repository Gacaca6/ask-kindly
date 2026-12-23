// The tested model: twelve numbers from gift dates and amounts, learned from 95,412 real donors (KDD Cup 1998, CC BY 4.0).
// Source and test: research/donor_gate.py
export const MODEL = {"features": ["months_since_last", "months_since_first", "gap_first_second", "gifts", "total", "average", "last_gift", "largest", "smallest", "recent_gifts", "recent_total", "gifts_per_year"], "give": [-1.53382, -0.56635, 0.15113, -0.03922, 0.01542, 0.07693, 0.04365, -0.09404, -0.26859, 0.08336, 0.6618, -0.1491, -0.27195], "amount": [0.49393, 0.01887, 0.01261, 0.01518, -0.2276, 0.1423, 0.22609, 0.32645, 0.05782, -0.06831, -0.45352, 0.27553, 0.08086]};
// For someone with up to three gifts on the list, only two facts are used: months since the last one, and how much. A second gift must never lower their place (notebook, section 4).
export const TWO = { give: [-0.3779, -0.50341, -0.40168], amount: [0.46716, -0.02339, 0.85268] };
const TYPICAL_GIFT = 15; // assumed middle gift in the learning data, used to scale other currencies
const months = (a, b) => (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth();
const sum = (w, x) => w[0] + x.reduce((t, v, i) => t + Math.log1p(Math.max(0, v)) * w[i + 1], 0);

export const score = x => { const [w, v] = x[3] <= 3 ? [TWO, [x[0], x[6]]] : [MODEL, x]; return { chance: 1 / (1 + Math.exp(-sum(w.give, v))), amount: Math.exp(sum(w.amount, v)) }; };

export function features(gifts, now, scale = 1) {
  const g = [...gifts].sort((a, b) => a.date - b.date), v = g.map(x => x.amount * scale), total = v.reduce((a, b) => a + b, 0);
  const since = months(g.at(-1).date, now), first = months(g[0].date, now), recent = g.map((x, i) => months(x.date, now) <= 36 ? v[i] : 0).filter(Boolean);
  return [since, first, g[1] ? months(g[0].date, g[1].date) : -1, g.length, total, total / g.length, v.at(-1), Math.max(...v), Math.min(...v), recent.length, recent.reduce((a, b) => a + b, 0), g.length / Math.max(1, first / 12)];
}

const DAY = 864e5, gifts = p => p.gifts.map(g => ({ date: new Date(g.date), amount: g.amount }));
export const REST = 60;
/** Best person to write to first: equal weight on how likely they are to give and how much (notebook, section 4). Anyone who gave or was written to in the last 60 days is marked as resting. */
export function rank(people, now = new Date(), restDays = REST) {
  const known = people.filter(p => p.gifts.length).map(p => ({ p, g: gifts(p).sort((a, b) => a.date - b.date) }));
  const mid = known.map(k => k.g.at(-1).amount).sort((a, b) => a - b), scale = TYPICAL_GIFT / (mid[mid.length >> 1] || TYPICAL_GIFT);
  return known.map(({ p, g }) => {
    const s = score(features(g, now, scale)), quiet = Math.max(+g.at(-1).date, ...(p.asked || []).map(a => +new Date(a.date)));
    return { ...p, chance: s.chance, value: s.chance * Math.sqrt(s.amount), resting: now - quiet < restDays * DAY };
  }).sort((a, b) => b.value - a.value);
}
