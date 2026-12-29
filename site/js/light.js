// Sun, sky, haze and exposure for each time of day, plus the post-processing chain.
import * as THREE from 'three';
import { uni } from './surface.js';
const c = h => new THREE.Color(h);
// x is east and z is south, so the sun is where it really stands over Ranchi (23.4 N) at that hour
export const TIMES = {
  morning: { n: 'Morning', hi: 'सुबह', sun: [.80, .30, .42], sc: 0xffc78a, si: 3.5, top: 0x6388ae, hz: 0xe9d6b8, haze: 0xdccdb6, dist: 620, k: .97, exp: 1.0, cl: .42, env: .8, sat: 1.02, bl: .16 },
  day: { n: 'Afternoon', hi: 'दोपहर', sun: [-.42, .74, .52], sc: 0xffeed4, si: 4.3, top: 0x3f74a6, hz: 0xccd3d2, haze: 0xc2cac8, dist: 1350, k: .94, exp: 1.12, cl: .5, env: .92, sat: 1.0, bl: .10 },
  evening: { n: 'Evening', hi: 'शाम', sun: [-.88, .20, .30], sc: 0xff9a52, si: 3.3, top: 0x55688e, hz: 0xecb68a, haze: 0xd7a883, dist: 640, k: .97, exp: 1.08, cl: .5, env: .75, sat: 1.06, bl: .22 },
  night: { n: 'Night', hi: 'रात', sun: [.35, .62, .5], sc: 0x9db0dc, si: .62, top: 0x0a1020, hz: 0x2c3040, haze: 0x1b2030, dist: 420, k: .97, exp: 1.35, cl: .55, env: 1.5, sat: .98, bl: .42, night: 1 },
  overcast: { n: 'Overcast', hi: 'बादल', sun: [-.35, .85, .4], sc: 0xe8eef2, si: 1.0, top: 0x8798a4, hz: 0xc6ced1, haze: 0xb8c1c5, dist: 620, k: .98, exp: 1.0, cl: .12, env: 1.35, sat: .9, bl: .08, grey: 1 },
  rain: { n: 'Light rain', hi: 'हल्की बारिश', sun: [-.35, .85, .4], sc: 0xd6e0e6, si: .7, top: 0x6b7c88, hz: 0xa9b4b9, haze: 0x9aa6ab, dist: 300, k: .99, exp: 1.04, cl: .05, env: 1.25, sat: .86, bl: .12, grey: 1, wet: 1 },
};
const SKYF = `varying vec3 d;uniform vec3 top,hz,sunC,sunD;uniform float t,night,cl,grey,lo;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float a=0.,k=.5;for(int i=0;i<6;i++){a+=ns(p)*k;p=mat2(1.6,1.2,-1.2,1.6)*p;k*=.5;}return a;}
void main(){vec3 v=normalize(d);float y=v.y,s=max(dot(v,sunD),0.);vec3 c=mix(hz,top,1.-exp(-max(y,0.)*3.6));c=mix(c,hz*1.04,exp(-abs(y)*13.)*.55);
if(night<.5){float mie=pow(s,8.)*.20+pow(s,64.)*.35;c+=sunC*mie*(1.-grey*.9);if(lo<.5)c+=sunC*smoothstep(.99975,.99995,s)*26.*(1.-grey);}
if(y>.0){vec2 p=v.xz/(y+.11);float q=fb(p*.62+t*.0035),w=fb(p*1.9-t*.002+q);float den=mix(q,w,.36);float k=smoothstep(cl,cl+.30,den)*smoothstep(.0,.16,y);float up=fb(p*.62+sunD.xz*.16+t*.0035);float li=clamp(.62+(q-up)*2.6,.18,1.);vec3 lit=mix(hz*.62+top*.12,vec3(1.)*.92+sunC*.16,li);if(night>.5)lit=mix(vec3(.03,.035,.05),vec3(.10,.11,.15),li);if(grey>.5)lit=mix(top*.75,hz*1.08,li);c=mix(c,lit,k*mix(.88,.8,grey));
if(night>.5&&lo<.5){vec2 g=floor(v.xz/(y+.4)*260.);float st=step(.9972,h(g));c+=st*vec3(.8,.85,1.)*.55*smoothstep(.08,.4,y)*(1.-k);c+=vec3(1.,.97,.88)*1.6*smoothstep(.99965,.9998,s)+vec3(.12,.14,.2)*pow(s,60.);}}
if(y<0.)c=mix(c,hz*mix(.42,.7,grey)*vec3(1.,.93,.84),smoothstep(0.,-.08,y)*lo);
gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
export class Sky {
  constructor(renderer, T, far) {
    this.T = T; const u = () => ({ top: { value: c(T.top) }, hz: { value: c(T.hz) }, sunC: { value: c(T.sc) }, sunD: { value: this.dir }, t: uni.time, night: { value: T.night ? 1 : 0 }, cl: { value: T.cl }, grey: { value: T.grey ? 1 : 0 }, lo: { value: 0 } }); this.dir = new THREE.Vector3(...T.sun).normalize(); const mk = lo => { const q = u(); q.lo.value = lo; return new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: q, vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=p.xyww;}', fragmentShader: SKYF }); };
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(100, 40, 20), mk(0)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 50;
    const sc = new THREE.Scene(), dome = new THREE.Mesh(this.mesh.geometry, mk(1)); dome.material.toneMapped = false; sc.add(dome); const pm = new THREE.PMREMGenerator(renderer), tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; this.env = pm.fromScene(sc, .012, .1, 200).texture; renderer.toneMapping = tm; this.pm = pm;
    uni.haze.value.set(T.haze); uni.sunC.value.set(T.sc).multiplyScalar(T.night ? .05 : T.grey ? .15 : 1); uni.sunD.value.copy(this.dir); uni.hz.value.set(T.dist, T.k, 18, 0); uni.night.value = T.night ? 1 : 0; uni.wet.value = T.wet ? 1 : 0; uni.wind.value = T.wet ? 1.8 : 1;
  }
  dispose() { this.env.dispose(); this.pm.dispose(); this.mesh.geometry.dispose(); }
}
/* ---------- post-processing: ambient occlusion, bloom, speed blur, filmic grade ---------- */
const VS = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
export class Post {
  constructor(renderer) {
    this.r = renderer; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.sc = new THREE.Scene(); this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.sc.add(this.q); const M = (f, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false }), V = x => ({ value: x });
    this.ao = M(`varying vec2 v;uniform sampler2D dp;uniform vec2 px;uniform vec4 pj;uniform float n,f;float z(vec2 u){float d=texture2D(dp,u).r*2.-1.;return 2.*n*f/(f+n-d*(f-n));}vec3 P(vec2 u){u=(floor(u/px)+.5)*px;float q=z(u);return vec3((u*2.-1.)*pj.xy*q,-q);}
