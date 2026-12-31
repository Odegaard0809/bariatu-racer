// Skinned people. The 15 joints of riders.js become 29 bone matrices per person and frame, sent to the graphics card in one small
// texture; every kind of person is one instanced mesh per level of detail (models: art/people_build.py). Far crowds do not even need that:
// they walk on a table of ready-made steps (see STEPS).
import * as THREE from 'three';
import { cityMaterial, S, uni, hour } from './surface.js';
import { mesh, info, image, hasPack } from './assets.js';
export const NB = 29, ROWW = 96, KINDS = ['shirt', 'tee', 'check', 'kurta', 'vendor', 'old', 'student', 'sari', 'salwar', 'girl', 'rider', 'police', 'rider2', 'rider3'], FEM = { sari: 1, salwar: 1, girl: 1 };
const UA = .27, TH = .44, SW = .178 / .2, clamp = (v, a, b) => v < a ? a : v > b ? b : v, sm = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
/* ---------- small vector kit on one scratch array: v(n) is a slot of three numbers ---------- */
const nz = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1e-9; v[0] /= l; v[1] /= l; v[2] /= l; return v; }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b, o) => { const x = a[1] * b[2] - a[2] * b[1], y = a[2] * b[0] - a[0] * b[2], z = a[0] * b[1] - a[1] * b[0]; o[0] = x; o[1] = y; o[2] = z; return o; }, V = () => [0, 0, 0];
const set = (o, a) => { o[0] = a[0]; o[1] = a[1]; o[2] = a[2]; return o; }, mix = (a, b, t, o) => { o[0] = a[0] + (b[0] - a[0]) * t; o[1] = a[1] + (b[1] - a[1]) * t; o[2] = a[2] + (b[2] - a[2]) * t; return o; }, orth = (v, n) => { const k = dot(v, n); v[0] -= n[0] * k; v[1] -= n[1] * k; v[2] -= n[2] * k; return nz(v); };
// turn v by the shortest rotation that takes unit a to unit b
const swing = (v, a, b, o) => { const sx = a[0] + b[0], sy = a[1] + b[1], sz = a[2] + b[2], k = (sx * v[0] + sy * v[1] + sz * v[2]) / Math.max(1 + dot(a, b), .04), m = 2 * dot(a, v); o[0] = v[0] - sx * k + b[0] * m; o[1] = v[1] - sy * k + b[1] * m; o[2] = v[2] - sz * k + b[2] * m; return nz(o); };
const P = Array.from({ length: 15 }, V), hipX = V(), hipY = V(), cheX = V(), cheY = V(), T = V(), A = V(), Bv = V(), C = V(), D1 = V(), D2 = V(), H0 = V(), H = V(), X1 = V(), Xf = V(), Xt = V(), Z = V(), U = V(), O = V(), F = V(), K = V(), N = V(), dn = V();
let bindF = null, OUT = null, OF = 0; // 12 numbers per bone while posing: X, Y, Z, origin; Y carries the stretch
const FR = new Float32Array(NB * 12);
const frame = (b, o, X, Y, kx, ky) => { cross(X, Y, Z); const i = b * 12; for (let n = 0; n < 3; n++) { FR[i + n] = X[n] * kx; FR[i + 3 + n] = Y[n] * ky; FR[i + 6 + n] = Z[n] * kx; FR[i + 9 + n] = o[n]; } };
const HB = { L: 9, R: 17 }, SIDE = [['L', 3, 9, 5, 21], ['R', 6, 12, 13, 25]];
let HAND = null; const RH = [new Float32Array(9), new Float32Array(9)];
// joints -> frames. ex carries what fifteen points cannot say: gaze, feet, grips (see riders.js)
function frames(j, fem, ex, bind, who = 0) {
  for (let i = 0; i < 15; i++) { P[i][0] = j[i * 3]; P[i][1] = j[i * 3 + 1]; P[i][2] = j[i * 3 + 2]; }
  let k = 0; for (const [, a, l] of SIDE) for (let i = 0; i < 2; i++) k += Math.hypot(P[a + i + 1][0] - P[a + i][0], P[a + i + 1][1] - P[a + i][1], P[a + i + 1][2] - P[a + i][2]) + Math.hypot(P[l + i + 1][0] - P[l + i][0], P[l + i + 1][1] - P[l + i][1], P[l + i + 1][2] - P[l + i][2]); k /= 4 * (UA + TH);
  if (fem && !bind) { const s = (1 - SW) / 2; for (let n = 0; n < 3; n++) { const a = P[3][n], b = P[6][n]; P[3][n] += (b - a) * s; P[6][n] += (a - b) * s; } }
  for (let n = 0; n < 3; n++) { cheY[n] = P[1][n] - P[0][n]; cheX[n] = P[6][n] - P[3][n]; hipX[n] = P[12][n] - P[9][n]; } const tl = Math.hypot(cheY[0], cheY[1], cheY[2]); nz(cheY); orth(cheX, cheY); const curl = ex && ex.curl || 0;
  for (let n = 0; n < 3; n++) A[n] = P[10][n] - P[9][n] + P[13][n] - P[12][n]; nz(A); for (let n = 0; n < 3; n++) hipY[n] = cheY[n] * .74 - A[n] * .26; nz(hipY); orth(hipX, hipY); if (curl) { cross(cheX, cheY, Z); for (let n = 0; n < 3; n++) cheY[n] -= Z[n] * curl; nz(cheY); } /* a sitting back is round: the chest bows over the hips */ frame(0, P[0], hipX, hipY, k, k); frame(2, P[1], cheX, cheY, k, k);
  mix(hipX, cheX, .5, A); mix(hipY, cheY, .55, T); nz(T); orth(A, T); mix(P[0], P[1], .5, O); cross(A, T, Z); { const b = ((1 - dot(hipY, cheY)) * .5 + curl * .11) * k; O[0] += Z[0] * b; O[1] += Z[1] * b; O[2] += Z[2] * b; } frame(1, O, A, T, k, tl / .48);
  // head and neck
  mix(P[1], P[2], .72, O); if (!bind) for (let n = 0; n < 3; n++) O[n] += cheY[n] * .014 * k; cross(cheX, cheY, Z); for (let n = 0; n < 3; n++) { U[n] = P[2][n] - P[1][n] - Z[n] * .02 * k * -1; } nz(U); set(A, cheX); orth(A, U);
  if (ex && ex.look) { for (let n = 0; n < 3; n++) F[n] = ex.f[n]; nz(F); for (let n = 0; n < 3; n++) U[n] = cheY[n] * .22 + (n === 1 ? .78 : 0); const m = dot(F, U); for (let n = 0; n < 3; n++) U[n] -= F[n] * m; nz(U); cross(F, U, A); nz(A); }
  if (who) { const t = ((who >>> 4) % 31 / 30 - .5) * .15; for (let n = 0; n < 3; n++) U[n] += A[n] * t; nz(U); orth(A, U); } /* few heads are held dead straight */ frame(4, O, A, U, k, k); if (who) for (let n = 0, w = 1 + ((who >>> 9) % 29 / 28 - .5) * .09, h = 1 + ((who >>> 14) % 23 / 22 - .5) * .07; n < 3; n++) { FR[48 + n] *= w; FR[51 + n] *= h; } /* narrow, broad, long and short heads */ for (let n = 0; n < 3; n++) { Bv[n] = P[1][n] + cheY[n] * .05 * k; C[n] = O[n] - Bv[n]; } const nl = Math.hypot(C[0], C[1], C[2]); mix(cheX, A, .5, A); set(T, C); nz(T); orth(A, T); frame(3, Bv, A, T, k, nl / .1083);
  // arms
  for (let q = 0; q < 2; q++) {
    const [s, a, l, ba, bl] = SIDE[q], sg = q ? 1 : -1, sh = P[a], el = P[a + 1], ha = P[a + 2]; for (let n = 0; n < 3; n++) { D1[n] = el[n] - sh[n]; D2[n] = ha[n] - el[n]; dn[n] = -cheY[n]; } const l1 = Math.hypot(D1[0], D1[1], D1[2]), l2 = Math.hypot(D2[0], D2[1], D2[2]); nz(D1); nz(D2);
    swing(cheX, dn, D1, H0); cross(D1, D2, H); const b = Math.hypot(H[0], H[1], H[2]), t = sm(.12, .5, b); for (let n = 0; n < 3; n++) X1[n] = H0[n] * (1 - t * .8) + (b > 1e-4 ? H[n] / b : 0) * t; orth(X1, D1);
    for (let n = 0; n < 3; n++) { U[n] = -D1[n]; Xt[n] = H0[n] * .65 + X1[n] * .35; } orth(Xt, U); frame(ba, sh, Xt, U, k, l1 / UA); frame(ba + 1, sh, X1, U, k, l1 / UA);
    for (let n = 0; n < 3; n++) U[n] = -D2[n]; set(Xf, X1); orth(Xf, U); frame(ba + 2, el, Xf, U, k, l2 / UA); frame(ba + 3, el, Xf, U, k, l2 / UA); frame(ba + 4, ha, Xf, U, k, k);
    if (!bind) {
      const h = HAND[fem ? 1 : 0][s], R = RH[q], B = bindF[fem ? 1 : 0], g = ex && ex.grip[q]; const i = (ba + 4) * 12;
      if (g) { // closed round a bar or handle: K runs along it towards the thumb, F is where the knuckles point
        set(K, g.k); nz(K); set(F, g.f); orth(F, K); cross(F, K, N); if (q) { N[0] = -N[0]; N[1] = -N[1]; N[2] = -N[2]; } for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) R[r * 3 + c] = K[r] * h.K[c] + F[r] * h.F[c] + N[r] * h.N[c];
        for (let c = 0; c < 3; c++) Xt[c] = R[c * 3] * B[(ba + 2) * 12] + R[c * 3 + 1] * B[(ba + 2) * 12 + 1] + R[c * 3 + 2] * B[(ba + 2) * 12 + 2]; const m = dot(Xt, U); for (let c = 0; c < 3; c++) Xt[c] = Xt[c] - U[c] * m; if (dot(Xt, Xt) > .05) { nz(Xt); const d = dot(Xt, Xf); if (d > -.8) { for (let c = 0; c < 3; c++) Xt[c] = Xt[c] * .62 + Xf[c] * .38; orth(Xt, U); frame(ba + 3, el, Xt, U, k, l2 / UA); } }
      } else for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) R[r * 3 + c] = (FR[i + r] * B[i + c] + FR[i + 3 + r] * B[i + 3 + c] + FR[i + 6 + r] * B[i + 6 + c]) / k;
    }
    // legs
    const hi = P[l], kn = P[l + 1], ft = P[l + 2]; for (let n = 0; n < 3; n++) { D1[n] = kn[n] - hi[n]; D2[n] = ft[n] - kn[n]; dn[n] = -hipY[n]; } const m1 = Math.hypot(D1[0], D1[1], D1[2]), m2 = Math.hypot(D2[0], D2[1], D2[2]); nz(D1); nz(D2); swing(hipX, dn, D1, H0); cross(D2, D1, H); const c = Math.hypot(H[0], H[1], H[2]), u = sm(.10, .45, c); for (let n = 0; n < 3; n++) X1[n] = H0[n] * (1 - u * .65) + (c > 1e-4 ? H[n] / c : 0) * u; orth(X1, D1); for (let n = 0; n < 3; n++) U[n] = -D1[n]; frame(bl, hi, X1, U, k, m1 / TH); for (let n = 0; n < 3; n++) U[n] = -D2[n]; orth(X1, U); frame(bl + 1, kn, X1, U, k, m2 / TH);
    if (ex && ex.feet) { set(F, ex.foot[q]); nz(F); orth(X1, F); for (let n = 0; n < 3; n++) Z[n] = -F[n]; cross(Z, X1, A); set(U, A); nz(U); } frame(bl + 2, ft, X1, U, k, k); frame(bl + 3, ft, X1, U, k, k);
  }
  return k;
}
// frames -> texture rows (matrix = posed frame x inverse of the bind frame), positions relative to (ox, oy, oz)
const M12 = new Float32Array(12), R9 = new Float32Array(12);
const put = (b, m, out, o) => { for (let r = 0; r < 3; r++) { out[o + b * 12 + r * 4] = m[r * 3]; out[o + b * 12 + r * 4 + 1] = m[r * 3 + 1]; out[o + b * 12 + r * 4 + 2] = m[r * 3 + 2]; out[o + b * 12 + r * 4 + 3] = m[9 + r]; } };
const about = (ax, an, p, o) => { const c = Math.cos(an), s = Math.sin(an), t = 1 - c, [x, y, z] = ax; o[0] = t * x * x + c; o[1] = t * x * y - s * z; o[2] = t * x * z + s * y; o[3] = t * x * y + s * z; o[4] = t * y * y + c; o[5] = t * y * z - s * x; o[6] = t * x * z - s * y; o[7] = t * y * z + s * x; o[8] = t * z * z + c; for (let r = 0; r < 3; r++) o[9 + r] = p[r] - (o[r * 3] * p[0] + o[r * 3 + 1] * p[1] + o[r * 3 + 2] * p[2]); return o; };
const mul = (a, b, o) => { for (let r = 0; r < 3; r++) { for (let c = 0; c < 3; c++) o[r * 3 + c] = a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c]; } const x = b[9], y = b[10], z = b[11]; for (let r = 0; r < 3; r++) o[9 + r] = a[r * 3] * x + a[r * 3 + 1] * y + a[r * 3 + 2] * z + a[9 + r]; return o; };
const MH = new Float32Array(12), L1 = new Float32Array(12), L2 = new Float32Array(12), Q1 = new Float32Array(12), Q2 = new Float32Array(12);
function bones(j, fem, ex, out, o, ox, oy, oz, who = 0) {
  const k = frames(j, fem, ex, false, who), B = bindF[fem ? 1 : 0];
  for (let b = 0; b < NB; b++) { const i = b * 12; for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) M12[r * 3 + c] = FR[i + r] * B[i + c] + FR[i + 3 + r] * B[i + 3 + c] + FR[i + 6 + r] * B[i + 6 + c]; for (let r = 0; r < 3; r++) M12[9 + r] = FR[i + 9 + r] - (r === 0 ? ox : r === 1 ? oy : oz) - (M12[r * 3] * B[i + 9] + M12[r * 3 + 1] * B[i + 10] + M12[r * 3 + 2] * B[i + 11]); if (b === 24 || b === 28) { const q = b === 28 ? 1 : 0, a = ex && ex.feet ? ex.toe[q] : 0; if (a) { mul(M12, about([1, 0, 0], a, [q ? .14 : -.14, .022, -.150], L1), Q1); put(b, Q1, out, o); continue; } } put(b, M12, out, o); }
  for (let q = 0; q < 2; q++) {
    const h = HAND[fem ? 1 : 0][q ? 'R' : 'L'], b = (q ? 13 : 5) + 4, R = RH[q], w = h.w, g = ex && ex.grip[q], c = g ? (g.c ?? 1) * .88 : .10; for (let n = 0; n < 9; n++) MH[n] = R[n] * k; const p = P[q ? 8 : 5]; MH[9] = p[0] - ox; MH[10] = p[1] - oy; MH[11] = p[2] - oz; for (let r = 0; r < 3; r++) MH[9 + r] -= MH[r * 3] * w[0] + MH[r * 3 + 1] * w[1] + MH[r * 3 + 2] * w[2];
    const bar = g && g.b; // round a handlebar: fingers over it, thumb underneath and pointing at the tank
    put(b, MH, out, o); mul(MH, about(h.ax, bar ? .30 : c * 1.25, h.kc, L1), Q1); put(b + 1, Q1, out, o); mul(Q1, about(h.ax, bar ? 1.15 : c * 1.75, h.pc, L2), Q2); put(b + 2, Q2, out, o); mul(MH, bar ? about(h.bx, h.ba, h.t, L1) : c > .8 ? about(h.fx, h.fa, h.t, L1) : c < .3 ? about(h.fx, h.fa * .5, h.t, L1) : about(h.tx, c * .85, h.t, L1), Q1); put(b + 3, Q1, out, o);
  }
  return k;
}
/* ---------- shared resources: one atlas, one material, one depth material ---------- */
let TX = null; const cache = {};
export async function loadPeople() { const [c, n] = await Promise.all([image('people.webp', { srgb: true }), image('people_n.webp')]); for (const t of [c, n]) { t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 4; } TX = { c, n }; }
const SKIN_V = `attribute vec4 skinIndex;attribute vec4 skinWeight;attribute vec4 iTint;attribute float iRow;uniform highp sampler2D bTex,sTex;
mat4 boneAt(float b){int x=int(b+.5)*3,y=int(abs(iRow)-.5);vec4 a,c,d;if(iRow>0.){a=texelFetch(bTex,ivec2(x,y),0);c=texelFetch(bTex,ivec2(x+1,y),0);d=texelFetch(bTex,ivec2(x+2,y),0);}else{a=texelFetch(sTex,ivec2(x,y),0);c=texelFetch(sTex,ivec2(x+1,y),0);d=texelFetch(sTex,ivec2(x+2,y),0);}return mat4(a,c,d,vec4(0.));}
vec3 unpackC(float v){return vec3(floor(v/65536.),floor(mod(v,65536.)/256.),mod(v,256.))/255.;}
`, SKIN_M = 'mat4 skM=boneAt(skinIndex.x)*skinWeight.x;if(skinWeight.y>0.)skM+=boneAt(skinIndex.y)*skinWeight.y;if(skinWeight.z>0.)skM+=boneAt(skinIndex.z)*skinWeight.z;if(skinWeight.w>0.)skM+=boneAt(skinIndex.w)*skinWeight.w;';
const SKIN_2 = 'vec2 skw=skinWeight.xy/(skinWeight.x+skinWeight.y);mat4 skM=boneAt(skinIndex.x)*skw.x;if(skw.y>0.)skM+=boneAt(skinIndex.y)*skw.y;';
export const tex = { b: { value: null }, s: { value: null } };
function materials(small) {
  if (cache['m' + small]) return cache['m' + small]; const SKIN = small ? SKIN_2 : SKIN_M; let c = TX.c; if (small) { const k = document.createElement('canvas'); k.width = k.height = 1024; k.getContext('2d').drawImage(TX.c.image, 0, 0, 1024, 1024); c = new THREE.CanvasTexture(k); c.flipY = false; c.colorSpace = THREE.SRGBColorSpace; }
  const m = cityMaterial({ map: c }, { object: true, small, par: { side: THREE.DoubleSide, normalMap: small ? null : TX.n, normalScale: new THREE.Vector2(1, 1) } }), base = m.onBeforeCompile;
  m.onBeforeCompile = sh => {
    base(sh); sh.uniforms.bTex = tex.b; sh.uniforms.sTex = tex.s;
    sh.vertexShader = sh.vertexShader.replace('attribute float aS;', 'attribute float aS;varying vec3 vTint;varying vec3 vAcc;flat varying float vSl;\n' + SKIN_V).replace('vS=aS;', 'vS=mod(aS,16.);').replace('#include <beginnormal_vertex>', `${SKIN}vec3 objectNormal=normalize(vec4(normal,0.)*skM).xyz;{float sl=floor(aS/16.+.01);vSl=sl;vec3 t=vec3(.5);if(sl>.5&&sl<1.5)t=unpackC(iTint.x);else if(sl>1.5&&sl<2.5)t=unpackC(iTint.y);else if(sl>2.5&&sl<3.5||sl>6.5&&sl<7.5)t=unpackC(iTint.z);else if(sl>3.5&&sl<4.5)t=unpackC(iTint.w);if(sl>4.5&&sl<5.5)t=vec3(${small ? '.55' : '1.'});${small ? 'else if(sl>5.5&&sl<6.5)t=vec3(.3);' : ''}else if(sl>.5&&sl<5.5||sl>6.5&&sl<7.5)t=pow(t,vec3(2.2));vTint=t*2.;vAcc=pow(unpackC(iTint.z),vec3(2.2))*2.;}`).replace('#include <begin_vertex>', 'vec3 transformed=(vec4(position,1.)*skM).xyz;/* four in nine wear the spectacles their model has, five in nine the moustache: by the colours of his clothes */if(aS>127.5){float wh=mod(mod(iTint.x,89.)+mod(iTint.w,83.)+mod(iTint.y,71.),9.);if(aS<143.5?wh>3.5:(wh<1.5||wh>6.5))transformed=vec3(0.);}');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTint;varying vec3 vAcc;flat varying float vSl;').replace('max((nl+.32)/1.32,0.)', 'max((nl+.16)/1.16,0.)').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + (small ? '' : '// oiled black hair, not a grey cap: the sky hardly shows in it\nif(vSl>4.5&&vSl<5.5){reflectedLight.indirectSpecular*=.22;reflectedLight.directSpecular*=.5;}')).replace('#include <aomap_fragment>', (small ? '' : '// lids and brow shade an eye. After every light has been added (the glow round a figure against the sun and the lamps come late)\nif(vSl>5.5&&vSl<6.5){reflectedLight.directSpecular*=.03;reflectedLight.indirectSpecular*=.6;reflectedLight.directDiffuse*=.55;reflectedLight.indirectDiffuse*=.80;}\n') + '// the inside of a head, glimpsed past an eyeball, is dark\nif(!gl_FrontFacing&&vSl>3.5&&vSl<6.5&&(vSl<4.5||vSl>5.5)){reflectedLight.directSpecular*=0.;reflectedLight.directDiffuse*=0.;reflectedLight.indirectDiffuse*=.4;reflectedLight.indirectSpecular*=0.;}\n#include <aomap_fragment>').replace('diffuseColor*=vec4(tx.rgb,1.);', `if(tx.a<.40)discard;diffuseColor*=vec4(tx.rgb*(tx.a<.8&&vSl>.5&&vSl<3.5?vAcc${small ? '*.33' : ''}:vTint),1.);`).replace('dt=texture(dTex,vec3(duv*SCL[sid],LAY[sid]));','dt=texture(dTex,vec3(duv*SCL[sid]*(sid==8?3.6:1.),LAY[sid]));if(sid==15)dt=vec4(.488,0.,.5,.5);else if(sid==8)dt=mix(vec4(.488,0.,.5,.5),dt,.35);').replace('else if(sid==15){float wr', 'else if(sid==15&&vSl>3.5&&vSl<4.5){float wr').replace(small ? 'dt=texture(dTex,vec3(duv*SCL[sid]*(sid==8?3.6:1.),LAY[sid]));' : '~', 'dt=vec4(.488,0.,.5,.5);').replace('roughnessFactor=clamp(', 'if(vSl>3.5&&vSl<4.5)roughnessFactor=.50;else if(vSl>4.5&&vSl<5.5)roughnessFactor=.50;else if(vSl>5.5&&vSl<6.5)roughnessFactor=.34;roughnessFactor=clamp(');
  };
  if (!small) { const f = m.onBeforeCompile; m.onBeforeCompile = sh => { f(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_fragment>', `// cloth gathers where a body bends: slanting folds round the elbow, behind the knee, above the belt and on the shoe. Places are those of the
// bind skeleton (people_rig.py), so they stay with the limb
float cfd=length(vViewPosition);if(cfd<22.&&vSl>.5&&vSl<2.5){vec3 q=vec3(abs(vDP.x),vDP.yz);float el=dot(q-vec3(.362,1.234,-.01),vec3(.55,-.80,-.24)),ed=length(q-vec3(.362,1.234,-.01)),h=0.,w,n=vn(vec2(vDP.x*9.+vDP.z*13.,vDP.y*7.));
w=smoothstep(.17,.05,ed);h+=w*pow(.5+.5*sin(el*150.+vDP.z*46.+n*5.),1.7);
w=vSl>1.5?smoothstep(.17,.03,abs(q.y-.53))*step(q.x,.22):0.;h+=w*pow(.5+.5*sin(q.y*120.+vDP.x*30.*sign(vDP.z)+vDP.z*40.+n*5.),1.7);
w=vSl>1.5?smoothstep(.20,.10,q.y):0.;h+=w*pow(.5+.5*sin(q.y*170.+vDP.z*20.+n*5.),1.5)*.8;
w=vSl<1.5&&q.x<.21?smoothstep(.13,.03,abs(q.y-1.06)):0.;h+=w*pow(.5+.5*sin(q.y*95.+vDP.x*38.*sign(vDP.z)+n*6.),1.8)*.8;
{float fk=smoothstep(22.,13.,cfd);normal=bumpN(-vViewPosition,normal,h*.0085*fk,1.);diffuseColor.rgb*=1.+(.07-.42*min(h,1.)*smoothstep(.1,.8,n))*fk*smoothstep(0.,.12,h);}}
#include <lights_physical_fragment>`); }; }
  { const f = m.onBeforeCompile; m.onBeforeCompile = sh => { f(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_fragment>', 'if(!(dot(normal,normal)>.25))normal=normalize(vViewPosition);\n#include <lights_physical_fragment>').replace('#include <opaque_fragment>', '#include <opaque_fragment>\nif(!(gl_FragColor.r+gl_FragColor.g+gl_FragColor.b<90.))gl_FragColor.rgb=diffuseColor.rgb*.3;'); }; }
  m.customProgramCacheKey = () => 'people' + (small ? 's' : '') + hour.key; const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); d.onBeforeCompile = sh => { sh.uniforms.bTex = tex.b; sh.uniforms.sTex = tex.s; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + SKIN_V).replace('#include <begin_vertex>', SKIN + 'vec3 transformed=(vec4(position,1.)*skM).xyz;'); }; return cache['m' + small] = { m, d };
}
// The rims of the lids and the line between the lips are folded back into the head, so with the sun behind somebody they faced it and shone
// white: the shadow map is far too coarse to know there is a skull in between. Their normals follow the face instead, in every level of detail
function calmFaces() {
  for (const k of KINDS) { let ex = 0, ey = 0, n = 0; for (let l = 0; l < 4; l++) { const g = mesh('people', `${k}_${l}`), p = g.attributes.position, m = g.attributes.normal, a = g.attributes.aS;
    if (!l) { for (let i = 0; i < p.count; i++) if (a.getX(i) >> 4 === 6) { ex += Math.abs(p.getX(i)); ey += p.getY(i); n++; } if (!n) break; ex /= n; ey /= n; }
    for (let i = 0; i < p.count; i++) { const sl = a.getX(i) >> 4; if (sl !== 4 && sl !== 6) continue; const x = Math.abs(p.getX(i)), y = p.getY(i), z = p.getZ(i); if (z > -.05) continue; const e = Math.hypot((x - ex) / .024, (y - ey) / .017), q = Math.hypot(x / .036, (y - ey + .074) / .022), w = sl === 6 ? 1 : 1 - sm(.8, 1.15, Math.min(e, q)); if (w <= 0) continue; const nx = m.getX(i), ny = m.getY(i), nz0 = m.getZ(i), z1 = nz0 + (Math.min(nz0, -.75) - nz0) * w, s = 1 - w * .45, r = Math.hypot(nx * s, ny * s, z1) || 1; m.setXYZ(i, nx * s / r, ny * s / r, z1 / r); }
  } }
}
function setup() {
  if (bindF) return; calmFaces(); const I = info('people', 'cap_0').rig; bindF = []; HAND = []; for (const [f, r] of [[0, I.m], [1, I.f || I.m]]) { const j = new Float32Array(r.j15.flat()); frames(j, f, null, true); bindF[f] = FR.slice(); HAND[f] = {}; for (const s of 'LR') { const h = r.hand[s], kc = mix(h.i, h.p, .5, V()), pc = mix(h.i2, h.p2, .5, V()), Fd = nz([kc[0] - h.w[0], kc[1] - h.w[1], kc[2] - h.w[2]]), Ka = orth([h.i[0] - h.p[0], h.i[1] - h.p[1], h.i[2] - h.p[2]], Fd), Nn = cross(Fd, Ka, V()); if (s === 'R') Nn.forEach((v, n) => Nn[n] = -v); const td = nz([h.t2[0] - h.t[0], h.t2[1] - h.t[1], h.t2[2] - h.t[2]]); const tb = nz([0, 1, 2].map(n => Ka[n] * .66 + Fd[n] * .36 + Nn[n] * .66)), bx = cross(td, tb, V()), ba = Math.asin(Math.min(1, Math.hypot(...bx))); const tf = nz([0, 1, 2].map(n => Ka[n] * .14 + Fd[n] * .56 + Nn[n] * .80)), fx = cross(td, tf, V()), fa = Math.asin(Math.min(1, Math.hypot(...fx))); /* a fist: the thumb lies across the fingers */ HAND[f][s] = { bx: nz(bx), ba, fx: nz(fx), fa, w: h.w, kc, pc, t: h.t, F: Fd, K: Ka, N: Nn, ax: nz(cross(Fd, Nn, V())), tx: nz(cross(td, Nn, V())) }; } }
}
/* ---------- the crowd's ready-made steps ---------- */
export const STEPS = 24, STANDS = 8; let baked = null; // rows: men walking, men standing, women walking, women standing
function bake(walkPose) { if (baked) return; const n = (STEPS + STANDS) * 2, a = new Float32Array(ROWW * 4 * n), j = new Float32Array(45), I = new THREE.Matrix4(); for (let r = 0; r < n; r++) { const f = r >= STEPS + STANDS ? 1 : 0, i = r % (STEPS + STANDS); if (i < STEPS) walkPose(i / STEPS * 6.28319, false, I, j, false, 0, { fem: f }); else walkPose(i * 1.7, false, I, j, true, 0, { fem: f, v: [0, 1, 3, 4, 7, 8, 6, 9][i - STEPS] }); bones(j, f, j.ex, a, r * ROWW * 4, 0, 0, 0); } baked = new THREE.DataTexture(a, ROWW, n, THREE.RGBAFormat, THREE.FloatType); baked.needsUpdate = true; tex.s.value = baked; }
const M = new THREE.Matrix4(), CAP = [14, 46, 120, 700], ROWS = 224;
// low, matt versions of the look colours: cloth never above .8
const dimC = (c, d) => { if (d >= 1) return c; d = d ** (1 / 2.2); return Math.round((c >> 16) * d) << 16 | Math.round((c >> 8 & 255) * d) << 8 | Math.round((c & 255) * d); };
export class People {
  constructor(shadow, small, walkPose) {
    setup(); bake(walkPose); const { m, d } = materials(small); this.small = small; this.near = small ? [6.5, 20, 52] : [20, 40, 80]; this.data = new Float32Array(ROWW * 4 * ROWS); this.tex = new THREE.DataTexture(this.data, ROWW, ROWS, THREE.RGBAFormat, THREE.FloatType); this.tex.needsUpdate = true; this.n = 0; this.m = {};
    for (const k of KINDS) for (let l = 0; l < 4; l++) { const g0 = mesh('people', `${k}_${l}`), g = new THREE.BufferGeometry(), rare = /^rider|police/.test(k), cap = rare ? [10, 10, 14, 14][l] : CAP[l]; for (const a in g0.attributes) { const s = g0.attributes[a]; g.setAttribute(a, a === 'skinWeight' ? cache[k + l] || (cache[k + l] = new THREE.BufferAttribute(s.array, 4, true)) : s); } g.setIndex(g0.index); g.boundingSphere = g0.boundingSphere; const row = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1), tint = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); g.setAttribute('iRow', row); g.setAttribute('iTint', tint); const o = new THREE.InstancedMesh(g, m, cap); for (const a of [row, tint, o.instanceMatrix]) a.setUsage(THREE.DynamicDrawUsage); o.customDepthMaterial = d; o.frustumCulled = false; o.castShadow = shadow && l < (small ? 2 : 3); o.receiveShadow = true; o.count = 0; o.cap = cap; o.row = row; o.tint = tint; this.m[k + l] = o; }
  }
  begin() { this.n = 0; for (const k in this.m) this.m[k].count = 0; tex.b.value = this.tex; }
  end() { if (this.n) this.tex.needsUpdate = true; for (const k in this.m) { const o = this.m[k]; if (o.visible = o.count > 0) for (const a of [o.row, o.tint, o.instanceMatrix]) { a.needsUpdate = true; } } }
  lod(x, y, z) { const c = uni.cam.value, d = Math.hypot(x - c.x, y - c.y, z - c.z), n = this.near; return d < n[0] ? 0 : d < n[1] ? 1 : d < n[2] ? 2 : 3; }
  slot(kind, l) { let o = this.m[kind + l]; while (o.count >= o.cap && l < 3) o = this.m[kind + ++l]; return o.count < o.cap ? o : null; }
  // a person whose joints are worked out this frame
  add(j, kind, ex, c1, c2, c3, skin, who = 0) { if (this.n >= ROWS) return 0; const o = this.slot(kind, this.lod(j[0], j[1], j[2])); if (!o) return 0; const k = bones(j, FEM[kind] ? 1 : 0, ex, this.data, this.n * ROWW * 4, j[0], j[1], j[2], who); this.put(o, M.makeTranslation(j[0], j[1], j[2]), ++this.n, c1, c2, c3, skin); return k; }
  // somebody in the crowd: a matrix and a step from the table
  step(kind, mat, phase, stand, c1, c2, c3, skin, d = 1) { const e = mat.elements, o = this.slot(kind, Math.max(this.small ? 2 : 1, this.lod(e[12], e[13] + 1, e[14]))); if (!o) return; const r = (FEM[kind] ? STEPS + STANDS : 0) + (stand >= 0 ? STEPS + stand % STANDS : Math.floor(((phase / 6.28319) % 1 + 1) % 1 * STEPS)); if (d < 1) { c1 = dimC(c1, d); c2 = dimC(c2, d); c3 = dimC(c3, d); skin = dimC(skin, d); } this.put(o, mat, -(r + 1), c1, c2, c3, skin); }
  put(o, mat, row, c1, c2, c3, skin) { const i = o.count++; o.setMatrixAt(i, mat); o.row.array[i] = row; o.tint.array.set([c1, c2, c3, skin], i * 4); }
  // where a rigid thing sits on the last person added: the head bone
  headMatrix(out, j) { const b = (this.n - 1) * ROWW * 4 + 4 * 12, a = this.data; return out.set(a[b], a[b + 1], a[b + 2], a[b + 3] + j[0], a[b + 4], a[b + 5], a[b + 6], a[b + 7] + j[1], a[b + 8], a[b + 9], a[b + 10], a[b + 11] + j[2], 0, 0, 0, 1); }
  // palm of a hand on the last person, for what it holds
  palm(q, k, out) { const h = HAND[0][q ? 'R' : 'L'], R = RH[q], p = P[q ? 8 : 5]; for (let r = 0; r < 3; r++) { let f = 0, n = 0; for (let c = 0; c < 3; c++) { f += R[r * 3 + c] * h.F[c]; n += R[r * 3 + c] * h.N[c]; } out[r] = p[r] + (f * .088 + n * .030) * k; } return out; }
}
export const ready = () => !!TX && hasPack('people');
