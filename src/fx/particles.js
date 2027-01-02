// GPU particle engine. Each spawn is written once into a ring buffer; motion is solved in the vertex shader.
import * as THREE from 'three';
import { NOISE, ATMOS_PARS, atmosUniforms, G } from '../core/shaderlib.js';
import { LAYER } from '../core/pipeline.js';
import { HUE } from '../core/util.js';

export const T = { GLOW: 0, SMOKE: 1, SMOKE2: 2, FLAME: 3, FLAME2: 4, STREAK: 5, DROP: 6, SPLASH: 7, ROCK: 8, LEAF: 9, SHARD: 10, RING: 11, WISP: 12, FLARE: 13, DUST: 14, RUNE: 15, BLAST: 16, LICK: 17, PUFF: 18, BURST: 19 };
/** Fluid-simulation footage (assets/flip.jpg): four clips of 8x8 frames. r heat (square root), g cover, b light. */
export const FLIP = { value: null }, FLIPON = { value: 0 };
export async function loadFlip(renderer, half) {
  const url = new URL('../../assets/flip.jpg', import.meta.url).href, pic = src => new Promise((ok, no) => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => ok(im); im.onerror = no; im.src = src; }); let im = null, blob = null;
  // read as bytes first: a picture from a blob can always become a texture. Without it the older painted flames are used.
  try { const r = await fetch(url); if (!r.ok) throw 0; blob = URL.createObjectURL(await r.blob()); im = await pic(blob); } catch { try { im = await pic(url); } catch { return; } }
  try {
    let src = im; if (half) { const c = document.createElement('canvas'); c.width = c.height = 2048; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, 2048, 2048); src = c; } const t = new THREE.Texture(src); t.colorSpace = THREE.NoColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 1; t.needsUpdate = true; renderer.initTexture(t); FLIP.value = t; FLIPON.value = 1;
  } catch (e) { console.warn(e); } finally { if (blob) URL.revokeObjectURL(blob); }
}
let atlas = null;
export function bakeAtlas(renderer, size = 1024) {
  if (atlas) return atlas; const rt = new THREE.WebGLRenderTarget(size, size, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const m = new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `varying vec2 vUv;${NOISE}
  float ring(float r,float a,float w){return smoothstep(w,0.,abs(r-a));}
  void main(){vec2 g=vUv*4.;vec2 id=floor(g);vec2 p=(fract(g)-.5)*2.;float k=id.x+id.y*4.;float r=length(p),a=atan(p.y,p.x);float s=0.,d=1.,l=.5;float ed=smoothstep(1.,.82,max(abs(p.x),abs(p.y)));
   if(k<.5){s=exp(-r*r*5.5)*smoothstep(1.,.6,r);}
   else if(k<2.5){float n=fbm(p*2.2+k*9.);float n2=fbm(p*5.+k*4.);s=smoothstep(.95,.15,r+(n-.5)*1.1)*(.55+.45*n2);d=n2;l=.5+.5*clamp(p.y*.7+(n-fbm(p*2.2+k*9.+vec2(0.,.25)))*3.,-1.,1.);}
   else if(k<4.5){float y=(p.y+.94)/1.88;float x=p.x+(fbm(vec2(p.y*1.3+k*3.,k))-.5)*1.1*y+sin(p.y*3.+k*2.)*.10*y;float n=fbm(vec2(p.x*3.4,p.y*1.9)+k*5.);float w=.56*sqrt(clamp(y*2.6,0.,1.))*pow(clamp(1.-y,0.,1.),.85)*1.55;w=min(w,.62)*(.60+.62*fbm(vec2(p.x*5.+k*4.,p.y*2.6)));float body=clamp(1.-abs(x)/max(w,.001),0.,1.)*step(0.,y);s=pow(body,.75)*(.70+.45*n);d=n;}
   else if(k<5.5){s=exp(-pow(abs(p.x)*9.,2.))*pow(max(1.-abs(p.y),0.),1.2);}
   else if(k<6.5){float b=smoothstep(.80,.70,r);s=b;l=.36+.26*smoothstep(-.5,.1,p.y)-.16*smoothstep(.52,.66,r);l=mix(l,1.,smoothstep(.26,.18,length((p-vec2(-.24,.30))*vec2(1.,1.3))));}
   else if(k<7.5){float m=.10/(dot(p,p)+.03);for(int i=0;i<15;i++){float j=float(i),q=j*2.4+h11(j+3.)*.9,d=.20+.66*h11(j*3.7+1.),w=mix(.030,.004,d)*(.5+h11(j+9.));vec2 o=vec2(cos(q)*(1.+.12*sin(j)),sin(q))*d;m+=w/(dot(p-o,p-o)+.0006)*.62;}s=smoothstep(1.05,1.25,m);d=clamp((m-1.05)*.30,0.,1.);l=mix(.60-.16*smoothstep(3.,4.,m),1.,smoothstep(1.75,1.55,m));}
   else if(k<8.5){float e=.62+.16*sin(a*3.+1.)+.1*sin(a*5.);s=smoothstep(e,e-.05,r);l=clamp(.5+dot(p,vec2(-.4,.7))+floor(vn(p*2.5+4.)*3.)*.15-.15,0.,1.);}
   else if(k<9.5){vec2 q=p*vec2(1.,2.3);float e=1.-pow(abs(p.x),1.6);s=smoothstep(0.,.08,e-abs(q.y))*step(abs(p.x),.97);l=.6+.4*step(0.,p.y)-.5*smoothstep(.06,.0,abs(p.y));}
   else if(k<10.5){float e=(1.-abs(p.y))*.34;s=smoothstep(0.,.05,e-abs(p.x));l=p.x>0.?.95:.45;s*=.8;}
   else if(k<11.5){s=ring(r,.84,.10)+ring(r,.84,.03);s*=.7+.5*vn(vec2(a*6.,2.));}
   else if(k<12.5){float t=(p.x+1.)*.5;float yc=sin(t*3.14)*.55-.35;float w=.05+.12*sin(t*3.14);s=smoothstep(w,0.,abs(p.y-yc))*sin(t*3.14)*(.5+.7*vn(vec2(p.x*7.,p.y*22.)));s+=.5*smoothstep(w*.5,0.,abs(p.y-yc*.6+.18))*sin(t*3.14);}
   else if(k<13.5){s=exp(-r*r*18.)+exp(-abs(p.x)*22.)*exp(-abs(p.y)*3.4)*.9+exp(-abs(p.y)*22.)*exp(-abs(p.x)*3.4)*.9;s*=smoothstep(1.,.6,r);}
   else if(k<14.5){float n=fbm(p*1.7+31.);s=smoothstep(1.,0.,r+(n-.5)*.8)*.8;d=n;l=.5+.4*p.y;}
   else{s=ring(r,.9,.02)+ring(r,.8,.012)+ring(r,.42,.015);float t=a/6.2831*12.;float f=fract(t)-.5;float i=floor(t);s+=step(.46,r)*step(r,.76)*smoothstep(.05,.02,abs(abs(f)*(.4+h11(i+2.))-(r-.46)*.6*h11(i+7.)))*step(.2,h11(i));float q=max(abs(p.x)*.866+p.y*.5,-p.y);s+=smoothstep(.012,.0,abs(q-.21));q=max(abs(p.x)*.866-p.y*.5,p.y);s+=smoothstep(.012,.0,abs(q-.21));}
   gl_FragColor=vec4(clamp(s*ed,0.,1.),d,l,1.);}` });
  const sc = new THREE.Scene(), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; sc.add(q); renderer.setRenderTarget(rt); renderer.render(sc, new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)); renderer.setRenderTarget(null); m.dispose(); return atlas = rt.texture;
}
const S = 24;
export class Particles {
  /** mode: 'color' | 'distort'; vm: true for the view-model scene (no scene-depth fade). */
  constructor(max, shared, mode = 'color', vm = false) {
    this.max = max; this.head = 0; this.data = new Float32Array(max * S).fill(-100); this.buf = new THREE.InstancedInterleavedBuffer(this.data, S); this.buf.setUsage(THREE.DynamicDrawUsage); this.lo = 1e9; this.hi = -1;
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); ['A', 'B', 'C', 'D', 'E', 'F'].forEach((n, i) => g.setAttribute('i' + n, new THREE.InterleavedBufferAttribute(this.buf, 4, i * 4))); g.instanceCount = max;
    const u = { uFlipOn: FLIPON, uToon: G.uToon, ...atmosUniforms(), ...shared, tAtlas: { value: atlas }, tFlip: FLIP };
    const m = new THREE.ShaderMaterial({
      uniforms: u, transparent: true, depthWrite: false, depthTest: mode === 'color', blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: mode === 'color' ? THREE.OneMinusSrcAlphaFactor : THREE.OneFactor, side: THREE.DoubleSide,
      vertexShader: `attribute vec4 iA,iB,iC,iD,iE,iF;uniform float uTime,uFlipOn;varying vec2 vUv,vL;varying vec4 vC;varying float vT,vAdd,vZ,vTile,vQ,vFr,vSz;varying vec2 vU2;varying vec3 vW;${NOISE}
      void main(){float age=uTime-iA.w,life=iB.w;float t=age/life;if(age<0.||t>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}
       float g=iF.x,dr=iF.y,tb=iF.w;vec3 v=iB.xyz;vec3 p=iA.xyz+v*(dr>.001?(1.-exp(-dr*age))/dr:age)+vec3(0.,-.5*g*age*age,0.);vec3 vel=v*exp(-dr*age)-vec3(0.,g*age,0.);
       if(tb!=0.){float s=iC.w*7.;p+=vec3(sin(s+age*2.3+p.y*.9),sin(s*1.7+age*1.9+p.x)*.45,cos(s*1.3+age*2.1+p.y*.7))*tb*age;}
       vec4 mv=modelViewMatrix*vec4(p,1.);float sz=mix(iC.x,iC.y,sqrt(t));vec2 q=position.xy;float tl=mod(iC.z,100.);
       float Q=tl>2.5&&tl<4.5||tl==17.?1.:tl>.5&&tl<2.5||tl==14.||tl==18.?2.:tl==16.?0.:tl==19.?3.:-1.;if(uFlipOn<.5||${mode === 'color' ? 'false' : 'true'})Q=-1.;vQ=Q;float st=iF.z>=10.?0.:1.;float stretch=mod(floor(iC.z/100.),100.)*.05;float tile=mod(iC.z,100.);
       if(stretch>0.){vec3 vv=(modelViewMatrix*vec4(vel,0.)).xyz;float L=length(vv.xy);vec2 d=L>.001?vv.xy/L:vec2(0.,1.);float len=sz*(1.+stretch*min(length(vv),60.)*.5);mv.xy+=vec2(-d.y,d.x)*-q.x*sz+d*q.y*len;}
       else{float r=iC.w*6.283+(fract(iC.w*17.)-.5)*age*(tile>2.5&&tile<4.5?.8:2.2);if(tile>2.5&&tile<4.5)r=(fract(iC.w*17.)-.5)*1.2;if(tile>14.5||(tile>10.5&&tile<11.5))r=0.;float fl=1.;
         if(Q>-.5){fl=fract(iC.w*37.)<.5?-1.:1.;r=(fract(iC.w*17.)-.5)*(Q==2.?1.5:Q==3.?.5:.9);if(Q<.5||Q==2.)r+=(fract(iC.w*91.)-.5)*age*.35;sz*=Q==1.?1.75:Q==2.?1.35:Q==0.?1.2:1.4;if(Q==1.){vec3 vv=(modelViewMatrix*vec4(vel,0.)).xyz;float L=length(vv.xy);float k=smoothstep(2.,7.,L);if(k>0.){float w=atan(-vv.x,vv.y);r=mix(r,w+r*.4,k);}}}
         float c=cos(r),s=sin(r);vec2 qq=q*vec2(fl,1.);if(Q==1.)qq.y+=.12;if(Q==3.)qq.y+=.62;mv.xy+=mat2(c,s,-s,c)*qq*sz;}
       gl_Position=projectionMatrix*mv;vZ=-mv.z;vL=q;vTile=tile;vUv=(vec2(mod(tile,4.),floor(tile/4.))+(q*.5+.5)*.98+.01)/4.;vT=t;vC=mix(iD,iE,t);vSz=sz;vFr=0.;vU2=vUv;if(Q>-.5){float n=clamp(Q==1.?2.+pow(t,.85)*58.:Q==2.?5.+pow(t,.8)*56.:t*62.,0.,62.99);float i=floor(n);vFr=n-i;vec2 o=vec2(mod(Q,2.),floor(Q/2.))*.5,z=(q*.5+.5)*.985+.0075;vUv=o+(vec2(mod(i,8.),floor(i/8.))+z)/16.;i+=1.;vU2=o+(vec2(mod(i,8.),floor(i/8.))+z)/16.;vC.a=mix(iD.w,iE.w,t*t*(Q==1.?t:1.));}vC.a*=smoothstep(0.,.08,t)*smoothstep(.5,3.2,-mv.z);vAdd=mod(iF.z,10.);vW=(modelMatrix*vec4(p,1.)).xyz;}`,
      fragmentShader: mode === 'color' ? `uniform sampler2D tAtlas,tSceneDepth,tFlip;uniform vec2 uScreen,uNearFar;varying vec2 vUv,vL,vU2;varying vec4 vC;varying float vT,vAdd,vZ,vTile,vQ,vFr,vSz;varying vec3 vW;${ATMOS_PARS}
      float lin(float d){float n=uNearFar.x,f=uNearFar.y;return 2.*n*f/(f+n-(d*2.-1.)*(f-n));}
      uniform float uToon;float bd(float h,float n){if(uToon<.5)return h;float q=h*n,f=floor(q);return (f+smoothstep(.34,.66,q-f))/n;}
      void main(){
       if(vQ>-.5){vec3 x=mix(texture2D(tFlip,vUv).rgb,texture2D(tFlip,vU2).rgb,vFr);float h=x.r*x.r,a=smoothstep(.015,1.,x.g),k=vC.a;vec3 c=vC.rgb,o;
        ${vm ? '' : 'float zs=lin(texture2D(tSceneDepth,gl_FragCoord.xy/uScreen).x);k*=clamp((zs-vZ)/clamp(vSz*.5,.25,3.),0.,1.)*smoothstep(.4,1.2+vSz*.9,vZ);'}
        if(vQ<1.5){float I=max(max(c.r,c.g),max(c.b,.001));vec3 tn=max(c/I,vec3(.004));float hn=max(bd(clamp(h*1.25,0.,1.),4.),.12);a=uToon>.5?smoothstep(.05,.13,x.g*smoothstep(.0,.16,h+.05)):smoothstep(.02,.75,x.g)*smoothstep(.0,.42,h+.03);o=pow(tn,vec3(2.1*(1.-hn)+.60))*(.05+pow(hn,1.35))*min(I,7.)*1.05*a;}
        else if(vQ<2.5){float er=.10+vT*vT*.45;a=smoothstep(er,er+.16,x.g);o=c*mix(.50,1.40,bd(clamp(x.b*1.05,0.,1.),3.))*a;if(vAdd>.5)a*=1.-vAdd;${vm ? '' : 'else{vec3 D=vW-cameraPosition;o=applyFog(o/max(a,.001),cameraPosition,normalize(D),length(D))*a;}'}}
        else{a=smoothstep(.16,.34,x.g);o=(c*(.42+.80*bd(x.b,3.))+(uHorizon*.9+uSunCol*.7)*smoothstep(.30,.42,h)*.95)*a;}
        if(a*k<.003)discard;gl_FragColor=vec4(o*k,a*k);return;}
       vec4 x=texture2D(tAtlas,vUv);float a=x.r,fl=0.;vec3 c=vC.rgb;
       if(vTile>2.5&&vTile<4.5){float e=.10+vT*vT*.80;a=smoothstep(e,e+.30,x.r*(.58+.85*x.g));float q=x.r*(1.-vT*.75)+(x.b-.5)*.12;float hot=smoothstep(.40,.44,q)*.45+smoothstep(.62,.66,q)*.55;c=c*mix(vec3(.62,.20,.10),vec3(1.35,1.2,.85),hot)*.6;a=mix(a,smoothstep(.16,.30,a),.85);fl=.9;}
       else if(vTile>.5&&vTile<2.5||vTile>13.5&&vTile<14.5){float e=vT*.35;a=smoothstep(e,e+.55,x.r);c*=mix(.55,1.25,x.b);}
       else if(vTile>5.5&&vTile<7.5){if(c.b>c.r)c=pow(c,vec3(3.2));if(vTile>6.5)a*=smoothstep(vT*vT*1.05-.02,vT*vT*1.05+.05,x.g+.02);float hi=smoothstep(.72,.9,x.b);c=mix(c*(.35+x.b*1.25),max(c.r,max(c.g,c.b))*vec3(.92,1.,1.05),hi);}else if(vTile>7.5&&vTile<10.5)c*=.4+x.b;
       a*=vC.a;${vm ? '' : 'float zs=lin(texture2D(tSceneDepth,gl_FragCoord.xy/uScreen).x);a*=clamp((zs-vZ)/.7,0.,1.)*smoothstep(.15,.9,vZ);'}
       if(a<.003)discard;
       ${vm ? '' : 'if(vAdd<.5){vec3 D=vW-cameraPosition;c=applyFog(c,cameraPosition,normalize(D),length(D));}'}
       gl_FragColor=vec4(c*a,a*(1.-vAdd*(1.-fl)));}`
        : `uniform sampler2D tAtlas,tSceneDepth;uniform vec2 uScreen,uNearFar;varying vec2 vUv,vL;varying vec4 vC;varying float vT,vZ,vTile,vQ;float lin(float d){float n=uNearFar.x,f=uNearFar.y;return 2.*n*f/(f+n-(d*2.-1.)*(f-n));}
      void main(){vec4 x=texture2D(tAtlas,vUv);float zs=lin(texture2D(tSceneDepth,gl_FragCoord.xy*4./uScreen).x);float a=x.r*vC.a*clamp((zs-vZ)*1.5,0.,1.);vec2 o=vTile>10.5?normalize(vL+.0001)*a:vec2(x.g-.5,x.b-.5)*2.*a;gl_FragColor=vec4(o,0.,0.);}` });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 10; if (!vm) this.mesh.layers.set(mode === 'color' ? LAYER.FX : LAYER.DISTORT);
  }
  /** o: v,life,s0,s1,tile,c0,c1,g,drag,add,turb,stretch,delay */
  emit(x, y, z, vx, vy, vz, life, s0, s1, tile, c0, c1, g = 0, drag = 0, add = 1, turb = 0, stretch = 0, delay = 0) {
    const i = this.head; this.head = (i + 1) % this.max; const d = this.data, k = i * S;
    d[k] = x; d[k + 1] = y; d[k + 2] = z; d[k + 3] = G.uTime.value + delay; d[k + 4] = vx; d[k + 5] = vy; d[k + 6] = vz; d[k + 7] = life; d[k + 8] = s0; d[k + 9] = s1; d[k + 10] = tile + Math.round(stretch * 20) * 100; d[k + 11] = Math.random();
    d[k + 12] = c0[0]; d[k + 13] = c0[1]; d[k + 14] = c0[2]; d[k + 15] = c0[3]; d[k + 16] = c1[0]; d[k + 17] = c1[1]; d[k + 18] = c1[2]; d[k + 19] = c1[3];
    if (HUE.on && c0[0] > .9 && c0[0] > c0[2] * 2) { d[k + 12] = c0[2] * .2 + c0[0] * .004; d[k + 13] = c0[1] * .56 + c0[0] * .03; d[k + 14] = c0[0] * .8; d[k + 16] = c1[2] * .2 + c1[0] * .004; d[k + 17] = c1[1] * .56 + c1[0] * .03; d[k + 18] = c1[0] * .8; }
    d[k + 20] = g; d[k + 21] = drag; d[k + 22] = add; d[k + 23] = turb;
    if (i < this.lo) this.lo = i; if (i > this.hi) this.hi = i;
  }
  /** Ranges accumulate until three.js uploads (and clears) them, so several updates may share one draw. */
  flush() { if (this.hi < 0) return; const r = this.buf.updateRanges[0], a = this.lo * S, b = (this.hi + 1) * S; if (r) { const e = Math.max(r.start + r.count, b); r.start = Math.min(r.start, a); r.count = e - r.start; } else this.buf.addUpdateRange(a, b - a); this.buf.needsUpdate = true; this.lo = 1e9; this.hi = -1; }
  clear() { this.data.fill(-100); this.buf.clearUpdateRanges(); this.buf.addUpdateRange(0, this.data.length); this.buf.needsUpdate = true; }
}
