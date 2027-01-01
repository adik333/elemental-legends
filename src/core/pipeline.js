// Frame pipeline: opaque -> AO -> fog resolve -> transparent/FX -> view model -> distortion -> bloom/god rays -> grade.
import * as THREE from 'three';
import { NOISE, ATMOS_PARS, atmosUniforms, G } from './shaderlib.js';

export const LAYER = { OPAQUE: 0, FX: 1, DISTORT: 2 };
const VS = `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const pass = (fs, uniforms, extra = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false, ...extra });

const B4 = `float b4(vec2 p){ivec2 i=ivec2(p)&3;int k=i.x+i.y*4;const float B[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);return (B[k]+.5)/16.;}`;
const IGN = `float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}`;
// r: ambient occlusion from two search radii, g: short-range contact shadow towards the sun
const AO_FS = `varying vec2 vUv;uniform sampler2D tDepth;uniform mat4 uProjInv,uProj;uniform vec2 uRes;uniform vec3 uSunV;uniform float uCS;${B4}
vec3 vp(vec2 uv){float d=texture2D(tDepth,uv).x;vec4 p=uProjInv*vec4(vec3(uv,d)*2.-1.,1.);return p.xyz/p.w;}
void main(){vec3 p=vp(vUv);if(-p.z>160.){gl_FragColor=vec4(1.);return;}
 vec2 e=1./uRes;vec3 r=vp(vUv+vec2(e.x,0.))-p,l=p-vp(vUv-vec2(e.x,0.)),u=vp(vUv+vec2(0.,e.y))-p,d=p-vp(vUv-vec2(0.,e.y));
 vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(u.z)<abs(d.z)?u:d));
 float g=b4(gl_FragCoord.xy),occ=0.;
 for(int i=0;i<AO_N;i++){float big=mod(float(i),2.);float rad=big>.5?2.2:.55;float sr=clamp(rad*uProj[1][1]*.5/-p.z,.002,.2);float a=(float(i)+g)*2.39996;float q=(floor(float(i)*.5)+.4+g*.6)/float(AO_N/2);vec2 o=vec2(cos(a),sin(a)*uRes.x/uRes.y)*sr*q;
  vec3 v=vp(vUv+o)-p;float dd=dot(v,v);occ+=max(dot(v,n)/sqrt(dd+1e-4)-.10-.004*-p.z,0.)*smoothstep(rad*rad*1.6,rad*rad*.1,dd)*(big>.5?1.15:.95);}
 float ao=pow(clamp(1.-occ*1.55/float(AO_N),0.,1.),1.5);
 float cs=1.;if(uCS>.5&&-p.z<45.){float nl=dot(n,uSunV);if(nl>.03){float L=max(.28,-p.z*.022);vec3 q=p+n*(.006+.0016*-p.z);vec3 st=uSunV*L/9.;q+=st*g;for(int i=0;i<9;i++){vec4 c=uProj*vec4(q,1.);vec2 k=c.xy/c.w*.5+.5;float z=vp(k).z-q.z;if(z>.004-.0012*p.z&&z<.10+L*.35){cs=0.;break;}q+=st;}cs=mix(cs,1.,smoothstep(28.,45.,-p.z));}}
 gl_FragColor=vec4(ao,cs,0.,1.);}`;
const AOBLUR_FS = `varying vec2 vUv;uniform sampler2D tAO,tDepth;uniform vec2 uRes,uNF;float lz(vec2 u){float d=texture2D(tDepth,u).x*2.-1.;return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-d*(uNF.y-uNF.x));}
void main(){float z=lz(vUv);vec3 s=vec3(0.);for(int x=-1;x<=2;x++)for(int y=-1;y<=2;y++){vec2 u=vUv+vec2(x,y)/uRes;float w=1./(.02+abs(lz(u)-z)/(z*.04+.02));s+=vec3(texture2D(tAO,u).rg,1.)*w;}gl_FragColor=vec4(s.rg/s.b,0.,1.);}`;

const SUNSHADOW = `
#include <packing>
uniform sampler2D tNear,tFar;uniform mat4 uNearM,uFarM;uniform float uFarOn;
float farS(vec3 w,float j){vec3 q=(uFarM*vec4(w,1.)).xyz;if(uFarOn<.5||any(greaterThan(abs(q-.5),vec3(.498))))return 1.;float s=0.;for(int i=0;i<4;i++){float a=(float(i)+j)*1.5708;s+=step(q.z-.0011,texture2D(tFar,q.xy+vec2(cos(a),sin(a))*(.5+j)*.00042).x);}return s*.25;}
float nearW(vec3 w){vec3 q=(uNearM*vec4(w,1.)).xyz;vec2 e=abs(q.xy-.5)*2.;return smoothstep(.99,.88,max(e.x,e.y))*step(abs(q.z-.5),.5);}
float sunS(vec3 w,float j){vec3 q=(uNearM*vec4(w,1.)).xyz;if(all(lessThan(abs(q-.5),vec3(.495))))return step(q.z-.002,unpackRGBAToDepth(texture2D(tNear,q.xy)));return farS(w,j);}`;
// Sunlight scattered by the air, marched through the shadow maps
const VOL_FS = `varying vec2 vUv;uniform sampler2D tDepth;uniform mat4 uProjInv,uCamW;uniform vec3 uCam,uSunDir;uniform float uFogD,uFogY,uFogK;${B4}${SUNSHADOW}
void main(){float d=texture2D(tDepth,vUv).x;vec4 p=uProjInv*vec4(vec3(vUv,d)*2.-1.,1.);p.xyz/=p.w;float D=min(length(p.xyz),VOL_R);vec3 dir=normalize(mat3(uCamW)*p.xyz);float j=b4(gl_FragCoord.xy);float a=0.,pt=0.;
 for(int i=0;i<VOL_N;i++){float t=D*pow((float(i)+j)/float(VOL_N),1.6);vec3 w=uCam+dir*t;float dn=.45+.9*exp(-max(w.y-uFogY,0.)*uFogK*1.6);a+=sunS(w,j)*dn*exp(-t*uFogD*1.4)*(t-pt);pt=t;}
 float c=dot(dir,uSunDir);float ph=.04+.30*pow(.51/(1.49-1.4*c),1.5);gl_FragColor=vec4(vec3(a*ph*uFogD),1.);}`;
const BLUR4_FS = `varying vec2 vUv;uniform sampler2D tSrc;uniform vec2 uRes;void main(){float s=0.;for(int x=-1;x<=2;x++)for(int y=-1;y<=2;y++)s+=texture2D(tSrc,vUv+vec2(x,y)/uRes).x;gl_FragColor=vec4(vec3(s/16.),1.);}`;

const RESOLVE_FS = `varying vec2 vUv;uniform float uInk3;uniform sampler2D tColor,tDepth,tAO,tVol;uniform mat4 uProjInv,uCamW;uniform vec3 uCam;uniform float uAO,uVol,uSunK,uTime;uniform vec2 uRes,uNF;
${NOISE}${ATMOS_PARS}${IGN}${SUNSHADOW}
vec3 ok3(vec3 c){return any(isnan(c))?vec3(0.):min(c,vec3(60.));}
float mx3(vec2 o){vec3 q=ok3(texture2D(tColor,vUv+o/uRes).rgb);return max(q.r,max(q.g,q.b));}
void main(){vec4 c=texture2D(tColor,vUv);c.rgb=ok3(c.rgb);{float m=max(c.r,max(c.g,c.b));if(m>.6){float n=max(max(mx3(vec2(1.,0.)),mx3(vec2(-1.,0.))),max(mx3(vec2(0.,1.)),mx3(vec2(0.,-1.))));c.rgb*=min(1.,(n*1.6+.12)/m);}}float d=texture2D(tDepth,vUv).x;gl_FragDepth=d;
 vec4 p=uProjInv*vec4(vec3(vUv,d)*2.-1.,1.);p.xyz/=p.w;float dist=length(p.xyz);vec3 dir=normalize(mat3(uCamW)*p.xyz);vec3 w=uCam+dir*dist;vec3 gn=cross(dFdx(w),dFdy(w));
 if(d<.99999){vec2 a=mix(vec2(1.),texture2D(tAO,vUv).xy,uAO);float lum=dot(c.rgb,vec3(.3));float lit=clamp(lum*.35-.3,0.,1.);
  vec3 al=clamp(c.rgb/(.25+lum*3.),0.,1.);c.rgb*=mix(vec3(a.x)+al*a.x*(1.-a.x)*.55,vec3(1.),lit);
  vec3 sh=mix(vec3(.56,.64,.80),vec3(1.),1.-uSunK*.9);c.rgb*=mix(sh*.5+.5,vec3(1.),mix(a.y,1.,lit));
  if(uFarOn>.5){float nl=smoothstep(.0,.25,dot(gn/max(length(gn),1e-9),uSunDir));float fw=(1.-nearW(w))*nl;if(fw>.01)c.rgb*=mix(sh,vec3(1.),mix(1.,farS(w,ign(gl_FragCoord.xy)),fw));
   float cl=smoothstep(.45,.75,vn(w.xz*.011+uTime*.012)*.65+vn(w.xz*.031-uTime*.01)*.35);c.rgb*=mix(vec3(1.),sh*.35+.65,cl*uCloudCov*uSunK);}
  }
 if(d<.99999)c.rgb=applyFog(c.rgb,uCam,dir,dist);
 c.rgb+=texture2D(tVol,vUv).x*uSunCol*uVol;
 c.rgb=min(c.rgb,vec3(60.));if(uInk3>.5)c.rgb=pow(max(c.rgb,0.)/(1.+max(c.rgb,0.)*.35),vec3(.4545));gl_FragColor=c;}`;

const DOF_FS = `varying vec2 vUv;uniform sampler2D tSrc,tDepth;uniform vec2 uRes,uNF;uniform float uK,uFz;${IGN}
float lz(vec2 u){float d=texture2D(tDepth,u).x*2.-1.;return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-d*(uNF.y-uNF.x));}
float coc(float z,float f){return clamp(abs(z-f)/z*min(1.,5.5/f)*1.1-.10,0.,1.);}
void main(){float f=1e4;for(int i=0;i<5;i++)f=min(f,lz(vec2(.5)+vec2(i==1?.05:i==2?-.05:0.,i==3?.06:i==4?-.06:0.)));f=uFz>0.?uFz:clamp(f,1.2,60.);float z=lz(vUv),c0=coc(z,f);vec3 s=texture2D(tSrc,vUv).rgb;float w=1.;float g=ign(gl_FragCoord.xy)*6.283;
 for(int i=0;i<24;i++){float q=sqrt((float(i)+.5)/24.),a=float(i)*2.39996+g;vec2 u=vUv+vec2(cos(a),sin(a)*uRes.x/uRes.y)*q*.0085*uK;float zz=lz(u);float c=coc(zz,f);if(zz>z)c=min(c,c0);float k=smoothstep(q-.25,q+.05,c);vec3 t=min(texture2D(tSrc,u).rgb,vec3(12.));s+=t*k;w+=k;}
 gl_FragColor=vec4(s/w,1.);}`;
/** A round brush: eight soft petals of one disc, the calmest petals paint the point. The petals never change, so their weights are worked out here and the shader only adds. */
const BRUSH = (() => {
  const P = [], sum = new Float64Array(8); for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) { const d = (x * x + y * y) / 9; if (d > 1.12) continue; const quad = (X, Y) => { const ex = .6667 - 3.45 * X * X, ey = .6667 - 3.45 * Y * Y; return [Y + ex, -X + ey, -Y + ex, X + ey].map(q => Math.max(q, 0) ** 2); }, a = quad(x / 3, y / 3), b = quad(.70711 * (x - y) / 3, .70711 * (x + y) / 3), g = Math.exp(-2.2 * d) / Math.max([...a, ...b].reduce((i, j) => i + j), 1e-4), w = a.flatMap((q, i) => [q * g, b[i] * g]); w.forEach((q, i) => { sum[i] += q; }); P.push([x, y, w]); }
  const f = q => q.toFixed(5), all = n => Array.from({ length: 8 }, (_, k) => n + k + '=vec3(0.)').join();
  return `vec3 brush(vec2 r,vec3 c0){vec3 c,s,${all('m')},${all('q')};\n` + P.map(([x, y, w]) => `c=${x || y ? `texture2D(tSrc,vUv+vec2(${x}.,${y}.)*r).rgb` : 'c0'};s=c*c;` + w.map((q, k) => q / sum[k] > 2e-4 ? `m${k}+=c*${f(q / sum[k])};q${k}+=s*${f(q / sum[k])};` : '').join('')).join('\n')
    + '\nvec4 o=vec4(0.);float w;' + sum.reduce((t, _, k) => t + `s=abs(q${k}-m${k}*m${k});w=1./((s.r+s.g+s.b)*600.+.05);w*=w;w*=w;o+=vec4(m${k}*w,w);`, '') + 'return o.rgb/o.a;}\n';
})();
// Hand-drawn look for solid things: a brush filter that flattens texture into strokes, stepped light, coloured shade and an ink line on every edge.
// Runs before fire, water and air are drawn, so magic glows over the drawing instead of being outlined.
const TOON_FS = `varying vec2 vUv;uniform sampler2D tSrc,tDepth;uniform vec2 uRes,uNF;uniform float uInk,uPaint,uStep,uRound;uniform vec3 uShade;
float lz(vec2 u){float d=texture2D(tDepth,u).x*2.-1.;return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-d*(uNF.y-uNF.x));}
vec3 l3(vec3 c){c=pow(max(c,0.),vec3(2.2));return c/max(1.-c*.35,vec3(.05));}
void sec(vec2 o,vec2 r,out vec3 m,out float v){vec3 s=vec3(0.),q=vec3(0.);for(int x=0;x<3;x++)for(int y=0;y<3;y++){vec3 c=texture2D(tSrc,vUv+(o+vec2(x,y)*sign(o))*r).rgb;s+=c;q+=c*c;}m=s/9.;vec3 d=abs(q/9.-m*m);v=d.r+d.g+d.b;}
${BRUSH}// alpha: .5 for the ground, 1 for things, 2 for people, 8 for leaves and grass
float ma(vec2 o){return texture2D(tSrc,vUv+o).a;}float chr(float a){return smoothstep(1.15,1.6,a)*step(a,2.3);}
void main(){float D=texture2D(tDepth,vUv).x;gl_FragDepth=D;float z=lz(vUv);vec4 raw=texture2D(tSrc,vUv);float k=uRes.y/1080.;vec3 c=raw.rgb;vec2 e=max(1.,k*1.3)*vec2(1.)/uRes;float me=chr(raw.a);
 vec4 na=vec4(ma(vec2(e.x,0.)),ma(vec2(-e.x,0.)),ma(vec2(0.,e.y)),ma(vec2(0.,-e.y)));float who=max(me,max(max(chr(na.x),chr(na.y)),max(chr(na.z),chr(na.w)))),am=max(raw.a,max(max(na.x,na.y),max(na.z,na.w))),fol=step(2.3,am),gr=1.-smoothstep(.60,.85,am);
 float far=smoothstep(7.,55.,z);vec2 r=(1.+far*.9)*max(k,.55)/uRes;
 if(uRound>.5){vec3 p=brush(r,c);c=mix(c,p,uPaint*mix(mix(.72,1.,far),.45,me));}else{vec3 m0,m1,m2,m3;float a,b,d,q;sec(vec2(.01,.01),r,m0,a);sec(vec2(-.01,.01),r,m1,b);sec(vec2(.01,-.01),r,m2,d);sec(vec2(-.01,-.01),r,m3,q);
  vec4 w=1./(vec4(a,b,d,q)*600.+.05);w=w*w;w/=dot(w,vec4(1.));vec3 p=m0*w.x+m1*w.y+m2*w.z+m3*w.w;c=mix(c,p,uPaint*mix(mix(.72,1.,far),.45,me));}
 if(D<.99999){float l=dot(c,vec3(.3,.59,.11));float n=6.5,q=l*n,f=floor(q),t=q-f;float s=(f+.10+.9*smoothstep(.32,.68,t))/n;float kk=uStep*smoothstep(.02,.10,l)*mix(1.,.3,me);float nl=mix(l,s,kk);c*=nl/max(l,1e-3);
  c=mix(vec3(nl),c,mix(1.17,1.22,me));c=mix(c,c*uShade+uShade*.022,(1.-smoothstep(.10,.42,nl))*.6*uStep);c*=1.035;}
 if(uInk>0.&&z<uNF.y*.6){e*=mix(1.,.75,far);float iz=1./z;vec4 A=1./vec4(lz(vUv+vec2(0.,e.y)),lz(vUv+e),lz(vUv+vec2(e.x,0.)),lz(vUv+vec2(e.x,-e.y))),B=1./vec4(lz(vUv-vec2(0.,e.y)),lz(vUv-e),lz(vUv-vec2(e.x,0.)),lz(vUv+vec2(-e.x,e.y)));
  vec4 g4=abs(A+B-2.*iz)*z;float g=max(max(g4.x,g4.z),max(g4.y,g4.w)*.75),th=mix(mix(.030,.10,smoothstep(4.,120.,z)),.016,who);
  float i=smoothstep(th,th*2.6,g)*(1.-smoothstep(160.,900.,z))*step(max(max(max(A.x,A.y),max(A.z,A.w)),max(max(B.x,B.y),max(B.z,B.w))),iz*2.2+1e-4);
  // leaves and grass change depth at every step around the point; a real outline splits the ring in two
  vec4 sa=step(A*z,vec4(1.-th)),sb=step(B*z,vec4(1.-th));float tr=abs(sa.x-sa.y)+abs(sa.y-sa.z)+abs(sa.z-sa.w)+abs(sa.w-sb.x)+abs(sb.x-sb.y)+abs(sb.y-sb.z)+abs(sb.z-sb.w)+abs(sb.w-sa.x);
  float leaf=smoothstep(.0,.05,min(c.g-c.r*.93,c.g-c.b*1.16));vec4 tk=step(A*z,vec4(1.-th))*step(B*z,vec4(1.-th));i*=mix(mix(1.,.22,smoothstep(2.5,4.5,tr))*mix(1.,.0,leaf*(1.-far*.55))*(1.-.8*max(max(tk.x,tk.y),max(tk.z,tk.w))),1.,who);i*=mix(1.,.75*smoothstep(.34,.60,g)*(1.-smoothstep(2.5,5.,tr)),fol*(1.-me));i*=mix(1.,smoothstep(.20,.50,g),gr);vec3 ink=mix(c*vec3(.40,.34,.42),c*vec3(.15,.11,.14),max(who,.0));c=mix(c,ink,i*uInk*mix(1.,.5,smoothstep(20.,160.,z)));}
 gl_FragColor=vec4(l3(c),1.);}`;
const LUM_FS = `varying vec2 vUv;uniform sampler2D tSrc;uniform float uA;void main(){float s=0.,w=0.;for(int x=0;x<9;x++)for(int y=0;y<7;y++){vec2 u=(vec2(x,y)+.5)/vec2(9.,7.);vec2 c=u-.5;float k=exp(-dot(c,c)*3.);s+=log(clamp(dot(texture2D(tSrc,u).rgb,vec3(.25,.6,.15)),.012,2.5))*k;w+=k;}float e=exp(s/w);if(isnan(e)||isinf(e))discard;gl_FragColor=vec4(vec3(e),uA);}`;
// Edge smoothing followed by contrast-adaptive sharpening
const AA_FS = `varying vec2 vUv;uniform sampler2D tSrc;uniform vec2 uRes;uniform float uSharp;uniform vec2 uEdge;float L(vec3 c){return dot(c,vec3(.299,.587,.114));}
void main(){vec2 e=1./uRes;vec3 m=texture2D(tSrc,vUv).rgb,n=texture2D(tSrc,vUv+vec2(0.,e.y)).rgb,s=texture2D(tSrc,vUv-vec2(0.,e.y)).rgb,r=texture2D(tSrc,vUv+vec2(e.x,0.)).rgb,l=texture2D(tSrc,vUv-vec2(e.x,0.)).rgb;
 float a=L(texture2D(tSrc,vUv+vec2(-e.x,e.y)).rgb),b=L(texture2D(tSrc,vUv+e).rgb),c=L(texture2D(tSrc,vUv-e).rgb),d=L(texture2D(tSrc,vUv+vec2(e.x,-e.y)).rgb),M=L(m),N=L(n),S=L(s),E=L(r),W=L(l);
 float mn=min(M,min(min(N,S),min(E,W))),mx=max(M,max(max(N,S),max(E,W)));vec3 o=m;
 if(mx-mn>max(uEdge.x,mx*uEdge.y)){vec2 g=vec2(-((a+b)-(c+d)),((a+c)-(b+d)));float rd=max((a+b+c+d)*.03,.008);float im=1./(min(abs(g.x),abs(g.y))+rd);g=clamp(g*im,-7.,7.)*e;vec3 A=.5*(texture2D(tSrc,vUv-g/6.).rgb+texture2D(tSrc,vUv+g/6.).rgb),B=A*.5+.25*(texture2D(tSrc,vUv-g*.5).rgb+texture2D(tSrc,vUv+g*.5).rgb);float lb=L(B);o=(lb<mn||lb>mx)?A:B;}
 else{vec3 lo=min(m,min(min(n,s),min(r,l))),hi=max(m,max(max(n,s),max(r,l)));vec3 k=sqrt(clamp(min(lo,1.-hi)/max(hi,1e-3),0.,1.))*-.19*uSharp;o=clamp((m+(n+s+r+l)*k)/(1.+4.*k),0.,1.);}
 gl_FragColor=vec4(o,1.);}`;

// Edge-following enlargement of a smaller frame to the full screen (after AMD FSR 1, MIT): lines of the drawing stay lines.
const ENL_FS = `varying vec2 vUv;uniform sampler2D tSrc;uniform vec2 uRes;vec3 T(vec2 p){return texture2D(tSrc,(p+.5)/uRes).rgb;}float L(vec3 c){return dot(c,vec3(.5,1.,.5));}
void dirs(inout vec2 d,inout float len,float w,float a,float b,float c,float e,float f){vec2 k=vec2(max(abs(e-c),abs(c-b)),max(abs(f-c),abs(c-a))),g=vec2(e-b,f-a);d+=g*w;vec2 q=clamp(abs(g)/max(k,1e-5),0.,1.);q*=q;len+=(q.x+q.y)*w;}
void tap(inout vec4 s,vec2 o,vec2 d,vec2 len,float lob,float cl,vec3 c){vec2 v=vec2(dot(o,d),dot(o,vec2(-d.y,d.x)))*len;float r=min(dot(v,v),cl),b=.4*r-1.,a=lob*r-1.;b=1.5625*b*b-.5625;float w=b*a*a;s+=vec4(c*w,w);}
void main(){vec2 p=vUv*uRes-.5,f=floor(p);p-=f;vec3 b=T(f+vec2(0.,-1.)),c=T(f+vec2(1.,-1.)),e=T(f+vec2(-1.,0.)),F=T(f),g=T(f+vec2(1.,0.)),h=T(f+vec2(2.,0.)),i=T(f+vec2(-1.,1.)),j=T(f+vec2(0.,1.)),k=T(f+1.),l=T(f+vec2(2.,1.)),n=T(f+vec2(0.,2.)),o=T(f+vec2(1.,2.));
 float B=L(b),C=L(c),E=L(e),X=L(F),G=L(g),H=L(h),I=L(i),J=L(j),K=L(k),M=L(l),N=L(n),O=L(o);vec2 d=vec2(0.);float len=0.;dirs(d,len,(1.-p.x)*(1.-p.y),B,E,X,G,J);dirs(d,len,p.x*(1.-p.y),C,X,G,H,K);dirs(d,len,(1.-p.x)*p.y,X,I,J,K,N);dirs(d,len,p.x*p.y,G,J,K,M,O);
 float q=dot(d,d);d=q<3e-5?vec2(1.,0.):d/sqrt(q);len*=.5;len*=len;float st=1./max(abs(d.x),abs(d.y));vec2 l2=vec2(1.+(st-1.)*len,1.-.5*len);float lob=.5-.29*len,cl=1./lob;vec4 s=vec4(0.);
 tap(s,vec2(0.,-1.)-p,d,l2,lob,cl,b);tap(s,vec2(1.,-1.)-p,d,l2,lob,cl,c);tap(s,vec2(-1.,1.)-p,d,l2,lob,cl,i);tap(s,vec2(0.,1.)-p,d,l2,lob,cl,j);tap(s,-p,d,l2,lob,cl,F);tap(s,vec2(-1.,0.)-p,d,l2,lob,cl,e);tap(s,vec2(1.,1.)-p,d,l2,lob,cl,k);tap(s,vec2(2.,1.)-p,d,l2,lob,cl,l);tap(s,vec2(2.,0.)-p,d,l2,lob,cl,h);tap(s,vec2(1.,0.)-p,d,l2,lob,cl,g);tap(s,vec2(1.,2.)-p,d,l2,lob,cl,o);tap(s,vec2(0.,2.)-p,d,l2,lob,cl,n);
 gl_FragColor=vec4(clamp(s.rgb/s.a,min(min(F,g),min(j,k)),max(max(F,g),max(j,k))),1.);}`;
const DOWN_FS = `varying vec2 vUv;uniform sampler2D tSrc;uniform vec2 uTexel;uniform float uFirst;
vec3 ok3(vec3 c){return any(isnan(c))?vec3(0.):min(c,vec3(60.));}
vec3 s(vec2 o){vec3 c=texture2D(tSrc,vUv+o*uTexel).rgb;if(uFirst>.5){c=ok3(c);float b=max(c.r,max(c.g,c.b));float k=max(b-1.15,0.);c*=k/(b+1e-4);c=min(c,vec3(14.));c/=1.+b*.04;}return c;}
void main(){vec3 a=s(vec2(0.))*.25+(s(vec2(-1.,-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.,1.)))*.125+(s(vec2(-2.,0.))+s(vec2(2.,0.))+s(vec2(0.,2.))+s(vec2(0.,-2.)))*.0625;gl_FragColor=vec4(a,1.);}`;
const UP_FS = `varying vec2 vUv;uniform sampler2D tSrc;uniform vec2 uTexel;uniform float uK;
void main(){vec3 a=vec3(0.);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){float w=(x==0?2.:1.)*(y==0?2.:1.);a+=texture2D(tSrc,vUv+vec2(x,y)*uTexel).rgb*w;}gl_FragColor=vec4(a/16.*uK,1.);}`;
const RAYS_FS = `varying vec2 vUv;uniform sampler2D tDepth,tSrc;uniform vec2 uSun;uniform float uI;
void main(){vec2 d=(uSun-vUv)/22.;vec2 p=vUv+d*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.067,.0058))));float a=0.,w=1.,t=0.;
 for(int i=0;i<22;i++){if(p.x>0.&&p.x<1.&&p.y>0.&&p.y<1.){float s=step(.99999,texture2D(tDepth,p).x);a+=s*w*min(dot(texture2D(tSrc,p).rgb,vec3(.33)),1.6);}t+=w;w*=.955;p+=d;}
 gl_FragColor=vec4(vec3(a/t*uI*smoothstep(1.3,.1,distance(vUv,uSun))),1.);}`;

const FINAL_FS = `varying vec2 vUv;uniform sampler2D tDepth;uniform mat4 uRe;uniform float uMB,uNearZ;uniform sampler2D tColor,tBloom,tRays,tDist,tLum;uniform float uAdapt;uniform vec3 uSunC,uLift,uGain,uTint,uHurt;uniform vec2 uRes;
uniform float uTime,uExp,uSat,uCon,uBloom,uVig,uDamage,uFlashW,uAberr,uSpeed,uFade,uGrain,uUnder,uLow,uImp,uImpK,uRush;uniform vec2 uImpC;uniform vec3 uImpT;
${NOISE}
// Film stock: ACES response, so highlights roll off like on a cinema print and shadows keep weight
const mat3 A1=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777),A2=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);
vec3 aces(vec3 v){v=A1*v;return clamp(A2*((v*(v+.0245786)-.000090537)/(v*(.983729*v+.4329510)+.238081)),0.,1.);}
vec3 film(vec3 x){x*=1.42;float p=max(x.r,max(x.g,x.b));vec3 h=x/max(p,1e-4);float sat=1.-min(h.r,min(h.g,h.b)),c=aces(vec3(p)).x;vec3 r=aces(x);r=mix(r,h*c,.22);
 // glowing gas: deep orange to golden, never pink or paper-white
 float e=1.02-.66*smoothstep(1.5,24.,p);vec3 f=pow(max(h,1e-4),vec3(1.,e,e*1.35))*c;return mix(r,f,smoothstep(.42,.74,sat)*step(h.b,h.r)*smoothstep(2.4,5.,p));}
