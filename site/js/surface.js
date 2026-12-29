// What things are made of. One tiling texture array holds the grain of plaster, asphalt, rock, bark and so on; a small
// patch to the standard PBR material picks the right one per surface, so a whole street still draws in a few calls.
import * as THREE from 'three';
export const S = { PLAIN: 0, PLASTER: 1, CONCRETE: 2, METAL: 3, CHROME: 4, PAINT: 5, RUBBER: 6, GLASS: 7, FABRIC: 8, BARK: 9, ASPHALT: 10, SOIL: 11, PAVER: 12, ROCK: 13, GRASS: 14, SKIN: 15 };
export const uni = { time: { value: 0 }, wet: { value: 0 }, night: { value: 0 }, wind: { value: 1 }, haze: { value: new THREE.Color(0xc9d6dc) }, sunC: { value: new THREE.Color(1, 1, 1) }, sunD: { value: new THREE.Vector3(0, 1, 0) }, hz: { value: new THREE.Vector4(900, 1, 0, 0) }, lamps: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, -999, 0, 0)) }, cam: { value: new THREE.Vector3() } };
let arr = null; const N0 = 512;
function lattice(p, seed) { const a = new Float32Array(p * p); let s = seed * 7919 + 1 | 0; for (let i = 0; i < a.length; i++) { s = Math.imul(s ^ s >>> 15, 1 | s); s = s + 0x6D2B79F5 | 0; a[i] = ((s ^ s >>> 14) >>> 0) / 4294967296; } return a; }
// tileable value noise added into out
function octave(out, N, p, amp, seed, ridge) { const L = lattice(p, seed), k = p / N; const ix = new Int32Array(N), fx = new Float32Array(N); for (let i = 0; i < N; i++) { const u = i * k, f = u - Math.floor(u); ix[i] = Math.floor(u); fx[i] = f * f * (3 - 2 * f); } for (let y = 0; y < N; y++) { const a = ix[y] * p, b = (ix[y] + 1) % p * p, g = fx[y]; for (let x = 0; x < N; x++) { const i = ix[x], j = (i + 1) % p, f = fx[x], t = L[a + i] + (L[a + j] - L[a + i]) * f, u = L[b + i] + (L[b + j] - L[b + i]) * f; let v = t + (u - t) * g; if (ridge) v = 1 - Math.abs(v * 2 - 1); out[y * N + x] += v * amp; } } return out; }
const fbm = (N, ps, seed, ridge, fall = .55) => { const o = new Float32Array(N * N); let a = 1, t = 0; ps.forEach((p, i) => { octave(o, N, p, a, seed + i, ridge); t += a; a *= fall; }); for (let i = 0; i < o.length; i++) o[i] /= t; return o; };
// distance to the nearest scattered point, for pebbles and cracks
function cells(N, n, seed) { const L = lattice(n * 2, seed), o = new Float32Array(N * N), e = new Float32Array(N * N), s = N / n; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const cx = Math.floor(x / s), cy = Math.floor(y / s); let d1 = 9e9, d2 = 9e9; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const a = (cx + i + n) % n, b = (cy + j + n) % n, px = (cx + i + L[b * n * 2 + a]) * s - x, py = (cy + j + L[(b + n) * n * 2 + a]) * s - y, d = px * px + py * py; if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; } o[y * N + x] = Math.sqrt(d1) / s; e[y * N + x] = (Math.sqrt(d2) - Math.sqrt(d1)) / s; } return [o, e]; }
const cl = v => v < 0 ? 0 : v > 255 ? 255 : v;
export function detail(small) {
  if (arr) return arr; const N = small ? 256 : N0, A = 10, D = new Uint8Array(N * N * 4 * A), big = fbm(N, [3, 6, 12, 24], 3), mid = fbm(N, [8, 16, 32, 64], 21), fine = fbm(N, [32, 64, 128], 41, false, .8), grit = fbm(N, [128, 256].map(p => Math.min(p, N)), 61, false, .9), rid = fbm(N, [4, 8, 16, 32], 81, true, .5), [pebD, pebE] = cells(N, 64, 5), [ckD, ckE] = cells(N, 5, 9);
  const put = (l, f) => { for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) { const v = f(i, x, y), k = (l * N * N + i) * 4; D[k] = cl(v[0]); D[k + 1] = cl(v[1]); D[k + 2] = cl(v[2]); D[k + 3] = cl(v[3]); } };
  const streak = fbm(N, [64, 128], 101), rows = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) rows[y * N + x] = streak[x] * .6 + streak[N * 7 + x] * .4;
  // plaster: trowel marks, damp blotches, rain streaks (G = grime)
  put(0, i => [104 + 26 * big[i] + 18 * fine[i] + 10 * mid[i], 255 * Math.max(0, Math.min(1, (big[i] * .75 + rows[i] * .6 - .56) * 2.6)), 96 + 60 * mid[i] + 34 * fine[i], 128]);
  put(1, (i, x, y) => { const j = y % (N / 2) < 2 || x % N < 2 ? 40 : 0, pit = pebD[i] < .16 && grit[i] > .56 ? 34 : 0; return [106 + 34 * big[i] + 20 * fine[i] - pit - j, 255 * Math.max(0, big[i] * 1.3 - .45), 130 + 30 * fine[i] - pit * 2 - j * 2, 128]; });
  // asphalt: rolled aggregate, polished tops
  put(2, i => { const st = pebE[i], g = grit[i]; return [84 + 62 * Math.min(1, st * 1.9) * (.55 + g * .8) + 22 * big[i] - (st < .1 ? 26 : 0), 255 * Math.max(0, big[i] * 1.6 - .5), 70 + 150 * Math.min(1, st * 2.2) * (.6 + g * .5), 120 + 60 * st]; });
  put(3, i => { const s = pebD[i] < .3 && grit[i] > .55 ? 40 : 0; return [98 + 46 * big[i] + 26 * fine[i] + s * .7, 255 * mid[i], 90 + 60 * mid[i] + 30 * fine[i] + s * 2, 140]; });
  put(4, (i, x, y) => { const n = 8, s = N / n, r = Math.floor(y / s), X = (x + (r & 1) * s / 2) % N, a = X % s, b = y % s, j = a < s * .05 || b < s * .05 ? 1 : 0, h = Math.sin(Math.floor(X / s) * 12.9 + r * 78.2) * .5 + .5; return [j ? 66 : 108 + 26 * h + 26 * mid[i], 255 * big[i], j ? 40 : 150 + 30 * fine[i], 128]; });
  // gneiss: long bands, fractures, lichen in G
  put(5, (i, x, y) => { const w = big[i] * 60 + mid[i] * 16, band = Math.sin((y + w * 2.2) / N * 6.2832 * 7) * .5 + .5, cr = Math.max(0, 1 - ckE[i] * 16); return [82 + 44 * band * .7 + 48 * rid[i] + 26 * fine[i] - 60 * cr, 255 * Math.max(0, Math.min(1, (mid[i] - .47) * 4)), 60 + 120 * rid[i] + 40 * band * .6 - 90 * cr + 20 * fine[i], 128]; });
  put(6, (i, x, y) => { const bl = fine[i] * .5 + grit[(i * 7) % (N * N)] * .5; return [70 + 90 * bl + 34 * big[i], 255 * Math.max(0, Math.min(1, (big[i] - .44) * 4)), 40 + 170 * bl, 150]; });
  put(7, i => { const v = rows[i]; return [70 + 100 * v + 40 * mid[i], 255 * big[i], 30 + 170 * v + 40 * mid[i], 140]; });
  put(8, (i, x, y) => { const w = ((x >> 1) + (y >> 1)) & 1 ? 10 : -10; return [122 + w + 18 * big[i], 255 * big[i], 128 + w * 5 + 26 * mid[i], 128]; });
  put(9, i => [118 + 12 * big[i] + 10 * grit[i], 255 * Math.max(0, Math.min(1, (mid[i] - .55) * 5)), 126 + 10 * fine[i], 128 + 40 * (big[i] - .5)]);
  arr = new THREE.DataArrayTexture(D, N, N, A); arr.format = THREE.RGBAFormat; arr.wrapS = arr.wrapT = THREE.RepeatWrapping; arr.minFilter = THREE.LinearMipmapLinearFilter; arr.magFilter = THREE.LinearFilter; arr.generateMipmaps = true; arr.anisotropy = small ? 6 : 8; arr.needsUpdate = true; return arr;
}
//            plain plast conc metal chrome paint rubb glass fabr bark asph soil paver rock grass skin
const LAY = [9, 0, 1, 9, 9, 9, 8, 9, 8, 7, 2, 3, 4, 5, 6, 8], SCL = [.6, .30, .28, .5, .5, .5, 3, .5, 2.6, .9, .42, .3, .42, .085, .55, 3], ROU = [.72, .93, .9, .46, .17, .24, .9, .06, .93, .95, .9, .98, .9, .92, .97, .62], MET = [0, 0, 0, .45, 1, .12, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], BMP = [0, .5, .7, .15, 0, 0, .3, 0, .25, 1.3, .8, .9, 1, 2.2, 1.1, .05], ALB = [.12, .9, 1, .5, .1, 0, .5, 0, .4, 1, 1, 1, 1, 1, 1, .15], DRT = [.05, .55, .5, .35, .05, .05, .1, 0, .1, .2, .3, .2, .4, .0, .0, 0];
const ga = (n, a) => `const float ${n}[16]=float[16](${a.map(v => v.toFixed(3)).join(',')});`;
export const HEAD = `uniform highp sampler2DArray dTex;uniform float uWet,uNight;varying vec3 vWP;varying vec3 vWN;varying vec3 vDP;flat varying float vS;varying float vAO;
${ga('LAY', LAY)}${ga('SCL', SCL)}${ga('ROU', ROU)}${ga('MET', MET)}${ga('BMP', BMP)}${ga('ALB', ALB)}${ga('DRT', DRT)}
uniform vec4 uLamp[4];
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
vec3 bumpN(vec3 P,vec3 N,float h,float k){vec3 sx=dFdx(P),sy=dFdy(P);vec3 r1=cross(sy,N),r2=cross(N,sx);float det=dot(sx,r1);vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2);return normalize(abs(det)*N-k*g);}
`;
// aerial haze that thickens with distance and warms towards the sun
export const FOG = `
#ifdef USE_FOG
float fd=vFogDepth;float ff=1.-exp(-pow(max(fd-hzP.z,0.)/hzP.x,1.25));ff*=hzP.y;vec3 vd=normalize(vWP-cameraPosition);float sg=pow(max(dot(vd,sunDir),0.),6.);gl_FragColor.rgb=mix(gl_FragColor.rgb,hazeC+sunCol*sg*.10,clamp(ff,0.,.985));
#endif
#ifdef MIRROR
gl_FragColor.a=.5-.5*clamp(mirr,0.,1.);
#endif
`;
// sodium street lamps: soft light that falls off with distance and angle, plus a highlight that stretches out on wet ground
export const LAMPF = `vec3 lampAt(vec3 L,vec3 N,vec3 V,float ro,vec3 al){float d2=dot(L,L);vec3 l=L*inversesqrt(d2);float down=smoothstep(.05,.75,l.y);float nl=max(dot(N,l),0.);vec3 h=normalize(l+V);float a=max(ro*ro,.012),nh=max(dot(N,h),0.),q=nh*nh*(a*a-1.)+1.;float sp=min(a*a/(3.14159*q*q),24.)*.05/(.2+.8*max(dot(l,h),.1));return vec3(1.,.62,.30)*down*l.y*l.y*nl/(d2+9.)*(al*.318+sp);}`;
export function bind(sh, small) { Object.assign(sh.uniforms, { dTex: { value: detail(small) }, uWet: uni.wet, uNight: uni.night, uTime: uni.time, uWind: uni.wind, hazeC: uni.haze, sunCol: uni.sunC, sunDir: uni.sunD, hzP: uni.hz, uLamp: uni.lamps }); }
export const FOGH = 'uniform vec3 hazeC,sunCol,sunDir;uniform vec4 hzP;\n';
// city: static street geometry (world-space grain); vehicle: moving things (object-space grain)
export function cityMaterial(atlas, o = {}) {
  const m = new THREE.MeshStandardMaterial({ map: atlas?.map || null, vertexColors: true, roughness: 1, metalness: 1, emissive: 0xffffff, emissiveMap: atlas?.mask || null, envMapIntensity: 1, ...o.par });
  m.onBeforeCompile = sh => {
    bind(sh, o.small);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aS;varying vec3 vWP,vWN,vDP;flat varying float vS;varying float vAO;').replace('#include <project_vertex>', `#include <project_vertex>
vec4 wq=vec4(transformed,1.);vec3 wn=objectNormal;
#ifdef USE_INSTANCING
wq=instanceMatrix*wq;wn=mat3(instanceMatrix)*wn;
#endif
vDP=${o.object ? 'position' : '(modelMatrix*wq).xyz'};vWP=(modelMatrix*wq).xyz;vWN=${o.object ? 'normal' : 'normalize(mat3(modelMatrix)*wn)'};vS=aS;vAO=1.;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + HEAD + LAMPF + FOGH + (o.object ? '' : '#define MIRROR\n') + 'vec4 dt;int sid;float dfade,glz,mirr=-1.;')
      .replace('#include <map_fragment>', `sid=int(vS+.5);vec3 an=abs(vWN);vec2 duv=an.y>.62?vDP.xz:an.x>an.z?vDP.zy:vDP.xy;dfade=1.-smoothstep(28.,75.,length(vViewPosition));dt=texture(dTex,vec3(duv*SCL[sid],LAY[sid]));glz=sid==7?1.:0.;
#ifdef USE_MAP
vec4 tx=texture2D(map,vMapUv);diffuseColor*=vec4(tx.rgb,1.);
#endif`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{float k=ALB[sid];vec3 c=diffuseColor.rgb;c*=mix(1.,dt.r*2.05,k);${o.object ? '' : 'float mac=vn(vWP.xz*.11+vWP.y*.17);c*=mix(1.,.84+.32*mac,k*.8);float gr=clamp(dt.g*DRT[sid]*(.55+mac),0.,1.);if(an.y<.5)c=mix(c,c*vec3(.60,.55,.48),gr*.9);'}{float lm=dot(c,vec3(.3,.59,.11));if(sid==0||sid==8)c=mix(vec3(lm),c,.76)*.86;else if(sid!=5&&sid!=4)c=mix(vec3(lm),c,.82);}diffuseColor.rgb=c;}`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=ROU[sid]+(dt.a-.5)*.25;
#ifdef USE_EMISSIVEMAP
vec3 mk=texture2D(emissiveMap,vEmissiveMapUv).rgb;glz=max(glz,smoothstep(.35,.7,mk.g));
#endif
${o.object ? '' : 'float wt=uWet*(an.y>.5?.55+.45*smoothstep(.35,.7,vn(vWP.xz*.45)):.45);mirr=an.y>.8?wt*.45*step(.5,ROU[sid]):0.;diffuseColor.rgb*=1.-.38*wt*step(.5,roughnessFactor);roughnessFactor=mix(roughnessFactor,roughnessFactor*.42,wt);'}
roughnessFactor=clamp(mix(roughnessFactor,.07,glz),.04,1.);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.45,glz*step(6.5,vS)*step(vS,7.5));`)
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=mix(MET[sid],.0,glz);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
if(dfade>.01&&BMP[sid]>.02)normal=bumpN(-vViewPosition,normal,dt.b*BMP[sid]*.02*dfade/max(SCL[sid],.2)*.55,1.);`)
      .replace('#include <emissivemap_fragment>', `
#ifdef USE_EMISSIVEMAP
totalEmissiveRadiance=diffuseColor.rgb*mk.r*(uNight*1.25+.02)+mix(vec3(1.,.62,.30),vec3(.80,.92,1.),step(.78,h21(floor(vWP.xz*.31)+floor(vWP.y*.32)+5.)))*mk.b*uNight*(.04+.50*pow(h21(floor(vWP.xz*.31)+floor(vWP.y*.32)),1.6))*(.35+.9*vn(vec2((vWP.x+vWP.z)*2.6,vWP.y*.5)))*(.6+.5*fract(vWP.y*.32))+diffuseColor.rgb*uNight*vec3(.050,.040,.034)*${(o.glow || 1).toFixed(1)};
#else
totalEmissiveRadiance=diffuseColor.rgb*uNight*vec3(.050,.040,.034);
#endif`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
if(glz>.01){float fr=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),4.);reflectedLight.indirectSpecular*=1.+glz*(.35+1.1*fr);}
vec3 vv=normalize(vViewPosition);
${o.object ? `// clear coat: a thin, sharp mirror over the paint colour, strongest at a glancing angle, with a little metal flake under it
if(sid==5||sid==4){float nv=clamp(dot(normal,vv),0.,1.),fc=.04+.96*pow(1.-nv,5.);fc=sid==5?max(fc,.055):0.;
#ifdef ENVMAP_TYPE_CUBE_UV
vec3 cc=getIBLRadiance(vv,normal,.05);reflectedLight.indirectDiffuse*=1.-fc*.6;reflectedLight.indirectSpecular+=cc*fc*2.4;
#endif
if(sid==5){float fk=step(.985,h21(floor(vDP.xy*260.)+floor(vDP.z*260.)))*pow(nv,3.);reflectedLight.directSpecular+=reflectedLight.directDiffuse*fk*1.6;}}` : ''}
if(uNight>.01){vec3 wN=normalize((vec4(normal,0.)*viewMatrix).xyz),wV=normalize(cameraPosition-vWP);for(int i=0;i<${o.small ? 2 : 4};i++){vec4 lp=uLamp[i];if(lp.w>.01)reflectedLight.directDiffuse+=lampAt(lp.xyz-vWP,wN,wV,roughnessFactor,diffuseColor.rgb)*lp.w*uNight;}}`)
      .replace('#include <fog_fragment>', FOG);
  };
  m.customProgramCacheKey = () => 'city' + (o.glow || '') + (o.object ? 'o' : 'w') + (atlas ? 1 : 0) + (o.small ? 's' : ''); return m;
}
