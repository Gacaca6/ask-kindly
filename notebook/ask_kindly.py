# %% [markdown]
# # Ask Kindly: who should a rescuer write to today?
#
# Animal rescuers have little time and know a few dozen people who once helped. **Ask Kindly** shows the three most likely to help again, with a message ready for WhatsApp.
#
# This notebook builds and tests the part that chooses. It runs from start to end on public data and produces the twelve numbers used in the app.
#
# **What it shows**
# 1. Gift dates and amounts alone are enough to choose better than chance.
# 2. Chasing the most money per message brings hardly any more replies than chance. We changed the goal because of that.
# 3. It works on lists of 20 to 200 people, which is what a rescuer has. Most of the benefit is in the first people chosen.
# 4. How it behaves when the list is messy, and where it does not help.
# 5. How many messages real rescuers would need before we could say it works for them.
#
# **The data.** KDD Cup 1998: a real mailing by a US charity in June 1997, with who gave and how much. CC BY 4.0, [doi 10.24432/C5401H](https://doi.org/10.24432/C5401H). The two PetFinder.my starter datasets describe animals, not donors, so they cannot answer this question.
#
# **What it cannot show.** These were letters in the United States in 1997. We found no public data on WhatsApp messages from rescuers, so the size of the effect there is unknown.

# %%
import glob, io, json, os, urllib.request, warnings, zipfile
warnings.filterwarnings('ignore', category=FutureWarning)
import numpy as np, pandas as pd, matplotlib.pyplot as plt
from sklearn.ensemble import HistGradientBoostingClassifier, HistGradientBoostingRegressor
from sklearn.linear_model import LogisticRegression, Ridge
from sklearn.model_selection import StratifiedKFold
from sklearn.preprocessing import StandardScaler
from sklearn.metrics import roc_auc_score
BLUE, CLAY, GREY, INK = '#1c3d8f', '#b0683a', '#8fa39b', '#1d2547'
plt.rcParams.update({'figure.dpi': 110, 'axes.spines.top': False, 'axes.spines.right': False, 'axes.edgecolor': GREY, 'text.color': INK, 'axes.labelcolor': INK, 'xtick.color': INK, 'ytick.color': INK, 'font.size': 10.5, 'axes.titleweight': 'bold', 'axes.titlelocation': 'left'})
rng = np.random.default_rng(0)

# %% [markdown]
# ## 1. Load the data
# If the files are attached to the notebook they are used. Otherwise they are downloaded from the UCI KDD archive.

# %%
BASE = 'https://kdd.ics.uci.edu/databases/kddcup98/epsilon_mirror/'
def fetch(name):
    here = [p for d in ('/kaggle/input', '.') for p in glob.glob(f'{d}/**/*', recursive=True) if os.path.basename(p).lower() == name.lower()]
    if here: return open(here[0], 'rb').read()
    z = {'cup98LRN.txt': 'cup98lrn.zip', 'cup98VAL.txt': 'cup98val.zip'}.get(name, name); raw = fetch(z) if z != name and glob.glob(f'./**/{z}', recursive=True) else urllib.request.urlopen(BASE + z, timeout=300).read()
    if z == name: return raw
    with zipfile.ZipFile(io.BytesIO(raw)) as f: return f.read(f.namelist()[0])
use = ['CONTROLN', 'LASTDATE', 'FISTDATE', 'NEXTDATE', 'NGIFTALL', 'RAMNTALL', 'AVGGIFT', 'LASTGIFT', 'MAXRAMNT', 'MINRAMNT'] + [f'RAMNT_{i}' for i in range(3, 25)]
lrn = pd.read_csv(io.BytesIO(fetch('cup98LRN.txt')), usecols=use + ['TARGET_B', 'TARGET_D'], low_memory=False)
val = pd.read_csv(io.BytesIO(fetch('cup98VAL.txt')), usecols=use, low_memory=False).merge(pd.read_csv(io.BytesIO(fetch('valtargt.txt'))), on='CONTROLN', validate='one_to_one')
assert (len(lrn), len(val)) == (95412, 96367)
net = val.TARGET_D.sum() - .68 * len(val); print(f'learning {len(lrn):,} people, test {len(val):,} people. Mailing everyone nets ${net:,.0f} (published figure: $10,560)')

