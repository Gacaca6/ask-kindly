// A bad connection: every file fails on its first try and one photo never arrives. Then the server is switched off. Needs Chrome (path in cdp.mjs): node test-files/bad-connection.mjs app
import http from 'node:http'; import { readFileSync } from 'node:fs'; import { open } from './cdp.mjs'
const app = process.argv[2], T = { js: 'text/javascript', css: 'text/css', html: 'text/html', webmanifest: 'application/json', jpg: 'image/jpeg', png: 'image/png', woff2: 'font/woff2' }, seen = {}; let bad = 0
const s = http.createServer((q, r) => { const f = new URL(q.url, 'http://x').pathname.slice(1) || 'index.html', sw = q.headers.referer?.endsWith('sw.js'); if (sw && ((seen[f] = (seen[f] || 0) + 1) === 1 || f === 'pets/kopi.jpg')) { bad++; r.writeHead(503); return r.end() }
  try { const b = readFileSync(app + '/' + f); r.writeHead(200, { 'content-type': T[f.split('.').pop()], 'cache-control': 'no-store' }); r.end(b) } catch { r.writeHead(404); r.end() } }).listen(8099)
const p = await open('http://localhost:8099/', { width: 390, height: 844, port: 9342 }), sleep = ms => new Promise(r => setTimeout(r, ms))
let ok = true; try { await p.until("navigator.serviceWorker.controller", 25000) } catch { ok = false }
console.log(app.includes('old') ? 'OLD' : 'NEW', '| files failed:', bad, '| offline copy saved:', ok); s.closeAllConnections(); s.close(); await sleep(500)
await p.send('Page.navigate', { url: 'http://localhost:8099/#today' }); await p.send('Page.reload'); await sleep(4500); console.log('server off:', await p.run("document.querySelector('h1')?.textContent || document.title"))
await p.close(); process.exit(0)
