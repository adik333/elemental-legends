// The game on a site of its own: serves the files and passes messages between friends. Start: npm start  (PORT=8000)
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { createHash } from 'node:crypto'; import { promisify } from 'node:util'; import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';

const ROOT = path.dirname(fileURLToPath(import.meta.url)), PORT = process.env.PORT || 8000, gzip = promisify(zlib.gzip);
const TYPE = { '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.html': 'text/html; charset=utf-8', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.txt': 'text/plain; charset=utf-8' };

// ---- files: only what the game itself needs is ever served --------------------
const files = new Map();
const add = f => { const type = TYPE[path.extname(f)]; if (type) files.set('/' + f.split(path.sep).join('/'), { file: path.join(ROOT, f), type, tag: null, zip: null }); };
const walk = d => { for (const e of fs.readdirSync(path.join(ROOT, d), { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else if (e.isFile()) add(f); } };
add('index.html'); ['src', 'assets', 'vendor'].forEach(walk);
// the phone games «Миг», «Плюх» and «Ха!» live next door, at /mig/, /pluh/ and /ha/
Object.assign(TYPE, { '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' }); for (const g of ['mig', 'pluh', 'ha']) { ['index.html', 'sw.js', 'manifest.webmanifest'].forEach(f => add(`${g}/${f}`)); ['css', 'js', 'font', 'icon'].forEach(d => walk(`${g}/${d}`)); }

const server = http.createServer(async (q, r) => {
  try {
    r.setHeader('X-Content-Type-Options', 'nosniff'); let p; try { p = decodeURIComponent(q.url.split('?')[0]); } catch { r.writeHead(400).end(); return; }
    if (p === '/health') { r.writeHead(200, { 'Content-Type': 'text/plain' }).end('ok'); return; }
    if (q.method !== 'GET' && q.method !== 'HEAD') { r.writeHead(405).end(); return; }
    if (p === '/mig' || p === '/pluh' || p === '/ha') { r.writeHead(302, { Location: p + '/' }).end(); return; }
    const f = files.get(p === '/' || p === '/mig/' || p === '/pluh/' || p === '/ha/' ? p + 'index.html' : p); if (!f) { r.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found'); return; }
    const text = /^text/.test(f.type); let body = null;
    if (!f.tag) { body = await fs.promises.readFile(f.file); if (text) f.zip = await gzip(body); f.tag = '"' + createHash('sha256').update(body).digest('hex').slice(0, 20) + '"'; }
    const h = { 'Content-Type': f.type, ETag: f.tag, 'Cache-Control': text ? 'no-cache' : 'public, max-age=604800', Vary: 'Accept-Encoding' };
    if (q.headers['if-none-match']?.replace(/^W\//, '') === f.tag) { r.writeHead(304, h).end(); return; }
    if (text && /\bgzip\b/.test(q.headers['accept-encoding'] || '')) { h['Content-Encoding'] = 'gzip'; body = f.zip; } else body ??= await fs.promises.readFile(f.file);
    h['Content-Length'] = body.length; r.writeHead(200, h).end(q.method === 'HEAD' ? undefined : body);
  } catch (e) { console.error(e.message); if (!r.headersSent) r.writeHead(500); r.end(); }
});

// ---- rooms: who is where and what they last said about themselves --------------
const MAXP = 300, SEATS = 12, NAME = /^[a-z0-9][a-z0-9_.-]{0,47}$/, rooms = new Map(), people = new Map();
const wss = new WebSocketServer({ noServer: true, maxPayload: 5120, perMessageDeflate: false });
const send = (w, s) => { if (w.readyState === 1 && w.bufferedAmount < 262144) w.send(s); };
const tell = (R, but, o) => { const s = JSON.stringify(o); for (const w of R.values()) if (w !== but) send(w, s); };
const leave = (w, n) => { const R = rooms.get(n); w.in.delete(n); if (!R || R.get(w.id) !== w) return; R.delete(w.id); if (R.size) tell(R, w, { t: 'bye', r: n, id: w.id }); else rooms.delete(n); };
const isObj = d => d && typeof d === 'object' && !Array.isArray(d);

server.on('upgrade', (q, s, head) => {
  s.on('error', () => { }); let same = false; try { same = new URL(q.headers.origin).host === q.headers.host; } catch { /* no origin */ }
  if (q.url !== '/ws' || !same || wss.clients.size >= MAXP) { s.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n'); return; } wss.handleUpgrade(q, s, head, w => wss.emit('connection', w));
});
wss.on('connection', w => {
  w.in = new Map(); w.live = true; w.budget = 120; w.at = Date.now(); const hello = setTimeout(() => { if (!w.id) w.terminate(); }, 8000);
  w.on('error', () => { }); w.on('pong', () => { w.live = true; }); w.on('close', () => { clearTimeout(hello); for (const n of [...w.in.keys()]) leave(w, n); if (people.get(w.id) === w) people.delete(w.id); });
  w.on('message', (b, bin) => {
    const now = Date.now(); w.budget = Math.min(120, w.budget + (now - w.at) * .07); w.at = now; if (--w.budget < 0) { if (w.budget < -400) w.terminate(); return; }
    let m; try { m = JSON.parse(b); } catch { return; } if (bin || !isObj(m)) return;
    // the id everyone sees is made from a secret only its owner knows, so nobody can pose as another player
    if (!w.id) { if (m.t !== 'hi' || typeof m.key !== 'string' || m.key.length < 20 || m.key.length > 80) return; w.id = createHash('sha256').update(m.key).digest('hex').slice(0, 16); const old = people.get(w.id); if (old) { for (const n of [...old.in.keys()]) leave(old, n); old.terminate(); } people.set(w.id, w); send(w, JSON.stringify({ t: 'hi', id: w.id })); return; }
    if (typeof m.r !== 'string' || !NAME.test(m.r)) return; const n = m.r;
    if (m.t === 'join') {
      let R = rooms.get(n); if (!w.in.has(n) && (w.in.size >= 4 || (n !== 'lobby' && R?.size >= SEATS))) { send(w, JSON.stringify({ t: 'full', r: n })); return; }
      if (!R) rooms.set(n, R = new Map()); const d = isObj(m.d) ? m.d : {}; send(w, JSON.stringify({ t: 'in', r: n, all: [...R.values()].filter(x => x !== w).map(x => [x.id, x.in.get(n)]) })); R.set(w.id, w); w.in.set(n, d); tell(R, w, { t: 'p', r: n, id: w.id, d });
    } else if (m.t === 'p' && w.in.has(n) && isObj(m.d)) { w.in.set(n, m.d); tell(rooms.get(n), w, { t: 'p', r: n, id: w.id, d: m.d }); }
    else if (m.t === 'leave') leave(w, n);
  });
});
setInterval(() => { for (const w of wss.clients) { if (!w.live) { w.terminate(); continue; } w.live = false; w.ping(); } }, 15000).unref();
server.listen(PORT, '0.0.0.0', () => console.log(`Elemental Legends: http://localhost:${server.address().port}`));
process.on('SIGTERM', () => { for (const w of wss.clients) w.close(1001); server.close(() => process.exit(0)); setTimeout(() => process.exit(0), 3000).unref(); });
