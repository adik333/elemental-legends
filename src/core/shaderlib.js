// GLSL shared by sky, water, fog and effects, and the global uniforms that drive them.
import * as THREE from 'three';
const C = (r, g, b) => ({ value: new THREE.Color(r, g, b) });

/** Global uniforms. Any material that spreads these stays in sync with the active level's atmosphere. */
export const G = {
  uTime: { value: 0 }, uToon: { value: 0 }, uSunDir: { value: new THREE.Vector3(.4, .5, .3).normalize() }, uSunCol: C(1, .8, .5),
  uZenith: C(.1, .25, .6), uHorizon: C(.6, .7, .8), uCloudLit: C(1, .95, .9), uCloudDark: C(.35, .4, .5),
  uCloudCov: { value: .5 }, uStars: { value: 0 }, uFlash: { value: 0 }, uMoon: { value: 0 }, uComet: { value: 0 },
  uFogD: { value: .004 }, uFogY: { value: 0 }, uFogK: { value: .06 }, uFogTint: C(1, 1, 1),
  tCloudA: { value: null }, tCloudB: { value: null }, uCloudMix: { value: 0 }, uCloudOn: { value: 0 }, uRainbow: { value: 0 }, tSky: { value: null }, uSkyOn: { value: 0 },
  uZenB: C(.05, .02, .16), uHorB: C(.32, .16, .5), uSplit: { value: new THREE.Vector4(0, 0, 0, 0) },
  uWind: { value: new THREE.Vector3(1, 0, .4) }, uPlayer: { value: new THREE.Vector3() },
};

export const NOISE = /* glsl */`
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float vn3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec2 p){float a=.5,v=0.;for(int i=0;i<5;i++){v+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return v;}
float fbm3(vec3 p){float a=.5,v=0.;for(int i=0;i<4;i++){v+=a*vn3(p);p=p*2.03+vec3(1.7,9.2,3.1);a*=.5;}return v;}
`;

export const ATMOS_PARS = /* glsl */`
uniform vec3 uSunDir,uSunCol,uZenith,uHorizon,uCloudLit,uCloudDark,uFogTint;
uniform float uRainbow,uCloudCov,uStars,uFlash,uFogD,uFogY,uFogK;uniform vec3 uZenB,uHorB;uniform vec4 uSplit;
// Where two realms share one sky: xy is the way to the dark half, z how strong the divide is, w how deep the watcher stands in it.
float skySide(vec3 d){return uSplit.z*smoothstep(-.46,.46,dot(d.xz,uSplit.xy)+uSplit.w);}
vec3 skyBase(vec3 d){
 float h=max(d.y,0.);
 float sk=skySide(d);vec3 c=mix(mix(uHorizon,uHorB,sk),mix(uZenith,uZenB,sk),1.-exp(-h*3.4));
 float s=max(dot(d,uSunDir),0.);
 c+=uSunCol*(pow(s,6.)*.10+pow(s,40.)*.22)*(1.-h*.5)*(1.-sk*.9);
 return c+vec3(.5,.6,1.)*uFlash;
}
vec3 applyFog(vec3 col,vec3 cam,vec3 dir,float dist){
 float dy=dir.y; float k=uFogK;
 float a=abs(dy*k)<1e-4?dist:(1.-exp(-dist*dy*k))/(dy*k);
 float f=uFogD*(.35*dist+a*exp(-max(cam.y-uFogY,-20.)*k));
 f=1.-exp(-f*smoothstep(0.,30.,dist));
 vec3 fc=skyBase(normalize(vec3(dir.x,max(dir.y,0.)*.5+.02,dir.z)))*uFogTint;
 return mix(col,fc,clamp(f,0.,1.));
}`;

