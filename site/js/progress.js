// Cash, garage, unlocks and leaderboard, kept in localStorage.
import { SAVE_KEY, BIKES, UPGRADES } from './config.js';
import { ROUTES } from './routes.js';
const fresh = () => ({ v: 1, name: '', cash: 1500, bike: 'heera', weapon: 'hockey', owned: ['heera'], up: {}, color: {}, open: [ROUTES[0].id], level: {}, best: {}, done: {}, board: [], runs: 0, ach: {}, stats: { races: 0, finishes: 0, wins: 0, ko: 0, near: 0, panipuri: 0, redJumps: 0, obeyed: 0, penalty: 0 }, set: { music: true, sfx: true, auto: null, gfx: 'auto', time: 'evening', shadow: 'auto', res: 'auto', post: 'auto' } });
export class Progress {
  constructor() { this.d = fresh(); try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); if (s && s.v === 1) this.d = { ...this.d, ...s, set: { ...this.d.set, ...s.set }, stats: { ...this.d.stats, ...s.stats, ...(s.stats ? {} : { races: s.runs || 0 }) } }; } catch {}
    // routes added in an update sit between older ones: anything before the furthest open route is open too
    const far = Math.max(0, ...this.d.open.map(id => ROUTES.findIndex(r => r.id === id))); this.d.open = ROUTES.slice(0, far + 1).map(r => r.id); }
  save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.d)); } catch {} }
  reset() { const s = this.d.set, n = this.d.name; this.d = fresh(); this.d.set = s; this.d.name = n; this.save(); }
  get bikeIdx() { return Math.max(0, BIKES.findIndex(b => b.id === this.d.bike)); }
  ups(id) { return this.d.up[id] || {}; } color(b) { return b.colors[this.d.color[b.id] || 0]; }
  buy(b) { if (this.d.cash < b.price || this.d.owned.includes(b.id)) return false; this.d.cash -= b.price; this.d.owned.push(b.id); this.d.bike = b.id; this.save(); return true; }
  upCost(id, u) { return Math.round(u.cost * (1 + (this.ups(id)[u.id] || 0) * .8)); }
  upgrade(id, u) { const n = this.ups(id)[u.id] || 0, c = this.upCost(id, u); if (n >= 3 || this.d.cash < c) return false; this.d.cash -= c; (this.d.up[id] || (this.d.up[id] = {}))[u.id] = n + 1; this.save(); return true; }
  levelOf(id) { return this.d.level[id] || 1; } placed() { return ROUTES.filter(r => Math.min(this.d.best[r.id] || 9, this.d.best[r.id + '~'] || 9) <= 3).length; }
  // bank a result; returns what it unlocked
  record(res) { const d = this.d, news = []; d.cash += res.cash; d.runs++; const key = res.challenge || res.route; if (res.ok) { if (res.challenge) { if (!d.done[key]) news.push({ t: 'Challenge cleared', n: res.name }); d.done[key] = 1; } else { d.best[key] = Math.min(d.best[key] || 9, res.pos); const i = ROUTES.findIndex(r => r.id === key.replace('~', '')), nx = ROUTES[i + 1]; if (nx && !d.open.includes(nx.id)) { d.open.push(nx.id); news.push({ t: 'New route', n: nx.name }); } if (res.pos === 1 && this.levelOf(key) < 5) { d.level[key] = this.levelOf(key) + 1; news.push({ t: 'Rivals level up', n: 'Level ' + d.level[key] }); } } } for (const b of BIKES) if (!d.owned.includes(b.id) && d.cash >= b.price && d.cash - res.cash < b.price) news.push({ t: 'You can now afford', n: b.name }); if (!res.dnf) { d.board.push({ k: key, t: +res.time.toFixed(2), sc: res.score, p: res.pos, b: res.bike, n: d.name, at: Date.now() }); d.board.sort((a, b) => a.k < b.k ? -1 : a.k > b.k ? 1 : a.t - b.t); const c = {}; d.board = d.board.filter(e => (c[e.k] = (c[e.k] || 0) + 1) <= 10); } this.save(); return news; }
}
export { UPGRADES };