# %% [markdown]
# ## 2. Twelve facts a rescuer's own list contains
# Only gift dates and amounts. No age, income, address or anything bought from a data company.

# %%
NOW = 97 * 12 + 6; months = lambda s: (pd.to_numeric(s, errors='coerce') // 100) * 12 + pd.to_numeric(s, errors='coerce') % 100
def features(d):
    f = pd.DataFrame(index=d.index); amt = d[[f'RAMNT_{i}' for i in range(3, 25)]].apply(pd.to_numeric, errors='coerce'); last, first, nxt = months(d.LASTDATE), months(d.FISTDATE), months(d.NEXTDATE)
    f['months_since_last'] = NOW - last; f['months_since_first'] = (NOW - first).clip(0); f['gap_first_second'] = (nxt - first).fillna(-1)
    f['gifts'], f['total'], f['average'], f['last_gift'], f['largest'], f['smallest'] = d.NGIFTALL, d.RAMNTALL, d.AVGGIFT, d.LASTGIFT, d.MAXRAMNT, d.MINRAMNT
    f['recent_gifts'] = amt.gt(0).sum(axis=1); f['recent_total'] = amt.sum(axis=1); f['gifts_per_year'] = f.gifts / (f.months_since_first / 12).clip(lower=1); return f.astype(float)
logs = lambda f: np.log1p(f.clip(lower=0)).fillna(0)
Xl, Xv, y, a, money = features(lrn), features(val), lrn.TARGET_B.values, lrn.TARGET_D.values, val.TARGET_D.values
print(f'{y.mean():.1%} of people asked gave. Middle last gift ${Xl.last_gift.median():.0f}.'); Xl.describe().T[['min', '50%', 'max']].round(1)

# %% [markdown]
# ## 3. Choose the method, using the learning data only
# Two parts: the *chance of giving* and the *likely amount*. To compare methods we first multiply them, which is the usual way to find the most money. We compare a readable model, a more complex one (boosted trees) and seven rules anyone could follow by hand.

# %%
def readable(X, y, a):
    L = logs(X); sc = StandardScaler().fit(L); Z = sc.transform(L); g = y == 1
    p = LogisticRegression(C=.1, max_iter=2000).fit(Z, y); m = Ridge(10).fit(Z[g], np.log(a[g])); s = np.var(np.log(a[g]) - m.predict(Z[g])) / 2
    give = np.r_[p.intercept_[0] - (p.coef_[0] * sc.mean_ / sc.scale_).sum(), p.coef_[0] / sc.scale_]; amount = np.r_[m.intercept_ - (m.coef_ * sc.mean_ / sc.scale_).sum() + s, m.coef_ / sc.scale_]; return give, amount
def apply(w, X): V = np.column_stack([np.ones(len(X)), logs(X)]); return 1 / (1 + np.exp(-V @ w[0])), np.exp(V @ w[1])
def trees(X, y, a, Z):
    g = y == 1; p = HistGradientBoostingClassifier(max_iter=120, learning_rate=.04, max_leaf_nodes=12, min_samples_leaf=300, l2_regularization=20, random_state=0).fit(X, y); m = HistGradientBoostingRegressor(max_iter=100, learning_rate=.05, max_leaf_nodes=8, min_samples_leaf=60, random_state=0).fit(X[g], a[g]); return p.predict_proba(Z)[:, 1] * m.predict(Z).clip(.5)
rules = {'Most recent gift': lambda f: -f.months_since_last, 'Largest last gift': lambda f: f.last_gift, 'Gave most often': lambda f: f.gifts, 'Gave most in total': lambda f: f.total, 'Recency + frequency + money': lambda f: (-f.months_since_last).rank(pct=True) + f.gifts.rank(pct=True) + f.average.rank(pct=True), 'Recent gifts x average': lambda f: f.recent_gifts * f.average, 'Last gift x gifts a year': lambda f: f.last_gift * f.gifts_per_year}
def top(score, cash, share): s = np.asarray(score, float) + rng.random(len(score)) * 1e-9; return cash[np.argsort(-s)[:int(len(s) * share)]].sum() / cash.sum()
oof = {'Readable model': np.zeros(len(y)), 'Boosted trees': np.zeros(len(y))}
P, A = np.zeros(len(y)), np.zeros(len(y))
for tr, te in StratifiedKFold(5, shuffle=True, random_state=0).split(Xl, y):
    p, m = apply(readable(Xl.iloc[tr], y[tr], a[tr]), Xl.iloc[te]); P[te], A[te] = p, m; oof['Readable model'][te] = p * m; oof['Boosted trees'][te] = trees(Xl.iloc[tr], y[tr], a[tr], Xl.iloc[te])
cv = pd.Series({k: top(s, a, .1) for k, s in [*oof.items(), *((n, r(Xl)) for n, r in rules.items())]}).sort_values(ascending=False); print('Share of all money held by the top 10%, five-fold, learning data'); cv.map('{:.1%}'.format).to_frame('money found')

# %% [markdown]
# The readable model does at least as well as the trees, so it is the one we use. It is a few numbers, so it runs inside the web page with no server.
#
# ## 4. Most money, or most replies?
# A rescuer who writes three messages and hears nothing stops writing. So we look at both: how many people give, and how much money comes per message. The score is *chance* × *amount^k*. With k = 1 only money counts, with k = 0 only replies count. Still the learning data only.

# %%
def draw(orders, gave, cash, n=50, take=3, times=10000, seed=11):
    r = np.random.default_rng(seed); out = np.zeros((len(orders), 2))
    for _ in range(times):
        i = r.integers(0, len(gave), n)
        for k, s in enumerate(orders): j = i[np.argsort(-s[i], kind='stable')[:take]]; out[k] += gave[j].mean(), cash[j].mean()
    return out / times
KS = (0, .25, .5, .75, 1); o = draw([P * A ** k for k in KS] + [Xl.last_gift.values, -Xl.months_since_last.values, Xl.gifts.values], y, a)
fig, ax = plt.subplots(figsize=(6.6, 4.3)); ax.plot(o[:5, 0], o[:5, 1], '-o', color=BLUE, lw=2, ms=6); ax.scatter(o[5:, 0], o[5:, 1], color=CLAY, s=42, zorder=3); ax.scatter([y.mean()], [a.mean()], color=GREY, s=42)
for (g, m), n in zip(o, ['only replies', '', 'equal weight: the one we use', '', 'only money']): ax.annotate(n, (g, m), xytext=(9, 7), textcoords='offset points', color=BLUE, ha='left')
for (g, m), n in zip(o[5:], ['largest last gift', 'most recent gift', 'gave most often']): ax.annotate(n, (g, m), xytext=(0, -15), textcoords='offset points', color=CLAY, ha='center')
ax.annotate('chance', (y.mean(), a.mean()), xytext=(0, -15), textcoords='offset points', color='#5d7068', ha='center'); ax.set(xlabel='People who gave, of three written to', ylabel='Money per message', title='No simple rule matches it on both', xlim=(.03, .118), ylim=(.6, 2)); ax.xaxis.set_major_formatter(plt.matplotlib.ticker.PercentFormatter(1, decimals=0)); ax.yaxis.set_major_formatter('${x:.2f}'); plt.tight_layout(); plt.show()
pd.DataFrame(o, index=[f'k = {k}' for k in KS] + ['Largest last gift', 'Most recent gift', 'Gave most often'], columns=['gave', 'money per message']).assign(gave=lambda d: d.gave.map('{:.1%}'.format)).round(2)

# %% [markdown]
# Equal weight (k = 0.5) keeps most of the replies and still brings clearly more money than chance. **We fixed k = 0.5 here, before scoring the test records with it.**
#
# An earlier version of the app used k = 1. We changed it after section 10 showed that its picks replied hardly more often than chance.
#
# ### When only a few gifts are written down
# Many rescuers will only remember the last gift. Then ten of the twelve facts are missing or false. So we try a second formula that uses just two facts: how long ago, and how much. Learning data again.
#
# Who should get it? Using it only for people with one gift has a flaw we found while filming the app: writing down a second, older gift could *lower* a person's place. So we also try it for everyone with up to three gifts.

# %%
TWO = ['months_since_last', 'last_gift']
def only_last(X):
    X = X.copy(); X['gifts'] = 1.; X['gap_first_second'] = -1.; X['months_since_first'] = X.months_since_last; X['recent_gifts'] = 1.; X['gifts_per_year'] = 1 / (X.months_since_last / 12).clip(lower=1)
    for c in ('total', 'average', 'largest', 'smallest', 'recent_total'): X[c] = X.last_gift
    return X
def value(w, X): p, m = apply(w, X); return p * m ** .5
Xt, one, few = only_last(Xl), (Xl.gifts == 1).values, (Xl.gifts <= 3).values; whole, wrong, two = np.zeros(len(y)), np.zeros(len(y)), np.zeros(len(y))
for tr, te in StratifiedKFold(5, shuffle=True, random_state=0).split(Xl, y):
    w1, w2 = readable(Xl.iloc[tr], y[tr], a[tr]), readable(Xl.iloc[tr][TWO], y[tr], a[tr]); whole[te], wrong[te], two[te] = value(w1, Xl.iloc[te]), value(w1, Xt.iloc[te]), value(w2, Xl.iloc[te][TWO])
half = np.random.default_rng(4).random(len(y)) < .5; since = -Xl.months_since_last.values; res = {}
for name, thin in (('complete list', one & False), ('half have one gift written down', half), ('all have one gift written down', half | True), ('only people who gave 1 to 3 times', few)):
    s_ = [np.where(thin, wrong, whole), np.where(thin | one, two, whole), np.where(thin | few, two, whole), since]
    if thin is few: s_ = [whole, np.where(one, two, whole), two, since]; o = draw([v[few] for v in s_], y[few], a[few])
    else: o = draw(s_, y, a)
    for k, m_ in enumerate(('twelve facts for everyone', 'two facts for one gift', 'two facts for up to three', 'most recent gift')): res[name, m_] = f'{o[k, 0]:.1%}', round(o[k, 1], 2)
pd.DataFrame(res, index=['gave', 'money per message']).T

# %% [markdown]
# On mixed lists the two-fact formula is better on both replies and money, and on complete lists nothing is lost. **So people with up to three gifts on the list get the two-fact formula.** That also removes the flaw. When a list holds only people with few gifts, "most recent first" gets more replies, and ours gets about the same money or slightly more. If such a list were complete, twelve facts would do a little better (last block of the table). We accept that, because a rescuer's notes are rarely complete, and nobody should move down because of an extra gift.
#
# ## 5. Test it on 96,367 people it has never seen

# %%
K = .5; W, W2 = readable(Xl, y, a), readable(Xl[TWO], y, a); p, m = apply(W, Xv); most = p * m; p2, m2 = apply(W2, Xv[TWO]); solo = (Xv.gifts <= 3).values; p, m = np.where(solo, p2, p), np.where(solo, m2, m); score = p * m ** K; best = cv.drop(['Readable model', 'Boosted trees']).index[0]; gave = val.TARGET_B.values.astype(float)
def look(s, share=.1): j = np.argsort(-(np.asarray(s, float) + rng.random(len(s)) * 1e-9))[:int(len(s) * share)]; return gave[j].mean(), money[j].mean(), money[j].sum() / money.sum()
table = pd.DataFrame({n: look(s) for n, s in [('Ask Kindly (equal weight)', score), ('Same model, only money', most), *((k, r(Xv)) for k, r in rules.items()), ('Chance', rng.random(len(val)))]}, index=['gave', 'money per message', 'share of all money']).T
d = []
for _ in range(1000): i = rng.integers(0, len(val), len(val)); q, z = score[i], Xv.months_since_last.values[i]; c = int(len(i) * .1); u, v = np.argsort(-q)[:c], np.argsort(z + rng.random(len(z)) * 1e-6)[:c]; b = money[i]; g_ = gave[i]; d.append((g_[u].mean() / gave.mean(), b[u].mean() / money.mean(), g_[u].mean() - g_[v].mean(), b[u].mean() - b[v].mean()))
lo, hi = np.percentile(d, [2.5, 97.5], axis=0); sel = most > .68
print(f'Top 10%, 95% ranges: {lo[0]:.2f} to {hi[0]:.2f} times as many people give as by chance, and {lo[1]:.2f} to {hi[1]:.2f} times the money.\nAgainst writing to the most recent givers: {lo[2]*100:+.1f} to {hi[2]*100:+.1f} points more people give, and ${lo[3]:+.2f} to ${hi[3]:+.2f} a message.\nAUC for giving at all: {roc_auc_score(gave, p):.3f}\nCheck on the model itself, using the 1998 contest score: ${money[sel].sum() - .68 * sel.sum():,.0f}. The 1998 winner had $14,712.')
table.assign(**{'gave': table['gave'].map('{:.1%}'.format), 'money per message': table['money per message'].round(2), 'share of all money': table['share of all money'].map('{:.1%}'.format)})

# %%
fig, ax = plt.subplots(figsize=(7, 4.2)); x = np.linspace(0, 1, 201)
for cum, n, c, xy in ((gave, 'People who give', BLUE, (.23, .44)), (money, 'Money', CLAY, (.36, .42))): v = np.r_[0, np.cumsum(cum[np.argsort(-score, kind='stable')])] / cum.sum(); ax.plot(x, v[(x * len(score)).astype(int)], color=c, lw=2.2, label=n)
ax.plot([0, 1], [0, 1], color=GREY, lw=1.2, ls=(0, (4, 3)), label='Chance'); ax.legend(frameon=False, loc='lower right'); ax.set(xlabel='Share of people written to, in our order', ylabel='Share found', title='Writing in our order finds givers sooner', xlim=(0, 1), ylim=(0, 1)); [f.set_major_formatter(plt.matplotlib.ticker.PercentFormatter(1)) for f in (ax.xaxis, ax.yaxis)]; plt.tight_layout(); plt.show()

# %% [markdown]
# ## 6. When it says 1 in 11, is it 1 in 11?
# The app tells the rescuer the chance in plain words, so it has to be honest.

# %%
b = pd.DataFrame({'said': p, 'gave': val.TARGET_B, 'g': pd.qcut(p, 10, labels=False)}).groupby('g').agg(said=('said', 'mean'), gave=('gave', 'mean'), n=('gave', 'size')); e = 1.96 * np.sqrt(b.gave * (1 - b.gave) / b.n)
fig, ax = plt.subplots(figsize=(5, 4.6)); ax.plot([0, .11], [0, .11], color=GREY, ls=(0, (4, 3)), lw=1.2); ax.errorbar(b.said, b.gave, yerr=e, fmt='o', color=BLUE, ms=6, capsize=0); ax.set(xlabel='Chance the model gave', ylabel='How many really gave', title='The chances it states are close to true', xlim=(0, .11), ylim=(0, .11)); [f.set_major_formatter(plt.matplotlib.ticker.PercentFormatter(1, decimals=0)) for f in (ax.xaxis, ax.yaxis)]; plt.tight_layout(); plt.show()
print('largest gap between stated and real chance, in ten groups:', f'{(b.said - b.gave).abs().max():.1%}')

# %% [markdown]
# ## 7. Lists the size of a rescuer's
# A result on 96,367 people says little about a list of 50. So we draw 20,000 lists of each size from the unseen people, write to the best three, and count replies and money. Amounts are scaled by each list's own middle gift, as the app does, so the currency does not matter.

# %%
C = list(Xv); cash = [C.index(c) for c in ('total', 'average', 'last_gift', 'largest', 'smallest', 'recent_total')]; V = Xv.values
def page_score(rows, X=V):
    x = X[rows].copy(); x[:, cash] *= 15 / max(np.median(x[:, C.index('last_gift')]), 1e-9); L = np.column_stack([np.ones(len(x)), np.nan_to_num(np.log1p(np.clip(x, 0, None)))]); f = lambda M, w: 1 / (1 + np.exp(-M @ w[0])) * np.exp(M @ w[1]) ** K
    return np.where(x[:, C.index('gifts')] <= 3, f(L[:, [0] + [C.index(c) + 1 for c in TWO]], W2), f(L, W))
def small(n, times=20000, X=V, seed=1):
    r = np.random.default_rng(seed); out = np.zeros((4, 2)); L, R = C.index('last_gift'), C.index('months_since_last')
    for t in range(times):
        i = r.integers(0, len(V), n); j = r.random(n) * 1e-6
        for k, o in enumerate((j, X[i, R] + j, -X[i, L] + j, -page_score(i, X))): q = i[np.argsort(o)[:3]]; out[k] += gave[q].mean(), money[q].mean()
    return out / times
names = ['Chance', 'Most recent gift', 'Largest last gift', 'Ask Kindly']; runs = {n: small(n) for n in (20, 50, 100, 200)}; S = {what: pd.DataFrame({n: r[:, k] for n, r in runs.items()}, index=names).T.rename_axis('people on the list') for k, what in enumerate(('gave', 'money'))}
fig, axes = plt.subplots(1, 2, figsize=(10.4, 4)); xs = np.arange(4)
for ax, what, title, f in zip(axes, ('gave', 'money'), ('How many of the three give', 'Money per message'), ('{:.0%}', '${:.2f}')):
    for k, (n, c) in enumerate(zip(names, ('#b9c8c1', GREY, CLAY, BLUE))):
        bars = ax.bar(xs + (k - 1.5) * .21, S[what][n], .19, color=c, label=n)
        if what == 'gave' and n in ('Chance', 'Ask Kindly'): ax.bar_label(bars, labels=[f.format(v) for v in S[what][n]], fontsize=8, padding=2)
    ax.set_xticks(xs, [f'{n} people' for n in S[what].index]); ax.set_title(title); ax.yaxis.set_major_formatter(plt.matplotlib.ticker.PercentFormatter(1, decimals=0) if what == 'gave' else '${x:.2f}'); ax.margins(y=.12)
axes[1].legend(frameon=False, loc='upper left'); plt.tight_layout(); plt.show(); print((S['gave'] * 100).round(1), 'percent gave\n'); S['money'].round(2)

# %% [markdown]
# These are the best three people on the list. The next three bring less, so the first day's figure must not be multiplied by thirty. This table is the honest one for planning.

# %%
def days(n=60, rounds=10, times=8000):
    r = np.random.default_rng(3); out = np.zeros((rounds, 2))
    for _ in range(times): i = r.integers(0, len(V), n); o = i[np.argsort(-page_score(i))]; out += [(gave[o[k * 3:k * 3 + 3]].mean(), money[o[k * 3:k * 3 + 3]].mean()) for k in range(rounds)]
    return out / times
D = days(); ten = D.sum(axis=0) * 3; print(f'One rescuer, a list of 60 people, ten days, 30 messages: {ten[0]:.1f} gifts and ${ten[1]:.2f}. By chance: {gave.mean() * 30:.1f} gifts and ${money.mean() * 30:.2f}.\nWriting to all 60 once: {gave.mean() * 60:.1f} gifts and ${money.mean() * 60:.2f}, whatever the order.\nA thousand rescuers sending those 30 messages: ${ten[1] * 1000:,.0f}.')
pd.DataFrame(D, index=[f'day {k + 1}' for k in range(10)], columns=['gave', 'money per message']).assign(gave=lambda d: d.gave.map('{:.1%}'.format)).round(2).T

# %% [markdown]
# ## 8. What if the list is messy or short?
# Real notes have wrong dates, forgotten gifts and rounded amounts. We damage the test records and score again, without retraining.

# %%
def damage(kind, r=np.random.default_rng(5)):
    X = V.copy(); n = len(X); g = lambda c: C.index(c)
    if kind == 'One date in five off by up to 6 months': k = r.random(n) < .2; X[k, g('months_since_last')] = np.clip(X[k, g('months_since_last')] + r.integers(-6, 7, k.sum()), 0, None)
    if kind == 'Every amount off by up to 25%': X[:, cash] *= r.uniform(.75, 1.25, (n, len(cash)))
    if kind == 'Only the last gift was written down': X[:, g('gifts')] = 1; X[:, g('gap_first_second')] = -1; X[:, g('months_since_first')] = X[:, g('months_since_last')]; X[:, g('recent_gifts')] = 1; X[:, g('gifts_per_year')] = 1 / np.clip(X[:, g('months_since_last')] / 12, 1, None); X[:, [g(c) for c in ('total', 'average', 'largest', 'smallest', 'recent_total')]] = X[:, [g('last_gift')]]
    return X
kinds = ['Clean list', 'One date in five off by up to 6 months', 'Every amount off by up to 25%', 'Only the last gift was written down']; rows = {}
for k in kinds: o = small(50, 8000, damage(k)); rows[k] = {'gave, Ask Kindly': f'{o[3, 0]:.1%}', 'gave, most recent': f'{o[1, 0]:.1%}', 'gave, chance': f'{o[0, 0]:.1%}', 'money, Ask Kindly': round(o[3, 1], 2), 'money, most recent': round(o[1, 1], 2), 'money, chance': round(o[0, 1], 2)}
pd.DataFrame(rows).T

# %% [markdown]
# ## 9. Where it helps less
# How many give in the top tenth of each group, compared with that group's average.

# %%
groups = {'Gave once before': Xv.gifts == 1, 'Gave 2 or 3 times': Xv.gifts.between(2, 3), 'Gave 4 to 15 times': Xv.gifts.between(4, 15), 'Gave more than 15 times': Xv.gifts > 15, 'Last gift 18 months ago or less': Xv.months_since_last <= 18, 'Last gift longer ago': Xv.months_since_last > 18}; G = []
for n, k in groups.items():
    k = k.values
    if k.sum() < 1000: print('too few to judge:', n, int(k.sum())); continue
    o = np.argsort(-score[k])[:int(k.sum() * .1)]; G.append((n, int(k.sum()), f'{gave[k].mean():.1%}', f'{gave[k][o].mean():.1%}', money[k].mean(), money[k][o].mean()))
pd.DataFrame(G, columns=['group', 'people', 'gave, average', 'gave, our top tenth', 'money, average', 'money, our top tenth']).round(2)

# %% [markdown]
# ## 10. How the app checks itself
# On about half the days, one of the three people is drawn at random. After 30 days the app compares its picks with the random draws. A rescuer can copy the totals, without names, so that many rescuers can be added together. No single rescuer will ever have enough messages to tell, and the app says so.
#
# How many random messages would that need? We assume the test data's giving rates.

# %%
P1, P0 = D[:, 0].mean(), gave.mean() # our picks over ten days on a list of 60, against chance
def needed(p1, p0, ratio=5, z=1.96 + .8416): return int(np.ceil(z ** 2 * (p1 * (1 - p1) / ratio + p0 * (1 - p0)) / (p1 - p0) ** 2))
n0 = needed(P1, P0); print(f'picks give {P1:.1%}, chance gives {P0:.1%}. For an 80% chance of seeing the difference: {n0:,} random messages and {n0 * 5:,} picks.\nAt 30 messages a month each, that is about {int(np.ceil(n0 * 6 / 30)):,} rescuers for one month, then 30 days of waiting.')
P1 = D[0, 0]; n1 = needed(P1, P0); print(f'If only the first day counted ({P1:.1%}): {n1:,} random messages.')

# %% [markdown]
# ## 11. The numbers that go into the app

# %%
print(json.dumps({'features': C, 'give': W[0].round(5).tolist(), 'amount': W[1].round(5).tolist(), 'give2': W2[0].round(5).tolist(), 'amount2': W2[1].round(5).tolist()}))
SHIPPED = {'give': [-1.53382, -0.56635, 0.15113, -0.03922, 0.01542, 0.07693, 0.04365, -0.09404, -0.26859, 0.08336, 0.6618, -0.1491, -0.27195], 'amount': [0.49393, 0.01887, 0.01261, 0.01518, -0.2276, 0.1423, 0.22609, 0.32645, 0.05782, -0.06831, -0.45352, 0.27553, 0.08086], 'give2': [-0.3779, -0.50341, -0.40168], 'amount2': [0.46716, -0.02339, 0.85268]}
get = lambda a, b: (np.array(SHIPPED[a]), np.array(SHIPPED[b])); q1, q2 = apply(get('give', 'amount'), Xv); r1, r2 = apply(get('give2', 'amount2'), Xv[TWO]); app = np.where(solo, r1 * r2 ** K, q1 * q2 ** K)
same = pd.Series(app).corr(pd.Series(score), method='spearman'); print('order matches the numbers in the app:', f'{same:.4f}'); assert same > .999

# %% [markdown]
# ## Limits
# - Letters in the United States in 1997, not WhatsApp in Malaysia in 2027.
# - Almost everyone in the data last gave 13 to 24 months before. More recent donors are a guess, so the app leaves anyone alone for 60 days after a gift or a message.
# - The test records were first scored with an earlier goal (k = 1). Seeing few extra replies there made us ask the question in section 4, but the answer, k = 0.5, was chosen on the learning data. So was the two-fact formula for people with up to three gifts. Later sections reuse the test records to describe the finished method.
# - The model knows who gave before. It does not know whether a message about an adopted animal works better than another message. We found no fair test of that for WhatsApp.
