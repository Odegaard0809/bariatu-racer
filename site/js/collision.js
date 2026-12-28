// Contact tests in track space: bikes against vehicles, street furniture and each other.
import { rng, clamp, isHuman } from './config.js';
const R = rng(13);
const WHO = { auto: 'Auto wala', erick: 'E-rickshaw wala', bus: 'Bus driver', school: 'School bus driver', truck: 'Truck driver', tempo: 'Tempo wala', cycle: 'Cycle wala', crick: 'Rickshaw wala', tractor: 'Tractor wala', scooter: 'Scooty wala', car: 'Car wala', taxi: 'Taxi wala', van: 'Van wala' };
export class Collision {
  constructor(game) { this.g = game; this.obs = game.world.obstacles; }
  range(s) { const a = this.obs; let lo = 0, hi = a.length; while (lo < hi) { const m = lo + hi >> 1; a[m].s < s ? lo = m + 1 : hi = m; } return lo; }
  update(dt) {
    const g = this.g, P = g.player; for (const b of g.bikers) this.one(b);
    this.pairs(g, P);
  }
  // one bike against vehicles and street furniture; the multiplayer client also uses it to predict its own bike
  one(b) {
    const g = this.g, P = g.player; {
      if (!b.riding || b.ghost || b.finished && b.ai) return; const hum = isHuman(g, b); const high = b.yw - g.track.y(b.s);
      for (const v of g.traffic.list) {
        const ds = v.s - b.s, dx = v.x - b.x, L = v.hl + 1.0, W = v.hw + .3;
        if (hum && !(v.passed || (v.passed = new Set())).has(b) && ds < 0 && ds > -L - 2 && Math.abs(dx) < W + .85 && Math.abs(dx) > W - .05 && Math.abs(b.v - v.cur * v.dir) > 17) { v.passed.add(b); g.nearMiss(b); }
        if (Math.abs(ds) >= L || Math.abs(dx) >= W || high > v.h) continue; const pen = W - Math.abs(dx), rel = b.v - v.cur * v.dir, side = Math.sign(dx) || 1; if (high > v.h * .75) { continue; }
        if (pen < .42 && Math.abs(ds) < L - .1 || b.inv > 0) { b.x = v.x - side * (W + .02); b.vx = -side * 3.2; if (rel > 0) b.v = Math.max(b.v * .93, Math.min(b.v, 8)); v.nudge = .5; v.tilt = -side * .06; if (b.inv <= 0) { g.scrape(b, 3); if (b === P && v.k !== 'cow') g.talk.say('bump', WHO[v.k] || 'Gaadi wala'); } if (b.inv > 0 && Math.abs(ds) > L - .8) { b.v *= .9; } }
        else if (rel > 11) { v.jolt = .3; v.tilt = side * .09; v.cur *= .5; if (b === P) { v.k === 'cow' ? g.talk.say('cow', b) : (g.talk.say('driver', WHO[v.k] || 'Gaadi wala'), b.told = g.time); } g.audio.horn(v.horn, 0, 1); g.crash(b, 'traffic'); break; }
        else { b.v = Math.max(0, v.cur * v.dir * .85); b.s -= .25 * Math.sign(ds || 1); if (rel > 5) g.scrape(b, 2); }
      }
      if (!b.riding) return;
      for (let i = this.range(b.s - 2.6); i < this.obs.length && this.obs[i].s < b.s + 2.6; i++) { const o = this.obs[i]; const ds = o.s - b.s, dx = o.x - b.x; if (o.kind === 'hole') { if (ds * ds + dx * dx < o.r * o.r + .2 && high < .1 && (o.t !== b || g.time > (o.tu || 0))) { o.t = b; o.tu = g.time + .9; b.vy = 2.2 + b.v * .03; b.yw += .02; b.vx += R.r(-3, 3); b.v *= .93; if (b === P) { g.shake(.35); g.audio.thud(.5); } if (hum) g.damage(b, 1.5); } continue; } if (Math.abs(ds) < o.r + .8 && Math.abs(dx) < o.r + .28 && high < 1.6) { if (b.v > 12 && b.inv <= 0) { if (o.kind === 'stall') { g.fx.debris(b.p, b.yw + 1, 16); if (b === P) { g.talk.say('stall', 'Thela wala'); b.told = g.time; } } g.crash(b, 'thing'); break; } const sd = Math.sign(dx) || 1; b.x = o.x - sd * (o.r + .32); b.vx = -sd * 2; b.v *= .94; } }
    }
  }
  pairs(g, P) {
    const A = g.bikers; for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) { const a = A[i], b = A[j]; if (!a.riding || !b.riding || a.ghost || b.ghost) continue; const ds = b.s - a.s, dx = b.x - a.x; if (Math.abs(ds) < 1.7 && Math.abs(dx) < .72 && Math.abs(a.yw - b.yw) < 1.2) { const sd = Math.sign(dx) || 1, q = (.72 - Math.abs(dx)) * .5; a.x -= sd * q; b.x += sd * q; const r = clamp((a.vx - b.vx) * sd, 0, 9); a.vx -= sd * (r * .6 + .5); b.vx += sd * (r * .6 + .5); if (r > 3 && (a === P || b === P)) { g.audio.scrape(); g.fx.sparks({ x: (a.p.x + b.p.x) / 2, y: a.yw + .5, z: (a.p.z + b.p.z) / 2 }, 4); g.shake(.15); const o = a === P ? b : a; g.talk.say('bump', o); } if (Math.abs(ds) > 1.2) { const f = ds > 0 ? a : b, l = ds > 0 ? b : a; if (f.v > l.v) f.v = l.v * .98; } } }
  }
}
