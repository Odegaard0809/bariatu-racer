// The vehicle half of the shader in surface.js: road dust, coach paint under lacquer, fine scratches. Plain strings, chosen once when the program
// is built: phones get the cheap version (no noise, no second look into the sky map).
// wheels turn, so dust may not follow their height: their surface numbers are stored .4 lower (see vehicles.js)
export const DUST = small => `
if(sid>2&&sid<7){float lo=smoothstep(.78,.05,vDP.y);dust=(lo*lo*.72+.05*smoothstep(.5,.95,vWN.y))*${small ? '.80' : '(.30+.95*vn(vDP.xz*3.1+vDP.y*5.3))'}*(1.-.55*uWet)*(sid==5?.6:sid==3?.55:sid==4?.22:.07);if(fract(vS+.5)<.3)dust*=.22;c=mix(c,vec3(.235,.180,.128),dust);${small ? '' : '\n// splashed mud and grime along the sills, and tyres grey-brown from the road (a wheel is one metre in radius before it is scaled)\nif(fract(vS+.5)<.3){float wr=length(vDP.yz);if(sid==6&&wr>.62){float g=(.30+.45*vn(vDP.zy*4.+vDP.x*3.))*smoothstep(.62,.80,wr);c=mix(c,vec3(.150,.122,.094),g);dust=max(dust,g*.6);}}else if(sid==5){float my=vDP.y+.12*(vn(vec2(vDP.z*6.,vDP.x*6.))-.4),mu=1.-smoothstep(.22,.74,my);c=mix(c,vec3(.205,.160,.115),mu*.24);c*=mix(.40,1.,smoothstep(.18,.50,my));dust=max(dust,mu*.45);}'}}if(sid==8)c*=1.-.22*uWet;`;
// on phones the ordinary reflection already is the lacquer's
export const COAT = small => small ? 'if(sid==5)roughnessFactor=mix(.20,.86,min(1.,dust*1.4));' : '';
export const PAINT = small => small ? `if(sid==5)reflectedLight.indirectSpecular*=1.25;else if(sid==4)reflectedLight.indirectSpecular*=1.18;else if(sid==6){reflectedLight.indirectSpecular*=.3;reflectedLight.directSpecular*=.45;}`
  : `// the colour coat underneath, and over it a clear lacquer that mirrors sky, street and sun, more at a glancing angle, less where dust lies
if(sid==5){float co=max(1.-dust*1.3,0.),fc=(.045+.955*rim*(1.-nv))*co;
#ifdef ENVMAP_TYPE_CUBE_UV
reflectedLight.indirectSpecular=reflectedLight.indirectSpecular*.4+getIBLRadiance(vv,normal,.13)*fc*1.7;
#endif
reflectedLight.indirectDiffuse*=1.-fc;reflectedLight.directDiffuse*=1.-fc;float lh=max(dot(sL,sH),.25);reflectedLight.directSpecular=reflectedLight.directSpecular*.5+sI*gSunV*max(nl,0.)*min(D_GGX(.010,max(dot(normal,sH),0.)),90.)*.05*.25/(lh*lh)*co;
float dv=length(vViewPosition);if(dv<4.5){vec3 q=vDP*vec3(1.,1.7,1.);float a=dot(q,vec3(.31,.83,.47)),b=dot(q,vec3(.62,-.41,.67)),w=vDP.y*3.+vDP.z*2.;a+=.012*sin(b*7.+w);float s=step(.90,h21(vec2(floor(a*420.),floor(b*7.+a*3.))))*step(.45,h21(vec2(floor(b*5.),floor(a*9.))));s*=smoothstep(4.5,1.6,dv)*(.35+.65*smoothstep(.4,.9,abs(nv)));reflectedLight.directDiffuse*=1.+.16*s;reflectedLight.indirectDiffuse+=vec3(.010)*s;reflectedLight.indirectSpecular*=1.-.30*s;}}
else if(sid==4)reflectedLight.indirectSpecular*=1.18;else if(sid==6){reflectedLight.indirectSpecular*=.3;reflectedLight.directSpecular*=.45;}`;