/** Sky with clouds, sun, moonlit stars. Requires NOISE + ATMOS_PARS and uTime. */
export const SKY_FULL = /* glsl */`
uniform sampler2D tCloudA,tCloudB,tSky;uniform float uCloudMix,uCloudOn,uSkyOn;
vec3 skyFull(vec3 d,float detail){
 if(uSkyOn>.5){ // a photographed evening, turned so that its sun stands over ours
  float az=atan(d.z,d.x)-atan(uSunDir.z,uSunDir.x);vec3 p=texture2D(tSky,vec2(.5854+az*.1591549,clamp(asin(clamp(d.y,0.,1.))*.6366198,.002,.998))).rgb;p*=p;float s=max(dot(d,uSunDir),0.);
  p=p*(.80+p*.45)+uSunCol*(pow(s,1400.)*4.+pow(s,120.)*.16+pow(s,12.)*.02)+vec3(.6,.7,1.)*uFlash*.4;return mix(skyBase(d),p,smoothstep(-.03,.05,d.y));}
 vec3 c=skyBase(d);float sk=skySide(d),str=max(uStars,sk*.9);vec3 cL=mix(uCloudLit,vec3(.50,.30,.86),sk),cD=mix(uCloudDark,vec3(.15,.07,.34),sk),sC=uSunCol*(1.-sk*.9);
 float s=max(dot(d,uSunDir),0.);
 if(uSplit.z>0.&&d.y>.01){ // the tear between the two heavens, and curtains of light on the dark side
  float sd=dot(d.xz,uSplit.xy)+uSplit.w,al=dot(d.xz,vec2(uSplit.y,-uSplit.x)),n0=fbm(vec2(al*3.,d.y*2.)+uTime*.02),e=sd+(n0-.5)*.34;
  c+=(vec3(1.,.72,.40)*exp(-e*e*260.)*1.5+vec3(.62,.34,1.)*exp(-pow(e-.05,2.)*46.)*.5)*uSplit.z*smoothstep(.0,.2,d.y)*(.55+.75*n0);
  if(sk>.02){vec2 q=d.xz/(d.y+.35);float w=vn(q*1.3+vec2(uTime*.02,0.))+.5*vn(q*3.1-uTime*.03);float b=pow(max(0.,1.-abs(w-.78)*5.),2.)*smoothstep(.04,.3,d.y)*smoothstep(1.,.5,d.y);c+=mix(vec3(.10,.75,.62),vec3(.62,.16,.95),smoothstep(.15,.6,d.y))*b*sk*.42;}}
 if(d.y>.0){
  if(str>0.){vec3 q=d*180.;vec3 i=floor(q);float r=h31(i);vec3 o=fract(q)-.5;
   float st=smoothstep(.12,.0,length(o))*step(.985,r);c+=str*st*(.6+.6*sin(uTime*3.*r+r*90.))*vec3(.8,.9,1.2)*2.*smoothstep(0.,.2,d.y);
   float mw=fbm(d.xz/(d.y+.4)*2.+3.);c+=str*vec3(.10,.09,.2)*mw*mw*smoothstep(0.,.5,d.y);}
  if(uCloudOn>.5){
   // ray-marched clouds kept in a slowly refreshed hemisphere map: r sunlit, g sky-lit, b edge glow, a cover
   vec2 q=d.xz/(1.+d.y)*.49+.5;vec4 k=mix(texture2D(tCloudA,q),texture2D(tCloudB,q),uCloudMix);
   if(uCloudOn>1.5){vec4 b=vec4(0.);for(int i=0;i<8;i++){float a=float(i)*2.4,r=.0022*sqrt(float(i)+1.);vec2 o=q+vec2(cos(a),sin(a))*r;b+=mix(texture2D(tCloudA,o),texture2D(tCloudB,o),uCloudMix);}k=mix(k,b*.125,.85);k.a*=.9;}
   float f=smoothstep(.0,.16,d.y);
   vec3 cl=cL*k.r*1.25+mix(cD,mix(uZenith,uZenB,sk),.25)*k.g*1.05+sC*k.b*(pow(s,5.)*1.6+pow(s,40.)*3.)+vec3(.6,.7,1.)*uFlash*k.a*.9;
   cl=mix(mix(uHorizon,uHorB,sk)*k.a,cl,smoothstep(.0,.3,d.y)*.75+.25);
   c=c*(1.-k.a*f)+cl*f;c+=uSunCol*(smoothstep(.99925,.9997,s)*16.+pow(s,900.)*1.5)*(1.-k.a);if(uRainbow>0.){vec3 ax=normalize(vec3(-uSunDir.x,-.22,-uSunDir.z));float an=acos(clamp(dot(d,ax),-1.,1.));float q=(an-.70)/.075;if(q>0.&&q<1.)c+=clamp(vec3(1.5-abs(q*4.-3.4),1.4-abs(q*4.-2.1),1.5-abs(q*4.-.8)),0.,1.)*sin(q*3.1416)*.34*uRainbow*smoothstep(-.02,.12,d.y);}return c;
  }
  vec2 uv=d.xz/(d.y+.12)*1.1+uTime*.006*vec2(1.,.4);
  float n=fbm(uv+fbm(uv*1.7)*.5);
  if(detail>.5)n=n*.8+fbm(uv*4.+uTime*.01)*.25;
  float cov=smoothstep(1.-uCloudCov,1.-uCloudCov+.38,n+.08);
  float dens=smoothstep(1.-uCloudCov,1.3-uCloudCov*.4,n+.12);
  float nl=fbm(uv+uSunDir.xz*.18);
  float lit=clamp(.55+(n-nl)*3.,0.,1.);
  vec3 cc=mix(cD,cL,lit*(1.-dens*.55))+sC*pow(s,10.)*.5*(1.-dens)+vec3(.6,.7,1.)*uFlash*n*2.;
  c=mix(c,cc,cov*smoothstep(.0,.22,d.y)*.95);
  c+=uSunCol*smoothstep(.9993,.9997,s)*14.*(1.-cov);
 }
 return c;
}`;

