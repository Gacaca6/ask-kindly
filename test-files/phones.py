"""Serves a test copy of the app that walks through itself and reports back. Works for any phone, real or virtual, that can open http://localhost:8095.
Usage: python test-files/phones.py <result file> [slowness]"""
import http.server, os, pathlib, shutil, sys, tempfile
out, slow = pathlib.Path(sys.argv[1]).resolve(), sys.argv[2] if len(sys.argv) > 2 else '1'
root = pathlib.Path(__file__).resolve().parent.parent; copy = pathlib.Path(tempfile.mkdtemp()) / 'app'; shutil.copytree(root / 'app', copy)
shutil.copy(root / 'test-files/walkthrough.js', copy); shutil.copy(root / 'test-files/donors.xlsx', copy / 'test-donors.xlsx')
(copy / 'autorun.js').write_text('''const send = t => fetch('/result', { method: 'POST', body: t });
addEventListener('error', e => send('PAGE ERROR ' + e.message)); addEventListener('unhandledrejection', e => send('PAGE ERROR ' + e.reason));
const wipe = async () => { localStorage.clear(); await new Promise(r => { const d = indexedDB.deleteDatabase('ask-kindly'); d.onsuccess = d.onblocked = d.onerror = r; }); };
// Phones sometimes start a page twice. Only one copy may run, and it always starts clean.
if (location.search.includes('run')) navigator.locks.request('walk', { ifAvailable: true }, async only => {
  addEventListener('visibilitychange', () => send('PAGE IS NOW ' + document.visibilityState).catch(() => {}));
  if (!only) return send('second copy, left alone');
  if (!sessionStorage.clean) { sessionStorage.clean = 1; await wipe(); return location.reload(); }
  await send('started on ' + navigator.userAgent + ' ' + innerWidth + 'x' + innerHeight);
  for (let i = 0; i < 100 && !document.querySelector('h1'); i++) await new Promise(r => setTimeout(r, 200));
  const text = await (await import('./walkthrough.js')).default(SLOW, n => send(`STEP ${new Date().toISOString().slice(11, 19)} ${document.visibilityState} ${n}`).catch(() => {})); sessionStorage.clear(); await wipe(); await send('RESULT ' + text);
}).catch(e => send('RESULT FAILED ' + e.stack));
else if (location.search) (async () => { // says when the page is showing; without a connection it keeps trying, and says how long the page had been up by then
  while (!document.querySelector('h1')) await new Promise(r => setTimeout(r, 200)); const shown = Date.now();
  for (;;) try { await send(`SHOWN ${location.search} "${document.querySelector('h1').textContent}" on screen for ${Math.round((Date.now() - shown) / 1000)}s, ${navigator.serviceWorker?.controller ? "from the offline copy" : "no offline copy"}`); break; } catch { await new Promise(r => setTimeout(r, 1000)); }
})();'''.replace('SLOW', slow), encoding='utf8')
page = copy / 'index.html'; h = page.read_text(encoding='utf8'); page.write_text(h.replace('</body>', '<script type="module" src="autorun.js"></script></body>') if '</body>' in h else h + '<script type="module" src="autorun.js"></script>', encoding='utf8')
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(s, *a): super().__init__(*a, directory=str(copy))
    def do_POST(s):
        t = s.rfile.read(int(s.headers['content-length'])).decode('utf8', 'replace'); open(out, 'a', encoding='utf8').write(t + '\n'); s.send_response(204); s.end_headers()
    def log_message(s, *a): pass
http.server.ThreadingHTTPServer(('127.0.0.1', 8095), H).serve_forever()
