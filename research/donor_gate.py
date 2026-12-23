"""Gate test: with only what a rescuer's own list contains (who gave, when, how much), can we pick the people most likely to give again?

Data: KDD Cup 1998 (CC BY 4.0, doi 10.24432/C5401H). A real US charity mailing in June 1997 to people whose last gift was 13 to 24 months earlier.
All choices are made on the 95,412 learning records. The 96,367 official validation records are scored once.
"""
import numpy as np, pandas as pd
from sklearn.ensemble import HistGradientBoostingClassifier, HistGradientBoostingRegressor
from sklearn.linear_model import LogisticRegression, Ridge
from sklearn.model_selection import StratifiedKFold
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.metrics import roc_auc_score

months = lambda s: (pd.to_numeric(s, errors='coerce') // 100) * 12 + pd.to_numeric(s, errors='coerce') % 100
NOW = 97 * 12 + 6
def features(d):
    f = pd.DataFrame(index=d.index); amt = d[[f'RAMNT_{i}' for i in range(3, 25)]].apply(pd.to_numeric, errors='coerce')
    last, first, nxt = months(d.LASTDATE), months(d.FISTDATE), months(d.NEXTDATE)
    f['months_since_last'] = NOW - last; f['months_since_first'] = (NOW - first).clip(0); f['gap_first_second'] = (nxt - first).fillna(-1)
    f['gifts'] = d.NGIFTALL; f['total'] = d.RAMNTALL; f['average'] = d.AVGGIFT; f['last_gift'] = d.LASTGIFT; f['largest'] = d.MAXRAMNT; f['smallest'] = d.MINRAMNT
    f['recent_gifts'] = amt.gt(0).sum(axis=1); f['recent_total'] = amt.sum(axis=1); f['gifts_per_year'] = f.gifts / (f.months_since_first / 12).clip(lower=1)
    return f.astype(float)
def logs(f): return np.log1p(f.clip(lower=0)).fillna(0)

use = ['CONTROLN', 'LASTDATE', 'FISTDATE', 'NEXTDATE', 'NGIFTALL', 'RAMNTALL', 'AVGGIFT', 'LASTGIFT', 'MAXRAMNT', 'MINRAMNT'] + [f'RAMNT_{i}' for i in range(3, 25)]
lrn = pd.read_csv('cup98LRN.txt', usecols=use + ['TARGET_B', 'TARGET_D'], low_memory=False)
val = pd.read_csv('cup98VAL.txt', usecols=use, low_memory=False).merge(pd.read_csv('valtargt.txt'), on='CONTROLN', validate='one_to_one')
assert (len(lrn), len(val)) == (95412, 96367); print('mail everyone, net of $0.68 each:', round(val.TARGET_D.sum() - .68 * len(val), 2), '(published: 10,560)')
Xl, Xv, y, a = features(lrn), features(val), lrn.TARGET_B.values, lrn.TARGET_D.values

def fit(kind, X, y, a):
    g = y == 1; L = logs(X)
    if kind == 'simple':
        p = make_pipeline(StandardScaler(), LogisticRegression(C=.1, max_iter=2000)).fit(L, y); m = make_pipeline(StandardScaler(), Ridge(10)).fit(L[g], np.log(a[g]))
        s = np.exp(np.var(np.log(a[g]) - m.predict(L[g])) / 2); return lambda Z: (p.predict_proba(logs(Z))[:, 1], np.exp(m.predict(logs(Z))) * s)
    p = HistGradientBoostingClassifier(max_iter=120, learning_rate=.04, max_leaf_nodes=12, min_samples_leaf=300, l2_regularization=20, random_state=0).fit(X, y)
    m = HistGradientBoostingRegressor(max_iter=100, learning_rate=.05, max_leaf_nodes=8, min_samples_leaf=60, random_state=0).fit(X[g], a[g]); return lambda Z: (p.predict_proba(Z)[:, 1], m.predict(Z).clip(.5))
rules = {'most recent gift': lambda f: -f.months_since_last, 'largest last gift': lambda f: f.last_gift, 'gave most often': lambda f: f.gifts, 'gave most in total': lambda f: f.total,
         'recency+frequency+money': lambda f: (-f.months_since_last).rank(pct=True) + f.gifts.rank(pct=True) + f.average.rank(pct=True), 'recent gifts x average': lambda f: f.recent_gifts * f.average, 'last gift x gifts per year': lambda f: f.last_gift * f.gifts_per_year}
rng = np.random.default_rng(0)
def top(score, money, share):
    s = np.asarray(score, float) + rng.random(len(score)) * 1e-9; return money[np.argsort(-s)[: int(len(s) * share)]].sum() / money.sum()

oof = {k: np.zeros(len(y)) for k in ('simple', 'trees')}
for tr, te in StratifiedKFold(5, shuffle=True, random_state=0).split(Xl, y):
    for k in oof: p, m = fit(k, Xl.iloc[tr], y[tr], a[tr])(Xl.iloc[te]); oof[k][te] = p * m
print('\nchosen on learning data, share of money in the top 10%:'); cv = {k: top(s, a, .1) for k, s in [*oof.items(), *((n, r(Xl)) for n, r in rules.items())]}
for k, s in sorted(cv.items(), key=lambda t: -t[1]): print(f'  {k:28s}{s:.1%}')
kind = max(oof, key=cv.get); rule = max(rules, key=cv.get); print('model:', kind, '| best simple rule:', rule)

p, m = fit(kind, Xl, y, a)(Xv); money = val.TARGET_D.values; score = p * m
print('\nUNSEEN 96,367 people. Share of all money found in the top:       5%     10%     20%     50%')
for n, s in [('picking at random', rng.random(len(val))), *((k, r(Xv)) for k, r in rules.items()), ('OUR MODEL', score)]: print(f'  {n:50s}', *(f'{top(s, money, q):7.1%}' for q in (.05, .1, .2, .5)))
best = rules[rule](Xv).values; d = []
for _ in range(1000): i = rng.integers(0, len(val), len(val)); d.append(top(score[i], money[i], .1) - top(best[i], money[i], .1))
print('model minus best rule at 10%, 95% range:', np.percentile(d, [2.5, 97.5]).round(3), '| AUC for giving at all', round(roc_auc_score(val.TARGET_B, p), 3))
sel = score > .68; print(f'1998 contest score: {money[sel].sum() - .68 * sel.sum():,.0f} from {sel.sum():,} letters (winner 14,712; all 12 features come from gift dates and amounts)')
q = pd.qcut(p, 10, labels=False, duplicates='drop'); print('calibration, said vs gave:', [(f'{p[q == i].mean():.1%}', f'{val.TARGET_B.values[q == i].mean():.1%}') for i in sorted(set(q))])
g = money > 0; ask = m[g]; print('ask amount, typical miss: model', round(np.median(np.abs(ask - money[g])), 2), '| repeat last gift', round(np.median(np.abs(Xv.last_gift.values[g] - money[g])), 2))
