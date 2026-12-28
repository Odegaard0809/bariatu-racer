// RaceResultPersonalisation: a couple of remarks about the race that was actually run.
import { rng } from './config.js';
const ord = n => n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th');
export function resultRemarks(r, name) {
  const R = rng(Date.now() & 0xffffff), o = [], add = (w, ...t) => o.push({ w, t: R.pick(t) }), beat = r.table.filter((b, i) => !b.me && i > r.table.findIndex(x => x.me)).map(b => b.name), ahead = r.table[0] && !r.table[0].me ? r.table[0].name : null, win = !r.dnf && r.pos === 1 && r.table.length > 1;
  if (r.wreck) add(9, `${name} bhai, bike ka RIP ho gaya!`, `${name}, garage wala phone kar raha hai!`); if (r.late) add(9, `${name} bhai, boss gate pe khade hain!`);
  if (win) add(8, `${name} bhai, aaj toh sadak hila diye!`, `${name} ne Ranchi ka naam roshan kar diya!`, `Ab bolo, kaun tha tez? ${name}!`); else if (!r.dnf && r.pos <= 3) add(6, `${name}, izzat bach gaya! ${ord(r.pos)} bhi chalta hai.`, `${name} bhai, bas thoda aur gas aur number ek!`); else if (!r.dnf && r.table.length > 1) add(6, `${name}, sambhal ke bhai! Agli baar pakka.`, `${ahead} aage nikal gaya, ${name}. Kal hisaab karenge!`);
  if (r.lostTo) add(7, `Signal ka ${r.pen} second ${name} ko ${ord(r.crossed)} se ${ord(r.pos)} pe le aaya!`); if (r.pen && win) add(7, 'Signal todne mein champion, race jeetne mein bhi!'); else if (r.reds > 1) add(5, `${r.reds} signal toda? ${name} bhai, daroga ji naam poochh rahe hain!`); else if (r.reds === 1 && !r.lostTo) add(4, 'Das second ka chuna lag gaya!');
  if (r.panipuri === 'eaten') win || r.pos <= 3 && !r.dnf ? add(6, 'Panipuri ka kamaal hai!') : add(3, 'Panipuri badhiya tha, race thoda kam!'); if (r.downed.length) add(5, `${r.downed[0]} ko toh buri tarah pachhaad diye!`); else if (win && beat.includes('Bunty')) add(4, 'Bunty ko toh buri tarah pachhaad diye!');
  if (r.obeyed && !r.reds) add(3, `Red light pe ruke bhi! ${name}, traffic police khush hai.`); o.sort((a, b) => b.w - a.w); const lines = o.slice(0, 2).map(x => x.t);
  // a rival gets the last word now and then
  const sore = r.table.find(b => !b.me && (b.mood === 'agg' || b.mood === 'brawl')); if (sore && (win || r.downed.includes(sore.name)) && R() < .2) lines.push(`${sore.name}: “Milo tum Nucleus Mall mein, batate hain tumko!”`); return lines;
}
