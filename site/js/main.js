// Boot: fonts, save data, game loop and the screen flow between menu and races.
import { Game } from './game.js';
import { UI } from './ui.js';
import { Audio } from './audio.js';
import { Input } from './input.js';
import { Progress } from './progress.js';
import { DialogueEngine, loadLibrary } from './dialogue.js';
import { PlayerIdentitySystem } from './identity.js';
import { Track } from './track.js';
import { TITLE } from './config.js';
import { Multiplayer } from './netui.js';
import { PACKS, loadPack } from './assets.js';
import { loadPeople } from './people.js';
const $ = s => document.querySelector(s); document.title = "Bariatu Racer"; for (const [s, k] of [['.t1', 'top'], ['.t2', 'sub'], ['.t3', 'hi']]) for (const e of document.querySelectorAll(s)) e.textContent = TITLE[k];
const prog = new Progress(), audio = new Audio(prog.d.set); audio.watch(); let paused = false, busy = false, manual = false, still = false; const lens = {};
const input = new Input(a => { if (busy) return; if (a === 'pause') { if (['race', 'count'].includes(game.state)) app.pause(game.net ? document.querySelector('#mquit').hidden : !paused); } else if (a !== 'enter' && !paused) game.act(a); });
const tips = ['Left is fast, right is oncoming. It is still India.', 'A kick shoves a rival sideways. Time it when a bus is coming.', 'Punch a rider holding a hockey stick and you might get to keep it.', 'Dodge (Space) makes punches miss for a moment.', 'Press H for the horn. Traffic ahead moves over. Mostly.', 'Speed breakers are ramps if you believe in yourself.', 'Fall near the daroga and he writes a challan.', 'Red light: wait it out, or jump it and take 10 seconds at the finish.', 'Bariatu Panipuri Centre is on the left. Say yes and the bike stops by itself.', 'Rivals pay for red lights too. Watch who jumps.', 'Hockey stick: quick, light, 14 hits. Swing with V.', 'Cricket bat: slow, heavy, 10 hits. Time it.', 'Yellow rings on the road hold hockey sticks and bats.'];
let game, ui; const app = {
  auto: () => prog.d.set.auto ?? input.touch, track: r => lens[r.id] || (lens[r.id] = new Track(r)), len: r => app.track(r).raceLen, apply() { game.auto = app.auto(); game.setQuality(prog.d.set); if (!game.key && game.state === 'menu') app.menu(ui.route).then(() => ui.settings()); },
  async menu(route) { busy = true; audio.pause(false); ui.load(0, 'Opening the shutters…'); ui.clearHud(); game.state = 'loading'; await wait(30); await game.showroom(route, p => ui.load(p)); audio.duck = false; audio.apply(); busy = false; },
  async race(o) { if (busy) return; if (!ui.id.known) return ui.askName(o); busy = true; app.lastRace = o; app.pause(false, true); ui.clearHud(); game.state = 'loading'; ui.load(0, tips[Math.floor(Math.random() * tips.length)]); await wait(30); await game.start(o, p => ui.load(p)); audio.duck = true; audio.apply(); ui.screen(null); busy = false; last = 0; },
  // multiplayer: load the city behind the loading screen, then hand over to the server
  get loading() { return busy; }, still(v) { still = v; }, async netRace(m, build) { busy = true; paused = false; ui.pause(false); ui.clearHud(); game.state = 'loading'; ui.load(0, tips[Math.floor(Math.random() * tips.length)]); await wait(30); try { await build(p => ui.load(p)); } finally { busy = false; } audio.duck = true; audio.pause(false); audio.apply(); ui.screen(null); input.k = {}; input.t = {}; last = 0; },
  pause(on, quiet) { if (game?.net && !game.net.done && !quiet) { ui.mp.menu(on); return; } paused = on; if (on) game?.talk?.voice.stop(); ui.pause(on); if (!quiet || !on) audio.pause(on); input.k = {}; input.t = {}; last = 0; },
};
const wait = ms => new Promise(r => setTimeout(r, ms)); let last = 0;
function loop(ts) { requestAnimationFrame(loop); if (manual) return; const dt = last ? (ts - last) / 1000 : 1 / 60; last = ts; if (paused || busy || still || !game.player || !game.fx || game.state === 'loading' || document.hidden) return; game.adapt(dt * 1000); game.frame(dt); /* adapt first: resizing empties the canvas, which would flash */ }
async function boot() {
  try { game = new Game($('#view'), prog, audio, input); } catch (e) { $('#ltxt').textContent = 'This browser could not start WebGL. Try Chrome, Edge, Firefox or Safari with hardware graphics on.'; return; }
  ui = new UI(game, prog, audio, app, new PlayerIdentitySystem(prog)); await Promise.all([loadLibrary(), ...PACKS.map(loadPack), loadPeople()]); game.talk = new DialogueEngine(ui, audio, prog.d.set); game.setQuality(prog.d.set); game.auto = app.auto(); try { await Promise.race([Promise.all(['700 20px "Baloo 2"', '800 20px "Baloo 2"'].flatMap(f => [document.fonts.load(f, 'राँची'), document.fonts.load(f, 'Ranchi')])), wait(4000)]); } catch {}
  new Multiplayer(app, game, ui, prog, audio); await app.menu(ui.route); { const q = new URLSearchParams(location.search).get('room'); if (!ui.id.known) { ui.mp.invite = q; ui.askName(q ? 'mp' : null); } else if (!await ui.mp.boot()) ui.menu(); } requestAnimationFrame(loop); addEventListener('visibilitychange', () => { if (document.hidden && !game.net && ['race', 'count'].includes(game.state)) app.pause(true); }); window.__rr = { game, ui, app, prog, audio, manual: v => { manual = v; } };
}
boot().catch(e => { console.error(e); $('#ltxt').textContent = 'Something broke while building the city: ' + e.message; });
