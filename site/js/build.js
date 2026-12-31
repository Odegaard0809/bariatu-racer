// Tiny mesh builder: everything becomes coloured, atlas-mapped triangles in one buffer.
import * as THREE from 'three';
import { UV } from './atlas.js';
const cc = new Map(), tmp = new THREE.Color();
const rgb = h => { let c = cc.get(h); if (!c) { tmp.setHex(h); cc.set(h, c = [tmp.r, tmp.g, tmp.b]); } return c; };
export const shade = (h, k) => { const f = v => Math.max(0, Math.min(255, Math.round(v * k))); return f(h >> 16) << 16 | f(h >> 8 & 255) << 8 | f(h & 255); };
export class Builder {
  constructor(n = 2048) { this.cap = n; this.n = 0; this.p = new Float32Array(n * 3); this.no = new Float32Array(n * 3); this.u = new Float32Array(n * 2); this.c = new Float32Array(n * 3); this.s = new Float32Array(n); this.w = new Float32Array(n); this.wz = 0; this.mt = 0; this.i = []; this.at(0, 0, 0, 0); }
  grow(k) { if (this.n + k <= this.cap) return; this.cap = Math.max(this.cap * 2, this.n + k); for (const [f, s] of [['p', 3], ['no', 3], ['u', 2], ['c', 3], ['s', 1], ['w', 1]]) { const a = new Float32Array(this.cap * s); a.set(this[f]); this[f] = a; } }
  // current surface: see surface.js
  mat(m) { this.mt = m; return this; }
  at(x, y, z, r = 0, sc = 1) { this.ox = x; this.oy = y; this.oz = z; this.cs = Math.cos(r) * sc; this.sn = Math.sin(r) * sc; this.sc = sc; this.rot = r; return this; }
  v(x, y, z, nx, ny, nz, u, w, col, k = 1) { const i = this.n++, a = i * 3, b = i * 2; this.p[a] = this.ox + x * this.cs + z * this.sn; this.p[a + 1] = this.oy + y * this.sc; this.p[a + 2] = this.oz - x * this.sn + z * this.cs; const q = 1 / this.sc; this.no[a] = (nx * this.cs + nz * this.sn) * q; this.no[a + 1] = ny; this.no[a + 2] = (-nx * this.sn + nz * this.cs) * q; this.u[b] = u; this.u[b + 1] = w; this.c[a] = col[0] * k; this.c[a + 1] = col[1] * k; this.c[a + 2] = col[2] * k; this.s[i] = this.ts ?? this.mt; if (this.wz) this.w[i] = this.wz > 1 ? 1 : .1 + .9 * Math.max(0, 1 - Math.max(0, y) / 3); /* see surface.js: weathering */ return i; }
  // corners counter-clockwise seen from the front: bottom-left, bottom-right, top-right, top-left
  quad(a, b, c, d, color = 0xffffff, tex = 'white', ao = 1, two = false) {
    this.grow(8); const C = rgb(color), t = typeof tex === 'string' ? UV[tex] || UV.white : tex; this.ts = typeof tex !== 'string' || tex === 'white' ? null : /^(bay|brick|jali|kerb)/.test(tex) ? this.mt || 1 : /^(glass|curtain|lamp|win|wid|door|room|cnt|packs|acp)/.test(tex) ? 0 : /^(shop|sign|board|poster|m_|l_|dir|chowk|pl_|plate)/.test(tex) ? 0 : null;
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
    for (let s = 0; s < (two ? 2 : 1); s++) {
      const k = s ? -1 : 1, i = this.v(...a, x * k, y * k, z * k, t[0], t[1], C, ao); this.v(...b, x * k, y * k, z * k, t[2], t[1], C, ao); this.v(...c, x * k, y * k, z * k, t[2], t[3], C); this.v(...d, x * k, y * k, z * k, t[0], t[3], C);
      s ? this.i.push(i, i + 2, i + 1, i, i + 3, i + 2) : this.i.push(i, i + 1, i + 2, i, i + 2, i + 3);
    } if (!this.wz && this.ts === 0 && /^wi[nd]/.test(tex)) { const q = Math.sin(this.p[this.n * 3 - 3] * 12.9 + this.p[this.n * 3 - 2] * 7.3 + this.p[this.n * 3 - 1] * 78.2) * 43758.5; for (let i = this.n - (two ? 8 : 4); i < this.n; i++) this.w[i] = .004 + .024 * (q - Math.floor(q)); } /* one number for each window: which light burns behind it, see surface.js */ this.ts = null; return this;
  }
  // box centred on x/z, sitting on y. tex: {f,b,l,r,t} atlas names. Front is +z.
  box(x, y, z, w, h, d, color, tex = {}, ao = .82) {
    const a = x - w / 2, b = x + w / 2, e = y + h, n = z - d / 2, f = z + d / 2;
    const T = typeof tex === 'string' ? { f: tex, b: tex, l: tex, r: tex, t: 'white' } : tex, K = n => n && /^(m_|l_|board|truck|lamp|shop|sohrai)/.test(n) ? 0xffffff : color; // painted panels keep their own colours
    this.quad([a, y, f], [b, y, f], [b, e, f], [a, e, f], K(T.f), T.f || 'white', ao); this.quad([b, y, n], [a, y, n], [a, e, n], [b, e, n], K(T.b), T.b || 'white', ao);
    this.quad([b, y, f], [b, y, n], [b, e, n], [b, e, f], K(T.r), T.r || 'white', ao); this.quad([a, y, n], [a, y, f], [a, e, f], [a, e, n], K(T.l), T.l || 'white', ao);
    this.quad([a, e, f], [b, e, f], [b, e, n], [a, e, n], K(T.t), T.t || 'white'); if (T.u) this.quad([a, y, n], [b, y, n], [b, y, f], [a, y, f], color); return this;
  }
  // tapered prism/cylinder along y
  cyl(x, y, z, r0, r1, h, seg, color, cap = true, ao = .85) {
    this.grow(seg * 2 + 2 + seg + 1); const C = rgb(color), t = UV.white, s = this.n;
    for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2, c = Math.cos(a), q = Math.sin(a), ny = (r0 - r1) / Math.hypot(h, r0 - r1), k = Math.sqrt(1 - ny * ny); this.v(x + c * r0, y, z + q * r0, c * k, ny, q * k, t[0], t[1], C, ao); this.v(x + c * r1, y + h, z + q * r1, c * k, ny, q * k, t[2], t[3], C); }
    for (let i = 0; i < seg; i++) { const j = s + i * 2; this.i.push(j, j + 1, j + 2, j + 1, j + 3, j + 2); }
    if (cap && r1 > .01) { const m = this.v(x, y + h, z, 0, 1, 0, t[0], t[1], C); const k = this.n; for (let i = 0; i < seg; i++) { const a = i / seg * Math.PI * 2; this.v(x + Math.cos(a) * r1, y + h, z + Math.sin(a) * r1, 0, 1, 0, t[0], t[1], C); } for (let i = 0; i < seg; i++) this.i.push(m, k + (i + 1) % seg, k + i); } return this;
  }
  // flat two-sided disc; axis is 'x' or 'z'
  disc(x, y, z, r, axis, color, n = 10) { const p = i => { const a = i / n * Math.PI * 2, c = Math.cos(a) * r, s = Math.sin(a) * r; return axis === 'x' ? [x, y + c, z + s] : [x + s, y + c, z]; }; for (let i = 0; i < n; i += 2) this.quad([x, y, z], p(i), p(i + 1), p(i + 2), color, 'white', 1, true); return this; }
  // cylinder between two points
  tube(a, b, r0, color, r1 = r0, seg = 6) {
    this.grow(seg * 2 + 2); const C = rgb(color), t = UV.white; let x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2]; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
    let ux = Math.abs(y) > .9 ? 1 : 0, uy = Math.abs(y) > .9 ? 0 : 1, uz = 0; let px = uy * z - uz * y, py = uz * x - ux * z, pz = ux * y - uy * x; const m = Math.hypot(px, py, pz); px /= m; py /= m; pz /= m; const qx = y * pz - z * py, qy = z * px - x * pz, qz = x * py - y * px, s = this.n;
    for (let i = 0; i <= seg; i++) { const g = i / seg * Math.PI * 2, c = Math.cos(g), q = Math.sin(g), nx = px * c + qx * q, ny = py * c + qy * q, nz = pz * c + qz * q; this.v(a[0] + nx * r0, a[1] + ny * r0, a[2] + nz * r0, nx, ny, nz, t[0], t[1], C); this.v(b[0] + nx * r1, b[1] + ny * r1, b[2] + nz * r1, nx, ny, nz, t[2], t[3], C); }
    for (let i = 0; i < seg; i++) { const j = s + i * 2; this.i.push(j, j + 2, j + 1, j + 1, j + 2, j + 3); } return this;
  }
  // smooth skin through a row of cross-sections: rings[i] = array of [x,y,z], all the same length; closed rings share a seam
  loft(rings, color, o = {}) {
    const n = rings[0].length, m = rings.length, cl = o.closed !== false, C0 = rgb(color), t = UV.white, s = this.n; this.grow(n * m); const P = (i, j) => rings[Math.max(0, Math.min(m - 1, i))][cl ? (j + n) % n : Math.max(0, Math.min(n - 1, j))];
    for (let i = 0; i < m; i++) { const C = o.cols ? rgb(o.cols[i] ?? color) : C0; for (let j = 0; j < n; j++) { const a = P(i - 1, j), b = P(i + 1, j), c = P(i, j - 1), d = P(i, j + 1), ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - c[0], vy = d[1] - c[1], vz = d[2] - c[2]; let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z) || 1; const k = o.flip ? -1 : 1, p = P(i, j); this.v(p[0], p[1], p[2], x / l * k, y / l * k, z / l * k, t[0], t[1], C, o.ao ? o.ao(p) : 1); } }
    for (let i = 0; i < m - 1; i++) for (let j = 0; j < (cl ? n : n - 1); j++) { const a = s + i * n + j, b = s + i * n + (j + 1) % n, c = a + n, d = b + n; o.flip ? this.i.push(a, b, d, a, d, c) : this.i.push(a, d, b, a, c, d); }
    if (o.caps) for (const [i, f] of [[0, 1], [m - 1, 0]]) { const r = rings[i], c = r.reduce((a, p) => [a[0] + p[0] / n, a[1] + p[1] / n, a[2] + p[2] / n], [0, 0, 0]); for (let j = 0; j < n; j++) { const a = r[j], b = r[(j + 1) % n]; (f ? 1 : 0) ^ (o.flip ? 1 : 0) ? this.quad(c, a, b, b, color) : this.quad(c, b, a, a, color); } }
    return this;
  }
  // rounded box: a superellipse section swept along z, softly closed at both ends
  soft(x, y, z, w, h, d, color, e = 4, seg = 16, st = 6) { const R = []; for (let i = 0; i <= st; i++) { const u = i / st * 2 - 1, k = Math.pow(Math.max(0, 1 - Math.abs(u) ** (e + 1)), 1 / (e + 1)) * .999 + .001, r = []; for (let j = 0; j < seg; j++) { const a = j / seg * 6.28318, c = Math.cos(a), q = Math.sin(a), g = (Math.abs(c) ** e + Math.abs(q) ** e) ** (-1 / e); r.push([x + c * g * w / 2 * k, y + h / 2 + q * g * h / 2 * k, z + u * d / 2]); } R.push(r); } return this.loft(R, color, { flip: true }); }
  // squashed low-poly sphere; jag roughens it for foliage and rock
  ball(x, y, z, rx, ry, rz, color, seg = 7, rings = 5, jag = 0, top = 1.12, bot = .62) {
    this.grow((seg + 1) * (rings + 1)); const C = rgb(color), t = UV.white, s = this.n; let sd = x * 12.9 + z * 78.2 + y * 3.1;
    for (let j = 0; j <= rings; j++) { const p = j / rings * Math.PI, sy = Math.cos(p), sr = Math.sin(p); for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2; const h = Math.sin((i % seg) * 7.3 + j * 3.7 + sd) * jag + 1; const cx = Math.cos(a) * sr, cz = Math.sin(a) * sr; this.v(x + cx * rx * h, y + sy * ry * h, z + cz * rz * h, cx, sy, cz, t[0], t[1], C, bot + (top - bot) * (sy * .5 + .5)); } }
    for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) { const a = s + j * (seg + 1) + i, b = a + seg + 1; if (j) this.i.push(a, a + 1, b); if (j < rings - 1) this.i.push(a + 1, b + 1, b); } return this;
  }
  // gable roof with ridge along x
  gable(x, y, z, w, h, d, color, end = color) { const a = x - w / 2, b = x + w / 2, n = z - d / 2, f = z + d / 2, e = y + h; this.quad([a, y, f], [b, y, f], [b, e, z], [a, e, z], color); this.quad([b, y, n], [a, y, n], [a, e, z], [b, e, z], color); this.quad([b, y, f], [b, y, n], [b, e, z], [b, e, z], end); this.quad([a, y, n], [a, y, f], [a, e, z], [a, e, z], end); return this; }
  sign(x, y, z, w, h, tex, color = 0xffffff, two = false) { return this.quad([x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z], color, tex, 1, two); }
  uvOf(n) { return UV[n]; }
  geometry() { const g = new THREE.BufferGeometry(), n = this.n; g.setAttribute('position', new THREE.BufferAttribute(this.p.slice(0, n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.no.slice(0, n * 3), 3)); g.setAttribute('uv', new THREE.BufferAttribute(this.u.slice(0, n * 2), 2)); g.setAttribute('color', new THREE.BufferAttribute(this.c.slice(0, n * 3), 3)); g.setAttribute('aS', new THREE.BufferAttribute(Uint8Array.from(this.s.subarray(0, n)), 1)); g.setIndex(n > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.i), 1) : new THREE.BufferAttribute(new Uint16Array(this.i), 1)); g.computeBoundingSphere(); return g; }
}
