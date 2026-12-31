// Bariatu Racer race server: serves the game page and runs every multiplayer race. Start it with: node server/server.mjs
import http from 'node:http';
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname, normalize, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { performance } from 'node:perf_hooks';
import { setFlagsFromString } from 'node:v8';
import { WebSocketServer } from 'ws';
import { CFG, PROTOCOL } from './settings.js';
import { Room, makeCode, send } from './room.js';
// On a small shared machine the heaviest optimiser costs more than it saves: it keeps recompiling the race in the background. Measured: 12.5% of a processor with it, 6% without.
try { setFlagsFromString('--no-turbofan'); } catch {}
const here = dirname(fileURLToPath(import.meta.url)), site = [CFG.site, join(here, '../site'), join(here, '../../site')].find(d => d && existsSync(join(d, 'index.html')));
const log = (...a) => console.log(new Date().toISOString(), ...a), rooms = new Map(), perIp = new Map(), hub = { log };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const tags = new Map(), tagOf = (f, st) => { const k = f + st.size + st.mtimeMs; let t = tags.get(k); if (!t) { t = createHash('sha1').update(readFileSync(f)).digest('base64url').slice(0, 16); tags.set(k, t); } return t; };
const allowed = o => !CFG.origins.length || !!o && CFG.origins.includes(o.replace(/\/$/, ''));
const server = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x'); if (u.pathname === '/health') { r.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'cache-control': 'no-store' }); r.end(JSON.stringify({ ok: true, game: 'bariatu-racer', protocol: PROTOCOL, rooms: rooms.size, lateMs: Math.round(late), players: [...rooms.values()].reduce((n, x) => n + x.online.length, 0) })); return; }
  if (q.method !== 'GET' && q.method !== 'HEAD') { r.writeHead(405); r.end(); return; } if (!site) { r.writeHead(200, { 'content-type': 'text/plain' }); r.end('Bariatu Racer race server is running.'); return; }
  let p; try { p = decodeURIComponent(u.pathname); } catch { r.writeHead(400); r.end(); return; } if (p.endsWith('/')) p += 'index.html'; const f = normalize(join(site, p)), st = f.startsWith(normalize(site) + sep) && !p.includes('\0') && statSync(f, { throwIfNoEntry: false }); if (!st || !st.isFile()) { r.writeHead(404, { 'content-type': 'text/plain' }); r.end('Not found'); return; }
  // unchanged files are not sent again: the browser asks, and the answer is one line
  const tag = `"${tagOf(f, st)}"`; if (q.headers['if-none-match']?.replace(/^W\//, '') === tag) { r.writeHead(304, { etag: tag, 'cache-control': 'no-cache' }); r.end(); return; }
  r.writeHead(200, { etag: tag, 'content-type': TYPES[extname(f)] || 'application/octet-stream', 'content-length': st.size, 'cache-control': /\.woff2$/.test(f) ? 'public, max-age=2592000' : 'no-cache', 'x-content-type-options': 'nosniff' }); q.method === 'HEAD' ? r.end() : createReadStream(f).pipe(r);
});
const wss = new WebSocketServer({ noServer: true, maxPayload: 16384, perMessageDeflate: false });
server.on('upgrade', (q, s, head) => {
  const ip = (process.env.TRUST_PROXY === '0' ? '' : String(q.headers['x-forwarded-for'] || '').split(',')[0].trim()) || q.socket.remoteAddress, no = c => { s.write(`HTTP/1.1 ${c}\r\nConnection: close\r\n\r\n`); s.destroy(); };
  if (new URL(q.url, 'http://x').pathname !== '/ws') return no('404 Not Found'); if (!allowed(q.headers.origin)) return no('403 Forbidden'); if ((perIp.get(ip) || 0) >= CFG.maxPerIp) return no('429 Too Many Requests');
  wss.handleUpgrade(q, s, head, ws => { perIp.set(ip, (perIp.get(ip) || 0) + 1); ws.on('close', () => { const n = perIp.get(ip) - 1; n > 0 ? perIp.set(ip, n) : perIp.delete(ip); }); hello(ws); });
});
function hello(ws) {
  ws.alive = true; ws.tokens = 200; ws.at = performance.now(); ws.player = null; ws.room = null; ws.bad = 0; ws._socket.setNoDelay(true); ws.on('pong', () => { ws.alive = true; }); ws.on('error', () => {});
  ws.on('message', (raw, bin) => {
    const t = performance.now(); ws.tokens = Math.min(200, ws.tokens + (t - ws.at) * .1); ws.at = t; if (--ws.tokens < 0) { ws.close(4008, 'too many messages'); return; } let m; try { m = bin ? null : JSON.parse(raw); } catch { m = null; } if (!m || typeof m !== 'object' || typeof m.k !== 'string') { if (++ws.bad > 5) ws.close(4002, 'bad message'); return; }
    try { if (ws.player) ws.room.on(ws.player, m); else enter(ws, m); if (ws.player && !ws.room.players.has(ws.player.id)) ws.player = null; } catch (e) { log('error', e.stack || e); }
  });
  ws.on('close', () => { if (ws.player) ws.room.drop(ws.player, ws); });
}
function enter(ws, m) {
  const err = (code, msg) => send(ws, { k: 'err', code, msg }); if (m.k === 'ping') return send(ws, { k: 'pong', c: m.c }); if (!['create', 'join', 'resume'].includes(m.k)) return; if (m.v !== PROTOCOL) return err('version', 'The game was updated. Refresh the page and try again.');
  let room; if (m.k === 'create') { if (rooms.size >= CFG.maxRooms) return err('busy', 'The race server is full right now. Try again in a few minutes.'); room = new Room(hub, makeCode(c => rooms.has(c))); } else { room = rooms.get(String(m.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '')); if (!room || room.dead) return err(m.k === 'resume' ? 'expired' : 'missing', m.k === 'resume' ? 'That room has closed.' : 'No room with this code. Check it with your friend.'); }
  if (m.k === 'resume') { if (room.banned.has(m.tok)) return err('expired', 'The host removed you from this room.'); const p = room.resume(ws, String(m.tok || '')); if (!p) return err('expired', 'Your seat in that room has gone to someone else.'); seat(ws, room, p); return; }
  if (room.banned.has(m.tok)) return err('kicked', 'The host removed you from this room.'); const r = room.add(ws, m.me); if (!r.p) return err(r.code, r.msg); if (m.k === 'create') { rooms.set(room.code, room); room.on(r.p, { k: 'set', set: m.set || {} }); log(`room ${room.code} opened, ${rooms.size} open`); } seat(ws, room, r.p);
}
function seat(ws, room, p) { ws.player = p; ws.room = room; send(ws, { k: 'in', id: p.id, tok: p.tok, code: room.code }); send(ws, room.view()); if (room.arena) room.brief(p); else if (room.phase === 'results' && room.results) send(ws, room.results); }
// quick while anybody races, lazy otherwise, so that a small free machine is enough
let sec = 0, loop, due = 0, late = 0; /* late: the longest recent delay in ms; more than about 80 means the machine is too small */ const turn = () => { let racing = false; if (due) late = Math.max(late * .9995, performance.now() - due); const t = performance.now() / 1000, s = Math.floor(t); for (const [c, r] of rooms) { try { r.step(t); if (s !== sec) r.second(t); } catch (e) { log('room error', c, e.stack || e); r.close('Something went wrong on the race server. Please open a new room.'); } racing ||= !!r.arena; if (r.dead) { rooms.delete(c); log(`room ${c} closed, ${rooms.size} open`); } } sec = s; if (!racing) { due = 0; loop = setTimeout(turn, 100); return; } const n = performance.now(); due = due && n - due < 25 ? due + 50 : n + 50; loop = setTimeout(turn, due - n); }; turn(); // every 50 ms: three steps and one update, at an even beat
const beat = setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); } }, 8000);
server.listen(CFG.port, CFG.host, () => log(`Bariatu Racer server on port ${server.address().port}${site ? ', game page included' : ''}`));
const bye = () => { clearTimeout(loop); clearInterval(beat); for (const r of rooms.values()) r.close('The race server is restarting. Open a new room in a minute.'); setTimeout(() => process.exit(0), 300); }; process.on('SIGTERM', bye); process.on('SIGINT', bye);
