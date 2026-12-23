"""What if only each person's last gift was written down? Decided on out-of-fold predictions for the LEARNING records only."""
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
def sim(scores, pool, n=50, take=3, times=20000):
    r = np.random.default_rng(11); out = np.zeros((len(scores), 2))
    for _ in range(times):
        i = pool[r.integers(0, len(pool), n)]; j = r.random(n) * 1e-9; thin = r.random(n) < .5
        for k, f in enumerate(scores): q = i[np.argsort(-(f(i, thin) + j))[:take]]; out[k] += y[q].mean(), a[q].mean()
    return out / times
def show(title, rules, pool=np.arange(N)):
    print('\n' + title)
    for n, (g, m) in zip(rules, sim(list(rules.values()), pool)): print(f'  {n:<34} {g:.2%} gave  ${m:.2f} a message')
print('LEARNING DATA. chance:', f'{y.mean():.2%} gave, ${a.mean():.2f} a message. Gave once only: {one.mean():.1%} of people')
show('every person has only the last gift written down', {'model as it is': lambda i, t: now[i], 'two-fact model': lambda i, t: small[i], 'most recent': lambda i, t: recent[i]})
show('half the people have only the last gift', {'model as it is': lambda i, t: np.where(t, now[i], full[i]), 'two facts for people with one gift': lambda i, t: np.where(t | one[i], small[i], full[i]), 'most recent': lambda i, t: recent[i]})
show('complete records', {'model as it is': lambda i, t: full[i], 'two facts for people with one gift': lambda i, t: np.where(one[i], small[i], full[i]), 'most recent': lambda i, t: recent[i]})
show('people who truly gave once', {'model as it is': lambda i, t: full[i], 'two-fact model': lambda i, t: small[i], 'most recent': lambda i, t: recent[i]}, np.flatnonzero(one))
