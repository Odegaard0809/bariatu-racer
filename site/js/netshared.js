// Rules and number formats that the multiplayer server and every player's browser must agree on.
import { BIKES, clamp } from './config.js';
import { ATK, WEAPON_IDS } from './weapons.js';
export const PROTOCOL = 1, COUNT = 3.99, GRID = 4.2, FILL = [0, 4, 6, 8];
// All six bikes are open to everyone online. Their characters stay, the gaps shrink, and garage upgrades do not count.
const K = .35, MID = { top: 43.5, acc: 12.4, hand: .8, dur: 120 };
export const fairStats = i => { const b = BIKES[i], m = (k, f = K) => MID[k] + (b[k] - MID[k]) * f; return { top: m('top'), acc: m('acc'), hand: m('hand', .5), dur: m('dur', .5) }; };
export function fairBike(b) { const f = fairStats(b.bike); b.top = f.top; b.acc = f.acc; b.hand = f.hand; b.dur = b.durMax = f.dur; }
export const coast = (t, p) => ({ gas: 0, brake: p.v > 9 ? .55 : 0, steer: clamp((-t.w(p.s) * .45 - p.x) * .3, -1, 1) });
export const park = (t, p) => { const to = -t.w(p.s) + .7, off = Math.abs(p.x - to); return { gas: p.v < 5 && off > .5 ? 1 : 0, brake: off < .6 ? .9 : p.v > 12 ? .4 : 0, steer: clamp((to - p.x) * .5, -1, 1) }; };
/* a rider in an update: [id, state, s, x, v, vx, height, steer, hp, bits, weapon, hits left, attack, attack phase] in whole numbers */
export const ST = ['ride', 'ragdoll', 'run', 'mount', 'eat'];
const n = (v, k = 100) => Math.round(v * k);
export function pack(b) {
  let a = 0; for (let i = 0; i < 6; i++) if (b[ATK[i]] > 0) a = i + 1; const w = b.weapon ? WEAPON_IDS.indexOf(b.weapon) + 1 : 0, sw = a > 4 ? WEAPON_IDS.indexOf(b.swung) + 1 : 0;
  return [b.id, ST.indexOf(b.state), n(b.s), n(b.x), n(b.v), n(b.vx), n(b.yw), n(b.steer, 20), Math.round(clamp(b.hp, 0, 100)), (b.inv > 0 ? 1 : 0) | (b.away ? 2 : 0) | (b.duckT > 0 ? 4 : 0) | (b.stag > 0 ? 8 : 0) | (b.power?.on ? 16 : 0) | (b.finished ? 32 : 0) | (b.dead ? 64 : 0) | (b.ghost ? 128 : 0), w, w ? b.bag[b.weapon] || 0 : 0, a ? a + sw * 10 : 0, a ? n(b[ATK[a - 1]]) : 0];
}
export const unpack = r => ({ id: r[0], state: ST[r[1]], s: r[2] / 100, x: r[3] / 100, v: r[4] / 100, vx: r[5] / 100, yw: r[6] / 100, steer: r[7] / 20, hp: r[8], inv: r[9] & 1, away: !!(r[9] & 2), duck: !!(r[9] & 4), stag: !!(r[9] & 8), power: !!(r[9] & 16), fin: !!(r[9] & 32), dead: !!(r[9] & 64), ghost: !!(r[9] & 128), weapon: r[10] ? WEAPON_IDS[r[10] - 1] : null, uses: r[11], atk: r[12] ? ATK[r[12] % 10 - 1] : null, swung: r[12] > 10 ? WEAPON_IDS[Math.floor(r[12] / 10) - 1] : null, ph: r[13] / 100 });
/* the rider's own bike comes with every number the physics needs, so the browser can replay its unanswered inputs on top */
export const OWN = ['s', 'x', 'v', 'vx', 'yw', 'vy', 'airT', 'steer', 'stag', 'atkCd', 'wCd', 'duck', 'duckT', 'duckCd', 'inv', 'hp', 'dur', 'scr'];
export const packOwn = b => [OWN.map(k => Math.round((b[k] || 0) * 1000) / 1000), b.bag, Math.round((b.power?.left || 0) * 100) / 100];
