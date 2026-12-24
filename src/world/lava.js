// Molten surface with drifting crust; hurts anything that touches it.
import * as THREE from 'three';
import { G, NOISE, ATMOS_PARS, atmosUniforms } from '../core/shaderlib.js';
import { LAYER } from '../core/pipeline.js';
import { TEX } from './textures.js';
/** Colour of glowing rock: dull red, orange, then golden where it is hottest. */
export const HOT = 'vec3 hot(float h){return mix(mix(vec3(.30,.012,.002)*smoothstep(0.,.3,h),vec3(1.9,.26,.022),smoothstep(.18,.55,h)),vec3(5.2,1.75,.24),smoothstep(.50,1.,h));}';
/** Streams that run down a mountainside. */
export const streamMat = () => new THREE.ShaderMaterial({ uniforms: { uTime: G.uTime }, vertexShader: 'varying vec3 vW,vN;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=normalize(normalMatrix*normal);gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: `varying vec3 vW,vN;uniform float uTime;${NOISE}${HOT}void main(){vec2 q=vec2(vW.x+vW.z*.6,vW.y*.42+uTime*2.2);float n=fbm(q*.075),m=vn(q*vec2(.35,.16)+n*5.),e=clamp(vN.z,0.,1.);gl_FragColor=vec4(hot(clamp((n*.75+m*.55-.18)*smoothstep(.05,.8,e),0.,1.)),1.);}` });
export function lavaPlane(y, shared, size = 1800) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { ...atmosUniforms(), ...shared, tA: { value: TEX.ash.a }, tN: { value: TEX.ash.n } }, transparent: true, vertexShader: 'varying vec3 vW,vV;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vec4 v=viewMatrix*w;vV=v.xyz;gl_Position=projectionMatrix*v;}',
    fragmentShader: `varying vec3 vW,vV;uniform float uTime;uniform sampler2D tSceneDepth,tA,tN;uniform vec2 uScreen,uNearFar;${NOISE}${ATMOS_PARS}
    float lin(float d){float n=uNearFar.x,f=uNearFar.y;return 2.*n*f/(f+n-(d*2.-1.)*(f-n));}
    vec2 vor(vec2 p){vec2 i=floor(p);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y);vec2 h=h22(i+g);vec2 r=g+.5+.42*sin(uTime*.18+6.28*h)-fract(p);float d=dot(r,r);if(d<a){b=a;a=d;}else if(d<b)b=d;}return vec2(sqrt(a),sqrt(b));}
    ${HOT}
    void main(){vec2 q=vW.xz,fl=vec2(uTime*.10,uTime*.16),w=q+(vec2(vn(q*.07),vn(q*.07+31.))-.5)*15.+(vec2(vn(q*.33+5.),vn(q*.33+9.))-.5)*3.4;float dist=length(vV),far=smoothstep(60.,260.,dist);
     vec2 v=vor(w*.082+fl*.02),v2=vor(w*.25+7.+fl*.03);float e=v.y-v.x,e2=v2.y-v2.x;vec4 a=texture2D(tA,(q+fl)*.085),b=texture2D(tA,q*.31+fl*.05),n1=texture2D(tN,(q+fl)*.085),n2=texture2D(tN,q*.31+fl*.05);float h=a.a*.6+b.a*.4,open=smoothstep(.42,.78,vn(q*.021+3.-uTime*.004));
     float ww=mix(.012,.17,open),big=1.-smoothstep(ww*.25,ww+.085,e+(h-.5)*.20),small=(1.-smoothstep(.0,.065,e2+(h-.5)*.16))*.62,pit=smoothstep(.34,.08,h)*.45*(.4+.6*open),halo=(1.-smoothstep(0.,.30,e))*.16;
     float pulse=.75+.5*vn(q*.09+uTime*.35),heat=clamp(max(max(big,small),pit)*pulse+halo*pulse,0.,1.);heat*=.82+.36*vn(w*.9-fl*1.4);
     vec3 N=normalize(vec3((n1.x*2.-1.)*1.1+(n2.x*2.-1.)*.8,1.,(n1.y*2.-1.)*1.1+(n2.y*2.-1.)*.8));float ao=mix(n1.a*n2.a,.8,far);vec3 al=a.rgb*a.rgb*b.rgb*b.rgb*2.1*vec3(1.,.86,.80)+.006;
     vec3 col=al*ao*(uSunCol*3.2*max(dot(N,uSunDir),0.)+mix(vec3(.10,.07,.07),uHorizon,.35)*(.5+.5*N.y))*(1.-smoothstep(.2,.6,heat))+hot(heat);float th=lin(texture2D(tSceneDepth,gl_FragCoord.xy/uScreen).x)+vV.z;col+=hot(.72)*smoothstep(1.1,0.,th)*(.6+.4*vn(q*2.-uTime*.4));
     vec3 D=vW-cameraPosition;col=applyFog(col,cameraPosition,normalize(D),length(D));gl_FragColor=vec4(col,smoothstep(0.,.1,th));}` }));
  m.position.y = y; m.layers.set(LAYER.FX); m.renderOrder = -9; return m;
}