void main(){float q=z(v);if(q>150.){gl_FragColor=vec4(1.,q,0.,1.);return;}vec3 p=P(v);vec2 e=px;vec3 a=P(v+vec2(e.x,0.))-p,b=p-P(v-vec2(e.x,0.)),c=P(v+vec2(0.,e.y))-p,d=p-P(v-vec2(0.,e.y));vec3 nn=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));float R=1.35,rs=R/q/pj.y*.5,ph=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832,o=0.;rs=min(rs,.12);
for(int i=0;i<10;i++){float t=(float(i)+.6)/10.,g=ph+float(i)*2.39996;vec2 u=v+vec2(cos(g),sin(g))*vec2(pj.y/pj.x,1.)*rs*t;if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)continue;vec3 w=P(u)-p;float l=length(w);o+=max(dot(w,nn)/(l+.001)-.10-.0015*q,0.)*smoothstep(R*1.6,R*.2,l);}
gl_FragColor=vec4(1.-clamp(o/10.*2.7,0.,.85)*smoothstep(150.,60.,q),q,0.,1.);}`, { dp: V(null), px: V(new THREE.Vector2()), pj: V(new THREE.Vector4()), n: V(.1), f: V(1000) });
    this.br = M('varying vec2 v;uniform sampler2D a;uniform vec2 px;uniform float th;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.);vec3 q=min(texture2D(a,v+o*px).rgb,vec3(14.));c+=q;}c*=.25;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(th,th*2.2,l),1.);}', { a: V(null), px: V(new THREE.Vector2()), th: V(1.1) });
    this.bl = M('varying vec2 v;uniform sampler2D a;uniform vec2 d;void main(){vec3 c=texture2D(a,v).rgb*.227;c+=(texture2D(a,v+d*1.385).rgb+texture2D(a,v-d*1.385).rgb)*.316;c+=(texture2D(a,v+d*3.23).rgb+texture2D(a,v-d*3.23).rgb)*.0703;gl_FragColor=vec4(c,1.);}', { a: V(null), d: V(new THREE.Vector2()) });
    this.mix = M(`varying vec2 v;uniform sampler2D a,o,b1,b2;uniform vec2 px,opx;uniform float ex,bk,ak,sp,sat,wet,tm;uniform vec3 tint;
