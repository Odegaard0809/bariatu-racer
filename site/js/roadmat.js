// The asphalt of the main road and of the side roads that join it. One material: a full version, and a plain one (4 texture reads) for phones.
// road uv = metres (across, along); vertex colour r = half width / 20, b = wear (0 fresh highway .. 1 broken lane),
// g = 0 no median, .6 gap in it, 1 median, .7 + half width of the lane * .03 for a side road.
// aR on the main road = how near a stop line is for the left and right half, then what each edge is (0 kerb, .5 side road, 1 bare soil);
// on a side road x = distance from the main road's kerb / 8, z = w = how earthy the edges are. Textures: roadkit.js
import * as THREE from 'three';
import { HEAD, FOG, FOGH, LAMPF, SHOPF, bind, hour } from './surface.js';
import { RT, LAMPS, useRoad } from './roadkit.js';
const FRAME = `float W=vK.r*20.,wear=vK.b,X=vR.x,Y=vR.y,ax=abs(X),dist=length(vViewPosition),df=1.-smoothstep(24.,80.,dist);bool lf=X<0.;arm=vK.g>.7&&vK.g<.9;float hw=arm?(vK.g-.7)*33.333:W,ln=arm?2.:LN,off=vE.x*8.,stp=arm?1.-vE.x:lf?vE.x:vE.y,eg=lf?vE.z:vE.w,lw=2.*hw/ln,lane=clamp(floor((X+hw)/lw),0.,ln-1.),lx=X+hw-(lane+.5)*lw,dk=W-ax,dq=vK.g>.9?ax-.33:9.;`;
// one of eight crack drawings per plot of 3.3 x 6.6 m, each turned, mirrored and shifted its own way; x = crack, y = the same line under tar
const CRACK = `vec2 cv=vec2(X/3.3+20.5,Y/6.6);cv.y+=h21(vec2(floor(cv.x),3.))*7.;vec2 ci=floor(cv),cf=fract(cv)-.5;float c1=h21(ci+.71),c2=h21(ci+5.3),c3=h21(ci+9.1);float ca=(c2-.5)*.7;vec2 cp=mat2(cos(ca),sin(ca),-sin(ca),cos(ca))*(cf*vec2(3.3,6.6))+(vec2(c3,fract(c1*17.))-.5)*vec2(.5,.9);cp*=vec2(fract(c2*13.)>.5?1.:-1.,fract(c3*11.)>.5?1.:-1.)*mix(.80,1.45,fract(c1*31.));
vec2 cc=cp/vec2(3.,6.)+.5;float ck8=mod(ci.y*3.+ci.x*5.,8.);float cw=step(max(abs(cc.x-.5),abs(cc.y-.5)),.495)*step(c1,.07+.25*wear+.10*(n1.z-.5));vec4 ck4=textureGrad(rTex,vec3((vec2(mod(ck8,4.),floor(ck8*.25))+clamp(cc,0.,1.))*vec2(.25,.5),1.),dFdx(vR)/12.,dFdy(vR)/12.);`;
const PAINT = `float pt=0.,yl=0.,wo=(n2.y-.5)*.030+(n3.x-.5)*.008,e=ax-(W-.32)+wo;if(arm){if(hw>2.2&&X<0.)pt=line(off-.75+wo,.085)*step(fract(X/.62),.60)*step(.25,dk);}else{pt=eg<.75?line(e,.058)*smoothstep(.40,.15,eg):line(e,.05)*step(wear,.3);for(float i=1.;i<LN;i+=1.){float c=X+W-i*lw+wo;if(abs(i-LN*.5)<.1){if(vK.g<.5)yl=max(line(c-.11,.048),line(c+.11,.048));}else pt=max(pt,line(c,.052)*smoothstep(.018,.024,fract(Y/9.)+(n3.y-.5)*.004)*step(fract(Y/9.)+(n3.z-.5)*.004,.352));}}`;
const MANHOLE = `vec2 mc=vec2(0.,floor(Y/61.)*61.+17.);float mh=h21(mc+7.7);mc.x=(h21(mc)*1.3-.65)*W;vec2 mr=vR-mc-vec2(0.,mh*31.);float md=length(mr);if(md<1.1&&mh>.28&&!arm){float co=step(.62,mh),cl=co*smoothstep(.02,-.01,max(abs(mr.x),abs(mr.y))-.52+(n3.z-.5)*.10),ir=smoothstep(.305,.297,md),fr=smoothstep(.345,.335,md)-ir;float st=mix(.4,max(smoothstep(.25,.4,abs(fract(mr.x*13.)-.5)),smoothstep(.25,.4,abs(fract(mr.y*13.)-.5))),gd)*smoothstep(.27,.25,md);base=mix(base,vec3(.235,.225,.205)*(.4+a.b*1.2)*mix(.6,1.1,n2.y),cl);base=mix(base,vec3(.060,.050,.044)*(1.+.5*st),max(ir,fr));rr=mix(rr,.74,max(ir,fr));nx*=1.-ir;hm+=(ir*st*.003*gd-.010*smoothstep(.02,.0,abs(md-.318)))*df;base*=1.-.8*smoothstep(.010,.003,abs(md-.318))*df-co*.45*smoothstep(.05,.0,abs(max(abs(mr.x),abs(mr.y))-.53))*df;}`;
// openings dug for pipes and closed again
const TRENCH = `vec2 pc=vec2(lf?1.:2.,floor(Y/17.)),pq=vec2(X,Y-(pc.y+.5)*17.);float ph=h21(pc+.31),pk=h21(pc+9.7),pj=h21(pc+4.1),pin=0.,pd=9.;if(!arm&&ph>.86-.30*wear){vec2 hs=pk<.38?vec2(W*.5-.1,.28+.18*pj):pk<.6?vec2(.30+.15*pj,5.+2.*pj):vec2(.45+.65*pj,.7+1.2*fract(pj*7.));vec2 c=vec2((lf?-1.:1.)*(pk<.38?W*.5+.1:W*(.22+.58*fract(pk*9.))),(fract(pk*23.)-.5)*(16.-2.*hs.y));vec2 e=abs(pq-c)-hs;pd=max(e.x,e.y)+(n3.x-.5)*.022+(n2.w-.5)*.018;}`;
const HIGH = `${FRAME}
vec4 n1=texture(rTex,vec3(vR*vec2(.041,.019),6.)),n2=texture(rTex,vec3(vWP.xz*.17+.37,6.)),n3=texture(rTex,vec3(vWP.xz*1.27,6.));
vec4 a=grain(vR*.695,n1.w*.6+n2.w*.4);nx=(a.xy*2.-1.)*df*.62;hm=0.;
// one paver width at a time, each laid on another day
float jx=X-.30*sign(X)-(n2.y-.5)*.10,pl=floor((jx+hw)/lw),sgm=(Y+(n2.w-.5)*.30+(n3.x-.5)*.05)/57.+h21(vec2(pl,3.))*9.,pt0=arm?.55:h21(vec2(floor(sgm),pl+2.));
float gd=1.-smoothstep(2.,8.5,dist),gc=1.-smoothstep(3.,19.,dist),chip=mix(.47,smoothstep(.10,.95,a.b),mix(.10,1.,gc*gc));nx*=mix(.08,1.,gd);vec3 base=mix(vec3(.106,.102,.098),vec3(.156,.148,.138),clamp(.12+wear*.62+(pt0-.5)*.55+(n1.x-.5)*.45,0.,1.))*mix(.93,1.07,n2.x);
// uneven wear: hand-sized and metre-sized mottling that stays visible far down the road; pw0 = where traffic has polished the surface
float pw0=smoothstep(.30,.68,n2.z*.60+n1.y*.25+n3.w*.15);base*=1.+((n3.x-.5)*.16+(n3.y-.5)*.12+(n2.y-.5)*.30)*mix(.55,1.,df);
// pale 5 to 15 mm stones in dark binder; some red-brown, some blue-grey
float near=1.-smoothstep(1.6,7.,dist);base*=mix(1.,.42+1.24*chip,mix(.20,.92,near)*mix(.55,1.,df));base*=1.+.55*smoothstep(.86,.97,a.b)*(1.-near)*gc;base*=mix(vec3(1.),mix(vec3(1.10,.98,.88),vec3(.94,1.,1.07),n3.w),smoothstep(.55,.9,a.b)*.8*gd);rr=.91-.10*(a.a-.5);
if(!arm){float jl=lw*.5-abs((fract((jx+W)/lw)-.5)*lw),js=min(fract(sgm),1.-fract(sgm))*57.,jn=max(smoothstep(.016,.003,jl)*smoothstep(.42,.62,n2.w*.7+n1.y*.4),smoothstep(.03,.006,js))*df;base*=1.-.48*jn;hm-=.004*jn;}
// wheel tracks come and go with the wear: stones rubbed flat and a little darker; oil down the middle of each lane
float wob=(n1.y-.5)*.30+(n2.y-.5)*.36,tq0=(abs(lx+wob)-min(.76,lw*.3))/.30,tr=exp(-tq0*tq0)*mix(.22,1.,pw0),mid=exp(-pow((lx+wob)/.34,2.))*mix(.15,1.,smoothstep(.35,.70,n2.w*.6+n1.z*.4));base=mix(base,vec3(dot(base,vec3(.33))),.5*tr)*(1.-.23*tr);rr-=.24*tr;nx*=1.-.65*tr;base*=1.-mid*(.10+.26*stp*(arm?.4:1.));
vec4 mk=texture(rTex,vec3(vR*vec2(.33,.31),1.));float oil=mk.b*smoothstep(.55,.15,abs(lx))*(.30+.7*stp)*df;base=mix(base,vec3(.022,.021,.021),oil);rr=mix(rr,.62,oil);
// skid marks where people brake late
float tq=floor((Y+lane*31.)/8.),tl=h21(vec2(tq,lane+4.)),tv=fract((Y+lane*31.)/8.),tb=lx-(tl-.5)*.7;float tk=max(smoothstep(.095,.06,abs(tb-.70)),smoothstep(.095,.06,abs(tb+.70))*step(.4,tl));tk=mix(tk,smoothstep(.055,.03,abs(tb*1.3+.1*sin(Y*.9))),step(.6,fract(tl*7.)));tk*=smoothstep(.02,.3,tv)*smoothstep(1.,.75,tv)*step(1.-.06-.62*stp,fract(tl*13.))*(arm?0.:1.);base*=1.-.42*tk*mix(.55,1.,a.a*1.3)*(.5+.5*n3.y);
${CRACK}
float seal=step(.62,fract(c2*29.)),ck=cw*smoothstep(.12,.72,ck4.r+(a.a-.5)*.22)*mix(.95,.30,seal),lip=cw*smoothstep(.02,.35,ck4.r)*(1.-seal),tar=cw*seal*ck4.g;base*=1.+.16*lip*(1.-ck)*a.a;base*=1.-.84*ck*mix(.45,1.,df);hm-=ck*.006*df;
tar=smoothstep(.40,.62,tar+(a.a-.5)*.45+(n3.x-.5)*.35)*step(.02,tar);base=mix(base,vec3(.030,.029,.029)*(.75+.5*a.b),tar*.86);rr=mix(rr,.84,tar);nx*=1.-.75*tar;hm+=.0025*tar*df;
${TRENCH}
vec2 qc=floor(vec2(X/2.9+30.,Y/5.3)),qh=vec2(h21(qc+.9),h21(qc+5.3));if(h21(qc+2.2)>.95-.20*wear*wear){vec2 e=vR-(qc-vec2(30.,0.)+.30+.40*qh)*vec2(2.9,5.3);float R=.16+.42*qh.x*qh.y;vec2 bx=abs(e)-vec2(R*1.05,R*(.8+.9*qh.y));pd=min(pd,qh.y<.82?max(bx.x,bx.y)+(n3.y-.5)*.035:length(e)-R*.62+(n3.y-.5)*.10);}
float fw=fwidth(pd)*.7+.006;pin=smoothstep(fw,-fw,pd);if(pd<.5){float pt1=h21(pc+vec2(9.,qc.y));vec3 pb=mix(vec3(.066,.064,.063),vec3(.140,.133,.124),pt1*pt1)*(.35+chip*1.25);base=mix(base,pb,pin);rr=mix(rr,.90,pin);float seam=smoothstep(.055,.030,abs(pd-.008)+(n3.w-.5)*.050);base=mix(base,vec3(.020,.0195,.020),seam*.80);rr=mix(rr,.55,seam*.8);nx*=1.-.7*seam;hm+=-.014*smoothstep(-.16,-.01,pd)*smoothstep(.05,-.01,pd)*df;ck*=1.-pin;}
${MANHOLE}
// paint: thermoplastic that cracks with the road, flakes off the high stones and wears away under wheels
${PAINT}
float pw=max(pt,yl);if(pw>.001){float th=mix(.24,.60,wear)+(n1.y-.5)*.85+(n2.z-.5)*.30+.18*tr-.12*(1.-smoothstep(0.,.3,wear))+(arm?.10:0.),q=.06+.45*smoothstep(6.,60.,dist);float ch=smoothstep(-q,q,mk.a+(.5-a.a)*.45-th)*(1.-.9*pin)*(1.-ck);vec3 pcol=mix(vec3(.50,.49,.455),vec3(.47,.285,.055),yl/pw)*mix(.70,1.08,n2.x)*(.72+.28*a.b*2.);pw*=ch;base=mix(base,pcol,pw*.94);rr=mix(rr,.68,pw);nx*=1.-.55*pw;hm+=.0015*pw*df;}
// dust and grit: swept to the kerbs and the median, lying between the stones first; bare shoulders break up into the soil; a thin fan of it lies where a side road joins
vec4 so=texture(rTex,vec3(vWP.xz*.5,5.));float reach=.30+1.15*n1.y*n1.y*2.*mix(.7,1.3,wear),nz=(n2.x-.5)*1.25+(n2.w-.5)*.77+(n3.x-.5)*.40;float ds=max(smoothstep(reach,-.05,dk+(n2.x-.5)*.5+(n3.x-.5)*.22),.85*smoothstep(.42,.0,dq+(n2.y-.5)*.3+(n3.y-.5)*.2));
float sr=smoothstep(.55,-.10,dk+nz)*1.6*smoothstep(.55,.8,eg),jo=arm?off:9.-(9.-dk)*smoothstep(.12,.45,eg)*step(eg,.7);ds=max(ds*(arm||eg<.3||eg>.7?1.:.3),sr);ds=max(ds,smoothstep(2.4,.0,jo+nz*2.6)*(arm?.46:.34));if(arm)ds=max(ds,(.30+.3*wear)*smoothstep(.35,.75,n2.w*.6+n1.x*.5)*(1.-.5*tr));
ds=max(ds,.30*smoothstep(.55,.85,n1.x*.6+n2.w*.5)*(.4+wear)*(1.-.7*tr))*(1.-.35*oil);ds*=1.-.45*uWet*step(eg,.25);float dc=clamp(ds*1.75-a.a*.85*(1.-smoothstep(.8,1.3,ds)),0.,1.);vec3 dcol=mix(vec3(.265,.205,.150),vec3(.285,.172,.108),clamp(n1.w*1.4-.3+.35*step(.75,eg),0.,1.))*(.40+so.b*.95);base=mix(base,dcol,dc*.90);base=mix(base,vec3(.22,.18,.14),.08*(1.-dc));rr=mix(rr,.97,dc);nx=mix(nx,(so.xy*2.-1.)*df,dc);
float lt=dk<1.6||dq<.8?texture(rTex,vec3(vR*.33+.6,7.)).r*smoothstep(1.0,.1,min(dk,dq*2.)+(n2.z-.4)*2.2):0.;if(lt>.09)base=mix(base,lt>.66?vec3(.44,.42,.38)*lt:mix(vec3(.070,.045,.026),vec3(.25,.18,.085),lt*1.7),smoothstep(.09,.15,lt)*df);
// rain: the crown and the wheel tracks drain first, the kerb side and the worn hollows hold water; repaired patches shine more than old stone
float dr=0.;puddle=0.;mirr=0.;
#ifdef NIGHT
base*=(.84+.32*smoothstep(.25,.75,n2.z*.45+n3.y*.20+n1.x*.35))*mix(1.,.62+.80*a.b,.7*df);
#endif
if(uWet>.01){dr=clamp(.80+.55*(n2.w-.5)+.20*pin-.20*tr,0.,1.)*uWet;vec4 ns=textureLod(rTex,vec3(vR*vec2(.19,.10)+.37,6.),3.5);ns=(ns-.5)*1.5+.5;puddle=smoothstep(.61,.80,ns.z*.62+n1.x*.48+.16*smoothstep(2.2,.3,dk)+.05*tr+(uWet-1.)*.16-.030);
base*=1.-.50*dr;base=mix(base,base*.50,puddle);rr=mix(rr,mix(.44,.20,dr*(.35+n2.x)),dr);rr=mix(rr,.045,puddle);nx*=1.-max(puddle,dr*.45);hm*=1.-puddle;mirr=max(dr*.62,puddle);}
diffuseColor.rgb=max(base,vec3(.012));`;
const SMALL = `${FRAME}
vec4 n1=texture(rTex,vec3(vR*vec2(.041,.019),6.)),n2=texture(rTex,vec3(vWP.xz*.17+.37,6.)),a=texture(rTex,vec3(vR*.695,0.)),n3=a.wzwz;nx=(a.xy*2.-1.)*df*.7;
float pt0=arm?.55:h21(vec2(floor(Y/57.+lane*.37),lane+2.)),gd=1.-smoothstep(2.,8.5,dist),chip=mix(.47,smoothstep(.10,.95,a.b),mix(.04,1.,gd));nx*=mix(.08,1.,gd);vec3 base=mix(vec3(.106,.102,.098),vec3(.156,.148,.138),clamp(.12+wear*.62+(pt0-.5)*.55+(n1.x-.5)*.45,0.,1.))*mix(.90,1.10,n2.x)*mix(1.,.42+1.24*chip,mix(.55,1.,df));rr=.91;
float pw0=smoothstep(.32,.68,n2.z),wob=(n1.y-.5)*.30+(n2.y-.5)*.36,t0=(abs(lx+wob)-min(.76,lw*.3))/.30,tr=max(1.-t0*t0*.45,0.),t1=(lx+wob)/.30,mid=max(1.-t1*t1*.45,0.);tr*=mix(.25,1.,pw0);base*=(1.-.23*tr)*(1.-mid*pw0*(.10+.26*stp))*(1.+(n2.y-.5)*.34);rr-=.17*tr;nx*=1.-.45*tr;
${CRACK}
float seal=step(.62,fract(c2*29.)),ck=cw*smoothstep(.12,.72,ck4.r+(a.a-.5)*.22)*mix(.95,.30,seal),tar=cw*seal*ck4.g;base*=1.-.84*ck*mix(.45,1.,df);base=mix(base,vec3(.028),tar*.86);rr=mix(rr,.84,tar);nx*=1.-.75*tar;
${TRENCH}
if(pd<.1){pin=smoothstep(.012,-.012,pd);base=mix(base,mix(vec3(.066,.064,.063),vec3(.140,.133,.124),pj*pj)*(.35+chip*1.25),pin);base=mix(base,vec3(.020),smoothstep(.055,.030,abs(pd-.008))*.8);}
${MANHOLE}
${PAINT}
float pw=max(pt,yl);if(pw>.001){float th=mix(.24,.60,wear)+(n1.y-.5)*.85+.18*tr,q=.10+.45*smoothstep(6.,60.,dist);pw*=smoothstep(-q,q,n2.z*.5+.28+(.5-a.a)*.55-th)*(1.-.9*pin)*(1.-ck);base=mix(base,mix(vec3(.50,.49,.455),vec3(.47,.285,.055),yl/max(yl+pt,.001))*(.6+.5*a.b),pw*.94);rr=mix(rr,.68,pw);nx*=1.-.55*pw;}
float nz=(n2.x-.5)*1.25+(n2.w-.5)*.77+(a.a-.5)*.30,ds=max(smoothstep(.30+2.3*n1.y*n1.y,-.05,dk+(n2.x-.5)*.5),.85*smoothstep(.42,.0,dq+(n2.y-.5)*.3)),jo=arm?off:9.-(9.-dk)*smoothstep(.12,.45,eg)*step(eg,.7);ds=max(ds*(arm||eg<.3||eg>.7?1.:.3),smoothstep(.55,-.10,dk+nz)*1.6*smoothstep(.55,.8,eg));ds=max(ds,smoothstep(2.4,.0,jo+nz*2.6)*(arm?.46:.34));if(arm)ds=max(ds,(.30+.3*wear)*smoothstep(.35,.75,n2.w*.6+n1.x*.5));
float dc=clamp(ds*1.75-a.a*.85*(1.-smoothstep(.8,1.3,ds)),0.,1.);base=mix(base,mix(vec3(.265,.205,.150),vec3(.285,.172,.108),clamp(n1.w*1.4-.3+.35*step(.75,eg),0.,1.))*(.55+.6*a.b),dc*.90);rr=mix(rr,.97,dc);
puddle=0.;mirr=0.;if(uWet>.01){float dr=clamp(.80+.55*(n2.w-.5)-.20*tr,0.,1.)*uWet;puddle=smoothstep(.60,.66,n2.z*.55+n1.x*.55+.16*smoothstep(2.2,.3,dk)-a.a*.05+(uWet-1.)*.16-.045);base*=1.-.50*dr;base*=1.-.5*puddle;rr=mix(rr,mix(.44,.24,dr),dr);rr=mix(rr,.045,puddle);nx*=1.-max(puddle,dr*.45);mirr=max(dr*.62,puddle);}
diffuseColor.rgb=max(base,vec3(.012));`;
export function roadMaterial(lanes, small) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
  m.onBeforeCompile = sh => {
    bind(sh, small); useRoad(sh);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aS;attribute vec4 aR;varying vec3 vWP,vWN,vDP;flat varying float vS;varying float vAO;varying vec2 vR;varying vec3 vK;varying vec4 vE;').replace('#include <project_vertex>', '#include <project_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;vWN=vec3(0.,1.,0.);vDP=vWP;vS=0.;vAO=1.;vR=uv;vK=color.rgb;vE=aR;').replace('#include <uv_vertex>', '');
    // the same texture shifted by a slowly changing amount, so that no tile is ever seen twice in a row
    const grain = small ? '' : 'vec4 grain(vec2 p,float k){vec2 dx=dFdx(p)*.72,dy=dFdy(p)*.72;float l=k*14.,i=floor(l),f=l-i;vec4 a=textureGrad(rTex,vec3(p+sin(vec2(3.,7.)*i)*7.3,0.),dx,dy),b=textureGrad(rTex,vec3(p+sin(vec2(3.,7.)*(i+1.))*7.3,0.),dx,dy);return mix(a,b,smoothstep(.25,.75,f-.25*(a.w-b.w)));}';
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n#define MIRROR\n' + HEAD + LAMPF + SHOPF + FOGH + RT + `varying vec2 vR;varying vec3 vK;varying vec4 vE;const float LN=${lanes.toFixed(1)};float rr,hm,puddle,mirr;vec2 nx;bool arm;float line(float x,float w){float a=fwidth(x)*.8+.004;return smoothstep(w+a,w-a,abs(x));}${grain}`)
      .replace('#include <color_fragment>', '\n' + (small ? SMALL : HIGH))
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(rr,.05,1.);').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*uNight*vec3(.014,.012,.012);')
      // side roads take the four nearest street lamps, the main road works out its own row of them
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + `#ifdef NIGHT
if(arm){vec3 wN=normalize((vec4(normal,0.)*viewMatrix).xyz),wV=normalize(cameraPosition-vWP);for(int i=0;i<${small ? 2 : 4};i++){vec4 lp=uLamp[i];if(lp.w>.01)reflectedLight.directDiffuse+=lampAt(lp.xyz-vWP,wN,wV,roughnessFactor,diffuseColor.rgb)*lp.w*uNight;}}else ` + LAMPS(small, 'vec2 d=vec2(lx,ly)-vR;vec2 gx=dFdx(vWP.xz),gy=dFdy(vWP.xz),ux=dFdx(vR),uy=dFdy(vR);float det=ux.x*uy.y-ux.y*uy.x;det=abs(det)<1e-9?1e-9:det;vec2 ax2=(gx*uy.y-gy*ux.y)/det,ay2=(gy*ux.x-gx*uy.x)/det;ax2/=max(length(ax2),1e-4);ay2/=max(length(ay2),1e-4);vec2 w=ax2*d.x+ay2*d.y;', 'vK.g>.5?0.:(mod(ly/40.,2.)>.5?1.:-1.)*(vK.r*20.-1.)') + '*(vK.g>.5?.95:1.15);}reflectedLight.directDiffuse+=diffuseColor.rgb*shopAt(vR.y,vR.x,vK.r*20.)*uNight;}\n#endif\n#endif\n#ifdef WET\nreflectedLight.indirectSpecular*=mix(1.,.64,puddle);\n#endif')
      .replace('#include <normal_fragment_maps>', '{vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition);vec2 ux=dFdx(vR),uy=dFdy(vR);float dt=ux.x*uy.y-ux.y*uy.x;dt=abs(dt)<1e-10?1e-10:dt;normal=normalize(normal+normalize((px*uy.y-py*ux.y)/dt+1e-9)*nx.x+normalize((py*ux.x-px*uy.x)/dt+1e-9)*nx.y);}' + (small ? '' : 'if(df>.01)normal=bumpN(-vViewPosition,normal,hm,1.);')).replace('#include <fog_fragment>', FOG);
  };
  m.customProgramCacheKey = () => 'road' + lanes + (small ? 's' : '') + hour.key; return m;
}
