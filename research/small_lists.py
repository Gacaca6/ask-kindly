"""Does it still help on a rescuer's list, not a list of 96,367? Draws many small lists from the unseen records and picks three people from each.
The model here is the readable one shipped in the page, with each list's amounts scaled by its own middle gift, exactly as the page does it."""
import json, runpy, numpy as np
g = runpy.run_path('research/donor_gate.py'); Xl, Xv, logs, money = (g[k] for k in ('Xl', 'Xv', 'logs', 'money'))
m = json.loads(next(l for l in open('research/model_export.txt', encoding='utf8') if l.startswith('MODEL_JSON'))[11:]); W, A = map(np.array, (m['give'], m['amount']))
TYPICAL = float(np.median(Xl.last_gift)); print('middle last gift in the learning data:', TYPICAL, '| mean gift per person asked:', round(money.mean(), 3))
cash = [list(Xv).index(c) for c in ('total', 'average', 'last_gift', 'largest', 'smallest', 'recent_total')]; X = Xv.values.astype(float); rng = np.random.default_rng(1)
last, since, gifts = (Xv[c].values for c in ('last_gift', 'months_since_last', 'gifts'))
def score(rows):
    x = X[rows].copy(); x[:, cash] *= 15 / np.median(last[rows]); L = np.column_stack([np.ones(len(x)), np.nan_to_num(np.log1p(np.clip(x, 0, None)))])
    return 1 / (1 + np.exp(-L @ W)) * np.exp(L @ A)
print('\nSMALL LISTS: average money per message when writing to 3 people (US$), 20,000 lists each')
for n in (20, 50, 100, 200):
    r = {k: [] for k in ('random', 'most recent', 'largest last gift', 'model')}
    for _ in range(20000):
        i = rng.integers(0, len(X), n); pick = {'random': i[:3], 'most recent': i[np.argsort(since[i] + rng.random(n) * 1e-6)[:3]], 'largest last gift': i[np.argsort(-last[i] + rng.random(n) * 1e-6)[:3]], 'model': i[np.argsort(-score(i))[:3]]}
        for k, v in pick.items(): r[k].append(money[v].mean())
    d = np.array(r['model']) - np.array(r['largest last gift']); se = d.std() / len(d) ** .5
    print(f'  {n:4d} people:', ' | '.join(f'{k} {np.mean(v):.2f}' for k, v in r.items()), f'| model minus largest gift {d.mean():+.2f} (simulation error {se:.2f})')
