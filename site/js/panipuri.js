// The Bariatu Panipuri Centre: the cart and its people, the stop-and-eat sequence, and the short boost that follows.
import * as THREE from 'three';
import { Builder } from './build.js';
import { place } from './propkit.js';
import { toXZ } from './geo.js';
import { PANIPURI as C } from './tuning.js';
import { ridePose, walkPose, reach, UA, FA } from './riders.js';
import { clamp, lerp } from './config.js';
const OFF = 2.9, ease = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
/* ---------- the place ---------- */
// The route gives a latitude and longitude; the stall takes the nearest free stretch of the left-hand kerb.
export function placeThela(w) {
  const t = w.track, k = toXZ(w.def.thela.ll), s0 = t.project(k).s; for (let i = 0; i < 40; i++) { const s = s0 + (i & 1 ? 1 : -1) * Math.ceil(i / 2) * 4; if (w.free(s - 9, 20, -1) || w.isBridge(s) || w.arms.some(a => !a.up && a.side < 0 && Math.abs(a.s - s) < a.mouth + 9)) continue; w.reserved[-1].push([s - 9, s + 11]); const q = {}; for (let u = -7; u <= 9; u += 4) { t.pos(s + u, -(t.w(s) + 4.5), q); w.addBlock(q.x, q.z, 1.6); } return { s, side: -1 }; } return null;
}
// how far the paving at the stall lies above the road
const paved = (t, s) => !t.zones ? .03 : // the race server has no zones and draws nothing
  /market|mixed|station|mela/.test(t.zone(s).L) ? .16 : .03;
