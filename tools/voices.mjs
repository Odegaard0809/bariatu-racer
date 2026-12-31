// Prints every dialogue line as CSV so it can be recorded. Save clips, list them in site/voices/manifest.json as
// { "line-id": "file.mp3" }, then set VOICE_PACK in site/js/dialogue.js to './voices/manifest.json'.
import { readFileSync } from 'node:fs';
const d = JSON.parse(readFileSync(new URL('../site/data/dialogue.json', import.meta.url), 'utf8')), slug = t => t.split('|')[0].toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), q = s => `"${String(s).replace(/"/g, '""')}"`, out = [];
const add = (cat, who, ev, a) => a.forEach(t => { const [ro, hi] = t.split('|'); out.push([slug(t), cat, who, ev, ro, hi]); });
for (const [c, e] of Object.entries(d.categories)) for (const [ev, a] of Object.entries(e)) add(c, ev.startsWith('p_') ? 'player' : 'any', ev, a);
for (const [w, e] of Object.entries(d.riders)) for (const [ev, a] of Object.entries(e)) add('rider', w, ev, a);
for (const l of [...d.location_commentary, ...d.location_commentary_puja]) add('location', 'any', 'near ' + l.place, l.lines);
console.log('id,category,character,event,hinglish,hindi'); for (const l of out) console.log(l.map(q).join(','));
