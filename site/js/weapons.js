// Weapons: every number that decides how they behave is here, plus the pickups that stand on the road.
import * as THREE from 'three';
import { clamp, lerp, rng } from './config.js';
// damage: out of 100 stamina. range: metres to the side. swing: seconds for the whole stroke; hitAt: when in it the blow lands.
// cooldown: seconds before the next swing. knock: sideways push (m/s). slow: speed kept. stagger: seconds of lost balance.
// accuracy: chance that a swing in range connects (less for a wobbling rider). uses: hits before it breaks.
export const WEAPONS = {
  hockey: { id: 'hockey', name: 'Hockey stick', hi: 'हॉकी स्टिक', damage: 26, range: 2.9, swing: .44, hitAt: .46, cooldown: 1.2, knock: 6.5, slow: .92, stagger: .35, accuracy: .95, uses: 14, blurb: 'Quick and light. Swing often, land often.' },
  bat: { id: 'bat', name: 'Cricket bat', hi: 'क्रिकेट बैट', damage: 40, range: 3.25, swing: .66, hitAt: .50, cooldown: 1.8, knock: 11, slow: .86, stagger: 1.0, accuracy: .88, uses: 10, blurb: 'Slow and heavy. One good shot and the wicket is down.' },
};
export const FISTS = { // bare hands and boots, unchanged from the original game
  punch: { damage: 20, range: 2.25, swing: .38, hitAt: .42, cooldown: .42, knock: 4, slow: .92, stagger: 0, accuracy: 1 },
  kick: { damage: 15, range: 2.45, swing: .5, hitAt: .42, cooldown: .62, knock: 11.5, slow: .95, stagger: 0, accuracy: 1 },
};
export const WEAPON_IDS = Object.keys(WEAPONS);
export const ARM = { switchTime: .4, stealChance: .5, pickupAt: [.14, .33, .55, .77], respawn: 12, pickupReach: [1.8, 1.25] };
// how rivals fight: swings per second when a target is in range, and when they bother
export const FIGHT = {
  aggressive: { rate: 1.0, when: () => true },
  defensive: { rate: .8, when: (b, o, ds, dx) => b.angry > 0 || Math.abs(ds) < 1 && dx < 1.7 },      // only when crowded or already hit
  strategic: { rate: 1.1, when: (b, o, ds, dx, g) => o.hp < 60 || o.stag > 0 || g.track.med(o.s) > 0 && Math.abs(o.x) < 2.2 || g.traffic.list.some(v => v.s > o.s && v.s - o.s < 18 && Math.abs(v.x - (o.x + Math.sign(o.x - b.x) * 2)) < v.hw + 1) }, // weak targets, or something hard to push them into
};
export const ATK = ['pL', 'pR', 'kL', 'kR', 'wL', 'wR'];
export const atkStats = (b, k) => k[0] === 'w' ? WEAPONS[b.swung || b.weapon] || WEAPONS.hockey : k[0] === 'k' ? FISTS.kick : FISTS.punch;
export function arm(b, id) { b.bag = {}; b.weapon = null; if (WEAPONS[id]) { b.bag[id] = WEAPONS[id].uses; b.weapon = id; } }
export function give(b, id) { b.bag ||= {}; b.bag[id] = WEAPONS[id].uses; if (!b.weapon) b.weapon = id; }
export function wear(b) { const id = b.swung || b.weapon; if (!id || b.bag?.[id] === undefined) return false; if (--b.bag[id] > 0) return false; delete b.bag[id]; b.weapon = WEAPON_IDS.find(k => b.bag[k]) || null; return true; }
export function equip(b, id) { const own = WEAPON_IDS.filter(k => b.bag?.[k]); if (!own.length || b.wL || b.wR) return false; const n = id || own[(own.indexOf(b.weapon) + 1) % own.length]; if (!own.includes(n) || n === b.weapon) return false; b.weapon = n; b.wCd = Math.max(b.wCd || 0, ARM.switchTime); return true; }
/* ---------- the stroke: where the hand goes and where the weapon points, in the rider's own space ---------- */
const sm = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
// [time, hand x, y, z (from the chest), weapon direction x, y, z]; x is mirrored for the left hand
const KEY = {
  hockey: [[0, null, .16, .95, .26], [.26, [.44, .22, .30], .12, .72, .68], [.46, [.66, -.02, -.10], 1, -.10, -.06], [.62, [.44, -.06, -.40], .42, -.10, -.90], [1, null, .16, .95, .26]],
  bat: [[0, null, .18, .94, .28], [.32, [.36, .40, .34], -.18, .62, .76], [.50, [.68, -.10, -.08], .96, -.28, -.02], [.68, [.34, -.10, -.46], .10, .12, -.99], [.82, [.30, .02, -.40], .06, .55, -.83], [1, null, .18, .94, .28]],
};
export function stroke(id, u, side) {
  const K = KEY[id] || KEY.hockey; if (!(u > 0)) u = 0; let i = 0; while (i < K.length - 2 && u > K[i + 1][0]) i++; const a = K[i], b = K[i + 1], k = sm((u - a[0]) / (b[0] - a[0])), d = [2, 3, 4].map(n => lerp(a[n], b[n], k)); d[0] *= side; const l = Math.hypot(...d) || 1;
  const w = !a[1] ? k : !b[1] ? 1 - k : 1, h = !a[1] ? b[1] : !b[1] ? a[1] : a[1].map((v, n) => lerp(v, b[1][n], k)); return { w: h ? w : 0, hand: h ? [h[0] * side, h[1], h[2]] : null, dir: d.map(v => v / l) };
}
/* ---------- pickups at fixed places along the road ---------- */
export class Pickups {
  constructor(g) {
    this.g = g; const t = g.track, r = rng((g.route.seed || 1) + 7); this.list = []; if (g.mode === 'time') return;
    ARM.pickupAt.forEach((f, i) => { let s = Math.round(t.at(f)); for (let k = 0; k < 60; k++, s += 6) if (!g.world.isBridge(s) && !(g.world.sites || []).some(c => Math.abs(c.s - s) < c.off + 25) && !t.islands.some(c => Math.abs(c.s - s) < c.r + 25) && !(g.world.thela && Math.abs(g.world.thela.s - s) < 40)) break; if (s < t.finish - 60) this.list.push({ id: i, s, x: -t.w(s) * r.pick([.32, .55, .72]), w: WEAPON_IDS[(i + (g.route.seed || 0)) % 2], back: 0 }); });
    if (g.headless) return; this.ring = new THREE.InstancedMesh(new THREE.RingGeometry(.62, .80, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 1.25, .1), toneMapped: false, transparent: true, opacity: .85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -9 }), 8); this.ring.frustumCulled = false; g.scene.add(this.ring);
  }
  dispose() { if (this.ring) { this.g.scene.remove(this.ring); this.ring.geometry.dispose(); this.ring.material.dispose(); this.ring.dispose(); } }
  update() {
    const g = this.g; for (const p of this.list) { if (p.back > g.time) continue; for (const b of g.bikers) { if (!b.riding || b.police || b.finished || Math.abs(b.s - p.s) > ARM.pickupReach[0] || Math.abs(b.x - p.x) > ARM.pickupReach[1] || b.yw > g.track.y(b.s) + 1) continue; if (b.ai ? b.weapon || b.likes !== p.w : (b.bag?.[p.w] || 0) >= WEAPONS[p.w].uses) continue; give(b, p.w); p.back = g.time + ARM.respawn; g.ev('pickup', { b, w: p.w, i: p.id }); break; } }
  }
  draw(limbs, time) {
    const t = this.g.track, P = this.g.player, q = {}, M = this.M || (this.M = new THREE.Matrix4()), H = this.H || (this.H = new Float32Array(6)); let n = 0;
    for (const p of this.list) { if (p.back > this.g.time || Math.abs(p.s - P.s) > 220 || !this.ring) continue; t.pos(p.s, p.x, q); const a = time * 1.8 + p.id, y = q.y + .42 + Math.sin(time * 2.4 + p.id) * .07; H[0] = q.x - Math.cos(a) * .12; H[1] = y; H[2] = q.z + Math.sin(a) * .12; H[3] = q.x + Math.cos(a) * .12; H[4] = y + 1; H[5] = q.z - Math.sin(a) * .12; limbs.seg(p.w, H, 0, 1, Math.cos(a), 0, -Math.sin(a), 0xffffff, 1.35, 1.35); const k = 1 + .1 * Math.sin(time * 4); M.makeRotationY(q.a).scale(new THREE.Vector3(k, 1, k)).setPosition(q.x, q.y + .05, q.z); this.ring.setMatrixAt(n++, M); }
    this.ring && (this.ring.count = n, this.ring.visible = n > 0, this.ring.instanceMatrix.needsUpdate = true);
  }
}
