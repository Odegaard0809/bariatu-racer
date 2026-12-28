// Game-wide constants, bikes, rivals. Change TITLE here to rename the game everywhere.
export const TITLE = { top: 'BARIATU', sub: 'RACER', hi: 'सटले त गेल्ले बेट्टा!' };
export const SAVE_KEY = 'rr-ranchi-v1';
export const KMH = 3.0;            // world m/s -> number on the speedometer (arcade scale)

// Fictional machines in the spirit of the bikes every Ranchi mohalla knows.
// top m/s, acc m/s2, hand 0-1, dur (bike hit points), punch multiplier
export const BIKES = [
  { id: 'heera', name: 'Heera Shandar 100', hi: 'हीरा शानदार', tag: 'The 100cc every papa owned', price: 0, top: 37, acc: 9.5, hand: .62, dur: 100, punch: 1, style: 'commuter', colors: [0xb3161b, 0x1b3f8f, 0x20242b, 0x157a4a], snd: { f: 38, cyl: 1, grit: .25 } },
  { id: 'pulse', name: 'Bajrang Pulse 150', hi: 'बजरंग पल्स', tag: 'College gate legend', price: 9000, top: 41, acc: 11.5, hand: .7, dur: 110, punch: 1.05, style: 'street', colors: [0x1f4fb5, 0x15171b, 0xb01020, 0x8d939c], snd: { f: 44, cyl: 1, grit: .4 } },
  { id: 'toofan', name: 'Toofan RTX 160', hi: 'तूफ़ान', tag: 'Quick hands, quicker corners', price: 18000, top: 43, acc: 12.8, hand: .84, dur: 105, punch: 1.05, style: 'street', colors: [0xf0f2f4, 0xd01822, 0x1b1d22, 0x2f6fd0], snd: { f: 47, cyl: 1, grit: .5 } },
  { id: 'nawab', name: 'Nawab Classic 350', hi: 'नवाब क्लासिक', tag: 'Dug-dug-dug. Built like a tank', price: 32000, top: 42, acc: 10.8, hand: .58, dur: 185, punch: 1.45, style: 'classic', colors: [0x1d4030, 0x7a1f1c, 0x17181a, 0xa88d5a], snd: { f: 25, cyl: 1, grit: .8 } },
  { id: 'yamdoot', name: 'Yamdoot Pandrah 155', hi: 'यमदूत पंद्रह', tag: 'Full fairing, zero fear', price: 52000, top: 48, acc: 13.2, hand: .93, dur: 95, punch: .95, style: 'sport', colors: [0x1747c4, 0x111318, 0xc4141c, 0xe9edf2], snd: { f: 56, cyl: 1, grit: .45 } },
  { id: 'dabang', name: 'Dabang 390', hi: 'दबंग', tag: 'Orange. Loud. Unreasonable', price: 85000, top: 51, acc: 16.5, hand: .9, dur: 115, punch: 1.2, style: 'naked', colors: [0xff6a00, 0xf4f4f4, 0x16181c, 0x2ab3c9], snd: { f: 50, cyl: 1, grit: .75 } },
];
export const UPGRADES = [
  { id: 'engine', name: 'Engine tuning', hi: 'इंजन', per: '+4% top speed, +7% pickup', cost: 3500 },
  { id: 'tyre', name: 'Grippy tyres', hi: 'टायर', per: '+7% handling', cost: 2500 },
  { id: 'guard', name: 'Crash guard', hi: 'लेग गार्ड', per: '+18% durability', cost: 2500 },
];
// mood: agg attacks, def avoids, fast flees, brawl tries to kick you into traffic
// type: how they talk (data/dialogue.json). signal: what they do at a red light (tuning.js). Seven of these start each race.
// style: when they swing a weapon (weapons.js FIGHT). weapon: what they carry. likes: what they pick up.
export const RIVALS = [
  { name: 'Pal from Kokar', type: 'local', voice: 1, hi: 'कोकर वाला पाल', mood: 'agg', signal: 'jump', style: 'aggressive', weapon: 'hockey', likes: 'hockey', shirt: 0xb3262a, helmet: 0x222222, bike: 1 },
  { name: 'Kauwa Kumar', type: 'menace', voice: 1, hi: 'कौवा कुमार', mood: 'brawl', signal: 'reckless', shirt: 0x24272b, helmet: 0x111214, bike: 3, style: 'aggressive', weapon: 'bat', likes: 'bat' },
  { name: 'Speedy', type: 'boast', voice: 1.08, hi: 'स्पीडी', mood: 'fast', signal: 'gamble', shirt: 0xd9a51c, helmet: 0xd9a51c, bike: 4, style: 'strategic', likes: 'hockey' },
  { name: 'Neelu Bhaiya', type: 'local', voice: .88, hi: 'नीलू भैया', mood: 'agg', signal: 'gamble', shirt: 0x2b55a0, helmet: 0x2b55a0, bike: 5, style: 'aggressive', weapon: 'hockey', likes: 'hockey' },
  { name: 'Toppo', type: 'college', voice: 1, hi: 'टोप्पो', mood: 'fast', signal: 'stop', shirt: 0x2f7a4c, helmet: 0xe4e5e4, bike: 2, style: 'defensive', likes: 'hockey' },
  { name: 'Bansi Bhaiya', type: 'exp', voice: 1, hi: 'बंसी भैया', mood: 'def', signal: 'stop', shirt: 0xc9bfa6, helmet: 0x8c8f94, bike: 3, style: 'strategic', weapon: 'bat', likes: 'bat' },
  { name: 'Lattan - Dhuska wala', type: 'local', voice: .95, hi: 'लट्टन धुस्का वाला', mood: 'brawl', signal: 'jump', shirt: 0xc65a22, helmet: 0xb5651d, bike: 0, style: 'aggressive', weapon: 'hockey', likes: 'hockey' },
  { name: 'Bunty', type: 'bunty', voice: 1, hi: 'बंटी', mood: 'agg', signal: 'reckless', shirt: 0x7a1220, helmet: 0xc8181e, bike: 5, style: 'aggressive', weapon: 'bat', likes: 'bat' },
  { name: 'Pintu', type: 'pintu', voice: 1, hi: 'पिंटू', mood: 'def', signal: 'gamble', shirt: 0x2aa7a0, helmet: 0xf2b80f, bike: 0, style: 'defensive', likes: 'bat' },
  { name: 'Rocky', type: 'rocky', voice: 1, hi: 'रॉकी', mood: 'fast', signal: 'jump', shirt: 0x17181c, helmet: 0xd4af37, bike: 4, style: 'strategic', likes: 'bat' },
  { name: 'Chhotu', type: 'chhotu', voice: 1, hi: 'छोटू', mood: 'brawl', signal: 'gamble', shirt: 0x6fae2f, helmet: 0xf4f4f4, bike: 0, style: 'aggressive', weapon: 'hockey', likes: 'hockey' },
  { name: 'Monty', type: 'monty', voice: 1, hi: 'मोंटी', mood: 'fast', signal: 'stop', shirt: 0x5b3fa0, helmet: 0x2b7bd1, bike: 2, style: 'strategic', weapon: 'bat', likes: 'bat' },
];
// everyone at the handlebars of a real device: one rider in single player, all of them in a multiplayer race
export const humans = g => g.humans || (g.player ? [g.player] : []);
export const isHuman = (g, b) => g.humans ? g.humans.includes(b) : b === g.player;
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export function rng(seed) { let a = seed >>> 0; const f = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; f.r = (a, b) => a + (b - a) * f(); f.i = n => Math.floor(f() * n); f.pick = a => a[Math.floor(f() * a.length)]; return f; }
