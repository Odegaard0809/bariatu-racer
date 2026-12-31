// The sky, worked out from real air: Rayleigh scattering, ozone and dust for any sun height, then clouds marched through and lit from the sun.
// It is painted once per race into a picture of the upper hemisphere, so on the road it costs one texture read.
import * as THREE from 'three';
const RG = 6360.65, RT = 6460, BR = [.005802, .013558, .0331], BO = [.00065, .001881, .000085], SSA = [.975, .945, .885], HM = 1.5, G = .74;
const { exp, sqrt, max, min, PI } = Math;
/* ---------- the same air in script, for the colour of the sun, the haze and the exposure ---------- */
const top = (r, mu) => -r * mu + sqrt(max(0, r * r * (mu * mu - 1) + RT * RT));
function depth(r, mu, aod, o) { const L = top(r, mu), N = 14; let a = 0, b = 0, c = 0, p = 0; for (let i = 0; i < N; i++) { const q = ((i + 1) / N) ** 2 * L, t = (p + q) / 2, d = q - p, h = max(0, sqrt(r * r + t * t + 2 * r * mu * t) - RG); p = q; a += exp(-h / 8) * d; b += exp(-h / HM) * d; c += max(0, 1 - Math.abs(h - 25) / 15) * d; } for (let k = 0; k < 3; k++) o[k] = exp(-(BR[k] * a + aod / HM * b + BO[k] * c)); return o; }
export const sunThrough = (y, aod) => depth(RG, y, aod, [0, 0, 0]);
export function skyAt(d, s, aod) {
  const L = top(RG, max(d[1], .004)), N = 18, mu = d[0] * s[0] + d[1] * s[1] + d[2] * s[2], pR = 3 / (16 * PI) * (1 + mu * mu), pM = .85 * hg(mu, G) + .15 * hg(mu, -.25), od = [0, 0, 0], o = [0, 0, 0], T = [0, 0, 0], M = [0, 0, 0]; let p = 0;
  for (let i = 0; i < N; i++) { const q = ((i + 1) / N) ** 2 * L, t = (p + q) / 2, dt = q - p, x = d[0] * t, y = RG + d[1] * t, z = d[2] * t, r = sqrt(x * x + y * y + z * z), h = max(0, r - RG), eR = exp(-h / 8), eM = exp(-h / HM) * aod / HM, eO = max(0, 1 - Math.abs(h - 25) / 15); p = q; depth(r, (x * s[0] + y * s[1] + z * s[2]) / r, aod, T); depth(r, min(1, max(0, s[1]) * .6 + .28), aod, M); for (let k = 0; k < 3; k++) { const sR = BR[k] * eR, sM = eM * SSA[k], e = sR + eM + BO[k] * eO, v = exp(-od[k] - e * dt * .5); od[k] += e * dt; o[k] += v * dt * ((sR * pR + sM * pM) * T[k] + (sR + sM) * MS(s[1]) * (T[k] * .5 + M[k] * .5)); } }
  return o;
}
const hg = (m, g) => (1 - g * g) / (4 * PI * (1 + g * g - 2 * g * m) ** 1.5), MS = y => .074 * min(1, .35 + y * 1.4);
/* ---------- painting it ---------- */
const VS = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
const DIR = `vec3 dirOf(vec2 v){float e=v.y*v.y*1.5707963,a=v.x*6.2831853;return vec3(cos(e)*cos(a),sin(e),cos(e)*sin(a));}
float hg(float m,float g){return (1.-g*g)/(12.566371*pow(1.+g*g-2.*g*m,1.5));}
`;
// how to find a direction in the picture; used by the dome, the reflections and the post chain
export const PANO = `vec2 panoUV(vec3 d){return vec2(atan(d.z,d.x)*.15915494,sqrt(asin(clamp(d.y,0.,1.))*.63661977));}
vec3 pano(sampler2D t,vec3 d){vec2 u=panoUV(d);u.x=fract(u.x);return textureLod(t,vec2(u.x,max(u.y,.004)),0.).rgb;}
`;
const AIR = `varying vec2 v;uniform vec3 sunD;uniform float aod,ms;${DIR}
const float RG=${RG.toFixed(2)},RT=6460.,HM=${HM.toFixed(1)};const vec3 BR=vec3(${BR}),BO=vec3(${BO}),SSA=vec3(${SSA});
float topD(float r,float mu){return -r*mu+sqrt(max(0.,r*r*(mu*mu-1.)+RT*RT));}
vec3 thr(float r,float mu){float L=topD(r,mu),p=0.;vec3 a=vec3(0.);for(int i=0;i<8;i++){float q=(float(i)+1.)/8.;q*=q*L;float t=(p+q)*.5,d=q-p,h=max(0.,sqrt(r*r+t*t+2.*r*mu*t)-RG);p=q;a+=d*vec3(exp(-h/8.),exp(-h/HM),max(0.,1.-abs(h-25.)/15.));}return exp(-(BR*a.x+aod/HM*a.y+BO*a.z));}
void main(){vec3 d=dirOf(v);d.y=max(d.y,.004);d=normalize(d);float L=topD(RG,d.y),mu=dot(d,sunD),pR=.0596831*(1.+mu*mu),pM=.85*hg(mu,${G})+.15*hg(mu,-.25),p=0.;vec3 od=vec3(0.),o=vec3(0.);
for(int i=0;i<18;i++){float q=(float(i)+1.)/18.;q*=q*L;float t=(p+q)*.5,dt=q-p;p=q;vec3 P=vec3(0.,RG,0.)+d*t;float r=length(P),h=max(0.,r-RG),eM=exp(-h/HM)*aod/HM;vec3 sR=BR*exp(-h/8.),sM=eM*SSA,e=sR+eM+BO*max(0.,1.-abs(h-25.)/15.),T=thr(r,dot(P,sunD)/r),M=thr(r,min(1.,max(0.,sunD.y)*.6+.28));vec3 w=exp(-od-e*dt*.5);od+=e*dt;o+=w*dt*((sR*pR+sM*pM)*T+(sR+sM)*ms*(T*.5+M*.5));}
gl_FragColor=vec4(o,1.);}`;
const CLOUD = `varying vec2 v;uniform sampler2D air,nz;uniform vec3 sunD,sunL,ambT,ambB,gT,gH,town;uniform vec3 skg;uniform float cov,cir,grey,night,e0,seed;${DIR}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 u=(i.xy+vec2(37.,17.)*i.z)+f.xy;vec2 r=textureLod(nz,(u+.5)/256.,0.).yx;return mix(r.x,r.y,f.z);}
float n2(vec2 p){return n3(vec3(p,.5));}
float fb2(vec2 p){float a=0.,k=.5;for(int i=0;i<5;i++){a+=n2(p)*k;p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;k*=.5;}return a;}
const float B0=1.15,B1=2.55;
// fair-weather heaps: a patchy field says how much cloud stands over a place, the cloud thins upwards from a level base, and lumps (creased, on top) and shreds (at
// the rim and below) of four sizes are added before the edge is cut, so the outline is torn at every scale. The edge itself is a wide ramp: thin cloud lets the sky through
const mat3 R3=mat3(.36,.48,-.80,-.80,.60,.0,.48,.64,.60);const mat2 R2=mat2(.80,.60,-.60,.80);
float cum(vec3 p,bool fine){float h=(p.y-B0)/(B1-B0);if(h<-.03||h>1.)return 0.;vec2 q=p.xz+seed;q+=(vec2(n2(q*1.3),n2(q*1.3+40.))-.5)*.55;float big=n2(R2*q*.21),c=big*.40+n2(q*.55+31.)*.33+n2(R2*q*1.35+11.)*.27,m=(c-1.+cov)*3.1;if(m<-.12)return 0.;
float f=m-h*mix(1.9,.80,smoothstep(.42,.72,big))-.04;if(f<-.42)return 0.;vec3 s=R3*(p*vec3(1.,1.15,1.)*2.3+seed),s2=R3*s*2.23;float a=n3(s),b=n3(s2+3.),u=smoothstep(.02,.30,h),e=mix(a-.5,abs(a*2.-1.)-.42,u)*.44+mix(b-.5,abs(b*2.-1.)-.42,u)*.30;if(fine){s2=R3*s2*2.29;float k=n3(s2+9.),l=n3(R3*s2*2.29+5.);e+=(mix(k,abs(k*2.-1.)+.08,u*.6)-.5)*.24+(l-.5)*.17;}
f+=e*smoothstep(-.15,.40,m);return smoothstep(0.,.46,f)*smoothstep(-.03,.045,h+(b-.5)*.05);}
void main(){vec3 d=dirOf(v);float y=max(d.y,.004),mu=dot(d,sunD);vec3 sky=texture2D(air,v).rgb*e0*mix(vec3(1.),skg,smoothstep(.0,.30,y));
if(grey>.5){float r=1./(y+.13);vec2 p=d.xz*r;float a=fb2(p*.55+seed),b=fb2(p*1.5+a*1.6+seed*2.),c=fb2(p*vec2(3.1,2.4)+b);float k=a*.55+b*.32+c*.13;vec3 g=mix(gH,gT,1.-exp(-y*3.2));g*=1.+(k-.5)*mix(.9,1.5,smoothstep(.05,.5,y))*smoothstep(.0,.22,y);g+=sunL*.10*pow(max(mu,0.),5.)*(.6+k*.6);gl_FragColor=vec4(g,1.);return;}
sky+=town*exp(-y*9.);vec3 col=sky;
// ice cloud, very high and thin
{float t=8.5/(y+.045);vec2 p=d.xz*t*.10+seed;vec2 w=vec2(fb2(p*.7),fb2(p*.7+19.));vec2 q=mat2(.80,.60,-.60,.80)*(p+w*.55);float k=fb2(q*vec2(.9,3.4))*.5+fb2(q*vec2(2.6,13.)+w*2.)*.3+fb2(q*vec2(9.,34.))*.2;k*=smoothstep(.30,.72,fb2(p*.75+3.)+cir*.28);k=smoothstep(.34,.86,k+cir*.12)*cir;vec3 L=sunL*(hg(mu,.72)*.55+hg(mu,.0)*.95)*1.1+ambT*.55;col=mix(col,L+sky*.35,k*.62*smoothstep(.015,.16,y));}
// heaped cloud: walk the ray through the layer, and from each point a short way towards the sun
if(cov>.01){float a=6360.*y,t0=-a+sqrt(a*a+12720.*B0),t1=-a+sqrt(a*a+12720.*B1);t1=min(t1,t0+15.);if(t0<95.){float cs=(t1-t0)/STEPS.,st=cs*.36,t=t0+cs*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*1.,T=1.,td=0.,tw=0.;int in_=0;vec3 acc=vec3(0.);float p0=hg(mu,.80)*.62+hg(mu,.12)*.38,p1=hg(mu,.42)*.62+hg(mu,.05)*.38,p2=.0796;
// long strides through clear air, short ones inside a cloud
for(int i=0;i<STEPS*3;i++){if(t>t1)break;vec3 P=d*t;P.y=y*t+t*t*(1.-y*y)/12720.;if(in_==0){if(cum(P,false)<.002){t+=cs;continue;}in_=7;t=max(t-cs,t0);continue;}float D=cum(P,true);t+=st;if(D<.004){in_--;continue;}in_=7;float o=0.,s=.045;vec3 Q=P;for(int k=0;k<5;k++){Q+=sunD*s;o+=cum(Q,k<2)*s;s*=1.75;}o*=20.;float h=(P.y-B0)/(B1-B0);float pw=1.-.55*exp(-D*4.);
vec3 L=sunL*(exp(-o)*p0*1.5*pw+exp(-o*.30)*p1*1.0+exp(-o*.08)*p2*.38)*1.90+mix(ambB,ambT,smoothstep(-.05,.5,h))*mix(.26,.95,smoothstep(0.,.60,h));float e=D*(6.+20.*D),tr=exp(-e*st);acc+=T*(1.-tr)*L;td+=T*(1.-tr)*t;tw+=T*(1.-tr);T*=tr;if(T<.012)break;}
if(tw>.001){float far=1.-exp(-td/tw/26.);vec3 c=acc/tw;c=mix(c,sky,far*.92);float A=(1.-T)*smoothstep(95.,52.,t0);col=mix(col,c,A);}}}
gl_FragColor=vec4(min(col,vec3(24.)),1.);}`;
// the walk starts at a different depth in every pixel, which turns steps into grain; this rounds the grain off and leaves smooth edges
const SOFT = `varying vec2 v;uniform sampler2D a;uniform vec2 px;void main(){vec3 c=vec3(0.);float w=0.;for(int y=-2;y<3;y++)for(int x=-2;x<3;x++){float g=exp(-float(x*x+y*y)*.34);vec2 u=v+vec2(x,y)*px;c+=texture2D(a,vec2(fract(u.x),clamp(u.y,px.y*.5,1.-px.y*.5))).rgb*g;w+=g;}gl_FragColor=vec4(c/w,1.);}`;
let noise = null;
function noiseTex() { if (noise) return noise; const N = 256, a = new Uint8Array(N * N), D = new Uint8Array(N * N * 4); let s = 1234567; for (let i = 0; i < a.length; i++) { s = Math.imul(s ^ s >>> 15, 1 | s); s = s + 0x6D2B79F5 | 0; a[i] = (s ^ s >>> 14) >>> 24; } for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const k = (y * N + x) * 4; D[k] = a[y * N + x]; D[k + 1] = a[((y + 17) % N) * N + (x + 37) % N]; } noise = new THREE.DataTexture(D, N, N); noise.wrapS = noise.wrapT = THREE.RepeatWrapping; noise.magFilter = noise.minFilter = THREE.LinearFilter; noise.needsUpdate = true; return noise; }
const V3 = a => new THREE.Vector3(...a);
// p: everything about this hour (see TIMES and Sky in light.js). Returns the render target; the caller disposes it.
export function paintSky(r, p, w, h, steps) {
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), o = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping }, M = (f, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: f, uniforms: Object.fromEntries(Object.entries(u).map(([k, x]) => [k, { value: x }])), depthTest: false, depthWrite: false, toneMapped: false }); quad.frustumCulled = false; sc.add(quad);
  const A = new THREE.WebGLRenderTarget(256, 128, o), P = new THREE.WebGLRenderTarget(w, h, o), was = r.getRenderTarget(), ac = r.autoClear, m1 = M(AIR, { sunD: V3(p.sun), aod: p.aod, ms: MS(p.sun[1]) }), m2 = M(CLOUD.replaceAll('STEPS', steps), { air: A.texture, nz: noiseTex(), sunD: V3(p.sun), sunL: V3(p.sunL), ambT: V3(p.ambT), ambB: V3(p.ambB), gT: V3(p.gT), gH: V3(p.gH), town: V3(p.town), skg: V3(p.skg || [1, 1, 1]), cov: p.cov, cir: p.cir, grey: p.grey, night: p.night, e0: p.e0, seed: p.seed });
  r.autoClear = false; quad.material = m1; r.setRenderTarget(A); r.render(sc, cam); quad.material = m2; const Q = P.clone(), m3 = M(SOFT, { a: Q.texture, px: new THREE.Vector2(1 / w, 1 / h) });
  // in strips, so that no single job is long enough to upset a slow graphics chip
  const n = 8; for (let i = 0; i < n; i++) { Q.scissorTest = true; Q.scissor.set(0, Math.floor(h * i / n), w, Math.ceil(h / n)); r.setRenderTarget(Q); r.render(sc, cam); r.getContext().flush(); } quad.material = m3; r.setRenderTarget(P); r.render(sc, cam); Q.dispose(); m3.dispose();
  r.autoClear = ac; r.setRenderTarget(was); A.dispose(); m1.dispose(); m2.dispose(); quad.geometry.dispose(); return P;
}