// The cart itself is modelled in art/prop_parts3.py (panipuri): the counter, pots, glass case and sign keep the places the eating animation below relies on.
export function drawThela(w, b, c) {
  const t = w.track, q = w.put(b, c.s, OFF, -1), p = (...a) => place(b, ...a); b.oy = q.y + paved(t, c.s);
  p('panipuri', 0, 0, 0, 0, 1, { hero: 1 }); for (const x of [-.74, .74]) for (const z of [-.44, .44]) p('cartwheel', x, 0, z, 0, 1, { hero: 1 });
  p('stool', -2.6, 0, 1.15, .4, 1, { a: 0x8f2f28 }); p('stool', -3.05, 0, .3, 1.1, 1, { a: 0x34557f }); p('stool', 2.35, 0, .75, 2, 1, { a: 0x8f2f28 }); p('drum', -1.5, 0, -.75, 0, .95, { a: 0x2f5f94 }); p('gascylinder', .55, 0, -.95, 1); p('crate_plastic', -2.35, 0, -.75, .1, 1, { a: 0x8f2f28 }); p('crate_plastic', -2.35, .29, -.75, -.05, 1, { a: 0x3f6f4f }); p('sack_open', 1.5, 0, -.85, 0, .85, { b: 0x8f7448 }); p('bench', 3.35, 0, -.35, .12); p('bucket', 1.05, 0, -.9, 0, .9, { a: 0x35608a });
  b.sign(0, 2.385, .335, 2.7, .53, 'm_panipuri');
  w.ob(c.s, -(t.w(c.s) + OFF), 1.15, 'stall'); w.lamps.push(t.pos(c.s, -(t.w(c.s) + 1.6), { h: 2.3 })); return q;
}
/* ---------- PanipuriBonusSystem ---------- */
export class PanipuriBonusSystem {
  constructor(g, p = g.player) { this.g = g; this.p = p; this.left = 0; this.used = 0; }
  get on() { return this.left > 0; } get top() { return this.on ? C.topSpeed : 1; } get acc() { return this.on ? C.acceleration : 1; } get combat() { return this.on ? C.combat : 1; } get stamina() { return this.on ? C.stamina : 1; }
  start() { this.left = C.duration; this.used++; const g = this.g; g.ev('power', { b: this.p }); if (this.p !== g.player) return; g.ui.toast('PANIPURI POWER ACTIVATED!', `${C.duration} seconds: quicker pickup, more speed, harder punches`); g.audio.power(); g.shake(.25); } // a second plate refills the timer, it never adds up
  update(dt) { if (this.left <= 0) return; this.left = Math.max(0, this.left - dt); if (!this.left && this.p === this.g.player) this.g.ui.tick('Panipuri Power khatam'); }
}
/* ---------- PanipuriInteractionSystem ---------- */
const VEN = { shirt: 0xe9e2d0, pants: 0x5a7a9a, kind: 'vendor' }, CUST = [[-1.25, 1.25, -.3, { shirt: 0x3a6fb5, pants: 0x2d3a52 }], [-1.78, .55, -1.2, { shirt: 0xc2267a, skirt: 0xc2267a, scarf: 0, pants: 0 }], [1.62, .45, -1.35, { shirt: 0xf2b80f, pants: 0x4a4238 }]];
export class PanipuriInteractionSystem {
  constructor(g, p = g.player) {
    this.g = g; this.p = p; this.c = g.world.thela; this.state = 'far'; this.t = 0; this.eaten = 0; this.j = new Float32Array(45); if (!this.c || g.mode === 'time') { this.c = this.c && { ...this.c, idle: true }; } if (!this.c) return;
    const t = g.track, q = this.q = t.pos(this.c.s, -(t.w(this.c.s) + OFF), {}); q.y += paved(t, this.c.s); this.base = new THREE.Matrix4().makeRotationY(q.a + Math.PI / 2).setPosition(q.x, q.y, q.z);
    if (g.headless || p !== g.player) return; const b = new Builder(200); b.quad([.50, 0, .34], [1.06, 0, .34], [1.06, .58, .34], [.50, .58, .34]); b.quad([1.06, 0, .34], [1.06, 0, -.40], [1.06, .58, -.40], [1.06, .58, .34]); b.quad([.50, 0, -.40], [.50, 0, .34], [.50, .58, .34], [.50, .58, -.40]); this.glass = new THREE.Mesh(b.geometry(), new THREE.MeshStandardMaterial({ color: 0xcfe3e8, transparent: true, opacity: .20, roughness: .06, metalness: 0, side: THREE.DoubleSide, depthWrite: false })); this.glass.matrixAutoUpdate = false; this.glass.matrix.copy(this.base).multiply(new THREE.Matrix4().makeTranslation(0, 1.105, 0)); this.glass.renderOrder = 5; g.scene.add(this.glass);
  }
  dispose() { if (this.glass) { this.g.scene.remove(this.glass); this.glass.geometry.dispose(); this.glass.material.dispose(); } }
  get active() { return this.state === 'eat'; }
  get dist() { return this.c.s - this.p.s; }
  get canStop() { const p = this.p, d = this.dist; return p.riding && d < C.reach[0] && d > -C.reach[1]; }
  // Yes, at any point after the offer appears: the bike slows down and pulls in by itself
  press() {
    if (this.state !== 'offer' || this.armed) return false; this.armed = true; if (this.p === this.g.player && !this.g.headless) this.g.audio.pick(); return true;
  }
  // No, also as a change of mind while still slowing down
  skip() { if (this.state !== 'offer') return; this.state = 'skipped'; this.armed = false; this.p.pani_ = 'skipped'; if (!this.g.headless) this.g.talk.say('pani_skip', this.p); }
  // throttle, brake and steering on the way in; the rider's own steering still counts, to get round traffic
  guide(inp) {
    const p = this.p, d = this.dist, W = this.g.track.w(p.s), want = Math.sqrt(100 + 44 * Math.max(0, d - 26)); return { gas: p.v > want - 1 ? 0 : p.v < 9 ? 1 : inp.gas, brake: p.v > want ? clamp((p.v - want) / 3, .3, 2) : 0, steer: inp.steer || (d < 110 ? clamp((-W * .7 - p.x) * .4 - p.vx * .08, -.8, .8) : 0) };
  }
  begin() {
    const g = this.g, p = this.p, t = g.track; this.state = 'eat'; this.armed = false; this.yaw = undefined; this.mine = !g.headless && p === g.player; this.t = 0; this.eaten = 0; this.from = { s: p.s, x: p.x, v: Math.max(p.v, 1) }; this.park = { s: this.c.s + 3.3, x: -(t.w(this.c.s + 3.3) + .45) }; const d = Math.hypot(this.park.s - p.s, this.park.x - p.x); this.pull = clamp(1.6 * d / (p.v + 5) + .4, 1.1, 2.6); this.T = [this.pull, C.dismount, C.prepare, C.puris * C.perPuri, C.remount].reduce((a, v) => [...a, v + (a[a.length - 1] || 0)], []); p.state = 'eat'; p.pL = p.pR = p.kL = p.kR = p.wL = p.wR = 0; this.startClock = g.clock; g.ev('eat', { b: p, s: +this.from.s.toFixed(2), x: +this.from.x.toFixed(2), v: +this.from.v.toFixed(2) }); if (this.mine) g.talk.say('pani_call', 'Panipuri wale bhaiya'); this.said = {};
  }
  once(k, f) { if (!this.said[k]) { this.said[k] = 1; f(); } }
  // player's rider and bike during the stop; everybody else keeps racing
  drive(dt) {
    const g = this.g, p = this.p, t = g.track, [a, b, c, d, e] = this.T, F = this.from; this.t += dt; const u = this.t, V = 'Panipuri wale bhaiya';
    if (u < a) { const k = u / a, m = F.v * a, D = this.park.s - F.s, h = clamp(m, 0, D > 0 ? 2.6 * D : 1), k2 = k * k, k3 = k2 * k, s = F.s + (k3 - 2 * k2 + k) * h + (3 * k2 - 2 * k3) * D; p.v = Math.max(0, (s - p.s) / Math.max(dt, .001)); p.s = s; p.x = lerp(F.x, this.park.x, ease(k)); }
    else { p.v = 0; p.vx = 0; p.s = this.park.s; p.x = this.park.x; }
    if (this.mine && u > a + .3) this.once('ask', () => g.talk.say('pani_ask', V, { force: true })); if (this.mine && u > b + .9) this.once('me', () => g.talk.say('pani_me', p, { force: true })); if (this.mine && u > c + C.perPuri * 3.2) this.once('more', () => g.talk.say('pani_more', V, { force: true }));
    const n = clamp(Math.floor((u - c) / C.perPuri + .35), 0, C.puris); if (n > this.eaten) { this.eaten = n; if (this.mine) g.audio.crunch(); }
    if (u >= e) { if (g.net) return; this.state = 'done'; p.state = 'ride'; p.s = this.park.s + .4; p.x = -(t.w(p.s) - .7); p.v = 4; p.vx = 0; p.inv = 1.6; p.yw = t.y(p.s); p.lean = 0; p.vy = 0; p.hp = Math.min(100, p.hp + 25); this.cost = g.clock - this.startClock; p.pani_ = 'eaten'; p.power.start(); if (this.mine) { g.prog.d.stats.panipuri++; g.prog.save(); g.talk.later(.5, 'pani_after', p); } }
  }
  update(dt) {
    if (!this.c || this.c.idle) return; const g = this.g, d = this.dist; if (this.state === 'far' && d < C.promptAt && d > 0 && this.p.riding) { this.state = 'offer'; if (!g.headless) g.talk.say('pani_call', 'Panipuri wale bhaiya', { far: true }); } else if (this.state === 'offer' && d < -C.reach[1] - 3) this.skip(); if (this.armed && this.canStop && this.p.v <= C.maxSpeed && !g.net) this.begin(); /* online, the server says when */
  }
  // pose of the rider on foot, in cart space: walks from the bike to the counter, eats, walks back
  pose(p, mat, ride) {
    const [a, b, c, d, e] = this.T, u = this.t, out = p.j, tmp = this.tmp || (this.tmp = new Float32Array(45)), M = this.M || (this.M = new THREE.Matrix4()), L = this.L || (this.L = new THREE.Matrix4()); ride(tmp); if (u < a) { out.set(tmp); return; }
    const inv = this.I || (this.I = new THREE.Matrix4().copy(this.base).invert()), v = new THREE.Vector3(p.p.x, p.p.y, p.p.z).applyMatrix4(inv), bx = v.x, bz = v.z, st = { x: .28, z: 1.10 }; const back = u >= d, k = back ? 1 - clamp((u - d) / (e - d), 0, 1) : clamp((u - a) / (b - a), 0, 1); const w = ease((k - .32) / .68), sx = bx + (st.x > bx ? .75 : -.75), x = lerp(sx, st.x, w), z = lerp(bz, st.z, w), dirX = (st.x - sx) * (back ? -1 : 1), dirZ = (st.z - bz) * (back ? -1 : 1), walking = w > .02 && w < .98; const yaw = walking ? Math.atan2(-dirX, -dirZ) : w >= .98 ? .62 : Math.atan2(-dirX, -dirZ);
    this.yaw = this.yaw === undefined ? yaw : this.yaw + Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw)) * .16; M.copy(this.base).multiply(L.makeRotationY(this.yaw).setPosition(x, -.02, z)); walkPose(u * 9, false, M, out, !walking); if (!walking && w >= .98) eatPose(M, out, u >= c ? ((u - c) / C.perPuri) % 1 : -1, u); const on = ease(k / .32); if (on < 1) for (let i = 0; i < 45; i++) out[i] = lerp(tmp[i], out[i], on);
  }
  // vendor and customers, drawn with the same limbs as everyone else
  draw(limbs, time) {
    if (!this.c) return; const g = this.g, d = Math.abs(this.c.s - g.player.s); this.glass.visible = d < 240; if (d > 190) return; const M = this.Mv || (this.Mv = new THREE.Matrix4()), L = this.Lv || (this.Lv = new THREE.Matrix4()), j = this.j;
    M.copy(this.base).multiply(L.makeRotationY(Math.PI).setPosition(.02, 0, -.98)); walkPose(time * 2.2, false, M, j, true); { const u = time * (this.active ? 1.5 : .8), k = u % 1, dip = Math.sin(Math.min(1, k * 2) * Math.PI), give = Math.sin(clamp(k * 2 - 1, 0, 1) * Math.PI); this.hand(M, j, 6, .30 - .15 * give, 1.24 - .12 * dip + .06 * give, -.52 - .32 * give); this.hand(M, j, 3, -.22, 1.22 + .03 * Math.sin(u * 9), -.50); } limbs.person(j, VEN);
    CUST.forEach(([x, z, yaw, look], i) => { M.copy(this.base).multiply(L.makeRotationY(yaw).setPosition(x, 0, z)); walkPose(time * 1.6 + i * 2, false, M, j, true); eatPose(M, j, (time * .42 + i * .37) % 1.9, time + i); limbs.person(j, look); });
  }
  hand(M, j, a, x, y, z) { const v = this.hv || (this.hv = new THREE.Vector3()), h = this.hh || (this.hh = new THREE.Vector3()); v.set(x, y, z).applyMatrix4(M); h.set(a === 3 ? -.6 : .6, -1, .2).transformDirection(M); reach(j, a, v.x, v.y, v.z, UA, FA, h.x, h.y, h.z); }
  // camera beside the cart while eating
  view(cp, cl) { const t = this.g.track, c = this.c, W = t.w(c.s), port = this.g.cam.aspect < .85, q = t.pos(c.s - (port ? 2.8 : 2.5), -(W - (port ? 2.9 : 1.5)), {}), l = t.pos(c.s + (port ? .35 : .55), -(W + 2.1), {}); cp.set(q.x, q.y + 1.85, q.z); cl.set(l.x, l.y + (port ? 1.1 : 1.22), l.z); }
}
// one hand holds the leaf plate, the other goes counter -> pot -> mouth
const V = new THREE.Vector3(), H = new THREE.Vector3();
function eatPose(M, j, k, t) {
  const put = (a, x, y, z) => { V.set(x, y, z).applyMatrix4(M); H.set(a === 3 ? -.7 : .7, -1, .15).transformDirection(M); reach(j, a, V.x, V.y, V.z, UA, FA, H.x, H.y, H.z); }; put(3, -.10, 1.16, -.34); if (k < 0 || k > 1) { put(6, .20, 1.12, -.34); return; }
  const up = ease(k / .34) * (1 - ease((k - .62) / .30)); put(6, lerp(.20, .03, up), lerp(1.12, 1.545, up), lerp(-.38, -.155, up)); const tip = up * .07; V.set(0, tip * .5, tip).transformDirection(M); if (up > .5) { j[6] += V.x * .02; j[7] += .015; j[8] += V.z * .02; }
}
