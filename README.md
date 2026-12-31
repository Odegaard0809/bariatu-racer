# Bariatu Racer

A browser motorcycle racing and street-fighting game set in Ranchi. Three.js, plain JavaScript modules, no build step, no backend.

## Play locally

`node server/server.mjs` and open http://localhost:8080 (Node 18 or newer, nothing to install). That gives you single player and multiplayer.
For single player only, double-click `dist/bariatu-racer.html`.

## Deploy

See **DEPLOY.md**. Multiplayer needs the race server; a plain web host such as Netlify runs single player only.

## Controls

Weapons: **V** swing, **R** switch, **1** hockey stick, **2** bat, or the Swing button and the weapon badge on a phone. Gamepad: right shoulder swings.

| Action | Keyboard | Touch |
|---|---|---|
| Accelerate / brake | Up, W / Down, S | Gas / Brake (auto accelerate is on by default for touch) |
| Steer | Left, A / Right, D | Left pad |
| Punch left / right | Z / X | Punch picks the nearer rival |
| Kick | C | Kick |
| Dodge | Space or Shift | Dodge |
| Horn | H | Horn |
| Pause | Esc or P | Pause button |

A gamepad also works: stick, triggers, face buttons.

## Source map (`site/js`)

| File | Job |
|---|---|
| `main.js`, `game.js` | Boot, race state, camera, frame loop |
| `bike.js` | Player and rival bike physics, crashes, remounting |
| `riders.js` | Rider poses, ragdoll, pedestrians |
| `traffic.js`, `opponents.js` | Traffic and rival AI, police |
| `combat.js`, `collision.js` | Fighting and contact tests |
| `geodata.js` (generated), `geo.js`, `track.js`, `routes.js` | Real map data, spline, route definitions |
| `dialogue.js` | Lines, characters, triggers, voices |
| `mapreport.js` (generated) | In-game map accuracy report |
| `world.js`, `landmarks.js`, `arch.js`, `props.js`, `models.js`, `build.js`, `atlas.js` | Streets, terrain, landmarks, buildings, vehicles, Hindi signs |
| `surface.js`, `ground.js`, `flora.js`, `light.js` | Materials, road and terrain shading, trees and grass, sky, times of day, post-processing |
| `audio.js`, `fx.js`, `input.js`, `progress.js`, `ui.js`, `mapview.js` | Sound, particles, controls, saves, menus, map |

Rename the game in `config.js` (`TITLE`), `main.js` (`document.title`) and in the `<title>` and headings of `index.html`. After editing, `npm install && npm run build` refreshes the single file.

## Multiplayer

The server runs each race itself, with the same bike, traffic, signal, weapon and rival code as single player (`server/src/arena.js`
imports `site/js`). Phones send only what the rider presses; nobody's phone decides its own position, damage or result.

| File | Job |
| --- | --- |
| `server/src/index.js` | Web page, `/health`, `/ws`, message limits |
| `server/src/room.js` | Room codes, lobby, host, reconnecting, results, sending updates |
| `server/src/arena.js` | One race, 60 steps a second, no screen |
| `server/src/course.js`, `server/data` | Roads, obstacles, junctions and vehicle sizes, exported from the game by `tools/bake.py` |
| `site/js/net.js` | Finding the server, the socket, getting back in |
| `site/js/netgame.js` | Your bike predicted and corrected, everyone else carried forward to now |
| `site/js/netui.js` | Create, join, lobby, name tags, results |
| `site/js/netshared.js` | Update format and online bike balance, shared by both sides |
| `site/js/server-url.js` | Address of the race server when the page is hosted elsewhere |

- Riders 20 times a second, traffic 10 times a second, about 18 KB a second to each phone.
- A swing is judged by where the target was on the attacker's own screen, up to 0.28 s back. Speed is capped at one tick of riding per tick of server time.
- A dropped rider glides to the left kerb, touches nobody, is marked "reconnecting", and is removed after `RECONNECT_SECONDS`. No AI ever takes over a friend.
- Online, all six bikes are open, the gaps between them are smaller and garage upgrades do not count. The daroga and the Durga Puja challenge are single player only. People on the pavement and at zebra crossings are scenery and differ from screen to screen.
- After changing anything in `site/js` or `server/src`: `npm install`, then `npm run build`. After changing a route or street furniture also run `python3 tools/bake.py server/data` (serve `site/` on port 8123 first).

## Weapons

All numbers are in `site/js/weapons.js`: damage, reach, swing time, cooldown, knockback, stagger, accuracy, hits before breaking.
Hockey stick 26 damage every 1.2 s, cricket bat 40 every 1.8 s with a longer reach and a harder shove. Rivals and online players use the same table.
`FIGHT` in the same file decides when aggressive, defensive and strategic rivals swing.

## Graphics

Version 6.0.0 replaced nearly every model and surface. See `GRAPHICS_REPORT.md` for scores, tests and limits, and `ASSETS.md` for the source of every asset. The scripts that build the assets are in `art/art-sources.zip`; the game does not need them.

