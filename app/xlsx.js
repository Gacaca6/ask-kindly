// Reads the first filled sheet of an .xlsx file with what the browser already has. No library, nothing uploaded.
const text = new TextDecoder();
async function unzip(buf) {
  const v = new DataView(buf), u = new Uint8Array(buf); let e = buf.byteLength - 22;
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('not a zip');
  const files = {}; let at = v.getUint32(e + 16, true);
  for (let n = v.getUint16(e + 10, true); n--;) {
    const how = v.getUint16(at + 10, true), size = v.getUint32(at + 20, true), len = v.getUint16(at + 28, true), start = v.getUint32(at + 42, true), name = text.decode(u.subarray(at + 46, at + 46 + len));
    files[name] = async () => { const from = start + 30 + v.getUint16(start + 26, true) + v.getUint16(start + 28, true), raw = u.subarray(from, from + size); return text.decode(how === 0 ? raw : new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer())); };
    at += 46 + len + v.getUint16(at + 30, true) + v.getUint16(at + 32, true);
  }
  return files;
}
const xml = s => new DOMParser().parseFromString(s, 'application/xml'), all = (n, t) => [...n.getElementsByTagNameNS('*', t)];
const column = ref => [...ref.replace(/\d/g, '')].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
export async function readXlsx(buf) {
  const f = await unzip(buf), shared = f['xl/sharedStrings.xml'] ? all(xml(await f['xl/sharedStrings.xml']()), 'si').map(s => all(s, 't').map(t => t.textContent).join('')) : [];
  const style = f['xl/styles.xml'] && xml(await f['xl/styles.xml']()), custom = {}; if (style) all(style, 'numFmt').forEach(n => { custom[n.getAttribute('numFmtId')] = /[yd]/i.test(n.getAttribute('formatCode').replace(/\[[^\]]*\]|"[^"]*"/g, '')); });
  const dated = style ? all(all(style, 'cellXfs')[0] || style, 'xf').map(x => { const id = +x.getAttribute('numFmtId'); return (id >= 14 && id <= 22) || Boolean(custom[id]); }) : [];
  for (const name of Object.keys(f).filter(n => /^xl\/worksheets\/[^/]+\.xml$/.test(n)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))) {
    const rows = all(xml(await f[name]()), 'row').map(r => {
      const out = []; all(r, 'c').forEach((c, i) => {
        const type = c.getAttribute('t'), raw = all(c, 'v')[0]?.textContent ?? ''; let val = type === 's' ? shared[+raw] ?? '' : type === 'inlineStr' ? all(c, 't').map(t => t.textContent).join('') : raw;
        if ((!type || type === 'n') && raw && dated[+c.getAttribute('s')]) val = new Date(Date.UTC(1899, 11, 30) + Math.floor(raw) * 864e5).toISOString().slice(0, 10);
        if (type === 'd') val = raw.slice(0, 10);
        out[c.getAttribute('r') ? column(c.getAttribute('r')) : i] = val;
      }); return Array.from(out, x => x ?? '');
    }).filter(r => r.some(Boolean));
    if (rows.length > 1) return rows;
  }
  return [];
}
