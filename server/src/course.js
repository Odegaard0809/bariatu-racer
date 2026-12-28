// The road a race runs on, read from server/data (made by tools/bake.py out of the game itself).
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Track } from '../../site/js/track.js';
import { routeById, ROUTES } from '../../site/js/routes.js';
import { CFG } from './settings.js';
const here = dirname(fileURLToPath(import.meta.url)), dir = [CFG.data, join(here, 'data'), join(here, '../data')].find(d => d && existsSync(join(d, 'vehicles.json')));
if (!dir) throw new Error('Course data not found. Expected a data folder with vehicles.json beside the server.');
const json = f => JSON.parse(readFileSync(join(dir, f), 'utf8')), cache = new Map();
export const DIMS = json('vehicles.json');
export const isRoute = id => typeof id === 'string' && ROUTES.some(r => r.id === id || r.id + '~' === id);
export function course(id) {
  if (cache.has(id)) return cache.get(id); const d = json(id.replace('~', '_back') + '.json'), t = Object.create(Track.prototype), f = s => { const b = Buffer.from(s, 'base64'); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); };
  for (const k in d.arr) t[k] = f(d.arr[k]); Object.assign(t, { n: d.n, len: d.len, start: d.start, finish: d.finish, raceLen: d.raceLen, origin: d.origin, islands: d.islands });
  const br = d.bridge, isBridge = s => { let n = 0; while (n < br.length && br[n] <= s) n++; return n % 2 === 1; }, F = Float32Array;
  const world = { obstacles: d.ob.map(([s, x, r, kind]) => ({ s, x, r, kind })), chowks: d.chowks, stops: d.stops, thela: d.thela, base: t.B, isBridge, sites: d.sites.map(c => ({ ...c, arms: [], paths: c.paths.map(p => ({ ...p, x: F.from(p.x), y: F.from(p.y), z: F.from(p.z), s: F.from(p.s), k: F.from(p.k) })) })) };
  const c = { route: routeById(id), track: t, world }; cache.set(id, c); return c;
}
