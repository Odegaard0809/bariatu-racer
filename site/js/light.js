// Sun, sky, haze and exposure for each time of day, plus the post-processing chain.
import * as THREE from 'three';
import { uni } from './surface.js';
import { PANO, paintSky, skyAt, sunThrough } from './sky.js';
// one sun, two shadow layers: a sharp one around the rider and a wide one behind it, blended at the edge. (High and Ultra only: two layers). gSunV = how much of the sun reaches this pixel, for coats, cloth, skin and leaves.
{ const C = THREE.ShaderChunk, a = '#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )', s = C.lights_fragment_begin, i = s.indexOf(a); if (i > 0) C.lights_fragment_begin = s.slice(0, i) + `#if NUM_DIR_LIGHTS > 0 && defined( RE_Direct )
{ getDirectionalLightInfo( directionalLights[ 0 ], directLight ); gSunV = 1.;
#if NUM_DIR_LIGHT_SHADOWS > 1 && defined( USE_SHADOWMAP )
if ( receiveShadow ) { vec3 pc = vDirectionalShadowCoord[ 0 ].xyz, px = dFdx( pc ), py = dFdy( pc ); vec2 e = abs( pc.xy - .5 ); float k = smoothstep( .41, .49, max( e.x, e.y ) ), sa = 1., sb = 1.;
if ( k < 1. ) sa = softSun( directionalShadowMap[ 0 ], directionalLightShadows[ 0 ].shadowMapSize, directionalLightShadows[ 0 ].shadowBias, directionalLightShadows[ 0 ].shadowRadius, pc, px, py );
if ( k > 0. ) sb = pcf4( directionalShadowMap[ 1 ], directionalLightShadows[ 1 ].shadowMapSize, directionalLightShadows[ 1 ].shadowBias, vDirectionalShadowCoord[ 1 ].xyz );
gSunV = mix( sa, sb, k ); }
#elif NUM_DIR_LIGHT_SHADOWS > 0 && defined( USE_SHADOWMAP )
if ( receiveShadow ) gSunV = pcf4( directionalShadowMap[ 0 ], directionalLightShadows[ 0 ].shadowMapSize, directionalLightShadows[ 0 ].shadowBias, vDirectionalShadowCoord[ 0 ].xyz );
#endif
directLight.color *= gSunV; RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight ); }
#endif
#if 0` + s.slice(i + a.length);
C.lights_pars_begin = 'float gSunV = 1.;\n' + C.lights_pars_begin;
// the headlight meets the road at a glancing angle but people, cattle and cars face on: whatever is not road gets a quarter of it close by and half of it far out
{ const k = 'light.color *= getDistanceAttenuation( lightDistance, spotLight.distance, spotLight.decay );', p = C.lights_pars_begin.lastIndexOf(k); if (p > 0) C.lights_pars_begin = C.lights_pars_begin.slice(0, p + k.length) + '\n#ifndef ROADBEAM\nlight.color *= mix( .25, .50, smoothstep( 8., 50., lightDistance ) );\n#endif\n' + C.lights_pars_begin.slice(p + k.length); else console.warn('headlight: shader text not found'); }
C.shadowmap_pars_fragment += `
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
// four reads, blended across the texel: a third of what the stock filter costs
float pcf4( sampler2D m, vec2 sz, float bias, vec3 p ) {
vec2 e = abs( p.xy - .5 ); if ( max( e.x, e.y ) > .498 || p.z > 1. ) return 1.; vec2 u = p.xy * sz - .5, i = floor( u ), f = u - i; f = f * f * ( 3. - 2. * f ); float z = p.z + bias; vec2 o = 1. / sz, b = ( i + .5 ) * o;
vec4 s = step( vec4( z ), vec4( unpackRGBAToDepth( texture2D( m, b ) ), unpackRGBAToDepth( texture2D( m, b + vec2( o.x, 0. ) ) ), unpackRGBAToDepth( texture2D( m, b + vec2( 0., o.y ) ) ), unpackRGBAToDepth( texture2D( m, b + o ) ) ) );
vec2 k = mix( s.xz, s.yw, f.x ); return mix( k.x, k.y, f.y ); }
#endif
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1
float softSun( sampler2D m, vec2 sz, float bias, float pen, vec3 p, vec3 dx, vec3 dy ) {
if ( p.x < 0. || p.y < 0. || p.x > 1. || p.y > 1. || p.z > 1. ) return 1.;
float det = dx.x * dy.y - dx.y * dy.x; vec2 g = abs( det ) < 1e-14 ? vec2( 0. ) : clamp( vec2( dy.y * dx.z - dx.y * dy.z, dx.x * dy.z - dy.x * dx.z ) / det, -1.6, 1.6 );
float z = p.z + bias, s = 0.;
// nine reads that stay put on the ground, weighted by a smooth bump that slides with the pixel: no grain, no steps, no early way out that could show as blocks
vec2 st = 1.35 / sz, u = p.xy / st, i0 = floor( u ) + .5, f = u - i0; vec2 wa = .5 * ( .5 - f ) * ( .5 - f ), wc = .5 * ( .5 + f ) * ( .5 + f ), wb = 1. - wa - wc;
for ( int y = -1; y < 2; y ++ ) for ( int x = -1; x < 2; x ++ ) { vec2 o = ( i0 + vec2( x, y ) ) * st - p.xy; float k = ( x < 0 ? wa.x : x > 0 ? wc.x : wb.x ) * ( y < 0 ? wa.y : y > 0 ? wc.y : wb.y ); s += smoothstep( -.00012, .0, unpackRGBAToDepth( texture2D( m, p.xy + o ) ) - z - dot( o, g ) ) * k; }
return s; }
#endif
`; }
// what surfaces mirror: a real cube map whose smaller levels are blurrier (one read instead of two with a lot of arithmetic), and nine numbers for the soft
// light from all round. Both are shared by every material and refilled at the start of a race.
const envRT = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }), envS = Array.from({ length: 9 }, () => new THREE.Vector3());
envRT.texture.isTexture = false; Object.assign(THREE.ShaderLib.physical.uniforms, { envC: { value: envRT.texture }, envS: { value: envS } }); // not marked as a texture, so that materials keep a link to it instead of a copy
THREE.ShaderChunk.envmap_physical_pars_fragment = `
#ifdef USE_ENVMAP
uniform samplerCube envC;uniform vec3 envS[9];
vec3 skySH(vec3 n){return max(envS[0]+envS[1]*n.y+envS[2]*n.z+envS[3]*n.x+envS[4]*(n.x*n.y)+envS[5]*(n.y*n.z)+envS[6]*(3.*n.z*n.z-1.)+envS[7]*(n.x*n.z)+envS[8]*(n.x*n.x-n.y*n.y),vec3(0.));}
vec3 getIBLIrradiance(const in vec3 normal){return skySH(inverseTransformDirection(normal,viewMatrix))*envMapIntensity;}
vec3 getIBLRadiance(const in vec3 viewDir,const in vec3 normal,const in float roughness){vec3 r=reflect(-viewDir,normal);r=inverseTransformDirection(mix(r,normal,roughness*roughness),viewMatrix);return textureLod(envC,r,roughness*5.).rgb*envMapIntensity;}
#endif`;
function fillEnv(r, src, amb = 1) {
  const h = src.image.height, mm = Math.log2(h) - 2, sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), was = r.getRenderTarget(), ac = r.autoClear, head = 'varying vec2 v;uniform sampler2D envMap;uniform float ro,fc;\n#define ENVMAP_TYPE_CUBE_UV\n#define CUBEUV_TEXEL_WIDTH ' + (1 / (3 * Math.max(2 ** mm, 112))).toFixed(10) + '\n#define CUBEUV_TEXEL_HEIGHT ' + (1 / h).toFixed(10) + '\n#define CUBEUV_MAX_MIP ' + mm.toFixed(1) + '\n#include <cube_uv_reflection_fragment>\n', U = { envMap: { value: src }, ro: { value: 0 }, fc: { value: 0 } }, M = f => new THREE.ShaderMaterial({ vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: head + f, uniforms: U, depthTest: false, depthWrite: false, toneMapped: false }), a = M('void main(){float s=v.x*2.-1.,t=v.y*2.-1.;vec3 d=fc<.5?vec3(1.,-t,-s):fc<1.5?vec3(-1.,-t,s):fc<2.5?vec3(s,1.,t):fc<3.5?vec3(s,-1.,-t):fc<4.5?vec3(s,-t,1.):vec3(-s,-t,-1.);gl_FragColor=vec4(textureCubeUV(envMap,normalize(d),ro).rgb,1.);}'), W = 32, H = 16, b = M('void main(){float y=v.y*2.-1.,a=v.x*6.2831853,s=sqrt(max(0.,1.-y*y));gl_FragColor=vec4(textureCubeUV(envMap,vec3(s*cos(a),y,s*sin(a)),.45).rgb,1.);}'), rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: false }), D = new Uint16Array(W * H * 4);
  q.frustumCulled = false; sc.add(q); r.autoClear = false; q.material = a; envRT.texture.isTexture = true; for (let l = 0; l < 6; l++) { envRT.texture.generateMipmaps = l === 0; U.ro.value = l / 5; for (let f = 0; f < 6; f++) { U.fc.value = f; envRT.viewport.set(0, 0, 128 >> l, 128 >> l); r.setRenderTarget(envRT, f, l); r.render(sc, cam); } } envRT.texture.isTexture = false;
  q.material = b; r.setRenderTarget(rt); r.render(sc, cam); r.readRenderTargetPixels(rt, 0, 0, W, H, D); r.setRenderTarget(was); r.autoClear = ac; rt.dispose(); a.dispose(); b.dispose(); q.geometry.dispose();
  const L = Array.from({ length: 9 }, () => [0, 0, 0]), k = 4 * Math.PI / (W * H); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const y = (j + .5) / H * 2 - 1, g = (i + .5) / W * 6.2831853, s = Math.sqrt(1 - y * y), x = s * Math.cos(g), z = s * Math.sin(g), Y = [.282095, .488603 * y, .488603 * z, .488603 * x, 1.092548 * x * y, 1.092548 * y * z, .315392 * (3 * z * z - 1), 1.092548 * x * z, .546274 * (x * x - y * y)], o = (j * W + i) * 4; for (let c = 0; c < 3; c++) { const e = THREE.DataUtils.fromHalfFloat(D[o + c]) * k; for (let n = 0; n < 9; n++) L[n][c] += e * Y[n]; } }
  if (!(L[0][1] > 1e-5 && L[0][1] < 1e4)) return false; const N = [.282095, .488603, .488603, .488603, 1.092548, 1.092548, .315392, 1.092548, .546274], A = [Math.PI, 2.094395, 2.094395, 2.094395, .785398, .785398, .785398, .785398, .785398]; envS.forEach((v, n) => v.fromArray(L[n]).multiplyScalar(N[n] * A[n] * amb)); return true;
}
// film: a log curve with a soft shoulder (AgX, after Troy Sobotka) that lets bright colours bleach instead of clipping, with a little print contrast on top
export const FILM = `vec3 film(vec3 c){c=mat3(.842479,.0423282,.0423757,.0784336,.878469,.0784336,.0792237,.0791661,.879143)*max(c,0.);c=clamp((log2(max(c,1e-7))+12.47393)/16.5,0.,1.);vec3 q=c*c,w=q*q;c=15.5*w*q-40.14*w*c+31.96*w-6.868*q*c+.4298*q+.1191*c-.00232;c=pow(max(c,0.),vec3(1.20))*1.05;float l=dot(c,vec3(.2126,.7152,.0722));c=l+(c-l)*1.22;c=mat3(1.196879,-.0528969,-.0529716,-.0980209,1.151903,-.0980435,-.0990297,-.0989612,1.151074)*c;return pow(clamp(c,0.,1.),vec3(2.2));}`;
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(/vec3 CustomToneMapping\s*\(\s*vec3 color\s*\)\s*\{[^}]*\}/, FILM + 'vec3 CustomToneMapping( vec3 color ) { return film( color * toneMappingExposure ); }');
// x is east and z is south, so the sun is where it really stands over Ranchi (23.4 N) at that hour. Its colour, the sky's, the haze and the exposure all follow from
// the height of the sun and the dust in the air (aod); the scene is scaled so that a grey card in the open reads about .18 at key 1 (lv: how much darker the hour is).
// cov: heaped cloud, cir: thin high cloud. lit: street lamps, signs and headlights are on (0..1). wet: how wet the ground is. dist: haze distance. low: 1/metres over which the haze thins upwards.
export const TIMES = {
  morning: { n: 'Morning', hi: 'सुबह', sun: [.80, .33, .42], aod: .10, cov: .20, cir: .45, key: 1.22, dist: 880, k: .95, low: .014, bl: .06, sat: 1.02, ray: .22, fill: .22, bounce: .6, hzk: .5, cool: [.985, 1.0, 1.02], warm: [1.015, 1.0, .985] },
  day: { n: 'Afternoon', hi: 'दोपहर', sun: [-.46, .64, .56], aod: .09, cov: .42, cir: .36, key: 1.76, tint: [1.07, 1.0, .89], dist: 800, k: .92, low: .006, bl: .05, sat: 1.12, ray: .0, fill: .08, bounce: .66, amb: .54, eye: 1.3, skg: [.60, .85, 1.10], hzt: [1.0, 1.0, 1.05], cool: [.98, 1.0, 1.03], warm: [1.015, 1.0, .98] },
  evening: { n: 'Golden hour', hi: 'शाम', sun: [-.82, .25, .47], aod: .09, cov: .36, cir: .40, key: 1.34, dist: 1250, k: .92, low: .014, bl: .06, sat: 1.08, ray: .20, fill: .18, bounce: .7, amb: .90, hzk: .36, cool: [.97, .995, 1.03], warm: [1.02, 1.0, .97] },
  sunset: { n: 'Sunset', hi: 'सूर्यास्त', sun: [-.70, .085, .62], aod: .05, cov: .28, cir: .66, key: 1.75, lv: .5, dist: 900, k: .95, low: .02, bl: .10, sat: 1.0, ray: .5, lit: .55, fill: .55, bounce: .9, hzk: .6, skyk: .72, cool: [.96, .99, 1.05], warm: [1.03, 1.0, .97] },
  night: { n: 'Night', hi: 'रात', sun: [.35, .62, .5], aod: .06, cov: .30, cir: .35, key: 1.55, lv: .055, dist: 520, k: .95, low: .02, bl: .24, sat: 1.04, night: 1, lit: 1, fill: .30, bounce: .4, cool: [.96, .985, 1.06], warm: [1.01, 1.0, .985] },
  overcast: { n: 'Overcast', hi: 'बादल', sun: [-.35, .85, .4], aod: .1, cov: 0, cir: 0, key: 1.0, gT: [.60, .65, .70], gH: [.80, .83, .84], dir: .10, dist: 900, k: .97, low: .004, bl: .05, sat: .98, grey: 1 },
  rain: { n: 'Rain', hi: 'बारिश', sun: [-.35, .85, .4], aod: .1, cov: 0, cir: 0, key: 1.0, lv: .62, gT: [.42, .48, .54], gH: [.66, .71, .74], dir: .05, dist: 430, k: .98, low: .003, bl: .10, sat: .96, grey: 1, wet: 1, lit: .35, cool: [.98, 1.0, 1.02], warm: [1.015, 1.0, .985] },
  after: { n: 'After rain', hi: 'बारिश के बाद', sun: [-.62, .30, .72], aod: .03, cov: .42, cir: .5, key: 1.3, dist: 1050, k: .93, low: .012, bl: .07, sat: 1.03, ray: .3, wet: .82, fill: .24, bounce: .6, hzk: .6, skg: [1.10, 1.0, .86], cool: [1.0, 1.0, 1.0], warm: [1.015, 1.0, .975] },
};
const lum = a => a[0] * .2126 + a[1] * .7152 + a[2] * .0722, mul = (a, k) => a.map((x, i) => x * (k.length ? k[i] : k)), add = (a, b) => a.map((x, i) => x + b[i]), lerpA = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);
// colours and strengths of this hour, once: sunL and skyE are light falling on a surface (a white card reads E / pi)
export function airOf(T) {
  if (T.A) return T.A; const sl = Math.hypot(...T.sun), sun = T.sun.map(x => x / sl), lv = T.lv || 1, side = (y, a) => { const q = Math.sqrt(1 - y * y), h = Math.hypot(sun[0], sun[2]) || 1, x = sun[0] / h, z = sun[2] / h, c = Math.cos(a), s = Math.sin(a); return [q * (x * c - z * s), y, q * (z * c + x * s)]; }; let sunE = sunThrough(sun[1], T.aod), skyE = [0, 0, 0], at;
  if (T.grey) { const g = y => lerpA(T.gH, T.gT, 1 - Math.exp(-y * 3.2)); at = (y, a) => g(y); for (let i = 0; i < 8; i++) skyE = add(skyE, mul(g((i + .5) / 8), (i + .5) / 8 * Math.PI * 2 / 8)); sunE = mul([1, .97, .93], T.dir * Math.PI); }
  else { at = (y, a) => skyAt(side(y, a), sun, T.aod); for (let i = 0; i < 7; i++) for (let j = 0; j < 10; j++) { const y = (i + .5) / 7; skyE = add(skyE, mul(at(y, (j + .5) / 10 * 6.2832), y * 6.2832 / 70)); } }
  if (T.night) { const m = [.72, .86, 1.18]; sunE = mul(sunE, m); skyE = mul(skyE, m); } const meter = .5 * (lum(sunE) * sun[1] + lum(skyE)) + .5 * (lum(sunE) * .72 + lum(skyE) * .7), e0 = lv * Math.PI / meter, moon = T.night ? [.72, .86, 1.18] : [1, 1, 1], L = (y, a) => mul(at(y, a), mul(moon, e0)); sunE = mul(sunE, e0); skyE = mul(skyE, e0);
  const l = lum(sunE), warm = lerpA(sunE, [l, l, l], T.night ? .1 : .06).map((x, i) => x * (T.tint ? T.tint[i] : 1)), town = T.night ? [.044, .037, .032] : [0, 0, 0], gAlb = [.235, .185, .145], down = add(mul(warm, sun[1]), skyE), gnd = mul(down, mul(gAlb, .75 / Math.PI)), hs = add(L(.035, 1.9), mul(town, .8)), h0 = add(L(.035, .12), mul(town, .8));
  return T.A = { sun, e0, moon, sunL: warm, sunRaw: sunE, skyE, ground: gnd, haze: T.hzt ? mul(hs, T.hzt) : hs, glow: Math.max(0, (lum(h0) - lum(hs)) / Math.max(1e-4, lum(warm) / Math.PI * .1)), ambT: add(L(.9, 1.6), mul(town, .1)), ambB: add(lerpA(L(.12, 1.2), gnd, .45), mul(town, .5)), town, down };
}
const SKYF = `varying vec3 d;uniform sampler2D pn;uniform vec3 sunC,sunD,hzC,moonC;uniform float night,grey,lo,t,sk;${PANO}
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){vec3 v=normalize(d);float y=v.y,s=max(dot(v,sunD),0.);vec2 u=panoUV(v);
vec3 c=textureLod(pn,vec2(fract(u.x),max(u.y,.004)),0.).rgb;if(lo<.5)c*=sk;
float sg=pow(max(dot(normalize(vec3(v.x,0.,v.z)+1e-5),normalize(vec3(sunD.x,0.,sunD.z)+1e-5)),0.),5.);
if(y<0.)c=mix(c,hzC+sunC*sg*.10,smoothstep(.02,-.02,y));
if(lo<.5&&grey<.5){float cloud=smoothstep(.0,.35,dot(c,vec3(.33))-dot(hzC,vec3(.5)));
if(night<.5)c+=sunC*(smoothstep(.99989,.99993,s)*60.+pow(s,2600.)*3.+pow(s,320.)*.18)*(1.-cloud*.55);
else{float k=clamp(1.-dot(c,vec3(5.)),0.,1.);vec2 p=v.xz/(y+.4)*230.;float st=step(.9984,h(floor(p)));st*=smoothstep(.42,.05,length(fract(p)-.5))*(.25+h(floor(p)+3.));c+=st*vec3(.8,.87,1.)*.55*smoothstep(.10,.5,y)*k;
float md=length(cross(v,sunD));if(s>0.){vec3 mx=normalize(cross(vec3(0.,1.,0.),sunD)),my=cross(sunD,mx);vec2 mp=vec2(dot(v,mx),dot(v,my))/.0068;float r=length(mp);float dk=ns(mp*2.1+4.)*.5+ns(mp*4.7)*.25;c+=vec3(1.,.96,.86)*smoothstep(1.,.94,r)*(1.05-dk*.75)*1.3*smoothstep(-1.1,.7,mp.x*.8+mp.y*.4+.55);c+=moonC*(.10*exp(-r*.10)+.025*exp(-r*.022));}}}
gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
const V3 = a => new THREE.Vector3(...a), RGB = a => new THREE.Color(a[0], a[1], a[2]);
export class Sky {
  constructor(renderer, T, far, q = {}) {
    this.T = T; const A = this.A = airOf(T); this.dir = V3(A.sun); T.exp = T.key; const big = !q.small, low = q.small && !q.post, e = mul([1, 1, 1], A.e0);
    this.pan = paintSky(renderer, { sun: A.sun, sunL: A.sunRaw, aod: T.aod, ambT: A.ambT, ambB: A.ambB, gT: mul(T.gT || [0, 0, 0], A.e0), gH: mul(T.gH || [0, 0, 0], A.e0), town: A.town, cov: T.cov, cir: T.cir, grey: T.grey ? 1 : 0, night: T.night ? 1 : 0, skg: T.skg, e0: T.night ? A.e0 * .86 : A.e0, seed: T.sun[0] * 37 + T.sun[2] * 91 }, big ? 4096 : low ? 1536 : 2048, big ? 1024 : low ? 384 : 512, big ? 48 : 28);
    const sunC = mul(A.sunL, 1 / Math.PI); uni.haze.value.copy(RGB(A.haze)); uni.sunC.value.copy(RGB(sunC)); uni.sunD.value.copy(this.dir); uni.hz.value.set(T.dist, T.k, T.low || 0, Math.min(A.glow, 14) * .8 * (T.hzk || 1)); uni.night.value = T.lit || 0; uni.wet.value = T.wet || 0; uni.wind.value = T.grey && T.wet ? 1.8 : 1; for (const l of uni.lamps.value) l.w = 0; uni.amb.value.copy(RGB(mul(add(mul(A.sunL, .35), A.skyE), 1 / Math.PI)));
    const mk = lo => new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: !lo, uniforms: { pn: { value: this.pan.texture }, sunC: { value: RGB(mul(sunC, 1)) }, sunD: { value: this.dir }, hzC: { value: RGB(A.haze) }, moonC: { value: RGB(A.sunL) }, night: { value: T.night ? 1 : 0 }, grey: { value: T.grey ? 1 : 0 }, lo: { value: lo }, sk: { value: T.skyk || 1 }, t: uni.time }, vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=p.xyww;}', fragmentShader: SKYF });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(100, 40, 20), mk(0)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 50;
    // what surfaces reflect: this sky, the lit ground, and a ring of houses with sunny and shaded fronts
    const sc = new THREE.Scene(), dome = new THREE.Mesh(this.mesh.geometry, mk(1)), B = c => new THREE.MeshBasicMaterial({ color: RGB(c), toneMapped: false, fog: false }); sc.add(dome); { const g = new THREE.Mesh(new THREE.CircleGeometry(90, 32).rotateX(-Math.PI / 2), B(A.ground)); g.position.y = -1.4; sc.add(g); const rd = new THREE.Mesh(new THREE.PlaneGeometry(9, 170).rotateX(-Math.PI / 2), B(mul(A.down, .11 / Math.PI))); rd.position.y = -1.3; sc.add(rd); }
    for (let i = 0; i < 30; i++) { const a = i / 30 * 6.2832, h = 4 + (i * 37 % 9), cx = Math.cos(a), cz = Math.sin(a), face = Math.max(0, -cx * A.sun[0] - cz * A.sun[2]), alb = [[.42, .36, .27], [.38, .40, .36], [.34, .22, .16], [.46, .44, .40]][i % 4], m = new THREE.Mesh(new THREE.BoxGeometry(6.2, h, .5), B(add(mul(add(mul(A.sunL, face * .8), mul(A.skyE, .42)), mul(alb, 1 / Math.PI)), mul(mul(A.ground, alb), .5)))); m.position.set(cx * 40, h / 2 - 1.4, cz * 40); m.lookAt(0, h / 2 - 1.4, 0); sc.add(m); if (T.lit > .5 && i % 2) { const w = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.0), B(mul(i % 4 === 1 ? [2.6, 2.7, 2.6] : [3.4, 2.2, 1.0], T.lit * .8))); w.position.set(cx * 39, 1.6, cz * 39); w.lookAt(0, 1.6, 0); sc.add(w); } }
    const pm = this.pm = new THREE.PMREMGenerator(renderer), tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; this.env = pm.fromScene(sc, .008, .1, 200).texture; if (!fillEnv(renderer, this.env, T.amb)) { envS.forEach(v => v.set(0, 0, 0)); envS[0].copy(V3(mul(add(A.ambT, A.ambB), Math.PI * .5))); envS[1].copy(V3(mul(add(A.ambT, mul(A.ambB, -1)), Math.PI * .5))); } renderer.toneMapping = tm; sc.traverse(o => { if (o.material) o.material.dispose(); if (o.geometry && o !== dome) o.geometry.dispose(); });
  }
  dispose() { this.env.dispose(); this.pm.dispose(); this.pan.dispose(); this.mesh.geometry.dispose(); }
}
/* ---------- post-processing: ambient occlusion and contact shadow, reflections, bloom, eye adaptation, film, edges ---------- */
const VS = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
export class Post {
  constructor(renderer) {
    this.r = renderer; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.sc = new THREE.Scene(); this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.sc.add(this.q); const M = (f, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false }), V = x => ({ value: x });
    // ground-truth style ambient occlusion in two slices (Jimenez 2016), and a short walk towards the sun through the depth picture for contact shadows
    this.ao = M(`varying vec2 v;uniform sampler2D dp;uniform vec2 px;uniform vec4 pj;uniform vec3 sv;uniform float n,f;float z(vec2 u){float d=texture2D(dp,u).r*2.-1.;return 2.*n*f/(f+n-d*(f-n));}vec3 P(vec2 u){u=(floor(u/px)+.5)*px;float q=z(u);return vec3((u*2.-1.)*pj.xy*q,-q);}
