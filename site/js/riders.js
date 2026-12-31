// People. Every rider and pedestrian is 15 joints, driven by riding poses, punches, walking, or a verlet ragdoll.
// people.js draws them as skinned characters; this file says where the joints are. What fifteen points cannot say (where the eyes look,
// how a foot rolls, a hand closing round a grip) travels in `ex` on the joint array: see note(). The server runs the same poses and never draws.
import { cityMaterial, S, uni } from './surface.js';
import * as THREE from 'three';
import { Builder } from './build.js';
import { clamp, lerp, rng } from './config.js';
import { stroke } from './weapons.js';
import { mesh } from './assets.js';
import { People, STANDS } from './people.js';
export const J = { pel: 0, che: 1, hea: 2, shL: 3, elL: 4, haL: 5, shR: 6, elR: 7, haR: 8, hiL: 9, knL: 10, ftL: 11, hiR: 12, knR: 13, ftR: 14 };
// the unit skeleton is 1.80 m; everybody is posed at K of that, 1.69 m, and then scaled by their own height
export const K = .94, UA = .27 * K, FA = .27 * K, TH = .44 * K, SH = .44 * K, STRIDE = 1.21, strideOf = fem => fem ? 1.0 : STRIDE; const PEL = .99 * K, TOR = .48 * K, ANK = .083 * K, HIP = .10 * K, SHO = .2 * K;
const mk = f => { const b = new Builder(1200); f(b); return b.geometry(); };
let SUB = 2; const skin = (b, rows, col = 0xffffff, seg = 10, cols) => { const n = rows.length, at = (i, k) => rows[clamp(i, 0, n - 1)][k] ?? 0, R = [], C = []; for (let i = 0; i < n - 1; i++) for (let s = 0; s < SUB; s++) { const t = s / SUB, c = k => { const a = at(i - 1, k), p = at(i, k), q = at(i + 1, k), d = at(i + 2, k); return .5 * (2 * p + (q - a) * t + (2 * a - 5 * p + 4 * q - d) * t * t + (3 * p - a - 3 * q + d) * t * t * t); }; R.push([s ? (at(i, 0) + at(i + 1, 0)) / 2 : at(i, 0), c(1), c(2), c(3), c(4)]); C.push(cols?.[i] ?? col); } R.push([0, 1, 2, 3, 4].map(k => at(n - 1, k))); C.push(cols?.[n - 1] ?? col); b.loft(R.map(([y, w, d, z, x]) => { const q = []; for (let j = 0; j < seg; j++) { const a = j / seg * 6.28318; q.push([x + Math.cos(a) * w, y, z - Math.sin(a) * d]); } return q; }), col, { flip: true, cols: C }); };
const HS = .27, W1 = 0xffffff;
const GEO = () => ({
  dhak: mk(b => { b.mat(S.SKIN); skin(b, [[0, .20, .20], [.02, .215, .215], [.25, .275, .275], [.5, .295, .295], [.75, .275, .275], [.98, .215, .215], [1, .20, .20]], 0x9a2a22, 16); for (const [y, s] of [[0, -1], [1, 1]]) for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283, c = (i + 1) / 14 * 6.283, P = q => [Math.cos(q) * .2, y + s * .004, Math.sin(q) * .2]; s > 0 ? b.quad(P(c), P(a), P(a), [0, y + .004, 0], 0xe4dccb) : b.quad(P(a), P(c), P(c), [0, y - .004, 0], 0xe4dccb); } b.mat(S.FABRIC); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; b.tube([Math.cos(a) * .205, .02, Math.sin(a) * .205], [Math.cos(a + .26) * .30, .5, Math.sin(a + .26) * .30], .007, 0xe4dccb, .007, 3); b.tube([Math.cos(a + .26) * .30, .5, Math.sin(a + .26) * .30], [Math.cos(a) * .205, .98, Math.sin(a) * .205], .007, 0xe4dccb, .007, 3); } for (let i = 0; i < 7; i++) b.ball(.05 * (i - 3), .1 + .02 * i, -.36 - .05 * Math.sin(i), .03, .12, .10, i & 1 ? 0xb0306a : 0xf0ece0, 7, 5); }),
  // Kashmir willow: rubber grip, round shoulders, flat face, a spine down the back
  bat: mk(b => { b.mat(S.RUBBER); b.tube([0, -.13, 0], [0, .22, 0], .0205, 0x1d4f91, .019, 10); for (let i = 0; i < 6; i++) b.tube([0, -.11 + i * .055, 0], [0, -.095 + i * .055, 0], .0225, 0x2f6fc0, .0225, 10); b.mat(S.PLAIN); const W = 0xcdb78c, R = [[.20, .018, .016, .016], [.27, .030, .018, .020], [.33, .050, .019, .026], [.38, .054, .019, .031], [.62, .054, .019, .038], [.80, .054, .020, .041], [.88, .053, .019, .030], [.925, .044, .016, .018], [.94, .020, .008, .008]]; b.loft(R.map(([y, w, f, k]) => [[w, y, f * -.75], [w * .55, y, -f], [-w * .55, y, -f], [-w, y, f * -.75], [-w, y, f * .55], [-w * .45, y, k * .8], [0, y, k], [w * .45, y, k * .8], [w, y, f * .55]].reverse()), W, { flip: true }); b.mat(S.FABRIC); b.quad([.045, .40, -.0205], [-.045, .40, -.0205], [-.045, .53, -.0205], [.045, .53, -.0205], 0xb3261f, 'white', 1, true); b.quad([.045, .54, -.0205], [-.045, .54, -.0205], [-.045, .565, -.0205], [.045, .565, -.0205], 0xe0a81e, 'white', 1, true); b.quad([.05, .83, -.0208], [-.05, .83, -.0208], [-.05, .85, -.0208], [.05, .85, -.0208], 0x8a6a40, 'white', 1, true); }),
  // field-hockey stick: taped grip, flattened shaft, the J-shaped head
  hockey: mk(b => { b.mat(S.PLAIN); const N = 9, ring = (x, y, z, a, w, d) => { const o = []; for (let j = 0; j < 10; j++) { const e = j / 10 * 6.2832, u = Math.sin(e) * w; o.push([x + Math.cos(e) * d, y + Math.sin(a) * u, z - Math.cos(a) * u]); } return o; }, R = [ring(0, .14, 0, 0, .020, .017), ring(0, .5, 0, 0, .021, .015), ring(0, .74, 0, 0, .024, .014)]; for (let i = 0; i <= N; i++) { const a = i / N * 3.0, r = .062; R.push(ring(0, .80 + Math.sin(a) * r, -r + Math.cos(a) * r, a, .026 - .008 * (i / N), .0135)); } b.loft(R, 0xb08a55, { flip: true }); b.mat(S.FABRIC); for (const [y, c] of [[.42, 0xb3261f], [.46, 0xf1ead8], [.50, 0x1d4f91]]) b.tube([0, y, 0], [0, y + .032, 0], .0225, c, .0225, 9); b.mat(S.RUBBER); b.tube([0, -.13, 0], [0, .16, 0], .0225, 0x222226, .0215, 9); for (let i = 0; i < 7; i++) b.tube([0, -.12 + i * .04, 0], [0, -.108 + i * .04, 0], .0245, 0xd9b64a, .0245, 9); }),
  phone: mk(b => { b.mat(S.GLASS); b.soft(0, .5, 0, .074, 1, .009, 0x15171a, 4, 10, 3); }),
  jhola: mk(b => { b.mat(S.FABRIC); skin(b, [[-.46, .10, .035], [-.44, .135, .055], [-.30, .150, .070], [-.12, .135, .045], [-.07, .125, .012]], W1, 12); for (const z of [-.012, .012]) { b.tube([-.09, -.07, z], [-.02, .015, z], .006, 0xd8d0c0, .006, 4); b.tube([.09, -.07, z], [.02, .015, z], .006, 0xd8d0c0, .006, 4); } }),
  helmet: hard('helmet_0'), helmet1: hard('helmet_1'), cap: hard('cap_0')
});
// a hard part from the people pack as a plain instanced mesh (its slot number is not needed here)
const hard = n => { const g = mesh('people', n).clone(), a = g.attributes.aS.array; g.setAttribute('aS', new THREE.BufferAttribute(Uint8Array.from(a, v => v % 16), 1)); return g; };
const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), C = new THREE.Color(), PALM = [0, 0, 0], made = {};
const TONE = [0xa27c62, 0x8f6d56, 0x7d5a47, 0x866550, 0x6a4b3b, 0x96705a, 0x73533c, 0x8a6246, 0x6c4e3d, 0xa8866c, 0x624536], hash = n => { n = Math.imul(n ^ n >>> 15, 0x2c1b3c6d); n = Math.imul(n ^ n >>> 12, 0x297a2d39); return (n ^ n >>> 15) >>> 0; };
const dull = c => { const r = c >> 16, g = c >> 8 & 255, b = c & 255, l = r * .3 + g * .59 + b * .11, f = v => Math.min(232, Math.round(l * .22 + v * .75)); return f(r) << 16 | f(g) << 8 | f(b); }; // sun and washing take the edge off every dye
// cloth the colour of skin makes a bare chest at ten metres: such dyes become maroon, slate, bottle green, grey or navy
const CLOTHES = [0x5f7488, 0x51705f, 0x7d8084, 0x4a5d7e, 0x8d8a7c], bare = (c, id) => { const r = c >> 16, g = c >> 8 & 255, b = c & 255; if (r <= g || g < b || r < 70) return c; const s = (r - b) / r, h = (g - b) / (r - b || 1); return s < .27 || s > .86 || h < .14 || h > .74 ? c : s > .6 ? 0x7e3a36 : CLOTHES[id % 5]; };
const ACC = [0x8a2f3a, 0xc79a3c, 0x2f6b5a, 0x7a3a6a, 0xd6ccb4, 0x35507f, 0xa65a2f];
// riders: jacket colours are a quarter less saturated than the game's flat ones and a little sun-faded; the yoke, the sides, cuffs and hem (or the bag) take a second, quiet colour
const RIDERS = ['rider', 'rider2', 'rider', 'rider3', 'rider2'], RACC = [0x34363b, 0x2e3a4e, 0x4a4038, 0x6e6a62, 0x3a4438], faded = c => { const r = c >> 16, g = c >> 8 & 255, b = c & 255, l = r * .3 + g * .59 + b * .11, f = v => Math.min(214, Math.round((l * .30 + v * .70) * .84 + 16)); return f(r) << 16 | f(g) << 8 | f(b); }, dim = c => ((c >> 16) * .3 + (c >> 8 & 255) * .59 + (c & 255) * .11) < 62;
// who somebody is, from the look the rest of the game gives them
export function kindOf(o) { if (o.kind) return o.kind; if (o.helmet || o.jacket) return o.shirt === 0xb99a5c ? 'police' : o.pants === 0x24304a ? 'rider' : RIDERS[hash((o.shirt | 0) * 5 + (o.helmet | 0)) % RIDERS.length]; const h = hash((o.shirt || 0) * 31 + (o.pants || 0) * 7 + (o.skirt || 0)); if (o.skirt) return h % 5 < 3 ? 'sari' : 'salwar'; if (o.scarf) return 'salwar'; if (o.shirt === 0xe9e2d0) return 'vendor'; if (o.shirt === o.pants) return 'kurta'; return ['shirt', 'tee', 'check', 'shirt', 'student'][h % 5]; }
export class Limbs {
  constructor(scene, shadow, small, crowd = 1) {
    const key = shadow + '|' + small; if (!made[key]) { SUB = small ? 1 : 2; const mat = cityMaterial(null, { object: true, small: true }), g = GEO(), P = {}, cap = { bat: 14, hockey: 14, dhak: 14, phone: 10, jhola: 16, helmet: 12, helmet1: 20, cap: 6 }; for (const k in g) { const m = P[k] = new THREE.InstancedMesh(g[k], mat, cap[k]); m.frustumCulled = false; m.castShadow = shadow; m.receiveShadow = false; m.count = 0; m.cap = cap[k]; m.setColorAt(0, C.setHex(0xffffff)); } made[key] = { p: P, people: new People(shadow, small, walkPose) }; }
    this.p = made[key].p; this.people = made[key].people; this.m = { ...this.p, ...this.people.m }; for (const k in this.m) scene.add(this.m[k]);
  }
  begin(cam) { if (cam) uni.cam.value.copy(cam); for (const k in this.p) this.p[k].count = 0; this.people.begin(); }
  end() { for (const k in this.p) { const m = this.p[k]; m.visible = m.count > 0; if (m.count) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; } } this.people.end(); }
  seg(type, p, a, b, hx, hy, hz, col, w = 1, len = 0) { const m = this.p[type]; if (type === 'helmet') return this.lid(p, a * 3, b * 3, hx, hy, hz, col); if (m.count >= m.cap) return; a *= 3; b *= 3; Y.set(p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]); let l = Y.length() || .001; Y.multiplyScalar(1 / l); X.set(hx, hy, hz); Z.crossVectors(X, Y).normalize(); X.crossVectors(Y, Z); if (len) l = len; X.multiplyScalar(w); Z.multiplyScalar(w); Y.multiplyScalar(l); M.makeBasis(X, Y, Z); M.setPosition(p[a], p[a + 1], p[a + 2]); m.setMatrixAt(m.count, M); m.setColorAt(m.count++, C.setHex(col)); }
  // a helmet on its own, standing on the line a-b
  lid(p, a, b, hx, hy, hz, col) { Y.set(p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]).normalize(); X.set(hx, hy, hz); Z.crossVectors(X, Y).normalize(); X.crossVectors(Y, Z); M.makeBasis(X, Y, Z).setPosition(p[a], p[a + 1], p[a + 2]); M.multiply(M2.makeTranslation(0, -1.535, 0)); this.rigid('helmet', M, col); }
  rigid(type, mat, col) { const m = this.p[type]; if (m.count >= m.cap) return; m.setMatrixAt(m.count, mat); m.setColorAt(m.count++, C.setHex(col)); }
  // the dhak: a big barrel drum slung from the shoulder, dressed with feathers
  drum(p, time, sd) { const hop = Math.abs(Math.sin(time * 7.8 + sd)) * .05; const fx = p[9] - p[18], fz = p[11] - p[20], l = Math.hypot(fx, fz) || 1, dx = -fz / l, dz = fx / l; const cx = p[0] + dx * .34, cy = p[1] + .16 + hop, cz = p[2] + dz * .34; HP[0] = cx - fx / l * .42; HP[1] = cy + .10; HP[2] = cz - fz / l * .42; HP[3] = cx + fx / l * .42; HP[4] = cy - .06; HP[5] = cz + fz / l * .42; this.seg('dhak', HP, 0, 1, dx, 0, dz, 0xffffff); }
  person(p, o) {
    const P = this.people, kind = kindOf(o), id = o.id ?? (o.id = hash((o.shirt | 0) * 13 + (o.pants | 0) * 5 + (o.skirt | 0) * 3 + (o.helmet | 0))); let ex = p.ex && fresh(p) ? p.ex : null;
    const ride = kind.startsWith('rider') || kind === 'police', c1 = o.c1_ ??= kind === 'police' ? faded(o.shirt) : bare(ride ? faded(o.shirt) : dull(o.shirt), id), c2 = ride ? o.c2_ ??= faded(o.pants) : dull(o.pants || o.skirt || 0x4a4238), c3 = o.acc !== undefined ? o.acc : ride ? dim(o.shirt) ? 0x77736a : RACC[id % RACC.length] : o.scarf && o.scarf !== o.shirt ? dull(o.scarf) : ACC[id % ACC.length];
    if (o.weapon && !(o.wst > .5)) { ex = ex || (o.ex_ || (o.ex_ = blank())); const q = o.wside < 0 ? 0 : 1, e = (q ? 7 : 4) * 3, g = GR[q]; const w = o.wback ? -1 : 1; g.k[0] = o.wx * w; g.k[1] = o.wy * w; g.k[2] = o.wz * w; for (let n = 0; n < 3; n++) g.f[n] = p[e + 3 + n] - p[e + n]; g.c = 1; ex.grip[q] = g; }
    const k = P.add(p, kind, ex, c1, c2, c3, o.skin ?? TONE[(id >>> 5) % TONE.length], o.helmet || o.cap || ride ? 0 : id); if (!k) return;
    if (ride && (o.helmet || o.cap)) { const c = uni.cam.value, far = Math.hypot(p[6] - c.x, p[7] - c.y, p[8] - c.z) > 13; this.rigid(o.cap ? 'cap' : far ? 'helmet1' : 'helmet', P.headMatrix(M, p), o.cap || (o.lid_ ??= faded(o.helmet))); }
    if (o.weapon) { P.palm(o.wside < 0 ? 0 : 1, k, PALM); HP[0] = PALM[0]; HP[1] = PALM[1]; HP[2] = PALM[2]; if (o.wst > 0) { const t = o.wst; if (o.wsr) P.palm(1, k, PALM); else { PALM[0] = o.sx; PALM[1] = o.sy; PALM[2] = o.sz; } for (let n = 0; n < 3; n++) HP[n] = lerp(HP[n], PALM[n], t); } HP[3] = HP[0] + o.wx; HP[4] = HP[1] + o.wy; HP[5] = HP[2] + o.wz; this.seg(o.weapon, HP, 0, 1, p[18] - p[9], p[19] - p[10], p[20] - p[11], 0xffffff); }
    if (ex && ex.hold) { P.palm(1, k, PALM); HP[0] = PALM[0]; HP[1] = PALM[1]; HP[2] = PALM[2]; if (ex.hold === 1) { for (let n = 0; n < 3; n++) HP[n] -= ex.grip[1].k[n] * .055, HP[3 + n] = HP[n] + ex.grip[1].k[n]; this.seg('phone', HP, 0, 1, p[18] - p[9], p[19] - p[10], p[20] - p[11], 0xffffff, 1, .15); } else { HP[3] = HP[0]; HP[4] = HP[1] + 1; HP[5] = HP[2]; this.seg('jhola', HP, 0, 1, p[20] - p[11], 0, -(p[18] - p[9]), ACC[(id >>> 3) % ACC.length], 1, 1); } }
  }
  // one of a big crowd (mob.js): no joints, only a place, a phase and a look
  walker(mat, ph, go, o, dim) { this.people.step(o.kind, mat, ph, go > .12 ? -1 : o.id % STANDS, o.c1 ??= bare(dull(o.shirt), o.id), o.c2 ??= dull(o.pants), o.acc, TONE[(o.id >>> 5) % TONE.length], dim); }
}
const NOPROP = [], HP = new Float32Array(6), GR = [0, 1].map(() => ({ k: [0, 1, 0], f: [0, 0, -1], c: 1 }));
/* ---------- ex: what the joints cannot say ---------- */
const blank = () => ({ look: 0, curl: 0, f: [0, 0, -1], feet: 0, foot: [[0, 0, -1], [0, 0, -1]], toe: [0, 0], grip: [null, null], hold: 0, g_: [0, 1].map(() => ({ k: [1, 0, 0], f: [0, 0, -1], c: 1 })), sig: [0, 0, 0] });
// only good while the body is still where the pose left it: a ragdoll or a blend moves the hips and drops these notes
const fresh = p => { const s = p.ex.sig; return Math.abs(p[0] - s[0]) + Math.abs(p[1] - s[1]) + Math.abs(p[36] - s[2]) < .004; };
const E = blank(), turnV = (e, v, o) => { const x = v[0], y = v[1], z = v[2]; o[0] = e[0] * x + e[4] * y + e[8] * z; o[1] = e[1] * x + e[5] * y + e[9] * z; o[2] = e[2] * x + e[6] * y + e[10] * z; };
function note(m, out) { const e = m.elements, x = out.ex || (out.ex = blank()); x.look = E.look; x.curl = E.curl; x.feet = E.feet; x.hold = E.hold; turnV(e, E.f, x.f); for (let q = 0; q < 2; q++) { turnV(e, E.foot[q], x.foot[q]); x.toe[q] = E.toe[q]; const g = E.grip[q]; if (g) { const h = x.g_[q]; turnV(e, g.k, h.k); turnV(e, g.f, h.f); h.c = g.c; h.b = g.b; x.grip[q] = h; } else x.grip[q] = null; } x.sig[0] = out[0]; x.sig[1] = out[1]; x.sig[2] = out[36]; }
const gaze = (yaw, pitch = 0) => { E.look = 1; E.f[0] = Math.sin(yaw) * Math.cos(pitch); E.f[1] = Math.sin(pitch); E.f[2] = -Math.cos(yaw) * Math.cos(pitch); }, foot = (q, out, pitch, toe = 0) => { const f = E.foot[q]; f[0] = Math.sin(out) * Math.cos(pitch); f[1] = Math.sin(pitch); f[2] = -Math.cos(out) * Math.cos(pitch); E.toe[q] = toe; };
const G0 = [0, 1].map(() => ({ k: [1, 0, 0], f: [0, 0, -1], c: 1 })), grip = (q, kx, ky, kz, fx, fy, fz, c = 1) => { const g = G0[q]; g.b = 0; g.k[0] = kx; g.k[1] = ky; g.k[2] = kz; g.f[0] = fx; g.f[1] = fy; g.f[2] = fz; g.c = c; E.grip[q] = g; };
// two-bone reach from joint a towards (tx,ty,tz); (hx,hy,hz) says which way the elbow or knee points
export function reach(p, a, tx, ty, tz, l1, l2, hx, hy, hz) {
  const i = a * 3, ax = p[i], ay = p[i + 1], az = p[i + 2]; let dx = tx - ax, dy = ty - ay, dz = tz - az; let d = Math.hypot(dx, dy, dz) || .001; const m = (l1 + l2) * .999; if (d > m) { dx *= m / d; dy *= m / d; dz *= m / d; d = m; } dx /= d; dy /= d; dz /= d;
  const c = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), s = Math.sqrt(1 - c * c), k = hx * dx + hy * dy + hz * dz; hx -= k * dx; hy -= k * dy; hz -= k * dz; const h = Math.hypot(hx, hy, hz) || 1;
  p[i + 3] = ax + dx * l1 * c + hx / h * l1 * s; p[i + 4] = ay + dy * l1 * c + hy / h * l1 * s; p[i + 5] = az + dz * l1 * c + hz / h * l1 * s; p[i + 6] = ax + dx * d; p[i + 7] = ay + dy * d; p[i + 8] = az + dz * d;
}
const set = (p, i, x, y, z) => { p[i * 3] = x; p[i * 3 + 1] = y; p[i * 3 + 2] = z; };
const L = new Float32Array(45);
export function apply(m, src, out) { const e = m.elements; for (let i = 0; i < 45; i += 3) { const x = src[i], y = src[i + 1], z = src[i + 2]; out[i] = e[0] * x + e[4] * y + e[8] * z + e[12]; out[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; out[i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; } }
const kick = (s, k) => s * k * .3;
const strike = t => t <= 0 || t >= 1 ? 0 : t < .3 ? -Math.sin(t / .3 * 1.571) * .5 : t < .5 ? lerp(-.5, 1, (t - .3) / .2) : 1 - (t - .5) / .5;
// How somebody rides with a weapon while not swinging it: one of five habits, kept for the whole race. Only a picture: no rule of the game looks
// at it. o: where the right hand starts from, c = chest, h = hips, b = the grip on the bar; at: metres from there; dir: where the weapon points
// (rider's own space, forward -z); stow: the weapon is slung on the back and both hands steer
export const CARRY = [
  { o: 'h', back: 1, at: [.288, -.030, .035], dir: [.05, -.50, .86], el: [.16, -.1, 1] },    // the arm hangs beside the thigh, palm to the leg, the weapon trails (back: thumb at the butt end)
  { o: 'c', at: [.265, -.10, -.255], dir: [-.05, .66, .75], el: [.55, -1, .1] },   // resting on the shoulder
  { o: 'h', at: [.225, .165, -.265], dir: [-.97, .015, -.20], el: [.42, -.55, .7] },   // across the tank
  { stow: 1, at: [.20, .17, .165], dir: [-.66, -.75, .07] },                       // slung on the back
  { o: 'h', at: [.262, .140, -.215], dir: [.20, .20, -.95], el: [.28, -.35, 1] }     // butt on the thigh, pointing ahead
]; for (const c of CARRY) { const l = Math.hypot(...c.dir); c.dir = c.dir.map(v => v / l); }
// 1 at rest .. 0 in the middle of a stroke: the habit gives way to the swing and comes back after it
export const ease0 = u => !(u > 0) ? 1 : u < .5 ? 1 - sm(0, .24, u) : sm(.74, 1, u);
// where a slung weapon hangs, in the rider's own space, for the last pose worked out
export const SLING = [0, 0, 0];
// Where a fist belongs on the handlebar as it stands now. BF, BN: how far the wrist sits behind and above the middle of the bar, in the hand's own
// axes (measured on the glove: the bar lies across the root of the fingers). ry: how far the front is turned, dy: how far the fork is pressed in
const BF = .092 * K, BN = .045 * K, BAR = [0, 1].map(() => ({ x: 0, y: 0, z: 0, k: [0, 0, 0], f: [0, 0, 0] }));
function onBar(q, G, ry, dy, slim = 0) {
  const s = q ? 1 : -1, o = BAR[q], c = Math.cos(ry), n = Math.sin(ry), kx = -s * .951, ky = .069, kz = -.303; let fx = 0, fy = -.40, fz = -.917; const d = fx * kx + fy * ky + fz * kz; fx -= kx * d; fy -= ky * d; fz -= kz * d; const l = Math.hypot(fx, fy, fz); fx /= l; fy /= l; fz /= l;
  const nx = (fy * kz - fz * ky) * -s, ny = (fz * kx - fx * kz) * -s, nz = (fx * ky - fy * kx) * -s, x = s * (G[0] - slim + .053) - fx * BF - nx * BN, z = G[2] + .017 + .42 - fz * BF - nz * BN; o.x = c * x + n * z; o.y = G[1] - .003 + dy - fy * BF - ny * BN; o.z = c * z - n * x - .42;
  o.k[0] = c * kx + n * kz; o.k[1] = ky; o.k[2] = c * kz - n * kx; o.f[0] = c * fx + n * fz; o.f[1] = fy; o.f[2] = c * fz - n * fx; return o;
}
// st: {pL,pR,kL,kR (0..1 progress), duck, tuck, lean, steer, stick, bar: [turn of the front, press of the fork] (only where somebody looks)}
export function ridePose(fit, st, mat, out) {
  const p = L, wL = st.wL ? stroke(st.wid, st.wL, -1) : null, wR = st.wR ? stroke(st.wid, st.wR, 1) : null, sw = u => u ? strike(clamp(u, 0, 1)) * (st.wid === 'bat' ? 1.5 : 1.1) : 0, sL = strike(st.pL), sR = strike(st.pR), tL = sL + sw(st.wL), tR = sR + sw(st.wR), kL = Math.max(0, strike(st.kL)), kR = Math.max(0, strike(st.kR));
  const g0 = st.gee || 0, hit = st.hit || 0, G = fit.grip, py = fit.seat[1] + .108 + (st.hop || 0), pz = fit.seat[2] - .05 - Math.max(0, -g0) * .05 + Math.max(0, g0) * .03, px = clamp(st.lean * .16, -.12, .12);
  // lean forward just enough to reach the bars with bent, easy elbows
  const EASY = st.bar ? .1780 : .2116; let th0 = .15 - fit.lean * .7; for (let i = 0; i < 26; i++) { const y = py + (TOR - .02) * Math.cos(th0) - G[1] - .050, z = pz - (TOR - .02) * Math.sin(th0) - G[2] - .080, x = G[0] - (st.bar ? fit.slim || 0 : 0) - SHO + .07; if (x * x + y * y + z * z < EASY) break; th0 += .03; }
  const bar = st.bar; if (bar) { onBar(0, G, bar[0], bar[1], fit.slim); onBar(1, G, bar[0], bar[1], fit.slim); }
  let th = th0 + st.tuck * .26 + st.duck * .62 + Math.max(0, g0) * .10 - Math.max(0, -g0) * .13 - Math.abs(hit) * .25; const side = px * .9 + (tR - tL) * .13 - (kR - kL) * .18 + st.duckX * .3 + hit * .24;
  // turning the bars carries one grip away: the shoulders follow it, and the back leans in just as far as the longer arm needs
  const tw = (tR - tL) * .55 + (bar ? bar[0] * .6 : st.steer * .10), tc = Math.cos(tw), ts = Math.sin(tw); if (bar) { const far = a => { let m = 0; for (let q = 0; q < 2; q++) { const s = q ? 1 : -1, b = BAR[q]; if (q && st.wid && !CARRY[st.carry]?.stow) continue; const w = q ? wR : wL; m = Math.max(m, -.25 * Math.max(Math.min(1, Math.abs(q ? sR : sL) * 3), w && w.hand ? w.w : 0) + Math.hypot(b.x - px - side - s * SHO * tc, b.y - py - TOR * Math.cos(a) + .018 + .03 * a, b.z - pz + TOR * Math.sin(a) + s * SHO * ts + .02)); } return m; }, max = (UA + FA) * .945; if (far(th) > max) { let a = th, b = th + .5; for (let i = 0; i < 9; i++) { const m = (a + b) / 2; if (far(m) > max) a = m; else b = m; } th = b; } }
  const cx = px + side, cy = py + TOR * Math.cos(th), cz = pz - TOR * Math.sin(th); set(p, 0, px, py, pz); set(p, 1, cx, cy, cz); set(p, 2, cx + side * .2, cy + .222 * K - st.duck * .04, cz - .055 - st.duck * .08 - th * .05 + Math.max(0, -g0) * .03);
  const fw = bar ? .036 : .02, dr = .018 + .03 * th + (bar ? .010 : 0); /* shoulders let go: a little down and forward */ set(p, 3, cx - SHO * tc, cy - dr, cz + SHO * ts - fw); set(p, 6, cx + SHO * tc, cy - dr, cz - SHO * ts - fw);
  E.curl = .15 + .10 * st.tuck; E.feet = 1; E.hold = 0; gaze(clamp(st.steer * .30 + st.lean * .34, -.6, .6), -.06 - st.tuck * .04 + st.duck * .1); E.grip[0] = E.grip[1] = null;
  const cr = st.carry === undefined ? null : CARRY[st.carry]; if (cr && cr.stow) { SLING[0] = cx + cr.at[0]; SLING[1] = cy + cr.at[1]; SLING[2] = cz + cr.at[2] + th * .10; } const armed = st.wid && !st.wL && !st.wR ? 1 : 0, turn = -st.steer * .09;
  const hand = (s, k, j, w) => {
    const q = s > 0 ? 1 : 0, B = bar && BAR[q], gx = B ? B.x : s * (G[0] + .050), gy = B ? B.y : G[1] + .055, gz = B ? B.z : G[2] + s * turn * -1 + .074, one = s > 0 && (armed || w); /* a stick is carried upright in the right fist, the left stays on the bar */ let bx = gx, by = gy, bz = gz; let ex = s * (B ? .16 : .34), ey = -1, ez = B ? .42 : .22; if (one) { bx = G[0] + .03; by = G[1] + .13; bz = G[2] + .20; } if (s > 0 && cr && st.wid) { const e = wL ? ease0(st.wL) : 1; if (cr.stow) { bx = gx; by = gy; bz = gz; } else { const q = cr.o === 'c', X0 = (q ? cx : px) + cr.at[0], Y0 = (q ? cy : py) + cr.at[1], Z0 = (q ? cz : pz) + cr.at[2]; bx = lerp(gx, X0, e); by = lerp(gy, Y0, e); bz = lerp(gz, Z0, e); ex = lerp(ex, cr.el[0], e); ey = lerp(ey, cr.el[1], e); ez = lerp(ez, cr.el[2], e); } }
    if (w && w.hand) { const l = UA + FA, hx = cx + w.hand[0], hy = cy + w.hand[1], hz = cz + w.hand[2]; reach(p, j, lerp(bx, hx, w.w), lerp(by, hy, w.w), lerp(bz, hz, w.w), UA, FA, s * .9, -.5, .5); return; }
    if (k === 0) { reach(p, j, bx, by, bz, UA, FA, ex, ey, ez); if (!one || cr && cr.stow) { if (B) { grip(q, ...B.k, ...B.f); E.grip[q].b = 1; } else grip(q, s * -.96, .06, -.28, s * -.05, -.42, -.90); } return; }
    // a punch: wind up beside the ribs, then out with a closed fist
    if (k < 0) { const u = -k * 2; reach(p, j, lerp(gx, cx + s * .24, u), lerp(gy, cy - .16, u), lerp(gz, cz + .10, u), UA, FA, s, -.35, .8); } else reach(p, j, lerp(gx, cx + s * .85, k), lerp(gy, cy - .02, k), lerp(gz, cz - .10, k), UA, FA, s * .3, -.4, .9);
    const e = j * 3 + 3; grip(q, 0, .35, -1, p[e + 3] - p[e], p[e + 4] - p[e + 1], p[e + 5] - p[e + 2], 1);
  };
  hand(-1, sL, 3, wL); hand(1, sR, 6, wR); set(p, 9, px - HIP, py - .028, pz); set(p, 12, px + HIP, py - .028, pz);
  // balls of the feet on the pegs, knees by the tank; the left foot goes down at a stop
  const leg = (s, k, j) => { const g = fit.peg, op = Math.max(0, s * st.lean) * .5, dn = st.foot && s < 0 ? st.foot : 0; const x = lerp(s * (g[0] - .015) + s * dn * .17, s * 1.0, k), y = lerp(g[1] + .092, .80, k) * (1 - dn) + dn * ANK, z = lerp(g[2] + .055, -.05, k) - dn * .10; reach(p, j, x, y, z, TH, SH, s * (.16 + op) + kick(s, k), .35, -1); if (k > .05) { E.foot[s > 0 ? 1 : 0][0] = s * k; E.foot[s > 0 ? 1 : 0][1] = .5 * k; E.foot[s > 0 ? 1 : 0][2] = -1 + k * .4; E.toe[s > 0 ? 1 : 0] = 0; } else foot(s > 0 ? 1 : 0, s * .12, lerp(-.10, 0, dn), 0); }; leg(-1, kL, 9); leg(1, kR, 12); apply(mat, p, out); note(mat, out);
}
// one foot through a step. u 0..1: heel strike, flat, heel lifts and the foot rolls over the ball, then it swings. Z: where the ankle is, H: how high
const ST = { z: 0, y: 0, p: 0 };
function step(u, S, duty, lift) {
  u -= Math.floor(u); const half = S * duty / 2, B = .145 * K, HL = .05 * K, end = lift > .2 ? .85 : .62; let pitch, z;
  if (u < duty) { const t = u / duty; z = -half + S * u; pitch = t < .16 ? .30 * (1 - t / .16) * (lift > .2 ? .3 : 1) : t > .60 ? -end * ((t - .60) / .40) ** 1.7 : 0; } else { const t = (u - duty) / (1 - duty), e = t * t * (3 - 2 * t); z = half - 2 * half * e; pitch = lerp(-end, .30 * (lift > .2 ? .3 : 1), sm(.12, .85, t)); }
  if (pitch > 0) { ST.y = ANK * Math.cos(pitch) + HL * Math.sin(pitch); } else { const a = -pitch; ST.y = ANK * Math.cos(a) + B * Math.sin(a); z -= B * (1 - Math.cos(a)) - ANK * Math.sin(a) * .0; }
  if (u >= duty) { const t = (u - duty) / (1 - duty); ST.y += Math.sin(t * Math.PI) ** 1.3 * lift; } ST.z = z; ST.p = pitch; ST.t = u < duty ? Math.max(0, -pitch) : Math.max(0, -pitch) * (1 - (u - duty) / (1 - duty)); return ST;
}
const sm = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
// an arm from angles: forward swing, away from the body, elbow bend
const arm = (p, j, s, swing, out, bend, inw = 0) => { const i = j * 3, a = Math.sin(swing), c = Math.cos(swing), o = Math.sin(out), k = Math.cos(out); p[i + 3] = p[i] + s * o * UA; p[i + 4] = p[i + 1] - c * k * UA; p[i + 5] = p[i + 2] - a * k * UA; const b = swing + bend, x = o * Math.cos(bend) - inw; const l = Math.hypot(x, Math.cos(b), Math.sin(b)); p[i + 6] = p[i + 3] + s * x / l * FA; p[i + 7] = p[i + 4] - Math.cos(b) / l * FA; p[i + 8] = p[i + 5] - Math.sin(b) / l * FA; };
// ph: 2 pi is two steps, STRIDE metres of ground. v: how somebody stands: 0 weight on one leg, 1 talking, 2 phone, 3 arms folded, 4 hands behind the back, 5 squatting, 6 hand on the hip. bag: carrying one
export function walkPose(ph, run, mat, out, idle, wave = 0, o = NONE) {
  const p = L, sn = Math.sin(ph), cs = Math.cos(ph), v = o.v || 0, fem = o.fem ? 1 : 0; E.curl = 0; E.hold = 0; E.feet = 1; E.grip[0] = E.grip[1] = null; let px = 0, py, lean, tw, sw, dip = 0; const own = o !== NONE && !run, [ra, rb, rc] = o.r || HALF; // own: a person of the street, with habits of their own
  if (!idle) {
    const S = run ? 2.5 : strideOf(fem), duty = run ? .36 : .60, u = ph / 6.28319; sw = run ? .012 : .018 + .008 * fem; px = -Math.cos(ph - 1.88) * sw; py = run ? PEL - .09 - .035 * Math.cos(2 * ph + .6) : PEL - .030 - .014 * Math.cos(2 * ph - .35); lean = run ? .20 : own ? .012 + .05 * rb : .035; tw = (run ? .22 : own ? .15 : .10) * cs; dip = Math.cos(ph - 1.88) * (.010 + .006 * fem) * (own ? 1.7 : 1); if (own) { px *= 1.35; py -= .008; }
    set(p, 0, px, py, 0); const hx = HIP, hz = Math.sin(tw * .7) * HIP; set(p, 9, px - hx, py - .03 * K + dip, -hz * 1); set(p, 12, px + hx, py - .03 * K - dip, hz * 1);
    for (let q = 0; q < 2; q++) { const s = q ? 1 : -1, f = step(u + q * .5, S, duty, run ? .26 : .055), w = run ? .05 : (fem ? .055 : .075) * (own ? .72 + .6 * rc : 1); reach(p, q ? 12 : 9, s * w * K, f.y, f.z + (run ? .05 : 0), TH, SH, s * .10, .1, -1); foot(q, s * (fem ? .07 : own ? .05 + .20 * ra + .05 * q : .12), f.p, f.t); }
    const cy = py + TOR * Math.cos(lean), cz = -TOR * Math.sin(lean); set(p, 1, px * .3, cy, cz); set(p, 2, px * .15, cy + .22 * K, cz - .022 - lean * .06); const t = own ? .15 * Math.cos(ph - .22) : tw; set(p, 3, px * .3 - SHO * Math.cos(t), cy - .02 - dip * (own ? .8 : .4) - (own ? (ra - .5) * .018 : 0), cz + SHO * Math.sin(t)); set(p, 6, px * .3 + SHO * Math.cos(t), cy - .02 + dip * (own ? .8 : .4) + (own ? (ra - .5) * .018 : 0), cz - SHO * Math.sin(t));
    if (own) { // the arms follow the opposite leg a little late, the forearms later still, and never both alike
      const A = .40 - .07 * fem, l = Math.cos(ph - .30), f = Math.cos(ph - .75), aL = A * (.72 + .5 * ra), aR = A * (1.22 - .5 * ra); arm(p, 3, -1, -l * aL + .01, .11 + .04 * rc, .30 + .22 * rb + Math.max(0, -f) * .34, .06 + .05 * rb); if (o.bag) { arm(p, 6, 1, l * .07, .10, .06); E.hold = 2; grip(1, 0, 0, -1, 0, -1, 0, 1); } else arm(p, 6, 1, l * aR + .01, .13 - .04 * rc, .50 - .22 * rb + Math.max(0, f) * .34, .10 - .05 * rb);
    } else { const A = run ? .75 : .34 - .06 * fem, b = run ? 1.45 : .22; arm(p, 3, -1, -cs * A + (run ? .05 : .03), .10, b + Math.max(0, -cs) * .28, .05); if (o.bag) { arm(p, 6, 1, cs * .08, .10, .06); E.hold = 2; grip(1, 0, 0, -1, 0, -1, 0, 1); } else arm(p, 6, 1, cs * A + (run ? .05 : .03), .10, b + Math.max(0, cs) * .28, .05); } if (own) { loose(p, 0, .10 + .12 * ra); if (!o.bag) loose(p, 1, .10 + .12 * rb); } gaze(run ? 0 : Math.sin(ph * .11 + v) * .35 + (own ? (rc - .5) * .75 : 0), run ? 0 : own ? -.03 - .14 * ra * ra : -.05);
  } else {
    const t = ph * .16, side = o.leg || (v & 1 ? 1 : -1), br = Math.sin(t * 7) * .003, squat = v === 5;
    if (squat) { py = .27; px = 0; lean = .42; set(p, 0, 0, py, .10); set(p, 9, -HIP, py - .02, .10); set(p, 12, HIP, py - .02, .10); reach(p, 9, -.15, ANK + .004, -.06, TH, SH, -.35, .9, -1); reach(p, 12, .15, ANK + .004, -.03, TH, SH, .35, .9, -1); foot(0, -.25, 0); foot(1, .25, 0); }
    else { // one straight leg under the body, that hip pushed out and up; the other knee loose, its foot set forward and turned out
      const w = side * (.86 + .14 * Math.sin(t * .53)), l = v === 2 ? .05 : -.015; px = w * (own ? .074 : .078); py = PEL - (own ? .027 : .020); lean = own ? l + (rb - .5) * .05 : l; dip = -w * (own ? .036 : .034); const wd = fem ? .060 : .075, sL = side < 0; set(p, 0, px, py, 0); const hz = own ? .030 : .012, fx = own ? .012 + .03 * rc : 0, fz = own ? .035 + .06 * ra : 0; set(p, 9, px - HIP, py - .03 * K + dip, w * hz); set(p, 12, px + HIP, py - .03 * K - dip, -w * hz);
      if (sL) { reach(p, 9, -wd - .058, ANK, .012, TH, SH, -.08, .1, -1); reach(p, 12, wd + .050 + fx, ANK + .004, -.105 - fz, TH, SH, own ? .30 : .17, .1, -1); foot(0, -.16, 0); foot(1, .40, 0); } else { reach(p, 12, wd + .058, ANK, .012, TH, SH, .08, .1, -1); reach(p, 9, -wd - .080 - fx, ANK + .004, -.125 - fz, TH, SH, own ? -.30 : -.17, .1, -1); foot(1, .16, 0); foot(0, -.40, 0); } }
    const z0 = squat ? .10 : 0, S = own && !squat ? side : 0, cx = squat ? 0 : px * .42, cy = py + (TOR + br) * Math.cos(lean), cz = z0 - TOR * Math.sin(lean), t2 = Math.sin(t * .9 + v) * .05 + S * (.05 + .10 * rb); set(p, 1, cx, cy, cz); set(p, 2, cx - S * .014, cy + .22 * K, cz - .022 - (v === 2 ? .03 : 0) - (squat ? .05 : 0)); set(p, 3, cx - SHO * Math.cos(t2), cy - .02 - dip * (S ? .92 : 1.05), cz + SHO * Math.sin(t2)); set(p, 6, cx + SHO * Math.cos(t2), cy - .02 + dip * (S ? .92 : 1.05), cz - SHO * Math.sin(t2));
    const at = (j, x, y, z, hx, hy, hz) => (E.grip[j === 3 ? 0 : 1] = null, reach(p, j, cx + x, cy + y, cz + z, UA, FA, hx, hy, hz)); arm(p, 3, -1, .03 + Math.sin(t) * .02, .055, .20 + .08 * Math.sin(v + ph * .01), .05); arm(p, 6, 1, .05 - Math.sin(t) * .02, .06, .24, .05); if (S) { // the arm over the loaded hip hangs, the other is bent and rests towards the thigh
      const h = (j, q, free) => free ? arm(p, j, q, -.10 - .06 * rc + Math.sin(t) * .02, .13, .26 + .26 * ra, .08 + .08 * rb) : arm(p, j, q, .06 - Math.sin(t) * .02, .12, .22 + .14 * rc, .06); h(3, -1, S > 0); h(6, 1, S < 0); } if (own && !squat) { loose(p, 0, .10 + .14 * ra); loose(p, 1, .10 + .14 * rc); }
    let yaw = Math.sin(t * .8 + v * 3) * .45 - S * .22 + (own ? (ra - .5) * .5 : 0), pit = -.05 - (S ? .10 * rc * rc : 0);
    if (v === 1) { const a = Math.max(0, Math.sin(t * 3.1)), b = Math.max(0, Math.sin(t * 2.3 + 2)), w = Math.sin(t * 19) * .025 * a; at(6, .20 + .06 * a, -.36 + .15 * a + w, -.20 - .08 * a, .5, -1, .5); at(3, -.20 - .03 * b, -.40 + .13 * b, -.17 - .08 * b, -.5, -1, .5); grip(1, -.5, .75, -.2, .1, .35, -1, .22); yaw = Math.sin(t * 1.7) * .22; pit = Math.sin(t * 5) * .06; }
    else if (v === 2) { at(6, .09, -.20, -.27, .6, -1, .4); grip(1, -.15, .80, .55, -.75, .35, -.45, .62); E.hold = 1; at(3, -.22, -.44, -.05, -.4, -.4, 1); yaw = .12; pit = -.55; }
    else if (v === 3) { at(3, .115, -.235, -.195, -.9, -.7, -.2); at(6, -.125, -.275, -.225, .9, -.7, -.2); grip(0, .1, 1, .1, 1, .12, .10, .3); grip(1, .1, 1, -.1, -1, .05, .05, .3); }
    else if (v === 4) { at(3, .02, -.46, .165, -.8, 0, .55); at(6, -.03, -.485, .175, .8, 0, .55); grip(0, 0, .8, 1, 1, -.5, .1, .4); grip(1, 0, .8, 1, -1, -.6, .1, .5); }
    else if (squat) { at(3, -.13, -.30, -.42, -.9, -.4, .3); at(6, .12, -.27 + .03 * Math.sin(t * 6), -.43, .9, -.4, .3); pit = -.12; }
    else if (v === 6) { at(6, .235, -.40, -.02, 1, 0, .55); grip(1, .2, -.3, -1, -.75, -.6, -.35, .15); }
    else if (v === 7) { at(3, -.215, -.455, -.075, -.7, .1, .75); grip(0, .25, .2, -1, .28, -1, -.2, .35); at(6, .105 + .01 * Math.sin(t * 2), .055, -.185, .9, -.6, -.1); grip(1, -.3, .5, -.6, -.45, .85, .25, .55); pit = -.10; } // thumb in the pocket, the other hand at the chin
    else if (v === 8) { at(6, .16, -.315, -.225, .9, -.5, .1); grip(1, .1, .9, -.3, -1, .1, -.1, .3); at(3, -.215, -.46, -.03, -.5, 0, 1); pit = -.03; } // one forearm across the belly, the other arm down
    else if (v === 9) { at(6, .225, -.42, .045, 1, .1, .6); grip(1, .2, .5, -1, -.35, -.9, .25, .4); at(3, -.235, -.40, -.02, -1, 0, .55); grip(0, -.2, -.3, -1, .75, -.6, -.35, .15); } // one hand on the hip, the other in the back pocket
    if (o.bag && v !== 2 && !squat) { arm(p, 6, 1, .02, .10, .06); E.hold = 2; grip(1, 0, 0, -1, 0, -1, 0, 1); } gaze(yaw, pit);
  }
  // the raised palm that stops traffic
  if (wave) { const s = Math.sin(ph * 1.5) * .05; reach(p, 6, .30 + s, p[4] + .20, p[5] - .22, UA, FA, 1, -.5, .2); grip(1, -1, .1, 0, s * 2, 1, -.1, .05); E.hold = 0; } apply(mat, p, out); note(mat, out);
}
const NONE = {}, HALF = [.5, .5, .5];
// a hand at the end of an arm that simply hangs or swings: thumb forward, palm to the thigh, fingers loose
const loose = (p, q, c) => { const i = (q ? 7 : 4) * 3; grip(q, q ? -.34 : .34, .16, -1, p[i + 3] - p[i], p[i + 4] - p[i + 1] - .10, p[i + 5] - p[i + 2] + .03, c + .12); };
const BONES = [[0, 1], [1, 2], [1, 3], [1, 6], [3, 6], [3, 4], [4, 5], [6, 7], [7, 8], [0, 9], [0, 12], [9, 12], [9, 10], [10, 11], [12, 13], [13, 14], [3, 9], [6, 12], [3, 12], [6, 9], [0, 2], [2, 3], [2, 6]];
export class Ragdoll {
  constructor(j, vel, r) { this.p = Float32Array.from(j); this.o = new Float32Array(45); this.t = 0; const dt = 1 / 60; for (let i = 0; i < 15; i++) { this.o[i * 3] = this.p[i * 3] - (vel.x + r.r(-2.4, 2.4)) * dt; this.o[i * 3 + 1] = this.p[i * 3 + 1] - (vel.y + r.r(-1, 2.6) + (i === 2 ? 1 : 0)) * dt; this.o[i * 3 + 2] = this.p[i * 3 + 2] - (vel.z + r.r(-2.4, 2.4)) * dt; } this.L = BONES.map(([a, b]) => Math.hypot(j[a * 3] - j[b * 3], j[a * 3 + 1] - j[b * 3 + 1], j[a * 3 + 2] - j[b * 3 + 2])); this.acc = 0; }
  step(dt, gy) { this.acc = Math.min(this.acc + dt, .06); while (this.acc >= 1 / 60) { this.acc -= 1 / 60; this.t += 1 / 60; const p = this.p, o = this.o; for (let i = 0; i < 45; i += 3) { const x = p[i], y = p[i + 1], z = p[i + 2]; const g = y < gy + .13; const f = g ? .90 : .996; p[i] += (x - o[i]) * f; p[i + 1] += (y - o[i + 1]) * .996 - 17 / 3600; p[i + 2] += (z - o[i + 2]) * f; o[i] = x; o[i + 1] = y; o[i + 2] = z; if (p[i + 1] < gy + .1) { const v = p[i + 1] - o[i + 1]; p[i + 1] = gy + .1; o[i + 1] = p[i + 1] + v * .34; } }
      for (let k = 0; k < 4; k++) for (let b = 0; b < BONES.length; b++) { const a = BONES[b][0] * 3, c = BONES[b][1] * 3; const dx = p[c] - p[a], dy = p[c + 1] - p[a + 1], dz = p[c + 2] - p[a + 2], d = Math.hypot(dx, dy, dz) || .001, q = (d - this.L[b]) / d * .5; p[a] += dx * q; p[a + 1] += dy * q; p[a + 2] += dz * q; p[c] -= dx * q; p[c + 1] -= dy * q; p[c + 2] -= dz * q; } } }
  speed() { return Math.hypot(this.p[0] - this.o[0], this.p[2] - this.o[2]) * 60; }
}
const SHIRT = [0xdedcd4, 0x5b7fa6, 0x9a4a40, 0x8a8f94, 0x5c8a68, 0xb7a9b4, 0x6f5c85, 0xaebccb, 0x7a3f3c, 0x4d6a78, 0x39424f, 0x8f9a86, 0xcfc4a8], SARI = [0xb8383a, 0xcc6f35, 0x2f7d62, 0xa83a6c, 0xd3a43a, 0x44609a, 0xddd5c0, 0x7a4a86, 0x3a8a94, 0xc98a8a], PANT = [0x2d3a52, 0x4a4238, 0x20242b, 0x6b5a44, 0x9a9284, 0x3b4657], WHITE = [0xe4e0d4, 0xd8d2c0, 0xcfd4d8, 0xc9b48c];
const pickKind = (r, L) => { let u = r(); for (const [k, w] of L) if ((u -= w) < 0) return k; return L[0][0]; };
const MEN = [['shirt', .27], ['tee', .20], ['check', .18], ['kurta', .12], ['student', .09], ['old', .08], ['vendor', .06]], WOMEN = [['sari', .48], ['salwar', .34], ['girl', .18]];
// clothes and build for one person; used for the pavement and for the festival crowd
export function dress(r, f, kind) {
  const k = kind || pickKind(r, f ? WOMEN : MEN), o = { kind: k, id: Math.floor(r() * 1e9) }; if (f) { o.shirt = r.pick(SARI); o.pants = k === 'girl' ? r.pick([0x2d3a52, 0x3d4a63, 0x20242b]) : r() < .5 ? r.pick(WHITE) : r.pick(SARI); o.acc = r.pick(SARI); if (o.acc === o.shirt) o.acc = 0xcaa24a; }
  else if (k === 'kurta' || k === 'old') { o.shirt = r() < .7 ? r.pick(WHITE) : r.pick([0x8fa5b8, 0xb58a5a, 0x7a8a72]); o.pants = 0xe0dccf; o.acc = r.pick([0x6b4a3a, 0x7a7466, 0x8a5a3a, 0x4a5a4a]); } else if (k === 'vendor') { o.shirt = 0xe2ddd0; o.pants = r.pick([0x5a7a9a, 0x7a4a4a, 0x4a7a6a, 0x8a7a9a, 0xb9b4a4]); o.acc = r.pick([0xb8503a, 0xc9a45a, 0x5a7a5a]); } else { o.shirt = r.pick(SHIRT); o.pants = r.pick(PANT); o.acc = 0x8a2f3a; }
  return o;
}
// Pedestrians on the pavement: walk, gossip at stalls, jump clear when a bike mounts the kerb.
export class Crowd {
  constructor(world, limbs) { this.w = world; this.l = limbs; this.m = new THREE.Matrix4(); this.e = new THREE.Euler(); this.q = {}; this.j = new Float32Array(45); this.sync(); }
  // people of freshly built blocks join in as the street streams
  sync() { this.a = this.w.spots.sort((a, b) => a.s - b.s); for (const p of this.a) { if (p.h) continue; const r = rng(p.seed * 1e6), f = !p.pre && p.mode !== 'vendor' && r() < .38; p.look = p.pre ? { kind: p.dhak ? 'kurta' : undefined, ...p.pre, id: Math.floor(r() * 1e9), acc: 0x8a2f3a } : dress(r, f, p.mode === 'vendor' ? r() < .6 ? 'vendor' : 'check' : 0); p.fem = f; p.h = f ? r.r(.87, .96) : r.r(.93, 1.045); p.dir = r() < .5 ? 1 : -1; p.ph = r.r(0, 60); p.jump = 0; p.wave = r() < .05; const bag = r() < .16 && !/girl|student/.test(p.look.kind); p.o = { fem: f, bag, leg: p.look.id & 1 ? 1 : -1, v: p.mode === 'vendor' ? 0 : [0, 1, 1, 2, 3, 4, 6, 1, 0, 2][r.i(10)] }; { const h = hash(p.look.id | 0); p.o.r = [(h % 97) / 96, ((h >>> 8) % 89) / 88, ((h >>> 16) % 83) / 82]; p.pace = .86 + .26 * p.o.r[1]; } if (!f && p.mode === 'stand' && r() < .07) p.o.v = 5; if (p.o.v === 0 && p.mode === 'stand' || p.o.v === 1 && p.look.id & 4) p.o.v = [7, 8, 9, 0][(p.look.id >> 4) & 3]; p.new = 1; } for (let i = 1; i < this.a.length; i++) { const p = this.a[i]; if (!p.new) continue; p.new = 0; if (p.mode !== 'stand') continue; for (let j = i - 1; j >= 0 && p.s - this.a[j].s < .9; j--) { const q = this.a[j]; if (q.side === p.side && q.mode !== 'walk' && Math.abs(q.off - p.off) < .75) { p.off += p.off < q.off ? -.8 : .8; if (p.off < .6) p.off += 1.6; break; } } } }
  update(dt, time, s0, bikers, far, cap = 60) {
    if (this.w.still) this.watchers(far);
    const t = this.w.track, a = this.a; let lo = 0, hi = a.length; while (lo < hi) { const m = lo + hi >> 1; a[m].s < s0 - 24 ? lo = m + 1 : hi = m; } let n = 0;
    for (let i = lo; i < a.length && a[i].s < s0 + far && n < cap; i++, n++) {
      const p = a[i], walk = p.mode === 'walk', go = time * 1.15 * (p.pace || 1) + p.seed * 40, u = walk ? go % 28 : 0, tri = u < 14 ? u - 7 : 21 - u, s = p.s + tri * p.dir, x0 = this.around(p, s, p.side * (t.w(s) + p.off)); let near = 0; for (const b of bikers) { const ds = s - b.s; if (ds > -1 && ds < b.v * .55 + 2 && Math.abs(b.x - x0) < 2.4 && b.state === 'ride') near = 1; } p.jump = clamp(p.jump + (near ? dt * 5 : -dt * .5), 0, 1); const x = x0 + p.side * p.jump * 2.1; t.pos(s, x, this.q);
      // they walk fourteen metres and turn round: the turn takes a step and a half
      let face; if (walk) { const w = u < 1 ? u + 28 : u, k = sm(13.5, 14.5, w) + sm(27.5, 28.5, w), on = p.dir > 0 ? 0 : Math.PI; face = this.q.a + on + k * Math.PI; if (u < .5) face = this.q.a + on + (1 + sm(27.5, 28.5, u + 28)) * Math.PI; } else face = this.q.a + (p.mode === 'vendor' ? p.side * Math.PI / 2 : p.seed * 6);
      if (p.shut && p.jump <= 0) continue; const jump = p.jump > .05; this.m.makeRotationY(jump ? this.q.a - p.side * Math.PI / 2 : face); this.m.scale(X.set(p.h, p.h, p.h)); this.m.setPosition(this.q.x, this.q.y + .14 + Math.sin(p.jump * Math.PI) * .5, this.q.z); walkPose(jump ? time * 14 + p.ph : walk ? go * 6.28319 / (strideOf(p.fem) * p.h) + p.ph : time * 5.6 + p.ph, jump, this.m, this.j, !walk && !jump, p.wave && !near && !walk && p.mode !== 'vendor', p.o);
      if (p.dhak) this.beat(time, p); this.l.person(this.j, p.look); if (p.dhak) this.l.drum(this.j, time, p.seed);
    }
  }
  // step round what stands on the pavement: behind a row of parked bikes, clear of carts, poles and trees. Only the drawn place moves
  around(p, s, x) {
    const O = this.w.obstacles, Q = this.w.props || NOPROP, n = O.length + Q.length; if (p.on !== n) { p.on = n; const near = o => o.kind !== 'hole' && Math.abs(o.s - p.s) < 13 && o.x * p.side > 0; p.by = [...O.filter(near), ...Q.filter(near)]; } const vend = p.mode === 'vendor', W = this.w.track.w(s); p.shut = false;
    for (let pass = 0; pass < 2; pass++) for (const o of p.by) {
      const bike = o.kind === 'bike', prop = o.kind === 'prop', stall = o.kind === 'stall', wide = bike || prop || stall, hs = bike ? 2.3 : stall || prop ? o.r + .1 : .15, c = o.s + (bike ? .7 : 0), w = 1 - sm(hs, hs + (wide ? 1.4 : .9), Math.abs(s - c)); if (w <= 0 || vend && !bike) continue;
      const lim = bike ? 1.45 : stall ? .95 : prop ? .85 : o.r + .32, d = (x - o.x) * p.side; let to = bike || d >= -.1 ? 1 : -1; if (!bike && (o.x * p.side - W) + lim * to > 4.1) to = -1; if (d * to >= lim) continue; if (pass) { if (w > .7 && Math.abs(d) < lim * .8) p.shut = true; continue; } x += p.side * to * (lim - d * to) * w;
    } const off = x * p.side - W; if (off < .35) x += p.side * (.35 - off); return x;
  }
  // festival watchers: places left by puja.js
  watchers(far) { const c = uni.cam.value, m = this.m; for (const p of this.w.still) { const dx = p.x - c.x, dz = p.z - c.z, d = dx * dx + dz * dz; if (d > far * far || d < 1) continue; if (!p.o) { p.o = dress(rng(Math.abs(Math.round(p.x * 971 + p.z * 337))), p.fem); if (!/kurta|old|vendor/.test(p.o.kind)) p.o.shirt = p.c; } m.makeRotationY(p.a).scale(X.set(p.h, p.h, p.h)).setPosition(p.x, p.y, p.z); this.l.walker(m, 0, 0, p.o, 1); } }
  // two sticks on the dhak
  beat(time, p) { const j = this.j, e = this.m.elements; if (j.ex) j.ex.grip[0] = j.ex.grip[1] = null; const a = time * 7.8 + p.seed, h = p.h; for (const [i, s] of [[3, -1], [6, 1]]) { const up = Math.max(0, Math.sin(a + (s > 0 ? 1.6 : 0))) * .16, x = s * .36, y = (s < 0 ? 1.16 : 1.02) + up, z = -.34; reach(j, i, e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14], UA * h, FA * h, e[0] * s * .7 + e[8] * .4, -.6, e[2] * s * .7 + e[10] * .4); } }
}
