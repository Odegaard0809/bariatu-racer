// Working traffic signals: where they stand, what they show, who crosses on their red, and who gets penalised.
import * as THREE from 'three';
import { S } from './surface.js';
import { SIGNAL, SIGNAL_MANNERS } from './tuning.js';
import { clamp, rng, humans, isHuman } from './config.js';
const CYCLE = SIGNAL.green + SIGNAL.yellow + SIGNAL.red;
/* ---------- where: real chowks, with the junction centred on the side road that meets there ---------- */
export function signalSites(w) {
  const t = w.track, d = w.def; if (d.hwy || d.puja) return []; // no signals on the ring road; the puja stretch is closed to traffic
  return w.chowks.map((c, n) => {
    if (!c.key || c.up || !(SIGNAL.reported.includes(c.key) || SIGNAL.added.includes(c.key))) return null; const isl = t.islands.find(g => Math.abs(g.s - c.s) < 12);
    const arms = w.arms.filter(a => !a.up && Math.abs(a.s - c.s) < 46).sort((a, b) => b.cls - a.cls || Math.abs(a.s - c.s) - Math.abs(b.s - c.s)), main = arms[0]; if (!main) return null;
    const s = isl ? isl.s : Math.abs(main.s - c.s) > 10 ? main.s : c.s, off = isl ? isl.r + 14.5 : 11.5; if (s - off < 20 || s + off > t.len - 20) return null;
    return { n, key: c.key, en: c.en, hi: c.hi, s, off, isl, arms: arms.filter(a => Math.abs(a.s - s) < off + 2), line: s - off, race: s - off > t.start + 70 && s < t.finish - 25 };
  }).filter(Boolean);
}
// local x runs from the kerb pole towards the middle of the road; the lamps face whoever is arriving
const HEADS = W => [[Math.min(W * .62, 6.4), 4.75, 1.5], [0, 2.75, 1.0]];
function pole(b, W, o) {
  const [far] = HEADS(W); b.mat(S.METAL); if (o.far) { b.cyl(0, 0, 0, .15, .11, 6.5, 12, 0x8b8f92); for (let i = 0; i < 6; i++) b.cyl(0, .2 + i * .3, 0, .158, .158, .15, 12, i & 1 ? 0x1b1b1b : 0xc99a22); b.tube([0, 6.25, 0], [far[0] + .5, 6.6, 0], .075, 0x8b8f92, .055, 8); b.tube([0, 5.3, 0], [1.5, 6.33, 0], .035, 0x8b8f92, .035, 6); head(b, far[0], far[1], far[2], true); }
  else { b.cyl(0, 0, 0, .1, .08, 4.3, 10, 0x8b8f92); for (let i = 0; i < 5; i++) b.cyl(0, .2 + i * .25, 0, .106, .106, .125, 10, i & 1 ? 0x1b1b1b : 0xc99a22); head(b, 0, 2.75, 1); b.box(0, 1.75, .1, .3, .62, .16, 0x161719); for (const y of [2.2, 1.92]) b.tube([0, y + .1, .17], [0, y + .08, .32], .1, 0x161719, .1, 8); }
  b.mat(S.PLASTER);
}
function head(b, x, y, k, back) { const h = 1.15 * k; if (back) b.box(x, y - .12, .06, .64 * k, h + .26, .03, 0x0d0e0f); b.box(x, y, .15, .40 * k, h, .2, 0x17181a); b.tube([x, y + h, .1], [x, y + h + .75, 0], .03, 0x8b8f92, .03, 6); for (let i = 0; i < 3; i++) b.tube([x, y + (.95 - i * .37 + .13) * k, .24], [x, y + (.95 - i * .37 + .10) * k, .24 + .24 * k], .15 * k, 0x17181a, .15 * k, 10); if (back) { b.box(x + .72 * k, y + .32 * k, .13, .66, .62, .16, 0x17181a); b.box(x + .36 * k, y + .55 * k, .12, .3, .06, .05, 0x8b8f92); } }
export function drawSite(w, b, c) {
  const t = w.track, q = {}, W = t.w(c.s);
  for (const d of [1, -1]) { // d = direction of the traffic this approach serves
    const L = c.s - d * c.off, V = t.w(L); for (let x = -V + .5; x < V - .4; x += 1.1) if (d * x < -.3 || !t.med(L + d * 3)) w.dq(L + d * 1.2, L + d * 4.2, x, x + .6, 0xd8d4c4); // zebra
    w.dq(L - .28, L + .28, d > 0 ? -V + .3 : .35, d > 0 ? -.35 : V - .3, 0xeeeade); // stop line
    for (const far of [true, false]) { const s = far ? c.s + d * (c.off - .4) : L - d * .2, v = t.w(s) + .95; t.pos(s, -d * v, q); b.at(q.x, q.y + .1, q.z, q.a + (d > 0 ? 0 : Math.PI)); pole(b, v, { far }); w.ob(s, -d * v, .28, 'pole'); }
  }
}
/* ---------- TrafficSignalSystem: phases, lamps, countdown, cross traffic ---------- */
export class TrafficSignalSystem {
  constructor(g) {
    this.g = g; const w = g.world, t = g.track, r = this.r = rng(Date.now() & 0xfffff); this.list = (w.sites || []).map((c, id) => ({ ...c, id, ph: r.r(0, CYCLE), st: '', no: 0, paths: c.paths || null, tm: [0, 0] })); this.heads = []; if (g.headless) { this.tick(true); return; } const q = {}, M = new THREE.Matrix4();
    for (const c of this.list) for (const d of [1, -1]) for (const far of [true, false]) { const s = far ? c.s + d * (c.off - .4) : c.s - d * c.off - d * .2, v = t.w(s) + .95; t.pos(s, -d * v, q); const a = q.a + (d > 0 ? 0 : Math.PI), H = HEADS(v)[far ? 0 : 1]; this.heads.push({ c, m: M.makeRotationY(a).setPosition(q.x, q.y + .1, q.z).clone(), x: H[0], y: H[1], k: H[2], far, d }); }
    const n = Math.max(1, this.heads.length), basic = o => new THREE.MeshBasicMaterial({ toneMapped: false, ...o }), cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d'), gr = x.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, '#fff'); gr.addColorStop(.25, '#777'); gr.addColorStop(1, '#000'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    const I = (geo, mat, k) => { const m = new THREE.InstancedMesh(geo, mat, k); m.frustumCulled = false; m.setColorAt(0, new THREE.Color(1, 1, 1)); g.scene.add(m); return m; }; this.lamp = I(new THREE.CircleGeometry(1, 20), basic(), n * 5); this.glow = I(new THREE.PlaneGeometry(2, 2), basic({ map: new THREE.CanvasTexture(cv), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }), n);
    this.count = []; for (const c of this.list) { const k = document.createElement('canvas'); k.width = 64; k.height = 60; const tx = new THREE.CanvasTexture(k); tx.colorSpace = THREE.SRGBColorSpace; const mt = basic({ map: tx }); c.cv = k; c.tx = tx; for (const h of this.heads) if (h.c === c && h.far) { const m = new THREE.Mesh(new THREE.PlaneGeometry(.58, .54), mt); m.matrixAutoUpdate = false; m.matrix.copy(h.m).multiply(new THREE.Matrix4().makeTranslation(h.x + .72 * h.k, h.y + .32 * h.k + .31, .222)); m.frustumCulled = false; g.scene.add(m); this.count.push(m); } }
    this.tick(true);
  }
  dispose() { for (const m of [this.lamp, this.glow]) { this.g.scene.remove(m); m.geometry.dispose(); m.material.map?.dispose(); m.material.dispose(); m.dispose(); } for (const m of this.count) { this.g.scene.remove(m); m.geometry.dispose(); m.material.map.dispose(); m.material.dispose(); } }
  // state of one signal at the current moment
  tick(first) { for (const c of this.list) { const all = this.g.time + c.ph, u = all % CYCLE, st = u < SIGNAL.green ? 'green' : u < SIGNAL.green + SIGNAL.yellow ? 'yellow' : 'red'; c.no = Math.floor(all / CYCLE); c.left = st === 'green' ? SIGNAL.green - u : st === 'yellow' ? SIGNAL.green + SIGNAL.yellow - u : CYCLE - u; c.since = u - (st === 'green' ? 0 : st === 'yellow' ? SIGNAL.green : SIGNAL.green + SIGNAL.yellow); if (st !== c.st) { c.st = st; if (!first) this.onChange?.(c); } } }
  next(s, far = 1e9) { let b = null; for (const c of this.list) if (c.race && c.line > s && c.line - s < far && (!b || c.line < b.line)) b = c; return b; }
  update(dt) {
    this.tick(); const g = this.g, H = humans(g); if (g.net) return; for (const c of this.list) { if (!c.race || !H.some(P => c.s - P.s < 270 && c.s - P.s > -70)) continue; c.paths || (c.paths = this.paths(c)); if (!c.paths.length) continue;
      // traffic keeps arriving on the side roads; it queues while the main road has green
      c.wait = (c.wait ?? .5) - dt; if (c.wait <= 0) { c.wait = this.r.r(1.1, 2.6); const p = this.r.pick(c.paths), mine = g.traffic.list.filter(v => v.path && v.path.arm === p.arm); if (mine.length < 5 && !mine.some(v => v.u < v.L + 6.5)) g.traffic.spawnPath(p, this.r.pick(['auto', 'auto', 'erick', 'car', 'car', 'scooter', 'scooter', 'cycle']), c); } }
  }
  // world-space routes a vehicle can take out of a side road: straight over, or across and away along the main road
  paths(c) {
    const t = this.g.track, w = this.g.world, out = [], fly = t.zone(c.s).fly, P = (s, x) => { const q = t.pos(s, x, {}); return [q.x, q.z]; };
    for (const a of c.arms) { const sd = a.side, cs = c.isl ? Math.min(a.s, c.s - c.isl.r - 3.6) : fly ? a.s - 9 : a.s, W = t.w(cs), inn = []; let l = 0; for (let i = 0; i < a.pts.length && l < 36; i++) { const p = a.pts[i]; if (i) l += Math.hypot(p[0] - a.pts[i - 1][0], p[1] - a.pts[i - 1][1]); inn.unshift(p); } if (l < 9) continue; const go = [];
      const o = c.isl ? null : c.arms.find(b => b.side !== sd && Math.abs(b.s - a.s) < 20); if (o) { const tail = []; let k = 0; for (let i = 0; i < o.pts.length && k < 34; i++) { if (i) k += Math.hypot(o.pts[i][0] - o.pts[i - 1][0], o.pts[i][1] - o.pts[i - 1][1]); tail.push(o.pts[i]); } go.push({ pts: [...inn, P(cs, sd * W * .5), P((cs + o.s) / 2, 0), P(o.s, -sd * W * .6), ...tail], exit: 0 }); }
      { const d = sd, e = [[2, .5], [4, .05], [8, -.32], [14, -.48], [24, -.5], [44, -.5]].map(([u, x]) => { const s = cs + d * u; return P(s, sd * t.w(s) * x); }); if (cs + d * 46 > 20 && cs + d * 46 < t.len - 20) go.push({ pts: [...inn, ...e], exit: d }); }
      for (const p of go) { const f = this.bake(p, a, sd); if (f) out.push(f); } }
    return out;
  }
  bake(p, arm, sd) {
    const t = this.g.track, w = this.g.world; let q = p.pts; const len = a => a.reduce((s, v, i) => i ? s + Math.hypot(v[0] - a[i - 1][0], v[1] - a[i - 1][1]) : 0, 0), re = (a, st) => { const o = [a[0]]; let need = st; for (let i = 1; i < a.length; i++) { let [x, z] = a[i - 1]; const [X, Z] = a[i]; let l = Math.hypot(X - x, Z - z); while (l >= need) { const k = need / l; x += (X - x) * k; z += (Z - z) * k; o.push([x, z]); l -= need; need = st; } need -= l; } return o; };
    q = re(q, 1.5); for (let k = 0; k < 6; k++) q = q.map((v, i) => i && i < q.length - 1 ? [(q[i - 1][0] + v[0] * 2 + q[i + 1][0]) / 4, (q[i - 1][1] + v[1] * 2 + q[i + 1][1]) / 4] : v); q = re(q, 1.5); if (q.length < 14) return null;
    const N = q.length, F = { arm, exit: p.exit, len: (N - 1) * 1.5, x: new Float32Array(N), y: new Float32Array(N), z: new Float32Array(N), s: new Float32Array(N), k: new Float32Array(N) }; let hold = -1;
    q.forEach(([x, z], i) => { const r = t.project([x + t.origin[0], z + t.origin[1]]), W = t.w(r.s); F.x[i] = x; F.z[i] = z; F.s[i] = r.s; F.k[i] = r.side * r.dist; F.y[i] = r.dist < W ? t.y(r.s) + .02 : r.dist < W + 5 ? t.y(r.s) + .2 : w.ground(x, z) + .36; if (hold < 0 && r.dist < W + 1.5) hold = i * 1.5; }); if (hold < 6) return null; F.hold = hold;
    for (let k = 0; k < 4; k++) for (let i = 1; i < N - 1; i++) F.y[i] = (F.y[i - 1] + F.y[i] * 2 + F.y[i + 1]) / 4; return F;
  }
  // one vehicle of the cross traffic
  move(v, dt) {
    const g = this.g, F = v.path, c = v.site, T = g.traffic; let want = Math.min(v.v, 7.8), hold = F.hold - v.L - .4; const go = c.st === 'red' && c.since > SIGNAL.clear && c.left > 4.2; if (v.u < hold + .5 && !go) want = Math.min(want, Math.sqrt(Math.max(0, 5 * (hold - v.u))));
    for (const o of T.list) if (o !== v) { if (o.path && o.path.arm === F.arm && o.u > v.u) { const d = o.u - v.u - o.L - v.L; if (d < 6) want = Math.min(want, d < 1.3 ? 0 : o.cur + (d - 1.3) * .6); } else if (v.u > hold) { const dx = o.m.position.x - v.m.position.x, dz = o.m.position.z - v.m.position.z, f = dx * v.fx + dz * v.fz, l = Math.abs(dx * v.fz - dz * v.fx); if (f > 0 && f < v.L + o.L + 2.4 && l < v.Wd + o.Wd + .3 && !(o.path && o.stuck > .5)) want = Math.min(want, .3); } }
    // drivers brake for a bike that is dawdling in front of them, not for one that shoots out
    if (v.u > hold) for (const b of g.bikers) { if (b.v > 9) continue; const dx = b.p.x - v.m.position.x, dz = b.p.z - v.m.position.z, f = dx * v.fx + dz * v.fz, l = Math.abs(dx * v.fz - dz * v.fx); if (f > 0 && f < v.L + 4.5 && l < v.Wd + 1) { want = 0; if (v.hk <= 0) { v.hk = 2.4; g.audio.horn(v.horn, 0, .7); } } }
    v.hk -= dt; if (v.jolt > 0) want = 0; v.stuck = want < .5 && v.u > hold ? (v.stuck || 0) + dt : 0; v.braking = want < v.cur - .6; v.cur += clamp(want - v.cur, -11 * dt, 3.2 * dt); v.u += v.cur * dt; v.jolt = Math.max(0, (v.jolt || 0) - dt * .4); v.tilt = (v.tilt || 0) * Math.exp(-4 * dt);
    const e = clamp(v.u / 1.5, 0, F.x.length - 1.01), i = Math.floor(e), f = e - i, L = a => a[i] + (a[i + 1] - a[i]) * f, dx = F.x[i + 1] - F.x[i], dz = F.z[i + 1] - F.z[i], l = Math.hypot(dx, dz) || 1; v.fx = dx / l; v.fz = dz / l; v.s = L(F.s); v.x = L(F.k); const yaw = Math.atan2(-dx, -dz); v.yw = v.yw === undefined ? yaw : v.yw + Math.atan2(Math.sin(yaw - v.yw), Math.cos(yaw - v.yw)) * Math.min(1, dt * 7); v.m.position.set(L(F.x), L(F.y), L(F.z)); v.m.rotation.set(Math.atan((F.y[i + 1] - F.y[i]) / 1.5), v.yw, v.tilt);
    const a = yaw - g.track.pos(v.s, 0, {}).a, sn = Math.abs(Math.sin(a)), cn = Math.abs(Math.cos(a)); v.hw = v.Wd * cn + v.L * sn; v.hl = v.L * cn + v.Wd * sn;
    if (v.u >= F.len - 2) { if (!F.exit) return false; v.path = null; v.dir = F.exit; v.side = -F.exit; v.hw = v.Wd; v.hl = v.L; v.W = g.track.w(v.s); v.frac = v.home = clamp(Math.abs(v.x) / v.W, .2, .85); v.jolt = 0; } return true;
  }
  draw() {
    const M = this.M || (this.M = new THREE.Matrix4()), B = this.B || (this.B = new THREE.Matrix4()), C = this.C || (this.C = new THREE.Color()), P = this.g.player; let n = 0, k = 0; const night = this.g.night, blink = this.g.time * 2 % 1 < .5;
    for (const h of this.heads) { if (Math.abs(h.c.s - P.s) > 420) continue; const st = h.c.st, on = [st === 'red', st === 'yellow', st === 'green'], col = [[6, .22, .12], [5, 2.1, .12], [.12, 4.6, 1.5]], off = [0x2a0806, 0x2a1a04, 0x062412];
      for (let i = 0; i < 3; i++) { const y = h.y + (.95 - i * .37) * h.k, r = .125 * h.k; M.makeScale(r, r, 1).setPosition(h.x, y, .262).premultiply(h.m); this.lamp.setMatrixAt(n, M); on[i] ? C.setRGB(...col[i]) : C.setHex(off[i]); this.lamp.setColorAt(n++, C); if (on[i]) { const R = (night ? 1.3 : h.far ? .75 : .42) * h.k; B.makeScale(R, R, 1).setPosition(h.x, y, .5).premultiply(h.m); this.glow.setMatrixAt(k, B); C.setRGB(...col[i]).multiplyScalar(night ? .20 : .11); this.glow.setColorAt(k++, C); } }
      // pedestrians get their green while the main road waits
      if (!h.far) for (let i = 0; i < 2; i++) { const walk = st === 'red' && h.c.left > 3, lit = i ? st === 'red' && (walk || blink) : st !== 'red'; M.makeScale(.085, .085, 1).setPosition(0, 2.2 - i * .28, .185).premultiply(h.m); this.lamp.setMatrixAt(n, M); lit ? C.setRGB(...col[i ? 2 : 0]).multiplyScalar(.6) : C.setHex(0x101010); this.lamp.setColorAt(n++, C); } }
    this.lamp.count = n; this.glow.count = k; for (const m of [this.lamp, this.glow]) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
    for (const c of this.list) { if (Math.abs(c.s - P.s) > 420) continue; const t = c.st === 'yellow' ? '' : Math.ceil(c.left) + '', key = c.st + t; if (c.key2 === key) continue; c.key2 = key; const x = c.cv.getContext('2d'); x.fillStyle = '#0a0b0c'; x.fillRect(0, 0, 64, 60); x.fillStyle = c.st === 'red' ? '#ff4a34' : '#38f59a'; x.font = '800 50px "Baloo 2",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, 32, 34); c.tx.needsUpdate = true; }
  }
}
/* ---------- TrafficViolationDetector: only a rider who truly runs a red pays for it ---------- */
export class TrafficViolationDetector {
  constructor(g) { this.g = g; g.signals.onChange = c => this.changed(c); }
  // the light has just gone red: whoever was too close and too fast to stop is let through
  changed(c) { if (c.st !== 'red') return; for (const b of this.g.bikers) { const d = c.line - b.s, need = b.v * SIGNAL.reaction + b.v * b.v / (2 * SIGNAL.braking); if (d >= 0 && d < need) b.letOff = c.id + ':' + c.no; } }
  update(dt) {
    const g = this.g; for (const b of g.bikers) { if (b.police) continue; b.jumpT = Math.max(0, (b.jumpT || 0) - dt); const from = b.sigS ?? b.s; b.sigS = b.s; if (!b.riding || b.finished) { b.vio = null; continue; }
      for (const c of g.signals.list) if (c.race && from < c.line && b.s >= c.line) { const pardon = b.letOff === c.id + ':' + c.no; if (c.st === 'red' && !pardon) b.vio = c; else if (b.waited === c.id) { b.waited = null; b.obeyed = (b.obeyed || 0) + 1; g.ev('obeyed', { b }); if (!g.headless) { g.addScore(150); g.ui.tick('+150 signal par ruke'); } } }
      if (b.vio) { const c = b.vio; if (b.s > c.line + 2.5) { b.vio = null; this.penalise(b, c); } else if (b.v < .5) b.vio = null; } } // nosed over the line but stopped: no penalty
    for (const P of humans(g)) { const c = g.signals.next(P.s, 16); if (c && c.st === 'red' && P.riding && P.v < 1.2) P.waited = c.id; }
  }
  penalise(b, c) {
    const g = this.g, n = b.reds = (b.reds || 0) + 1, sec = SIGNAL.penalty + (n - 1) * SIGNAL.repeatStep; b.pen = (b.pen || 0) + sec; b.jumpT = SIGNAL.crashWindow; g.ev('red', { b, sec }); if (!g.headless) this.tell(b, sec);
  }
  // what the player sees and hears of it
  tell(b, sec) {
    const g = this.g, me = b === g.player, near = Math.abs(b.s - g.player.s) < 90;
    if (me) { const ko = g.mode === 'ko'; if (ko) { b.pen -= sec; g.fines += SIGNAL.koFine; } g.ui.toast('AREY! SIGNAL TOD DIYA!', ko ? `TRAFFIC VIOLATION: ₹${SIGNAL.koFine} CHALLAN` : `TRAFFIC VIOLATION: +${sec} SEC PENALTY`); g.audio.whistle(); g.talk.say('sig_jump', b); const w = g.talk.near(40); g.talk.later(1.9, 'sig_fine', w || 'Traffic police', { force: true }); }
    else if (near) { g.ui.tick(`${b.name}: signal toda, +${sec} sec`); g.audio.whistle(.4); g.talk.say('sig_rival', g.player); }
  }
  // called by the crash code
  crashed(b, cause) { if (!(b.jumpT > 0) || cause !== 'traffic') return; b.jumpT = 0; b.pen = (b.pen || 0) + SIGNAL.crashPenalty; b.crossCrash = true; this.g.ev('redcrash', { b }); if (!this.g.headless && b === this.g.player) this.g.toast('SIGNAL TODA, PHIR THOKA!', `CRASH PENALTY: +${SIGNAL.crashPenalty} SEC`); }
}
/* ---------- AIIntersectionBehaviour: every rival has its own idea of what red means ---------- */
export class AIIntersectionBehaviour {
  constructor(g) { this.g = g; this.r = rng(Date.now() & 0xffff); }
  // highest speed this rider wants right now because of the signal ahead
  limit(b) {
    const c = this.g.signals?.next(b.s - 1, 95); b.held = false; if (!c || b.police) return 1e3; const d = c.line - 1.6 - b.s; if (c.st === 'green') return 1e3; const id = c.id + ':' + c.no; if (b.sg !== id) { b.sg = id; b.sgo = this.r() < SIGNAL_MANNERS[b.signal || 'gamble']; }
    if (c.st === 'yellow') { const make = d < b.v * c.left * .95; if (make && b.signal !== 'stop' || d < b.v * .5) return 1e3; if (b.sgo) return 1e3; } else if (b.sgo || b.letOff === id) return 1e3;
    b.held = true; return d < .3 ? 0 : Math.sqrt(2 * 10 * d);
  }
}