void main(){vec2 c0=(floor(v/px-.25)+.5)*px;float q=z(c0);if(q>140.){gl_FragColor=vec4(1.,q,0.,1.);return;}vec3 p=P(c0);vec2 e=px;vec3 a=P(c0+vec2(e.x,0.))-p,b=p-P(c0-vec2(e.x,0.)),c=P(c0+vec2(0.,e.y))-p,d=p-P(c0-vec2(0.,e.y));vec3 N=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d)),V=normalize(-p);
vec2 g=floor(gl_FragCoord.xy);float ns=mod(mod(g.x+g.y,4.)*4.+mod(g.x,4.),16.)/16.,nt=mod(g.y-g.x+4.,4.)/4.+.125;float R=1.0,rs=min(R/q/pj.y*.5,.16),o=0.;p+=N*(.004+.0012*q);
if(rs>px.y*1.5)for(int s=0;s<2;s++){float ph=(float(s)+ns)*1.5708;vec3 D=vec3(cos(ph),sin(ph),0.);vec2 du=D.xy*vec2(pj.y/pj.x,1.)*rs;vec3 od=normalize(D-V*dot(D,V)),ax=normalize(cross(od,V)),pn=N-ax*dot(N,ax);float pl=length(pn),cn=clamp(dot(pn,V)/max(pl,1e-4),0.,1.),na=sign(dot(od,pn))*acos(cn);float l0=cos(na-1.5708),l1=cos(na+1.5708),h0=l0,h1=l1;
for(int i=0;i<4;i++){float t=(float(i)+nt)/4.;t=t*t+.012;vec3 A=P(c0+du*t)-p,B=P(c0-du*t)-p;float la=length(A),lb=length(B);h1=max(h1,mix(l1,dot(A,V)/la,clamp(2.-la/R*2.,0.,1.)));h0=max(h0,mix(l0,dot(B,V)/lb,clamp(2.-lb/R*2.,0.,1.)));}
float x0=-acos(clamp(h0,-1.,1.)),x1=acos(clamp(h1,-1.,1.)),sn=sin(na);o+=pl*(cn+2.*x0*sn-cos(2.*x0-na)+cn+2.*x1*sn-cos(2.*x1-na))*.25;}else o=2.;
o=clamp(o*.5,0.,1.);float cs=0.;if(sv.z<8.&&q<34.){float nl=dot(N,sv);if(nl>.02){float L=.07+.008*q;for(int i=0;i<7;i++){float t=(float(i)+nt+.1)/7.;vec3 s=p+N*.008+sv*L*t*t*1.0+sv*.01;vec2 u=s.xy/(-s.z*pj.xy)*.5+.5;float k=-s.z-z(u);if(k>.006+.0012*q&&k<.16+.02*q){cs=1.-t*.55;break;}}cs*=smoothstep(34.,18.,q)*smoothstep(.02,.15,nl);}}
gl_FragColor=vec4(mix(1.,o,smoothstep(140.,50.,q)),q,cs,1.);}`, { dp: V(null), px: V(new THREE.Vector2()), pj: V(new THREE.Vector4()), sv: V(new THREE.Vector3()), n: V(.1), f: V(1000) });
    // reflections of what is on the screen, for wet ground and water: follow the mirrored ray through the depth picture
    this.ssr = M(`varying vec2 v;uniform sampler2D a,dp;uniform vec4 pj;uniform float n,f,tm,rn;uniform mat4 vm,cw;
