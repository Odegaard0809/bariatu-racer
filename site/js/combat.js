// Punches, kicks, weapon swings, dodges, knock-offs and steals. What a blow does is decided here once, for every rider and for the
// multiplayer server alike; what it looks and sounds like is in feel().
import { rng, isHuman } from './config.js';
import { ATK, ARM, WEAPONS, atkStats, equip, give, wear } from './weapons.js';
const R = rng(Date.now() & 0xffff);
export class Combat {
  constructor(game) { this.g = game; }
  // which side is the closest rival on? used by the single touch buttons, the kick and the weapon
  sideOf(b, reach = 9) { let best = 1e9, side = 0; for (const o of this.g.bikers) { if (o === b || !o.riding) continue; const ds = Math.abs(o.s - b.s), dx = o.x - b.x; const d = ds + Math.abs(dx); if (d < best && d < reach) { best = d; side = Math.sign(dx) || 1; } } return side || (b.x > 0 ? -1 : 1); }
  punch(b, side) { return b.attack(side < 0 ? 'pL' : 'pR') && (this.g.audio.whoosh(), true); }
  kick(b, side = this.sideOf(b)) { return b.attack(side < 0 ? 'kL' : 'kR') && (this.g.audio.whoosh(.7), true); }
  swing(b, side = this.sideOf(b)) { return b.attack(side < 0 ? 'wL' : 'wR') && (this.g.audio.swing(b.swung), true); }
  swap(b, id) { if (!equip(b, id)) return false; if (b === this.g.player) this.g.audio.click?.(); return true; }
  update() {
    const g = this.g;
    for (const b of g.bikers) { if (!b.riding || b.struck) continue; for (const k of ATK) { if (!b[k]) continue; const A = atkStats(b, k); if (b[k] < A.hitAt) continue; b.struck = true; const side = k[1] === 'L' ? -1 : 1; let hit = null, bd = 9;
      // a multiplayer attacker is judged against where the target was on their own screen, within limits
      for (const o of g.bikers) { if (o === b || !o.riding || o.inv > 0 || o.ghost) continue; if (b.ai && o.ai && !b.police) continue; const q = g.past ? g.past(o, b) : o, dx = (q.x - b.x) * side, ds = Math.abs(q.s - b.s); if (dx > .15 && dx < A.range && ds < 2.1 && Math.abs(q.yw - b.yw) < 1.3 && dx + ds < bd) { bd = dx + ds; hit = o; } }
      if (hit && R() > A.accuracy * (b.stag > 0 ? .6 : 1)) { g.ev('miss', { a: b, o: hit }); g.audio.whoosh(1.3); hit = null; } if (hit) this.land(b, hit, side, k[0]); } }
  }
  // kind: p punch, k kick, w weapon
  land(a, o, side, kind) {
    const g = this.g, A = atkStats(a, kind), kick = kind === 'k', w = kind === 'w' ? a.swung || a.weapon : null; if (o.duck > .35) { g.ev('duck', { a, o }); if (!g.headless) { if (o === g.player) { g.talk.say('duck', o); g.addScore(40); } g.audio.whoosh(1.4); } return; }
    // weapons hit equally hard in anyone's hands; bare hands depend on the rider
    let d = A.damage * (w ? 1 : a.ai ? .5 + .07 * g.level : a.spec.punch) * (o.mood === 'brawl' ? .8 : 1); d *= a.power?.combat ?? 1; d /= o.power?.stamina ?? 1; o.hp -= d; o.hitT = .35; o.hitSide = side; o.contact = .4; o.vx += side * A.knock; o.v *= A.slow; if (A.stagger) o.stag = Math.max(o.stag, A.stagger); o.lastHitBy = a; o.lastHitT = 3.2; o.angry = 5; a.hits = (a.hits || 0) + 1;
    const broke = w ? wear(a) : false; let stole = null; if (kind === 'p' && isHuman(g, a) && o.weapon && !a.bag?.[o.weapon] && R() < ARM.stealChance) { stole = o.weapon; delete o.bag[stole]; o.weapon = Object.keys(o.bag).find(k => o.bag[k]) || null; give(a, stole); }
    g.ev('hit', { a, o, side, kind, w, d, broke, stole }); if (!g.headless) this.feel({ a, o, side, kind, w, broke, stole, down: o.hp <= 0 }); if (o.hp <= 0) g.crash(o, 'hit', a);
  }
  // sound, sparks, shake and talk; the multiplayer client calls this when the server reports a blow
  feel({ a, o, side, kind, w, broke, stole, down }) {
    const g = this.g, P = g.player, mine = a === P, me = o === P, kick = kind === 'k', bat = w === 'bat', far = Math.abs(o.s - P.s); if (far > 90) return; const W = WEAPONS[w];
    g.audio.hit(kick, w); g.fx.impact(o.p, o.yw + (kick ? .8 : 1.45), side); if (bat) { g.fx.impact(o.p, o.yw + 1.2, side); g.fx.dust(o.p, 5); } if (mine || me) { g.shake((me ? .5 : .3) * (bat ? 1.7 : 1)); g.hitstop = g.net ? 0 : Math.max(g.hitstop, bat ? .085 : w ? .055 : .045); }
    if (mine) { g.addScore(bat ? 90 : w ? 70 : kick ? 60 : 50); if (!down) { if (R() < .55 && g.talk.say(w && R() < .6 ? 'w_' + w : 'p_hit', a)) g.talk.later(2.1, 'retort', o); else g.talk.retort(o); } g.focus = o; g.focusT = 3; }
    if (stole && mine) { g.toast(`${WEAPONS[stole].hi} छीन ली!`, `${WEAPONS[stole].name} stolen. ${g.input.touch ? 'Tap Swing' : 'Press V'} to use it`); g.audio.pick(); g.talk.say('steal', a); } if (broke && mine) { g.toast(`${W.hi} टूट गया!`, `${W.name} broke. Pick up another from the yellow rings`); g.audio.crash?.(); g.talk.say('w_broke', a); }
    if (me && !down) R() < .5 ? g.talk.say(w ? 'w_ouch' : 'p_gothit', w ? P : o) : a.police ? g.talk.say('police', a) : g.talk.say(w && R() < .5 ? 'w_' + w : 'hit', a);
  }
}
