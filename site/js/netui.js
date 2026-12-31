// Multiplayer screens: make or join a room, the lobby, the in-race banners and name tags, and the shared results.
import * as THREE from 'three';
import { BIKES, KMH, clamp } from './config.js';
import { ROUTES, routeById, reversed } from './routes.js';
import { TIMES } from './light.js';
import { WEAPONS, WEAPON_IDS } from './weapons.js';
import { WART } from './ui.js';
import { Net } from './net.js';
import { FILL, fairStats } from './netshared.js';
import { NetRace, jersey } from './netgame.js';
import { checkName } from './identity.js';
const $ = s => document.querySelector(s), esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]), hex = n => '#' + n.toString(16).padStart(6, '0'), tm = t => t == null ? '–' : `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`;
const ord = n => n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th'), tidy = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
const playable = [...ROUTES.filter(r => !r.puja)];
export class Multiplayer {
  constructor(app, game, ui, prog, audio) {
    Object.assign(this, { app, g: game, ui, p: prog, a: audio, ord }); this.room = null; this.net = new Net(this); this.v = new THREE.Vector3(); this.tags = new Map(); ui.mp = this;
    $('#jform').addEventListener('submit', e => { e.preventDefault(); this.join($('#jcode').value); }); $('#jcode').addEventListener('input', e => { e.target.value = tidy(e.target.value); this.err(''); }); $('#lname').addEventListener('change', e => { const r = checkName(e.target.value); if (r.error) { this.lobbyErr(r.error); e.target.value = this.meP?.name || prog.d.name; return; } this.ui.id.set(r.name); this.change({ name: r.name }); });
    for (const [id, k, f] of [['#lroute', 'route', String], ['#ltime', 'time', String], ['#lfill', 'fill', Number], ['#lmax', 'max', Number]]) $(id).addEventListener('change', e => { const v = f(e.target.value); this.net.send({ k: 'set', set: { [k]: k === 'route' && this.room.set.route.endsWith('~') ? v + '~' : v } }); });
  }
  get me() { const d = this.p.d; return { name: d.name, bike: this.p.bikeIdx, color: d.color[d.bike] || 0, weapon: WEAPONS[d.weapon] ? d.weapon : 'none', ...(d.net || {}) }; }
  get meP() { return this.room?.players.find(p => p.id === this.net.seat?.id); }
  get host() { return this.room && this.room.host === this.net.seat?.id; }
  err(t) { $('#mperr').textContent = t || ''; } lobbyErr(t) { $('#lerr').textContent = t || ''; clearTimeout(this.lt); if (t) this.lt = setTimeout(() => { $('#lerr').textContent = ''; }, 5000); }
  busy(t) { $('#mpbusy').hidden = !t; $('#mpbusy span').textContent = t || ''; for (const b of document.querySelectorAll('#mp .act')) b.disabled = !!t; }
  /* ---------- opening screen ---------- */
  open(code) { this.app.still(true); this.ui.screen('mp'); this.err(''); this.busy(''); $('#jcode').value = tidy(code); const s = Net.left(); $('#mpback').hidden = !s; if (s) $('#mpback b').textContent = s.code; if (code && !this.ui.g.input.touch) $('#jcode').focus(); }
  async enter(first) { if (this.entering) return; this.entering = true; this.err(''); this.busy('Connecting…'); const r = await this.net.enter(first, t => this.busy(t)); this.entering = false; this.busy(''); if (r.error) { if (this.ui.cur !== 'mp') this.open(first.code); this.err(r.error); $('#mpback').hidden = !Net.left(); } return r; }
  create() { const r = this.p.d.last && playable.some(x => x.id === this.p.d.last) ? this.p.d.last : 'bariatu'; return this.enter({ k: 'create', me: this.me, set: { route: r, time: TIMES[this.p.d.set.time] ? this.p.d.set.time : 'day' } }); }
  join(c) { c = tidy(c); if (c.length < 5) { this.err('The code has 5 letters and numbers.'); $('#jcode').focus(); return; } return this.enter({ k: 'join', code: c, me: this.me }); }
  back() { const s = Net.left(); if (!s) return this.open(); this.net.seat = null; return this.enter({ k: 'resume', code: s.code, tok: s.tok }); }
  // straight after the page opens: a refresh in mid-race goes back in by itself, an invite link opens the join screen
  async boot() { const q = new URLSearchParams(location.search).get('room'), s = Net.left(); if (s && (!q || tidy(q) === s.code) && Date.now() - s.at < 100000 && sessionStorage.getItem('rr-seat')) { this.open(s.code); await this.back(); return true; } if (q) { this.open(q); return true; } return false; }
  change(o) { const n = { bike: this.meP?.bike ?? this.me.bike, color: this.meP?.color ?? 0, weapon: this.meP?.weapon ?? 'none', name: this.p.d.name, ...o }; this.p.d.net = { bike: n.bike, color: n.color, weapon: n.weapon }; this.p.save(); this.net.send({ k: 'me', me: n }); }
  async go(k, v) {
    const n = this.net, m = this.meP; switch (k) {
      case 'mp': return this.open(); case 'mp-create': return this.create(); case 'mp-back': return this.back(); case 'mp-ready': return n.send({ k: 'ready', on: !m?.ready }); case 'mp-start': return n.send({ k: 'start' }); case 'mp-kick': if (this.sure !== v) { this.sure = v; setTimeout(() => { this.sure = null; this.lobby(); }, 3000); return this.lobby(); } this.sure = null; return n.send({ k: 'kick', id: +v }); case 'mp-dir': { const r = this.room.set.route; return n.send({ k: 'set', set: { route: r.endsWith('~') ? r.slice(0, -1) : r + '~' } }); }
      case 'mp-bike': return this.change({ bike: (m.bike + +v + BIKES.length) % BIKES.length }); case 'mp-color': return this.change({ color: +v }); case 'mp-weapon': return this.change({ weapon: v }); case 'mp-copy': return this.copy(this.room.code, 'Code copied'); case 'mp-share': return this.share();
      case 'mp-close': if (!this.sureC) { this.sureC = true; setTimeout(() => { this.sureC = false; this.lobby(); }, 3000); return this.lobby(); } this.sureC = false; return n.send({ k: 'close' }); case 'mp-lobby': return n.send({ k: 'lobby' }); case 'mp-stay': $('#mquit').hidden = true; return; case 'mp-leave': n.quit(); this.room = null; this.tidyUp(); return this.home();
    }
  }
  async home() { this.app.still(false); await this.app.menu(this.ui.route); this.ui.menu(); }
  link() { const u = new URL(location.href); u.search = ''; u.hash = ''; u.searchParams.set('room', this.room.code); return u.href; }
  async copy(t, msg) { let ok = false; try { await navigator.clipboard.writeText(t); ok = true; } catch { const i = document.createElement('input'); i.value = t; document.body.append(i); i.select(); try { ok = document.execCommand('copy'); } catch {} i.remove(); } this.note(ok ? msg : `Copy did not work. The code is ${this.room.code}`); }
  async share() { const d = { title: 'Bariatu Racer', text: `${this.meP.name} is waiting in Bariatu Racer. Room code ${this.room.code}`, url: this.link() }; if (navigator.share) { try { await navigator.share(d); return; } catch (e) { if (e.name === 'AbortError') return; } } this.copy(`${d.text}: ${d.url}`, 'Invite copied. Paste it to your friends'); }
  note(t) { const e = $('#mnote'); e.textContent = t; e.classList.remove('in'); void e.offsetWidth; e.classList.add('in'); }
  /* ---------- from the connection ---------- */
  state(s, msg) { this.link_ = s; this.banner(); if (s === 'lost') { this.room = null; this.tidyUp(); this.open(); this.err(msg); } }
  message(m) {
    switch (m.k) {
      case 'room': { const was = this.room?.phase; this.room = m; if (m.phase === 'lobby' && !this.app.loading) { if (this.ui.cur !== 'lobby') this.tidyUp(); this.lobby(); } else if (m.phase === 'results' && this.ui.cur === 'mres') this.resultBar(); if (was && was !== m.phase && m.phase === 'lobby') this.loadingRace = false; this.banner(); return; }
      case 'race': return this.race(m); case 's': if (this.g.net && this.g.net.base !== undefined && !this.app.loading && !this.g.net.done) this.g.net.snap(m); return; case 'results': return this.results(m); case 'note': return this.note(m.msg); case 'err': if (this.ui.cur === 'lobby') this.lobbyErr(m.msg); else this.note(m.msg); return;
      case 'closed': this.room = null; this.tidyUp(); this.open(); this.err(m.msg); return;
    }
  }
  // Names over the other riders. Far away: a small see-through disc with the initial and a ring for health, so that the road stays in view.
  // The full name comes up beside you, for the first seconds of the race, and when somebody's line drops. Discs never cover each other.
  names(g, p) {
    const mode = this.p.d.set.names || 'short', N = this.near_ ||= new Set(), put = [], early = g.state === 'count' || g.clock < 4, sorted = g.bikers.filter(b => b !== p).map(b => [Math.abs(b.s - p.s), b]).sort((a, b) => !!a[1].ai - !!b[1].ai || a[0] - b[0]); let full = 0; // friends first, then the nearest
    for (const [d, b] of sorted) {
      let e = this.tags.get(b); const show = mode !== 'off' && d < (b.ai ? 45 : 170) && b.p && (this.v.set(b.p.x, b.p.y + 2.15, b.p.z).project(g.cam), this.v.z < 1 && Math.abs(this.v.x) < 1.1); if (!show) { if (e) e.hidden = true; N.delete(b); continue; }
      if (!e) { e = document.createElement('div'); e.className = 'tag' + (b.ai ? ' ai' : ''); e.innerHTML = '<b></b><i><u></u></i>'; if (!b.ai) e.style.setProperty('--c', hex(jersey(b.id))); $('#hud').append(e); this.tags.set(b, e); }
      const away = !!b.gone_, hp = Math.round(clamp(b.hp, 0, 100) / 5) * 5; if (d < 10) N.add(b); else if (d > 15) N.delete(b); const big = mode === 'full' || (N.has(b) || !b.ai && early || away) && full < 2; if (big) full++;
      const twin = g.bikers.some(o => o !== b && o !== p && !o.ai === !b.ai && o.name[0] === b.name[0]), text = big ? b.name + (b.ai ? ' · AI' : away ? ' · reconnecting' : '') : [...b.name].slice(0, twin ? 2 : 1).join('');
      if (e._t !== text) { e._t = text; e.querySelector('b').textContent = text; } if (e._m !== !big) { e._m = !big; e.classList.toggle('mini', !big); } if (e._hp !== hp) { e._hp = hp; e.querySelector('u').style.width = hp + '%'; e.style.setProperty('--hp', hp + '%'); } if (e._a !== away) { e._a = away; e.classList.toggle('away', away); }
      const k = clamp(1.12 - d / 260, .62, 1), x = (this.v.x * .5 + .5) * innerWidth, w = (big ? text.length * 5.5 + 12 : 16) * k, h = (big ? 34 : 30) * k; let y = Math.max(54, (.5 - this.v.y * .5) * innerHeight), hit; const over = q => Math.abs(q.x - x) < q.w + w && y > q.y - q.h && y - h < q.y;
      if (!b.ai || big) for (let n = 0; n < 7 && (hit = put.find(over)); n++) y = hit.y - hit.h - 2; if (b.ai && put.some(over)) { e.hidden = true; continue; } put.push({ x, y, w, h }); e.hidden = false; e.style.transform = `translate(-50%,-100%) translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${k.toFixed(2)})`;
    }
  }
  tidyUp() { if (this.g.net) this.g.net.done = true; $('#mquit').hidden = true; $('#mwait').hidden = true; $('#mbar').hidden = true; for (const e of this.tags.values()) e.remove(); this.tags.clear(); this.app.still(true); this.a.duck = false; this.a.apply(); this.a.frame({ state: 'menu' }); }
  async race(m) {
    const n = this.g.net; if (n && !n.done && m.state !== 'wait') { n.resume(m); return; } if (this.app.loading) { this.nextRace = m; return; } this.tidyUp(); this.app.still(false); await this.app.netRace(m, p => { const g = this.g; return NetRace.start(g, this.net, this, m, p); }); if (this.nextRace) { const x = this.nextRace; this.nextRace = null; return this.race(x); } if (!this.room) { this.tidyUp(); this.open(); return; } if (this.room.phase === 'lobby') { this.tidyUp(); this.lobby(); } else if (this.pendingRes) { const r = this.pendingRes; this.pendingRes = null; this.results(r); } this.banner();
  }
  /* ---------- lobby ---------- */
  lobby() {
    const r = this.room, m = this.meP; if (!r || !m) return; if (this.ui.cur !== 'lobby') { this.app.still(true); this.ui.screen('lobby'); this.lobbyErr(''); } const H = this.host, S = r.set, rt = routeById(S.route), rev = S.route.endsWith('~'), opt = (el, list, v) => { const h = list.map(([a, b]) => `<option value="${a}">${esc(b)}</option>`).join(''); if (el._h !== h) { el.innerHTML = h; el._h = h; } if (document.activeElement !== el || el.value !== String(v)) el.value = v; el.disabled = !H; };
    $('#lcode').textContent = r.code; opt($('#lroute'), playable.map(x => [x.id, `${x.name} (${(this.app.len(x) / 1000).toFixed(1)} km)`]), S.route.replace('~', '')); opt($('#ltime'), Object.entries(TIMES).map(([k, t]) => [k, t.n]), S.time); opt($('#lfill'), FILL.map(n => [n, n ? `Fill up to ${n} riders` : 'No AI rivals']), S.fill); opt($('#lmax'), [2, 3, 4, 5, 6, 7, 8].filter(n => n <= 8 && n >= Math.max(2, r.players.length)).map(n => [n, `${n} friends`]), S.max);
    $('#ldir').disabled = !H; $('#ldir').classList.toggle('on', rev); $('#ldir').setAttribute('aria-pressed', rev); $('#lsum').textContent = `${rt.from} to ${rt.to}`; const ai = Math.max(0, S.fill - r.players.length), spare = Math.max(0, S.max - r.players.length); $('#lnum').textContent = `${r.players.length} of ${S.max}`;
    $('#lppl').innerHTML = r.players.map(p => { const me = p.id === m.id, st = !p.on ? `Reconnecting… ${p.back}s` : p.ready ? 'Ready' : 'Not ready'; return `<li class="${p.on ? p.ready ? 'rdy' : '' : 'off'} ${me ? 'me' : ''}"><i style="background:${hex(jersey(p.id))}"></i><div><b>${esc(p.name)}</b><span>${p.id === r.host ? '<em class="hst">Host</em>' : ''}${me ? '<em>You</em>' : ''}</span><small>${esc(BIKES[p.bike].name)}, ${p.weapon === 'none' ? 'bare hands' : WEAPONS[p.weapon].name.toLowerCase()}</small></div><div class="ls"><b>${st}</b><small>${p.on ? p.rtt ? p.rtt + ' ms' : 'online' : ''}</small></div>${H && !me ? `<button class="btn sm" data-go="mp-kick" data-v="${p.id}">${this.sure === String(p.id) ? 'Sure?' : 'Remove'}</button>` : ''}</li>`; }).join('') + (spare ? `<li class="free">${spare} more ${spare === 1 ? 'friend' : 'friends'} can join</li>` : '') + (ai ? `<li class="free">${ai} AI ${ai === 1 ? 'rival fills' : 'rivals fill'} the grid</li>` : '');
    const f = fairStats(m.bike), bar = (n, v) => `<div class="st"><span>${n}</span><b><i style="width:${clamp(v * 100, 4, 100)}%"></i></b></div>`, b = BIKES[m.bike]; $('#lbike').innerHTML = `<div class="lb"><button class="btn sm" data-go="mp-bike" data-v="-1" aria-label="Previous bike">‹</button><b>${b.name}<small>${Math.round(f.top * KMH)} km/h</small></b><button class="btn sm" data-go="mp-bike" data-v="1" aria-label="Next bike">›</button></div>${bar('Speed', (f.top - 38) / 9)}${bar('Pickup', (f.acc - 10) / 5)}${bar('Handling', (f.hand - .55) / .4)}${bar('Durability', f.dur / 160)}<div class="paint">${b.colors.map((c, i) => `<button aria-label="Paint ${i + 1}" data-go="mp-color" data-v="${i}" class="${m.color === i ? 'on' : ''}" style="background:${hex(c)}"></button>`).join('')}</div>`;
    $('#lweap').innerHTML = [...WEAPON_IDS, 'none'].map(k => `<button class="${m.weapon === k ? 'on' : ''}" data-go="mp-weapon" data-v="${k}" aria-pressed="${m.weapon === k}"><svg viewBox="0 0 24 48" aria-hidden="true">${WART[k]}</svg><b>${WEAPONS[k]?.name || 'Bare hands'}</b><small>${WEAPONS[k] ? `${WEAPONS[k].damage} damage, ${WEAPONS[k].cooldown} s` : 'Fists and boots'}</small></button>`).join(''); const nm = $('#lname'); if (document.activeElement !== nm) nm.value = m.name;
    const go = $('#lgo'); if (H) { go.textContent = 'START RACE'; go.dataset.go = 'mp-start'; go.disabled = !!r.block; } else { go.textContent = m.ready ? 'NOT READY' : "I'M READY"; go.dataset.go = 'mp-ready'; go.disabled = false; } go.classList.toggle('go', H || !m.ready); $('#lwhy').textContent = H ? r.block || 'Everyone is ready' : m.ready ? r.block || 'Waiting for the host to start' : 'Press ready when your bike is set'; $('#lclose').hidden = !H; $('#lclose').textContent = this.sureC ? 'Tap again to close' : 'Close room';
  }
  /* ---------- during the race ---------- */
  count(n) { this.ui.count(n); } tick(t) { this.ui.tick(t); }
  menu(on) { $('#mquit').hidden = !on; }
  banner() {
    const r = this.room, n = this.g.net, e = $('#mbar'), racing = n && !n.done && !this.ui.cur; let t = '', bad = false; if (this.link_ === 'retry') { t = 'Connection lost. Getting you back in…'; bad = true; } else if (racing && r?.phase === 'loading') { const w = r.players.filter(p => p.on && !p.loaded).map(p => p.name); t = w.length ? `Waiting for ${w.slice(0, 3).join(', ')} to load` : ''; } else if (racing && r) { const off = r.players.filter(p => !p.on); if (off.length) { t = `${off[0].name} is reconnecting (${off[0].back}s)`; } } if (e._t !== t) { e._t = t; e.textContent = t; } e.hidden = !t; e.classList.toggle('bad', bad);
  }
  hud(g, dt) {
    const n = g.net, p = g.player; if (!n || n.done || this.ui.cur) return; this.names(g, p);
    for (const [b, e] of this.tags) if (!g.bikers.includes(b)) { e.remove(); this.tags.delete(b); } if (this.link_ === 'retry' || (this.bt = (this.bt || 0) + dt) > .5) { this.bt = 0; this.banner(); const w = n.end; const over = g.state === 'over' && g.overT > 2.6; $('#mwait').hidden = !over; if (over) $('#mwait').innerHTML = `<b>You finished ${ord(g.crossed || g.pos)} in ${tm(p.finished)}${p.pen ? ` + ${p.pen} s` : ''}</b><span>${w != null ? `Race closes in ${w} s` : 'Waiting for the others'}</span><ol>${(n.rows || []).filter(r => !r.b.ai || r.fin).slice(0, 8).map(r => `<li><i style="background:${hex(r.b.look.shirt)}"></i>${esc(r.b.name)}${r.b.ai ? ' (AI)' : ''}<em>${r.fin ? tm(r.fin + r.pen) : Math.round(clamp((r.b.s - g.track.start) / g.track.raceLen, 0, 1) * 100) + '%'}</em></li>`).join('')}</ol>`; if (w != null && !over && g.state === 'race' && w !== this.lw && (w % 15 === 0 || w <= 5)) { this.lw = w; this.ui.tick(`${w} seconds left`); } }
  }
  /* ---------- results ---------- */
  results(m) {
    if (this.app.loading) { this.pendingRes = m; return; } this.tidyUp(); this.ui.clearHud(); this.ui.screen('mres'); const id = this.net.seat?.id, me = m.list.find(r => r.id === id), win = m.list.find(r => r.human && r.time != null), rt = routeById(m.route); if (this.last !== m) { this.last = m; this.a.fanfare(me?.pos <= 3 && me.time != null); }
    $('#mrhead').className = 'rhead ' + (me && me.time != null && me.pos <= 3 ? 'win' : 'lose'); $('#mrhead').innerHTML = `<p class="hi">${me?.time != null ? me.pos === 1 ? 'राँची का राजा!' : 'रेस ख़त्म!' : 'चलता है…'}</p><h2>${me?.time != null ? `${esc(me.name)}, ${ord(me.pos)} place` : 'Did not finish'}</h2><p>${esc(rt.name)}${win && win.id !== id ? `. ${esc(win.name)} was the fastest of you` : ''}</p>`;
    const best = (k, lo) => { const v = m.list.filter(r => r.human).map(r => r[k]); const b = Math.max(...v); return b > 0 ? b : null; }, B = { over: best('over'), hits: best('hits'), ko: best('ko') }, c = (r, k) => `<td class="n ${B[k] && r[k] === B[k] && r.human ? 'top' : ''}">${r.human || k !== 'over' ? r[k] : '–'}</td>`;
    $('#mrtab').innerHTML = `<table><thead><tr><th>#</th><th>Rider</th><th>Total time</th><th class="n">Penalty</th><th class="n">Overtakes</th><th class="n">Hits</th><th class="n">Knock-offs</th><th class="n">Crashes</th></tr></thead><tbody>${m.list.map(r => `<tr class="${r.id === id ? 'me' : ''} ${r.human ? '' : 'ai'}"><td>${r.time != null ? r.pos : '–'}</td><td>${r.human ? `<i style="background:${hex(jersey(r.id))}"></i>` : ''}${esc(r.name)}${r.id === id ? ' <em>You</em>' : ''}${r.human ? '' : ' <em class="a">AI</em>'}<small><span class="bk">${esc(r.bike)}</span> ${r.human ? [r.avg ? `average ${r.avg} km/h` : '', r.reds ? `${r.reds} red light${r.reds > 1 ? 's' : ''}` : '', r.power ? 'panipuri stop' : ''].filter(Boolean).join(', ') : ''}</small></td><td>${r.time != null ? tm(r.time) + (r.pen ? `<small>rode ${tm(r.raw)}</small>` : r.est ? '<small>estimated</small>' : '') : r.out === 'left' ? 'Left the race' : r.out === 'out' ? 'Knocked out' : `Stopped at ${r.done}%`}</td><td class="n">${r.pen ? '+' + r.pen + ' s' : '0'}</td>${c(r, 'over')}${c(r, 'hits')}${c(r, 'ko')}<td class="n">${r.crashes}</td></tr>`).join('')}</tbody></table>`; this.resultBar();
  }
  resultBar() { const H = this.host; $('#mrlobby').hidden = !H; $('#mrwhy').textContent = H ? 'Back to the lobby to race again or change the route.' : 'The host can take everyone back to the lobby for another race.'; }
}
