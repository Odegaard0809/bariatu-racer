// Turns a real road shape into a smooth drivable spline with elevation, width and median queries.
import { PATHS, USE, VEX, at, dem } from './geo.js';
import { clamp, lerp } from './config.js';
const STEP = 2;
const LETTER = { c: 'residential', s: 'campus', p: 'park', q: 'park', f: 'forest', g: 'open', m: 'market', i: 'industry', a: 'airfield', x: 'military', w: 'lake' };
export class Track {
  constructor(def) {
    this.def = def; const raw = this.raw = PATHS[def.path];
    // snapped to the 12 m land grid so terrain vertices and land cover line up
    const o = this.origin = [Math.round(raw[0][0] / 12) * 12, Math.round(raw[0][1] / 12) * 12]; this.h0 = dem(...raw[0]);
    let p = smooth(resample(raw.map(p => [p[0] - o[0], p[1] - o[1]]), 4), 2, 3); relax(p, def.minR || 32); p = resample(p, STEP);
    const n = this.n = p.length; this.len = (n - 1) * STEP;
    this.X = new Float32Array(n); this.Z = new Float32Array(n); this.TX = new Float32Array(n); this.TZ = new Float32Array(n);
    this.K = new Float32Array(n); this.Y = new Float32Array(n); this.B = new Float32Array(n); this.W = new Float32Array(n); this.M = new Float32Array(n);
    p.forEach((q, i) => { this.X[i] = q[0]; this.Z[i] = q[1]; });
    for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1); let x = this.X[b] - this.X[a], z = this.Z[b] - this.Z[a]; const l = Math.hypot(x, z); this.TX[i] = x / l; this.TZ[i] = z / l; }
    for (let i = 0; i < n; i++) { const a = Math.max(0, i - 4), b = Math.min(n - 1, i + 4); let d = Math.atan2(this.TX[b], -this.TZ[b]) - Math.atan2(this.TX[a], -this.TZ[a]); d = Math.atan2(Math.sin(d), Math.cos(d)); this.K[i] = d / ((b - a) * STEP); }
    this.hash = new Map(); for (let i = 0; i < n; i += 4) { const k = key(this.X[i], this.Z[i]); (this.hash.get(k) || this.hash.set(k, []).get(k)).push(i); }
    const S = k => typeof k === 'number' ? k : this.S(k);
    this.start = clamp(S(def.start || 0), 90, this.len * .4); this.finish = clamp(S(def.finish || 1e9), this.len * .5, this.len - 128);
    this.raceLen = this.finish - this.start;
    this.zones = def.zones.map(z => ({ ...z, e: this.S(z.to) })); this.zc = [];
    // which land the map shows on each side; short scraps are ignored
    const U = USE[def.path] || ['', '']; this.use = U.map(u => { let o = ''; for (let i = 0; i < u.length;) { let j = i; while (u[j] === u[i]) j++; o += (j - i >= 3 ? u[i] : '.').repeat(j - i); i = j; } return o; }); this.rawLen = raw.reduce((a, q, i) => i ? a + Math.hypot(q[0] - raw[i - 1][0], q[1] - raw[i - 1][1]) : 0, 0);
    this.bumps = []; this.islands = []; this.gaps = (def.crossings || []).map(c => this.S(c));
    const T = new Float32Array(n); for (let i = 0; i < n; i++) T[i] = this.terrain(this.X[i], this.Z[i]); for (let i = 0; i < n; i++) { let t = 0, w = 0; for (let j = -18; j <= 18; j++) { const k = 19 - Math.abs(j); t += T[clamp(i + j, 0, n - 1)] * k; w += k; } this.B[i] = t / w; }
    this.bake();
  }
  // a place name or a fraction of the race -> distance along the road
  S(k) { if (k?.end) return this.len - k.end; if (Array.isArray(k)) return this.S(k[0]) + k[1]; return typeof k === 'string' ? this.project(k).s : k > 1 ? this.len : this.at(k); }
  // fraction of race -> s
  at(f) { return this.start + f * this.raceLen; }
  project(k) { const q = typeof k === 'string' ? at(k) : k, x = q[0] - this.origin[0], z = q[1] - this.origin[1]; let b = 0, bd = 1e18; for (let i = 0; i < this.n; i++) { const d = (this.X[i] - x) ** 2 + (this.Z[i] - z) ** 2; if (d < bd) { bd = d; b = i; } } const side = (x - this.X[b]) * -this.TZ[b] + (z - this.Z[b]) * this.TX[b]; return { s: b * STEP, side: Math.sign(side) || 1, dist: Math.sqrt(bd) }; }
  terrain(x, z) { return (dem(x + this.origin[0], z + this.origin[1]) - this.h0) * VEX; }
  bake() {
    const d = this.def;
    for (let i = 0; i < this.n; i++) {
      const s = i * STEP, z = this.zone(s); let y = this.B[i];
      for (const b of this.bumps) { const u = (s - b.s) / b.len; if (b.deck) { const u = clamp(Math.min(s - b.a, b.b - s) / b.ramp, 0, 1); y += b.h * u * u * (3 - 2 * u); continue; } if (u > -1 && u < 1) y += b.h * (b.flat ? clamp((1 - Math.abs(u)) * 1.8, 0, 1) ** 2 * (3 - 2 * clamp((1 - Math.abs(u)) * 1.8, 0, 1)) : (.5 + .5 * Math.cos(u * Math.PI))); }
      this.Y[i] = y; this.W[i] = z.w || d.w; this.M[i] = (z.median ?? d.median) ? .45 : 0;
    }
    const W = this.W.slice(); for (let i = 0; i < this.n; i++) { let t = 0, c = 0; for (let j = -8; j <= 8; j++) { const q = W[clamp(i + j, 0, this.n - 1)]; t += q; c++; } this.W[i] = t / c; }
    for (const g of this.islands) for (let i = Math.max(0, Math.floor((g.s - 40) / STEP)); i < Math.min(this.n, (g.s + 40) / STEP); i++) { const ds = Math.abs(i * STEP - g.s); const e = clamp((34 - ds) / 22, 0, 1); this.W[i] += e * e * (3 - 2 * e) * (g.r + .5); this.M[i] = ds < g.r ? Math.sqrt(g.r * g.r - ds * ds) : ds < g.r + 14 ? 0 : this.M[i]; }
    for (const c of this.gaps) { const i0 = Math.floor((c - 11) / STEP); for (let i = Math.max(0, i0); i < Math.min(this.n, i0 + 11); i++) if (this.M[i] < 1) this.M[i] = 0; }
  }
  zone(s) {
    const i = clamp(Math.floor(s / 10), 0, Math.ceil(this.len / 10)); if (this.zc[i]) return this.zc[i]; let z = this.zones[this.zones.length - 1]; for (const q of this.zones) if (s < q.e) { z = q; break; }
    const j = Math.floor(s / this.len * this.rawLen / 10), L = LETTER[this.use[0][j]], R = LETTER[this.use[1][j]]; return this.zc[i] = { ...z, L: L || z.L, R: R || z.R };
  }
  _i(s) { const u = clamp(s / STEP, 0, this.n - 1.001), i = Math.floor(u); this._f = u - i; return i; }
  y(s) { const i = this._i(s); return lerp(this.Y[i], this.Y[i + 1], this._f); }
  w(s) { const i = this._i(s); return lerp(this.W[i], this.W[i + 1], this._f); }
  med(s) { return this.M[this._i(s)]; }
  k(s) { return this.K[this._i(s)]; }
  slope(s) { return (this.y(s + 1.5) - this.y(s - 1.5)) / 3; }
  // world position + heading for track coordinates (s along, x to the right)
  pos(s, x, out) { const i = this._i(s), f = this._f, tx = lerp(this.TX[i], this.TX[i + 1], f), tz = lerp(this.TZ[i], this.TZ[i + 1], f); out.x = lerp(this.X[i], this.X[i + 1], f) - tz * x; out.z = lerp(this.Z[i], this.Z[i + 1], f) + tx * x; out.y = lerp(this.Y[i], this.Y[i + 1], f); out.a = Math.atan2(-tx, -tz); return out; }
  // squared-distance test against every part of the road
  clear(x, z, r) { const c = Math.ceil(r / 40); const kx = Math.floor(x / 40), kz = Math.floor(z / 40); for (let a = -c; a <= c; a++) for (let b = -c; b <= c; b++) { const l = this.hash.get((kx + a) * 73856093 ^ (kz + b) * 19349663); if (l) for (const i of l) { const m = r + this.W[i]; if ((this.X[i] - x) ** 2 + (this.Z[i] - z) ** 2 < m * m) return false; } } return true; }
  near(x, z, r) { let bd = 1e9; const c = Math.ceil(r / 40), kx = Math.floor(x / 40), kz = Math.floor(z / 40); for (let a = -c; a <= c; a++) for (let b = -c; b <= c; b++) { const l = this.hash.get((kx + a) * 73856093 ^ (kz + b) * 19349663); if (l) for (const i of l) { const d = (this.X[i] - x) ** 2 + (this.Z[i] - z) ** 2; if (d < bd) bd = d; } } return Math.sqrt(bd); }
}
const key = (x, z) => Math.floor(x / 40) * 73856093 ^ Math.floor(z / 40) * 19349663;
function resample(p, st) { const o = [p[0]]; let need = st; for (let i = 1; i < p.length; i++) { let [ax, az] = p[i - 1]; const [bx, bz] = p[i]; let l = Math.hypot(bx - ax, bz - az); while (l >= need) { const t = need / l; ax += (bx - ax) * t; az += (bz - az) * t; o.push([ax, az]); l -= need; need = st; } need -= l; } return o; }
function smooth(p, r, it) { for (let k = 0; k < it; k++) { const q = p.map((_, i) => { let x = 0, z = 0, c = 0; const m = Math.min(r, i, p.length - 1 - i); for (let j = -m; j <= m; j++) { x += p[i + j][0]; z += p[i + j][1]; c++; } return [x / c, z / c]; }); p = q; } return p; }
// Real corners are tighter than a race can use: ease only the bends below the minimum radius, leave the rest where it is.
function relax(p, R) { const n = p.length; for (let it = 0; it < 900; it++) { let any = false; const hot = new Uint8Array(n); for (let i = 4; i < n - 4; i++) { const a = p[i - 4], b = p[i], c = p[i + 4], ux = b[0] - a[0], uz = b[1] - a[1], vx = c[0] - b[0], vz = c[1] - b[1], cr = Math.abs(ux * vz - uz * vx), L = Math.hypot(ux, uz) * Math.hypot(vx, vz) * Math.hypot(c[0] - a[0], c[1] - a[1]); if (2 * cr / L > 1 / R) { any = true; for (let j = -7; j <= 7; j++) if (i + j > 0 && i + j < n - 1) hot[i + j] = 1; } } if (!any) return it; const q = p.map(v => [...v]); for (let i = 1; i < n - 1; i++) if (hot[i]) { p[i][0] = q[i][0] * .5 + (q[i - 1][0] + q[i + 1][0]) * .25; p[i][1] = q[i][1] * .5 + (q[i - 1][1] + q[i + 1][1]) * .25; } } }
