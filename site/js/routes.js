// Route definitions. Every road shape is traced from OpenStreetMap; positions below are named places (see geo.js),
// [place, metres before/after] or fractions of the race. Zones only fill in where the map shows no land use.
import { ARMS, BUILDINGS, PATHS, PLACES, USE, at } from './geo.js';
const T = (to, L, R, o) => ({ to, L, R, ...o });
export const ROUTES = [
  { id: 'bariatu', tier: 0, ease: .87, path: 'bariatu', name: 'Bariatu Bawaal', hi: 'बरियातू बवाल', from: 'Booty More', to: 'Karamtoli Chowk', blurb: 'Hospital road: past SDA Mission, DAV and the RIMS gate, finishing at Karamtoli Chowk by the talab.', w: 8, median: true, seed: 83, start: ['booty', 30], finish: 'karamtoli',
    zones: [T(.2, 'mixed', 'mixed'), T(['rimsgate', -400], 'mixed', 'market'), T(['rimsgate', 250], 'market', 'market'), T(2, 'residential', 'mixed')],
    crossings: [.25, .5], potholes: [[.45, .6]],
    marks: [['hospital', 'rims']],
    signs: [[.03, 'rimsgate', 'karamtoli'], [['rimsgate', -300], 'karamtoli', 'rims', 'L'], [['karamtoli', -330], 'kutchery', ['Tagore Hill', 'टैगोर हिल'], 'R']],
    chowks: ['booty', 'rimsgate', 'karamtoli'], thela: { ll: [23.39897, 85.35588] }, // Bariatu Panipuri Centre, by Bariatu's own map position
    traffic: { auto: 5, erick: 2, car: 7, taxi: 1.4, bus: 1.4, school: 1.4, scooter: 3, cycle: 1, tempo: 1.2, truck: .8 }, density: 20, peds: 1.1, prize: 4000 },
  { id: 'main', tier: .3, path: 'main', name: 'Main Road Madness', hi: 'मेन रोड मैडनेस', from: 'Shaheed Chowk', to: 'Ranchi Junction', blurb: 'Round Albert Ekka’s statue at Firayalal, down MG Road past Daily Market and GEL Church, then left through Patel Chowk to the station.', w: 8, median: true, seed: 11, start: 130, finish: 'station',
    zones: [T('shaheed', 'mixed', 'mixed'), T(['patel', -330], 'market', 'market'), T('patel', 'market', 'mixed', { median: false, w: 6.8 }), T(2, 'market', 'station', { median: false, w: 6.8 })],
    crossings: [['daily', 0], ['sainik', 0]], island: [{ at: 'ekka', r: 5.5 }],
    marks: [['ru', 'ru'], ['firayalal', 'firayalal'], ['ekkaStatue', 'ekka'], ['gel', 'gel'], ['sujata', 'sujata', { ds: 34, side: -1 }], ['station', 'station']],
    signs: [[['ekka', -95], 'sujata', 'lalpur', 'L'], [['sarjana', 60], 'gel', 'station'], [['patel', -560], 'doranda', 'station', 'L']],
    chowks: ['shaheed', 'ekka', 'sarjana', 'ratan', 'sujata', 'patel'],
    traffic: { auto: 5, erick: 2, car: 5, taxi: 1, bus: 1.4, van: 1.5, scooter: 3, cycle: 1.4, crick: 1.2, tempo: 1 }, density: 32, peds: 1.5, prize: 4500 },
  { id: 'overbridge', tier: .6, path: 'overbridge', name: 'Overbridge Udaan', hi: 'ओवरब्रिज उड़ान', from: 'Sujata Chowk', to: 'Hinoo Chowk', blurb: 'Over the railway on the flyover, above Rajendra Chowk, off the ramp at MECON and down through Doranda to Hinoo.', w: 7.8, median: true, seed: 29, start: 130, finish: 'hinoo',
    zones: [T('flyend', 'mixed', 'mixed', { w: 7.4 }), T('mecon', 'military', 'residential', { median: false }), T('dcollege', 'industry', 'campus'), T(2, 'market', 'mixed')],
    decks: [{ from: ['mainrail', -190], to: 'flyend', h: 8.2, ramp: 150, open: true, rail: 'mainrail' }], island: [{ at: 'mecon', r: 4.2 }],
    marks: [['rotary', 'mecon']],
    signs: [[['sujata', 60], 'doranda', 'station', 'L'], [['mecon', -210], 'hinoo', 'court', 'L'], [['dcollege', 120], 'hinoo', 'airport']],
    chowks: ['sujata', 'rajendra', 'mecon', 'hinoo'],
    traffic: { auto: 4, erick: 1.4, car: 6, taxi: 1.6, bus: 1.4, scooter: 3, tempo: 1.2, truck: .6, cycle: .6 }, density: 32, peds: 1, prize: 5000 },
  { id: 'kanke', tier: 1, path: 'kanke', name: 'Kanke Road Run', hi: 'काँके रोड रन', from: 'Ratu Road', to: 'Chandni Chowk', blurb: 'Under the Ratu Road elevated corridor, left at Harmu Chowk, past Raj Bhavan, then flat out to the dam and Rock Garden.', w: 7.8, median: true, seed: 23, finish: 'chandni',
    zones: [T(['harmu', 30], 'mixed', 'mixed', { fly: true, w: 9.5 }), T(['rajgate', 240], 'mixed', 'govt'), T(['rockgate', -900], 'mixed', 'residential'), T('rockgate', 'green', 'residential', { median: false }), T(2, 'mixed', 'market', { median: false })],
    crossings: [.3], potholes: [[.6, .9]],
    marks: [['pahari', 'pahari'], ['rajbhavan', 'rajbhavan'], ['dam', ['rockgate', -222], { side: -1, shore: true, dress: true }], ['rock', 'rock', { ds: -150 }]],
    signs: [[['harmu', -260], 'kutchery', 'rajgate', 'L'], [['rajgate', 320], 'chandni', ['Morabadi', 'मोराबादी'], 'R'], [['rockgate', -330], 'chandni', 'rockgate', 'L']],
    chowks: ['harmu', 'rajgate', 'rockgate', 'chandni'],
    traffic: { auto: 4, erick: 2, car: 6, taxi: 1, bus: 1.2, school: 1.5, scooter: 3, cycle: 1.5, tempo: 1.2, truck: .6 }, density: 30, peds: 1, prize: 6000 },
  { id: 'doranda', tier: 2, path: 'doranda', name: 'Doranda Express', hi: 'डोरंडा एक्सप्रेस', from: 'Birsa Chowk', to: 'Birsa Munda Airport', blurb: 'Birsa Chowk, Hinoo Main Road, the back lanes behind Doranda Bazaar, then drag along Airport Road to the terminal.', w: 7.6, median: false, seed: 37, start: ['birsa', 30], finish: 'airport',
    zones: [T('hinoo', 'market', 'mixed', { median: true }), T('dcollege', 'residential', 'mixed', { median: true }), T(['doranda', 80], 'market', 'market'), T(['airport', -780], 'residential', 'residential', { w: 5.6 }), T(2, 'green', 'airfield', { w: 8.2, median: true })],
    potholes: [[.5, .8]], breakers: [.52, .62, .7, .78], decks: [{ from: ['railbridge', -110], to: ['railbridge', 110], h: 6.5, ramp: 80, rail: 'railbridge' }],
    marks: [['birsaStatue', 'birsa', { beside: 4, side: 1 }], ['airfield', ['airport', -330], { side: 1, dress: true }], ['airport', 'airport']],
    signs: [[['hinoo', -420], 'doranda', 'airport', 'R'], [['dcollege', 60], 'doranda', 'mecon'], [['airport', -860], 'airport', 'hinoo', 'R']],
    chowks: ['birsa', 'hinoo'],
    traffic: { auto: 5, erick: 1.6, car: 6, taxi: 3, bus: 1, school: 1, scooter: 3, cycle: 1, tempo: 1.4, truck: .7 }, density: 34, peds: 1.1, prize: 8000 },
  { id: 'booty', tier: 2.6, path: 'booty', name: 'Booty More Blast', hi: 'बूटी मोड़ ब्लास्ट', from: 'Kutchery Chowk', to: 'Booty More', blurb: 'Circular Road past the Public Park to Lalpur, Hazaribagh Road to Kokar, then the long NH33 pull to Booty More.', w: 7.6, median: true, seed: 71, start: ['kutchery', 55], finish: 'booty',
    zones: [T('nirmal', 'govt', 'mixed'), T('lalpur', 'market', 'market'), T('kokar', 'market', 'mixed', { median: false }), T('khelgaon', 'mixed', 'mixed', { w: 8.6 }), T(2, 'mixed', 'mixed', { w: 8.6 })],
    island: [{ at: 'kutchery', r: 6 }], crossings: [.4, .7], potholes: [[.35, .55]],
    marks: [['rotary', 'kutchery']],
    signs: [[['kutchery', 110], 'lalpur', 'kokar'], [['lalpur', -240], 'ekka', 'kokar', 'L'], [['kokar', -240], ['Kantatoli', 'कांटाटोली'], 'booty', 'L'], [['booty', -420], ['Ramgarh · Hazaribagh', 'रामगढ़ · हज़ारीबाग़'], ['Bariatu', 'बरियातू'], 'L']],
    chowks: ['kutchery', 'nirmal', 'milan', 'lalpur', 'kokar', 'khelgaon', 'booty'],
    traffic: { auto: 5, erick: 2, car: 6, taxi: 1, bus: 2, school: .8, scooter: 3, cycle: 1, tempo: 1.6, truck: 1.6 }, density: 33, peds: 1.1, prize: 9000 },
  { id: 'morabadi', tier: 3, path: 'morabadi', name: 'Morabadi Mayhem', hi: 'मोराबादी मेहम', from: 'Kanke Road', to: 'Tagore Hill', blurb: 'College lanes off Kanke Road, along the big maidan and the football stadium, then up Tagore Hill Road.', w: 6.6, median: false, seed: 41, finish: 'tagore',
    zones: [T(['rcollege', -120], 'residential', 'residential'), T(['maidan', -260], 'campus', 'residential'), T(['football', 260], 'residential', 'maidan'), T(['football', 700], 'residential', 'mixed'), T(2, 'mixed', 'residential')],
    breakers: [.16, .32, .47, .6, .82], potholes: [[.75, 1]],
    marks: [['college', 'rcollege'], ['maidan', 'maidan'], ['stadium', 'football'], ['tagore', 'tagore']],
    signs: [[.02, 'rcollege', 'maidan'], [['maidan', -330], 'football', 'tagore'], [['tagore', -900], 'tagore', ['Bariatu', 'बरियातू'], 'R']],
    chowks: [[['maidan', -150], 'मोराबादी मैदान', 'Morabadi Maidan'], [['football', 560], 'टैगोर हिल रोड', 'Tagore Hill Road']],
    traffic: { auto: 4, erick: 2, car: 5, school: 2, scooter: 4, cycle: 2.4, crick: 1, tempo: 1, bus: .6 }, density: 32, peds: 1.4, prize: 10000 },
  { id: 'dhurwa', tier: 4, path: 'dhurwa', name: 'Rath Mela Road', hi: 'रथ मेला रोड', from: 'Hinoo Chowk', to: 'Jagannathpur', blurb: 'Birsa Chowk, over the Hatia line, HEC township and the Dhurwa roundabout to the white shikhara of Jagannath Temple.', w: 7.8, median: false, seed: 53, start: ['hinoo', 20], finish: 'jagannath',
    zones: [T('birsa', 'mixed', 'market', { median: true }), T('goal', 'mixed', 'residential', { w: 8.2 }), T('dhurwa', 'green', 'residential'), T(['jagannath', -700], 'residential', 'residential'), T(2, 'mela', 'mela')],
    decks: [{ from: ['railbridge', -120], to: ['railbridge', 110], h: 6.5, ramp: 80, rail: 'railbridge' }], island: [{ at: 'dhurwa', r: 6.5 }], breakers: [.8, .9], potholes: [[.45, .62]],
    marks: [['birsaStatue', 'birsa', { beside: 4, side: -1 }], ['rotary', 'dhurwa'], ['jagannath', 'jagannath']],
    signs: [[['birsa', -330], 'dhurwa', ['Khunti', 'खूँटी'], 'L'], [['goal', -260], ['HEC Township', 'एच.ई.सी. टाउनशिप'], 'dhurwa', 'R'], [['dhurwa', -190], 'jagannath', ['Dhurwa', 'धुर्वा'], 'R']],
    chowks: ['hinoo', 'birsa', 'goal', 'dhurwa'],
    traffic: { auto: 4, erick: 1, car: 5, bus: 1.6, truck: 1.6, scooter: 3, cycle: 2, tempo: 1.4, school: 1 }, density: 33, peds: 1.1, prize: 12000 },
  { id: 'ring', tier: 5, path: 'ring', name: 'Ring Road Challenge', hi: 'रिंग रोड चैलेंज', from: 'Tupudana', to: 'Rampur side', blurb: 'The southern Ring Road at full length: open highway, sal forest, paddy and overloaded trucks.', w: 11, median: true, seed: 67, minR: 90, hwy: true, start: ['tupudana', 60],
    zones: [T(.06, 'village', 'dhaba'), T(.3, 'fields', 'fields'), T(.4, 'forest', 'fields'), T(.46, 'village', 'village'), T(.66, 'fields', 'forest'), T(.72, 'dhaba', 'fields'), T(.88, 'forest', 'forest'), T(2, 'fields', 'village')],
    crossings: [.12, .5, .8], marks: [],
    signs: [[.03, ['Ring Road', 'रिंग रोड'], ['Ranchi', 'राँची'], 'L'], [.5, ['Rampur', 'रामपुर'], ['Namkum', 'नामकुम'], 'L'], [.86, ['Jamshedpur', 'जमशेदपुर'], ['Ranchi', 'राँची'], 'L']],
    chowks: ['tupudana'],
    traffic: { truck: 6, car: 6, bus: 2.4, tempo: 2, tractor: 1.2, scooter: 1.4, auto: 1 }, density: 34, peds: .35, prize: 16000 },
];
// The Lalpur to Kokar stretch on a Durga Puja night: one-way by police order, heavy vehicles banned, lit from Chunna Bhatta to the chowk (see puja.js)
const PUJA = (b => ({ ...b, id: 'puja', name: 'Kokar Durga Puja', hi: 'कोकर दुर्गा पूजा', from: 'Lalpur Chowk', to: 'Kokar', start: ['lalpur', 40], finish: ['kokar', 560], puja: true, oneway: true, tier: .4, ease: .93, potholes: [], crossings: [['kokar', -1500]], signs: [[['kokar', -900], 'kokar', ['Kantatoli', 'कांटाटोली'], 'R']], marks: [], island: [], chowks: ['lalpur', 'kokar'], traffic: { auto: 4, erick: 3, car: 4, scooter: 5, cycle: 1 }, density: 20, peds: 1.4 }))(ROUTES.find(r => r.id === 'booty'));
export const CHALLENGES = [
  { id: 'puja', route: 'puja', name: 'Kokar Durga Puja', hi: 'कोकर दुर्गा पूजा', kind: 'race', top: 3, night: true, need: 0, blurb: 'Puja night, Lalpur to Kokar: 14 light gates, a ceiling of lights, the palace pandal, dhak, and a road packed with people. Follow the gap, use the horn (H), finish in the top 3.', prize: 12000 },
  { id: 'office', route: 'main', name: 'Office Late', hi: 'दफ़्तर लेट', kind: 'time', time: 185, need: 1, blurb: 'Reach Ranchi Junction before the clock runs out. Extra traffic, no rivals.', density: 1.35, prize: 7000 },
  { id: 'pehelwan', route: 'kanke', name: 'Pehelwan', hi: 'पहलवान', kind: 'ko', ko: 5, need: 2, blurb: 'Knock five riders off their bikes before Chandni Chowk.', prize: 10000 },
  { id: 'raat', route: 'main', name: 'Raat ki Race', hi: 'रात की रेस', kind: 'race', night: true, need: 3, blurb: 'Main Road after dark. Shutters half down, headlights on, win it.', prize: 14000 },
  { id: 'barsaat', route: 'morabadi', name: 'Sawan Sprint', hi: 'सावन स्प्रिंट', kind: 'race', rain: true, need: 4, blurb: 'Monsoon over Morabadi. Less grip, more drama. Finish first.', prize: 18000 },
];
// ---- every road can also be raced the other way: same street, same places, sides and order swapped ----
const HOME = { bariatu: 'booty', main: 'shaheed', overbridge: 'sujata', kanke: ['Ratu Road', 'रातू रोड'], doranda: 'birsa', booty: 'kutchery', morabadi: ['Kanke Road', 'काँके रोड'], dhurwa: 'hinoo', ring: 'tupudana' };
const flip = d => d === 'L' ? 'R' : d === 'R' ? 'L' : d, neg = k => Array.isArray(k) ? [neg(k[0]), -k[1]] : typeof k === 'number' && k <= 1 ? 1 - k : k;
const cache = {};
export function reversed(d) {
  if (d.back) return d.back; if (cache[d.id]) return cache[d.id]; const P = d.path + '~';
  if (!PATHS[P]) { const st = u => [...u].reverse().join(''), U = USE[d.path]; PATHS[P] = PATHS[d.path].slice().reverse(); if (U) USE[P] = [st(U[1]), st(U[0])]; ARMS[P] = (ARMS[d.path] || []).map(a => [a[0], -a[1], ...a.slice(2)]); BUILDINGS[P] = BUILDINGS[d.path]; }
  const end = (k, by) => k === undefined ? undefined : typeof k === 'number' && k > 1 ? { end: k } : Array.isArray(k) ? [k[0], -k[1]] : by ? [k, by] : k;
  const onRoute = k => typeof k === 'string' && PLACES[k] && PATHS[d.path].some((q, i) => { const p = at(k), n = PATHS[d.path][i + 1]; if (!n) return false; const dx = n[0] - q[0], dz = n[1] - q[1], l = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((p[0] - q[0]) * dx + (p[1] - q[1]) * dz) / l)); return Math.hypot(q[0] + dx * t - p[0], q[1] + dz * t - p[1]) < 70; });
  const home = HOME[d.id], chs = d.chowks.filter(c => typeof c === 'string'); if (!chs.length) chs.push(d.signs[0][1]);
  const signs = d.signs.map(([p, a, b, dir]) => { if (typeof p === 'number') return [p, home, chs[chs.length - 2] || chs[0] || home]; const at0 = [p[0], -Math.abs(p[1])]; return dir && onRoute(b) && !onRoute(a) ? [at0, a, home, flip(dir), dir] : dir ? [at0, home, b, flip(dir)] : [at0, home, chs[0] === home ? chs[1] || home : chs[0]]; }).filter(g => g[1] !== g[2]);
  const zones = d.zones.map((z, i) => ({ ...z, to: i ? neg(d.zones[i - 1].to) : 2, L: z.R, R: z.L })).reverse();
  return cache[d.id] = { ...d, id: d.id + '~', back: d, path: P, from: d.to, to: d.from, seed: d.seed + 500, start: end(d.finish, typeof d.finish === 'string' ? 30 : 0), finish: end(d.start), zones, signs, blurb: `The same road run the other way, ${d.to} to ${d.from}, with every landmark on the opposite side.${d.id === 'bariatu' ? ' The Bariatu hills now rise on your left.' : ''}`,
    crossings: d.crossings?.map(neg), breakers: d.breakers?.map(neg), potholes: d.potholes?.map(([a, b]) => [neg(b), neg(a)]), decks: d.decks?.map(q => ({ ...q, from: neg(q.to), to: neg(q.from) })), marks: d.marks.map(([n, k, o]) => [n, neg(k), ...(o ? [{ ...o, ...(o.ds ? { ds: -o.ds } : {}), ...(o.side ? { side: -o.side } : {}) }] : [])]), chowks: d.chowks.map(c => typeof c === 'string' ? c : [neg(c[0]), ...c.slice(1)]) };
}
export const routeById = id => id === 'puja' ? PUJA : id.endsWith('~') ? reversed(ROUTES.find(r => r.id === id.slice(0, -1))) : ROUTES.find(r => r.id === id);
