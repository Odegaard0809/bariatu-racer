// The puja crowd on the road itself: hundreds of people walking to and from the pandal, with one narrow winding gap to ride through.
import * as THREE from 'three';
import { cityMaterial, S } from './surface.js';
import { Builder } from './build.js';
import { clamp, rng } from './config.js';
const CLOTH = [0xc23a2e, 0xd9a32a, 0x2f7d52, 0xb0306a, 0x35588c, 0xe4dccb, 0x7a3f86, 0xd97a2a, 0xe8e2d4, 0x8c2a34, 0x9fb7cf, 0x2b2b33], PANTS = [0x2d3a52, 0x2a2622, 0xcfc6b4, 0x4a4238, 0x39424c];
const mk = f => { const b = new Builder(900); f(b); return b.geometry(); }, TAU = Math.PI * 2;
const skin = (b, rows, col, n = 8) => b.loft(rows.map(([y, w, d, z = 0]) => { const q = []; for (let j = 0; j < n; j++) { const a = j / n * TAU; q.push([Math.cos(a) * w, y, z - Math.sin(a) * d]); } return q; }), col, { flip: true });
const GEO = () => ({
  top: mk(b => { b.mat(S.FABRIC); skin(b, [[.80, .165, .115], [1.08, .165, .112], [1.36, .205, .112], [1.44, .12, .08], [1.49, .06, .055]], 0xffffff); for (const s of [-1, 1]) b.tube([s * .205, 1.37, 0], [s * .245, 1.10, .02], .050, 0xffffff, .042, 5); }),
  bare: mk(b => { b.mat(S.SKIN); for (const s of [-1, 1]) b.tube([s * .245, 1.11, .02], [s * .235, .86, -.07], .034, 0x80502f, .028, 5); b.ball(0, 1.60, -.012, .088, .122, .10, 0x80502f, 8, 6); b.ball(0, 1.645, .018, .096, .10, .106, 0x14100e, 8, 6); }),
  leg: mk(b => { b.mat(S.FABRIC); b.tube([0, 0, 0], [0, -.74, 0], .080, 0xffffff, .055, 6); b.mat(S.SKIN); b.ball(0, -.79, -.05, .045, .04, .115, 0x2a1f18, 6, 4); }),
  pallu: mk(b => { b.mat(S.FABRIC); skin(b, [[.86, .172, .120], [.98, .172, .122]], 0xffffff); for (const z of [-1, 1]) b.quad([-.19, .92, z * .125], [-.07, .90, z * .127], [.21, 1.40, z * .118], [.10, 1.46, z * .100], 0xffffff), b.quad([.10, 1.46, z * .100], [.21, 1.40, z * .118], [-.07, .90, z * .127], [-.19, .92, z * .125], 0xffffff); b.tube([.16, 1.42, .10], [.19, .62, .17], .075, 0xffffff, .10, 5); b.mat(S.SKIN); b.tube([0, 1.62, .11], [.01, 1.22, .15], .035, 0x14100e, .018, 5); }),
  skirt: mk(b => { b.mat(S.FABRIC); skin(b, [[.03, .235, .20], [.45, .20, .165], [.86, .165, .125]], 0xffffff, 10); })
});
export class Mob {
  constructor(g) {
    this.g = g; this.z = g.world.puja; this.r = rng(1967); this.list = []; const n = this.max = { low: 520, medium: 900, high: 1200, ultra: 1500 }[g.q.small ? (g.q.post ? 'medium' : 'low') : g.q.far > 600 ? 'ultra' : 'high'];
    this.mat = cityMaterial(null, { object: true, small: true }); const G = GEO(); this.m = {}; for (const k in G) { const m = this.m[k] = new THREE.InstancedMesh(G[k], this.mat, k === 'leg' ? n * 2 : n); m.frustumCulled = false; m.count = 0; m.setColorAt(0, new THREE.Color(1, 1, 1)); g.scene.add(m); }
    this.a = this.z.a - 70; this.b = this.z.b + 60; this.head = null; this.talkT = 0; this.horn = -1.6; this.view = g.q.far < 350 ? 95 : 125; this.density = n / this.view;
  }
  // how full the road is here, 0..1: it builds from the first gate and peaks in front of the pandal
  full(s) { if (s < this.a || s > this.b) return 0; const e = clamp((s - this.a) / 90, 0, 1) * clamp((this.b - s) / 50, 0, 1); return e * (.62 + .38 * clamp(1 - (Math.abs(s - this.z.ps) - 90) / 170, 0, 1)); }
  // the gap people leave: its middle wanders from side to side, and it narrows near the pandal
  mid(s) { const W = this.g.track.w(s); return (Math.sin(s * .031) * .62 + Math.sin(s * .0137 + 1.3) * .38) * (W - 3.2); }
  half(s) { return 1.95 - .72 * this.full(s) + .28 * Math.sin(s * .083); }
  add(s) {
    const r = this.r, fem = r() < .48, kid = r() < .13, cross = r() < .07; const p = { s, side: r() < .5 ? -1 : 1, f: r() ** 1.15, rk: r(), dir: r() < .62 ? 1 : -1, v: r() < .16 ? 0 : r.r(.45, 1.15), ph: r.r(0, 6), h: kid ? r.r(.62, .8) : r.r(.9, 1.07), fem, c: r.pick(CLOTH), d: r.pick(CLOTH), l: fem && r() < .7 ? 0 : r.pick(PANTS), cross, ct: r.r(1, 9), push: 0, x: null, yaw: 0 };
    if (!p.l) p.l = p.c; this.list.push(p); return p;
  }
  update(dt) {
    const g = this.g, P = g.player, t = g.track, L = this.list, A = this.view; this.horn = Math.max(-1.6, this.horn - dt); this.talkT -= dt;
    if (P.s + A < this.a || P.s - 20 > this.b) { L.length = 0; this.head = null; return; }
    // keep the road ahead filled
    if (this.head === null || this.head < P.s - 20) this.head = Math.max(this.a, P.s - 12); while (this.head < Math.min(this.b, P.s + A)) { const u = this.head, k = this.density * this.full(u); for (let c = Math.floor(k) + (this.r() < k % 1 ? 1 : 0); c > 0 && L.length < this.max; c--) this.add(u + this.r()); this.head++; }
    let drag = 0; const near = [...g.bikers.filter(b => b.riding && Math.abs(b.s - P.s) < A)]; for (const b of near) b.mobN = 0;
    for (let i = L.length - 1; i >= 0; i--) {
      const p = L[i]; if (p.s < P.s - 14 || p.s > P.s + A + 12 || p.s > this.b + 6) { L.splice(i, 1); continue; }
      const W = t.w(p.s), m = this.mid(p.s), h = this.half(p.s); p.ct -= dt; if (p.cross && p.ct <= 0) { p.ct = this.r.r(9, 20); p.side = -p.side; }
      const edge = p.side * (W + .1), from = m + p.side * h, room = Math.max(.5, (edge - from) * p.side), want = from + p.side * room * p.f; if (p.x === null) p.x = want;
      // give way to bikes: step aside, quicker for the horn, never under a wheel
      let flee = 0, still = p.v === 0; for (const b of near) { const d = p.s - b.s, dx = p.x - b.x, ax = Math.abs(dx), ho = b === P && this.horn > 0; if (d > -1.1 && d < 2.2 + b.v * (ho ? .75 : .38) && ax < (ho ? 1.5 : .95)) { flee = (dx || (p.side)) > 0 ? 1 : -1; if (Math.abs(p.x + flee * .5) > W + 1.6) flee = -flee; if (d < 2 + b.v * .3 && ax < .85) b.mobN++; if (d < 1.4 && ax < .6) p.x = b.x + flee * .6; } }
      for (const v of g.traffic.list) { const d = p.s - v.s; if (Math.abs(d) < v.hl + 2.2 && Math.abs(p.x - v.x) < v.hw + .5) flee = p.x > v.x ? 1 : -1; }
      let vx = 0; if (flee) { vx = flee * (this.horn > 0 ? 4.6 : 3.6); p.push = 1.1; } else if ((p.push -= dt) <= 0) vx = clamp((want - p.x) * 1.4, -1.25, 1.25); p.x += vx * dt; const vs = still || flee ? 0 : p.v * p.dir; p.s += vs * dt; p.go = Math.hypot(vx, vs); const yaw = p.go > .12 ? Math.atan2(-vx, vs) : p.dir > 0 ? -p.side * .35 : p.side * 1.9 + Math.PI; let dy = (yaw - p.yaw) % TAU; if (dy > Math.PI) dy -= TAU; if (dy < -Math.PI) dy += TAU; p.yaw += dy * Math.min(1, dt * 7); p.ph += p.go * dt * 5.2;
    }
    // people in the way cost speed: about 60 km/h is the most the gap allows, 15 to 20 in the thick of it, for everyone
    for (const b of near) { const k = this.full(b.s + 4); if (k <= 0) continue; b.jam = (b.jam || 0) + (b.mobN - (b.jam || 0)) * Math.min(1, dt * 5); const lim = Math.max(4.8, 41 - 24 * Math.min(1, k * 1.5) - b.jam * 5); if (b.v > lim) { b.v = Math.max(lim, b.v - (17 + b.jam * 3) * dt); if (b === P && b.jam > .8 && b.v > 6 && this.talkT <= 0) { this.talkT = 5; g.audio.thud(.35); g.shake(.12); g.talk.say('mob', 'Bheed'); } } }
  }
  draw() {
    let dim = 1; const g = this.g, cam = g.cam.position, t = g.track, P = g.player, q = {}, m = this.m, M = this.M || (this.M = new THREE.Matrix4()), B = this.B || (this.B = new THREE.Matrix4()), Sx = this.S || (this.S = new THREE.Vector3()), C = this.C || (this.C = new THREE.Color()); for (const k in m) m[k].count = 0; const put = (o, c) => { o.setMatrixAt(o.count, M); o.setColorAt(o.count++, C.setHex(c).multiplyScalar(dim)); };
    for (const p of this.list) { if (p.x === null) continue; const fade = clamp((P.s + this.view * (.42 + .58 * p.rk) + 6 - p.s) / 10, 0, 1); if (fade <= 0) continue; const ds = p.s - P.s, dx = Math.abs(p.x - P.x); if (ds < -.6 && ds > -9 && dx < .75 + (-ds) * .16) continue; /* keep the view of the bike clear */ t.pos(p.s, p.x, q); if ((q.x - cam.x) ** 2 + (q.z - cam.z) ** 2 < 5) continue; dim = ds > 0 && ds < 46 && dx < 1.4 + ds * .26 ? .2 + .0174 * ds : 1; /* the headlamp would burn them white */ const w = Math.min(1, p.go || 0), bob = Math.abs(Math.sin(p.ph)) * .025 * w, h = p.h * (.4 + .6 * fade); B.makeRotationY(q.a + p.yaw); B.scale(Sx.set(h, h, h)); B.setPosition(q.x, q.y + (Math.abs(p.x) > t.w(p.s) + .1 ? .14 : .02) + bob, q.z); M.copy(B); put(m.top, p.c); put(m.bare, 0xffffff);
      if (p.fem) { put(m.skirt, p.l); put(m.pallu, p.d); } else for (const s of [-1, 1]) { const a = Math.sin(p.ph) * s * .52 * w; M.makeRotationX(a).setPosition(s * .085, .83, 0).premultiply(B); put(m.leg, p.l); } }
    for (const k in m) { m[k].visible = m[k].count > 0; m[k].instanceMatrix.needsUpdate = true; m[k].instanceColor.needsUpdate = true; }
  }
  dispose() { for (const k in this.m) { this.g.scene.remove(this.m[k]); this.m[k].geometry.dispose(); this.m[k].dispose(); } this.mat.dispose(); }
}
