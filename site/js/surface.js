// What things are made of. One tiling texture array holds the grain of plaster, asphalt, rock, bark and so on; a small
// patch to the standard PBR material picks the right one per surface, so a whole street still draws in a few calls.
import * as THREE from 'three';
import { DUST, COAT, PAINT } from './vehshade.js';
export const S = { PLAIN: 0, PLASTER: 1, CONCRETE: 2, METAL: 3, CHROME: 4, PAINT: 5, RUBBER: 6, GLASS: 7, FABRIC: 8, BARK: 9, ASPHALT: 10, SOIL: 11, PAVER: 12, ROCK: 13, GRASS: 14, SKIN: 15 };
export const uni = { time: { value: 0 }, wet: { value: 0 }, night: { value: 0 }, wind: { value: 1 }, haze: { value: new THREE.Color(0xc9d6dc) }, sunC: { value: new THREE.Color(1, 1, 1) }, sunD: { value: new THREE.Vector3(0, 1, 0) }, hz: { value: new THREE.Vector4(900, 1, 0, 0) }, amb: { value: new THREE.Color(1, 1, 1) }, lamps: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, -999, 0, 0)) }, cam: { value: new THREE.Vector3() }, shopT: { value: null }, shopL: { value: .001 }, occ: { value: Array.from({ length: 5 }, () => new THREE.Vector4()) }, road: { value: new THREE.Vector4(0, 0, 0, -1) }, roadS: { value: new THREE.Vector3() } };
// what this hour needs: dry daylight compiles without the code for lamps and rain. Materials that outlive a race are rebuilt when it changes
export const hour = { night: false, wet: false, key: '' }; const all = new Set();
export function setHour(night, wet) { const k = (night ? 'n' : '') + (wet ? 'w' : ''); hour.night = night; hour.wet = wet; if (k !== hour.key) { hour.key = k; for (const m of all) m.needsUpdate = true; } }
let arr = null; const N0 = 512;
function lattice(p, seed) { const a = new Float32Array(p * p); let s = seed * 7919 + 1 | 0; for (let i = 0; i < a.length; i++) { s = Math.imul(s ^ s >>> 15, 1 | s); s = s + 0x6D2B79F5 | 0; a[i] = ((s ^ s >>> 14) >>> 0) / 4294967296; } return a; }
// tileable value noise added into out
function octave(out, N, p, amp, seed, ridge) { const L = lattice(p, seed), k = p / N; const ix = new Int32Array(N), fx = new Float32Array(N); for (let i = 0; i < N; i++) { const u = i * k, f = u - Math.floor(u); ix[i] = Math.floor(u); fx[i] = f * f * (3 - 2 * f); } for (let y = 0; y < N; y++) { const a = ix[y] * p, b = (ix[y] + 1) % p * p, g = fx[y]; for (let x = 0; x < N; x++) { const i = ix[x], j = (i + 1) % p, f = fx[x], t = L[a + i] + (L[a + j] - L[a + i]) * f, u = L[b + i] + (L[b + j] - L[b + i]) * f; let v = t + (u - t) * g; if (ridge) v = 1 - Math.abs(v * 2 - 1); out[y * N + x] += v * amp; } } return out; }
const fbm = (N, ps, seed, ridge, fall = .55) => { const o = new Float32Array(N * N); let a = 1, t = 0; ps.forEach((p, i) => { octave(o, N, p, a, seed + i, ridge); t += a; a *= fall; }); for (let i = 0; i < o.length; i++) o[i] /= t; return o; };
// distance to the nearest scattered point, for pebbles and cracks
function cells(N, n, seed) { const L = lattice(n * 2, seed), o = new Float32Array(N * N), e = new Float32Array(N * N), s = N / n; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const cx = Math.floor(x / s), cy = Math.floor(y / s); let d1 = 9e9, d2 = 9e9; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const a = (cx + i + n) % n, b = (cy + j + n) % n, px = (cx + i + L[b * n * 2 + a]) * s - x, py = (cy + j + L[(b + n) * n * 2 + a]) * s - y, d = px * px + py * py; if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; } o[y * N + x] = Math.sqrt(d1) / s; e[y * N + x] = (Math.sqrt(d2) - Math.sqrt(d1)) / s; } return [o, e]; }
const cl = v => v < 0 ? 0 : v > 255 ? 255 : v;
export const baked = { fill: null }; // roadkit.js lays the baked concrete, asphalt and paver textures over the drawn ones
export function detail(small) {
  if (arr) return arr; const N = small ? 256 : N0, A = small ? 10 : 11, D = new Uint8Array(N * N * 4 * A), big = fbm(N, [3, 6, 12, 24], 3), mid = fbm(N, [8, 16, 32, 64], 21), fine = fbm(N, [32, 64, 128], 41, false, .8), grit = fbm(N, [128, 256].map(p => Math.min(p, N)), 61, false, .9), rid = fbm(N, [4, 8, 16, 32], 81, true, .5), [pebD, pebE] = cells(N, 64, 5), [ckD, ckE] = cells(N, 5, 9);
  const put = (l, f) => { for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) { const v = f(i, x, y), k = (l * N * N + i) * 4; D[k] = cl(v[0]); D[k + 1] = cl(v[1]); D[k + 2] = cl(v[2]); D[k + 3] = cl(v[3]); } };
  const streak = fbm(N, [64, 128], 101), rows = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) rows[y * N + x] = streak[x] * .6 + streak[N * 7 + x] * .4;
  // plaster: trowel marks, sand grain, hair cracks; G = light grime. Large stains are in layer 10, which no wall shows in the same place twice
  put(0, i => { const cr = Math.max(0, 1 - ckE[i] * 40) * Math.max(0, Math.min(1, (big[(i * 3) % (N * N)] - .56) * 6)); return [108 + 16 * big[i] + 26 * fine[i] + 10 * mid[i] - 22 * cr, 255 * Math.max(0, Math.min(1, (mid[i] * .6 + (rows[i] - .5) * .16 + .02) * 1.1)), 104 + 40 * mid[i] + 50 * fine[i] - 50 * cr, 128]; });
  // stains, 12 m tile: R where paint and plaster come off, G rain runs, B where the brick shows, A rising damp and algae
  if (!small) { const f2 = fbm(N, [4, 9, 18, 36, 72], 211, false, .62), f3 = fbm(N, [3, 7, 14, 28, 56], 307, false, .6), f4 = fbm(N, [5, 11, 24, 50], 401, false, .7), run = fbm(N, [70, 140], 503), st = a => { let m = 0, v = 0; for (const x of a) m += x; m /= a.length; for (const x of a) v += (x - m) ** 2; v = Math.sqrt(v / a.length); return x => .5 + (x - m) / v * .16; }, n2 = st(f2), n3 = st(f3), n4 = st(f4), nr = st(run); put(10, (i, x, y) => { const Y = Math.abs((y >> 2) - N / 8), e = f4[(Y * 2 % N) * N + x], u = nr(run[((Y >> 2) + 9) * N + x]); return [255 * n2(f2[i]), 255 * Math.max(0, Math.min(1, (u - .5) * 2.6 + (n4(e) - .5) * 1.6 + .28)), 255 * n3(f3[i]), 255 * n4(f4[i])]; }); }
  put(1, (i, x, y) => { const j = y % (N / 2) < 2 || x % N < 2 ? 40 : 0, pit = pebD[i] < .16 && grit[i] > .56 ? 34 : 0; return [106 + 34 * big[i] + 20 * fine[i] - pit - j, 255 * Math.max(0, big[i] * 1.3 - .45), 130 + 30 * fine[i] - pit * 2 - j * 2, 128]; });
  // asphalt: rolled aggregate, polished tops
  put(2, i => { const st = pebE[i], g = grit[i]; return [84 + 62 * Math.min(1, st * 1.9) * (.55 + g * .8) + 22 * big[i] - (st < .1 ? 26 : 0), 255 * Math.max(0, big[i] * 1.6 - .5), 70 + 150 * Math.min(1, st * 2.2) * (.6 + g * .5), 120 + 60 * st]; });
  const [grvD, grvE] = cells(N, 40, 13), gid = lattice(40, 77), [brD, brE] = cells(N, 9, 17), [bdD] = cells(N, 7, 29);
  put(3, (i, x, y) => { const cx = Math.floor(x / N * 40) + Math.floor(y / N * 40) * 40, loose = Math.max(0, Math.min(1, (mid[i] - .44) * 6)), st = grvD[i] < .16 + .20 * gid[cx] ? loose : 0, dome = st * Math.sqrt(Math.max(0, 1 - grvD[i] / (.17 + .20 * gid[cx]))), crk = Math.max(0, 1 - brE[i] * 26) * (1 - loose) * .5, rim = st && dome < .35 ? 26 : 0; return [92 + 34 * big[i] + 22 * fine[i] + 22 * (grit[i] - .5) + dome * 44 * (.5 + gid[(cx * 7) % 1600]) - rim - crk * 40, 255 * mid[i], 78 + 40 * mid[i] + 44 * grit[i] + dome * 130 - crk * 90, 140]; });
  put(4, (i, x, y) => { const n = 8, s = N / n, r = Math.floor(y / s), X = (x + (r & 1) * s / 2) % N, a = X % s, b = y % s, j = a < s * .05 || b < s * .05 ? 1 : 0, h = Math.sin(Math.floor(X / s) * 12.9 + r * 78.2) * .5 + .5; return [j ? 66 : 108 + 26 * h + 26 * mid[i], 255 * big[i], j ? 40 : 150 + 30 * fine[i], 128]; });
  // gneiss: long bands, fractures, lichen in G
  put(5, (i, x, y) => { const w = big[i] * 70 + mid[i] * 14, v = (y + w * 1.6) / N, band = Math.sin(v * 6.2832 * 6) * .5 + .5, thin = Math.sin(v * 6.2832 * 29 + big[i] * 9) * .5 + .5, cr = Math.max(0, 1 - ckE[i] * 22), pit = bdD[i] < .28 && fine[i] > .5 ? 1 : 0, le = Math.max(0, Math.min(1, (mid[i] * .7 + big[(i * 1) % (N * N)] * .5 - .62) * 7)) * (grit[i] > .40 ? 1 : .4); return [74 + 30 * band + 20 * thin * band + 44 * rid[i] + 34 * grit[i] - 74 * cr - 18 * pit, 255 * le, 52 + 96 * rid[i] + 34 * band + 22 * thin + 26 * grit[i] - 120 * cr - 30 * pit, 128]; });
  const turf = new Float32Array(N * N).fill(.22); { const sd = lattice(256, 131), n = Math.round(N * N / 26); for (let k = 0; k < n; k++) { const f = q => sd[(k * 5 + q * 13007) % 65536], a = f(1) * 6.283 + (f(2) - .5), L = (6 + 12 * f(3)) * N / 512, b = (f(4) - .5) * .12, h0 = .35 + .65 * f(5) * (.4 + k / n * .6); let X = f(6) * N + f(1) * 31, Y = f(7) * N + f(2) * 17, g = a; for (let t = 0; t < L; t++) { X += Math.cos(g); Y += Math.sin(g); g += b; const j = (Math.floor(Y) % N + N) % N * N + (Math.floor(X) % N + N) % N; turf[j] = Math.max(turf[j] * .55, h0 * (.45 + .55 * t / L)); } } }
  put(6, i => { const bl = turf[i]; return [42 + 134 * bl + 26 * big[i] + 12 * grit[i], 255 * Math.max(0, Math.min(1, (big[i] - .44) * 4)), 30 + 190 * bl, 150]; });
  put(7, (i, x, y) => { const wx = (big[i] - .5) * N * .16 + (mid[i] - .5) * N * .05, X = ((Math.round(x * 3 + wx * 3) % N) + N) % N, Y = ((Math.round(y + (mid[i] - .5) * 40) % N) + N) % N, e = brE[Y * N + X], fi = Math.min(1, e * 4.2), pl = fi * fi * (3 - 2 * fi); return [40 + 66 * pl + 22 * rows[i] * pl + 26 * fine[i] + 20 * (brD[Y * N + X]), 255 * Math.max(0, Math.min(1, (mid[i] * .6 + big[i] * .6 - .60) * 6)), 14 + 170 * pl + 34 * rows[i] + 26 * fine[i], 140]; });
  put(8, (i, x, y) => { const w = ((x >> 1) + (y >> 1)) & 1 ? 10 : -10; return [122 + w + 18 * big[i], 255 * big[i], 128 + w * 5 + 26 * mid[i], 128]; });
  put(9, i => [118 + 12 * big[i] + 10 * grit[i], 255 * Math.max(0, Math.min(1, (mid[i] - .55) * 5)), 126 + 10 * fine[i], 128 + 40 * (big[i] - .5)]);
  baked.fill?.(put, N); baked.done = true;
  arr = new THREE.DataArrayTexture(D, N, N, A); arr.format = THREE.RGBAFormat; arr.wrapS = arr.wrapT = THREE.RepeatWrapping; arr.minFilter = THREE.LinearMipmapLinearFilter; arr.magFilter = THREE.LinearFilter; arr.generateMipmaps = true; arr.anisotropy = small ? 2 : 6; arr.needsUpdate = true; return arr;
}
//            plain plast conc metal chrome paint rubb glass fabr bark asph soil paver rock grass skin
const LAY = [9, 0, 1, 9, 9, 9, 8, 9, 8, 7, 2, 3, 4, 5, 6, 8], SCL = [.6, .30, .5, .5, .5, .5, 3, .5, 2.6, .9, .714, .3, .37, .085, .55, 3], ROU = [.72, .93, .9, .46, .17, .24, .9, .06, .93, .95, .9, .98, .9, .92, .97, .62], MET = [0, 0, 0, .45, 1, .12, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], BMP = [0, .5, .32, .15, 0, 0, .3, 0, .25, 1.3, .30, .9, .30, 2.2, 1.1, .05], ALB = [.12, .9, 1, .5, .1, 0, .5, 0, .4, 1, 1, 1, 1, 1, 1, .15], DRT = [.05, .55, .5, .35, .05, .05, .1, 0, .1, .2, .3, .2, .4, .0, .0, 0];
// moving metal, coats, tyres, glass, cloth and skin (the ground and masonry columns above belong to the road and building tables)
Object.assign(ROU, { 3: .47, 4: .13, 5: .44, 6: .87, 7: .05, 8: .95, 15: .50 }); Object.assign(MET, { 3: .72, 4: 1, 5: 0 }); Object.assign(BMP, { 3: .10, 8: .32 });
const ga = (n, a) => `const float ${n}[16]=float[16](${a.map(v => v.toFixed(3)).join(',')});`;
export const HEAD = `uniform highp sampler2DArray dTex;
#ifdef NIGHT
uniform float uNight;
#else
const float uNight=0.;
#endif
#ifdef WET
uniform float uWet;
#else
const float uWet=0.;
#endif
varying vec3 vWP;varying vec3 vWN;varying vec3 vDP;flat varying float vS;varying float vAO;
${ga('LAY', LAY)}${ga('SCL', SCL)}
uniform vec4 uLamp[4];
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
vec3 bumpN(vec3 P,vec3 N,float h,float k){vec3 sx=dFdx(P),sy=dFdy(P);vec3 r1=cross(sy,N),r2=cross(N,sx);float det=dot(sx,r1);vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2);vec3 q=abs(det)*N-k*g;float l=dot(q,q);return l>1e-24?q*inversesqrt(l):N;}
`;
// aerial haze that thickens with distance, thins with height (hzP.z = 1/metres) and brightens towards the sun (hzP.w)
export const FOG = `
#ifdef USE_FOG
float fd=vFogDepth;vec3 vd=vWP-cameraPosition;float hk=clamp(vd.y*hzP.z,-1.2,6.);vd=normalize(vd);float ff=max(fd-10.,0.)/hzP.x;ff*=mix(.72,1.,min(ff,1.));ff*=abs(hk)<.02?1.:(1.-exp(-hk))/hk;ff=(1.-exp(-ff))*hzP.y;float sg=max(dot(vd,sunDir),0.);sg*=sg*sg*sg*sg*hzP.w;gl_FragColor.rgb=mix(gl_FragColor.rgb,hazeC+sunCol*sg*.10,clamp(ff,0.,.985));
#endif
#if defined(MIRROR) && !defined(NOMIRROR)
gl_FragColor.a=.5-.5*clamp(mirr,0.,1.);
#endif
`;
// street lamps: soft light that falls off with distance and angle, plus a highlight that stretches out on wet ground. Most are 4000 K white, some stretches still
// have sodium; lampZone() below gives the same answer to the glowing heads in world.js. uOcc: riders and cars near the camera (x, y, z, radius), which shade the road
export const LAMPF = `uniform vec4 uOcc[5];vec3 lampCol(vec2 w){return mix(vec3(1.18,.84,.50),vec3(1.24,.60,.20),smoothstep(-.05,.05,sin(w.x*.0231+w.y*.0147+2.6)+sin(w.y*.0193-w.x*.0151+1.12)-.62));}
float occl(vec3 L){float d=length(L),s=1.;vec3 l=L/d;for(int k=0;k<5;k++){vec4 o=uOcc[k];if(o.w<.01)break;vec3 c=o.xyz-vWP;float t=dot(c,l);if(t>0.&&t<d)s*=1.-.82*smoothstep(o.w*(1.25+t*.05),o.w*.35,length((c-l*t)*vec3(1.,.72,1.)));}return s;}
vec3 lampAt(vec3 L,vec3 N,vec3 V,float ro,vec3 al){float d2=dot(L,L);vec3 l=L*inversesqrt(d2);float down=smoothstep(.22,.80,l.y);float nl=max(dot(N,l),0.);vec3 h=normalize(l+V);float a=max(ro*ro,.012),nh=max(dot(N,h),0.),q=nh*nh*(a*a-1.)+1.;float sp=min(a*a/(3.14159*q*q),24.)*.05/(.2+.8*max(dot(l,h),.1));return lampCol(vWP.xz+L.xz)*down*l.y*l.y*l.y*nl*1.15/(d2+9.)*(al*.318+sp);}`;
// light that open shops throw on the pavement and the first metres of road: s along, x across, W half the road
export const SHOPF = `uniform sampler2D shopT;uniform float shopL;vec3 shopAt(float s,float x,float W){float d=max(W+4.4-abs(x),0.);vec4 k=texture2D(shopT,vec2(s*shopL,x<0.?.25:.75));return k.rgb*vec3(1.10,.98,.84)*(4.3*smoothstep(8.,1.5,d)/(1.+d*d*.20));}`;
export const lampZone = (x, z) => .62 - Math.sin(x * .0231 + z * .0147 + 2.6) - Math.sin(z * .0193 - x * .0151 + 1.12);
export function bind(sh, small) { sh.fragmentShader = (small ? '#define NOMIRROR\n' : '') /* only High reads the mirror mark; on Low it made the picture half see-through */ + (hour.night ? '#define NIGHT\n' : '') + (hour.wet ? '#define WET\n' : '') + sh.fragmentShader; Object.assign(sh.uniforms, { dTex: { value: detail(small) }, uWet: uni.wet, uNight: uni.night, uTime: uni.time, uWind: uni.wind, hazeC: uni.haze, sunCol: uni.sunC, sunDir: uni.sunD, hzP: uni.hz, uLamp: uni.lamps, shopT: uni.shopT, shopL: uni.shopL, uOcc: uni.occ, uRoad: uni.road, uRoadS: uni.roadS }); }
export const FOGH = 'uniform vec3 hazeC,sunCol,sunDir;uniform vec4 hzP;\n';
// walls: every stain is a threshold of a 12 m field with the fine grain added, so edges stay crisp and two walls never carry the same blotch.
// Bare flanks (vAO > 0) also lose paint, show brick (75 x 230 mm courses) and draw damp up from the ground
const STAIN = `vec4 st=texture(dTex,vec3(duv*vec2(.083,.079)+(an.x>an.z?vec2(.37,.61):vec2(0.)),10.));c*=mix(1.,.86+.28*st.a,k*.8);if(sid==1&&an.y<.5){vec2 rq=vec2(duv.x*.31+an.x*5.3,duv.y*.33)+(st.rb-.5)*.22;float rh=h21(floor(rq)+.5),re=step(.80,rh)*smoothstep(0.,.02,min(min(fract(rq.x),1.-fract(rq.x)),min(fract(rq.y),1.-fract(rq.y))));c*=mix(vec3(1.),mix(vec3(1.10,1.09,1.05),vec3(.90,.93,.97),step(.91,rh)),re);c*=mix(vec3(1.05,1.,.93),vec3(.95,1.,1.05),smoothstep(.3,.7,vn(duv*.13+an.z*3.)));}if(an.y<.5&&(sid==1||sid==2)){float wz=vAO,gn=(dt.r-.51)*1.5;c=mix(c,c*vec3(.60,.55,.48),clamp(dt.g*vD*.55+smoothstep(.45,.95,st.g)*smoothstep(.40,.72,vn(vec2(duv.x*.62,duv.y*.21)+an.x*9.))*(.12+.20*step(.05,wz)),0.,.85));
if(sid==1&&wz>.05){float v=pow(max(wz-.1,0.)*1.11,1.5),dm=v+(st.a-.5)*.75+gn*.25,hf=vn(duv*5.3)*.6+vn(duv*13.7)*.4-.5,pf=st.r+gn*.16+hf*.16+v*.03,bf=st.b+gn*.10+hf*.12+v*.05,pk=smoothstep(.765,.785,pf),bk=smoothstep(.835,.845,bf);c=mix(c,vec3(.50,.47,.41),smoothstep(.34,.44,dm)*(1.-smoothstep(.44,.52,dm))*.30);c=mix(c,c*vec3(.50,.45,.37),smoothstep(.42,.60,dm)*.85);
c*=1.-.34*smoothstep(.735,.765,pf)*(1.-pk);c=mix(c,mix(c,vec3(.290,.268,.232),.72)*(.60+.8*dt.r),pk);float sc=smoothstep(.79,.80,bf);c=mix(c,vec3(.255,.238,.212)*(.5+dt.r),sc);c*=1.-.35*sc*(1.-smoothstep(.80,.815,bf));
if(bk>0.){vec2 q=vec2(dot(vDP.xz,normalize(vWN.zx)*vec2(-1.,1.)),vDP.y)*vec2(4.17,11.8);q.x+=.5*mod(floor(q.y),2.);vec2 e=abs(fract(q)-.5)*vec2(.24,.085),id=floor(q);float w=.0012+.0011*length(vViewPosition),mo=max(smoothstep(.1145-w,.1145+w,e.x),smoothstep(.0365-w,.0365+w,e.y)),far=smoothstep(12.,40.,length(vViewPosition));vec3 bc=mix(vec3(.315,.128,.078),vec3(.205,.085,.055),h21(id))*(.6+.8*dt.r);bc=mix(mix(bc,vec3(.300,.268,.225),mo),vec3(.272,.140,.098),far);c=mix(c,bc*(1.-.45*(1.-smoothstep(.845,.87,bf))),bk);}}}`;
// city: static street geometry (world-space grain); vehicle: moving things (object-space grain)
export function cityMaterial(atlas, o = {}) {
  if (atlas?.mask) { atlas.mask.anisotropy = 1; if (o.small) atlas.map.anisotropy = 4; }
  const m = new THREE.MeshStandardMaterial({ map: atlas?.map || null, vertexColors: true, roughness: 1, metalness: 1, emissive: 0xffffff, emissiveMap: atlas?.mask || null, envMapIntensity: 1, ...o.par }); all.add(m); m.addEventListener('dispose', () => all.delete(m));
  m.onBeforeCompile = sh => {
    bind(sh, o.small);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nattribute float aS;varying vec3 vWP,vWN,vDP;flat varying float vS;varying float vAO;flat varying vec4 vA;flat varying float vD;${ga('ROU', ROU)}${ga('MET', MET)}${ga('BMP', BMP)}${ga('ALB', ALB)}${ga('DRT', DRT)}`).replace('#include <project_vertex>', `#include <project_vertex>
vec4 wq=vec4(transformed,1.);vec3 wn=objectNormal;
#ifdef USE_INSTANCING
wq=instanceMatrix*wq;wn=mat3(instanceMatrix)*wn;
#endif
vDP=${o.object ? 'position' : '(modelMatrix*wq).xyz'};vWP=(modelMatrix*wq).xyz;vWN=${o.object ? 'normal' : 'normalize(mat3(modelMatrix)*wn)'};vS=aS;
// how weathered a wall is comes in the unused fourth colour channel: 0 ordinary, .1 a bare flank, up to 1 at its foot; 1 on a shop interior
#ifdef USE_COLOR_ALPHA
vAO=1.-color.a;
#else
vAO=0.;
#endif
{int si=int(vS+.5);vA=vec4(ROU[si],MET[si],BMP[si],ALB[si]);vD=DRT[si];}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + HEAD + LAMPF + FOGH + (o.small ? '' : '#ifdef NIGHT\n' + SHOPF + 'uniform vec4 uRoad;uniform vec3 uRoadS;\n#endif\n') + (o.object ? '' : '#define MIRROR\n') + 'flat varying vec4 vA;flat varying float vD;vec4 dt;int sid;float dfade,glz,mirr=-1.,dust=0.,rust=0.;')
      .replace('#include <map_fragment>', `sid=int(vS+.5);vec3 an=abs(vWN);vec2 duv=an.y>.62?vDP.xz:an.x>an.z?vDP.zy:vDP.xy;dfade=1.-smoothstep(28.,75.,length(vViewPosition));dt=texture(dTex,vec3(duv*SCL[sid],LAY[sid]));glz=sid==7?1.:0.;${o.decal ? 'if(sid==2){float fl=texture(dTex,vec3(duv*.31,0.)).g*.30+texture(dTex,vec3(duv*.8,6.)).g*.22+texture(dTex,vec3(duv*.714,2.)).b*-.35+vn(duv*.9)*.45+vn(duv*7.)*.22,wd=dfade;if(fl<mix(-.02,.30,wd))discard;diffuseColor.rgb*=.50+.22*vn(duv*1.3);}' : ''}
#ifdef USE_MAP
vec4 tx=texture2D(map,vMapUv);diffuseColor*=vec4(tx.rgb,1.);
#endif`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{float k=vA.w;vec3 c=diffuseColor.rgb;c*=mix(1.,dt.r*2.05,k);${o.object ? '' : '' + (o.small || o.decal ? 'float mac=.5+.25*(sin(vWP.x*.43+vWP.y*.31)+sin(vWP.z*.37-vWP.y*.23));c*=mix(1.,.88+.24*mac,k*.8);float gr=clamp(dt.g*vD*(.55+mac),0.,1.);if(an.y<.5){c=mix(c,c*vec3(.60,.55,.48),gr*.9);if(sid==1&&vAO>.05)c*=1.-smoothstep(.40,.75,vAO+dt.g*.35)*vec3(.34,.38,.46);}' : STAIN)}{float lm=dot(c,vec3(.3,.59,.11));if(sid==0||sid==8)c=mix(vec3(lm),c,.76)*.86;else if(sid==5)c=mix(vec3(lm),c,.86)*.84;else if(sid!=4)c=mix(vec3(lm),c,.82);
#ifdef NIGHT
if(sid<3&&an.y<.5)c=mix(vec3(dot(c,vec3(.3,.59,.11)))*vec3(1.05,1.,.94),c,.48);
#endif
}${o.object ? DUST(o.small) : `
if(sid==3){rust=smoothstep(.56,.80,vn(duv*vec2(13.,1.7))*.55+vn(duv*vec2(2.1,.9)+7.)*.45)*.55;c=mix(c,vec3(.115,.058,.036),rust);}`}diffuseColor.rgb=c;}`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=vA.x+(dt.a-.5)*.25;
#ifdef USE_EMISSIVEMAP
vec3 mk=texture2D(emissiveMap,vEmissiveMapUv).rgb;glz=max(glz,smoothstep(.35,.7,mk.g));
#endif

#ifdef WET
${o.object ? '' : 'float wt=uWet>.01?uWet*(an.y>.5?.55+.45*smoothstep(.35,.7,vn(vWP.xz*.45)):.45):0.;mirr=an.y>.8?wt*.45*step(.5,vA.x):0.;diffuseColor.rgb*=1.-.38*wt*step(.5,roughnessFactor);roughnessFactor=mix(roughnessFactor,roughnessFactor*.42,wt);'}
#endif
roughnessFactor=mix(roughnessFactor,.86,max(dust,rust));${o.object ? COAT(o.small) : ''}roughnessFactor=clamp(mix(roughnessFactor,.05,glz),.045,1.);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.45,glz*step(6.5,vS)*step(vS,7.5));`)
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=mix(vA.y*(1.-max(dust*.8,rust)),.0,glz);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
${o.small && !o.object ? '' : 'if(dfade>.01&&vA.z>.02)'}${o.small && !o.object ? '' : 'normal=bumpN(-vViewPosition,normal,dt.b*vA.z*(1.-glz)*.02*dfade/max(SCL[sid],.2)*.55,1.);'}
${o.object ? '' : 'if(glz>.5){vec3 gj=vec3(h21(floor(duv*vec2(.55,.33))+.5),h21(floor(duv*vec2(.55,.33))+7.5),vn(duv*1.1))-.5;normal=normalize(normal+(viewMatrix*vec4(gj*vec3(.034,.034,.03),0.)).xyz);}'}`)
      .replace('#include <emissivemap_fragment>', `
#ifndef NIGHT
totalEmissiveRadiance=vec3(0.);
#elif defined(USE_EMISSIVEMAP)
totalEmissiveRadiance=diffuseColor.rgb*(mk.r*(uNight*1.25+.02)${o.object ? '' : '+step(float(sid),.5)*vAO*dot(hazeC,vec3(.34))*vec3(1.08,1.,.90)*(.42+mk.r)'});if(uNight>.01&&mk.b>.02){vec2 wc=vec2(floor(dot(vWP.xz,normalize(vWN.zx+1e-5)*vec2(-1.,1.))*.31),floor(vWP.y*.32));if(vAO>.002&&vAO<.04)wc=vec2(floor((vAO-.004)*3000.+.5),7.);float w1=h21(wc+3.7),w2=h21(wc*1.7+21.),w3=h21(wc+61.);// four or five rooms in ten are lit: bulbs, tubes, a television, curtains
vec3 wl=w2<.42?vec3(1.,.60,.29):w2<.66?vec3(1.,.80,.55):w2<.93?vec3(.84,.94,1.):vec3(.42,.62,1.);totalEmissiveRadiance+=wl*mk.b*uNight*(w1<.47?.42+1.1*w3*w3:.006)*(.35+.9*vn(vec2((vWP.x+vWP.z)*2.6,vWP.y*.5)))*(.6+.5*fract(vWP.y*.32));}totalEmissiveRadiance+=vec3(0.)+diffuseColor.rgb*uNight*vec3(.066,.060,.054)*${(o.glow || 1).toFixed(1)};
#else
totalEmissiveRadiance=diffuseColor.rgb*uNight*vec3(.040,.040,.044);
#endif`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
vec3 vv=normalize(vViewPosition);float nv=clamp(dot(normal,vv),0.,1.),rim=pow(1.-nv,4.);
if(glz>.01){reflectedLight.indirectSpecular*=1.+glz*(.75+.5*rim);reflectedLight.directSpecular*=1.+glz;}
#if NUM_DIR_LIGHTS > 0
vec3 sL=directionalLights[0].direction,sH=normalize(sL+vv),sI=directionalLights[0].color;float nl=dot(normal,sL);
#else
vec3 sL=vec3(0.,1.,0.),sH=sL,sI=vec3(0.);float nl=0.;
#endif
${o.object ? PAINT(o.small) : ''}
${o.object && !o.small ? '#ifndef NIGHT\n// against the sun the outline of a rider or a car catches light\nreflectedLight.directSpecular+=sI*gSunV*pow(1.-nv,2.6)*smoothstep(-.25,.15,nl)*pow(max(-dot(vv,sL),0.),1.5)*(.035+diffuseColor.rgb*.16);\n#endif' : ''}
// cloth: hardly any gloss, but the nap catches light along the outline; skin: light leaks red past the edge of the shade
if(sid==8){float sh=pow(1.-nv,2.6);reflectedLight.indirectSpecular*=.35;reflectedLight.directSpecular*=.4;vec3 nap=(reflectedLight.indirectDiffuse*.75+reflectedLight.directDiffuse*.55)*sh;reflectedLight.directDiffuse+=mix(vec3(dot(nap,vec3(.3,.6,.1))),nap,.6);}
else if(sid==15){float wr=max((nl+.32)/1.32,0.)-max(nl,0.);reflectedLight.directDiffuse+=diffuseColor.rgb*.318*sI*max(gSunV,.28)*wr*vec3(1.05,.40,.24);reflectedLight.indirectDiffuse*=vec3(1.07,1.,.96);}

#ifdef NIGHT
{vec3 wN=normalize((vec4(normal,0.)*viewMatrix).xyz),wV=normalize(cameraPosition-vWP);for(int i=0;i<${o.small ? 2 : 4};i++){vec4 lp=uLamp[i];if(lp.w>.01){vec3 lv=lp.xyz-vWP;reflectedLight.directDiffuse+=lampAt(lv,wN,wV,roughnessFactor,diffuseColor.rgb)*lp.w*uNight;${o.object && !o.small ? 'float ld=dot(lv,lv),bk=max(-dot(wV,lv)*inversesqrt(ld),0.);reflectedLight.directSpecular+=lampCol(lp.xz)*pow(1.-nv,2.5)*bk*(.10+diffuseColor.rgb*.5)*lp.w*uNight*.9/(ld+30.);' : ''}}}
${o.small ? (o.object ? '' : '// tube lights of the open shops, spilling over the pavement in front\nif(uNight>.3&&an.y>.8&&(sid==12||sid==2)){float a=vn(vWP.xz*.21+3.),b=h21(floor(vWP.xz*.12)+1.);reflectedLight.directDiffuse+=diffuseColor.rgb*mix(vec3(.62,.74,.78),vec3(.92,.74,.52),step(.55,b))*(.25+smoothstep(.30,.75,a))*.30*uNight;}') : `// open shops light whoever and whatever stands in front of them, from the side of the shop
vec2 sq=vWP.xz-uRoad.xy,sr=vec2(-uRoad.w,uRoad.z);float sa=dot(sq,uRoad.zw),sx=dot(sq,sr),sh=vWP.y-uRoadS.z;if(uNight>.3&&abs(sa)<60.&&abs(sx)<uRoadS.y+4.5&&sh<4.5){vec3 sl=normalize(vec3(sr.x*sign(sx),.35,sr.y*sign(sx)));reflectedLight.directDiffuse+=diffuseColor.rgb*shopAt(uRoadS.x+sa,sx,uRoadS.y)*(.14+.95*max(dot(wN,sl),0.))*smoothstep(60.,42.,abs(sa))*smoothstep(4.5,2.6,sh)*uNight*.75;}`}}
#endif`)
      .replace('#include <fog_fragment>', FOG);
  };
  m.customProgramCacheKey = () => 'city' + (o.glow || '') + (o.object ? 'o' : 'w') + (o.decal ? 'd' : '') + (atlas ? 1 : 0) + (o.small ? 's' : '') + hour.key; return m;
}
