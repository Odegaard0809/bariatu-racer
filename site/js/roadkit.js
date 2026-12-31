// Streets close up: the baked surface textures, the kerb, footpath, drain, shoulder and median mesh with its shader, and street furniture from road.bin.
import * as THREE from 'three';
import { HEAD, FOG, FOGH, LAMPF, S, bind, baked, hour, SHOPF } from './surface.js';
import { pixels, mesh } from './assets.js';
import { UV } from './atlas.js';
import { mouthAt, openAt, trim } from './roadarms.js';
/* ---------- surface textures: one array of 8 tiling layers ---------- */
// 0 asphalt 1.4 m, 2 zigzag pavers 2.7 m, 3 chequered tiles 2.4 m, 4 concrete 2 m, 5 soil 2 m: normal x, normal y, tone, height
// 1 marks 6 m: crack, alligator, oil drips, flaking; 6 four soft noises; 7 litter
const sets = {}; let tex = null, low = '';
export async function loadRoad(small) {
  low = small ? '_1' : '';
  const k = small ? 's' : 'h'; if (sets[k]) { tex = sets[k]; return; } for (const o in sets) { sets[o].dispose(); delete sets[o]; }
  const N = small ? 512 : 1024, n2 = N * N, D = new Uint8Array(n2 * 4 * 8), g = {}, nap = () => new Promise(r => setTimeout(r, 0));
  await Promise.all(['as_h', 'as_a', 'ck', 'al', 'oil', 'flake', 'pv_h', 'pv_a', 'tl_h', 'tl_a', 'co_h', 'co_a', 'so_h', 'so_a', 'lit', 'm0', 'm1', 'm2', 'm3'].map(async f => { const p = await pixels('road_' + f + '.webp', N), a = g[f] = new Uint8Array(n2); for (let i = 0; i < n2; i++) a[i] = p[i * 4]; }));
  const rel = (l, h, a, mm, tile) => { const s = mm / 255 / (tile * 1000 / N) * .5 * 127, o = l * n2 * 4, m = N - 1; for (let y = 0; y < N; y++) { const u = (y - 1 & m) * N, d = (y + 1 & m) * N, r = y * N; for (let x = 0; x < N; x++) { const i = r + x, q = o + i * 4, e = 127.5 - (h[r + (x + 1 & m)] - h[r + (x - 1 & m)]) * s, f = 127.5 - (h[d + x] - h[u + x]) * s; D[q] = e < 0 ? 0 : e > 255 ? 255 : e; D[q + 1] = f < 0 ? 0 : f > 255 ? 255 : f; D[q + 2] = a[i]; D[q + 3] = h[i]; } } };
  rel(0, g.as_h, g.as_a, 3.4, 1.4); await nap(); rel(2, g.pv_h, g.pv_a, 6, 2.7); await nap(); rel(3, g.tl_h, g.tl_a, 5, 2.4); await nap(); rel(4, g.co_h, g.co_a, 4, 2); await nap(); rel(5, g.so_h, g.so_a, 11, 2); await nap();
  const four = (l, ...c) => { const o = l * n2 * 4; for (let i = 0; i < n2; i++) for (let j = 0; j < 4; j++) D[o + i * 4 + j] = c[j] ? c[j][i] : 0; }; four(1, g.ck, g.al, g.oil, g.flake); four(6, g.m0, g.m1, g.m2, g.m3); four(7, g.lit);
  const t = new THREE.DataArrayTexture(D, N, N, 8); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = small ? 4 : 12; t.needsUpdate = true; t.onUpdate = () => { t.image.data = null; }; sets[k] = tex = t;
  // the same surfaces for everything else made of concrete, asphalt or pavers (side roads, plinths, poles): layers 1, 2 and 4 of surface.js
  if (!baked.done) baked.fill = (put, M) => { const f = N / M, at = (a, x, y) => { let v = 0; for (let j = 0; j < f; j++) for (let i = 0; i < f; i++) v += a[(y * f + j) * N + x * f + i]; return v / f / f; }; for (const [l, h, a] of [[1, g.co_h, g.co_a], [2, g.as_h, g.as_a], [4, g.pv_h, g.pv_a]]) put(l, (i, x, y) => [l === 1 ? 125 + (at(a, x, y) - 122) * .55 : at(a, x, y) * .98, Math.max(0, g.m0[(y * f) * N + x * f] * 1.6 - 90), at(h, x, y), 128]); baked.fill = null; };
}
/* ---------- shader pieces shared by the road and its edges ---------- */
export const RT = '#define ROADBEAM\nuniform highp sampler2DArray rTex;\n';
export const useRoad = sh => { sh.uniforms.rTex = { value: tex }; };
export const LAMPS = (small, w, side) => `\n#ifdef NIGHT\n{vec3 wN=normalize((vec4(normal,0.)*viewMatrix).xyz),wV=normalize(cameraPosition-vWP);float y0=floor(vR.y/40.)*40.;for(int i=${small ? '0;i<2' : '-1;i<3'};i++){float ly=y0+float(i)*40.;float lx=${side};${w}reflectedLight.directDiffuse+=lampAt(vec3(w.x,8.4,w.y),wN,wV,roughnessFactor,diffuseColor.rgb)*${small ? '' : '((i==0||i==1)&&length(vViewPosition)<32.?occl(vec3(w.x,8.4,w.y)):1.)*'}uNight*330.`;
/* ---------- kerb stones, footpath, drain, shoulder, median: one mesh per 120 m ---------- */
// aV = kind (0 zigzag pavers, 1 tiles, 2 kerb stone, 3 soil, 4 cast concrete, 5 median fill, 6 drain water, 7 mouth of a side road, 8 pothole), paint (0 none, 1 black, 2 white, 3 yellow; grass share for soil), a random number, occlusion
export function edgeMaterial(small, par = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, side: THREE.DoubleSide, ...par });
  m.onBeforeCompile = sh => {
    bind(sh, small); useRoad(sh);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aV;attribute vec4 aX;attribute vec2 aT;attribute vec4 aH;varying vec4 vH;flat varying vec3 vK;varying vec2 vR;flat varying vec2 vT;varying vec2 vL;varying vec3 vWP,vWN,vDP;flat varying float vS;varying float vAO;').replace('#include <project_vertex>', '#include <project_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;vWN=normal;vDP=vWP;vS=0.;vAO=aV.w/255.;vK=vec3(aV.xy,aV.z/255.);vR=aX.xy;vL=aX.zw;vT=aT;vH=aH;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n#define MIRROR\n' + HEAD + LAMPF + SHOPF + FOGH + RT + `flat varying vec3 vK;varying vec2 vR;flat varying vec2 vT;varying vec2 vL;varying vec4 vH;float rr,hm,mirr;vec2 nx;vec3 tU,tV;
// depth of a pothole at p: ragged outline, steep broken wall, uneven floor
float pit(vec2 p){float e=1.-length(p)/(vH.z*(.98+.80*(textureLod(rTex,vec3(p*.30/max(vH.z,.4)+vH.w*7.,6.),4.4).z-.5)));return .062*smoothstep(0.,.20,e)*(.72+.28*smoothstep(.2,.8,e));}`)
      .replace('#include <color_fragment>', `
int kd=int(vK.x+.5);float dist=length(vViewPosition),df=1.-smoothstep(25.,80.,dist);float U=vR.x,Y=vR.y;vec2 q=vec2(U,Y);
vec4 n1=texture(rTex,vec3(vWP.xz*.033,6.)),n2=texture(rTex,vec3(vWP.xz*.21+.3,6.));n2=(n2-.5)*1.6+.5;${small ? '' : 'vec4 n3=texture(rTex,vec3(q*1.3+vK.z,6.)),ns=(texture(rTex,vec3(vWP.xz*.17+.6,6.),3.5)-.5)*2.+.5;'}
{vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);vec2 ux=dFdx(vR),uy=dFdy(vR);float dt=ux.x*uy.y-ux.y*uy.x;dt=abs(dt)<1e-10?1e-10:dt;tU=normalize((dx*uy.y-dy*ux.y)/dt+1e-9);tV=normalize((dy*ux.x-dx*uy.x)/dt+1e-9);}
float ly=kd==0?2.:kd==1?3.:kd==3||kd==5||kd>=7?5.:4.,sc=kd==0?.37:kd==1?.4167:.5;vec4 a=texture(rTex,vec3(q*sc+(kd==2||kd==4?vec2(vK.z*7.):vec2(0.)),ly));${small ? 'vec4 so=a,n3=a.wzwz,ns=n1.zwxy*.6+n2.wzyx*.4;' : 'vec4 so=kd==0||kd==1?texture(rTex,vec3(q*.5,5.)):a;'}nx=(a.xy*2.-1.)*df;hm=0.;rr=.9;mirr=0.;
vec3 lat=mix(vec3(.285,.170,.105),vec3(.265,.205,.150),clamp(n1.x*1.5-.25+(n2.y-.5)*.5,0.,1.)),dust=vec3(.300,.232,.170),c;float wet=0.;
if(kd<2){ // footpath: grey blocks with bands or whole stretches of faded red; some sunk, some gone
float zone=h21(vec2(floor(Y/64.),vL.x>0.?3.:9.));vec3 grey=vec3(.232,.222,.203),red=vec3(.245,.122,.088);float band=step(abs(U-1.95),.45)*step(.35,zone);c=mix(grey,red,kd==0?max(step(.72,zone),band):(h21(floor(vec2(U,Y)/.3)+1.)>.5?step(.55,zone):0.))*mix(.66,1.26,n1.y)*mix(.80,1.16,n2.x);
float bl=kd==0?h21(floor(vec2(U/.1125,Y/.225))):h21(floor(vec2(U,Y)/.3)+31.);if(kd==1)c*=mix(.80,1.16,bl);c*=.25+a.b*1.5;nx*=.72;
float gone=smoothstep(.93,.97,ns.z+(n3.x-.5)*.10+(n1.w-.5)*.30)*smoothstep(.12,.5,U)*smoothstep(3.7,3.2,U);float sunk=smoothstep(.55,1.,ns.w+(n1.z-.5)*.4);hm-=sunk*.012*df;c*=1.-.14*sunk;
float grime=smoothstep(.45,.85,n2.y)*.35+.25*smoothstep(.9,.0,U)+.30*smoothstep(3.0,3.7,U);c*=1.-.45*grime*n3.y*1.4;c=mix(c,vec3(.10,.035,.022),.5*smoothstep(.80,.86,n3.z*.6+n2.x*.45)*step(.35,h21(floor(vWP.xz*.7))));
float sd=clamp((.52+.55*(n2.x-.5)+.5*smoothstep(.55,.05,U)+.35*smoothstep(2.9,3.6,U))-a.a*.80,0.,1.);sd=max(smoothstep(-.12,.55,sd)*.80,gone);vec3 sg=mix(dust,lat,.35+.4*gone)*(.55+so.b*.95)*mix(1.,.72,1.-smoothstep(.0,.5,gone)*0.-gone);sg*=mix(.86,1.,gone);c=mix(c,sg,sd);nx=mix(nx,(so.xy*2.-1.)*df,sd);hm-=smoothstep(.86,1.,ns.z+(n1.w-.5)*.30)*.008*df;rr=mix(.86,.97,sd);
float lt=${small ? '0.' : 'texture(rTex,vec3(q*vec2(.31,.33),7.)).r'}*step(ns.x*.9+n3.x*.2,.24+.26*smoothstep(1.,.1,U)+.28*smoothstep(2.8,3.6,U));if(lt>.10)c=mix(c,lt>.68?vec3(.46,.44,.40)*lt:mix(vec3(.085,.052,.028),vec3(.26,.185,.085),lt*1.7),smoothstep(.10,.16,lt)*df);
}else if(kd==2||kd==4){ // cast concrete: kerb stones a metre long, parapets, drain walls
c=vec3(.345,.325,.290)*mix(.78,1.14,vK.z)*mix(.82,1.12,n2.x)*a.b*2.;float jy=abs(fract(Y+.5)-.5);float fl=${small ? 'n2.z*.5+.28' : 'texture(rTex,vec3(q*vec2(.62,.42)+vK.z*3.,1.)).a'};float edge=smoothstep(.05,.0,abs(U-.155))*.30*float(kd==2)+smoothstep(.05,.0,jy)*.16*float(kd==2);
if(vK.y>.5){vec3 pc=vK.y<1.5?vec3(.040,.039,.037):vK.y<2.5?vec3(.56,.545,.50):vec3(.43,.290,.065);float w=.05+.25*smoothstep(8.,60.,dist);float p=smoothstep(-w,w,fl-.30-edge-(n1.z-.42)*.75+(a.a-.5)*.2);c=mix(c,pc*mix(.78,1.05,a.b*1.2)*mix(.80,1.05,n2.y),p*.93);nx*=1.-.45*p;rr=mix(.9,.72,p);}
if(kd==2){float j=smoothstep(.014+.010*n3.x,.004,jy);c*=1.-.82*j*df;hm-=.01*j*df;float low=smoothstep(.16,.0,U+(n3.x-.5)*.10);c=mix(c,dust*(.45+a.b*.8),low*.75);c*=1.-.30*smoothstep(.03,.0,U);float top=smoothstep(.15,.21,U);c=mix(c,dust*(.6+a.b*.8),top*(.22+.5*n2.z));}
else{float st=smoothstep(.52,.78,${small ? 'n2.y' : 'texture(rTex,vec3(Y*1.7,U*.12+vK.z,6.)).z'});c*=1.-.42*st;c=mix(c,c*vec3(.50,.52,.40),smoothstep(.55,.8,n2.w)*.6);}
}else if(kd==6){c=vec3(.030,.032,.024)*mix(.6,1.5,n2.x);float tr=texture(rTex,vec3(q*vec2(.5,.33),7.)).r;c=mix(c,vec3(.32,.30,.27)*tr,smoothstep(.1,.2,tr)*df);float sl=smoothstep(.50,.62,n2.z);c=mix(c,vec3(.075,.060,.042)*a.b*2.,sl);nx*=sl*.5;rr=mix(.10,.9,sl);
}else if(kd==8){ // pothole: looked into along the view ray, lit by the sun over its broken lip
vec2 p=vH.xy;vec3 v=normalize(vViewPosition),nv=normalize(cross(tU,tV));if(dot(nv,v)<0.)nv=-nv;vec2 st=-vec2(dot(v,tU),dot(v,tV))/max(dot(v,nv),.14)*.0085;float z=0.,d0=pit(p),rd=length(p)/vH.z;vec2 p0=p;
if(d0>.002){for(int i=0;i<8;i++){if(z>=pit(p))break;p+=st;z+=.0085;}float d=pit(p),fl=smoothstep(.030,.052,d);vec4 g=textureGrad(rTex,vec3((p+vH.w*9.)*.62,5.),dFdx(p0)*.62,dFdy(p0)*.62),w=textureGrad(rTex,vec3((p+z)*.714,0.),dFdx(p0)*.714,dFdy(p0)*.714);
vec2 gr=vec2(pit(p+vec2(.02,0.))-pit(p-vec2(.02,0.)),pit(p+vec2(0.,.02))-pit(p-vec2(0.,.02)))/.04;c=mix(vec3(.085,.081,.079)*(.4+w.b*1.2),mix(vec3(.20,.165,.13),lat,.45)*(.05+g.b*1.35),fl);nx=(mix(w.xy,g.xy,fl)*2.-1.)*1.2*df+gr*.9;
vec3 sl=(viewMatrix*vec4(sunDir,0.)).xyz;vec2 sp=vec2(dot(sl,tU),dot(sl,tV))/max(dot(sl,nv),.15);float sh=0.;for(int i=1;i<4;i++){float t=d*float(i)*.30;sh=max(sh,smoothstep(.0,.012,d-t-pit(p+sp*t)));}c*=(1.-.55*sh)*mix(1.,.62,smoothstep(.0,.05,d)*(1.-fl*.6));rr=mix(.88,.97,fl);
if(uWet>.3&&fl>.5){c*=.45;nx=vec2(0.);rr=.05;mirr=.9;}}
else{float gv=smoothstep(.70,.80,a.a+(n3.x-.5)*.35)*smoothstep(1.75,1.0,rd+(n3.y-.5)*.8),lp=smoothstep(.10,.02,rd-1.+(n3.x-.5)*.3)*.0;if(max(gv,lp)<.5)discard;c=mix(vec3(.17,.15,.13),lat,.3)*(.2+a.b*1.4);rr=.95;}
}else{ // shoulder: trodden laterite, grit, a little dry grass away from the wheels
float off=max(0.,abs(vL.x)-vL.y);float gs=kd==3?vK.y/3.:0.;c=mix(lat,vec3(.262,.196,.138),kd==5?.5:smoothstep(1.,7.,off)*.8)*mix(.80,1.16,n1.y)*mix(.82,1.16,n2.x)*(.35+a.b*1.3);if(kd==7)c=mix(c,vec3(.155,.142,.126)*(.4+a.b*1.2),.6);
float tread=kd==3?smoothstep(.55,.0,abs(off-1.5-(n1.w-.5)*2.)):0.;c=mix(c,dust*(.55+a.b),tread*.55);nx*=1.-.6*tread;
float gm=smoothstep(.50,.66,n2.w*.55+n3.y*.55+gs*.22-.08-tread*.3)*(kd==5?.75:smoothstep(.3,1.6,off)*(.25+gs));${small ? 'c=mix(c,mix(vec3(.215,.180,.085),vec3(.105,.125,.045),n2.z)*(.45+n3.w),gm*.8);' : `c=mix(c,mix(vec3(.200,.165,.085),vec3(.105,.125,.045),n2.z)*(.45+n3.w),gm*.42*smoothstep(.30,.62,n2.x));// gravel, broken brick and bare trodden earth instead of an even mat of straw\nc*=.74+.52*smoothstep(.25,.75,n2.y*.6+n1.z*.4);{vec2 g=q*7.,gi=floor(g),gf=fract(g)-.5;float gr=h21(gi+3.1),gz=.10+.26*gr*gr,gd2=length((gf-(vec2(gr,h21(gi+8.7))-.5)*.4)*vec2(1.,.8+.5*gr))/gz,on=step(.62,fract(gr*17.)+.45*(n2.w-.5))*smoothstep(26.,9.,dist);float st=on*smoothstep(1.,.80,gd2);vec3 sc=mix(vec3(.21,.185,.16),mix(vec3(.36,.33,.28),vec3(.25,.11,.065),step(.78,fract(gr*41.))),fract(gr*29.));c*=1.-.45*on*smoothstep(1.55,1.,gd2)*(1.-st);c=mix(c,sc*(.75+.5*n3.y),st);hm+=st*.02*sqrt(max(0.,1.-gd2*gd2));}`}hm+=(n2.y-.5)*.05*df+gm*n3.w*.03*df;
float lt=${small ? '0.' : 'texture(rTex,vec3(q*.33,7.)).r'}*step(ns.x*.9+n3.x*.2,.36);if(lt>.10)c=mix(c,lt>.68?vec3(.46,.44,.40)*lt:mix(vec3(.085,.052,.028),vec3(.26,.185,.085),lt*1.7),smoothstep(.10,.16,lt)*df);rr=.97;}
c*=mix(.32,1.,vAO);
if(uWet>.01&&kd!=8){float up=step(.6,abs(normalize(vWN).y));wet=uWet*(kd==3||kd==5||kd==7?.8:.62+.3*n2.y);float pd=up*smoothstep(.58,.72,ns.x*.6+n1.x*.45+(uWet-1.)*.15-(kd<2?a.a*.04:0.));c*=1.-.44*wet;rr=mix(rr,kd<2?.30:.48,wet*(.4+.6*n2.y));if(pd>0.){c=mix(c,c*.6,pd);rr=mix(rr,.05,pd);nx*=1.-pd;hm*=1.-pd;}mirr=max(up*wet*.35,pd);}
diffuseColor.rgb=c;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(rr,.05,1.);').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*uNight*vec3(.018,.015,.014);')
      .replace('#include <normal_fragment_maps>', 'normal=normalize(normal+tU*nx.x+tV*nx.y);' + (small ? '' : 'if(df>.01)normal=bumpN(-vViewPosition,normal,hm,1.);'))
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + LAMPS(small, 'vec2 fw=normalize(vT),rt=vec2(-fw.y,fw.x);float dx=lx-vL.x,ds=ly-vR.y;vec2 w=rt*dx+fw*ds;', '(mod(ly/40.,2.)>.5?1.:-1.)*(vL.y-1.)') + ';}reflectedLight.directDiffuse+=diffuseColor.rgb*shopAt(vR.y,vL.x,vL.y)*uNight*max(dot(normal,normalize(viewMatrix[1].xyz)),.3);}\n#endif\n#ifdef WET\nreflectedLight.indirectSpecular*=mix(1.,.42,mirr);\n#endif')
      .replace('#include <fog_fragment>', FOG);
  };
  m.customProgramCacheKey = () => 'edge' + (small ? 's' : '') + hour.key; return m;
}
// growing vertex store in the format of edgeMaterial
class Edge {
  constructor(n = 6000) { this.n = 0; this.cap = n; this.p = new Float32Array(n * 3); this.x = new Float32Array(n * 4); this.t = new Float32Array(n * 2); this.v = new Uint8Array(n * 4); this.i = []; this.tx = 0; this.tz = -1; }
  grow() { this.cap *= 2; for (const [k, s, T] of [['p', 3, Float32Array], ['x', 4, Float32Array], ['t', 2, Float32Array], ['v', 4, Uint8Array]]) { const a = new T(this.cap * s); a.set(this[k]); this[k] = a; } }
  vert(p, u, s, x, w, kind, paint, rnd, ao) { if (this.n >= this.cap) this.grow(); const i = this.n++; this.p.set(p, i * 3); this.x[i * 4] = u; this.x[i * 4 + 1] = s; this.x[i * 4 + 2] = x; this.x[i * 4 + 3] = w; this.t[i * 2] = this.tx; this.t[i * 2 + 1] = this.tz; this.v[i * 4] = kind; this.v[i * 4 + 1] = paint; this.v[i * 4 + 2] = rnd * 255; this.v[i * 4 + 3] = ao * 255; return i; }
  // a, b at the near end, c, d at the far end; b and c lie further out. flip for the left side
  quad(a, b, c, d, u0, u1, s0, s1, x0, x1, w, kind, paint, rnd, ao0, ao1, flip) { const i = this.vert(a, u0, s0, x0, w, kind, paint, rnd, ao0); this.vert(b, u1, s0, x1, w, kind, paint, rnd, ao1); this.vert(c, u1, s1, x1, w, kind, paint, rnd, ao1); this.vert(d, u0, s1, x0, w, kind, paint, rnd, ao0); flip ? this.i.push(i, i + 2, i + 1, i, i + 3, i + 2) : this.i.push(i, i + 1, i + 2, i, i + 2, i + 3); }
  geometry() { const g = new THREE.BufferGeometry(), n = this.n; g.setAttribute('position', new THREE.BufferAttribute(this.p.slice(0, n * 3), 3)); g.setIndex(n > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.i), 1) : new THREE.BufferAttribute(new Uint16Array(this.i), 1)); g.computeVertexNormals(); const N = g.attributes.normal.array, a = new Int8Array(n * 4); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) a[i * 4 + k] = Math.round(N[i * 3 + k] * 127); g.setAttribute('normal', new THREE.BufferAttribute(a, 4, true)); g.setAttribute('aX', new THREE.BufferAttribute(this.x.slice(0, n * 4), 4)); g.setAttribute('aT', new THREE.BufferAttribute(this.t.slice(0, n * 2), 2)); g.setAttribute('aV', new THREE.BufferAttribute(this.v.slice(0, n * 4), 4)); g.computeBoundingSphere(); if (!globalThis.__keepGeo) for (const k of [...Object.values(g.attributes), g.index]) k.onUpload(function () { this.array = null; }); return g; }
}
export const hs = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7 + 7.3) * 43758.5453; return s - Math.floor(s); };
export const PAVED = /market|mixed|station|mela/, DRAIN = /residential|govt|campus|military|industry|park/, GREEN = { fields: 3, forest: 3, green: 3, lake: 2, village: 2, open: 2, park: 2, airfield: 2, campus: 1, govt: 1, dhaba: 1 };
// what stands along one side at s: 'p' footpath, 'b' bridge, 's' bare shoulder
export function sideAt(w, s, k) { const t = w.track, i = Math.min(t.n - 1, Math.round(s / 2)), nm = k < 0 ? t.zone(s).L : t.zone(s).R; return t.y(s) - w.base[i] > .5 ? 'b' : PAVED.test(nm) ? 'p' : 's'; }
// where the side drain runs: inner lip, or 0 where there is none
export function drainAt(w, s, k) { const ty = sideAt(w, s, k), nm = k < 0 ? w.track.zone(s).L : w.track.zone(s).R; return w.def.hwy || w.isBridge(s) || w.arms.some(a => a.side === k && !a.up && Math.abs(a.s - s) < 45) && mouthAt(w, Math.floor(s / 2) * 2, k) ? 0 : ty === 'p' ? 3.70 : ty === 's' && DRAIN.test(nm) ? 4.24 : 0; }
export const PH = .155;
export function edges(w, s0, s1) {
  const t = w.track, E = new Edge(9000), P = {}, hwy = !!w.def.hwy;
  // one cross-section: list of [offset from the road edge, height above the road or null for the ground]
  const pt = (s, k, off, h) => { t.pos(s, k * (t.w(s) + off), P); return [P.x, P.y + h, P.z]; };
  const strip = (s, k, L) => { const a = s, b = s + 2, wa = t.w(a), wb = t.w(b); let pa = null, pb = null, u = 0, ph0 = 0; for (const [off, h, kind, paint = 0, ao = 1, foot = 0] of L) { const q = z => { if (h === null || h === 'low') { t.pos(z, k * (t.w(z) + off), P); return [P.x, w.ground(P.x, P.z) - (h ? .80 : .15), P.z]; } return pt(z, k, off + (foot ? 0 : 0), typeof h === 'function' ? h(z) : h); }, A = q(a), B = q(b); if (pa) { const du = Math.hypot(A[0] - pa.p[0], A[1] - pa.p[1], A[2] - pa.p[2]); E.quad(pa.p, A, B, pb.p, u, u + du, a, b, k * (wa + pa.off), k * (wa + off), wa, kind, paint, hs(Math.floor(a / 2) + off * 13, k), pa.ao, ao, k < 0); u += du; } pa = { p: A, off, ao }; pb = { p: B }; } };
  for (let s = s0; s < Math.min(t.len, s1); s += 2) {
    const i = Math.round(s / 2), z = t.zone(s); t.pos(s + 1, 0, P); { const a = P.a; E.tx = -Math.sin(a); E.tz = -Math.cos(a); }
    for (const k of [-1, 1]) {
      const ty = sideAt(w, s, k), nm = k < 0 ? z.L : z.R, arm = ty !== 'b' && mouthAt(w, s, k), und = (o, m) => z2 => m + (hs(Math.floor(z2 / 6) * 6 + o * 9, k) * (1 - z2 % 6 / 6) + hs(Math.floor(z2 / 6) * 6 + 6 + o * 9, k) * (z2 % 6 / 6) - .5) * .05, dr = drainAt(w, s, k);
      if (ty === 'b') { const open = w.base && t.y(s) - w.base[Math.min(t.n - 1, i)] > 2.6 && w.decks.some(d => d.open && s >= d.a && s <= d.b), out = open ? z2 => -1.3 : null; const pc = Math.floor(s / 6) & 1 ? 2 : 0; strip(s, k, [[0, -.02, 2], [0, .20, 2, Math.floor(s / 2) & 1 ? 1 : 3, .9], [.03, .22, 2], [.16, .22, 2], [1.1, .215, 4, 0, .8], [1.1, .40, 4, 0, .75], [1.12, 1.02, 4, pc, .95], [1.09, 1.05, 4], [1.09, 1.17, 4, pc], [1.33, 1.17, 4, 0], [1.33, 1.05, 4], [1.30, .9, 4, 0, 1], [1.31, out, 4]].map((v, j, a) => v)); continue; }
      if (arm) continue; // laid by roadarms.js
      const tail = (o, h) => [[o, h, 3, GREEN[nm] || 0], [o + 2.6, null, 3, GREEN[nm] || 0], [(ty === 'p' ? 3.7 : 4.2) + 7, null, 3, GREEN[nm] || 0], [(ty === 'p' ? 3.7 : 4.2) + 9.4, 'low', 3, GREEN[nm] || 0]]; // the last row dives under the open land, whose coarse mesh lies up to a third of a metre lower here
      const ditch = (o, h) => low ? [[o + .09, h, 4], [o + .10, h - .50, 4, 0, .22], [o + .55, h - .52, 6, 0, .30], [o + .62, h, 4]] : [[o + .09, h + .012, 4], [o + .09, h - .10, 4, 0, .75], [o + .10, h - .50, 4, 0, .22], [o + .55, h - .52, 6, 0, .30], [o + .56, h - .10, 4, 0, .75], [o + .56, h + .012, 4], [o + .66, h + .010, 4]];
      if (ty === 'p') {
        const tile = hs(Math.floor(s / 64), k + 5) > .55 ? 1 : 0; strip(s, k, [[.14, PH - .012, tile], ...(low ? [] : [[1.3, und(1.3, PH), tile], [2.6, und(2.6, PH), tile]]), [3.70, PH, tile], ...(dr ? ditch(3.70, PH) : [[4.36, PH - .02, 3]]), ...tail(4.40, PH - .03)]);
        for (let j = 0; j < 2; j++) { // two kerb stones, each a little out of line
          const a = s + j, b = a + 1, h = hs(a, k * 3), r = hs(a, k * 7 + 1); if (h < .022) { strip2(a, b, k); continue; } const dy = (r - .5) * .022, dx = (hs(a, k + 11) - .5) * .014, tl = (hs(a, k + 17) - .5) * .014, bro = h > .955 ? .05 + .05 * r : 0, bk = r > .5, T0 = PH + dy - tl - (bk ? bro : 0), T1 = PH + dy + tl - (bk ? 0 : bro), par = Math.floor(a) & 1, col = hs(Math.floor(a / 200), k + 2) > .42 ? (par ? 1 : 3) : (par ? 1 : 2), old = hs(Math.floor(a / 40), k + 23) > .82 ? 0 : col, wa = t.w(a), wb = t.w(b);
          const F = [[0 + dx, -.03, 0], [.008 + dx, -.022, 1], [.030 + dx, 0, 1], [.150 + dx, .002, 1]]; let u = 0; for (let q = 0; q < 3; q++) { const [o0, h0, m0] = F[q], [o1, h1, m1] = F[q + 1], y = (m, h1, T) => m ? T + h1 : h1, A = pt(a, k, o0, y(m0, h0, T0)), B = pt(a, k, o1, y(m1, h1, T0)), C = pt(b, k, o1, y(m1, h1, T1)), D = pt(b, k, o0, y(m0, h0, T1)), du = q === 0 ? .155 : q === 1 ? .032 : .12; E.quad(A, B, C, D, u, u + du, a, b, k * (wa + o0), k * (wa + o1), wa, 2, q < 2 ? old : 0, r, q ? 1 : .72, 1, k < 0); u += du; }
          if (!low) for (const [e, T, n] of [[a, T0, 1], [b, T1, 0]]) E.quad(pt(e, k, dx, 0), pt(e, k, .15, 0), pt(e, k, .15, T), pt(e, k, .008 + dx, T - .015), .05, .06, e + .3, e + .31, k * wa, k * wa, wa, 2, 0, r, .5, .8, n ? k < 0 : k > 0);
        }
      } else { const e = z2 => -.012, dk = dr || 0; strip(s, k, [[0, e, 3, 0, .9], [.35, und(.35, .012), 3], [1.5, und(1.5, .02), 3, 1], [3.0, und(3, .05), 3, GREEN[nm] || 0], ...(dk ? [[4.24, .03, 3, 1], ...ditch(4.24, .035), ...tail(4.94, .03)] : [[4.2, und(4.2, .03), 3, GREEN[nm] || 0], [6.6, null, 3, GREEN[nm] || 0], [11.2, null, 3, GREEN[nm] || 0], [13.6, 'low', 3, GREEN[nm] || 0]])]); }
    }
    // median: precast kerbs with fill between, only where the old one stood
    const i4 = Math.round(Math.floor(s / 4) * 4 / 2), med = t.M[i4]; if (med && med < 1 && t.M[Math.min(t.n - 1, i4 + 2)] > 0) {
      const wm = t.w(s); for (let j = 0; j < 2; j++) { const a = s + j, b = a + 1; let lt = [];
        for (const k of [-1, 1]) { const r = hs(a, k * 5 + 60), h = hs(a, k * 9 + 61), dy = (r - .5) * .024, dx = (h - .5) * .014, tl = (hs(a, k + 67) - .5) * .014, bro = h > .95 ? .07 : 0, T0 = .335 + dy - tl - (r > .5 ? bro : 0), T1 = .335 + dy + tl - (r > .5 ? 0 : bro), paint = hs(Math.floor(a / 30), k + 71) > .9 ? 0 : (a & 1) ? 1 : 3, X = [[.325 + dx, -.02, 0], [.302 + dx, -.025, 1], [.275 + dx, 0, 1], [.185, 0, 1], [.185, -.05, 1]], at = (z2, o, y) => { t.pos(z2, k * o, P); return [P.x, P.y + y, P.z]; }; let u = 0;
          for (let q = 0; q < (low ? 3 : 4); q++) { const [o0, h0, m0] = X[q], [o1, h1, m1] = X[q + 1], y = (m, h, T) => m ? T + h : h, du = [.16, .035, .09, .05][q]; E.quad(at(a, o0, y(m0, h0, T0)), at(a, o1, y(m1, h1, T0)), at(b, o1, y(m1, h1, T1)), at(b, o0, y(m0, h0, T1)), u * 1, u + du, a, b, k * o0, k * o1, wm, 2, q < 2 ? paint : 0, r, q ? 1 : .7, 1, k > 0); u += du; } }
        const cr = z2 => .30 + .03 * hs(z2, 5), at = (z2, o, y) => { t.pos(z2, o, P); return [P.x, P.y + y, P.z]; }; E.quad(at(a, -.19, .285), at(a, 0, cr(a)), at(b, 0, cr(b)), at(b, -.19, .285), 0, .19, a, b, -.19, 0, wm, 5, 1, .5, .8, 1, false); E.quad(at(a, 0, cr(a)), at(a, .19, .285), at(b, .19, .285), at(b, 0, cr(b)), .19, .38, a, b, 0, .19, wm, 5, 1, .5, 1, .8, false); }
      // ends of the median: a rounded nose
      for (const [z2, d] of [[s, -1], [s + 2, 1]]) { const j = Math.round(Math.floor((z2 + d) / 4) * 4 / 2), on = t.M[clampi(j, t.n)] > 0 && t.M[clampi(j, t.n)] < 1 && t.M[clampi(j + 2, t.n)] > 0; if (on) continue; const at = (dz, o, y) => { t.pos(z2 + d * dz, o, P); return [P.x, P.y + y, P.z]; }, n = 8; for (let e = 0; e < n; e++) { const f = e / n * Math.PI, g = (e + 1) / n * Math.PI, R = .325, A = [Math.sin(f) * R, Math.cos(f) * R], B = [Math.sin(g) * R, Math.cos(g) * R], pc = e & 1 ? 1 : 3; E.quad(at(A[0], A[1], -.02), at(A[0] * .94, A[1] * .94, .33), at(B[0] * .94, B[1] * .94, .33), at(B[0], B[1], -.02), 0, .16, z2 + e * .13 + .2, z2 + e * .13 + .33, 0, 0, wm, 2, pc, .5, .7, 1, d < 0); E.quad(at(A[0] * .94, A[1] * .94, .33), at(0, 0, .335), at(0, 0, .335), at(B[0] * .94, B[1] * .94, .33), .2, .4, z2 + .2, z2 + .33, 0, 0, wm, 4, 0, .5, 1, 1, d < 0); } }
    }
  }
  for (const a of w.arms) if (a.s >= s0 && a.s < s1) trim(w, a, E, low);
  return E.geometry();
  function strip2(a, b, k) { const wa = t.w(a); E.quad(pt(a, k, .02, -.02), pt(a, k, .17, PH - .02), pt(b, k, .17, PH - .02), pt(b, k, .02, -.02), 0, .2, a, b, k * wa, k * wa, wa, 3, 0, .5, .6, .9, k < 0); }
}
const clampi = (j, n) => Math.max(0, Math.min(n - 1, j));
// how close each half of the road is to a stop line ahead of its traffic (0..1), and what the edge is: 0 kerb, .5 side road, 1 bare soil
export function roadMarks(w, s) { const f = d => d < -1 || d > 46 ? 0 : d < 2 ? 1 : 1 - (d - 2) / 44; let L = 0, R = 0; for (const c of w.sites) { L = Math.max(L, f(c.s - c.off - s)); R = Math.max(R, f(s - c.s - c.off)); } for (const c of w.chowks) if (!c.up) { L = Math.max(L, .55 * f(c.s - 10 - s)); R = Math.max(R, .55 * f(s - c.s - 10)); } for (const b of w.breakers) { L = Math.max(L, .8 * f(b - 2 - s)); R = Math.max(R, .8 * f(s - b - 2)); } const e = k => openAt(w, s, k) || (sideAt(w, s, k) === 's' ? 1 : 0); return [L, R, e(-1), e(1)]; }
/* ---------- models from road.bin set into a Builder ---------- */
const lin = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
export function stamp(b, name, x = 0, y = 0, z = 0, rot = 0, sc = 1, tint = 0xffffff) {
  const g = mesh('road', name), P = g.attributes.position.array, N = g.attributes.normal.array, C = g.attributes.color.array, A = g.attributes.aS.array, I = g.index.array, n = P.length / 3, c = Math.cos(rot), s = Math.sin(rot), t = UV.white, u = (t[0] + t[2]) / 2, v = (t[1] + t[3]) / 2, T = lin(tint), k = [0, 0, 0], m0 = b.mt; b.grow(n); const o = b.n;
  const [sx, sy, sz] = Array.isArray(sc) ? sc : [sc, sc, sc]; for (let i = 0; i < n; i++) { const j = i * 3, px = P[j] * sx, pz = P[j + 2] * sz, nx = N[j] / sx, nz = N[j + 2] / sz; k[0] = C[j] * T[0]; k[1] = C[j + 1] * T[1]; k[2] = C[j + 2] * T[2]; b.mt = A[i]; b.v(x + px * c + pz * s, y + P[j + 1] * sy, z - px * s + pz * c, nx * c + nz * s, N[j + 1] / sy, -nx * s + nz * c, u, v, k); }
  for (let i = 0; i < I.length; i++) b.i.push(o + I[i]); b.mt = m0;
}
/* ---------- small repeated pieces drawn into the street blocks ---------- */
const RUST = [0x5a3524, 0x6b3f28, 0x4a2d20, 0x7a4a2c], COAT = [[0x6f7c66, 0x5f6d59], [0xa08f58, 0x8d7d4c], [0x7d8488, 0x6d7478], [0x4f6b78, 0x455f6b]];
// welded bar railing on the median, one 4 m panel: square posts on base plates, two rails, thin bars; some bent, some gone
export function railing(b, s, len, p, small) {
  const m0 = b.mt, y0 = .30, yt = 1.12, c = COAT[Math.floor(hs(Math.floor(s / 180), 81) * 4)], old = hs(s, 82), Y = z => -z / len * p, col = k => hs(s * 3.1 + k, 83) > .72 ? RUST[Math.floor(hs(s + k, 84) * 4)] : c[k & 1]; if (old > .975) return; b.mat(S.METAL);
  for (const z of [-.02, -len / 2]) { const l = (hs(s, z + 85) - .5) * .05; b.box(0, y0 + Y(z), z, .16, .025, .16, RUST[1]); b.tube([0, y0 + Y(z), z], [l, y0 + .22 + Y(z), z], .032, RUST[Math.floor(hs(s, 86) * 4)], .032, 4); b.tube([l * .3, y0 + .20 + Y(z), z], [l, yt + .05 + Y(z), z], .031, c[0], .031, 4); b.box(l, yt + .05 + Y(z), z, .062, .012, .062, c[1]); }
  const sag = hs(s, 87) > .93 ? .07 : 0; for (const [y, r] of [[y0 + .14, .017], [yt - .02, .021]]) { b.tube([0, y, 0], [sag, y + p / 2 - sag * .4, -len / 2], r, c[0], r, 4); b.tube([sag, y + p / 2 - sag * .4, -len / 2], [0, y + p, -len], r, c[0], r, 4); }
  const st = small ? .40 : .135, n = Math.floor(len / st); for (let i = 1; i < n; i++) { const z = -i * st, h = hs(s * 7.3 + i, 88); if (h < .035 || Math.abs(z + len / 2) < .05) continue; const be = h > .95 ? (h - .97) * 5 : 0, g = sag * (1 - Math.abs(-z / len * 2 - 1)); b.tube([g + be, y0 + .14 + Y(z), z], [g, yt - .02 + Y(z), z + be], .0085, col(i), .0085, 3); }
  b.mat(m0);
}
// concrete slabs over the side drain, 4 m at a time: uneven, some broken, some missing over black water
export function drainCovers(w, b, s, k) {
  const t = w.track, P = {}, m0 = b.mt; b.mat(S.CONCRETE); const busy = PAVED.test(k < 0 ? t.zone(s).L : t.zone(s).R); for (let u = 0; u < 4; u += .8) { const c = s + u + .4, o = drainAt(w, c, k); if (!o || drainAt(w, c - .5, k) !== o || drainAt(w, c + .5, k) !== o) continue; const h = hs(c * 3.7, k * 13 + 5); if (busy ? h < .07 : h > (hs(Math.floor(c / 24), k + 31) > .5 ? .92 : .22)) continue; t.pos(c, k * (t.w(c) + o + .32), P); const r = hs(c, k + 37), g = .28 + r * .16, tl = (r - .5) * .03, rl = (hs(c, k + 41) - .5) * .035, y = P.y + (o < 4 ? .155 : .035) - .034, sh = h > .90 && busy ? .55 : 1, L = .385 * sh, W = .30, H = .065, q = P.a, cs = Math.cos(q), sn = Math.sin(q), V = (x, yy, z) => [P.x + x * cs + z * sn, yy + x * rl + z * tl, P.z - x * sn + z * cs], C = Math.round(118 + g * 62), col = C << 16 | (C - 6) << 8 | (C - 18), a = V(-W, y, L), e = V(W, y, L), f = V(W, y, -L), d = V(-W, y, -L), up = p => [p[0], p[1] + H, p[2]]; b.at(0, 0, 0); b.quad(up(a), up(e), up(f), up(d), col); b.quad(a, e, up(e), up(a), col, 'white', .6); if (!low) b.quad(f, d, up(d), up(f), col, 'white', .6); if (!low) b.quad(e, f, up(f), up(e), col, 'white', .6); b.quad(d, a, up(a), up(d), col, 'white', .6); }
  b.mat(m0);
}
// overhead lines from one pole to the next: bare conductors on the pins, a twisted low-tension bundle, slack telecom cable, drops to the houses
export function wires(w, b, s, k, L = 36) {
  const t = w.track, m0 = b.mt, P = {}, O = (z, o) => { t.pos(z, k * (t.w(z) + 3.2) + o, P); return [P.x, P.y + .1, P.z]; }; b.at(0, 0, 0); b.mat(S.RUBBER);
  const run = (o, h, o2, h2, sag, r, col, n = 8) => { if (low) { n = 4; if (r < .0095) return; } const a = O(s, o), c = O(s + L, o2); let p = null; for (let i = 0; i <= n; i++) { const v = i / n, q = [a[0] + (c[0] - a[0]) * v, a[1] + h + (c[1] + h2 - a[1] - h) * v - 4 * v * (1 - v) * sag * L / 36, a[2] + (c[2] - a[2]) * v]; if (p) b.tube(p, q, r, col, r, 3); p = q; } };
  for (const [j, o] of [-.86, -.42, .42, .86].entries()) run(o, 7.80, o, 7.80, .50 + .22 * hs(s, j + k * 3), .0095, 0x4a4c4e, 7); for (const [j, o] of [-.66, .52].entries()) run(o, 7.02, o, 7.02, .7 + .3 * hs(s, j + 40), .0095, 0x4a4c4e, 7);
  run(.17, 5.86, .17, 5.86, .85 + .3 * hs(s, 44), .024, 0x1c1c1d); run(-.12, 5.3 + .2 * hs(s, 45), -.12, 5.3 + .2 * hs(s + L, 45), 1.0 + .5 * hs(s, 46), .012, 0x1a1a1b); if (hs(s, 47) > .35) run(-.10, 5.05, -.13, 5.15, 1.3 + .5 * hs(s, 48), .009, 0x202428);
  for (let j = 0; j < 3; j++) if (hs(s, 50 + j) > .35) { const a = O(s, .15 * k), z = s + (hs(s, 53 + j) - .5) * 15, c = O(z, k * 1.42), h = 3.9 + 1.9 * hs(s, 56 + j), sg = .25 + .5 * hs(s, 59 + j); let p = null; for (let i = 0; i <= 5; i++) { const v = i / 5, q = [a[0] + (c[0] - a[0]) * v, a[1] + 5.7 + (c[1] + h - a[1] - 5.7) * v - 4 * v * (1 - v) * sg, a[2] + (c[2] - a[2]) * v]; if (p) b.tube(p, q, .008, 0x1c1c1d, .008, 3); p = q; } }
  b.mat(m0);
}
const at2 = b => hs(Math.round(b.ox * 10), Math.round(b.oz * 10));
export function pole(b, side = 0) { const h = at2(b), r = side * Math.PI / 2, d = h > .72 ? .105 : .125; stamp(b, (h > .72 ? 'pole_b' : 'pole_a') + low, 0, 0, 0, r); const o = b.rot, f = Math.floor(h * 97); b.at(b.ox, b.oy, b.oz, o + r); b.sign(0, 1.28 + h * .3, -d - .004 + .235, .21, .29, 'poster' + f % 8, 0xb9b2a4); if (h > .3) { const q = o + r + Math.PI; b.at(b.ox, b.oy, b.oz, q); b.sign(.0, 1.18, d - .002, .2, .27, 'poster' + (f * 3 + 1) % 8, 0xaaa294); } b.at(b.ox, b.oy, b.oz, o); }
export function lamp(b, h, two) { stamp(b, 'lamp_mast' + low, 0, 0, 0, 0, [1, h / 8, 1]); for (const s of two ? [1, -1] : [1]) { stamp(b, 'lamp_arm' + low, 0, h, 0, s > 0 ? 0 : Math.PI); b.quad([s * 2.06 - .24, h + .546, -.10], [s * 2.06 + .24, h + .546, -.10], [s * 2.06 + .24, h + .546, .10], [s * 2.06 - .24, h + .546, .10], 0xd8d6cc, 'lampW'); } }
export function sigPole(b, far, H) { const m0 = b.mt; b.mat(S.METAL); stamp(b, far ? 'sig_mast_far' : 'sig_mast_near'); stamp(b, far ? 'sig_head' : 'sig_head_s', H[0], H[1], 0, 0, [H[2], H[2], 1]);
  if (far) { const [x, y, k] = H, c = 0x8d9091; b.tube([0, 6.25, 0], [x + .5, 6.6, 0], .075, c, .055, 8); b.tube([0, 5.3, 0], [1.5, 6.33, 0], .035, c, .035, 6); b.tube([0, 6.18, 0], [0, 6.32, 0], .13, 0x7c8081, .13, 8); for (const e of [-.16, .16]) b.tube([x + e, y + 1.15 * k, .08], [x + e, 6.55, 0], .016, c, .016, 5); b.box(x + .72 * k, y + .32 * k, .13, .66, .62, .16, 0x17181a); b.box(x + .72 * k, y + .32 * k + .62, .20, .70, .025, .30, 0x141516); b.box(x + .36 * k, y + .55 * k, .12, .3, .06, .05, 0x8b8f92); b.tube([x + .3, y + .9 * k, .02], [x + .1, 6.5, -.05], .012, 0x1a1a1b, .012, 4); }
  else { b.box(0, 1.75, .1, .3, .62, .15, 0x161719); for (const y of [2.2, 1.92]) { b.box(0, y + .095, .24, .23, .014, .14, 0x141516); for (const e of [-.11, .11]) b.box(e, y - .06, .225, .012, .16, .11, 0x141516); } b.box(0, 1.28, .115, .16, .24, .10, 0x8a7a34); } b.mat(m0); }
