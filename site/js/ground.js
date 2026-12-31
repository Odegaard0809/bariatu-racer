// Open ground and water (asphalt: roadmat.js). Both are standard PBR materials whose colour, grain and wear are worked out per pixel.
import * as THREE from 'three';
import { HEAD, FOG, FOGH, SHOPF, bind, hour } from './surface.js';
export { roadMaterial } from './roadmat.js';
export const LAND = { patch: (x, z) => .5 + .25 * (Math.sin(x * .11 + 1.9 * Math.sin(z * .07)) + Math.sin(z * .13 + 1.7 * Math.sin(x * .09 + 2))), path: (x, z) => Math.abs(Math.sin(x * .021 + 1.7 * Math.sin(z * .013 + 1)) + Math.sin(z * .019 + 1.3 * Math.sin(x * .011 + 2)) + .06 * Math.sin(x * .23 + z * .17)), bund: (x, z) => { const u = (x * .83 + z * .56 + 3 * Math.sin(z * .021)) / 34, v = (-x * .56 + z * .83 + 3 * Math.sin(x * .017)) / 22, d = q => (q -= Math.floor(q), Math.min(q, 1 - q)); return Math.min(d(u) * 34, d(v) * 22); } };
const LANDG = `float lPatch(vec2 q){return .5+.25*(sin(q.x*.11+1.9*sin(q.y*.07))+sin(q.y*.13+1.7*sin(q.x*.09+2.)));}
float lPath(vec2 q){return abs(sin(q.x*.021+1.7*sin(q.y*.013+1.))+sin(q.y*.019+1.3*sin(q.x*.011+2.))+.06*sin(q.x*.23+q.y*.17));}
vec4 lBund(vec2 q){vec2 b=vec2((q.x*.83+q.y*.56+3.*sin(q.y*.021))/34.,(-q.x*.56+q.y*.83+3.*sin(q.x*.017))/22.),f=fract(b);f=min(f,1.-f)*vec2(34.,22.);return vec4(min(f.x,f.y),h21(floor(b)+.5),b);}
`;
export function groundMaterial(small) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
  m.onBeforeCompile = sh => {
    bind(sh, small);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aG;varying vec4 vG;varying vec3 vWP,vWN,vDP;flat varying float vS;varying float vAO;').replace('#include <project_vertex>', '#include <project_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;vWN=normalize(normal);vDP=vWP;vS=0.;vAO=1.;vG=aG;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${small ? '' : '#define FINE\n'}` + HEAD + FOGH + LANDG + 'varying vec4 vG;float gh,grk,gdf;')
      .replace('#include <color_fragment>', `
float dist=length(vViewPosition);gdf=1.-smoothstep(30.,130.,dist);vec3 wn=normalize(vWN);float sl=1.-wn.y;vec2 q=vWP.xz;
float n1=vn(q*.021),n3=vn(q*.33),pc=lPatch(q);vec4 g=texture(dTex,vec3(q*.62,6.)),s=texture(dTex,vec3(q*.36,3.));bool zf=abs(wn.x)>abs(wn.z);vec2 rv=zf?vec2(vWP.z,vWP.y*1.5+vWP.x*.6):vec2(vWP.x,vWP.y*1.5+vWP.z*.6);vec2 r0=dFdx(rv),r1=dFdy(rv);
#ifdef FINE
float n2=vn(q*.083+9.),n4=vn(q*1.3+3.);vec4 g2=texture(dTex,vec3((q*mat2(.8,.6,-.6,.8))*.137,6.)),s2=texture(dTex,vec3((q*mat2(.6,-.8,.8,.6))*.071,3.));
#else
float n2=fract(n1*3.7+.2),n4=g.g;n2=abs(n2*2.-1.);vec4 g2=vec4(.36+.28*n3),s2=vec4(.32+.34*n3);
#endif
float rk0=vG.y*(.62+.9*n2)+smoothstep(.24,.46,sl)*step(.05,vG.y+sl-.2),rk=0.;vec4 r=vec4(.4),r2=vec4(.48);
if(rk0>.12){r=textureGrad(dTex,vec3(rv*.030,5.),r0*.030,r1*.030);
#ifdef FINE
r2=textureGrad(dTex,vec3(rv*vec2(.13,.17),5.),r0*vec2(.13,.17),r1*vec2(.13,.17));
#endif
rk=smoothstep(.40,.66,clamp(rk0+vG.y*.5*(r.g-.4),0.,1.)+(n3-.5)*.25+(r.b-.5)*.25);}
// trodden paths wander across open land; field bunds are low banks with a fringe of grass, and every plot between them was left in another state
float pw=lPath(q)+.010*(n4-.5)+.012*(n3-.5),pth=smoothstep(.034,.012,pw)*(1.-rk)*step(.02,vG.x);vec4 bd=lBund(q+.5*(n3-.5));float fld=vG.z*(1.-rk),bnd=smoothstep(.75,.25,bd.x)*fld*smoothstep(160.,60.,dist);
float gr=clamp(vG.x*(.42+1.05*pc)+(n2-.5)*.34+(n3-.5)*.42+(n4-.5)*.26+(g.r-.40)*.75,0.,1.);gr=mix(gr,clamp(gr*.55+(bd.y-.42)*1.1,0.,1.),fld*.8);gr=max(smoothstep(.36,.62,gr)*(1.-pth*.92),bnd*.75);
float lush=clamp(vG.x*1.15-.50+(n3-.5)*.45+(n1-.5)*.7+(pc-.5)*.35-fld*.25*step(bd.y,.7),0.,1.);vec3 dry=mix(vec3(.325,.262,.142),vec3(.222,.186,.098),n2),grn=mix(vec3(.098,.122,.044),vec3(.152,.160,.068),n4*.5+n1*.5);vec3 gc=mix(dry,grn,lush)*mix(vec3(1.),mix(vec3(.52,.38,.27),vec3(1.32,1.30,1.22),clamp(g.r*1.9-.25,0.,1.)),mix(.45,1.,gdf))*mix(.72,1.26,g2.r*1.5-.2);
vec3 sc=mix(vec3(.248,.138,.080),vec3(.310,.192,.118),clamp(n1*.7+n3*.6-.15,0.,1.));sc=mix(sc,vec3(.200,.100,.056),smoothstep(.55,.8,n2)*.7);sc*=mix(.58,1.42,s2.r*1.3-.12)*mix(1.,s.r*2.1,.90*gdf+.10);
// gravel and broken laterite lie in the washed places; ploughed plots show their furrows
float gv=smoothstep(.60,.78,s.b+(n3-.5)*.35)*gdf*(1.-pc*.6);sc=mix(sc,mix(vec3(.17,.078,.045),vec3(.40,.33,.26),s.a>.5?fract(s.b*9.):.5),gv*.55);sc=mix(sc,vec3(.345,.245,.165)*(.70+.6*s2.r)*mix(1.,s.r*2.,.4),pth*.85);
float fur=fld*step(bd.y,.40)*smoothstep(70.,15.,dist)*(1.-pth);fur*=sin(bd.w*22.*8.4+n3*1.5);sc*=1.+.20*fur;sc=mix(sc,vec3(.29,.235,.125)*g.r*2.4,smoothstep(.50,.75,g.r+(n4-.5)*.5)*.42*(1.-pth));
vec3 c=mix(sc,gc,gr);c*=1.-.28*smoothstep(1.3,.6,bd.x)*fld*(1.-bnd)*gdf;
if(rk>0.){vec3 rc=mix(vec3(.120,.104,.088),vec3(.300,.256,.196),clamp(r.r*2.3-.55,0.,1.))*mix(1.,r2.r*2.1,.75)*mix(.80,1.16,n1);
#ifdef FINE
float stain=smoothstep(.50,.82,vn(vec2(zf?vWP.z:vWP.x,vWP.y*.10)*vec2(.55,1.)))*smoothstep(.15,.5,sl);rc*=1.-.52*stain;
#endif
rc=mix(rc,rc*vec3(.46,.45,.42),smoothstep(.35,.85,r.g*.7+n3*.35)*.7);rc=mix(rc,vec3(.275,.155,.088)*s.r*2.,smoothstep(.50,.74,n2+.25*(n4-.5))*.65*(1.-smoothstep(.25,.55,sl)));rc=mix(rc,grn*.85*g.r*2.,smoothstep(.60,.78,n3*.6+n1*.5)*.55*(1.-smoothstep(.35,.7,sl)));c=mix(c,rc,rk);}
c*=vColor.rgb*2.;c=mix(c,c*.62,uWet*.8);diffuseColor.rgb=c;gh=mix(mix(s.b*(1.-.6*pth)+fur*.45,g.b*1.4,gr)+bnd*1.6,r.b*3.+r2.b*1.4,rk);grk=rk;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.97,.86,grk);roughnessFactor=mix(roughnessFactor,.5,uWet*.7);').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*uNight*vec3(.05,.045,.045);').replace('#include <normal_fragment_maps>', small ? '' : 'normal=bumpN(-vViewPosition,normal,gh*mix(.065,.55,grk)*mix(.25,1.,gdf),mix(gdf,1.,grk*.8));').replace('#include <fog_fragment>', FOG);
  };
  m.customProgramCacheKey = () => 'ground' + (small ? 's' : '') + hour.key; return m;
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
      .replace('#include <normal_fragment_maps>', 'float wf=1./(1.+length(vViewPosition)*.012);vec2 wp=vWP.xz*.8;float w0=wv(wp);vec3 wN=normalize(vec3(-(wv(wp+vec2(.12,0.))-w0)*.62*wf,1.,-(wv(wp+vec2(0.,.12))-w0)*.62*wf));normal=normalize((viewMatrix*vec4(wN,0.)).xyz);').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.05,.24,smoothstep(10.,180.,length(vViewPosition)));').replace('#include <opaque_fragment>', 'gl_FragColor=vec4(outgoingLight,diffuseColor.a);').replace('#include <fog_fragment>', FOG);
  };
  m.customProgramCacheKey = () => 'water' + (T.night ? 'n' : T.grey ? 'g' : 'd'); return m;
}
