"""How much should the likely amount count against the chance of giving? Decided on out-of-fold predictions for the LEARNING records only.
score = chance x amount^k. k=1 is most money per message, k=0 is most replies."""
import re, numpy as np
src = open('notebook/ask_kindly.py', encoding='utf8').read(); src = src[:src.index("# ## 4. Most money")]; src = src.replace('plt.show()', ''); exec(re.sub(r'^# %%.*$', '', src, flags=re.M))
P, A = np.zeros(len(y)), np.zeros(len(y))
for tr, te in StratifiedKFold(5, shuffle=True, random_state=0).split(Xl, y): P[te], A[te] = apply(readable(Xl.iloc[tr], y[tr], a[tr]), Xl.iloc[te])
last = Xl.last_gift.values
def sim(score, n, take, times=20000):
    r = np.random.default_rng(11); g = m = 0.
    for _ in range(times): i = r.integers(0, len(y), n); j = i[np.argsort(-score[i])[:take]]; g += y[j].mean(); m += a[j].mean()
    return g / times, m / times
print('LEARNING DATA. chance:', f'{y.mean():.2%} gave, ${a.mean():.2f} a message')
for n, take in ((50, 3), (50, 15), (150, 3), (150, 30)):
    print(f'\nlist of {n}, first {take} people')
    for k in (0, .25, .5, .75, 1): g, m = sim(P * A ** k, n, take); print(f'  k={k:<5} {g:.2%} gave  ${m:.2f} a message')
    g, m = sim(last + np.random.default_rng(0).random(len(last)) * 1e-6, n, take); print(f'  largest last gift {g:.2%} gave ${m:.2f}')
    g, m = sim(-Xl.months_since_last.values + np.random.default_rng(0).random(len(last)) * 1e-6, n, take); print(f'  most recent gift  {g:.2%} gave ${m:.2f}')
    g, m = sim(Xl.gifts.values + np.random.default_rng(0).random(len(last)) * 1e-6, n, take); print(f'  gave most often   {g:.2%} gave ${m:.2f}')
