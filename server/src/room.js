// One private room: the lobby, the race and its results, and what happens when somebody's connection drops.
import { randomBytes, randomInt } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import { CFG, HZ, SNAP_EVERY, TRAFFIC_EVERY } from './settings.js';
import { Arena } from './arena.js';
import { isRoute } from './course.js';
import { BIKES, clamp } from '../../site/js/config.js';
import { WEAPONS } from '../../site/js/weapons.js';
import { checkName } from '../../site/js/identity.js';
import { FILL, pack, packOwn } from '../../site/js/netshared.js';
const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', now = () => performance.now() / 1000; // no I, L, O, 0 or 1 to misread
export const makeCode = has => { for (;;) { let c = ''; for (let i = 0; i < 5; i++) c += ABC[randomInt(ABC.length)]; if (!has(c)) return c; } };
const ACTS = new Set(['punchL', 'punchR', 'kickL', 'kickR', 'swingL', 'swingR', 'switch', 'hockey', 'bat', 'dodge', 'dodgeL', 'dodgeR', 'horn', 'interact', 'skip']);
const cleanMe = m => { const r = checkName(m?.name ?? ''); if (r.error) return r; return { name: r.name, bike: clamp(m.bike | 0, 0, BIKES.length - 1), color: clamp(m.color | 0, 0, 3), weapon: Object.hasOwn(WEAPONS, m.weapon) ? m.weapon : 'none' }; };
export class Room {
  constructor(hub, code) { this.hub = hub; this.code = code; this.phase = 'lobby'; this.players = new Map(); this.nid = 1; this.host = 0; this.set = { route: 'bariatu', time: 'day', fill: 0, max: CFG.maxPlayers }; this.banned = new Set(); this.touched = this.changed = now(); this.arena = null; this.last = null; this.tick = 0; }
  /* ---------- people ---------- */
  get online() { return [...this.players.values()].filter(p => p.ws); }
  add(ws, me) {
    const m = cleanMe(me); if (m.error) return { code: 'name', msg: m.error }; if (this.phase !== 'lobby') return { code: 'started', msg: 'This race has already started. Ask your friend to share the code again after it ends.' }; if (this.players.size >= this.set.max) return { code: 'full', msg: `Room ${this.code} is full (${this.set.max} riders).` };
    let name = m.name, k = 2; const taken = new Set([...this.players.values()].map(p => p.name.toLowerCase())); while (taken.has(name.toLowerCase())) name = `${[...m.name].slice(0, 13).join('')} ${k++}`;
    const p = { id: this.nid++, tok: randomBytes(18).toString('base64url'), ...m, name, ready: false, ws, gone: 0, rtt: 0, loaded: false }; this.players.set(p.id, p); if (!this.host) this.host = p.id; this.touch(); this.say(`${name} joined`, p.id); return { p };
  }
  // same browser, same token: take the seat back
  resume(ws, tok) { for (const p of this.players.values()) if (p.tok === tok) { if (p.ws && p.ws !== ws) { p.ws.player = null; send(p.ws, { k: 'closed', why: 'elsewhere', msg: 'This room was opened in another tab.' }); p.ws.close(4001); } const was = p.gone; p.ws = ws; p.gone = 0; p.known = null; p.loaded = false; p.full = true; p.out = false; if (was) this.say(`${p.name} is back`, p.id); this.sync(); return p; } return null; }
  drop(p, ws) { if (p.ws !== ws) return; p.ws = null; p.gone = now(); p.loaded = false; p.ready = false; this.changed = now(); const b = this.arena?.human(p.id); if (b && !b.gone) this.arena.leave(b); this.say(`${p.name} lost connection`, p.id); this.sync(); }
  leave(p, why) { if (!this.players.has(p.id)) return; this.players.delete(p.id); const b = this.arena?.human(p.id); if (b && !b.gone) this.arena.remove(b); if (p.ws) p.ws.player = null; if (this.host === p.id) this.passHost(); this.say(why || `${p.name} left`, p.id); this.touch(); if (!this.players.size) this.dead = true; }
  passHost() { const o = this.online[0] || [...this.players.values()].find(p => p.id !== this.host); this.host = o ? o.id : 0; if (o) this.say(`${o.name} is the host now`, 0); }
  touch() { this.changed = this.touched = now(); this.sync(); }
  close(msg) { for (const p of this.players.values()) if (p.ws) { send(p.ws, { k: 'closed', why: 'closed', msg }); p.ws.player = null; } this.players.clear(); this.dead = true; }
  /* ---------- messages out ---------- */
  cast(m, not) { const s = JSON.stringify(m); for (const p of this.players.values()) if (p.ws && p.id !== not) sendRaw(p.ws, s); }
  say(msg, not) { this.cast({ k: 'note', msg }, not); }
  view() { const t = now(); return { k: 'room', code: this.code, phase: this.phase, host: this.host, set: this.set, min: CFG.minPlayers, block: this.blocked(), players: [...this.players.values()].map(p => ({ id: p.id, name: p.name, bike: p.bike, color: p.color, weapon: p.weapon, ready: p.ready || p.id === this.host && this.phase === 'lobby', on: !!p.ws, back: p.gone ? Math.max(0, Math.round((this.phase === 'lobby' ? CFG.lobbyGrace : CFG.reconnect) - (t - p.gone))) : 0, rtt: p.rtt, loaded: p.loaded, done: !!this.arena?.human(p.id)?.finished })) }; }
  sync() { this.dirty = true; }
  // why the race cannot start yet, in words for the host; empty when it can
  blocked() {
    if (this.phase !== 'lobby') return 'The race is on'; const P = [...this.players.values()]; if (P.length < CFG.minPlayers) return `Waiting for ${CFG.minPlayers - P.length === 1 ? 'one more rider' : CFG.minPlayers - P.length + ' more riders'}`; const off = P.filter(p => !p.ws); if (off.length) return `${off[0].name} is reconnecting`; const no = P.filter(p => !p.ready && p.id !== this.host); if (no.length) return no.length === 1 ? `Waiting for ${no[0].name} to be ready` : `Waiting for ${no.length} riders to be ready`; return '';
  }
  /* ---------- messages in ---------- */
  on(p, m) {
    const host = p.id === this.host, lobby = this.phase === 'lobby'; switch (m.k) {
      case 'i': return this.inputs(p, m); case 'ping': send(p.ws, { k: 'pong', c: m.c }); if (Number.isFinite(m.r)) p.rtt = clamp(Math.round(m.r), 0, 9999); return;
      case 'me': { if (!lobby) return; const c = cleanMe(m.me); if (c.error) return send(p.ws, { k: 'err', code: 'name', msg: c.error }); const clash = [...this.players.values()].some(o => o !== p && o.name.toLowerCase() === c.name.toLowerCase()); if (clash) return send(p.ws, { k: 'err', code: 'name', msg: `Someone here is already called ${c.name}.` }); Object.assign(p, c); p.ready = false; return this.touch(); }
      case 'ready': if (lobby && !host) { p.ready = !!m.on; this.touched = now(); this.sync(); } return;
      case 'set': { if (!host || !lobby) return; const s = { ...this.set }, v = m.set || {}; if (isRoute(v.route)) s.route = v.route; if (['morning', 'day', 'evening', 'sunset', 'night', 'overcast', 'rain', 'after'].includes(v.time)) s.time = v.time; if (FILL.includes(v.fill)) s.fill = v.fill; if (Number.isInteger(v.max)) s.max = clamp(v.max, Math.max(2, this.players.size), CFG.maxPlayers); if (JSON.stringify(s) === JSON.stringify(this.set)) return; const big = s.route !== this.set.route || s.time !== this.set.time || s.fill !== this.set.fill; this.set = s; if (big) for (const q of this.players.values()) q.ready = false; return this.touch(); }
      case 'kick': { const q = this.players.get(m.id); if (!host || !q || q === p || !lobby && this.phase !== 'results') return; this.banned.add(q.tok); if (q.ws) { send(q.ws, { k: 'closed', why: 'kicked', msg: 'The host removed you from this room.' }); } return this.leave(q, `${q.name} was removed by the host`); }
      case 'close': if (host) this.close('The host closed this room.'); return;
      case 'start': { if (!host || !lobby) return; const w = this.blocked(); if (w) return send(p.ws, { k: 'err', code: 'start', msg: w }); if (now() - this.changed < 1) return send(p.ws, { k: 'err', code: 'start', msg: 'Something just changed. Try again in a second.' }); return this.begin(); }
      case 'loaded': if (p.loaded) return; p.loaded = true; p.q = []; p.dry = 0; p.held = null; p.stale = false; { const b = this.arena?.human(p.id); if (b && !b.gone) { this.arena.back(b); } } p.known = new Set(); p.known.fresh = true; this.sync(); return;
      case 'lobby': if (host && this.phase === 'results') this.toLobby(); return;
      case 'leave': this.leave(p); return;
    }
  }
  begin() {
    const ps = [...this.players.values()]; this.phase = 'loading'; this.results = null; for (const p of ps) { p.loaded = false; p.ready = false; p.q = []; p.seq = 0; p.budget = 6; p.dry = 0; p.known = null; }
    this.arena = new Arena({ route: this.set.route, time: this.set.time, players: ps, ai: Math.max(0, this.set.fill - ps.length) }); this.tick = 0; this.wall = now(); this.done = 0; this.deadline = now() + CFG.loadTimeout; for (const p of ps) this.brief(p); this.touch();
  }
  // everything a browser needs to build this race, at the start or after a refresh
  brief(p) { const a = this.arena; if (!a || !p.ws) return; p.full = false; p.seq = 0; p.q = []; p.dry = 0; send(p.ws, { k: 'race', route: this.set.route, time: this.set.time, state: a.state, now: a.time, clock: a.clock, count: a.count, ph: a.signals.list.map(c => c.ph), picks: a.pickups.list.map(q => q.back), limit: CFG.finishWindow, you: p.id, riders: a.bikers.map(b => ({ id: b.id, ai: !!b.ai, name: b.name, hi: b.hi || b.name, bike: b.bike, color: b.ai ? undefined : this.players.get(b.id)?.color || 0, shirt: b.shirt, helmet: b.helmet, mood: b.mood, type: b.type, voice: b.voice, signal: b.signal, style: b.style, top: b.top, bag: b.bag, pen: b.pen || 0, reds: b.reds || 0, fin: b.finished || 0, s: b.s, x: b.x })) }); }
  /* ---------- driving ---------- */
  // m.q first tick number, m.a list of [steer, pedals, ...actions], m.v time of the newest update on that screen
  inputs(p, m) {
    if (!p.loaded || !Array.isArray(m.a) || !Number.isInteger(m.q) || m.a.length > 60) return; const b = this.arena?.human(p.id); if (!b) return; if (Number.isFinite(m.v)) p.view = Math.min(m.v, this.arena.time);
    // everything in here is older than our guesses for this rider: go back and follow the phone again (the tick budget still caps its speed)
    if (m.a.length && !p.q.length && m.q + m.a.length - 1 <= p.seq) p.seq = m.q - 1;
    for (let i = 0; i < m.a.length; i++) { const e = m.a[i], q = m.q + i; if (!Array.isArray(e) || p.q.length > 90) break; if (p.q.length && q <= p.q[p.q.length - 1].q) continue; if (q <= p.seq) { this.late(p, b, e); continue; } if (q > p.seq + 240) p.seq = q - 4; const st = Number(e[0]) || 0, g = e[1] | 0; p.q.push({ q, steer: clamp(st, -20, 20) / 20, gas: g & 1 ? 1 : 0, brake: g & 2 ? 1 : 0, acts: e.slice(2, 6).filter(a => ACTS.has(a)) }); }
  }
  // the bike has already moved past this moment, but a button press still counts
  late(p, b, e) { for (const a of e.slice(2, 6)) if (ACTS.has(a)) this.arena.act(b, a); }
  // Each rider owns one tick of time per server step, whatever their phone claims. Short gaps are waited out, longer ones guessed.
  drive(p, b) {
    const A = this.arena; p.budget = Math.max(p.budget, Math.min(24, p.budget + 1)); b.view = p.view || 0; const go = () => { const e = p.q.shift(); p.seq = e.q; p.dry = 0; p.budget--; p.held = e; for (const a of e.acts) A.act(b, a); A.tick(b, e); };
    if (p.q.length) { if (p.dry > 20) p.q.splice(0, Math.max(0, p.q.length - 4)); if (p.stale) { p.stale = false; if (b.away && p.loaded) A.back(b); } go(); if (p.q.length > 5 && p.budget >= 1 && (p.q.length > 9 || this.tick % 4 === 0)) go(); if (p.q.length > 12 && p.budget >= 1) go(); return; }
    if (!p.held && A.state !== 'race') return; p.dry++; if (p.dry <= 2) return; p.budget--; if (p.dry < 18 && p.held && !b.away) { p.seq++; A.tick(b, p.held); return; } if (p.dry === 90 && !b.away) { p.stale = true; A.leave(b); } A.tick(b, b.away ? null : { gas: 0, brake: 0, steer: 0 });
  }
  /* ---------- time ---------- */
  second(t) {
    for (const p of [...this.players.values()]) if (!p.ws) { const gone = t - p.gone; if (p.id === this.host && gone > CFG.hostGrace && this.online.length) { this.passHost(); this.sync(); } if (gone > (this.phase === 'lobby' || this.phase === 'results' ? CFG.lobbyGrace : CFG.reconnect)) this.leave(p, `${p.name} did not come back`); else this.sync(); }
    if (!this.players.size || t - this.touched > CFG.idleRoom && this.phase === 'lobby') { this.players.size && this.close('This room was idle for too long and has closed.'); this.dead = true; }
  }
  step(t) {
    if (this.dirty) { this.dirty = false; this.cast(this.view()); } const A = this.arena; if (!A || this.phase === 'lobby' || this.phase === 'results') return;
    let n = 0; while (this.wall + 1 / HZ <= t + .005 && n < 18) { this.wall += 1 / HZ; n++; this.tick++; for (const b of A.humans) { if (b.gone) continue; const p = this.players.get(b.id); if (p) this.drive(p, b); } A.step(); if (this.tick % SNAP_EVERY === 0) this.snap(this.tick % TRAFFIC_EVERY === 0); } if (n === 18 && this.wall < t) { const lost = Math.min(60, Math.round((t - this.wall) * HZ)); this.wall = t; for (const p of this.players.values()) p.budget = Math.min(90, (p.budget || 0) + lost); } // a stalled machine slows the race for everyone alike, and what they pressed meanwhile is caught up, not left waiting in the queue
    if (this.phase === 'loading') { const all = this.online.length && this.online.every(p => p.loaded); if (all || t > this.deadline) { for (const b of A.humans) if (!this.players.get(b.id)?.loaded && !b.gone) A.leave(b); if (!this.online.some(p => p.loaded)) { this.toLobby('Nobody could load the race. Try again.'); return; } this.phase = 'race'; A.start(); this.sync(); } return; }
    const H = A.humans.filter(b => !b.gone), left = H.filter(b => !b.finished), some = A.humans.some(b => b.finished); if (some && !this.done) { this.done = t; this.sync(); } if (this.done) this.endsIn = Math.max(0, CFG.finishWindow - (t - this.done)); else this.endsIn = null;
    if (!H.length || !left.length && t - (this.over ||= t) > 2.5 || this.done && t - this.done > CFG.finishWindow || A.clock > CFG.raceLimit) this.finish(); else if (left.length) this.over = 0;
  }
  snap(cars) {
    const A = this.arena, w = A.state === 'wait' ? [0, 0] : A.state === 'count' ? [1, +A.count.toFixed(3)] : [2, +A.clock.toFixed(3)], ev = A.events.splice(0), riders = A.bikers.map(pack), slow = this.tick % 15 === 0; const shared = ',' + JSON.stringify({ t: +A.time.toFixed(4), w, r: riders }).slice(1); const bd = slow ? A.ranked().map(b => [b.id, b.pen || 0, b.finished ? +b.finished.toFixed(2) : 0, b.stat.ko, b.reds || 0]) : undefined;
    for (const p of this.players.values()) {
      if (!p.ws || !p.loaded || p.ws.bufferedAmount > 200000) { if (p.ws && p.loaded && ev.length) (p.owed ||= []).push(...ev); continue; } const b = A.human(p.id), m = { k: 's', a: p.seq }; if (p.owed) { ev.unshift(...p.owed); p.owed = null; } if (b && !b.gone) m.o = packOwn(b); if (ev.length) m.e = ev; if (bd) { m.b = bd; if (this.endsIn != null) m.end = Math.ceil(this.endsIn); } if (cars && b) this.cars(p, b, m); sendRaw(p.ws, JSON.stringify(m).slice(0, -1) + shared);
    }
  }
  // traffic near this rider: new vehicles in full, known ones as a few numbers, departed ones by id
  cars(p, b, m) {
    const K = p.known, seen = new Set(), n = [], u = []; for (const v of this.arena.traffic.list) { const d = v.s - b.s; if (d < -65 || d > 480) continue; seen.add(v.id); if (!K.has(v.id)) { K.add(v.id); n.push([v.id, v.k, v.i, v.dir, v.side, +v.yaw.toFixed(2)]); } const f = (v.braking ? 1 : 0) | (v.stop > 0 ? 2 : 0) | (v.sig < 0 ? 4 : v.sig > 0 ? 8 : 0) | (v.path ? 16 : 0), e = [v.id, Math.round(v.s * 100), Math.round(v.x * 100), Math.round(v.cur * 100), f, Math.round((v.W * v.side * v.frac || 0) * 100)]; if (v.path) { const q = v.m.position; e.push(Math.round(q.x * 100), Math.round(q.y * 100), Math.round(q.z * 100), Math.round(v.yw * 1000), Math.round(v.hw * 100), Math.round(v.hl * 100)); } else e.push(v.dir); u.push(e); }
    const gone = []; for (const id of K) if (!seen.has(id)) { K.delete(id); gone.push(id); } if (n.length) m.n = n; if (gone.length) m.x = gone; m.c = u;
  }
  finish() { const A = this.arena; this.snap(false); this.results = { k: 'results', route: this.set.route, time: this.set.time, list: A.results() }; this.phase = 'results'; this.over = 0; this.arena = null; for (const p of this.players.values()) { p.loaded = false; p.ready = false; } this.cast(this.results); this.touch(); this.hub.log(`race over in ${this.code}`); }
  toLobby(msg) { this.phase = 'lobby'; this.arena = null; for (const p of this.players.values()) { p.loaded = false; p.ready = false; } if (msg) this.say(msg, 0); this.touch(); }
}
export function send(ws, m) { sendRaw(ws, JSON.stringify(m)); }
function sendRaw(ws, s) { if (ws.readyState === 1) ws.send(s); }
