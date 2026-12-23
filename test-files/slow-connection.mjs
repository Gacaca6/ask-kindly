// A slow connection: after the first visit every file takes 6 seconds. How long until the saved copy is on screen? Needs Chrome (path in cdp.mjs): node test-files/slow-connection.mjs app
import http from 'node:http'; import { readFileSync } from 'node:fs'; import { open } from './cdp.mjs'
const app = process.argv[2] || 'app', T = { js: 'text/javascript', css: 'text/css', html: 'text/html', webmanifest: 'application/json', jpg: 'image/jpeg', png: 'image/png', woff2: 'font/woff2' }, sleep = ms => new Promise(r => setTimeout(r, ms)); let delay = 0
http.createServer(async (q, r) => { const f = new URL(q.url, 'http://x').pathname.slice(1) || 'index.html'; await sleep(delay)
  try { const b = readFileSync(app + '/' + f); r.writeHead(200, { 'content-type': T[f.split('.').pop()], 'cache-control': 'no-store' }); r.end(b) } catch { r.writeHead(404); r.end() } }).listen(8098)
const p = await open('http://localhost:8098/', { width: 390, height: 844, port: 9343 }); await p.until('navigator.serviceWorker.controller', 25000); await sleep(1500); delay = 6000
const took = {}; for (const [name, url, there] of [['app', '/?again#today', "location.search==='?again'&&document.querySelector('h1')"], ['practice page', '/practice.html?who=aisha', `document.querySelector('[data-n="50"]')`]]) {
  const t = Date.now(); await p.send('Page.navigate', { url: 'http://localhost:8098' + url }); await p.until(there, 25000); took[name] = (Date.now() - t) / 1000 }
console.log(JSON.stringify(took)); await p.close(); process.exit(Object.values(took).every(s => s < 4) ? 0 : 1)