export function busStop(b) { stamp(b, 'stop'); b.quad([-2.38, .66, -1.255], [-.06, .66, -1.255], [-.06, 2.27, -1.255], [-2.38, 2.27, -1.255], 0xd6d2c8, 'board7', 1, true); b.quad([.06, .66, -1.255], [2.38, .66, -1.255], [2.38, 2.27, -1.255], [.06, 2.27, -1.255], 0xd6d2c8, 'board6', 1, true); const m = b.mt; b.mat(S.METAL); b.box(0, 2.86, .60, 3.5, .60, .05, 0x2c4550); b.sign(0, 2.90, .63, 3.4, .52, 'm_stop'); b.mat(m); }
// sheet-metal board on two angle posts: folded edge, stiffeners and bolts behind, concrete feet
export function board2(b, tex, w, h, y, col = 0x868a8f) {
  const m = b.mt; b.mat(S.METAL); for (const s of [-1, 1]) { const x = s * w * .36, l = (at2(b) - .5) * .03; b.tube([x, -.05, -.09], [x, .35, -.09], .045, 0x6a4632, .042, 8); b.tube([x, .3, -.09], [x + l, y + h + .03, -.09], .042, col, .042, 8); b.mat(S.CONCRETE); b.cyl(x, -.05, -.09, .19, .14, .13, 8, 0x8b857a); b.mat(S.METAL); }
  b.box(0, y - .035, -.03, w + .07, h + .07, .026, 0x7f8486); for (const q of [.14, .5, .86]) b.box(0, y + h * q - .02, -.062, w * .96, .04, .035, 0x6c7072); for (const [u, v, a, e] of [[0, y - .045, w + .10, .022], [0, y + h + .023, w + .10, .022]]) b.box(u, v, -.012, a, e, .05, 0x8c9092); for (const s of [-1, 1]) b.box(s * (w / 2 + .039), y - .03, -.012, .022, h + .06, .05, 0x8c9092);
  b.sign(0, y, .012, w, h, tex); b.mat(m);
}
// potholes of one street block, drawn as flat patches whose shader looks down into them. aH = position from the middle, radius, seed
export function holes(w, L) {
  const t = w.track, E = new Edge(L.length * 36), H = [], P = {}; for (const [s, x, R] of L) { const n = 4, K = R * 1.75, W = t.w(s), sd = hs(s, x); t.pos(s, x, P); E.tx = -Math.sin(P.a); E.tz = -Math.cos(P.a); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => [(a / n * 2 - 1) * K, (b / n * 2 - 1) * K]), V = c.map(([a, b]) => { t.pos(s + b, x + a, P); H.push(a, b, R, sd); return [P.x, P.y + .012, P.z]; }); E.quad(...V, x + c[0][0], x + c[1][0], s + c[0][1], s + c[2][1], x + c[0][0], x + c[1][0], W, 8, 0, sd, 1, 1, false); } }
  const g = E.geometry(); g.setAttribute('aH', new THREE.BufferAttribute(new Float32Array(H), 4)); return g;
}
