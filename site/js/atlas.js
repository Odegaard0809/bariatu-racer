// One canvas atlas holds every sign, shopfront, window and livery, so a whole street block draws in one call.
import * as THREE from 'three';
import { rng } from './config.js';
import { art } from './archkit.js';
import { vehArt } from './vehart.js';
import { paintSign, paintBoard, paintPoster, MORE, MURALS, paintMural, WALLADS, paintWallAd } from './archsigns.js';
const S = 2048, SH = 2432, F = '"Baloo 2","Mukta","Noto Sans Devanagari","Nirmala UI",sans-serif';
export const UV = {};          // name -> [u0,v0,u1,v1]
export const GROUPS = {};      // group -> [names]
let cv, g, ge, K = 2; const top = new Int16Array(S / 8);
// mask channels: R self-lit sign, G glass, B window with a light on behind it
function add(group, name, w, h, draw, glow = 0) {
  // lowest free place along a skyline of 8-unit columns
  const k = Math.ceil((w + 8) / 8), n = top.length; let x = 0, y = 1e9; for (let i = 0; i + k <= n; i++) { let m = 0; for (let j = i; j < i + k && m < y; j++) if (top[j] > m) m = top[j]; if (m < y) { y = m; x = i; } } top.fill(y + h + 7, x, x + k); x = x * 8 + 3; y += 3;
  if (y + h + 3 > SH) console.warn('atlas full at', name);
  ge.save(); ge.translate(x, y); ge.beginPath(); ge.rect(-2, -2, w + 4, h + 4); ge.clip(); if (glow) { ge.fillStyle = `rgb(${Math.round(glow * 255)},0,0)`; ge.fillRect(-2, -2, w + 4, h + 4); }
  g.save(); g.translate(x, y); g.beginPath(); g.rect(-2, -2, w + 4, h + 4); g.clip(); draw(g, w, h); g.restore(); ge.restore();
  UV[name] = [(x + .5) / S, 1 - (y + h - .5) / SH, (x + w - .5) / S, 1 - (y + .5) / SH];
  if (group) (GROUPS[group] || (GROUPS[group] = [])).push(name);
}
const mask = (x, y, w, h, gl, lit = 0) => { ge.fillStyle = `rgb(0,${Math.round(gl * 255)},${Math.round(lit * 255)})`; ge.fillRect(x, y, w, h); };
// sun-fade, rain streaks and dust so printed boards do not look new
function age(c, w, h, r, k = 1) { for (let i = 0; i < 26 * k; i++) { const x = r.r(0, w), l = r.r(h * .2, h); c.fillStyle = `rgba(${r() < .6 ? '60,48,36' : '235,228,214'},${r.r(.02, .07)})`; c.fillRect(x, r.r(0, h * .4), r.r(1, 5), l); } const gr = c.createLinearGradient(0, h * .7, 0, h); gr.addColorStop(0, 'rgba(70,56,42,0)'); gr.addColorStop(1, 'rgba(70,56,42,.28)'); c.fillStyle = gr; c.fillRect(-2, -2, w + 4, h + 4); }
const fill = (c, col, w, h) => { c.fillStyle = col; c.fillRect(-2, -2, w + 4, h + 4); };
function text(c, t, x, y, size, col, max, opt = {}) {
  let s = size; c.textAlign = opt.align || 'center'; c.textBaseline = 'middle';
  do { c.font = `800 ${s}px ${F}`; s -= 1; } while (max && c.measureText(t).width > max && s > 7);
  if (opt.stroke) { c.lineWidth = opt.sw || 4; c.strokeStyle = opt.stroke; c.lineJoin = 'round'; c.strokeText(t, x, y); }
  c.fillStyle = col; c.fillText(t, x, y);
}
const SHOPS = [
  ['झारखण्ड किराना भंडार', 'आटा · चावल · दाल · मसाला', '#c8181e', '#ffe14a'], ['बिरसा मेडिकल हॉल', 'दवा की दुकान · 24 घंटे', '#0a7d43', '#ffffff'],
  ['छोटानागपुर वस्त्रालय', 'साड़ी · सूट · लहंगा', '#7a1257', '#ffd54a'], ['राँची मिष्ठान भंडार', 'रसगुल्ला · लड्डू · समोसा', '#f2a900', '#8b0f12'],
  ['सुवर्णरेखा ज्वेलर्स', 'सोना · चाँदी · हीरा', '#4a0d14', '#f5cf6b'], ['जोहार मोबाइल', 'रिचार्ज · रिपेयर · एक्सेसरीज़', '#1256b8', '#ffffff'],
  ['पलाश साड़ी सेंटर', 'थोक एवं खुदरा विक्रेता', '#e2521b', '#ffffff'], ['माँ भवानी हार्डवेयर', 'सीमेंट · छड़ · पेंट', '#17408b', '#ffe14a'],
  ['सरना बुक डिपो', 'किताब · कॉपी · फ़ोटोस्टेट', '#ffffff', '#b3141b'], ['धुस्का चाट कॉर्नर', 'गरम धुस्का · घुगनी · बर्रा', '#ffd400', '#b3141b'],
  ['लिट्टी-चोखा सेंटर', 'शुद्ध देसी घी', '#0c6b3a', '#ffe14a'], ['कोयल ऑटो पार्ट्स', 'सभी टू-व्हीलर रिपेयर', '#20242b', '#ff9d1c'],
  ['टैगोर स्टूडियो', 'पासपोर्ट फ़ोटो 5 मिनट में', '#0f7d8c', '#ffffff'], ['दशम टूर एंड ट्रेवल्स', 'पटना · टाटा · कोलकाता', '#2b2e83', '#ffffff'],
  ['हुण्डरू होटल', 'शाकाहारी एवं मांसाहारी', '#a3121a', '#ffffff'], ['जायसवाल बैटरी हाउस', 'इन्वर्टर · बैटरी · स्टेबलाइज़र', '#ffe000', '#1b1b6b'],
  ['न्यू कोहिनूर टेलर्स', 'सूट-शेरवानी स्पेशलिस्ट', '#3b1f6b', '#ffd9f0'], ['नागपुरी म्यूज़िक सेंटर', 'मांदर · नगाड़ा · बाँसुरी', '#d13b0f', '#fff3b0'],
  ['हिनू जूता घर', 'जूता · चप्पल · सैंडल', '#ffffff', '#1a4fa3'], ['बाबा बैद्यनाथ जनरल स्टोर', 'नारियल · अगरबत्ती · पूजा सामग्री', '#f26a1b', '#ffffff'],
  ['मोराबादी चश्मा घर', 'कम्प्यूटर से आँख जाँच', '#e9f5ff', '#0b4fa0'], ['डोरंडा साइकिल स्टोर', 'नई साइकिल · किराये पर', '#12753f', '#ffffff'],
  ['रुगड़ा-खुखड़ी रेस्टोरेंट', 'झारखण्डी थाली ₹120', '#5b2a12', '#ffd97a'], ['शिवम इलेक्ट्रॉनिक्स', 'टीवी · फ़्रिज · कूलर', '#0d47a1', '#ffeb3b'],
];
const BOARDS = [
  ['IIT-JEE | NEET', 'संकल्प क्लासेस', 'लालपुर, राँची', '#0b2c6b', '#ffd400', '#fff'], ['JPSC · SSC · Bank PO', 'लक्ष्य कोचिंग सेंटर', 'सर्कुलर रोड', '#b3141b', '#fff', '#ffe14a'],
  ['जोहार झारखण्ड', 'जल · जंगल · ज़मीन', 'पर्यटन विभाग शैली', '#0f6b3a', '#fff', '#ffd400'], ['सरहुल की शुभकामनाएँ', 'साल फूल का त्योहार', 'राँची', '#fff3c4', '#b3141b', '#0f6b3a'],
  ['पलामू छड़ सीमेंट', 'घर बनेगा दमदार', '', '#e2521b', '#fff', '#ffe14a'], ['रसीली चाय', 'एक कप और हो जाए!', '', '#7a1f12', '#ffd97a', '#fff'],
  ['हेलमेट पहनिए', 'घर पर कोई इंतज़ार कर रहा है', 'यातायात पुलिस, राँची', '#ffffff', '#b3141b', '#17408b'], ['स्वच्छ राँची सुन्दर राँची', 'राँची नगर निगम', '', '#1b8a5a', '#fff', '#ffe14a'],
  ['नागपुरी संध्या', 'शनिवार शाम 6 बजे · मोराबादी मैदान', '', '#4b1470', '#ffd400', '#fff'], ['दशम फॉल्स', 'राँची से 40 किमी', 'आइए घूमें झारखण्ड', '#0e6f9c', '#fff', '#ffe14a'],
];
const POSTERS = [['किराये के लिए खाली', 'TO-LET', '#fff', '#c8181e'], ['पढ़ाई में कमज़ोर?', 'होम ट्यूशन', '#ffe14a', '#17408b'], ['कम्प्यूटर कोर्स', 'DCA · Tally', '#1256b8', '#fff'], ['करम पर्व', 'महोत्सव', '#0f6b3a', '#ffe14a'], ['हॉकी टूर्नामेंट', 'मोराबादी', '#f26a1b', '#fff'], ['यहाँ पोस्टर', 'न चिपकाएँ', '#eee', '#222'], ['नागपुरी फ़िल्म', 'गाँव कर छोरा', '#7a1257', '#ffd54a'], ['फुचका उत्सव', 'आइए खाइए', '#d13b0f', '#fff']];
export function buildAtlas(track, res = 2) {
  K = res;
  top.fill(0); for (const k in UV) delete UV[k]; for (const k in GROUPS) delete GROUPS[k];
  cv = document.createElement('canvas'); cv.width = S * K; cv.height = SH * K; g = cv.getContext('2d'); g.scale(K, K);
  const ec = document.createElement('canvas'); ec.width = S * K / 2; ec.height = SH * K / 2; ge = ec.getContext('2d'); ge.scale(K / 2, K / 2); ge.fillStyle = '#000'; ge.fillRect(0, 0, S, SH);
  g.fillStyle = '#fff'; g.fillRect(0, 0, S, SH);
  const r = rng(5);
  add(null, 'white', 24, 24, (c, w, h) => fill(c, '#fff', w, h));
  for (const [n, c1, gl] of [['lampW', '#fffbe0', 1], ['lampR', '#ff2a1c', 1], ['lampY', '#ffb020', 1], ['lampG', '#2bff7a', 1]]) add(null, n, 24, 24, (c, w, h) => fill(c, c1, w, h), gl);
  add(null, 'chequer', 64, 64, (c, w, h) => { for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { c.fillStyle = (i + j) & 1 ? '#111' : '#fff'; c.fillRect(i * 8 - 1, j * 8 - 1, 10, 10); } });
  add(null, 'kerb', 128, 24, (c, w, h) => { fill(c, '#f2f2ee', w, h); c.fillStyle = '#191919'; c.fillRect(32, -2, 32, 30); c.fillRect(96, -2, 32, 30); });
  add(null, 'kerbY', 128, 24, (c, w, h) => { fill(c, '#f6c414', w, h); c.fillStyle = '#191919'; c.fillRect(32, -2, 32, 30); c.fillRect(96, -2, 32, 30); });
  add(null, 'rail', 128, 64, (c, w, h) => { fill(c, '#6d665c', w, h); for (let i = 0; i < 128; i += 12) { c.fillStyle = '#2a2622'; c.fillRect(i, 9, 8.5, 48); c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(i + 8.5, 9, 1, 48); } c.fillStyle = '#8f887c'; c.fillRect(0, 2, 128, 5); });
  add(null, 'grille', 64, 64, (c, w, h) => { fill(c, '#1a1c1e', w, h); c.fillStyle = '#5a5f64'; for (let i = 0; i < 64; i += 8) c.fillRect(0, i, 64, 2.4); });
  add(null, 'glass', 64, 64, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#5b6f79'); gr.addColorStop(.5, '#2b3a42'); gr.addColorStop(1, '#171f24'); c.fillStyle = gr; c.fillRect(-2, -2, 70, 70); mask(-2, -2, 70, 70, 1); });
  // Rendered facade parts (art/build_sprites.py): colour and night mask come from the two sheets that archkit.js has loaded
  // rust on a shutter: thin brown runs that start at the edges and between the slats, in place of round orange spots
  const worn = (x, y, w, h) => {
    const t = document.createElement('canvas'); t.width = w * 2; t.height = h * 2; const k = t.getContext('2d', { willReadFrequently: true }); k.drawImage(art.img, x * 2, y * 2, w * 2, h * 2, 0, 0, w * 2, h * 2); const W = w * 2, H = h * 2, im = k.getImageData(0, 0, W, H), d = im.data, run = new Float32Array(W), col = new Float32Array(W); let s = 7; const rn = () => (s = s * 16807 % 2147483647) / 2147483647;
    for (let i = 0, v = 0; i < W; i++) { if (rn() < .22) v = rn(); col[i] = v; }
    for (let j = 0; j < H; j++) {
      const o = j * W * 4; let a = 0, b = 0, c = 0, n = .001; const q = new Float32Array(W);
      for (let i = 0; i < W; i++) { const p = o + i * 4, m = Math.max(d[p], 1), u = Math.min(1, Math.max(0, ((d[p] - d[p + 2]) / m - .30) * 5)); q[i] = u; if (u < .1) { a += d[p]; b += d[p + 1]; c += d[p + 2]; n++; } }
      if (n < W * .06) { a = b = c = 0; for (let i = 0; i < W; i++) { const p = o + i * 4, l = (d[p] + d[p + 1] + d[p + 2]) / 3; a += l; b += l; c += l; } n = W; } a /= n; b /= n; c /= n;
      for (let i = 0; i < W; i++) { const p = o + i * 4, e = Math.min(1, Math.exp(-Math.min(i, W - 1 - i) / (W * .05)) + Math.exp(-(H - 1 - j) / (H * .10)) + .5 * Math.exp(-j / (H * .05))); run[i] = Math.max(run[i] * .985, q[i] * (.25 + .75 * col[i])); const z = Math.min(.85, (.12 + e) * run[i] * (.4 + .6 * col[i]) + e * col[i] * .35), l = (a + b + c) / 3, g = .95 + .1 * rn();
        for (const [f, m, r] of [[0, a, .78], [1, b, .50], [2, c, .36]]) { const base = q[i] * m + (1 - q[i]) * d[p + f]; d[p + f] = (base * (1 - z) + l * r * z) * g; } }
    }
    k.putImageData(im, 0, 0); return t;
  };
  const spr = (n, name = n, group = null) => { const q = art.L[n]; if (!q || !art.img) return add(group, name, q?.[2] || 96, q?.[3] || 96, (c, w, h) => fill(c, /^w[A-Z]|^bay/.test(n) ? '#eee' : '#5a534a', w, h)); const [x, y, w, h] = q; add(group, name, w, h, c => { const own = /^shut/.test(n) && worn(x, y, w, h); for (const e of [3, 0]) { if (own) c.drawImage(own, -e, -e, w + e * 2, h + e * 2); else c.drawImage(art.img, x * 2, y * 2, w * 2, h * 2, -e, -e, w + e * 2, h + e * 2); ge.drawImage(art.mask, x, y, w, h, -e, -e, w + e * 2, h + e * 2); } }); };
  for (let i = 0; i < 8; i++) spr('bay' + i, 'bay' + i, 'bay');
  add(null, 'curtain', 128, 128, (c, w, h) => { for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) { const k = r.r(.8, 1.2), v = c.createLinearGradient(a * 32, b * 32, a * 32 + 20, b * 32 + 32); v.addColorStop(0, `rgb(${62 * k | 0},${84 * k | 0},${92 * k | 0})`); v.addColorStop(.55, `rgb(${38 * k | 0},${54 * k | 0},${61 * k | 0})`); v.addColorStop(1, `rgb(${22 * k | 0},${32 * k | 0},${37 * k | 0})`); c.fillStyle = v; c.fillRect(a * 32 - 1, b * 32 - 1, 34, 34); mask(a * 32, b * 32, 32, 32, 1, r() < .35 ? r.r(.4, .9) : 0); if (r() < .3) { c.fillStyle = 'rgba(178,170,150,.32)'; const q = r.r(8, 26); c.fillRect(a * 32, b * 32, 32, q); } } c.fillStyle = '#6f7679'; for (let i = 0; i <= 4; i++) { c.fillRect(i * 32 - 1.1, -2, 2.2, 132); c.fillRect(-2, i * 32 - .8, 132, 1.6); } c.fillStyle = 'rgba(120,104,82,.14)'; c.fillRect(-2, -2, 132, 132); });
  // composite shopfronts for stalls and distant streets: the lit room above, the counter below, or a shutter
  const comp = (i, room, cnt) => add('shop', 'shop' + i, 128, 128, (c, w, h) => { const D = (n, x, y, W, H) => { const q = art.L[n]; if (!q || !art.img) return; c.drawImage(art.img, q[0] * 2, q[1] * 2, q[2] * 2, q[3] * 2, x, y, W, H); ge.drawImage(art.mask, q[0], q[1], q[2], q[3], x, y, W, H); }; fill(c, '#3a3026', w, h); D(room, -2, -2, w + 4, cnt ? 92 : h + 4); if (cnt) { D(cnt, -2, 84, w + 4, 46); const v = c.createLinearGradient(0, 0, 0, 90); v.addColorStop(0, 'rgba(0,0,0,.35)'); v.addColorStop(.4, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.35)'); c.fillStyle = v; c.fillRect(-2, -2, w + 4, 88); } });
  [['room0', 'cnt1'], ['room6', 'cnt0'], ['room2', null], ['room7', null], ['shutA', null], ['room1', 'cnt2'], ['room3', 'cnt2'], ['shutB', null]].forEach((q, i) => comp(i, ...q));
  add(null, 'acp', 64, 64, (c, w, h) => { fill(c, '#e9e9e7', w, h); for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(70,60,48,${r.r(.01, .05)})`; c.fillRect(r.r(0, w), r.r(0, h * .3), r.r(1, 3), r.r(8, h)); } c.fillStyle = 'rgba(20,20,20,.75)'; c.fillRect(-2, -2, w + 4, 2.6); c.fillRect(-2, -2, 2.6, h + 4); });
  for (const n of ['brick', 'brickB', 'room0', 'room1', 'room2', 'room3', 'room4', 'room5']) spr(n);
  for (const n of ['room6', 'room7', 'wTop', 'wBase', 'wOld', 'wMid', 'wTopB', 'wBaseB', 'wOldB', 'wRep', 'wBrkA', 'wBrkB', 'tinA', 'tinB', 'tiles', 'packs', 'door0', 'door1', 'door2', 'door3']) spr(n);
  for (const n of ['shutA', 'shutB', 'shutC']) spr(n);
  for (let i = 0; i < 12; i++) spr('win' + i); for (let i = 0; i < 4; i++) spr('wid' + i);
  for (const n of ['cnt0', 'cnt1', 'cnt2']) spr(n); const K0 = { text, age, fill, F };
  WALLADS.forEach((m, i) => add('wallad', 'wallad' + i, 300, 112, (c, w, h) => paintWallAd(c, w, h, m, i, r, K0)));
  MURALS.forEach((m, i) => add('mural', 'mural' + i, 236, 72, (c, w, h) => paintMural(c, w, h, m, r, K0)));
  [...SHOPS, ...MORE].forEach((s, i) => add('sign', 'sign' + i, 250, 58, (c, w, h) => paintSign(c, w, h, s, i, r, K0), .5));
  BOARDS.forEach((b, i) => add('board', 'board' + i, 250, 124, (c, w, h) => paintBoard(c, w, h, b, i, r, K0), .5));
  POSTERS.forEach((p, i) => add('poster', 'poster' + i, 72, 96, (c, w, h) => paintPoster(c, w, h, p, r, K0)));
  // route signage
  const big = (name, hi, en, bg = '#0b6b3f', fg = '#fff', w = 330, h = 66, glow = .7) => add(null, name, w, h, (c) => { fill(c, bg, w, h); c.strokeStyle = fg; c.lineWidth = 2.5; c.strokeRect(4, 4, w - 8, h - 8); if (en) { text(c, hi, w / 2, h * .36, h * .42, fg, w - 20); text(c, en, w / 2, h * .74, h * .28, fg, w - 20); } else text(c, hi, w / 2, h / 2 + 2, h * .56, fg, w - 20); }, glow);
  (track.chowks || []).forEach((c, i) => big('chowk' + i, c[1], c[2], '#10458f'));
  // direction boards: names from the map, kilometres measured along the actual route
  (track.signs || []).forEach((q, i) => add(null, 'dir' + i, 330, 150, (c, w, h) => { fill(c, track.hwy ? '#0a6b3a' : '#0d5c37', w, h); c.strokeStyle = '#fff'; c.lineWidth = 4; c.strokeRect(6, 6, w - 12, h - 12); q.rows.forEach((m, k) => { const y = 40 + k * 66; text(c, m.hi, 62, y - 8, 28, '#fff', m.km ? 178 : 250, { align: 'left' }); text(c, m.en, 62, y + 19, 17, '#fff', m.km ? 178 : 250, { align: 'left' }); if (m.km) text(c, m.km + ' km', w - 20, y, 24, '#ffe14a', 82, { align: 'right' }); c.fillStyle = '#fff'; c.save(); c.translate(34, y); c.rotate(m.dir === 'R' ? Math.PI / 2 : m.dir === 'L' ? -Math.PI / 2 : 0); c.beginPath(); c.moveTo(0, -17); c.lineTo(14, 0); c.lineTo(5, 0); c.lineTo(5, 17); c.lineTo(-5, 17); c.lineTo(-5, 0); c.lineTo(-14, 0); c.fill(); c.restore(); }); c.fillStyle = 'rgba(255,255,255,.7)'; c.fillRect(20, 74, w - 40, 2); }, .7));
  (track.boards || []).forEach(p => big('pl_' + p.k_, p.hi, p.en, p.inst ? '#17408b' : '#10458f', '#fff', 236, 58));
  const M = { panipuri: ['बरियातू पानीपुरी सेंटर', 'BARIATU PANIPURI CENTRE', '#a3121a', '#ffe14a'], firayalal: ['फिरायालाल', '', '#c9ccd1', '#c8181e'], firaEn: ['Firayalal', '', '#c9ccd1', '#c8181e'], gelSign: ['जी.ई.एल. चर्च, राँची', 'GEL Church · 1855', '#17408b', '#fff'], gelc: ['GEL CHURCH COMPLEX', '', '#f4efe2', '#7a1f1c'], sujata: ['सुजाता सिनेमा', 'SUJATA', '#a3121a', '#ffe14a'], station: ['राँची', 'RANCHI', '#e9e9e6', '#c8181e'], johar: ['जोहार', '', '#4c4640', '#ffb43a'], joharEn: ['JOHAR', '', '#4c4640', '#ffb43a'], ru: ['राँची विश्वविद्यालय', 'RANCHI UNIVERSITY', '#17408b', '#fff'], rock: ['रॉक गार्डन', 'ROCK GARDEN', '#5b3a22', '#ffe9b0'], dam: ['काँके डैम', 'KANKE DAM · तैरना मना है', '#17408b', '#fff'], raj: ['राजभवन, झारखण्ड', 'RAJ BHAVAN', '#7a1f1c', '#ffe9b0'], tagore: ['टैगोर हिल', 'TAGORE HILL · Morabadi', '#7a3b1c', '#fff3d0'], maidan: ['मोराबादी मैदान', 'MORABADI GROUND', '#0f6b3a', '#fff'], stadium: ['बिरसा मुंडा फुटबॉल स्टेडियम', '', '#e8a313', '#7a1f1c'], stop: ['बस स्टॉप', 'BUS STOP', '#17408b', '#ffe14a'], birsa: ['भगवान बिरसा मुंडा', 'BIRSA CHOWK', '#7a1f1c', '#ffe9b0'], rcollege: ['राँची कॉलेज परिसर', 'RANCHI COLLEGE CAMPUS · MORABADI', '#17408b', '#fff'], rims: ['राजेन्द्र आयुर्विज्ञान संस्थान', 'RIMS · RANCHI', '#ffffff', '#c8181e'], jag: ['श्री जगन्नाथ मंदिर', 'JAGANNATHPUR', '#e2521b', '#fff'], pahari: ['पहाड़ी मंदिर', 'PAHARI MANDIR', '#e2521b', '#fff'], school: ['सेंट कोयल पब्लिक स्कूल', 'CBSE · हिनू, राँची', '#17408b', '#ffe14a'], coaching: ['संकल्प क्लासेस', 'IIT-JEE | NEET | JPSC', '#b3141b', '#fff'], petrol: ['पेट्रोल पम्प', 'PETROL · DIESEL · हवा फ्री', '#e2521b', '#fff'], govt: ['झारखण्ड सरकार', 'GOVERNMENT OF JHARKHAND', '#0f6b3a', '#fff'], dhaba: ['बिरसा लाइन होटल', 'ढाबा · तंदूरी रोटी · चाय', '#ffe000', '#b3141b'], hospital: ['सदर अस्पताल', 'SADAR HOSPITAL', '#ffffff', '#c8181e'], bank: ['ग्रामीण बैंक', 'ATM 24×7', '#17408b', '#fff'], garage: ['मुन्ना मोटर गैरेज', 'डेंटिंग · पेंटिंग · पंचर', '#20242b', '#ffb43a'], apt: ['सुवर्णरेखा अपार्टमेंट', '', '#e9dfc9', '#5b2a12'], start: ['शुरू  START', '', '#111', '#ffe14a'], finish: ['समाप्त  FINISH', '', '#c8181e', '#fff'], speed: ['धीरे चलें', 'GO SLOW', '#ffd400', '#111'], village: ['गाँव में आपका स्वागत है', 'जोहार!', '#ffd400', '#0f6b3a'] };
  if (track.puja) Object.assign(M, { pujaWelcome: ['कोकर दुर्गा पूजा कमेटी', 'आपका हार्दिक स्वागत है · स्थापित 1967', '#a3121a', '#ffe14a'], pujaTraffic: ['लालपुर से कोकर वन-वे', 'भारी वाहनों का प्रवेश निषेध · यातायात पुलिस', '#17408b', '#fff'], pujaPark: ['पार्किंग →', 'दर्शनार्थी यहीं गाड़ी लगाएँ', '#0d5c37', '#fff'] });
  for (const k in M) big('m_' + k, ...M[k]);
  add(null, 'm_airport', 1300, 52, (c, w, h) => { fill(c, '#f3f5f7', w, h); text(c, 'बिरसा मुंडा विमानपत्तन', w * .25, 28, 46, '#174f9e', w * .46); text(c, 'BIRSA MUNDA AIRPORT', w * .75, 29, 44, '#174f9e', w * .46); }, .7);
  vehArt(add, text, fill, r);
  const L = { cityBus: ['राँची सिटी बस', '#1f7bc9', '#fff'], bus2: ['कोयल ट्रेवल्स · राँची-टाटा', '#c8181e', '#ffe14a'], schoolBus: ['SCHOOL BUS  स्कूल बस', '#f6b80a', '#111'], surendra: ['SURENDRANATH', '#fbf6e6', '#12306e'], hornok: ['HORN ✽ OK ✽ PLEASE', '#b3141b', '#ffe14a'], truckHi: ['बुरी नज़र वाले तेरा मुँह काला', '#17408b', '#fff'], truckTop: ['जय जोहार', '#f2b80f', '#b3141b'], autoBk: ['माँ का आशीर्वाद', '#127a3a', '#ffe14a'], tempo: ['झारखण्ड ट्रांसपोर्ट', '#f3efe4', '#b3141b'] };
  for (const k in L) add(null, 'l_' + k, 200, 34, (c, w, h) => { fill(c, L[k][1], w, h); text(c, L[k][0], w / 2, 19, 24, L[k][2], w - 8); }, .15);
  add(null, 'truckArt', 128, 96, (c, w, h) => { fill(c, '#e2521b', w, h); c.fillStyle = '#ffd400'; c.fillRect(6, 6, 116, 84); c.fillStyle = '#17408b'; c.fillRect(12, 12, 104, 72); for (let i = 0; i < 8; i++) { c.save(); c.translate(64, 48); c.rotate(i * Math.PI / 4); c.fillStyle = i & 1 ? '#ff5fa2' : '#fff'; c.beginPath(); c.ellipse(0, -20, 8, 17, 0, 0, 7); c.fill(); c.restore(); } c.fillStyle = '#ffd400'; c.beginPath(); c.arc(64, 48, 9, 0, 7); c.fill(); for (const [x, y] of [[24, 24], [104, 24], [24, 72], [104, 72]]) { c.fillStyle = '#2bd17a'; c.beginPath(); c.arc(x, y, 7, 0, 7); c.fill(); } }, .1);
  add(null, 'flag', 96, 64, (c, w, h) => { c.fillStyle = '#ff9933'; c.fillRect(-2, -2, 100, 24); c.fillStyle = '#fff'; c.fillRect(-2, 21, 100, 22); c.fillStyle = '#138808'; c.fillRect(-2, 42, 100, 26); c.strokeStyle = '#000080'; c.lineWidth = 1.5; c.beginPath(); c.arc(48, 32, 9, 0, 7); for (let i = 0; i < 12; i++) { c.moveTo(48, 32); c.lineTo(48 + 9 * Math.cos(i * Math.PI / 6), 32 + 9 * Math.sin(i * Math.PI / 6)); } c.stroke(); });
  add(null, 'sohrai', 256, 64, (c, w, h) => { fill(c, '#c98b52', w, h); c.strokeStyle = '#2a1a12'; c.lineWidth = 4; for (let i = 0; i < 4; i++) { const x = 34 + i * 62; c.beginPath(); c.ellipse(x, 32, 20, 11, 0, 0, 7); c.moveTo(x + 18, 26); c.lineTo(x + 28, 14); c.moveTo(x - 12, 42); c.lineTo(x - 12, 58); c.moveTo(x + 10, 42); c.lineTo(x + 10, 58); c.stroke(); c.fillStyle = '#fff3d8'; c.beginPath(); c.arc(x, 32, 5, 0, 7); c.fill(); } c.fillStyle = '#7a1f1c'; c.fillRect(-2, -2, 260, 6); c.fillRect(-2, 60, 260, 6); });
  add(null, 'jali', 64, 64, (c, w, h) => { fill(c, '#b9b0a2', w, h); c.fillStyle = '#4a4238'; for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) { c.beginPath(); c.arc(8 + a * 16, 8 + b * 16, 5.6, 0, 7); c.fill(); } });
  const mk = (canvas, srgb) => { const t = new THREE.CanvasTexture(canvas); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t; };
  return { map: mk(cv, true), mask: mk(ec, false), canvas: cv };
}
