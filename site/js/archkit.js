// The parts box for buildings: rendered facade sprites (art/build_sprites.py), modelled fittings (art/build_kit.py), and the helpers
// that put them into a street chunk without a long pause.
import * as THREE from 'three';
import { mesh, hasPack, raw } from './assets.js';
import { UV } from './atlas.js';
import { Builder } from './build.js';
// ---- sprites ----
export const art = { img: null, mask: null, L: {} }; let wait = null;
export function loadArt() { return wait ||= (async () => { try { const [a, m, j] = await Promise.all(['build.art.webp', 'build.mask.webp', 'build.art.json'].map(raw)); const bm = b => createImageBitmap(new Blob([b], { type: 'image/webp' })); [art.img, art.mask] = await Promise.all([bm(a), bm(m)]); art.L = JSON.parse(new TextDecoder().decode(new Uint8Array(j))); } catch (e) { console.warn('building art missing', e); } })(); }
// ---- a street block has a second, finer mesh that is only drawn near the rider ----
export function fine(b) { const d = b.fine; if (!d || b.coarse) return null; d.ox = b.ox; d.oy = b.oy; d.oz = b.oz; d.cs = b.cs; d.sn = b.sn; d.sc = b.sc; d.rot = b.rot; d.mt = b.mt; return d; }
// Work that can wait a frame: inside a street block it is queued and done in small steps, anywhere else it happens at once.
export function later(b, fn) { if (!b.jobs) return fn(b); b.jobs.push([b.ox, b.oy, b.oz, b.rot, b.mt, fn, b.coarse]); }
export function* finish(b) { const { ox, oy, oz, rot, mt } = b; b.coarse = false; for (let i = 0; i < b.jobs.length; i++) { const j = b.jobs[i]; b.at(j[0], j[1], j[2], j[3]); b.mt = j[4]; b.coarse = j[6]; j[5](b); yield; } b.coarse = false; b.jobs.length = 0; b.at(ox, oy, oz, rot); b.mt = mt; }
// ---- a modelled part, copied into the block at the current origin ----
export const rgb = h => { const c = _c.setHex(h); return [c.r, c.g, c.b]; }; const _c = new THREE.Color();
export function kit(b, name, x, y, z, ry = 0, sx = 1, sy = sx, sz = sx, tint = 0) {
  if (!b || !hasPack('build')) return b; let g; try { g = mesh('build', name); } catch { return b; } const A = g.attributes, P = A.position.array, N = A.normal.array, C = A.color.array, Q = A.aS.array, n = P.length / 3, I = g.index.array, t = UV.white, u = (t[0] + t[2]) / 2, w = (t[1] + t[3]) / 2, T = tint ? rgb(tint) : [1, 1, 1], c = Math.cos(ry), s = Math.sin(ry), i0 = b.n; b.grow(n); const { p, no, c: col, u: uv, s: sf } = b;
  for (let i = 0; i < n; i++) { const a = (i0 + i) * 3, k = i * 3, X = P[k] * sx, Y = P[k + 1] * sy, Z = P[k + 2] * sz, lx = x + X * c + Z * s, lz = z - X * s + Z * c; p[a] = b.ox + lx * b.cs + lz * b.sn; p[a + 1] = b.oy + (y + Y) * b.sc; p[a + 2] = b.oz - lx * b.sn + lz * b.cs; const nx = N[k] / sx, ny = N[k + 1] / sy, nz = N[k + 2] / sz, l = 1 / (Math.hypot(nx, ny, nz) || 1), mx = (nx * c + nz * s) * l, mz = (nz * c - nx * s) * l; no[a] = mx * b.cs + mz * b.sn; no[a + 1] = ny * l; no[a + 2] = mz * b.cs - mx * b.sn; for (let q = 0; q < 3; q++) col[a + q] = C[k + q] * T[q]; const e = (i0 + i) * 2; uv[e] = u; uv[e + 1] = w; sf[i0 + i] = Q[i]; }
  b.n += n; const J = b.i; for (let i = 0; i < I.length; i++) J.push(I[i] + i0); return b;
}
// ---- turn a finished builder into a geometry in the compact formats of world.js pack(), a slice at a time ----
export function* seal(b) {
  const n = b.n, SL = 6000, p = b.p.slice(0, n * 3), no = new Int8Array(n * 4), co = new Uint16Array(n * 4), uv = new Uint16Array(n * 2), q = v => v < 0 ? 0 : v > 1 ? 65535 : Math.round(v * 65535); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9; yield;
  for (let i = 0; i < n; i++) { const a = i * 3, e = i * 4, d = i * 2, X = p[a], Y = p[a + 1], Z = p[a + 2]; if (X < x0) x0 = X; if (X > x1) x1 = X; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y; if (Z < z0) z0 = Z; if (Z > z1) z1 = Z; for (let k = 0; k < 3; k++) { no[e + k] = Math.round(Math.max(-1, Math.min(1, b.no[a + k])) * 127); co[e + k] = q(b.c[a + k]); } co[e + 3] = 65535 - Math.round(b.w[i] * 65535); uv[d] = q(b.u[d]); uv[d + 1] = q(b.u[d + 1]); if (i % SL === SL - 1) yield; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(no, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2, true)); g.setAttribute('color', new THREE.BufferAttribute(co, 4, true)); g.setAttribute('aS', new THREE.BufferAttribute(Uint8Array.from(b.s.subarray(0, n)), 1)); yield;
  const L = b.i.length, ix = n > 65535 ? new Uint32Array(L) : new Uint16Array(L); for (let i = 0; i < L; i++) { ix[i] = b.i[i]; if (i % 60000 === 59999) yield; } g.setIndex(new THREE.BufferAttribute(ix, 1));
  const c = new THREE.Vector3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); let r = 0; for (let i = 0; i < n * 3; i += 3) { const d = (p[i] - c.x) ** 2 + (p[i + 1] - c.y) ** 2 + (p[i + 2] - c.z) ** 2; if (d > r) r = d; } g.boundingSphere = new THREE.Sphere(c, n ? Math.sqrt(r) : 0);
  if (!globalThis.__keepGeo) for (const k of [...Object.values(g.attributes), g.index]) k.onUpload(function () { this.array = null; }); return g;
}
// ---- textured sheets ----
const lp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
// quad a b c d (anticlockwise from bottom left) covered with whole copies of a sprite that is `size` metres across; the last copy is cut to fit
export function sheet(b, a, c, d, e, tex, size, color = 0xffffff, ao = 1, two = false) {
  const t = UV[tex] || UV.white, W = Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]), H = Math.hypot(e[0] - a[0], e[1] - a[1], e[2] - a[2]), nx = Math.max(1, Math.ceil(W / size - .05)), ny = Math.max(1, Math.ceil(H / size - .05)), pt = (u, v) => lp(lp(a, c, u), lp(e, d, u), v);
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const u0 = Math.min(1, i * size / W), u1 = i === nx - 1 ? 1 : (i + 1) * size / W, v0 = Math.min(1, j * size / H), v1 = j === ny - 1 ? 1 : (j + 1) * size / H, fu = Math.min(1, (u1 - u0) * W / size), fv = Math.min(1, (v1 - v0) * H / size); b.quad(pt(u0, v0), pt(u1, v0), pt(u1, v1), pt(u0, v1), color, [t[0], t[1], t[0] + (t[2] - t[0]) * fu, t[1] + (t[3] - t[1]) * fv], j ? 1 : ao, two); }
}