export const atmosUniforms = () => { const o = {}; for (const k of ['uTime', 'uSunDir', 'uSunCol', 'uZenith', 'uHorizon', 'uCloudLit', 'uCloudDark', 'uCloudCov', 'uStars', 'uFlash', 'uFogD', 'uFogY', 'uFogK', 'uFogTint', 'tCloudA', 'tCloudB', 'uCloudMix', 'uCloudOn', 'uRainbow', 'tSky', 'uSkyOn', 'uZenB', 'uHorB', 'uSplit']) o[k] = G[k]; return o; };

/** Marches a cloud slab for one texel of the hemisphere map. */
export const CLOUD_FS = /* glsl */`varying vec2 vUv;uniform float uTime,uCloudCov;uniform vec3 uSunDir;${NOISE}
float f3(vec3 p){float a=.5,v=0.;for(int i=0;i<4;i++){v+=a*vn3(p);p=mat3(.0,1.6,1.2,-1.6,.72,-.96,-1.2,-.96,1.28)*p+1.7;a*=.5;}return v;}
float dn(vec3 p,float fine){float h=clamp((p.y-1.)/.62,0.,1.);vec3 q=p*vec3(1.05,1.5,1.05)+vec3(uTime*.007,0.,uTime*.003);
 float b=f3(q*1.25);float cov=mix(.67,.33,uCloudCov);float s=smoothstep(cov-.02,cov+.22,b-.10*h+.06*(1.-h))*smoothstep(0.,.12,h)*smoothstep(1.,.45,h);
 if(fine>.5&&s>.01)s=max(s-(1.-s)*.62*(1.-abs(vn3(q*9.)*2.-1.))*.7-(1.-s)*.3*vn3(q*21.),0.);return s;}
void main(){vec2 q=(vUv-.5)/.49;float r2=dot(q,q);if(r2>1.08){gl_FragColor=vec4(0.);return;}
 vec3 d=normalize(vec3(2.*q.x,max(1.-r2,0.),2.*q.y));float iy=1./(d.y+.13);float t0=iy,t1=1.62*iy;const int N=26;float dt=(t1-t0)/float(N);
 float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));float T=1.;vec3 L=vec3(0.);vec3 sd=normalize(uSunDir+vec3(0.,.12,0.));
 for(int i=0;i<N;i++){float t=t0+(float(i)+j)*dt;vec3 p=vec3(d.x*t,1.+(t-t0)/(t1-t0)*.62,d.z*t);float s=dn(p,1.);if(s<.01)continue;
  float o=0.;for(int k=1;k<=4;k++)o+=dn(p+sd*float(k*k)*.045,0.)*float(k)*.045*2.;
  float be=exp(-o*5.5)*.75+exp(-o*1.3)*.25;float pw=1.-exp(-s*7.);float a=1.-exp(-s*min(dt,.12)*30.);float h=(p.y-1.)/.62;
  L+=T*a*vec3(be*mix(.55,1.,pw),.42+.58*h,exp(-o*3.)*(1.-s));T*=1.-a;if(T<.02)break;}
 gl_FragColor=vec4(L,1.-T);}`;
