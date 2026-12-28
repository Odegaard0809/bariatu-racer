// The line to the race server: finding it, opening it, and getting back in after a dropped connection.
import { RACE_SERVER } from './server-url.js';
import { PROTOCOL } from './netshared.js';
const wait = ms => new Promise(r => setTimeout(r, ms)), store = (s, k, v) => { try { if (v === undefined) return JSON.parse(s().getItem(k)); if (v === null) s().removeItem(k); else s().setItem(k, JSON.stringify(v)); } catch { return null; } };
const tab = () => sessionStorage, all = () => localStorage, SEAT = 'rr-seat';
export function base() { const own = store(all, 'rr-server'); const u = (typeof own === 'string' && own) || RACE_SERVER || (/^https?:$/.test(location.protocol) ? location.origin + location.pathname.replace(/[^/]*$/, '') : ''); return u.replace(/\/+$/, ''); }
export class Net {
  constructor(on) { this.on = on; this.ws = null; this.seat = null; this.state = 'off'; this.rtt = 0; this.want = false; }
  // a seat left behind by a refresh (this tab) or by a closed browser (any tab, for two minutes)
  static left() { const a = store(tab, SEAT) || store(all, SEAT); return a && Date.now() - a.at < (store(tab, SEAT) ? 600000 : 120000) ? a : null; }
  save() { if (this.seat) { this.seat.at = Date.now(); store(tab, SEAT, this.seat); store(all, SEAT, this.seat); } }
  forget() { this.seat = null; store(tab, SEAT, null); store(all, SEAT, null); }
  set(s, msg) { this.state = s; this.on.state?.(s, msg); }
  // Is there a race server? A free host may need up to a minute to wake up, so a server that was configured gets that long.
  async find(say) {
    const b = base(); if (!b) return { error: 'Online races need the game to be opened from its website.' }; const t0 = Date.now(), told = !!(RACE_SERVER || store(all, 'rr-server')); let n = 0;
    for (;;) {
      const c = new AbortController(), k = setTimeout(() => c.abort(), told ? 60000 : 12000), slow = setTimeout(() => say?.('Waking up the race server. This can take a minute…'), 3500); try { const r = await fetch(b + '/health', { signal: c.signal, cache: 'no-store' }), j = r.ok ? await r.json() : null; if (j?.game === 'bariatu-racer') return { url: b }; if (!told) return { error: 'This copy of the game has no race server behind it, so online races are off. Single player works as usual.' }; } catch { if (navigator.onLine === false) return { error: 'You are offline. Connect to the internet and try again.' }; if (!told) return { error: 'This copy of the game has no race server behind it, so online races are off. Single player works as usual.' }; } finally { clearTimeout(k); clearTimeout(slow); }
      if (Date.now() - t0 > 75000) return { error: 'The race server is not answering. Try again in a few minutes. Single player works as usual.' }; say?.('Looking for the race server…'); await wait(Math.min(4000, 800 * ++n));
    }
  }
  open(url) { return new Promise((ok, no) => { const ws = new WebSocket(url.replace(/^http/, 'ws') + '/ws'), t = setTimeout(() => { ws.close(); no(new Error('timeout')); }, 9000); ws.onopen = () => { clearTimeout(t); ok(ws); }; ws.onerror = () => { clearTimeout(t); no(new Error('refused')); }; }); }
  // first: { k: 'create' | 'join' | 'resume', ... }
  async enter(first, say) { this.quit(true); const f = await this.find(say); if (f.error) return f; this.url = f.url; let ws; try { ws = await this.open(f.url); } catch { return { error: 'Could not open a line to the race server. A strict Wi-Fi may be blocking it; try mobile data.' }; } this.want = true; return this.attach(ws, first); }
  attach(ws, first) {
    this.ws = ws; this.heard = Date.now(); return new Promise(done => {
      const old = this.seat; let settled = false; const end = r => { if (!settled) { settled = true; done(r); } }; ws.onmessage = e => { if (this.ws !== ws) return; this.heard = Date.now(); let m; try { m = JSON.parse(e.data); } catch { return; } if (m.k === 'pong') { this.rtt = this.rtt ? this.rtt * .8 + (performance.now() - m.c) * .2 : performance.now() - m.c; return; } if (m.k === 'in') { this.seat = { code: m.code, tok: m.tok, id: m.id }; this.save(); this.set('on'); end({ ok: true, seat: this.seat }); return; } if (m.k === 'err' && !settled) { if (['expired', 'kicked'].includes(m.code)) this.forget(); this.want = false; ws.close(); end({ error: m.msg, code: m.code }); return; } if (m.k === 'closed') { this.forget(); this.want = false; } this.on.message(m); };
      ws.onclose = () => { if (this.ws !== ws) return; this.ws = null; clearInterval(this.beat); end({ error: 'The race server closed the line. Try again.' }); if (this.want && this.seat) this.retry(); else this.set('off'); };
      this.beat = setInterval(() => { if (this.ws !== ws) return; if (Date.now() - this.heard > 6500) { ws.onclose(); try { ws.close(); } catch {} return; } this.send({ k: 'ping', c: performance.now(), r: Math.round(this.rtt) }); if (Date.now() - (this.saved || 0) > 5000) { this.saved = Date.now(); this.save(); } }, 1000);
      ws.send(JSON.stringify({ v: PROTOCOL, tok: old?.tok, ...first }));
    });
  }
  // keep knocking for as long as the server may be holding our place
  async retry() {
    if (this.trying) return; this.trying = true; const t0 = Date.now(), seat = this.seat; this.set('retry'); let n = 0, why = '';
    while (this.want && this.seat === seat && Date.now() - t0 < 90000) { try { const ws = await this.open(this.url); const r = await this.attach(ws, { k: 'resume', code: seat.code, tok: seat.tok }); if (r.ok) { this.trying = false; return; } why = r.error; if (r.code) break; } catch {} await wait(Math.min(3000, 400 * 2 ** n++)); }
    this.trying = false; if (this.want || why) { this.want = false; this.forget(); this.set('lost', why || 'Could not reconnect. Your place in the room has gone.'); }
  }
  send(m) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(m)); }
  quit(quiet) { this.want = false; if (this.ws) { const w = this.ws; if (!quiet || this.seat) { this.send({ k: 'leave' }); } this.ws = null; clearInterval(this.beat); setTimeout(() => { try { w.close(); } catch {} }, 60); } if (!quiet) { this.forget(); this.set('off'); } }
}
