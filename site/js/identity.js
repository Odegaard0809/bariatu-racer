// Who is riding: the name screen, its rules, the greeting, and the rider's record and achievements.
export const NAME_MAX = 16;
const GENERIC = /^rider$/i;
// letters of any script, digits, spaces and a few ordinary marks
export function checkName(raw) {
  const name = String(raw).normalize('NFC').replace(/\s+/g, ' ').trim(); if (!name) return { error: 'Naam toh likho, bhai!' }; if ([...name].length > NAME_MAX) return { error: `Thoda chhota karo: ${NAME_MAX} letters max.` };
  if (!/^[\p{L}\p{M}\p{N} ._'’&!-]+$/u.test(name)) return { error: "Only letters, numbers, spaces and . _ - ' & ! please." }; if (!/[\p{L}\p{N}]/u.test(name)) return { error: 'Use at least one letter or number.' }; if (GENERIC.test(name)) return { error: '“Rider” toh sab hain. Apna naam batao!' }; return { name };
}
export const ACHIEVEMENTS = [
  { id: 'win', t: 'Pehli Jeet', d: 'Win a race' }, { id: 'pani', t: 'Panipuri Premi', d: 'Eat at Bariatu Panipuri Centre' }, { id: 'paniwin', t: 'Panipuri ka Kamaal', d: 'Finish in the top 3 after a panipuri stop' }, { id: 'law', t: 'Kanoon ka Rakhwala', d: 'Wait at a red light and still finish in the top 3' }, { id: 'chor', t: 'Signal Chor', d: 'Jump 10 red lights in all' }, { id: 'dhulai', t: 'Dhulai Expert', d: 'Knock off 5 rivals in one race' }, { id: 'puja', t: 'Maa ka Aashirwad', d: 'Clear the Kokar Durga Puja challenge' }, { id: 'raja', t: 'Ranchi ka Raja', d: 'Finish in the top 3 on every route' },
];
export class PlayerIdentitySystem {
  constructor(prog) { this.p = prog; }
  get name() { return this.p.d.name; }
  get known() { return !!this.p.d.name && !GENERIC.test(this.p.d.name); }
  set(raw) { const r = checkName(raw); if (r.error) return r; const d = this.p.d, old = d.name; d.name = r.name; for (const b of d.board) if (b.n === old || GENERIC.test(b.n)) b.n = r.name; this.p.save(); return r; }
  welcome() { const n = this.name, d = this.p.d, i = (d.stats.races + new Date().getDate()) % 3; return d.stats.races ? [`${n} bhai, aaj sadak tumhara hai!`, `Aa gaye ${n}? Ranchi wait kar raha tha!`, `Johar ${n}! Chalein ek race?`][i] : `Welcome to Ranchi, ${n}!`; }
  // bank one race into the rider's record; returns newly earned achievements
  record(r) {
    const d = this.p.d, s = d.stats; s.races++; if (!r.dnf) s.finishes++; if (!r.dnf && r.pos === 1 && !['time', 'ko'].includes(r.mode)) s.wins++; s.ko += r.ko; s.near += r.near; s.redJumps += r.reds; s.obeyed += r.obeyed; s.penalty += r.pen; const top = !r.dnf && r.pos <= 3 && r.table.length > 1;
    const got = { win: !r.dnf && r.pos === 1 && r.table.length > 1, pani: r.panipuri === 'eaten', paniwin: r.panipuri === 'eaten' && top, law: r.obeyed > 0 && top, chor: s.redJumps >= 10, dhulai: r.ko >= 5, puja: r.challenge === 'puja' && r.ok, raja: r.allPlaced }; const out = []; for (const a of ACHIEVEMENTS) if (got[a.id] && !d.ach[a.id]) { d.ach[a.id] = Date.now(); out.push(a); } this.p.save(); return out;
  }
}