float z(vec2 u){float d=texture2D(dp,u).r*2.-1.;return 2.*n*f/(f+n-d*(f-n));}float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float vn(vec2 p){vec2 i=floor(p),q=fract(p);q=q*q*(3.-2.*q);return mix(mix(h(i),h(i+vec2(1,0)),q.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),q.x),q.y);}
float ig(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){float m=clamp((.5-texture2D(a,v).a)*2.,0.,1.);if(m<.03){gl_FragColor=vec4(0.);return;}float q=z(v);vec3 p=vec3((v*2.-1.)*pj.xy*q,-q);vec3 w=(cw*vec4(p,1.)).xyz;float ro=(1.-m);vec2 rp=(vec2(vn(mat2(.8,.6,-.6,.8)*w.xz*2.3+tm*.4*m),vn(mat2(.6,.8,-.8,.6)*w.xz*2.9+9.-tm*.3*m))-.5)*vec2(.018+.03*ro,.05+.16*ro)+(vec2(ig(gl_FragCoord.xy),ig(gl_FragCoord.yx+vec2(47.,17.)))-.5)*.012*ro;if(rn>.5&&q<30.){for(int k=0;k<2;k++){vec2 g=w.xz*(k<1?2.6:3.7)+float(k)*.37,c=floor(g),l=fract(g)-.5;float T=tm*(1.5+h(c+5.))+h(c)*7.,e=floor(T);l-=(vec2(h(c+e),h(c.yx+e+3.))-.5)*.55;float d=length(l),R=fract(T)*.30,a=smoothstep(.07,0.,abs(d-R))*(1.-fract(T))*(1.-fract(T));rp+=l/max(d,.02)*a*sin((d-R)*60.)*.07*m*smoothstep(30.,12.,q);}}vec3 N=normalize((vm*vec4(rp.x,1.,rp.y,0.)).xyz),V=normalize(p),R=reflect(V,N);
float fr=.03+.97*pow(1.-clamp(dot(-V,N),0.,1.),4.);float t=.25+q*.012,st=.22+q*.02,hit=0.;vec2 hu=v;float j=.5+.35*(ig(gl_FragCoord.xy+vec2(5.,31.))-.5);vec3 s=p+R*t*(1.+j);
for(int i=0;i<STEPS;i++){s+=R*st;st*=1.17;if(s.z>-n)break;vec2 u=s.xy/(-s.z*pj.xy)*.5+.5;if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)break;float d=-s.z-z(u);if(d>0.){if(d<st*1.9+.35){vec3 lo=s-R*st/1.17,hi=s;for(int k=0;k<5;k++){vec3 md=(lo+hi)*.5;vec2 mu=md.xy/(-md.z*pj.xy)*.5+.5;if(-md.z-z(mu)>0.)hi=md;else lo=md;}hu=hi.xy/(-hi.z*pj.xy)*.5+.5;hit=1.;}else if(d<8.)continue;if(hit>.5)break;}}
vec2 e=smoothstep(vec2(0.),vec2(.10),hu)*smoothstep(vec2(0.),vec2(.10,.04),1.-hu);float k=hit*e.x*e.y*m;gl_FragColor=vec4(min(texture2D(a,hu).rgb,vec3(9.)),clamp(k*(fr*1.25+.05*m),0.,.92));}`.replace('STEPS', '26'), { a: V(null), dp: V(null), pj: V(new THREE.Vector4()), n: V(.1), f: V(1000), tm: uni.time, rn: V(0), vm: V(new THREE.Matrix4()), cw: V(new THREE.Matrix4()) });
    this.br = M('varying vec2 v;uniform sampler2D a;uniform vec2 px;uniform float th;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.);vec3 q=min(texture2D(a,v+o*px).rgb,vec3(14.));c+=q;}c*=.25;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(th,th*2.2,l),1.);}', { a: V(null), px: V(new THREE.Vector2()), th: V(1.1) });
    this.bl = M('varying vec2 v;uniform sampler2D a;uniform vec2 d;void main(){vec3 c=texture2D(a,v).rgb*.227;c+=(texture2D(a,v+d*1.385).rgb+texture2D(a,v-d*1.385).rgb)*.316;c+=(texture2D(a,v+d*3.23).rgb+texture2D(a,v-d*3.23).rgb)*.0703;gl_FragColor=vec4(c,1.);}', { a: V(null), d: V(new THREE.Vector2()) });
    // shafts towards a low sun, worked out small and stretched over the picture
    this.gr = M('varying vec2 v;uniform sampler2D b1;uniform vec2 sc;void main(){vec2 d=(sc-v)*.075,u=v;vec3 g=vec3(0.);float w=1.;for(int i=0;i<8;i++){u+=d*1.5;g+=min(texture2D(b1,u).rgb,vec3(2.))*w;w*=.855;}gl_FragColor=vec4(g,1.);}', { b1: V(null), sc: V(new THREE.Vector2()) });
    // how bright the picture is on average, followed slowly like an eye does
    this.ey = M(`varying vec2 v;uniform sampler2D a,p;uniform float key,k;void main(){float s=0.,w=0.;for(int y=0;y<7;y++)for(int x=0;x<8;x++){vec2 u=(vec2(x,y)+.5)/vec2(8.,7.);vec2 e=u-vec2(.5,.42);float g=exp(-dot(e,e)*4.);s+=log2(clamp(dot(texture2D(a,u).rgb,vec3(.2126,.7152,.0722)),key*.06,key*9.))*g;w+=g;}float t=clamp(pow(key/exp2(s/w),.25),.90,1.18),o=texture2D(p,vec2(.5)).r;gl_FragColor=vec4(k>.99||!(o>.1&&o<9.)?t:mix(o,t,k),0.,0.,1.);}`, { a: V(null), p: V(null), key: V(.2), k: V(1) });
    this.mix = M(`varying vec2 v;uniform sampler2D a,o,b1,b2,rf,ey,gr;uniform vec3 sunS,sunK,cool,warm;uniform float rk;uniform vec2 rpx;uniform vec2 px,opx;uniform float ex,bk,ak,sp,sat,lv;
