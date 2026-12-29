// Asphalt and open ground. Both are standard PBR materials whose colour, grain and wear are worked out per pixel.
import * as THREE from 'three';
import { HEAD, FOG, FOGH, LAMPF, bind } from './surface.js';
// road uv = metres (across, along); vertex colour r = half width / 20, g = painted median, b = wear (0 fresh highway .. 1 broken lane)
export function roadMaterial(lanes, small) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
  m.onBeforeCompile = sh => {
    bind(sh, small);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aS;varying vec3 vWP,vWN,vDP;flat varying float vS;varying float vAO;varying vec2 vR;varying vec3 vK;').replace('#include <project_vertex>', '#include <project_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;vWN=vec3(0.,1.,0.);vDP=vWP;vS=0.;vAO=1.;vR=uv;vK=color.rgb;').replace('#include <uv_vertex>', '');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n#define MIRROR\n' + HEAD + LAMPF + FOGH + `varying vec2 vR;varying vec3 vK;const float LN=${lanes.toFixed(1)};float rr,hh,puddle,mirr;float line(float x,float w){float a=fwidth(x)*.8+.008;return smoothstep(w+a,w-a,abs(x));}`)
      .replace('#include <color_fragment>', `
float W=vK.r*20.,wear=vK.b,X=vR.x,Y=vR.y,ax=abs(X),df=1.-smoothstep(24.,80.,length(vViewPosition));
vec4 a1=texture(dTex,vec3(vR*.42,2.)),a2=texture(dTex,vec3(vR*.047+.3,0.)),a3=texture(dTex,vec3(vR*vec2(.11,.075),5.)),so=texture(dTex,vec3(vR*.21,3.));
float mac=vn(vR*.05+7.)*.6+vn(vR*.19)*.4;vec3 base=mix(vec3(.150,.150,.156),vec3(.215,.205,.192),wear);base*=mix(.80,1.24,mac)*mix(1.,a1.r*2.05,mix(.55,.95,df));
hh=a1.b;rr=.90-.05*a1.a;
// resurfaced strips and square utility cuts
vec2 pc=floor(vec2(X/3.1+40.,Y/13.)),pf=fract(vec2(X/3.1+40.,Y/13.));float ph=h21(pc+3.7),pk=step(1.-.20-.22*wear,ph);vec2 pe=abs(pf-.5)*2.;float pin=smoothstep(.86,.83,pe.x+.05*sin(Y*3.))*smoothstep(.70+.25*h21(pc),.68+.25*h21(pc),pe.y)*pk;float rim=pin*(1.-smoothstep(.86,.70,pe.x)*smoothstep(.7,.6,pe.y));base=mix(base,base*mix(.58,.80,h21(pc+9.)),pin);base*=1.-.35*rim*df;
// wheel polish and oil down each lane
float lw=2.*W/LN,lx=fract((X+W)/lw)-.5;float tr=exp(-pow((abs(lx)-.24)*9.,2.));base*=1.-.13*tr;rr-=.10*tr;base*=1.-.16*exp(-pow(lx*7.,2.))*smoothstep(.35,.7,vn(vec2(X*.4,Y*.02)));
// cracks, alligator patches on tired roads
float ck=1.-smoothstep(.0,.055,abs(vn(vR*vec2(1.1,.32)+a3.r*1.6)-.5));ck*=smoothstep(.52,.68,vn(vR*.07+21.))*(.35+wear);float al=smoothstep(.62,.72,vn(vR*vec2(.3,.09)+50.))*wear;float ck2=smoothstep(.40,.30,a3.b)*al;ck=clamp(ck+ck2,0.,1.)*df;base*=1.-.62*ck;hh-=ck*.7;
// tar-sealed cracks
float sl=line(X-W*.45*sin(Y*.021+2.)-.25*vn(vec2(Y*.5,3.)),.035)*step(.45,vn(vec2(Y*.03,9.)));base=mix(base,vec3(.022),sl*.75*df);rr=mix(rr,.5,sl*df);
// manholes and drain gratings
vec2 mc=vec2(0.,floor(Y/46.)*46.+17.);mc.x=(h21(mc)*1.3-.65)*W;vec2 mr=vR-mc;float md=length(mr);if(md<.9){float ir=smoothstep(.40,.385,md),rg=smoothstep(.55,.53,md)-ir;float st=step(.5,fract(mr.x*9.))*step(.5,fract(mr.y*9.));base=mix(base,vec3(.15),rg);base=mix(base,vec3(.105,.095,.085)*(1.-.4*st),ir);rr=mix(rr,.55,ir);hh=mix(hh,.6+st*.5,ir);base*=1.-.6*smoothstep(.03,.0,abs(md-.405));}
// paint: chipped thermoplastic
float chip=smoothstep(.20,.52,a1.b*.55+a2.r*.55+vn(vR*2.3)*.34-wear*.30),pt=0.,yl=0.;float e=ax-(W-.32);pt=max(pt,line(e,.065));for(float i=1.;i<LN;i+=1.){float c=X+W-i*lw;if(abs(i-LN*.5)<.1){if(vK.g<.5){yl=max(yl,max(line(c-.11,.055),line(c+.11,.055)));}}else pt=max(pt,line(c,.06)*smoothstep(.02,.03,fract(Y/9.))*step(fract(Y/9.),.36));}
pt*=chip*mix(.95,.55,wear);yl*=chip*mix(.95,.6,wear);vec3 dirtP=vec3(.62,.60,.55);base=mix(base,dirtP*mix(.8,1.,a1.r*1.6),pt);base=mix(base,vec3(.62,.42,.10),yl);rr=mix(rr,.62,max(pt,yl));
// dust blown in from the verge
float ds=smoothstep(W-1.9-1.2*mac,W+.1,ax)*(.45+.55*wear);ds=max(ds,.16*wear*smoothstep(.5,.8,mac));vec3 dc=vec3(.36,.265,.18)*so.r*2.;base=mix(base,dc,ds*(.42+.5*so.g));rr=mix(rr,.98,ds);
// rain: the crown and the wheel tracks drain first, the kerb side and the worn hollows hold water; repaired patches shine more than old stone
float dr=0.;puddle=0.;mirr=0.;if(uWet>.01){dr=clamp(.55+.45*vn(vR*vec2(.5,.16)+31.)+.25*pin-.22*tr,0.,1.)*uWet;puddle=smoothstep(.60,.66,vn(vR*vec2(.24,.10)+3.)+.14*smoothstep(W-2.4,W-.3,ax)+.06*tr-a1.b*.05+(uWet-1.)*.16);
base*=1.-.46*dr;base=mix(base,base*.45,puddle);rr=mix(rr,mix(.46,.20,dr*a2.r*1.4),dr);rr=mix(rr,.045,puddle);hh=mix(hh,.5,max(puddle,dr*.35));mirr=max(dr*.62,puddle);}
diffuseColor.rgb=base;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(rr,.05,1.);').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*uNight*vec3(.035,.030,.030);').replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
if(uNight>.01){vec3 wN=normalize((vec4(normal,0.)*viewMatrix).xyz),wV=normalize(cameraPosition-vWP);float y0=floor(vR.y/40.)*40.;for(int i=${small ? '0;i<2' : '-1;i<3'};i++){float ly=y0+float(i)*40.;float lx=vK.g>.5?0.:(mod(ly/40.,2.)>.5?1.:-1.)*(vK.r*20.-1.);vec2 d=vec2(lx,ly)-vR;vec2 gx=dFdx(vWP.xz),gy=dFdy(vWP.xz),ux=dFdx(vR),uy=dFdy(vR);float det=ux.x*uy.y-ux.y*uy.x;det=abs(det)<1e-9?1e-9:det;vec2 ax2=(gx*uy.y-gy*ux.y)/det,ay2=(gy*ux.x-gx*uy.x)/det;ax2/=max(length(ax2),1e-4);ay2/=max(length(ay2),1e-4);vec2 w=ax2*d.x+ay2*d.y;reflectedLight.directDiffuse+=lampAt(vec3(w.x,8.4,w.y),wN,wV,roughnessFactor,diffuseColor.rgb)*uNight*330.*(vK.g>.5?1.5:1.);}}`).replace('#include <normal_fragment_maps>', 'if(df>.01)normal=bumpN(-vViewPosition,normal,hh*.011*df,1.);').replace('#include <fog_fragment>', FOG);
  };
  m.customProgramCacheKey = () => 'road' + lanes + (small ? 's' : ''); return m;
}
// terrain: attribute aG = grass, rock, soil, wet weights; rock takes over by itself on steep faces
export function groundMaterial(small) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
  m.onBeforeCompile = sh => {
    bind(sh, small);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aG;varying vec4 vG;varying vec3 vWP,vWN,vDP;flat varying float vS;varying float vAO;').replace('#include <project_vertex>', '#include <project_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;vWN=normalize(normal);vDP=vWP;vS=0.;vAO=1.;vG=aG;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + HEAD + FOGH + 'varying vec4 vG;float gh,grk,gdf;')
      .replace('#include <color_fragment>', `
float dist=length(vViewPosition);gdf=1.-smoothstep(30.,130.,dist);vec3 wn=normalize(vWN);float sl=1.-wn.y;vec2 q=vWP.xz;
float n1=vn(q*.021),n2=vn(q*.083+9.),n3=vn(q*.33);vec4 g=texture(dTex,vec3(q*.31,6.)),g2=texture(dTex,vec3(q*.043,6.)),s=texture(dTex,vec3(q*.17,3.));vec2 rq=abs(wn.x)>abs(wn.z)?vWP.zy:vWP.xy;rq=mix(q,rq,step(.35,sl));vec4 r=texture(dTex,vec3((abs(wn.x)>abs(wn.z)?vec2(vWP.z,vWP.y*1.5+vWP.x*.6):vec2(vWP.x,vWP.y*1.5+vWP.z*.6))*.030,5.)),r2=texture(dTex,vec3(q*.21,5.));
float rk=clamp(vG.y*(.62+.9*n2+.5*(r.g-.4))+smoothstep(.24,.46,sl)*step(.05,vG.y+sl-.2),0.,1.);rk=smoothstep(.40,.66,rk+(n3-.5)*.25);
float gr=clamp(vG.x*(.55+.9*n1)+(n2-.5)*.8,0.,1.);gr=smoothstep(.25,.62,gr);
vec3 dry=mix(vec3(.262,.222,.128),vec3(.178,.172,.086),n2),grn=mix(vec3(.105,.150,.045),vec3(.165,.185,.065),n1);vec3 gc=mix(dry*.86,grn,clamp(vG.x*1.25-.2+(n3-.5)*.3+(n1-.5)*.5,0.,1.))*mix(1.,g.r*2.1,.85)*mix(.72,1.22,g2.r*1.6-.3);
vec3 sc=mix(vec3(.268,.196,.134),vec3(.225,.182,.136),n1)*mix(1.,s.r*2.,.85)*mix(.85,1.12,n2);
vec3 rc=mix(vec3(.165,.143,.118),vec3(.292,.248,.190),clamp(r.r*2.2-.55,0.,1.))*mix(1.,r2.r*2.,.7)*mix(.78,1.18,n1);rc=mix(rc,rc*vec3(.52,.50,.46),smoothstep(.45,.85,r.g*.8+n3*.3)*.8);rc=mix(rc,vec3(.30,.175,.095)*s.r*2.,smoothstep(.55,.78,n2)*.55*(1.-smoothstep(.3,.6,sl)));
vec3 c=mix(sc,gc,gr);c=mix(c,rc,rk);c*=vColor.rgb*2.;c=mix(c,c*.62,uWet*.8);diffuseColor.rgb=c;gh=mix(mix(s.b,g.b*1.5,gr),r.b*3.+r2.b,rk);grk=rk;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.97,.86,grk);roughnessFactor=mix(roughnessFactor,.5,uWet*.7);').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*uNight*vec3(.05,.045,.045);').replace('#include <normal_fragment_maps>', 'normal=bumpN(-vViewPosition,normal,gh*mix(.05,.55,grk)*mix(.25,1.,gdf),mix(gdf,1.,grk*.8));').replace('#include <fog_fragment>', FOG);
  };
  m.customProgramCacheKey = () => 'ground' + (small ? 's' : ''); return m;
}
// lake water: three drifting layers of ripples, colour and see-through edge from the real depth, sky and sun by Fresnel; the reflection pass adds the shore
export function waterMaterial(T) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: .06, metalness: 0, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.ZeroFactor });
  const deep = T.night ? '.006,.012,.016' : T.grey ? '.060,.082,.074' : '.022,.062,.060', shal = T.night ? '.02,.025,.022' : T.grey ? '.15,.16,.13' : '.16,.17,.105';
  m.onBeforeCompile = sh => {
    bind(sh, true); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <project_vertex>', '#include <project_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vWP;uniform float uTime;${FOGH}
float wn2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec4 h=fract(sin(vec4(dot(i,vec2(12.9,78.2)),dot(i+vec2(1,0),vec2(12.9,78.2)),dot(i+vec2(0,1),vec2(12.9,78.2)),dot(i+vec2(1,1),vec2(12.9,78.2))))*43758.5);return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);}
float wv(vec2 p){return wn2(p*.55+uTime*vec2(.22,.13))*1.4+wn2(p*1.7-uTime*vec2(.31,-.24))*.6+wn2(p*4.3+uTime*vec2(-.5,.62))*.22;}`)
      .replace('#include <color_fragment>', `float dep=vColor.r+(wn2(vWP.xz*.6)-.5)*.10;diffuseColor.rgb=mix(vec3(${shal}),vec3(${deep}),smoothstep(.05,.7,dep));float foam=smoothstep(.10,.03,abs(dep-.05-.025*sin(uTime*.9+vWP.x*.3)))*.35;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.53,.46),foam);diffuseColor.a=smoothstep(-.01,.30,dep)*.55+.42*smoothstep(0.,.05,dep);`)
      .replace('#include <normal_fragment_maps>', 'float wf=1./(1.+length(vViewPosition)*.012);vec2 wp=vWP.xz*.8;float w0=wv(wp);vec3 wN=normalize(vec3(-(wv(wp+vec2(.12,0.))-w0)*.62*wf,1.,-(wv(wp+vec2(0.,.12))-w0)*.62*wf));normal=normalize((viewMatrix*vec4(wN,0.)).xyz);').replace('#include <opaque_fragment>', 'gl_FragColor=vec4(outgoingLight,diffuseColor.a);').replace('#include <fog_fragment>', FOG);
  };
  m.customProgramCacheKey = () => 'water' + (T.night ? 'n' : T.grey ? 'g' : 'd'); return m;
}
