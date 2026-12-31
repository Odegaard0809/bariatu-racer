// Street furniture, shops, houses and trees. Each draws into a Builder at the current origin, front facing +z.
import { shade } from './build.js';
import { S } from './surface.js';
import { Builder } from './build.js';
import * as RK from './roadkit.js';
import { strays } from './animals.js';
import { facade, tank, hoarding, boundary, shopBlock, house, apartment, footprint, mini, awning, pick, WALL } from './arch.js';
export { facade, tank, hoarding, boundary, shopBlock, house, apartment, footprint, mini, pick };
const met = (b, f) => { const m = b.mt; b.mat(S.METAL); f(); b.mat(m); }, con = (b, f) => { const m = b.mt; b.mat(S.CONCRETE); f(); b.mat(m); };
export function poleBoard(b, r, h = 6, w = 7) { met(b, () => { b.cyl(0, .2, 0, .26, .2, h + .6, 14, 0x707375); b.cyl(0, .33, 0, .38, .38, .035, 14, 0x6e5a4c); for (let i = 0; i < 8; i++) { const a = i * .7854; b.cyl(Math.cos(a) * .32, .33, Math.sin(a) * .32, .022, .022, .12, 5, 0x5a3f30); } con(b, () => b.box(0, -.2, 0, 1, .53, 1, 0x858077)); }); hoarding(b, r, 0, h - .4, .1, w); met(b, () => b.quad([w / 2, h + .3, -.1], [-w / 2, h + .3, -.1], [-w / 2, h + .45 + w / 2, -.1], [w / 2, h + .45 + w / 2, -.1], 0x5b5e60)); }
// trees and shrubs are only noted here; flora.js draws them, instanced
Builder.trees = [];
const SWAP = { round: ['round', 'round', 'peepal', 'round'], gul: ['gul'], mango: ['mango'], sal: ['sal'], euca: ['euca'], palm: ['palm'] };
export function tree(b, r, kind = 'round', s = 1) { Builder.trees.push([b.ox, b.oy, b.oz, r.pick(SWAP[kind] || [kind]), Math.min(1.35, s)]); }
export function bush(b, r, x = 0, z = 0, s = 1) { const c = Math.cos(b.rot), n = Math.sin(b.rot); Builder.trees.push([b.ox + x * c + z * n, b.oy, b.oz - x * n + z * c, r() < .16 ? 'boug' : 'bush', s]); }
/* street stalls */
export { chai, paan, veg, thela, shrine, sarna, petrol, workshop, hut, dhaba, parkedBike, mela, clutter } from './propkit.js';
export function pole(b, h = 8.5, side = 0) { RK.pole(b, side); }
export function transformer(b) { RK.stamp(b, 'trans'); }
export function lamp(b, h = 8, two = true) { RK.lamp(b, h, two); }
export function board2(b, tex, w, h, y, col = 0x868a8f) { RK.board2(b, tex, w, h, y, col); }
export function gantry(b, W, tex) { met(b, () => { for (const s of [-1, 1]) { b.cyl(s * (W + 1.6), .3, 0, .24, .18, 7.1, 12, 0x929698); b.cyl(s * (W + 1.6), .38, 0, .36, .36, .03, 12, 0x6e5a4c); for (let i = 0; i < 8; i++) { const a = i * .7854, X = s * (W + 1.6) + Math.cos(a) * .30, Z = Math.sin(a) * .30; b.cyl(X, .38, Z, .022, .022, .11, 5, 0x5a3f30); } con(b, () => { b.box(s * (W + 1.6), -.2, 0, 1.1, .5, 1.1, 0x858077); b.box(s * (W + 1.6), .3, 0, .85, .08, .85, 0x8d887e); }); } for (const y of [6.5, 7.35]) for (const z of [-.28, .28]) b.box(0, y, z, W * 2 + 3.2, .1, .1, 0x929698); const n = Math.round(W * 1.1); for (let i = 0; i < n * 2; i++) { const x = -W - 1.6 + (i + .5) * (W * 2 + 3.2) / (n * 2), q = (W * 2 + 3.2) / (n * 2) / 2, k = i & 1 ? 1 : -1; b.tube([x - q, k > 0 ? 6.55 : 7.4, .28], [x + q, k > 0 ? 7.4 : 6.55, .28], .028, 0x929698, .028, 4); } b.box(-W * .5, 5.45, .36, 6.1, 2.85, .06, 0x6e7274); }); b.sign(-W * .5, 5.52, .40, 5.9, 2.65, tex); }
export function school(b, r, w = 22) { const c = 0xe2cb9a; b.box(0, 0, -3, w, 9.4, 8, c, {}, .8); facade(b, -w / 2, 0, 1.03, w, 3, 3.6, 'bay3', c, 3.1); for (let f = 1; f < 4; f++) b.box(0, f * 3.1 - .1, 1.3, w, .16, .6, 0x9b2c31); b.box(0, 0, 1.6, 4, 4, 1.4, 0x9b2c31); b.box(0, 0, 2.31, 2.6, 3, .02, 0x362b24); boundary2(b, w + 4, 6.6); b.box(0, 3.1, 6.6, 6, 1.35, .3, 0x28457a, { f: 'm_school' }); for (const s of [-2.8, 2.8]) b.box(s, 0, 6.6, .6, 3.2, .6, 0xe2cb9a); flag(b, 7, 3.5, 7); }
function boundary2(b, w, z) { for (const s of [-1, 1]) { b.box(s * (w / 4 + 1.5), 0, z, w / 2 - 3, 1.6, .2, 0xe2cb9a); b.box(s * (w / 4 + 1.5), 1.6, z, w / 2 - 3, .5, .06, 0xffffff, { f: 'rail', b: 'rail' }); } }
export function flag(b, x, z, h, s = 1) { b.tube([x, 0, z], [x, h, z], .04 * s, 0xcecece, .03 * s, 5); b.quad([x, h - 1.3 * s, z], [x + 1.9 * s, h - 1.3 * s, z], [x + 1.9 * s, h - .05, z], [x, h - .05, z], 0xffffff, 'flag', 1, true); }
export function govt(b, r, w = 24, name = 'm_govt') { const c = 0xe2d4b2, t = 0x954f3f; b.box(0, 0, -4, w, 7.6, 9, c, {}, .8); facade(b, -w / 2, .4, .53, w, 2, 3.4, 'bay3', c, 3.4); b.box(0, 7.4, -4, w + 1, .5, 10, t); b.box(0, 0, 1.4, 7, 4.2, 2.6, c); b.box(0, 4.2, 1.4, 7.6, .4, 3.2, t); for (const x of [-3, -1, 1, 3]) b.cyl(x, 0, 2.9, .2, .2, 4.2, 8, 0xffffff); b.sign(0, 4.75, 1.2, 6.6, 1.35, name); flag(b, 0, -4, 12); boundary2(b, w + 5, 7.5); }
// a stray dog lives here: animals.js gives it a body (the pick keeps the street's random sequence as it was)
export function dog(b, r) { r.pick([0, 1, 2, 3]); strays.push([b.ox, b.oy, b.oz, b.rot]); }

export function busStop(b) { RK.busStop(b); }

export { WALL as WALLS };