${FILM}
void main(){vec2 e=v-vec2(.5,.52);float r2=dot(e,e);vec3 c=texture2D(a,v).rgb;if(sp>.01&&r2>.125){float k=smoothstep(.12,.42,r2)*sp*.022;float w=1.;for(int i=1;i<5;i++){float g=float(i)/4.;c+=texture2D(a,v-e*k*g).rgb;w+=1.;}c/=w;}
if(ak>.01){float s=0.,w=0.,t=0.;vec2 q0=texture2D(o,v).rg,oc=(floor(v/opx)+vec2(.5,.5))*opx+(step(.5,fract(v/opx))-.5)*opx;for(int y=0;y<2;y++)for(int x=0;x<2;x++){vec3 q=texture2D(o,oc+(vec2(x,y)*2.-1.)*opx).rgb;float g=exp(-abs(q.y-q0.y)/(q0.y*.03+.04));s+=q.r*g;t+=q.b*g;w+=g;}s=w>.01?s/w:1.;t=w>.01?t/w:0.;
// occlusion dims light from the sky, not the sun: bright, sunlit pixels keep most of theirs, and what light is left picks up the colour of the ground
float l=dot(c,vec3(.2126,.7152,.0722))/lv,d=smoothstep(.10,.42,l)*.55;vec3 k=mix(vec3(s),vec3(1.),d*vec3(1.));k=pow(k,vec3(1.02,1.06,1.10));c*=mix(vec3(1.),k,ak);c*=1.-t*.42*smoothstep(.02,.12,l);}
if(rk>.5){vec4 s=vec4(0.);float w=0.;for(int y=-4;y<5;y++)for(int x=0;x<2;x++){float g=5.-abs(float(y));vec4 q=texture2D(rf,v+vec2(float(x)*2.-1.,float(y)*1.5)*rpx);s+=vec4(q.rgb*q.a,q.a)*g;w+=g;}s/=w;c=c*(1.-s.a)+s.rgb;}
if(sunS.z>.01)c+=texture2D(gr,v).rgb*sunK*sunS.z*.0825;
if(bk>.001)c+=(texture2D(b1,v).rgb*.45+texture2D(b2,v).rgb*.75)*bk;c=film(c*ex*texture2D(ey,vec2(.5)).r);
float l=dot(c,vec3(.2126,.7152,.0722));c=max(mix(vec3(l),c,sat),0.);c*=mix(cool,warm,smoothstep(.04,.6,l));c*=1.-r2*.26;
c=mix(c*12.92,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c));c+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;gl_FragColor=vec4(c,1.);}`, { gr: V(null), rf: V(null), rk: V(0), rpx: V(new THREE.Vector2()), sunS: V(new THREE.Vector3()), sunK: V(new THREE.Color()), cool: V(new THREE.Vector3(1, 1, 1)), warm: V(new THREE.Vector3(1, 1, 1)), a: V(null), o: V(null), b1: V(null), b2: V(null), ey: V(null), px: V(new THREE.Vector2()), opx: V(new THREE.Vector2()), ex: V(1), bk: V(.1), ak: V(1), sp: V(0), sat: V(1), lv: V(1) });
    // the last pass (High and Ultra): wires, leaves and roof edges that jump more than four samples can hide are smoothed along their own direction, then a touch of sharpening and grain
    this.aa = M(`varying vec2 v;uniform sampler2D a;uniform vec2 px;uniform float tm,sh;