vec3 aces(vec3 c){c*=ex/.6;const mat3 I=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777),O=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);c=I*c;c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081);return clamp(O*c,0.,1.);}
void main(){vec2 e=v-vec2(.5,.52);float r2=dot(e,e);vec3 c=texture2D(a,v).rgb;if(sp>.01){float k=smoothstep(.12,.42,r2)*sp*.022;float w=1.;for(int i=1;i<6;i++){float g=float(i)/5.;c+=texture2D(a,v-e*k*g).rgb;w+=1.;}c/=w;}
if(ak>.01){float s=0.,w=0.;vec2 q0=texture2D(o,v).rg;for(int y=-2;y<2;y++)for(int x=-2;x<2;x++){vec2 q=texture2D(o,v+(vec2(x,y)+.5)*opx).rg;float g=exp(-abs(q.y-q0.y)/(q0.y*.04+.05));s+=q.r*g;w+=g;}c*=mix(1.,w>.01?s/w:1.,ak);}
if(bk>.001)c+=(texture2D(b1,v).rgb*.55+texture2D(b2,v).rgb*.75)*bk;c=aces(c);
float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,sat);c=mix(c*c*(3.-2.*c),c,.72);c*=tint;c*=1.-r2*.42;
c=mix(c*12.92,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c));c+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;gl_FragColor=vec4(c,1.);}`, { a: V(null), o: V(null), b1: V(null), b2: V(null), px: V(new THREE.Vector2()), opx: V(new THREE.Vector2()), ex: V(1), bk: V(.1), ak: V(1), sp: V(0), sat: V(1), wet: V(0), tm: V(0), tint: V(new THREE.Vector3(1, 1, 1)) });
  }
  size(w, h, q) {
    w = Math.max(2, Math.floor(w)); h = Math.max(2, Math.floor(h)); const key = [w, h, q.msaa, q.ao, q.bloom].join(); if (key === this.key) return; this.key = key; this.free(); const HF = THREE.HalfFloatType, T = (a, b, o = {}) => new THREE.WebGLRenderTarget(Math.max(2, a | 0), Math.max(2, b | 0), { type: HF, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });
    const dt = q.ao ? new THREE.DepthTexture(w, h, THREE.UnsignedIntType) : null; this.main = T(w, h, { depthBuffer: true, samples: q.msaa, depthTexture: dt }); if (q.ao) this.aoT = T(w / 2, h / 2, { minFilter: THREE.NearestFilter, magFilter: THREE.LinearFilter }); if (q.bloom) { this.a1 = T(w / 4, h / 4); this.a2 = T(w / 4, h / 4); this.c1 = T(w / 10, h / 10); this.c2 = T(w / 10, h / 10); } this.w = w; this.h = h;
  }
  free() { for (const k of ['main', 'aoT', 'a1', 'a2', 'c1', 'c2']) { this[k]?.depthTexture?.dispose(); this[k]?.dispose(); this[k] = null; } }
  pass(m, t) { this.q.material = m; this.r.setRenderTarget(t); this.r.render(this.sc, this.cam); }
  render(scene, cam, T, q, sp) {
    const r = this.r, sh = r.shadowMap.autoUpdate; r.setRenderTarget(this.main); r.clear(); r.render(scene, cam); r.shadowMap.autoUpdate = false; const u = this.mix.uniforms, w = this.w, h = this.h;
    if (this.aoT) { const a = this.ao.uniforms, t = Math.tan(cam.fov * Math.PI / 360); a.dp.value = this.main.depthTexture; a.px.value.set(1 / w, 1 / h); a.pj.value.set(t * cam.aspect, t, 0, 0); a.n.value = cam.near; a.f.value = cam.far; this.pass(this.ao, this.aoT); }
    if (this.a1) { this.br.uniforms.a.value = this.main.texture; this.br.uniforms.px.value.set(1 / w, 1 / h); this.br.uniforms.th.value = T.night ? .75 : 1.15; this.pass(this.br, this.a1); const B = (s, d, x, y) => { this.bl.uniforms.a.value = s.texture; this.bl.uniforms.d.value.set(x, y); this.pass(this.bl, d); }; B(this.a1, this.a2, 4 / w, 0); B(this.a2, this.a1, 0, 4 / h); B(this.a1, this.c1, 10 / w, 0); B(this.c1, this.c2, 0, 10 / h); B(this.c2, this.c1, 14 / w, 0); B(this.c1, this.c2, 0, 14 / h); }
    u.a.value = this.main.texture; u.o.value = this.aoT?.texture; u.b1.value = this.a1?.texture; u.b2.value = this.c2?.texture; u.opx.value.set(2 / w, 2 / h); u.ex.value = T.exp; u.bk.value = this.a1 ? T.bl : 0; u.ak.value = this.aoT ? 1 : 0; u.sp.value = q.blur ? sp : 0; u.sat.value = T.sat; this.pass(this.mix, null); r.setRenderTarget(null); r.shadowMap.autoUpdate = sh;
  }
}
