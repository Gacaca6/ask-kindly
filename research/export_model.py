"""Fits the readable version of the model on all learning records and saves it as a small JSON file for the browser. Reports how it does on the unseen records."""
import json, runpy, numpy as np
g = runpy.run_path('research/donor_gate.py'); Xl, Xv, y, a, logs, top, money = (g[k] for k in ('Xl', 'Xv', 'y', 'a', 'logs', 'top', 'money'))
from sklearn.linear_model import LogisticRegression, Ridge
from sklearn.preprocessing import StandardScaler
L = logs(Xl); sc = StandardScaler().fit(L); Z = sc.transform(L); k = y == 1
p = LogisticRegression(C=.1, max_iter=2000).fit(Z, y); m = Ridge(10).fit(Z[k], np.log(a[k])); s = float(np.var(np.log(a[k]) - m.predict(Z[k])) / 2)
out = dict(features=list(Xl), give=[float(p.intercept_[0] - (p.coef_[0] * sc.mean_ / sc.scale_).sum()), *(p.coef_[0] / sc.scale_).tolist()], amount=[float(m.intercept_ - (m.coef_ * sc.mean_ / sc.scale_).sum() + s), *(m.coef_ / sc.scale_).tolist()])
V = np.column_stack([np.ones(len(Xv)), logs(Xv)]); q = 1 / (1 + np.exp(-V @ out['give'])); e = np.exp(V @ out['amount'])
print('READABLE MODEL on unseen people, share of money in the top 5/10/20%:', [f'{top(q * e, money, t):.1%}' for t in (.05, .1, .2)])
print('MODEL_JSON ' + json.dumps({k: [round(x, 5) for x in v] if k != 'features' else v for k, v in out.items()}))
i = [0, 1, 2]; print('CHECK_JSON ' + json.dumps(dict(rows=Xv.iloc[i].values.tolist(), give=q[i].round(6).tolist(), amount=e[i].round(4).tolist())))
