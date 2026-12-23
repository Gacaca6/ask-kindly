"""A second gift must never count against someone. Which rule fixes that at the least cost? Decided on out-of-fold predictions for the LEARNING records only."""
import re, numpy as np
src = open('notebook/ask_kindly.py', encoding='utf8').read(); src = src[:src.index("# ## 4. Most money")].replace('plt.show()', ''); exec(re.sub(r'^# %%.*$', '', src, flags=re.M))
def only_last(X):
    X = X.copy(); X['gifts'] = 1; X['gap_first_second'] = -1; X['months_since_first'] = X.months_since_last; X['recent_gifts'] = 1; X['gifts_per_year'] = 1 / (X.months_since_last / 12).clip(lower=1)
    for c in ('total', 'average', 'largest', 'smallest', 'recent_total'): X[c] = X.last_gift
    return X
TWO = ['months_since_last', 'last_gift']; N = len(y); Xt = only_last(Xl); full, now, small = np.zeros(N), np.zeros(N), np.zeros(N)
for tr, te in StratifiedKFold(5, shuffle=True, random_state=0).split(Xl, y):
    w = readable(Xl.iloc[tr], y[tr], a[tr]); v = readable(Xl.iloc[tr][TWO], y[tr], a[tr]); s = lambda W, X: (lambda p, m: p * m ** .5)(*apply(W, X))
    full[te], now[te], small[te] = s(w, Xl.iloc[te]), s(w, Xt.iloc[te]), s(v, Xl.iloc[te][TWO])
one = (Xl.gifts == 1).values; recent = -Xl.months_since_last.values.astype(float)
def sim(scores, pool, n=50, take=3, times=12000):
    r = np.random.default_rng(11); out = np.zeros((len(scores), 2))
    for _ in range(times):
        i = pool[r.integers(0, len(pool), n)]; j = r.random(n) * 1e-9; thin = r.random(n) < .5
        for k, f in enumerate(scores): q = i[np.argsort(-(f(i, thin) + j))[:take]]; out[k] += y[q].mean(), a[q].mean()
    return out / times
def show(title, rules, pool=np.arange(N)):
    print('\n' + title)
    for n, (g, m) in zip(rules, sim(list(rules.values()), pool)): print(f'  {n:<34} {g:.2%} gave  ${m:.2f} a message')
g = Xl.gifts.values; best = np.maximum(full, small)
print('LEARNING DATA. People with 1, 2, 3, 4-6, 7+ gifts:', [f'{((g >= a_) & (g <= b_)).mean():.1%}' for a_, b_ in ((1, 1), (2, 2), (3, 3), (4, 6), (7, 999))])
print('Gave again, same groups:', [f'{y[(g >= a_) & (g <= b_)].mean():.2%}' for a_, b_ in ((1, 1), (2, 2), (3, 3), (4, 6), (7, 999))])
rules = {'now: two facts for one gift': lambda i, t: np.where(t | one[i], small[i], full[i]), 'never below the two-fact score': lambda i, t: np.where(t | one[i], small[i], best[i]),
  'two facts up to 2 gifts': lambda i, t: np.where(t | (g[i] <= 2), small[i], full[i]), 'two facts up to 3 gifts': lambda i, t: np.where(t | (g[i] <= 3), small[i], full[i]), 'two facts for everyone': lambda i, t: small[i], 'most recent': lambda i, t: recent[i]}
clear = {n: (lambda f: lambda i, t: f(i, np.zeros_like(t)))(f) for n, f in rules.items()}
show('complete records', clear)
show('half the people have only the last gift', rules)
show('people with one to three gifts', clear, np.flatnonzero(g <= 3))
top = lambda s: np.argsort(-s, kind='stable')[:N // 10]
print('\nTop tenth of everyone'); al, no = np.arange(N), np.zeros(N, bool)
for n, f in rules.items(): j = top(f(al, no).astype(float)); print(f'  {n:<34} {y[j].mean():.2%} gave  ${a[j].mean():.2f}')
