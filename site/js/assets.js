// Baked models. tools/assetlib.py writes one pack per subject into site/assets; this reads them back as ordinary geometries with the
// same attributes the Builder makes (position, normal, uv, color, aS), so they work with every material in surface.js.
import * as THREE from 'three';
const T = { u8: Uint8Array, i8: Int8Array, u16: Uint16Array, i16: Int16Array, u32: Uint32Array, f32: Float32Array }, packs = {}, wait = {};
const lin = new Float32Array(256).map((_, i) => { const c = i / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; });
const gun = b => new DataView(b).getUint16(0) === 0x1f8b ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : b; // a pack may be gzipped
async function bytes(file) { const b = globalThis.__ASSETS?.[file]; if (b) { const s = atob(b), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return unzip(a.buffer); } const r = await fetch('./assets/' + file); if (!r.ok) throw new Error('Missing asset ' + file); return unzip(await r.arrayBuffer()); }
// a pack may be stored gzipped
async function unzip(a) { const u = new Uint8Array(a, 0, Math.min(2, a.byteLength)); return u[0] === 0x1f && u[1] === 0x8b ? new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : a; }
// load a pack once; call before the first mesh() from it (main.js does this behind the loading screen)
export function loadPack(name) { return wait[name] ||= bytes(name + '.bin').then(gun).then(b => { const n = new DataView(b).getUint32(4, true); packs[name] = { h: JSON.parse(new TextDecoder().decode(new Uint8Array(b, 8, n))), b, o: 8 + n + (4 - n % 4) % 4, g: {} }; }); }
export const PACKS = ['veh', 'people', 'animals', 'props', 'trees', 'build', 'road'];
export const hasPack = n => !!packs[n];
export const names = p => Object.keys(packs[p].h);
export const info = (p, k) => packs[p].h[k].info || {};
// one geometry. Always the same object for the same name: do not edit or dispose it, clone it first
export function mesh(p, k) {
  const P = packs[p]; if (P.g[k]) return P.g[k]; const m = P.h[k]; if (!m) throw new Error(`No mesh ${k} in ${p}`); const g = new THREE.BufferGeometry();
  for (const a in m.a) { const [off, t, n, lo, sc] = m.a[a], len = n * m.v, raw = new T[t](P.b, P.o + off, len); let v = raw, norm = false; if (lo) { v = new Float32Array(len); for (let i = 0; i < len; i++) v[i] = lo[i % n] + raw[i] * sc[i % n]; } else if (a === 'color') { v = new Float32Array(len); for (let i = 0; i < len; i++) v[i] = lin[raw[i]]; } else if (a === 'normal') { v = new Float32Array(len); for (let i = 0; i < len; i++) v[i] = raw[i] / 127; } g.setAttribute(a, new THREE.BufferAttribute(v, n, norm)); }
  g.setIndex(new THREE.BufferAttribute(new T[m.i[1]](P.b, P.o + m.i[0], m.n), 1)); g.computeBoundingSphere(); g.userData.shared = true; g.userData.info = m.info || {}; return P.g[k] = g;
}
// an image from site/assets as a texture
export async function image(file, o = {}) { const b = await bytes(file), bm = await createImageBitmap(new Blob([b]), { imageOrientation: 'flipY', colorSpaceConversion: 'none', premultiplyAlpha: o.raw ? 'none' : 'default' }), t = new THREE.Texture(bm); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (o.srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; }
// raw RGBA of an image, for building texture arrays
export async function pixels(file, w, h = w) { const b = await bytes(file), bm = await createImageBitmap(new Blob([b]), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(bm, 0, 0, w, h); return x.getImageData(0, 0, w, h).data; }
// a file from site/assets as it is
export const raw = bytes;
