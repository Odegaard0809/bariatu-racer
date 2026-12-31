// The cow, the soft-body helper it uses, and the riding position of each motorcycle. The vehicles themselves are baked: see vehicles.js.
import { Builder, shade } from './build.js';
import { S } from './surface.js';
const BLK = 0x17181a, DK = 0x26282b, SIL = 0xb9bec2, GLS = 0x3a464c;
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const curve = (P, z) => { if (z <= P[0][0]) return P[0][1]; for (let i = 1; i < P.length; i++) if (z <= P[i][0]) { const [a, y] = P[i - 1], [c, d] = P[i], t = (z - a) / (c - a), k = t * t * (3 - 2 * t); return y + (d - y) * (P[i][2] ? t : k); } return P[P.length - 1][1]; };
// organic body: rows of [z, y centre, half width, half height, (lift of the underside)] with a superellipse section
export function pod(b, rows, col, e = 2.4, seg = 16, x = 0, sub = 2) {
  { const f = rows[0], g = rows[rows.length - 1]; if (Math.min(f[2], f[3]) > .014) rows = [[f[0] - Math.min(f[2], f[3]) * .45, f[1], .003, .003], ...rows]; if (Math.min(g[2], g[3]) > .014) rows = [...rows, [g[0] + Math.min(g[2], g[3]) * .45, g[1], .003, .003]]; }
  const R = [], n = rows.length, at = (i, k) => rows[clamp(i, 0, n - 1)][k] ?? 0; for (let i = 0; i < n - 1; i++) for (let s = 0; s < sub; s++) { const t = s / sub, c = k => { const p0 = at(i - 1, k), p1 = at(i, k), p2 = at(i + 1, k), p3 = at(i + 2, k); return .5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t); }; R.push([0, 1, 2, 3, 4].map(c)); } R.push([0, 1, 2, 3, 4].map(k => at(n - 1, k)));
  return b.loft(R.map(([z, y, w, h, u]) => { const r = []; for (let j = 0; j < seg; j++) { const a = j / seg * 6.28318, c = Math.cos(a), q = Math.sin(a), g = (Math.abs(c) ** e + Math.abs(q) ** e) ** (-1 / e), v = q * g; r.push([x + c * g * Math.max(.001, w), y + v * Math.max(.001, h) * (v < 0 ? 1 - u : 1), z]); } return r; }), col, { flip: true });
}
const ring = (b, x, y, z, R, r, col, n = 24, m = 8, sx = 1) => { const Q = []; for (let i = 0; i <= n; i++) { const a = i / n * 6.28318, q = []; for (let j = 0; j < m; j++) { const t = j / m * 6.28318, k = R + Math.cos(t) * r; q.push([x + Math.sin(t) * r * sx, y + Math.cos(a) * k, z + Math.sin(a) * k]); } Q.push(q); } b.loft(Q, col); };
const face = (b, x, y, z, r, s, col, n = 16) => { for (let i = 0; i < n; i++) { const p = k => { const a = k / n * 6.28318 * s; return [x, y + Math.cos(a) * r, z - Math.sin(a) * r]; }; b.quad(p(i), p(i + 1), p(i + 1), [x, y, z], col); } };
const tubes = (b, P, r, col, seg = 7) => { for (let i = 0; i < P.length - 1; i++) b.tube(P[i], P[i + 1], r, col, r, seg); };
const pane = (b, a, c, d, e, col, tex = 'white', two = false) => b.quad(a, c, d, e, col, tex, 1, two);
// left and right copies of a panel given for x > 0
const both = (b, p, col, tex) => { b.quad(p[0], p[1], p[2], p[3], col, tex); const m = p.map(q => [-q[0], q[1], q[2]]); b.quad(m[1], m[0], m[3], m[2], col, tex); };
function lampPair(b, x, y, zf, zb, w = .2, h = .14, o = {}) { for (const s of [-1, 1]) { b.mat(S.CHROME); b.soft(s * x, y - h * .62, zf + .015, w * 1.2, h * 1.25, .06, 0x9aa0a4, 3, 12, 4); b.quad([s * x + w / 2, y - h / 2, zf - .022], [s * x - w / 2, y - h / 2, zf - .022], [s * x - w / 2, y + h / 2, zf - .018], [s * x + w / 2, y + h / 2, zf - .018], 0xffffff, 'lampW'); if (zb == null) continue; b.mat(S.PLAIN); const Y = o.yb ?? y, bh = o.hb ?? h * 1.25, bw = o.wb ?? w * .8; b.quad([s * (o.xb ?? x) - bw / 2, Y - bh / 2, zb], [s * (o.xb ?? x) + bw / 2, Y - bh / 2, zb], [s * (o.xb ?? x) + bw / 2, Y + bh / 2, zb], [s * (o.xb ?? x) - bw / 2, Y + bh / 2, zb], 0xe8e8e8, 'lampR'); } }
const plates = (b, p, yf, zf, yb, zb) => { b.quad([.24, yf, zf], [-.24, yf, zf], [-.24, yf + .12, zf], [.24, yf + .12, zf], 0xf0f0f0, 'plate' + p); b.sign(0, yb, zb, .48, .12, 'plate' + p, 0xf0f0f0); };
const mirror = (b, x, y, z, col, s) => { b.mat(S.PAINT); b.tube([s * (x - .1), y - .02, z], [s * (x + .02), y + .02, z], .018, DK, .014, 5); b.soft(s * (x + .085), y - .04, z, .17, .13, .09, col, 3, 10, 4); b.mat(S.CHROME); b.sign(s * (x + .085), y - .02, z + .047, .13, .09, 'white', 0xaebac0); };
function pack(b, hw, hl, h, wheels = [], kind = 'car', lamp = null) { const g = b.geometry(); g.userData = { hw, hl, h, wheels, wk: kind, lamp }; return g; }
// only the size of a cow: its body is a skinned model that animals.js draws wherever traffic.js puts one
export function cow() { const b = new Builder(3); b.quad([0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]); return pack(b, .5, 1.0, 1.15); }
/* ---------- motorcycles ---------- */
export const BIKE_FIT = { // seat, grips, pegs, torso lean per style; slim: how much nearer the middle each grip is drawn (vehicles.js bar, riders.js onBar; the server never looks)
  commuter: { seat: [0, .83, .22], grip: [.34, 1.06, -.42], slim: .085, peg: [.2, .36, .02], lean: -.02, wb: .64 }, street: { seat: [0, .84, .2], grip: [.33, 1.02, -.48], slim: .075, peg: [.2, .4, .14], lean: -.14, wb: .67 },
  classic: { seat: [0, .84, .2], grip: [.38, 1.1, -.42], slim: .1, peg: [.23, .34, -.02], lean: .02, wb: .7 }, sport: { seat: [0, .87, .26], grip: [.29, .92, -.5], slim: .045, peg: [.2, .45, .28], lean: -.32, wb: .67 }, naked: { seat: [0, .88, .22], grip: [.38, 1.05, -.48], slim: .105, peg: [.21, .43, .18], lean: -.12, wb: .68 },
};
