// Vehicles from site/assets/veh.bin (sources in art/veh_*.py). A packed mesh holds one half of everything symmetric, an octahedral normal, the
// colour of everything that is not paint, and 'tint': how much of the vehicle's own colour goes on top. This unpacks it into an ordinary
// geometry, once per colour and level of detail, before the race; nothing here runs per frame except lodOf().
import * as THREE from 'three';
import { mesh, info, names } from './assets.js';
import { UV } from './atlas.js';
import { BIKE_FIT } from './models.js';
import { RIVALS } from './config.js';
import { SLOTS } from './vehart.js';
const base = new Map(); let made = new Map(), stamp = '';
const C = new THREE.Color();
const LIN = new Float32Array(256).map((_, i) => { const c = i / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; });
// numbers are stored as differences, one byte plane after the other: k columns of z bytes
function undelta(a, k, z) { const n = a.length / k / z, o = z === 2 ? new Uint16Array(n * k) : new Uint8Array(n * k); for (let j = 0; j < k; j++) { let v = 0; for (let i = 0; i < n; i++) { v += a[j * n + i] + (z === 2 ? a[(k + j) * n + i] << 8 : 0); o[i * k + j] = v; } } return o; }
// half -> whole, normals decoded. Kept for good: position, normal, surface and index are shared by every colour
function open(name) {
  let o = base.get(name); if (o) return o; const g = mesh('veh', name), I = info('veh', name), A = g.attributes, n = A.aS.count, m = I.m || 0, N = n + m, mi = I.mi || 0, ix = undelta(g.index.array, 3, 2), L = ix.length;
  const p = new Float32Array(N * 3), no = new Float32Array(N * 3), c = new Float32Array(N * 3), t = new Float32Array(N), s = new Uint8Array(N), P = undelta(A.pq.array, 3, 2), O = undelta(A.on.array, 2, 2), K = undelta(A.cq.array, 3, 1), T = undelta(A.tint.array, 1, 1), [lx, ly, lz] = I.lo, [sx, sy, sz] = I.sc, S = A.aS.array;
  for (let i = 0; i < N; i++) { const h = i >= n, j = h ? i - n : i, a = i * 3, b = j * 3, k = h ? -1 : 1; p[a] = (lx + P[b] * sx) * k; p[a + 1] = ly + P[b + 1] * sy; p[a + 2] = lz + P[b + 2] * sz; let x = O[j * 2] / 32767.5 - 1, y = O[j * 2 + 1] / 32767.5 - 1; const z = 1 - Math.abs(x) - Math.abs(y); if (z < 0) { const q = x; x = (1 - Math.abs(y)) * (q >= 0 ? 1 : -1); y = (1 - Math.abs(q)) * (y >= 0 ? 1 : -1); } const l = 1 / Math.hypot(x, y, z); no[a] = x * l * k; no[a + 1] = y * l; no[a + 2] = z * l; c[a] = LIN[K[b]]; c[a + 1] = LIN[K[b + 1]]; c[a + 2] = LIN[K[b + 2]]; t[i] = T[j] / 255; s[i] = S[j]; }
  { // handlebars of a real width: what sits on the bar (grips, levers, mirrors) moves in whole, the tube between is pressed together
    const h = /^bike_(\w+)_front_/.exec(name), F = h && BIKE_FIT[h[1]]; if (F) { const [gx, gy] = F.grip, x0 = h[1] === 'sport' ? .125 : .14, x1 = gx - .06; for (let a = 0; a < N * 3; a += 3) if (p[a + 1] > gy - .05) { const x = Math.abs(p[a]), t = Math.min(1, Math.max(0, (x - x0) / (x1 - x0))); p[a] -= Math.sign(p[a]) * F.slim * t; } } }
  const ind = new (N > 65535 ? Uint32Array : Uint16Array)(L + mi); ind.set(ix); for (let i = 0; i < mi; i += 3) { ind[L + i] = ix[i] + n; ind[L + i + 1] = ix[i + 2] + n; ind[L + i + 2] = ix[i + 1] + n; }
  o = { p, no, c, t, s, ind, N, n, m, tags: I.tags || [], info: I }; base.set(name, o); return o;
}
// parts: names or [name, 4x4 matrix or null, own paint colour]. o.col: paint (hex). o.tags: { tag in the model: name in the atlas }
export function vehicle(key, parts, o = {}) {
  const st = UV.plate0 ? ['white', 'plate0', 'plb9', 'tailL', 'meter', 'l_cityBus', 'l_truckTop', 'l_tempo', 'truckArt'].map(k => UV[k]?.join()).join(';') : ''; if (st !== stamp) { for (const g of made.values()) g.dispose(); made = new Map(); stamp = st; } // a new street has a new atlas
  const id = key + '|' + (o.col ?? '') + '|' + (o.tags ? JSON.stringify(o.tags) : ''); let g = made.get(id); if (g) return g; const B = parts.map(p => Array.isArray(p) ? open(p[0]) : open(p)); let N = 0, L = 0; for (const b of B) { N += b.N; L += b.ind.length; }
  const p = new Float32Array(N * 3), no = new Float32Array(N * 3), c = new Float32Array(N * 3), u = new Float32Array(N * 2), s = new Uint8Array(N), ind = new (N > 65535 ? Uint32Array : Uint16Array)(L), W = UV.white || [0, 0, 0, 0], wu = (W[0] + W[2]) / 2, wv = (W[1] + W[3]) / 2; let v = 0, k = 0; C.setHex(o.col ?? 0xffffff); const lum = C.r * .3 + C.g * .59 + C.b * .11, main = [C.r, C.g, C.b].map(v => Math.min(.72, Math.max(.02, (v * .86 + lum * .14) * (lum > .5 ? .92 : .78)))); // sun-faded, deeper than the menu swatch, so that metal stands out against it
 
  B.forEach((b, q) => {
    const M = Array.isArray(parts[q]) ? parts[q][1] : null, pc = Array.isArray(parts[q]) && parts[q][2] !== undefined ? C.setHex(parts[q][2]) : null, [cr, cg, cb] = pc ? [pc.r, pc.g, pc.b] : main; p.set(b.p, v * 3); no.set(b.no, v * 3); s.set(b.s, v); for (let i = 0; i < b.N; i++) { const a = i * 3, t = b.t[i], d = (v + i) * 3; c[d] = b.c[a] + t * cr; c[d + 1] = b.c[a + 1] + t * cg; c[d + 2] = b.c[a + 2] + t * cb; u[(v + i) * 2] = wu; u[(v + i) * 2 + 1] = wv; }
    if (M) { const e = M.elements; for (let i = v * 3; i < (v + b.N) * 3; i += 3) { const x = p[i], y = p[i + 1], z = p[i + 2], X = no[i], Y = no[i + 1], Z = no[i + 2]; p[i] = e[0] * x + e[4] * y + e[8] * z + e[12]; p[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; p[i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; const a = e[0] * X + e[4] * Y + e[8] * Z, f = e[1] * X + e[5] * Y + e[9] * Z, h = e[2] * X + e[6] * Y + e[10] * Z, l = 1 / (Math.hypot(a, f, h) || 1); no[i] = a * l; no[i + 1] = f * l; no[i + 2] = h * l; } }
    for (const [tag, at, uv] of b.tags) { const R = UV[o.tags?.[tag] || tag] || UV[tag + '0'] || W, off = [at, ...(at < b.m ? [at + b.n] : [])]; for (const a of off) for (let i = 0; i < uv.length; i += 2) { const d = (v + a) * 2 + i; u[d] = R[0] + (R[2] - R[0]) * uv[i]; u[d + 1] = R[1] + (R[3] - R[1]) * uv[i + 1]; } }
    for (let i = 0; i < b.ind.length; i++) ind[k + i] = b.ind[i] + v; v += b.N; k += b.ind.length;
  });
  const sf = key[0] === 'w' ? Float32Array.from(s, v => v - .4) : s; // wheels: see vehshade.js
  g = new THREE.BufferGeometry(); for (const [n, a, z] of [['position', p, 3], ['normal', no, 3], ['uv', u, 2], ['color', c, 3], ['aS', sf, 1]]) g.setAttribute(n, new THREE.BufferAttribute(a, z)); g.setIndex(new THREE.BufferAttribute(ind, 1)); g.computeBoundingSphere(); g.userData.shared = true; made.set(id, g); return g;
}
export const has = n => names('veh').includes(n);
// level of detail for a distance, with some slack so that nothing flickers between two levels at the border
export function lodOf(q, d, was = 0) { const a = q.lod[0] * (q.small ? .40 : .50), b = q.lod[1] * (q.small ? .32 : .40); return d < a * (was === 0 ? 1.08 : .92) ? 0 : d < b * (was <= 1 ? 1.06 : .94) ? 1 : 2; }
/* ---------- motorcycles ---------- */
const three = f => [f(0), f(1), f(2)], plate = p => ({ plate: 'plate' + p, plateb: 'plb' + p });
// the plate of a rider: fixed by the name, so the same on every screen. In a race alone the player keeps his own; police have theirs
export function plateOf(b, all = []) { const n = b.name || '', i = RIVALS.findIndex(r => r.name === n); if (b.police) return 1; if (!b.net && !b.ai) return 3; if (b.ai && i >= 0) return 'R' + i; let h = 7; for (let k = 0; k < n.length; k++) h = h * 31 + n.charCodeAt(k) >>> 0; const m = SLOTS - RIVALS.length; for (let k = 0; k < m; k++) { const p = 'R' + (RIVALS.length + (h + k) % m); if (!all.some(o => o !== b && o.plate === p)) return p; } return 'R' + RIVALS.length; }
// the same machine with another plate: shares every buffer but the picture coordinates
function plated(key, parts, o, pl) { const g = vehicle(key, parts, { ...o, tags: plate(3) }); if (pl === 3 || !UV['plate' + pl]) return g; const id = key + '|' + (o.col ?? '') + '|' + pl; let h = made.get(id); if (h) return h; const uv = g.attributes.uv.clone(), b = open(parts[0]), to = plate(pl); for (const [tag, at, u] of b.tags) { const R = UV[to[tag]]; if (R) for (const a of at < b.m ? [at, at + b.n] : [at]) for (let i = 0; i < u.length; i += 2) uv.setXY(a + i / 2, R[0] + (R[2] - R[0]) * u[i], R[1] + (R[3] - R[1]) * u[i + 1]); } h = new THREE.BufferGeometry(); for (const k in g.attributes) h.setAttribute(k, k === 'uv' ? uv : g.attributes[k]); h.setIndex(g.index); h.boundingSphere = g.boundingSphere; h.userData.shared = true; made.set(id, h); return h; }
export const bikeBody = (style, col, police, pl = 3) => three(q => police ? vehicle('b' + style + q + 'p', [`bike_${style}_body_${q}`, ...(q < 2 ? ['bike_police_' + q] : [])], { col, tags: plate(1) }) : plated('b' + style + q, [`bike_${style}_body_${q}`], { col }, pl));
export const bikeFront = (style, col, police, pl = 3) => three(q => police ? vehicle('f' + style + q, [`bike_${style}_front_${q}`], { col, tags: plate(1) }) : plated('f' + style + q, [`bike_${style}_front_${q}`], { col }, pl));
export const bikeWheel = (style, rear, col) => three(q => vehicle('w' + style + q + (rear ? 'r' : 'f'), [`bike_${style}_${rear ? 'wr' : 'wf'}_${q}`], { col: style === 'naked' ? col : 0 }));
// a parked motorcycle or scooter as one plain part for propkit.js, leaning on its side stand. pic: names of the atlas pictures it may use
export function parkedPart(kind, L, pic) {
  const wb = BIKE_FIT[kind]?.wb, q = Math.min(2, L), T = wb ? [[`bike_${kind}_body_${q}`, 0, 0], [`bike_${kind}_front_${q}`, 0, 0], [`bike_${kind}_wf_${q}`, .33, -wb], [`bike_${kind}_wr_${q}`, .33, wb]] : [['scooter_' + q, 0, 0], ['wheel_scoot_1', .25, -.63, .10, .25], ['wheel_scoot_1', .25, .60, .11, .25]], B = T.map(t => open(t[0])), n = B.reduce((a, b) => a + b.N, 0), m = B.reduce((a, b) => a + b.ind.length, 0);
  const o = { n, p: new Float32Array(n * 3), no: new Float32Array(n * 3), c: new Float32Array(n * 3), s: new Uint8Array(n), i: new Uint32Array(m), sl: new Uint8Array(n), f: new Float32Array(n), v: new Float32Array(n) }, cs = Math.cos(.11), sn = Math.sin(.11); let v = 0, k = 0;
  B.forEach((b, j) => { const [, y, z, w = 1, r = 1] = T[j]; for (let i = 0; i < b.N; i++) { const a = i * 3, d = (v + i) * 3, X = b.p[a] * w, Y = b.p[a + 1] * r + y, t = b.t[i]; o.p[d] = X * cs - Y * sn; o.p[d + 1] = X * sn + Y * cs; o.p[d + 2] = b.p[a + 2] * r + z; o.no[d] = b.no[a] * cs - b.no[a + 1] * sn; o.no[d + 1] = b.no[a] * sn + b.no[a + 1] * cs; o.no[d + 2] = b.no[a + 2]; for (let e = 0; e < 3; e++) o.c[d + e] = b.c[a + e] + t * .8; const g = (b.c[a] + b.c[a + 1] + b.c[a + 2]) / 3; if (t > .01) { o.sl[v + i] = 1; o.f[v + i] = t * .8 / (g + t * .8); } }
    for (const [tag, at, uv] of b.tags) { const x = pic.findIndex(e => e === tag || e === tag + '3'); if (x < 0) continue; for (const a of at < b.m ? [at, at + b.n] : [at]) for (let i = 0; i < uv.length / 2; i++) { const e = v + a + i; o.sl[e] = 10 + x; o.f[e] = uv[i * 2]; o.v[e] = uv[i * 2 + 1]; if (/^bd/.test(tag)) for (let h = 0; h < 3; h++) o.c[e * 3 + h] = Math.max(.3, o.c[e * 3 + h]); } }
    o.s.set(b.s, v); for (let i = 0; i < b.ind.length; i++) o.i[k + i] = b.ind[i] + v; v += b.N; k += b.ind.length; });
  return o;
}
/* ---------- traffic ---------- */
// Sizes (hw, hl, h) are part of the game: the server has the same numbers. lod: three geometries; glass: see-through panes, near only
const at = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z), SHIRTS = [0x8a8f96, 0x5e7c97, 0xa79a7c, 0x6e4a48, 0x49604f];
function pack(key, near, o, u) { // near(q): list of parts at level q
  const t = o.tags || {}; u.lod = three(q => vehicle(key + q, near(q), { col: o.col, tags: t })); u.glass = o.glass ? vehicle('g' + key, [o.glass]) : null; const g = u.lod[0]; if (!g.userData.hw) for (const l of u.lod) l.userData = { ...u, shared: true }; return g;
}
const man = (k, x, y, z, shirt, far = false) => q => q === 0 ? [[`man_${k}_0`, at(x, y, z), shirt]] : q === 1 || far ? [[`man_${k}_1`, at(x, y, z), shirt]] : [];
// small hatchback, saloon, tall family car, jeep, and the old round saloon for the taxi. Two bodies share each size
const LAMP = { hatch: { x: .717, yb: .93, zb: 1.818 }, sedan: { x: .652, yb: .87, zb: 2.074 }, mpv: { x: .783, yb: 1.05, zb: 2.018 }, jeep: { x: .788, yb: .92, zb: 1.884 }, amb: { x: .652, yb: .70, zb: 1.984 } }; for (const k in LAMP) Object.assign(LAMP[k], { bw: .085, bh: .055 });
export function car(col, o = {}) {
  const tall = !!o.suv, k = o.taxi ? 'amb' : tall ? (o.p | 0) % 2 ? 'jeep' : 'mpv' : o.sedan ? 'sedan' : 'hatch', w = tall ? 1.78 : 1.66, L = tall ? 2.05 : o.sedan ? 2.08 : 1.84, H = tall ? 1.76 : 1.49, r = tall ? .35 : .305, zw = k === 'amb' ? 1.30 : L * .655, b = tall ? .16 : 0, m = man('car', .36, .60 + b - (k === 'amb' ? .02 : 0), tall ? .12 : .20, SHIRTS[(o.p | 0) % 5]);
  const u = { hw: w / 2, hl: L, h: H, wheels: [-1, 1].flatMap(x => [-zw, zw].map(z => [x * (w / 2 - .115), r, z, r, .19])), wk: k === 'jeep' || k === 'amb' || o.p % 3 === 0 ? 'steel' : 'alloy', lamp: { x: .66, yf: .72, zf: -L - .03, ...LAMP[k] } };
  return pack('car' + k + (o.p | 0) + (o.taxi ? 't' : ''), q => [`car_${k}_${q}`, ...(o.taxi ? ['taxi_0'] : []), ...(q < 2 ? m(q) : [])], { col, tags: plate(o.p | 0), glass: 'glass_' + k }, u);
}
export function auto(col, top, e = false) { const k = e ? 'erick' : 'auto', m = e ? man('auto', 0, .67, -.40, 0x7c8d9b, true) : man('auto', 0, .70, -.28, 0x8a7a55, true); return pack(k, q => [`${k}_${q}`, ...m(q)], { col, tags: { ...plate(e ? 4 : 2), sign: 'l_autoBk' }, glass: 'glass_' + k }, { hw: .66, hl: 1.38, h: 1.84, wheels: [[0, .235, -1.08, .235, .11], [-.54, .235, .98, .235, .12], [.54, .235, .98, .235, .12]], wk: 'steel', lamp: e ? { x: .46, yf: .72, zf: -1.26, yb: .64, zb: 1.39 } : { x: .52, yf: .74, zf: -1.24, yb: .83, zb: 1.385 } }); }
export function bus(col, livery, o = {}) {
  const w = o.w || 2.45, L = o.L || 4.7, h = o.h || 2.98, small = L < 3, k = small ? 'van' : o.back ? 'school' : o.rack ? 'rack' : 'city', hw = w / 2, r = small ? .29 : .46, m = small ? man('car', hw * .52, .97, -L + 1.08, SHIRTS[2]) : man('car', hw * .52, 1.24, -L + .92, SHIRTS[4]), riders = small ? [[.58, 1.03, -.75, 1], [-.55, 1.03, .22, 3]] : [[.58, 1.30, 1.72, 0], [-.60, 1.30, 2.55, 2], [.56, 1.30, 4.3, 3]].map(a => [a[0], a[1], a[2] - L, a[3]]); // a few passengers at the windows
  return pack('bus' + k, q => [`bus_${k}_${q}`, ...(q < 2 ? [...m(q), ...riders.map(a => ['man_car_1', at(a[0] * hw, a[1], a[2]), SHIRTS[a[3]]])] : [])], { col, tags: { ...plate(8), livery, back: o.back }, glass: 'glass_bus_' + k }, { hw, hl: L + .05, h, wheels: [-1, 1].flatMap(x => [-L * .66, L * .56].map(z => [x * (hw - .16), r, z, r, .26])), wk: small ? 'steel' : 'truck', lamp: { x: hw * .86 - .10, yf: small ? .8 : 1.02, zf: -L - .16, yb: small ? .75 : .84, zb: L + .10 } });
}
export function truck(col, load) { const L = 4.15, hw = 1.21, m = man('car', .50, 1.32, -L + 1.0, SHIRTS[3]); return pack('truck' + load, q => ['truck_' + q, `load_${load}_${q}`, ...(q < 2 ? m(q) : [])], { col, tags: { ...plate(5), top: 'l_truckTop', art: 'truckArt', back: 'l_truckHi', horn: 'l_hornok' }, glass: 'glass_truck' }, { hw: 1.24, hl: L + .1, h: 2.95, wheels: [-1, 1].flatMap(x => [[-3.0, .16], [1.75, .28], [2.85, .28]].map(([z, d]) => [x * (hw - d), .5, z, .5, d > .2 ? .44 : .28])), wk: 'truck', lamp: { x: .98, yf: 1.12, zf: -L - .10, yb: .65, zb: 4.175 } }); }
export function tempo(col) { const L = 2.0, m = man('car', .34, .82, -1.16, SHIRTS[1]); return pack('tempo' + col, q => ['tempo_' + q, ...(q < 2 ? m(q) : [])], { col, tags: { ...plate(8), sign: 'l_tempo' }, glass: 'glass_tempo' }, { hw: .80, hl: 2.05, h: 1.88, wheels: [-1, 1].flatMap(x => [-1.38, 1.28].map(z => [x * .64, .28, z, .28, .16])), wk: 'steel', lamp: { x: .64, yf: .80, zf: -L - .08, yb: .53, zb: 2.03 } }); }
export function tractor() { const m = man('tractor', 0, 1.07, -1.0, 0xa8a596, true); return pack('tractor', q => ['tractor_' + q, ...m(q)], { col: 0x9c2a22, tags: { sign: 'l_hornok' } }, { hw: .98, hl: 3.3, h: 2.1, wheels: [[-.75, .70, -1.05, .70, .36], [.75, .70, -1.05, .70, .36], [-.5, .37, -2.8, .37, .2], [.5, .37, -2.8, .37, .2], [-.8, .42, 2, .42, .24, 'truck'], [.8, .42, 2, .42, .24, 'truck']], wk: 'tractor', lamp: { x: .74, yf: 1.2, zf: -3.0, yb: .73, zb: 3.31 } }); }
export function cycle(kind) { const rick = kind === 'rick', zs = rick ? -.35 : .18, m = man(rick ? 'rick' : 'cycle', 0, .955, zs + .08, rick ? 0x8d8a76 : 0x5e7c97, true); return pack(rick ? 'rick' : 'cycle', q => [`${rick ? 'rick' : 'cycle'}_${q}`, ...m(q)], { tags: { sign: 'l_autoBk' } }, { hw: rick ? .52 : .28, hl: rick ? 1.25 : .88, h: 1.75, wheels: [], wk: 'steel', lamp: null }); }
export function scooter(col, shirt) { const m = man('scooter', 0, .80, .12, shirt, true); return pack('scooter' + shirt, q => ['scooter_' + q, ...m(q)], { col, tags: plate(3) }, { hw: .34, hl: .9, h: 1.78, wheels: [[0, .25, -.63, .25, .10], [0, .25, .60, .25, .11]], wk: 'scoot', lamp: { x: .10, yf: .76, zf: -.6, yb: .76, zb: .94 } }); }
export const WHEELS = ['alloy', 'steel', 'truck', 'tractor', 'scoot'];
export const wheel = (k, q) => vehicle('w' + k + q, [`wheel_${k}_${q}`]);
// parked cars that become part of the street mesh: the far model with its wheels, added to a Builder
export function carInto(b, col, o = {}) {
  const g = car(col, o), u = g.userData, put = (h, M) => { const A = h.attributes, n = A.position.count, s = b.n; b.grow(n); const P = A.position.array, N = A.normal.array, K = A.color.array, U = A.uv.array, S = A.aS.array, e = M?.elements; for (let i = 0; i < n; i++) { const a = i * 3; let x = P[a], y = P[a + 1], z = P[a + 2], nx = N[a], ny = N[a + 1], nz = N[a + 2]; if (e) { x = x * e[0] + e[12]; y = y * e[5] + e[13]; z = z * e[10] + e[14]; } b.mt = S[i]; b.v(x, y, z, nx, ny, nz, U[i * 2], U[i * 2 + 1], [K[a], K[a + 1], K[a + 2]]); } const I = h.index.array; for (let i = 0; i < I.length; i++) b.i.push(I[i] + s); };
  const mt = b.mt; put(u.lod[2]); for (const [x, y, z, r, w] of u.wheels) put(wheel(u.wk, 1), new THREE.Matrix4().makeScale(w, r, r).setPosition(x, y, z)); b.mt = mt;
}
// one see-through material for all near windows; made with the street, before the race, so that nothing compiles later
export function glassMaterial(vmat, small) {
  if (small) return null; const m = vmat.clone(), f = vmat.onBeforeCompile; m.transparent = true; m.depthWrite = false; m.opacity = 1; m.onBeforeCompile = sh => { f(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', 'float gf=pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),3.);diffuseColor.a=clamp(.52+.40*gf+dot(reflectedLight.directSpecular+reflectedLight.indirectSpecular,vec3(.25)),0.,.96);\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => vmat.customProgramCacheKey() + 'glass'; return m;
}
