// Real Ranchi: road shapes, side roads, building outlines, land cover and elevation, in metres
// east (x) and south (z) of 23.36 N, 85.32 E. The data itself is generated into geodata.js by tools/geo.
import { GEO } from './geodata.js';
export const LA0 = 23.36, LO0 = 85.32, MLAT = 110764, MLON = 102248;
export const VEX = 1; // heights are true to scale
export const toXZ = ([la, lo]) => [(lo - LO0) * MLON, -(la - LA0) * MLAT];
export const toLL = (x, z) => [LA0 - z / MLAT, LO0 + x / MLON];
export const PATHS = GEO.PATHS, ARMS = GEO.ARMS, BUILDINGS = GEO.BUILDINGS, USE = GEO.USE, CITY = GEO.CITY, PLACES = GEO.PLACES;
export const at = k => toXZ(PLACES[k].ll);
const bin = s => { const b = atob(s), o = new Uint8Array(b.length); for (let i = 0; i < o.length; i++) o[i] = b.charCodeAt(i); return o; };
let C = null, K9 = null;
const unrle = c => { const b = bin(c.b), v = new Uint8Array(c.w * c.h); let p = 0; for (let i = 0; i < b.length; i += 2) { const n = ((b[i] & 15) << 8 | b[i + 1]) + 1; v.fill(b[i] >> 4, p, p + n); p += n; } return v; };
const cub = (a, b, c, d, t) => b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
// Ground height in metres above sea level. Three measured grids: 20 m over the Bariatu, Chiraundi and Tagore hills, 60 m over the city, 90 m beyond it.
let Q = null;
const u16 = s => { const b = bin(s); return new Uint16Array(b.buffer, 0, b.length >> 1); };
function samp(g, x, z) { const u = Math.min(g.w - 3.001, Math.max(1, (x - g.x) / g.d)), w = Math.min(g.h - 3.001, Math.max(1, (z - g.z) / g.d)), i = Math.floor(u), j = Math.floor(w), f = u - i, q = (a, b) => g.v[b * g.w + a], r = b => cub(q(i - 1, b), q(i, b), q(i + 1, b), q(i + 2, b), f); return g.base + g.step * cub(r(j - 1), r(j), r(j + 1), r(j + 2), w - j); }
const edge = (g, x, z, m) => { const e = Math.min(x - g.x, g.x + (g.w - 1) * g.d - x, z - g.z, g.z + (g.h - 1) * g.d - z) / m; const k = e < 0 ? 0 : e > 1 ? 1 : e; return k * k * (3 - 2 * k); };
// Two temple hills are narrower than the grid can hold; their tops are restored to the published height on their real position.
const MOUNDS = [['pahari', 118, 44, 1.15], ['jagannath', 84, 21, 1.3]];
const vn = (x, z) => { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, h = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); }, u = f * f * (3 - 2 * f), w = g * g * (3 - 2 * g); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - w) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * w; };
export const noise2 = vn;
export function dem(x, z) {
  if (!Q) { const R = GEO.RELIEF, mk = g => ({ ...g, v: u16(g.b), base: R.base, step: R.step }); Q = { a: { ...GEO.DEM, v: bin(GEO.DEM.b) }, c: mk(R.city), h: mk(R.hills), m: null }; Q.m = MOUNDS.map(([k, r, H, p]) => { const q = at(k); return { x: q[0], z: q[1], r, H, p, b: 0 }; }); for (const m of Q.m) m.b = samp(Q.c, m.x, m.z); }
  const kc = edge(Q.c, x, z, 300); let h = kc < 1 ? samp(Q.a, x, z) * (1 - kc) : 0; if (kc) h += samp(Q.c, x, z) * kc; const kh = edge(Q.h, x, z, 240); if (kh) h = h * (1 - kh) + samp(Q.h, x, z) * kh;
  for (const m of Q.m) { const dx = x - m.x, dz = z - m.z, d = Math.hypot(dx, dz); if (d < m.r * 1.25) { const a = Math.atan2(dz, dx), r = m.r * (1 + .13 * Math.sin(a * 3 + m.x) + .08 * Math.sin(a * 5 + 2)), u = Math.max(0, 1 - d / r); h = Math.max(h, h + (m.b + m.H - h) * Math.min(1, u * u * (3 - 2 * u) * m.p)); } }
  return h;
}
// land cover: 0 plain, 1 water, 2 wood, 3 park, 4 grass or pitch, 5 built-up estate, 6 airfield, 7 runway, 8 cemetery, 9 bare rock
export function cover(x, z) {
  if (!C) C = GEO.COVER.map(c => ({ ...c, v: unrle(c) }));
  if (!K9) K9 = GEO.RELIEF.rock, K9.v = unrle(K9); { const i = Math.floor((x - K9.x) / K9.c), j = Math.floor((z - K9.z) / K9.c); if (i >= 0 && j >= 0 && i < K9.w && j < K9.h) { const v = K9.v[j * K9.w + i]; if (v) return v; } }
  for (const c of C) { const i = Math.floor((x - c.x) / c.c), j = Math.floor((z - c.z) / c.c); if (i >= 0 && j >= 0 && i < c.w && j < c.h) return c.v[j * c.w + i]; } return 0;
}