- Presets are in `GFX` in `game.js`: low, medium, high, ultra. Auto picks low on touch devices, high on a dedicated or Apple graphics chip, medium otherwise. Shadow quality, render resolution and post-processing can be set separately under Settings.
- Times and weather are the `TIMES` table in `light.js`: morning, afternoon, golden hour, sunset, night, overcast, rain, after rain. `wet` (0 to 1) drives road wetness, spray and reflections; `lit` drives street lamps and headlights.
- High and Ultra only: screen-space reflections (`ssr`, runs only when the road is wet or water is in view) and the second, far shadow cascade (`csm`). Low and Medium keep the new light, materials and wet roads, with sky reflections only.
- With automatic resolution the game lowers its render scale by itself when frames take longer than 25 ms.
- The street is built in 60 m blocks ahead of the rider and freed behind.
- Times of day and weather are in `TIMES` in `light.js`. Every route can be raced in reverse from the route screen; `reversed()` in `routes.js` derives it.

## Geography

- Roads, junction positions, side roads, building outlines, land use and water come from OpenStreetMap (© OpenStreetMap contributors, ODbL). They were read off z13 to z17 map sheets because the live Overpass servers refused or were too busy. The scripts are in `tools/geo`; the source map sheets are not included, so rerunning them needs new captures or an Overpass export.
- Ground height comes from SRTM-derived terrain tiles at true scale: a 20 m grid over the Bariatu, Chiraundi and Tagore hills, 60 m over the city, 90 m beyond. `tools/geo/relief.py` builds the finer grids. Bare rock and woods come from OpenStreetMap.
- On Bariatu Road the hills are on the right from Booty More to Karamtoli and on the left in the reverse race. `World.summits()` finds every summit a rider can see and keeps unmapped plots in front of it low.
- Every route is true to scale. `MAP_VALIDATION.md` lists each landmark and junction with its real position, in-game position and error, and what is not exact. The same report opens in the game under Settings. Regenerate it with `python3 tools/report.py` while the site is served on port 8123 (needs Playwright).

## Kokar Durga Puja challenge

- Everything festive is in `puja.js`; the route is `PUJA` in `routes.js`, on the real Lalpur to Kokar road.
- Taken from published reports: 14 light gates (six of 50 ft, eight of 26 ft), Chandannagar-style lighting from Chunna Bhatta to Kokar Chowk, a 100 ft ceiling light, a Rajasthani palace pandal with a mirror-hall interior, a fair with rides behind it, the committee's 1967 founding (Prabhat Khabar, 2025), one-way running from Lalpur to Kokar and the heavy-vehicle ban (Ranchi traffic plan, October 2026).
- The crowd on the road is in `mob.js` (520 to 1,500 people depending on the graphics setting). `mid()` and `half()` set the gap riders follow, `max` sets how many people there are. No vehicles are spawned in this stretch.
- Not surveyed: the exact pandal plot, the side of the road it stands on, and the spot where the lights begin. They are placed just before Kokar Chowk, on the left, and 720 m before the chowk.

## Panipuri thela

About 170 m before the thela two round buttons appear beside the other controls: **Stop & eat** (E) and **Skip** (Q). After a yes the bike brakes and pulls in by itself; **Cancel** works until it has stopped.

- Code: `panipuri.js`. Numbers: `PANIPURI` in `tuning.js` (cost, speed limit, boost sizes, 30 s duration).
- Placed by latitude and longitude in the `bariatu` route (`thela.ll`), about 120 m from Bariatu's published map position, on the nearest free stretch of the left kerb. The stall itself is made up. When the route is raced in reverse it stays on the rider's left.
- Measured on a stock bike: the stop costs 12 to 13 s and the boost gives back about 3 s of riding, plus harder punches and 25 health. Raise `topSpeed`, `duration`, or shorten `puris` to make it pay more.

## Traffic signals

- Code: `signals.js` (lights, cross traffic, violations, rival behaviour). Numbers: `SIGNAL` and `SIGNAL_MANNERS` in `tuning.js`.
- Signals in the racing part of a route: Albert Ekka, Sarjana, Sujata, Lalpur, Hinoo, Birsa and Ratu Road (Harmu turn). Prabhat Khabar reported red-light cameras at all of these except Albert Ekka Chowk, whose signal is mentioned by The Photon News.
- Added for the game, not confirmed: RIMS Gate, Kokar and MECON. The light timings are game values.
- No signals on the Ring Road, Morabadi or the Durga Puja stretch.
- Nobody is penalised for crossing on green or yellow, for being inside the junction when it changes, for being unable to stop in time, or for nosing over the line and stopping.

## Rider name and records

- `identity.js` holds the name rules, greeting and achievements; `personalise.js` writes the result remarks. Saves from older versions keep working; a rider still called "Rider" is asked for a name.

## Dialogue and voices

- Every line, character voice, cooldown and location comment is in `site/data/dialogue.json`, grouped by category. Edit that file; no code changes are needed. Each line has a Hinglish and a Devanagari version, and `{name}` becomes the player's name.
- After editing, run `node tools/bundle.mjs`. It refreshes the offline file and `dialogue-data.js`, the copy used if a host will not serve JSON.
- The lines are spoken by recorded clips in `site/assets/voices.bin`, one voice for each kind of rider. They were made with the open Kokoro speech model (`art/voice_build.py`, inside `art/art-sources.zip`). A line without a clip is shown as a subtitle only, so after adding a line, run that script to give it a voice.
- To use your own recordings, save them as `art/clips/<line-id>.<voice>.mp3` and run the script: it keeps clips that exist and packs them all. `node tools/voices.mjs > VOICE_LINES.csv` lists every line with its id.
- On phones sound starts with the first touch and is checked again on every touch (`watch()` in `audio.js`).

## Before publishing publicly

Three.js is MIT licensed; Baloo 2 is under the SIL Open Font License.
