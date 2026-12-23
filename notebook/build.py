"""Turns ask_kindly.py into a Jupyter notebook."""
import json, pathlib, re
here = pathlib.Path(__file__).parent; cells = []
for part in re.split(r'^# %%', (here / 'ask_kindly.py').read_text(encoding='utf8'), flags=re.M)[1:]:
    head, _, body = part.partition('\n'); md = '[markdown]' in head; body = body.strip('\n')
    if md: body = '\n'.join(re.sub(r'^# ?', '', l) for l in body.split('\n'))
    c = {'cell_type': 'markdown' if md else 'code', 'id': f'c{len(cells)}', 'metadata': {}, 'source': body.splitlines(True)}
    if not md: c |= {'execution_count': None, 'outputs': []}
    cells.append(c)
nb = {'cells': cells, 'metadata': {'kernelspec': {'display_name': 'Python 3', 'language': 'python', 'name': 'python3'}, 'language_info': {'name': 'python'}}, 'nbformat': 4, 'nbformat_minor': 5}
(here / 'ask-kindly.ipynb').write_text(json.dumps(nb, indent=1, ensure_ascii=False), encoding='utf8'); print(len(cells), 'cells')