void main(){vec2 c=vUv-.5;vec3 di=texture2D(tDist,vUv).xyz;di.xy/=max(1.,length(di.xy));vec2 uv=vUv+(di.xy)*.045;
 if(uUnder>0.)uv+=vec2(sin(vUv.y*18.+uTime*2.),cos(vUv.x*16.+uTime*1.7))*.004*uUnder;
 float r2=dot(c,c);vec2 ab=c*r2*(uAberr*.05+.0015)+di.xy*.004;
 vec3 col=vec3(texture2D(tColor,uv+ab).r,texture2D(tColor,uv).g,texture2D(tColor,uv-ab).b);
 // shutter: smear along the way each point travelled on screen since the last frame; the hero in front stays crisp
 if(uMB>0.){float z=texture2D(tDepth,uv).x;if(z>uNearZ){vec4 q=uRe*vec4(uv*2.-1.,z*2.-1.,1.);vec2 v=(uv-(q.xy/q.w*.5+.5))*uMB;float l=length(v);v*=min(1.,.035/max(l,1e-5));if(l>.0008){float j=h21(gl_FragCoord.xy)-.5,w=1.;for(int i=0;i<7;i++){vec2 u=uv+v*((float(i)+.5+j)/7.-.5);float k=step(uNearZ,texture2D(tDepth,u).x);col+=min(texture2D(tColor,u).rgb,vec3(20.))*k;w+=k;}col/=w;}}}
 if(uSpeed>0.){vec3 s=vec3(0.);for(int i=1;i<=6;i++)s+=texture2D(tColor,uv-c*float(i)*.018*uSpeed*smoothstep(.05,.4,r2)).rgb;col=mix(col,s/6.,.75*smoothstep(.02,.25,r2)*min(uSpeed,1.));}
 if(any(isnan(col))||any(isinf(col)))col=vec3(0.);col+=texture2D(tBloom,uv).rgb*uBloom;
 col+=texture2D(tRays,uv).r*uSunC;
 if(uUnder>0.)col=mix(col,col*vec3(.35,.75,.9)+vec3(.0,.05,.08),uUnder);
 col*=uExp*uTint*mix(1.,clamp(pow(.42/max(texture2D(tLum,vec2(.5)).x,.01),.55),.8,1.5),uAdapt);col=film(col);
 col=pow(col,vec3(1./2.2));
 col=col*uGain+uLift*.35*(1.-col);
 float l=dot(col,vec3(.299,.587,.114));col+=vec3(-.010,.002,.014)*(1.-l)*(1.-l)*smoothstep(0.,.10,l);col*=mix(vec3(1.),vec3(1.025,1.,.955),smoothstep(.25,.9,l));col=mix(vec3(l),col,uSat*(1.-uLow*.75));col=(col-.5)*uCon+.5;
 float vg=smoothstep(1.05,.3,sqrt(r2)*(1.+uVig*.4));col*=mix(1.,vg,.3+uVig*.4);
 float edge=smoothstep(.12,.55,sqrt(r2)+vn(vUv*9.+uTime*.4)*.10);
 col=mix(col,uHurt*(.35+.3*vn(vUv*14.)),edge*clamp(uDamage,0.,1.)*.85);
 col=mix(col,vec3(1.),uFlashW);
 // a blow that counts: one frame of ink and paper, then lines that rush away from the point of contact
 if(uImp>0.||uRush>0.){vec2 d=(vUv-uImpC)*vec2(uRes.x/uRes.y,1.);float r=length(d);vec2 q=d/max(r,1e-4);float s=floor(uTime*24.);float n=vn3(vec3(q*7.,s*3.7))*.55+vn3(vec3(q*19.,s*5.1))*.45;
  if(uImp>.62&&uImpK>.8){float g=dot(col,vec3(.299,.587,.114)),t=smoothstep(.40,.46,g+.10*smoothstep(.5,.0,r)),li=smoothstep(.60,.63,n)*smoothstep(.16,.42,r);vec3 ik=uImpT*.10,pa=mix(vec3(1.),uImpT,.22);t=mix(t,1.-t,li);col=mix(ik,pa,t);}
  else{float li=smoothstep(.60,.66,n+.05*uImp)*smoothstep(.24,.62,r)*max(uImp*1.3,uRush);col=mix(col,vec3(1.),clamp(li,0.,1.)*.80);}}
 col+=(h21(gl_FragCoord.xy+fract(uTime)*91.)-.5)*(uGrain*.045+.004);
 gl_FragColor=vec4(col*(1.-uFade),1.);}`;

export class Pipeline {
  constructor(canvas) {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: /[?&]test/.test(location.search) });
    r.autoClear = false; r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.info.autoReset = false;
    this.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    this.quad = new THREE.Mesh(g); this.quad.frustumCulled = false; this.quadScene = new THREE.Scene(); this.quadScene.add(this.quad); this.quadScene.matrixWorldAutoUpdate = false;
    this.scale = 1; this.opts = { msaa: 4, ao: true, rays: true, bloom: true, vol: true, far: 2048, aa: true, contact: true, toon: false };
    this.post = { exposure: 1, sat: 1.12, con: 1.04, bloom: .6, vig: .08, damage: 0, flash: 0, aberr: 0, speed: 0, fade: 0, grain: .12, under: 0, low: 0, rays: .6, vol: 1, dof: 0, sunK: 1, imp: 0, impK: 0, rush: 0, impC: new THREE.Vector2(.5, .5), impT: new THREE.Vector3(1, 1, 1) };
    const T = () => ({ value: null }), W = () => ({ value: new THREE.Vector2() }), M = () => ({ value: new THREE.Matrix4() });
    const V3 = () => ({ value: new THREE.Vector3() }), sh = this.sh = { tNear: T(), tFar: T(), uNearM: M(), uFarM: M(), uFarOn: { value: 0 } };
    this.mAO = pass(AO_FS, { tDepth: T(), uProjInv: M(), uProj: M(), uRes: W(), uSunV: V3(), uCS: { value: 1 } }, { defines: { AO_N: 14 } });
    this.mAOB = pass(AOBLUR_FS, { tAO: T(), tDepth: T(), uRes: W(), uNF: W() });
    this.mVol = pass(VOL_FS, { ...sh, tDepth: T(), uProjInv: M(), uCamW: M(), uCam: V3(), uSunDir: G.uSunDir, uFogD: G.uFogD, uFogY: G.uFogY, uFogK: G.uFogK }, { defines: { VOL_N: 20, VOL_R: '110.' } });
    this.mBl = pass(BLUR4_FS, { tSrc: T(), uRes: W() }); this.mDof = pass(DOF_FS, { tSrc: T(), tDepth: T(), uRes: W(), uNF: W(), uK: { value: 1 }, uFz: { value: 0 } });
    this.mToon = pass(TOON_FS, { tSrc: T(), tDepth: T(), uRes: W(), uNF: W(), uInk: { value: .85 }, uPaint: { value: 1 }, uRound: { value: 1 }, uStep: { value: .75 }, uShade: { value: new THREE.Vector3(.86, .90, 1.14) } }, { depthTest: true, depthWrite: true, depthFunc: THREE.AlwaysDepth });
    this.mLum = pass(LUM_FS, { tSrc: T(), uA: { value: 1 } }, { transparent: true }); this.mAA = pass(AA_FS, { tSrc: T(), uRes: W(), uSharp: { value: .8 }, uEdge: { value: new THREE.Vector2(.045, .13) } }); this.mEnl = pass(ENL_FS, { tSrc: T(), uRes: W() }); this.lumReset = true;
    this.farCam = new THREE.OrthographicCamera(-190, 190, 190, -190, 1, 700); this.farMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false }); this.farAt = null;
    this.mRes = pass(RESOLVE_FS, { uInk3: { value: 0 }, ...atmosUniforms(), ...sh, tVol: T(), uVol: { value: 1 }, uSunK: { value: 1 }, tColor: T(), tDepth: T(), tAO: T(), uProjInv: M(), uCamW: M(), uCam: { value: new THREE.Vector3() }, uAO: { value: 1 }, uRes: W(), uNF: W() }, { depthTest: true, depthWrite: true, depthFunc: THREE.AlwaysDepth });
    this.mDown = pass(DOWN_FS, { tSrc: T(), uTexel: W(), uFirst: { value: 0 } });
    this.mUp = pass(UP_FS, { tSrc: T(), uTexel: W(), uK: { value: 1 } }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation });
    this.mRays = pass(RAYS_FS, { tDepth: T(), tSrc: T(), uSun: W(), uI: { value: 1 } });
    const F = v => ({ value: v }), C = (x, y, z) => ({ value: new THREE.Vector3(x, y, z) });
    this.mFin = pass(FINAL_FS, { tDepth: T(), uRe: M(), uMB: { value: 0 }, uNearZ: { value: 0 }, tColor: T(), tBloom: T(), tRays: T(), tDist: T(), tLum: T(), uAdapt: { value: 1 }, uSunC: G.uSunCol, uLift: C(0, 0, 0), uGain: C(1, 1, 1), uTint: C(1, 1, 1), uHurt: C(.5, .02, .02), uRes: W(), uTime: G.uTime, uExp: F(1), uSat: F(1), uCon: F(1), uBloom: F(.5), uVig: F(.3), uDamage: F(0), uFlashW: F(0), uAberr: F(0), uSpeed: F(0), uFade: F(0), uGrain: F(.5), uUnder: F(0), uLow: F(0), uImp: F(0), uImpK: F(0), uRush: F(0), uImpC: { value: new THREE.Vector2(.5, .5) }, uImpT: C(1, 1, 1) });
    this.black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); this.black.needsUpdate = true;
    this.white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); this.white.needsUpdate = true;
    /** Shared inputs for soft particles and refraction: opaque colour and depth. */
    this.shared = { tSceneColor: T(), tSceneDepth: T(), uScreen: W(), uNearFar: W() };
  }
  setSize(w, h) {
    this.cssW = w; this.cssH = h; const dpr = Math.min(devicePixelRatio || 1, 2);
    const W = Math.max(64, Math.round(w * dpr * this.scale)), H = Math.max(64, Math.round(h * dpr * this.scale)), up = this.opts.aa && this.scale < .985, OW = up ? Math.round(w * dpr) : W, OH = up ? Math.round(h * dpr) : H;
    if (W === this.W && H === this.H && OW === this.OW && OH === this.OH && !this.dirty) return;
    this.W = W; this.H = H; this.OW = OW; this.OH = OH; this.up = up; this.dirty = false;
    this.renderer.setPixelRatio(1); this.renderer.setSize(OW, OH, false);
    for (const t of this.targets || []) { t.depthTexture?.dispose(); t.dispose(); }
    const HF = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    const mk = (w, h, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), { ...HF, ...o });
    const dt = new THREE.DepthTexture(W, H, THREE.UnsignedIntType); dt.minFilter = dt.magFilter = THREE.NearestFilter;
    this.A = mk(W, H, { depthBuffer: true, depthTexture: dt, samples: this.opts.msaa });
    this.B = mk(W, H, { depthBuffer: true });
    this.D = mk(W / 4, H / 4); this.AO1 = mk(W / 2, H / 2, { type: THREE.UnsignedByteType }); this.AO2 = mk(W / 2, H / 2, { type: THREE.UnsignedByteType }); this.R = mk(W / 4, H / 4); const q = this.opts.vol ? 1 : 1e4; this.V1 = mk(W / 2 / q, H / 2 / q); this.V2 = mk(W / 2 / q, H / 2 / q); this.C = mk(W, H); this.L = mk(this.opts.aa ? W : 1, this.opts.aa ? H : 1, { type: THREE.UnsignedByteType }); this.L2 = mk(up ? W : 1, up ? H : 1, { type: THREE.UnsignedByteType }); this.lum ||= mk(1, 1); this.lumReset = true;
    this.mips = []; for (let i = 0, a = W / 2, b = H / 2; i < 6 && b > 6; i++, a /= 2, b /= 2) this.mips.push(mk(a, b));
    this.targets = [this.A, this.B, this.D, this.AO1, this.AO2, this.R, this.V1, this.V2, this.C, this.L, this.L2, ...this.mips];
    const s = this.shared; s.tSceneColor.value = this.A.texture; s.tSceneDepth.value = dt; s.uScreen.value.set(W, H);
  }
  blit(mat, target) { this.quad.material = mat; this.renderer.setRenderTarget(target); this.renderer.render(this.quadScene, this.quadCam); }
  /** Second, wide shadow map for everything beyond the detailed one. Refreshed rarely. */
  _far(scene, camera) {
    const n = this.opts.far, sh = this.sh; if (!n) { sh.uFarOn.value = 0; return; } const r = this.renderer, p = camera.position, d = G.uSunDir.value, now = G.uTime.value;
    if (!this.F || this.F.width !== n) { this.F?.depthTexture.dispose(); this.F?.dispose(); const t = new THREE.DepthTexture(n, n, THREE.UnsignedIntType); this.F = new THREE.WebGLRenderTarget(n, n, { depthTexture: t }); this.farAt = null; sh.tFar.value = t; }
    const A = this.farAt; if (A && A.s === this.farKey && now - A.t < 20 && Math.hypot(A.x - p.x, A.z - p.z) < 45 && d.dot(A.d) > .9999) return;
    const c = this.farCam, u = 380 / n, f = this._fp ||= new THREE.Vector3(); this.farAt = { x: p.x, z: p.z, t: now, d: d.clone(), s: this.farKey }; c.position.copy(d).multiplyScalar(330).add(f.set(Math.round(p.x / u) * u, 0, Math.round(p.z / u) * u)); c.up.set(0, 1, 0); c.lookAt(f); c.updateMatrixWorld(); sh.uFarM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    const hid = []; scene.traverse(o => { if (o.visible && (o.userData.noFar || o.isLight)) { hid.push(o); o.visible = false; } }); const au = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; scene.overrideMaterial = this.farMat; r.setRenderTarget(this.F); r.clear(); c.layers.set(LAYER.OPAQUE); r.render(scene, c); scene.overrideMaterial = null; hid.forEach(o => o.visible = true); r.shadowMap.autoUpdate = au; sh.uFarOn.value = 1;
  }
  render(scene, camera, vmScene, vmCam, sun) {
    const r = this.renderer, o = this.opts, p = this.post; r.info.reset();
    camera.updateMatrixWorld(); this.shared.uNearFar.value.set(camera.near, camera.far);
    // 1. opaque
    scene.matrixWorldAutoUpdate = true; this._far(scene, camera); r.shadowMap.autoUpdate = true; r.setClearColor(0, 1);
    r.setRenderTarget(this.A); r.clear(); camera.layers.set(LAYER.OPAQUE); r.render(scene, camera);
    scene.matrixWorldAutoUpdate = false; r.shadowMap.autoUpdate = false;
    const dt = this.A.depthTexture, sh = this.sh; if (sun?.shadow.map) { sh.tNear.value = sun.shadow.map.texture; sh.uNearM.value.copy(sun.shadow.matrix); }
    // 2. ambient occlusion
    if (o.ao) {
      const u = this.mAO.uniforms; u.tDepth.value = dt; u.uProjInv.value.copy(camera.projectionMatrixInverse); u.uProj.value.copy(camera.projectionMatrix); u.uRes.value.set(this.AO1.width, this.AO1.height); u.uCS.value = o.contact ? 1 : 0; u.uSunV.value.copy(G.uSunDir.value).transformDirection(camera.matrixWorldInverse);
      this.blit(this.mAO, this.AO1); this.mAOB.uniforms.tAO.value = this.AO1.texture; this.mAOB.uniforms.tDepth.value = dt; this.mAOB.uniforms.uNF.value.set(camera.near, camera.far); this.mAOB.uniforms.uRes.value.set(this.AO1.width, this.AO1.height); this.blit(this.mAOB, this.AO2);
    }
    const vol = o.vol && p.vol > 0 && sh.tNear.value; if (vol) { const u = this.mVol.uniforms; u.tDepth.value = dt; u.uProjInv.value.copy(camera.projectionMatrixInverse); u.uCamW.value.copy(camera.matrixWorld); u.uCam.value.setFromMatrixPosition(camera.matrixWorld); this.blit(this.mVol, this.V1); this.mBl.uniforms.tSrc.value = this.V1.texture; this.mBl.uniforms.uRes.value.set(this.V1.width, this.V1.height); this.blit(this.mBl, this.V2); }
    // 3. fog resolve (also re-seeds depth for the transparent pass)
    { const u = this.mRes.uniforms; u.tColor.value = this.A.texture; u.tDepth.value = dt; u.tAO.value = o.ao ? this.AO2.texture : this.white; u.tVol.value = vol ? this.V2.texture : this.black; u.uVol.value = p.vol * .75; u.uSunK.value = p.sunK; u.uRes.value.set(this.W, this.H); u.uNF.value.set(camera.near, camera.far); u.uProjInv.value.copy(camera.projectionMatrixInverse); u.uCamW.value.copy(camera.matrixWorld); u.uCam.value.setFromMatrixPosition(camera.matrixWorld); u.uInk3.value = o.toon ? 1 : 0; this.blit(this.mRes, o.toon ? this.C : this.B); if (o.toon) { const t = this.mToon.uniforms; t.uRound.value = o.aa ? 1 : 0; t.tSrc.value = this.C.texture; t.tDepth.value = dt; t.uRes.value.set(this.W, this.H); t.uNF.value.set(camera.near, camera.far); this.blit(this.mToon, this.B); } }
    // 4. water, particles, spell volumes
    camera.layers.set(LAYER.FX); r.setRenderTarget(this.B); r.render(scene, camera);
    // 5. first-person arms
    if (vmScene) { r.clearDepth(); r.render(vmScene, vmCam); }
    let B = this.B; if (p.dof > .01) { const u = this.mDof.uniforms; u.tSrc.value = B.texture; u.tDepth.value = dt; u.uRes.value.set(this.W, this.H); u.uNF.value.set(camera.near, camera.far); u.uK.value = p.dof; u.uFz.value = p.focus || 0; this.blit(this.mDof, this.C); B = this.C; }
    { const u = this.mLum.uniforms, n = G.uTime.value; u.tSrc.value = B.texture; u.uA.value = this.lumReset ? 1 : 1 - Math.exp(-Math.min(.2, Math.abs(n - (this.lumT || 0))) * 1.6); this.lumT = n; this.lumReset = false; this.blit(this.mLum, this.lum); }
    // 6. heat haze / shock distortion
    r.setRenderTarget(this.D); r.setClearColor(0, 1); r.clear(); camera.layers.set(LAYER.DISTORT); r.render(scene, camera);
    // 7. bloom
    const m = this.mips; if (o.bloom) {
      let src = B; const d = this.mDown.uniforms;
      for (let i = 0; i < m.length; i++) { d.tSrc.value = src.texture; d.uTexel.value.set(1 / src.width, 1 / src.height); d.uFirst.value = i ? 0 : 1; this.blit(this.mDown, m[i]); src = m[i]; }
      const u = this.mUp.uniforms; for (let i = m.length - 1; i > 0; i--) { u.tSrc.value = m[i].texture; u.uTexel.value.set(1 / m[i].width, 1 / m[i].height); u.uK.value = 1; this.blit(this.mUp, m[i - 1]); }
    }
    // 8. god rays
    let rays = false; if (o.rays && p.rays > 0) {
      const s = this._s ||= new THREE.Vector3(); s.copy(G.uSunDir.value).multiplyScalar(1000).add(camera.position).project(camera);
      const f = this._f ||= new THREE.Vector3(); camera.getWorldDirection(f); const k = f.dot(G.uSunDir.value);
      if (k > .1) { rays = true; const u = this.mRays.uniforms; u.tDepth.value = dt; u.tSrc.value = this.A.texture; u.uSun.value.set(s.x * .5 + .5, s.y * .5 + .5); u.uI.value = p.rays * Math.min(1, (k - .1) * 2); this.blit(this.mRays, this.R); }
    }
    // 9. final grade
    { const u = this.mFin.uniforms, VP = this._vp ||= new THREE.Matrix4(), old = this._vp0 ||= new THREE.Matrix4(), inv = this._vpi ||= new THREE.Matrix4(), now = performance.now(), gap = now - (this.vpT || 0), jump = this._cp ? this._cp.distanceTo(camera.position) : 99; this.vpT = now; (this._cp ||= new THREE.Vector3()).copy(camera.position); VP.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); inv.copy(camera.matrixWorld).multiply(camera.projectionMatrixInverse); u.uRe.value.multiplyMatrices(old, inv); old.copy(VP); u.tDepth.value = dt; u.uMB.value = o.mblur && !vmScene && jump < 6 && gap < 90 ? Math.min(.8, 12 / Math.max(gap, 4)) : 0; const hz = (p.hero || 0) + .75, n = camera.near, f = camera.far; u.uNearZ.value = p.hero ? (f + n - 2 * f * n / hz) / (f - n) * .5 + .5 : 0; }
    const u = this.mFin.uniforms; u.tColor.value = B.texture; u.tLum.value = this.lum.texture; u.tBloom.value = o.bloom ? m[0].texture : this.black; u.tRays.value = rays ? this.R.texture : this.black; u.tDist.value = this.D.texture;
    u.uExp.value = p.exposure; u.uSat.value = p.sat * .93; u.uCon.value = p.con * 1.05; u.uBloom.value = p.bloom / 3; u.uVig.value = p.vig; u.uDamage.value = p.damage; u.uFlashW.value = p.flash; u.uAberr.value = p.aberr; u.uSpeed.value = p.speed; u.uFade.value = p.fade; u.uGrain.value = p.grain; u.uUnder.value = p.under; u.uLow.value = p.low; u.uImp.value = p.imp; u.uImpK.value = p.impK; u.uRush.value = p.rush; u.uImpC.value.copy(p.imp > 0 ? p.impC : this._mid ||= new THREE.Vector2(.5, .5)); u.uImpT.value.copy(p.impT); u.uRes.value.set(this.W, this.H);
    if (o.aa) { this.blit(this.mFin, this.L); this.mAA.uniforms.tSrc.value = this.L.texture; this.mAA.uniforms.uRes.value.set(this.W, this.H); o.msaa >= 2 ? this.mAA.uniforms.uEdge.value.set(.30, .55) : this.mAA.uniforms.uEdge.value.set(.045, .13); this.blit(this.mAA, this.up ? this.L2 : null); if (this.up) { this.mEnl.uniforms.tSrc.value = this.L2.texture; this.mEnl.uniforms.uRes.value.set(this.W, this.H); this.blit(this.mEnl, null); } } else this.blit(this.mFin, null); camera.layers.set(LAYER.OPAQUE);
  }
}
