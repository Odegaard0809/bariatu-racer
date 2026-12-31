// One race, run by the server: the same bikes, traffic, signals, weapons and rivals as the single-player game, without a screen.
import { BIKES, clamp } from '../../site/js/config.js';
import { Biker } from '../../site/js/bike.js';
import { Traffic } from '../../site/js/traffic.js';
import { makeRivals, drive, choosePickers } from '../../site/js/opponents.js';
import { Combat } from '../../site/js/combat.js';
import { Collision } from '../../site/js/collision.js';
import { TrafficSignalSystem, TrafficViolationDetector, AIIntersectionBehaviour } from '../../site/js/signals.js';
import { PanipuriInteractionSystem, PanipuriBonusSystem } from '../../site/js/panipuri.js';
import { Pickups, arm, ATK } from '../../site/js/weapons.js';
import { fairBike, coast, park, GRID, COUNT } from '../../site/js/netshared.js';
import { course, DIMS } from './course.js';
const none = () => {}, mute = new Proxy({}, { get: () => none }), DT = 1 / 60, LAGMAX = .28;
export class Arena {
  // players: [{ id, name, bike, color, weapon }]
  constructor({ route, time = 'day', players, ai = 0, level = 2 }) {
    const c = course(route); Object.assign(this, { headless: true, route: c.route, track: c.track, world: c.world, dims: DIMS, q: { far: 420, traffic: 1, shadow: 0 }, audio: mute, fx: mute, ui: mute, talk: { say: () => false, later: none, near: () => null, retort: none, last: {} }, rain: time === 'rain', night: time === 'night', mode: 'race', level, routeIdx: c.route.tier, pickers: [], time: 0, clock: 0, state: 'wait', count: COUNT, events: [], order: [], hitstop: 0, aiBase: 41.5, pk: 0 });
    this.world.puja = null; this.signals = new TrafficSignalSystem(this); this.humans = []; this.bikers = []; const t = this.track, W = t.w(t.start), cols = W > 6.5 ? 3 : 2;
    const seat = players.map((_, i) => i); for (let i = seat.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [seat[i], seat[j]] = [seat[j], seat[i]]; }
    players.forEach((p, i) => { const n = seat[i], b = new Biker(this, { bike: p.bike, name: p.name, human: true, s: t.start - 4 - Math.floor(n / cols) * GRID, x: -1.5 - (n % cols) * (W - 3) / Math.max(1, cols - 1) }); fairBike(b); b.id = p.id; b.pid = p.id; b.stat = { over: 0, crashes: 0, ko: 0, near: 0, power: 0 }; b.view = 0; b.hist = []; arm(b, p.weapon); this.humans.push(b); this.bikers.push(b); });
    this.traffic = new Traffic(this, .95); if (ai > 0) { const back = Math.ceil(players.length / cols) * GRID; makeRivals(this, Math.min(7, ai), this.routeIdx).forEach((b, i) => { b.id = 100 + i; b.s -= back; b.stat = { over: 0, crashes: 0, ko: 0, near: 0, power: 0 }; b.hist = []; this.bikers.push(b); }); }
    for (const b of this.bikers) { b.yw = t.y(b.s); b.visual(DT); } this.combat = new Combat(this); this.collision = new Collision(this); this.law = new TrafficViolationDetector(this); this.manners = new AIIntersectionBehaviour(this); this.pickups = new Pickups(this);
    for (const b of this.humans) { b.power = new PanipuriBonusSystem(this, b); b.pani = new PanipuriInteractionSystem(this, b); if (this.world.thela) b.pani_ = 'missed'; } this.lead = new Map();
  }
  start() { this.state = 'count'; this.count = COUNT; }
  ev(k, d) { const e = { k, t: +this.time.toFixed(3) }; for (const n in d) { const v = d[n]; e[n] = v && v.g === this ? v.id : typeof v === 'number' ? +v.toFixed(2) : v; } if (k === 'hit' && d.kind === 'p') delete e.w; if (k === 'power') d.b.stat.power++; this.events.push(e); }
  /* ---- hooks the shared engine calls ---- */
  // where the attacker saw this rider: the last update they had received, carried forward the way their own screen does it
  past(o, a) {
    if (a.ai || !(a.view > 0) || !o.hist.length) return o; const d = Math.min(LAGMAX, this.time - a.view); if (d <= .02) return o; const T = this.time - d; let h = o.hist[0]; for (const e of o.hist) if (e.t <= T + .001) h = e; else break; const dt = this.time - h.t; return { s: h.s + h.v * dt, x: h.x + h.vx * dt, yw: h.yw };
  }
  safeX(b) { const t = this.track, W = t.w(b.s), m = t.med(b.s); let best = -W * .5, bd = -1; for (let x = -W + 1; x < -m - .7; x += 1) { let d = 99; for (const v of this.traffic.list) if (Math.abs(v.s - b.s) < 14) d = Math.min(d, Math.abs(v.x - x) - v.hw); for (const o of this.bikers) if (o !== b && o.riding && Math.abs(o.s - b.s) < 4) d = Math.min(d, Math.abs(o.x - x)); if (d > bd + .01) { bd = d; best = x; } } return best; }
  damage(b, d) { if (b.finished || !b.human) return; b.dur -= d * clamp(2900 / this.track.raceLen, .4, 1); if (b.dur <= 0) { b.dur = b.durMax * .5; b.wrecks = (b.wrecks || 0) + 1; if (b.riding) this.crash(b, 'wreck'); b.wait = 4; this.ev('wreck', { b }); } }
  scrape(b, d) { if (b.scr > this.time) return; b.scr = this.time + .3; if (b.human) this.ev('scrape', { b }); this.damage(b, d * .35); }
  crash(b, cause, by) {
    if (!b.riding || b.inv > 0 && cause !== 'hit') return; const v = b.v; if (!by && b.lastHitT > 0) by = b.lastHitBy; b.fall(cause, clamp(v / 32, .5, 1.4)); b.v0 = v; b.stat.crashes++; this.law.crashed(b, cause); if (cause === 'hit') b.hp = 0; let out = false;
    if (by && by !== b) { by.stat.ko++; if (!by.ai) by.hp = Math.min(100, by.hp + 14); if (b.ai) { b.kod = (b.kod || 0) + 1; if (b.kod > 2) { b.dead = true; out = true; } } }
    this.ev('crash', { b, cause, by: by && by !== b ? by : null, v, s: b.s, x: b.x, out }); if (b.human && cause !== 'wreck') this.damage(b, cause === 'hit' ? 10 : 7 + v * .2);
  }
  nearMiss(b) { b.stat.near++; this.ev('near', { b }); }
  onLand() {}
  /* ---- players ---- */
  human(id) { return this.humans.find(b => b.id === id); }
  act(b, a) {
    if (this.state !== 'race' || b.finished || b.away) return; if (a === 'interact') { b.pani.press(); return; } if (a === 'skip') { b.pani.skip(); return; }
    if (a === 'horn') { for (const v of this.traffic.list) if (v.dir > 0 && v.s > b.s && v.s < b.s + 38 && Math.abs(v.x - b.x) < 2.5 && v.k !== 'cow') v.nudge = 1.4; this.ev('horn', { b }); return; } if (!b.riding) return; const c = this.combat;
    if (a === 'punchL') c.punch(b, -1); else if (a === 'punchR') c.punch(b, 1); else if (a === 'kickL') c.kick(b, -1); else if (a === 'kickR') c.kick(b, 1); else if (a === 'swingL') c.swing(b, -1); else if (a === 'swingR') c.swing(b, 1); else if (a === 'switch') c.swap(b); else if (a === 'hockey' || a === 'bat') c.swap(b, a); else if (a === 'dodgeL') b.dodge(-1); else if (a === 'dodgeR') b.dodge(1); else if (a === 'dodge') b.dodge(0);
  }
  // one 1/60 s of this rider's own bike; the room calls it for every input tick it accepts
  tick(b, inp) {
    if (b.gone || this.state === 'wait' || this.state === 'count') return; if (b.wait > 0 && b.state === 'run') { b.wait -= DT; b.runT = Math.min(b.runT, 1); }
    b.update(DT, b.finished ? coast(this.track, b) : b.away ? park(this.track, b) : inp); if (b.riding && b.hp < 100) b.hp = Math.min(100, b.hp + DT * 2.4 * b.power.stamina); b.pani.update(DT); b.power.update(DT);
  }
  // connection lost: glide to the left kerb and stop there, untouchable and touching nobody
  leave(b) { b.pani.armed = false; b.away = true; b.ghost = true; }
  back(b) { b.away = false; b.ghost = false; b.inv = Math.max(b.inv, 2.5); }
  remove(b) { b.gone = true; b.away = true; b.ghost = true; const i = this.bikers.indexOf(b); if (i >= 0) this.bikers.splice(i, 1); this.ev('gone', { b }); }
  /* ---- the world, 60 times a second ---- */
  // Vehicles and lights move 30 times a second, bikes 60, so that a race fits into a tenth of a processor.
  streets() { this.beat = !this.beat; if (this.beat) { this.signals.update(DT * 2); this.traffic.update(DT * 2, this.time); } }
  step() {
    this.time += DT; if (this.state === 'wait') { this.streets(); return; } if (this.state === 'count') { this.count -= DT; this.streets(); if (this.count <= 0) { this.state = 'race'; for (const b of this.bikers) b.v = 5; } return; }
    this.clock += DT; this.streets(); if ((this.pk -= DT) <= 0) { this.pk = 2.5; choosePickers(this); }
    for (const b of this.bikers) if (b.ai) { b.update(DT, drive(this, b, DT)); if (b.riding && b.hp < 100) b.hp = Math.min(100, b.hp + DT * 1.2); }
    this.combat.update(); this.pickups.update(); this.collision.update(DT); this.law.update(DT); const t = this.track;
    for (const b of this.bikers) { b.hist.push({ t: this.time, s: b.s, x: b.x, v: b.v, vx: b.vx, yw: b.yw }); if (b.hist.length > 26) b.hist.shift(); if (!b.finished && b.s >= t.finish) { b.finished = this.clock; this.order.push(b); this.ev('finish', { b, n: this.order.length, time: b.finished }); } }
    // an overtake counts once you are clear of the other rider, two metres either way
    for (const a of this.humans) if (!a.gone && !a.finished && this.clock > 3) for (const o of this.bikers) { if (o === a) continue; const k = a.id * 1000 + o.id, d = a.s - o.s, was = this.lead.get(k); if (d > 2) { if (was === -1 && !o.finished && !o.away) a.stat.over++; this.lead.set(k, 1); } else if (d < -2) this.lead.set(k, -1); }
  }
  ranked() { const f = b => b.finished ? b.finished - 1e6 : -b.s; return [...this.bikers].sort((a, b) => f(a) - f(b)); }
  results() {
    const t = this.track, all = [...this.bikers, ...this.humans.filter(b => b.gone)]; return all.map(b => { const est = b.ai && !b.finished && !b.dead ? this.clock + Math.max(0, t.finish - b.s) / (b.top * .86) : null, raw = b.finished || est; return { id: b.id, name: b.name, human: !!b.human, raw: raw && +raw.toFixed(2), pen: b.pen || 0, time: raw ? +(raw + (b.pen || 0)).toFixed(2) : null, est: !!est, out: b.gone ? 'left' : b.dead ? 'out' : raw ? '' : 'dnf', done: Math.round(clamp((b.s - t.start) / t.raceLen, 0, 1) * 100), over: b.stat.over, hits: b.hits || 0, ko: b.stat.ko, crashes: b.stat.crashes, reds: b.reds || 0, near: b.stat.near, power: b.stat.power, bike: BIKES[b.bike].name, avg: raw ? Math.round(t.raceLen / raw * 3) : 0 }; }).sort((a, b) => (a.time ?? 1e7 - a.done) - (b.time ?? 1e7 - b.done)).map((r, i) => ({ pos: i + 1, ...r }));
  }
}
export { ATK };
