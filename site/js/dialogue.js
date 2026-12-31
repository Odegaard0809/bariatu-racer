// DialogueEngine: who says what, and when. The lines themselves live in data/dialogue.json.
// Every line is tied to a real event in the race; the engine keeps them apart, varied and in character.
import { rng } from './config.js';
import { raw } from './assets.js';
export let CAST = {}, LINES = {}, RULE = {}, LOCAL = [], PUJA_LOCAL = [];
export function useLibrary(d) { CAST = d.voices; RULE = d.rules; LINES = { ...d.riders }; for (const c of Object.values(d.categories)) Object.assign(LINES, c); LOCAL = d.location_commentary; PUJA_LOCAL = d.location_commentary_puja; }
// the JSON file, or the copy baked into the offline build, or the generated module if the host will not serve JSON
export async function loadLibrary() { let d = globalThis.__DIALOGUE; if (!d) try { const r = await fetch('./data/dialogue.json'); if (r.ok) d = await r.json(); } catch {} if (!d) d = (await import('./dialogue-data.js')).default; useLibrary(d); }
const slug = t => t.split('|')[0].toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export class DialogueEngine {
  constructor(ui, audio, set) { this.ui = ui; this.audio = audio; this.set = set; this.r = rng(Date.now() & 0xfffff); this.voice = new Voice(audio, set); this.recent = []; this.reset(null); }
  reset(g) {
    this.g = g; this.t = 0; this.last = {}; this.until = 0; this.pri = 0; this.rel = new Map(); this.jam = 0; this.log = []; this.queue = []; this.nuc = 0; this.side = 0; this.voice.stop(); this.ui?.subtitle(null); this.loc = []; if (!g) return; const t = g.track;
    for (const { place: k, metres: off, lines: all } of g.route.puja ? PUJA_LOCAL : LOCAL) { const lines = g.route.back ? all.filter(t => !/left|daayen|right|aage|nikle|nikal|seedha|ab overbridge|ab highway|khula road mila|ho gaya, dekho|reh gaya/i.test(t)) : all; if (!lines.length) continue; const p = t.project(k); if (p.dist > 130 || k !== 'tupudana' && k !== 'station' && k !== 'airport' && k !== 'tagore' && k !== 'jagannath' && p.s < 20) continue; const s = p.s + off; if (s > t.start + 25 && s < t.finish - 15) this.loc.push({ k, s, lines }); }
  }
  // picks a line nobody has heard for a while
  pick(a) { const f = a.filter(l => !this.recent.includes(l)), l = this.r.pick(f.length ? f : a.filter(x => x !== this.recent[this.recent.length - 1]).concat(a.length < 2 ? a : [])); this.recent.push(l); if (this.recent.length > 40) this.recent.shift(); return l; }
  // speak a little later, e.g. a reply
  later(sec, ev, who, opt = {}) { this.queue.push({ at: this.t + sec, ev, who, opt }); }
  // a hit rival answers back; the Nucleus Mall line is kept rare on purpose
  retort(b) { if (!b.riding) return; const hot = b.mood === 'agg' || b.mood === 'brawl'; b.sore = (b.sore || 0) + 1; if (hot && this.nuc < 2 && b.sore > 1 && this.r() < (b.type === 'bunty' ? .7 : .3) && this.say('nucleus', b)) { this.nuc++; return; } hot && this.r() < .35 ? this.say('threat', b) : this.say('ouch', b); }
  // who: a rider, or a string for someone at the roadside
  say(ev, who, opt = {}) {
    if (who?.remote && !who.ai) return false; // we never put words in a friend's mouth
    const g = this.g; if (!g || g.state === 'menu') return false; const [ch, cd, pri] = RULE[opt.rule || ev]; const cast = typeof who === 'string' ? (/^Traffic/.test(who) ? 'police' : 'street') : who === g.player ? 'player' : who.police ? 'police' : who.type || 'local'; let pool = opt.lines || (LINES[cast] && !Array.isArray(LINES[cast]) && LINES[cast][ev]) || LINES[ev]; if (!pool) return false;
    const key = opt.rule || ev; if (!opt.force && (this.t < (this.last[key] ?? -99) + cd || this.t < this.until && pri <= this.pri || this.r() > ch)) return false; if (typeof who === 'object' && who !== g.player && Math.abs(who.s - g.player.s) > 60 && !opt.far) return false;
    const line = this.pick(pool), [ro, hi] = line.split('|').map(s => s.replaceAll('{name}', g.prog.d.name)); this.last[key] = this.t; const dur = Math.max(1.7, .9 + ro.length * .055); this.until = this.t + dur + (pri > 2 ? .5 : 1.1); this.pri = pri; const name = typeof who === 'string' ? who : who === g.player ? g.prog.d.name : who.name; this.log.push({ t: +this.t.toFixed(2), s: Math.round(g.player.s), ev: key, cast, who: name, ro, k: opt.k });
    if (this.set.subs !== false) this.ui.subtitle({ name, text: this.set.script === 'hi' ? hi : ro, col: CAST[cast].col, dur }); this.voice.speak(hi, slug(line), { ...CAST[cast], cast: ev === 'ped' ? 'her' : cast, own: cast !== 'player', pitch: CAST[cast].pitch * (who.voice || 1), her: who.her, vol: cast === 'street' && pri === 0 ? .55 : 1 }); return true;
  }
  update(dt) {
    const g = this.g; if (!g || !g.player) return; this.t += dt; const P = g.player, t = g.track; if (g.state !== 'race') return; for (let i = this.queue.length - 1; i >= 0; i--) { const q = this.queue[i]; if (this.t < q.at) continue; this.queue.splice(i, 1); q.ev === 'retort' ? this.retort(q.who) : this.say(q.ev, q.who, q.opt); }
    if (this.loc.length) { const i = this.loc.findIndex(l => P.s >= l.s && P.s < l.s + 90); if (i >= 0 && this.say('local', this.near(26, .4) || P, { rule: 'local', lines: this.loc[i].lines, k: this.loc[i].k })) this.loc.splice(i, 1); }
    // overtakes, with a little slack so side-by-side riding does not chatter
    if (g.clock > 4) for (const b of g.bikers) { if (b === P || b.police || b.dead || b.finished) continue; const d = b.s - P.s, o = this.rel.get(b); if (d > 3.2 && o !== 1) { this.rel.set(b, 1); if (o === -1 && b.riding && P.riding) this.r() < .72 ? this.say('pass', b) : this.say('p_passed', P); } else if (d < -3.2 && o !== -1) { this.rel.set(b, -1); if (o === 1 && b.riding && P.riding) this.r() < .55 ? this.say('p_pass', P) : this.say('passed', b); } }
    // two riders side by side for a while get talking; the street cheers a rider who is picking up places
    { const b = this.near(5); this.side = b && P.riding && P.v > 12 && !b.angry ? this.side + dt : 0; if (this.side > 2.6) { this.side = 0; this.say('banter', b); } }
    if (P.riding && this.wasDown) { this.wasDown = false; this.later(1, 'cheer', 'Raah chalta aadmi'); } if (P.state === 'run') this.wasDown = true; if (g.pos < (this.lp ?? 9) && g.pos <= 3 && g.clock > 15) this.say('cheer', 'Raah chalta aadmi'); this.lp = g.pos;
    if (P.riding && P.v < 11 && g.clock > 6 && P.inGas && !g.signals?.next(P.s, 60)) { let blocked = false; for (const v of g.traffic.list) { const d = v.s - P.s; if (d > 0 && d < 14 && Math.abs(v.x - P.x) < 3) blocked = true; } this.jam = blocked ? this.jam + dt : 0; if (this.jam > 1.3) { this.jam = 0; this.say('jam', P); } }
    if (!this.nearDone && P.s > t.finish - 330) { this.nearDone = this.say('near', P); }
  }
  near(d = 30, chance = 1) { const g = this.g, P = g.player; if (this.r() > chance) return null; let b = null; for (const o of g.bikers) if (o !== P && o.riding && !o.police && !(o.remote && !o.ai) && Math.abs(o.s - P.s) < d) { d = Math.abs(o.s - P.s); b = o; } return b; }
}
// Recorded clips, one voice for each kind of rider: site/assets/voices.bin, made by art/voice_build.py. A line without a clip is shown as a subtitle only.
// If the clips cannot be loaded at all, the device's own Hindi voice may speak instead, but only when somebody turns it on.
const NEXT = { college: ['boast', 'local'], exp: ['local', 'street'], menace: ['boast', 'local'], bunty: ['local', 'boast'], pintu: ['boast', 'local'], rocky: ['boast', 'local'], chhotu: ['player', 'boast'], monty: ['boast', 'local'], police: ['street', 'local'], street: ['local', 'player'], her: ['street'], player: ['local', 'boast'], local: ['boast', 'player'], boast: ['local', 'player'] };
const TONE = { college: 1.05, exp: .91, menace: 1.02, bunty: .95, pintu: 1.05, rocky: .99, chhotu: 1.12, monty: 1.04, police: .92 }; // a borrowed clip is moved towards the rider's own pitch
class Voice {
  constructor(audio, set) { this.a = audio; this.set = set; this.sy = globalThis.speechSynthesis; this.list = []; this.buf = new Map(); const f = () => { this.list = (this.sy?.getVoices() || []).filter(v => /^hi([-_]|$)/i.test(v.lang)); }; if (this.sy) { f(); this.sy.addEventListener?.('voiceschanged', f); } this.load(); }
  async load() { try { const b = await raw('voices.bin'), n = new DataView(b).getUint32(0, true); this.at = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); this.b = b; this.o = 4 + n; this.pack = true; } catch { this.failed = true; } }
  get ok() { return !!(this.pack || !this.failed || this.list.length); }
  get on() { return this.ok && (this.set.voice ?? !this.failed); }
  stop() { try { this.sy?.cancel(); } catch {} const s = this.now; this.now = null; if (s) try { s.g.gain.setTargetAtTime(0, this.a.c.currentTime, .03); s.s.stop(this.a.c.currentTime + .15); } catch {} }
  async speak(hi, id, o) {
    if (!this.on || !this.set.sfx) return;
    if (this.pack) {
      const c = this.a.c, k = [o.cast, ...NEXT[o.cast] || [], 'player', 'local', 'street'].find(x => this.at[id + '.' + x]); if (!c || c.state !== 'running' || !k) return; const key = id + '.' + k, my = this.turn = {}, t = c.currentTime;
      let b = this.buf.get(key); if (!b) try { const [p, n] = this.at[key], d = this.b.slice(this.o + p, this.o + p + n); b = await new Promise((ok, no) => { const q = c.decodeAudioData(d, ok, no); q?.catch?.(no); }); this.buf.set(key, b); if (this.buf.size > 60) this.buf.delete(this.buf.keys().next().value); } catch { return; }
      if (my !== this.turn || this.a.c !== c || c.currentTime - t > 1.6) return; this.stop(); const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.playbackRate.value = (k === o.cast ? 1 : TONE[o.cast] || 1) * (o.own ? .97 + .06 * Math.random() : 1); g.gain.value = 1.15 * o.vol; s.connect(g).connect(this.a.out); s.start(); this.a.talk(b.duration / s.playbackRate.value); this.now = { s, g }; s.onended = () => { if (this.now?.s === s) this.now = null; }; return;
    }
    if (!this.failed || !this.list.length) return; const u = new SpeechSynthesisUtterance(hi), her = this.list.find(v => /female|swara|lekha|kalpana|ananya|aditi/i.test(v.name)), him = this.list.find(v => /(^|[^e])male|madhur|hemant|rishi|prabhat/i.test(v.name)); u.voice = (o.her ? her : him) || this.list[0]; u.lang = u.voice.lang; u.pitch = Math.max(.5, Math.min(1.6, o.pitch)); u.rate = o.rate; u.volume = o.vol; this.stop(); this.sy.speak(u);
  }
}
