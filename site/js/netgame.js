// A multiplayer race on this screen. The server decides everything; this file keeps it smooth: your own bike answers at once and is
// corrected quietly when the server's word arrives, and everyone else is carried forward from their last update to the present moment.
import * as THREE from 'three';
import { BIKES, clamp, lerp, rng } from './config.js';
import { routeById } from './routes.js';
import { Biker } from './bike.js';
import { FX } from './fx.js';
import { Traffic, KINDS, hornOf } from './traffic.js';
import { Combat } from './combat.js';
import { Collision } from './collision.js';
import { TrafficSignalSystem, TrafficViolationDetector } from './signals.js';
import { PanipuriBonusSystem, PanipuriInteractionSystem } from './panipuri.js';
import { ATK, ARM, Pickups, WEAPONS, equip } from './weapons.js';
import { OWN, coast, fairBike, unpack } from './netshared.js';
const T = 1 / 60, R = rng(Date.now() & 0xffff), none = () => {}, mute = new Proxy({}, { get: () => none }), STATES = ['wait', 'count', 'race'];
export const JERSEY = [0xc8181e, 0x1f6fd6, 0xffb400, 0x189a55, 0x8a3fc0, 0xff6a13, 0x12a5b8, 0xe84a8a]; // one colour per seat, the same on every screen
export const jersey = id => JERSEY[(id - 1) % JERSEY.length];
export class NetRace {
  constructor(g, link, ui) { this.g = g; this.link = link; this.ui = ui; }
  static async start(g, link, ui, m, onP) {
    const n = new NetRace(g, link, ui), rt = routeById(m.route), q = g.q; if (q.dens !== 1) g.q = { ...q, dens: 1 }; await g.load(rt, { time: m.time }, onP); g.q = q; g.world.q = { ...q, dens: 1 }; const t = g.track;
    Object.assign(g, { net: n, rain: m.time === 'rain', night: m.time === 'night', mode: 'race', challenge: null, level: 2, routeIdx: rt.tier, pickers: [], mob: null, police: null, policeDone: true, fx: new FX(g.scene, m.time === 'rain'), combat: new Combat(g), time: m.now, clock: m.clock, count: m.count, state: 'count', shown: false, late: false, score: 0, ko: 0, near: 0, order: [], pos: 1, wreck: false, overT: 0, focus: null, focusT: 0, fines: 0, hitstop: 0, shk: 0, combo: 0, comboT: 0, final: null, cut: true, wrongT: 0, stats: { panipuri: null, downed: [] } });
    n.riders = new Map(); g.bikers = []; for (const r of m.riders) n.addRider(r, m.you); g.signals = new TrafficSignalSystem(g); n.phases(m); g.traffic = new Traffic(g, 1); g.collision = new Collision(g); g.law = new TrafficViolationDetector(g); g.pickups = new Pickups(g); n.picks(m);
    for (const b of g.bikers) if (!b.ai) { b.power = new PanipuriBonusSystem(g, b); b.pani = new PanipuriInteractionSystem(g, b); } const p = g.player; g.power = p.power; g.pani = p.pani; g.cx = p.x; g.camS = p.s;
    if (g.T.lit > .4) { g.spot = new THREE.SpotLight(0xffe9c8, 290, 90, .40, .75, 1.2); g.scene.add(g.spot, g.spot.target); } for (const b of g.bikers) b.visual(.016); g.talk.reset(g); g.talk.nearDone = false;
    // while the server is in charge these only predict; the real thing arrives as an event
    g.crash = (b, cause) => n.guessCrash(b, cause); g.damage = none; g.nearMiss = none;
    n.replayG = { track: t, world: g.world, rain: g.rain, traffic: { list: [] }, bikers: [], fx: mute, audio: mute, talk: { say: none }, ui: mute, scrape: none, crash: none, damage: none, nearMiss: none, onLand: none, shake: none, net: n }; n.replayC = new Collision(n.replayG); g.cut = true; await g.warm(); n.reset(m); return n;
  }
  addRider(r, you) {
    const g = this.g, me = r.id === you, spec = BIKES[r.bike], b = new Biker(g, { bike: r.bike, id: r.id, name: r.name, hi: r.hi, ai: r.ai || undefined, human: !r.ai, mood: r.mood, type: r.type, voice: r.voice, signal: r.signal, color: r.ai ? undefined : spec.colors[r.color] ?? spec.colors[0], shirt: r.ai ? r.shirt : jersey(r.id), helmet: r.ai ? r.helmet : jersey(r.id), pants: r.ai ? undefined : 0x24304a, s: r.s, x: r.x, remote: !me });
    if (r.ai) b.top = r.top; else fairBike(b); b.pen = r.pen; b.reds = r.reds; b.finished = r.fin; b.bag = r.bag || {}; b.yw = g.track.y(b.s); this.riders.set(r.id, b); g.bikers.push(b); if (me) g.player = b; return b;
  }
  phases(m) { this.g.signals.list.forEach((c, i) => { c.ph = m.ph[i] ?? c.ph; }); this.g.signals.tick(true); }
  picks(m) { this.g.pickups.list.forEach((p, i) => { p.back = m.picks[i] || 0; }); }
  // start of the race, and again after a dropped line when the city is still loaded
  reset(m) { this.seq = 0; this.ack = 0; this.pend = []; this.out = []; this.acts = []; this.acc = 0; this.base = null; this.err = { s: 0, x: 0, y: 0 }; this.prev = null; this.hold = 0; this.st = m.state; this.limit = m.limit; this.now = m.now; this.end = null; this.lastV = 0; this.link.send({ k: 'loaded' }); }
  resume(m) { const g = this.g; while (g.traffic.list.length) g.traffic.drop(0); this.phases(m); this.picks(m); for (const r of m.riders) { const b = this.riders.get(r.id); if (b) { b.pen = r.pen; b.reds = r.reds; b.finished = r.fin; b.bag = r.bag || {}; } } for (const b of [...g.bikers]) if (!m.riders.some(r => r.id === b.id)) this.gone(b); this.reset(m); }
  detach() { const g = this.g; for (const k of ['crash', 'damage', 'nearMiss']) delete g[k]; if (g.world) g.world.q = g.q; }
  /* ---------- controls ---------- */
  act(a) {
    const g = this.g, p = g.player; if (g.state !== 'race') return; if (a === 'interact') { if (p.pani.state !== 'offer') return; this.acts.push(a); return; } if (a === 'skip') { this.acts.push(a); p.pani.skip(); return; } if (a === 'horn') { this.acts.push(a); return; } if (!p.riding) return; const side = g.combat.sideOf(p) < 0 ? 'L' : 'R';
    if (a === 'punch') a = 'punch' + side; if (a === 'kick' || a === 'swing') a += side; if (a === 'dodge') a = p.steer > .2 ? 'dodgeR' : p.steer < -.2 ? 'dodgeL' : 'dodge'; if (/^swing/.test(a) && !p.weapon) { this.ui.tick('No weapon. Ride through a yellow ring'); return; } this.acts.push(a);
  }
  // what a button does to our own bike right away; replays skip the noise
  doAct(p, a, live) {
    const c = this.g.combat, au = this.g.audio; if (a === 'dodgeL' || a === 'dodgeR' || a === 'dodge') { if (p.dodge(a === 'dodgeL' ? -1 : a === 'dodgeR' ? 1 : 0) && live) au.whoosh(1.5); return; } const m = /^(punch|kick|swing)([LR])$/.exec(a); if (m) { if (p.attack({ punch: 'p', kick: 'k', swing: 'w' }[m[1]] + m[2]) && live) m[1] === 'swing' ? au.swing(p.swung) : au.whoosh(m[1] === 'kick' ? .7 : 1); return; }
    if (!live) return; if (a === 'switch' || a === 'hockey' || a === 'bat') { if (equip(p, a === 'switch' ? undefined : a)) { au.click?.(); this.swapT = this.g.time + .6; } } else if (a === 'interact') p.pani.press(); else if (a === 'horn') { au.myHorn(); }
  }
  /* ---------- one screen frame ---------- */
  get ahead() { return clamp((this.seq - this.ack + this.acc / T) * T, 0, .4); } // how far this screen runs in front of the last update
  frame(dt) {
    const g = this.g, p = g.player; if (this.sim) { p.s = this.sim.s; p.x = this.sim.x; p.yw = this.sim.yw; } if (!this.base) { for (const b of g.bikers) b.visual(dt); g.signals.tick(); return; }
    this.acc += dt; let n = 0; while (this.acc >= T) { this.acc -= T; if (n++ < 20) this.tick(); } const t = this.base.t + (this.seq - this.ack) * T + this.acc; this.now += dt; this.now = Math.abs(t - this.now) > .3 ? t : this.now + (t - this.now) * Math.min(1, dt * 4); g.time = this.now;
    if (g.state === 'race' || g.state === 'over') g.clock = Math.max(0, this.base.clock + this.ahead); for (const b of g.bikers) if (b !== p) this.other(b, dt); g.signals.update(dt); g.traffic.update(dt, g.time);
    // our own bike between two ticks, plus whatever is left of the last correction
    this.sim = { s: p.s, x: p.x, yw: p.yw }; if (p.riding) { const k = Math.exp(-9 * dt), e = this.err, f = this.acc / T, q = this.prev && Math.abs(this.prev.s - p.s) < 4 ? this.prev : p; e.s *= k; e.x *= k; e.y *= k; p.s = lerp(q.s, p.s, f) + e.s; p.x = lerp(q.x, p.x, f) + e.x; p.yw = Math.max(g.track.y(p.s), lerp(q.yw, p.yw, f) + e.y); } p.visual(dt);
    g.focusT -= dt; g.comboT -= dt; if (g.comboT < 0) g.combo = 0; if (g.state === 'over') g.overT += dt; if (g.state === 'race') { p.pani.update(dt); g.redTalk(dt); } p.power.update(dt); g.talk.update(dt);
  }
  tick() {
    const g = this.g, p = g.player, raw = g.state === 'race' && !this.frozenInput ? g.input.read(g.auto) : { gas: 0, brake: 0, steer: 0 }, st = Math.round(raw.steer * 20), e = { q: ++this.seq, steer: st / 20, gas: raw.gas > .3 ? 1 : 0, brake: raw.brake > .3 ? 1 : 0, acts: this.acts.splice(0, 4) }; this.pend.push(e); if (this.pend.length > 150) this.pend.shift(); this.out.push([st, e.gas | e.brake << 1, ...e.acts]); p.inGas = e.gas; p.braking = e.brake; g.inp = e;
    this.prev = { s: p.s, x: p.x, yw: p.yw }; const c = this.countAt(e.q); if (g.state === 'count' && this.st !== 'wait') { const a = Math.ceil(g.count), b = Math.ceil(c); g.count = c; if (a !== b && b >= 0 && b < 4) { g.audio.beep(b === 0); this.ui.count(b); } if (c <= 0) { g.state = 'race'; p.v = 5; g.talk.say('start', g.talk.near(20, .6) || p); } }
    if (g.state !== 'count') { for (const a of e.acts) this.doAct(p, a, true); this.own(p, e, true); } if (this.out.length >= 3) { this.link.send({ k: 'i', q: this.seq - this.out.length + 1, a: this.out, v: this.base.t }); this.out = []; }
  }
  countAt(q) { return this.base && this.st === 'count' ? this.base.count - (q - this.ack) * T : this.st === 'wait' ? 3.99 : 0; }
  own(p, e, live) {
    const g = this.g; if (p.state !== 'ride') { if (live) { p.timers(T); if (p.state === 'eat') p.pani.drive(T); else { p.down(T, g.track); this.pull(p, T); } } return; } if (this.hold > 0 && live) { this.hold -= T; p.timers(T); p.strokes(T); return; }
    p.timers(T); if (live) p.strokes(T); p.ride(T, p.finished ? coast(g.track, p) : e, g.track); if (p.riding) (live ? g.collision : this.replayC).one(p);
  }
  // we think we have hit something: stop dead and make the noise, then wait a moment for the server to agree
  guessCrash(b, cause) { const g = this.g; if (b !== g.player || this.hold > 0 || !b.riding || b.inv > 0 || g.state === 'count') return; this.hold = .45; this.holdV = b.v; b.v = 0; b.vx = 0; g.audio.crash(); g.shake(.7); g.fx.sparks({ x: b.p.x, y: b.yw + .4, z: b.p.z }, 10); }
  mayMount(b) { return b.net && (b.net.state === 'mount' || b.net.state === 'ride'); }
  /* ---------- updates from the server ---------- */
  snap(m) {
    const g = this.g, p = g.player, first = !this.base; if (m.a >= this.seq) { this.seq = m.a + 3; this.pend = []; this.out = []; } this.ack = m.a; this.st = STATES[m.w[0]]; this.base = { t: m.t, count: this.st === 'count' ? m.w[1] : 0, clock: this.st === 'race' ? m.w[1] : 0 }; if (first) { this.now = m.t + this.ahead; g.time = this.now; if (this.st === 'race') { g.state = p.finished ? 'over' : 'race'; } }
    while (this.pend.length && this.pend[0].q <= m.a) this.pend.shift(); if (m.n) for (const v of m.n) this.addCar(v); if (m.x) for (const id of m.x) this.dropCar(id); if (m.c) for (const v of m.c) this.car(v); if (m.e) for (const e of m.e) this.event(e, m.e);
    for (const row of m.r) { const u = unpack(row), b = this.riders.get(u.id); if (b) b === p ? this.mine(b, u, m.o) : this.theirs(b, u); } if (m.b) this.board(m.b); this.end = m.b ? m.end ?? null : this.end; this.rank(m.r);
  }
  common(b, u) { b.net = u; b.hp = u.hp; b.ghost = u.ghost; b.gone_ = u.away; b.dead = u.dead; if (b !== this.g.player || !(this.swapT > this.g.time)) b.weapon = u.weapon; if (u.weapon) b.bag[u.weapon] = u.uses; }
  mine(b, u, o) {
    const g = this.g; this.common(b, u); if (!o) return; b.bag = o[1]; b.power.left = Math.max(0, o[2] ? o[2] - this.ahead : 0); if (u.state === 'eat' || u.state !== 'ride' && b.state !== 'ride') { b.hp = u.hp; b.dur = o[0][OWN.indexOf('dur')]; return; }
    if (u.state !== 'ride') { this.sim = null; b.v = u.v; b.fall('hit', .8); this.hold = 0; return; } if (this.hold > 0) { b.hp = u.hp; return; }
    const q0 = this.sim || b, was = b.riding ? { s: q0.s, x: q0.x, y: q0.yw } : null, ph = ATK.map(k => b[k]), sw = b.swung, wp = b.weapon; if (!b.riding) { b.state = 'ride'; b.lean = 0; b.pani.state === 'eat' && this.ate(b); } OWN.forEach((k, i) => { b[k] = o[0][i]; }); b.air = b.yw > g.track.y(b.s) + .12;
    if (g.state === 'count') { this.err = { s: 0, x: 0, y: 0 }; this.sim = { s: b.s, x: b.x, yw: b.yw }; return; } const real = b.g, L = this.replayG.traffic.list; b.g = this.replayG; let go = this.st !== 'count'; L.length = 0; for (const v of g.traffic.list) L.push(Object.create(v)); const T0 = this.pend.length;
    this.pend.forEach((e, i) => { if (!go) { if (this.countAt(e.q) > 0) return; go = true; b.v = 5; } const back = (T0 - i) * T; for (const [j, v] of g.traffic.list.entries()) L[j].s = v.s - (v.path ? 0 : v.cur * v.dir * back); this.replayG.time = this.base.t + (e.q - this.ack) * T; for (const a of e.acts) this.doAct(b, a, false); this.own(b, e, false); }); b.g = real; ATK.forEach((k, i) => { b[k] = ph[i]; }); b.swung = sw; b.weapon = wp;
    if (was) { const e = this.err; e.s += was.s - b.s; e.x += was.x - b.x; e.y += was.y - b.yw; this.fix = Math.max(this.fix || 0, Math.abs(was.s - b.s) + Math.abs(was.x - b.x)); this.fixes = (this.fixes || 0) + 1; this.fixSum = (this.fixSum || 0) + Math.abs(was.s - b.s) + Math.abs(was.x - b.x); if (Math.abs(e.s) > 14 || Math.abs(e.x) > 5) this.err = { s: 0, x: 0, y: 0 }; if (this.prev) { this.prev.s += b.s - was.s; this.prev.x += b.x - was.x; this.prev.yw += b.yw - was.y; } } else { this.err = { s: 0, x: 0, y: 0 }; this.prev = null; } this.sim = { s: b.s, x: b.x, yw: b.yw };
  }
  where(b, d) { const u = b.net, t = this.g.track, s = u.s + u.v * d, g0 = t.y(u.s), W = t.w(s) + 1, m = t.med(s) + .42; let x = clamp(u.x + u.vx * d * (1 - d * .8), -Math.max(W, Math.abs(u.x)), Math.max(W, Math.abs(u.x))); if (m > .42 && u.yw < g0 + .5 && Math.abs(u.x) >= m - .1 && x * Math.sign(u.x) < m) x = m * Math.sign(u.x); return { s, x, h: Math.max(0, u.yw - g0) }; }
  theirs(b, u) {
    const g = this.g, was = b.riding && b.net ? { s: b.s, x: b.x, h: b.h_ || 0 } : null; this.common(b, u); b.stag = u.stag ? Math.max(b.stag, .25) : 0; if (u.duck) b.duckT = .12; b.inv = u.inv ? .3 : 0; if (b.power) b.power.left = u.power ? 1 : 0;
    if (u.atk) { if (!b[u.atk]) { for (const k of ATK) b[k] = 0; b[u.atk] = Math.max(.02, u.ph); b.swung = u.swung || b.swung; if (Math.abs(b.s - g.player.s) < 45) u.atk[0] === 'w' ? g.audio.swing(b.swung) : g.audio.whoosh(); } else if (Math.abs(b[u.atk] - u.ph) > .3) b[u.atk] = u.ph; }
    if (u.state === 'ride') { if (!b.riding) { if (b.pani?.state === 'eat') this.ate(b); b.state = 'ride'; b.lean = 0; b.off_ = null; } const w = this.where(b, this.ahead); b.off_ = was && Math.abs(was.s - w.s) < 16 ? { s: was.s - w.s, x: was.x - w.x, h: was.h - w.h } : { s: 0, x: 0, h: 0 }; }
    else if (b.riding && u.state !== 'eat') { b.v = u.v; b.fall('hit', .8); } // joined after the fall itself
  }
  other(b, dt) {
    const t = this.g.track, u = b.net; if (!u) { b.visual(dt); return; } b.timers(dt); b.strokes(dt); if (b.state === 'ride') { const w = this.where(b, this.ahead), o = b.off_ || (b.off_ = { s: 0, x: 0, h: 0 }), k = Math.exp(-8 * dt); o.s *= k; o.x *= k; o.h *= k; b.s = w.s + o.s; b.x = w.x + o.x; b.h_ = Math.max(0, w.h + o.h); b.yw = t.y(b.s) + b.h_; b.air = b.h_ > .12; b.v = u.v; b.vx = u.vx; b.steer = u.steer; b.off = Math.abs(b.x) > t.w(b.s); } else if (b.state === 'eat') b.pani.drive(dt); else { b.down(dt, t); this.pull(b, dt); } b.visual(dt);
  }
  // a fallen bike tumbles by itself on each screen but slides to rest where the server has it
  pull(b, dt) { const n = b.net, t = this.g.track; if (!n || b.state !== 'ragdoll' && b.state !== 'run' || n.state === 'ride') return; const k = Math.min(1, dt * 3), ds = (n.s - b.s) * k, dx = (n.x - b.x) * k, i = Math.min(t.n - 2, Math.round(b.s / 2)); b.s += ds; b.x += dx; b.bk.x += t.TX[i] * ds - t.TZ[i] * dx; b.bk.z += t.TZ[i] * ds + t.TX[i] * dx; }
  ate(b) { b.pani.state = 'done'; b.pani_ = 'eaten'; if (b === this.g.player) { const d = this.g.prog.d; d.stats.panipuri++; this.g.prog.save(); this.g.talk.later(.5, 'pani_after', b); } }
  rank(rows) { const g = this.g, p = g.player; if (p.finished) return; const me = rows.find(r => r[0] === p.id); if (!me) return; let n = 1; for (const r of rows) if (r[0] !== p.id && (r[9] & 32 || r[2] > me[2])) n++; g.pos = n; }
  board(rows) { this.rows = rows.map(([id, pen, fin, ko, reds]) => { const b = this.riders.get(id); if (b) { b.pen = pen; b.reds = reds; if (fin && !b.finished) b.finished = fin; b.ko_ = ko; } return { b, pen, fin, ko }; }).filter(r => r.b); }
  gone(b) { const g = this.g, i = g.bikers.indexOf(b); if (i >= 0) g.bikers.splice(i, 1); b.dispose(); b.pani?.dispose(); this.riders.delete(b.id); }
  event(e, batch) {
    const g = this.g, p = g.player, B = id => this.riders.get(id), b = B(e.b), a = B(e.a), o = B(e.o), near = q => q && Math.abs(q.s - p.s) < 70; switch (e.k) {
      case 'hit': if (!a || !o) return; o.hitT = .35; o.hitSide = e.side; o.contact = .4; o.lastHitBy = a; o.lastHitT = 3.2; if (o === p) this.struck = g.time; g.combat.feel({ a, o, side: e.side, kind: e.kind, w: e.w, broke: e.broke, stole: e.stole, down: batch.some(q => q.k === 'crash' && q.b === e.o) }); return;
      case 'miss': if (near(o)) g.audio.whoosh(1.3); return; case 'duck': if (near(o)) g.audio.whoosh(1.4); if (o === p) { g.talk.say('duck', o); g.addScore(40); } else if (a === p) this.ui.tick(`${o.name} ducked`); return;
      case 'crash': return b && this.crashed(b, e, B(e.by)); case 'near': if (b === p) { g.near++; g.addScore(75); g.talk.say('close', p); this.ui.tick('+75 near miss'); } return; case 'scrape': if (b && b !== p && near(b)) g.fx.sparks({ x: b.p.x, y: b.yw + .4, z: b.p.z }, 4); return;
      case 'red': if (b) { b.reds = (b.reds || 0) + 1; b.pen = (b.pen || 0) + e.sec; g.law.tell(b, e.sec); } return; case 'redcrash': if (b === p) g.toast('SIGNAL TODA, PHIR THOKA!', 'CRASH PENALTY: +5 SEC'); return; case 'obeyed': if (b === p) { p.obeyed = (p.obeyed || 0) + 1; g.addScore(150); this.ui.tick('+150 signal par ruke'); } return;
      case 'eat': if (b && b.pani && b.pani.state !== 'eat') { b.s = e.s; b.x = e.x; b.v = e.v; if (b === p) { this.hold = 0; this.sim = null; } b.pani.begin(); b.pani.t = this.ahead; } return; case 'power': if (b?.power) b.power.start(); return;
      case 'pickup': { const q = g.pickups.list[e.i]; if (q) q.back = e.t + ARM.respawn; if (b === p) g.gotWeapon(e.w); return; } case 'horn': if (b && b !== p && near(b)) g.audio.horn('scooter', clamp((b.x - p.x) / 8, -1, 1), .7); return; case 'wreck': if (b === p) g.toast('बाइक गई काम से!', 'Roadside mechanic at work: a few seconds lost'); return;
      case 'finish': if (!b) return; b.finished = e.time; if (b === p) { g.state = 'over'; g.overT = 0; g.pos = e.n; g.crossed = e.n; g.audio.fanfare(e.n <= 3); g.talk.say(e.n === 1 ? 'p_win' : 'p_ok', p); g.toast(`${this.ui.ord(e.n)} across the line!`, e.n === 1 ? 'Everyone else is behind you' : 'Waiting for the others'); } else this.ui.tick(`${b.name} finished ${this.ui.ord(e.n)}`); return; case 'gone': if (b) { this.ui.tick(`${b.name} left the race`); this.gone(b); } return;
    }
  }
  crashed(b, e, by) {
    const g = this.g, p = g.player, me = b === p; if (b.riding || b.state === 'eat') { b.v = e.v || b.v; if (me) { this.hold = 0; this.err = { s: 0, x: 0, y: 0 }; b.s = e.s; b.x = e.x; this.sim = null; b.visual(0); } b.fall(e.cause, clamp((e.v || 10) / 32, .5, 1.4)); } b.dead = e.out; g.fx.smoke(b.p, 10); g.fx.sparks({ x: b.p.x, y: b.yw + .4, z: b.p.z }, 12); if (Math.abs(b.s - p.s) < 70) g.audio.crash();
    if (me) { g.shake(1); g.combo = 0; if (by) g.toast(`${by.name} ne gira diya!`, 'Utho, baaki hai race'); else g.toast(`${p.name}, sambhal ke bhai!`, 'Gir gaye'); const w = g.talk.near(24); R() < .5 && w ? g.talk.say('p_crash', w, { rule: 'p_crash' }) : g.talk.say('p_crash', 'Raah chalta aadmi'); }
    else if (by === p) { g.ko++; g.combo++; g.comboT = 9; const n = 500 * Math.min(3, g.combo); g.addScore(n); g.shake(.4); g.talk.say('p_ko', p); g.toast(`${b.hi} ढेर!`, `${b.name} ${b.dead ? 'is out of the race' : 'knocked off'}  +${n}`); } else if (by && Math.abs(b.s - p.s) < 160) this.ui.tick(`${by.name} knocked off ${b.name}`);
  }
  /* ---------- traffic ---------- */
  addCar([id, k, i, dir, side, yaw]) { if (!KINDS.includes(k)) return; const tr = this.g.traffic; if (tr.list.some(v => v.id === id)) this.dropCar(id); const [m, u] = tr.body(k, i); m.visible = false; tr.list.push({ id, i, m, k, dir, side, yaw, s: 0, x: 0, v: 8, cur: 0, hw: u.hw, hl: u.hl, Wd: u.hw, L: u.hl, h: u.h, horn: hornOf(k), light: u.hl < 1.3, hk: 1, nudge: 0, tilt: 0, jolt: 0, stop: 0, off: null, net: null }); }
  dropCar(id) { const tr = this.g.traffic, i = tr.list.findIndex(v => v.id === id); if (i >= 0) tr.drop(i); }
  // where a vehicle is d seconds after its last update
  carAt(v, d) { const n = v.net; if (!n.path) { const r = 2.2 * Math.min(1, .15 + n.cur / 5) * d; return { s: n.s + n.cur * n.dir * d, x: n.x + clamp(n.tx - n.x, -r, r) }; } const k = n.cur * d; return { px: n.px - Math.sin(n.yw) * k, py: n.py, pz: n.pz - Math.cos(n.yw) * k, k }; }
  car(e) { const v = this.g.traffic.list.find(q => q.id === e[0]); if (!v) return; const f = e[4], path = !!(f & 16), was = v.net ? { s: v.s, x: v.x, px: v.m.position.x, py: v.m.position.y, pz: v.m.position.z, path: !!v.path } : null; v.net = { t: this.base.t, s: e[1] / 100, x: e[2] / 100, cur: e[3] / 100, tx: e[5] / 100, path, dir: path ? 0 : e[6] }; v.braking = !!(f & 1); v.stop = f & 2 ? 1 : 0; v.sig = f & 4 ? -1 : f & 8 ? 1 : 0; v.path = path ? true : null; if (path) { Object.assign(v.net, { px: e[6] / 100, py: e[7] / 100, pz: e[8] / 100, yw: e[9] / 1000 }); v.hw = e[10] / 100; v.hl = e[11] / 100; } else { v.dir = v.net.dir; v.side = v.dir > 0 && v.k !== 'cow' ? v.side : v.side; v.hw = v.Wd; v.hl = v.L; } const w = this.carAt(v, this.ahead); v.off = was && was.path === path ? path ? { px: was.px - w.px, py: was.py - w.py, pz: was.pz - w.pz } : { s: was.s - w.s, x: was.x - w.x } : path ? { px: 0, py: 0, pz: 0 } : { s: 0, x: 0 }; if (Math.abs(v.off.s || v.off.px || 0) > 9) for (const k in v.off) v.off[k] = 0; }
  cars(dt) {
    const g = this.g, tr = g.traffic, t = g.track, p = g.player, k = Math.exp(-7 * dt), q = {}; for (const v of tr.list) { const n = v.net; if (!n) continue; const d = clamp(this.base.t + this.ahead - n.t, 0, .6), w = this.carAt(v, d), o = v.off; for (const i in o) o[i] *= k; v.cur = n.cur; v.tilt *= Math.exp(-4 * dt); v.jolt = 0;
      if (n.path) { v.m.position.set(w.px + o.px, w.py + o.py, w.pz + o.pz); v.m.rotation.set(0, v.yw = v.yw === undefined ? n.yw : v.yw + Math.atan2(Math.sin(n.yw - v.yw), Math.cos(n.yw - v.yw)) * Math.min(1, dt * 10), v.tilt); const a = t.pos(n.s, 0, q).a, r = n.yw - a; v.s = n.s + Math.cos(r) * w.k; v.x = n.x - Math.sin(r) * w.k; } else { v.s = w.s + o.s; v.x = w.x + o.x; tr.place(v); }
      const ds = v.s - p.s; v.hk -= dt; if (v.hk <= 0 && Math.abs(ds) < 26 && R() < dt * (v.dir < 0 && Math.abs(v.x - p.x) < 2.5 && ds > 0 ? 3 : .16)) { v.hk = 2.5; g.audio.horn(v.horn, clamp((v.x - p.x) / 8, -1, 1), 1 - Math.abs(ds) / 34); } }
  }
}
export { WEAPONS };