float Y(vec3 c){return dot(c,vec3(.299,.587,.114));}float S(vec2 u){return Y(textureLod(a,u,0.).rgb);}
void main(){vec3 C=textureLod(a,v,0.).rgb;float m=Y(C),n=S(v+vec2(0.,px.y)),s=S(v-vec2(0.,px.y)),e=S(v+vec2(px.x,0.)),w=S(v-vec2(px.x,0.));float hi=max(m,max(max(n,s),max(e,w))),lo=min(m,min(min(n,s),min(e,w))),rg=hi-lo;vec3 o=C;
if(rg>max(.045,hi*.11)){float nw=S(v+vec2(-px.x,px.y)),ne=S(v+px),sw=S(v-px),se=S(v+vec2(px.x,-px.y));float eh=abs(nw+sw-2.*w)+2.*abs(n+s-2.*m)+abs(ne+se-2.*e),ev=abs(nw+ne-2.*n)+2.*abs(w+e-2.*m)+abs(sw+se-2.*s);bool H=eh>=ev;float l1=H?s:w,l2=H?n:e,g1=abs(l1-m),g2=abs(l2-m);float st=H?px.y:px.x;if(g1>=g2)st=-st;float av=.5*((g1>=g2?l1:l2)+m),gs=max(g1,g2)*.25;vec2 u=v;if(H)u.y+=st*.5;else u.x+=st*.5;vec2 of=H?vec2(px.x,0.):vec2(0.,px.y),u1=u-of,u2=u+of;float d1=S(u1)-av,d2=S(u2)-av;bool a1=abs(d1)>=gs,a2=abs(d2)>=gs;
for(int i=0;i<7;i++){float k=i<3?1.:i<5?2.:4.;if(!a1){u1-=of*k;d1=S(u1)-av;a1=abs(d1)>=gs;}if(!a2){u2+=of*k;d2=S(u2)-av;a2=abs(d2)>=gs;}if(a1&&a2)break;}
float t1=H?v.x-u1.x:v.y-u1.y,t2=H?u2.x-v.x:u2.y-v.y;bool n1=t1<t2;float po=.5-min(t1,t2)/(t1+t2);bool ok=((n1?d1:d2)<0.)!=(m-av<0.);float fo=ok?po:0.;float sb=clamp(abs((2.*(n+s+e+w)+nw+ne+sw+se)/12.-m)/rg,0.,1.);sb=smoothstep(0.,1.,sb);fo=max(fo,sb*sb*.6);vec2 q=v;if(H)q.y+=fo*st;else q.x+=fo*st;o=textureLod(a,q,0.).rgb;}
else{vec3 b=(textureLod(a,v+px*vec2(.9,.9),0.).rgb+textureLod(a,v-px*vec2(.9,.9),0.).rgb+textureLod(a,v+px*vec2(-.9,.9),0.).rgb+textureLod(a,v+px*vec2(.9,-.9),0.).rgb)*.25;o=C+clamp((C-b)*sh,-.03,.03);}
float g=fract(52.9829189*fract(dot(gl_FragCoord.xy+fract(tm*7.3)*vec2(47.,17.),vec2(.06711056,.00583715))))+fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.23))+tm*3.1)*43758.5)-1.;float l=Y(o);o+=g*.009*(1.-l*.6);gl_FragColor=vec4(o,1.);}`, { a: V(null), px: V(new THREE.Vector2()), tm: uni.time, sh: V(.5) });
    renderer.toneMapping = THREE.CustomToneMapping; const E = () => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.e1 = E(); this.e2 = E(); this.et = 0;
  }
  size(w, h, q) {
    w = Math.max(2, Math.floor(w)); h = Math.max(2, Math.floor(h)); if (this.key === null) this.fresh = true; const key = [w, h, q.msaa, q.ao, q.bloom, q.ssr].join(); if (key === this.key) return; this.key = key; this.free(); const HF = THREE.HalfFloatType, T = (a, b, o = {}) => new THREE.WebGLRenderTarget(Math.max(2, a | 0), Math.max(2, b | 0), { type: HF, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });
    const dt = q.ao || q.ssr ? new THREE.DepthTexture(w, h, THREE.UnsignedIntType) : null; this.main = T(w, h, { depthBuffer: true, samples: q.msaa, depthTexture: dt }); if (q.ao) this.aoT = T(w / 2, h / 2); if (q.ao) this.ldr = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); if (q.ssr) this.rfT = T(w / 2, h / 2); if (q.bloom) { this.a1 = T(w / 4, h / 4); this.a2 = T(w / 4, h / 4); this.c1 = T(w / 10, h / 10); this.c2 = T(w / 10, h / 10); } this.w = w; this.h = h;
  }
  free() { for (const k of ['main', 'ldr', 'aoT', 'rfT', 'a1', 'a2', 'c1', 'c2']) { this[k]?.depthTexture?.dispose(); this[k]?.dispose(); this[k] = null; } }
  pass(m, t) { this.q.material = m; this.r.setRenderTarget(t); this.r.render(this.sc, this.cam); }
  render(scene, cam, T, q, sp) {
    const r = this.r, sh = r.shadowMap.autoUpdate; r.setRenderTarget(this.main); r.clear(); r.render(scene, cam); r.shadowMap.autoUpdate = false; const u = this.mix.uniforms, w = this.w, h = this.h;
    if (this.aoT) { const a = this.ao.uniforms, t = Math.tan(cam.fov * Math.PI / 360); a.dp.value = this.main.depthTexture; a.px.value.set(1 / w, 1 / h); a.pj.value.set(t * cam.aspect, t, 0, 0); a.n.value = cam.near; a.f.value = cam.far; if (T.night || T.grey) a.sv.value.set(0, 0, 9); else a.sv.value.fromArray(T.A.sun).transformDirection(cam.matrixWorldInverse); this.pass(this.ao, this.aoT); }
    const wetN = this.rfT && (T.wet || this.water); if (wetN) { const a = this.ssr.uniforms, t = Math.tan(cam.fov * Math.PI / 360); a.a.value = this.main.texture; a.dp.value = this.main.depthTexture; a.pj.value.set(t * cam.aspect, t, 0, 0); a.n.value = cam.near; a.f.value = cam.far; a.rn.value = T.grey && T.wet ? 1 : 0; a.vm.value.copy(cam.matrixWorldInverse); a.cw.value.copy(cam.matrixWorld); this.pass(this.ssr, this.rfT); }
    u.rf.value = wetN ? this.rfT.texture : null; u.rk.value = wetN ? 1 : 0; u.rpx.value.set(2 / w, 2 / h); u.cool.value.fromArray(T.cool || [1, 1, 1]); u.warm.value.fromArray(T.warm || [1, 1, 1]);
    { const s = this.sv || (this.sv = new THREE.Vector3()); s.set(...T.sun).normalize().multiplyScalar(500).add(cam.position).applyMatrix4(cam.matrixWorldInverse); const front = -s.z; s.applyMatrix4(cam.projectionMatrix); const out = Math.max(Math.abs(s.x), Math.abs(s.y)); u.sunS.value.set(s.x * .5 + .5, s.y * .5 + .5, this.a1 && T.ray && front > 0 ? T.ray * Math.max(0, 1 - Math.max(0, out - .8) / .9) : 0); u.sunK.value.setRGB(...T.A.sunL).multiplyScalar(1 / Math.max(...T.A.sunL)); }
    if (this.a1) { this.br.uniforms.a.value = this.main.texture; this.br.uniforms.px.value.set(1 / w, 1 / h); this.br.uniforms.th.value = T.night ? .55 : T.lit ? 1.0 : 2.3; this.pass(this.br, this.a1); const B = (s, d, x, y) => { this.bl.uniforms.a.value = s.texture; this.bl.uniforms.d.value.set(x, y); this.pass(this.bl, d); }; B(this.a1, this.a2, 4 / w, 0); B(this.a2, this.a1, 0, 4 / h); B(this.a1, this.c1, 10 / w, 0); B(this.c1, this.c2, 0, 10 / h); B(this.c2, this.c1, 14 / w, 0); B(this.c1, this.c2, 0, 14 / h); if (u.sunS.value.z > .01) { this.gr.uniforms.b1.value = this.a1.texture; this.gr.uniforms.sc.value.set(u.sunS.value.x, u.sunS.value.y); this.pass(this.gr, this.a2); u.gr.value = this.a2.texture; } }
    { const now = uni.time.value, dt = Math.min(.1, Math.abs(now - this.et)), y = this.ey.uniforms; this.et = now; if (this.T !== T) this.fresh = true; this.T = T; y.a.value = this.main.texture; y.p.value = this.e1.texture; y.key.value = .17 * (T.eye || 1) * (T.night ? .30 : T.lv || 1); y.k.value = this.fresh ? 1 : 1 - Math.exp(-dt * 1.5); this.fresh = false; this.pass(this.ey, this.e2); const e = this.e1; this.e1 = this.e2; this.e2 = e; u.ey.value = this.e1.texture; }
    u.a.value = this.main.texture; u.o.value = this.aoT?.texture; u.b1.value = this.a1?.texture; u.b2.value = this.c2?.texture; u.opx.value.set(2 / w, 2 / h); u.ex.value = T.exp; u.lv.value = T.night ? .25 : T.lv || 1; u.bk.value = this.a1 ? T.bl : 0; u.ak.value = this.aoT ? 1 : 0; u.sp.value = q.blur ? sp : 0; u.sat.value = T.sat; this.pass(this.mix, this.ldr || null); if (this.ldr) { const a = this.aa.uniforms; a.a.value = this.ldr.texture; a.px.value.set(1 / w, 1 / h); this.pass(this.aa, null); } r.setRenderTarget(null); r.shadowMap.autoUpdate = sh;
  }
}
// riders and vehicles near the camera that shade the ground from the street lamps (High and Ultra)
export function lampShade(g) { const O = uni.occ.value, c = g.cam.position, L = []; for (const b of g.bikers) if (b.obj.visible) L.push([b.p.x, b.p.y + .75, b.p.z, .62]); for (const v of g.traffic?.list || []) { const m = v.m.position; if (v.m.visible) L.push([m.x, m.y + .7, m.z, Math.min(1.5, v.hw * 1.35)]); } for (const e of L) e[4] = (e[0] - c.x) ** 2 + (e[2] - c.z) ** 2; L.sort((a, b) => a[4] - b[4]); for (let i = 0; i < 5; i++) L[i] && L[i][4] < 2500 ? O[i].fromArray(L[i]) : O[i].set(0, -999, 0, 0); }
// where hooves, soles and tyres meet the ground: small soft dark spots, all in one draw call (High and Ultra)
export class Contact {
  constructor(g) {
    const N = this.N = 260, m = this.m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -10, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, vertexShader: 'varying vec2 v;varying float f;void main(){v=uv*2.-1.;vec4 p=instanceMatrix*vec4(position,1.);f=1.-smoothstep(30.,48.,distance(cameraPosition,p.xyz));gl_Position=projectionMatrix*viewMatrix*p;}', fragmentShader: 'varying vec2 v;varying float f;void main(){float d=dot(v,v);gl_FragColor=vec4(.010,.009,.008,(.70*exp(-d*7.)+.34*exp(-d*2.4))*smoothstep(1.,.75,d)*f);}' }), N); m.frustumCulled = false; m.renderOrder = 3; m.count = 0; this.g = g; this.M = new THREE.Matrix4(); this.V = new THREE.Vector3(); g.scene.add(m);
  }
  spot(x, y, z, a, w, l) { const m = this.m; if (m.count >= this.N) return; const c = this.g.cam.position; if ((x - c.x) ** 2 + (z - c.z) ** 2 > 2300) return; const s = Math.sin(a), k = Math.cos(a), e = m.instanceMatrix.array, o = m.count++ * 16; e[o] = k * w; e[o + 1] = 0; e[o + 2] = -s * w; e[o + 3] = 0; e[o + 4] = 0; e[o + 5] = 1; e[o + 6] = e[o + 7] = 0; e[o + 8] = s * l; e[o + 9] = 0; e[o + 10] = k * l; e[o + 11] = 0; e[o + 12] = x; e[o + 13] = y + .022; e[o + 14] = z; e[o + 15] = 1; }
  update() {
    const g = this.g, m = this.m, V = this.V; m.count = 0;
    for (const b of g.bikers) if (b.obj.visible && !b.air) for (const w of [b.wf, b.wr]) if (w) { w.getWorldPosition(V); this.spot(V.x, V.y - .33, V.z, b.p.a || b.obj.rotation.y, .34, .74); }
    for (const v of g.traffic?.list || []) { const W = v.m.geometry?.userData.wheels; if (!W || !v.m.visible) continue; v.m.updateMatrixWorld(); for (const q of W) { V.set(q[0], 0, q[2]).applyMatrix4(v.m.matrixWorld); this.spot(V.x, V.y, V.z, v.m.rotation.y, .16 + (q[4] || .12) * 1.7, (q[3] || .3) * 2.1); } }
    const H = g.herd; if (H) for (const b of [...H.cows.values(), ...H.list]) if (b.feet && !b.lie && !b.hide) for (const f of b.feet) if (!(f.t > 0) && !f.air) this.spot(f.x, b.pos[1], f.z, b.a, b.K.hoof * 6.6, b.K.hoof * 7.6);
    const C = g.limbs?.m; if (C) for (const k in C) { if (!C[k].row || /rider|police/.test(k) || k.endsWith('3')) continue; const o = C[k], e = o.instanceMatrix.array; for (let i = 0; i < o.count; i++) if (o.row.array[i] < 0) this.spot(e[i * 16 + 12], e[i * 16 + 13], e[i * 16 + 14], Math.atan2(e[i * 16 + 8], e[i * 16 + 10]), .52, .46); }
    m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true;
  }
}
/* ---------- the rider's headlight: a low beam with a cut-off just above the road, dim close to the wheel and bright far out, so the lane is lit evenly ---------- */
export function headlight(q) {
  if (q.small) return new THREE.SpotLight(0xfff0d8, 750, 75, .34, 1, 1.8); const L = new THREE.SpotLight(0xffeed4, 9000, 95, .52, .6, 2), N = 256, D = new Uint16Array(N * N * 4), deg = .52 * 2 * 57.296 / N, sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const h = (x - 127.5) * deg, a = -(y - 127.5) * deg + 1.9, c = a - Math.max(0, Math.min(1.2, h * .12)) * .6, v = (Math.sin(.030) / Math.sin(Math.max(.030, a / 57.296))) ** 2.05 * sm(-1.6, 2.4, c) + .004 * sm(-14, 0, a), k = v * (.62 * Math.exp(-((h / 8) ** 2)) + .38 * Math.exp(-((h / 18) ** 2))) * (.93 + .07 * Math.sin(h * 1.9) * Math.sin(a * 1.3)), i = (y * N + x) * 4; for (let j = 0; j < 4; j++) D[i + j] = THREE.DataUtils.toHalfFloat(j < 3 ? k : 1); }
  const t = new THREE.DataTexture(D, N, N, THREE.RGBAFormat, THREE.HalfFloatType); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; L.map = t; return L;
}
