// The great turnings of the sky: a comet that crowns fire, a full moon that lifts water, a thunderstorm for lightning and wind.
import * as THREE from 'three';
import { G, NOISE } from '../core/shaderlib.js';
import { T, PAL } from '../fx/fx.js';
import { V, clamp, lerp, damp, rand, pick, smooth, TAU } from '../core/util.js';

const EV = {
  comet: { el: 'fire', name: 'The Great Comet', text: 'Fire burns with the strength of a hundred suns', col: '#ff7a24', pow: 2.5, size: 1.35, cheap: .4,
    sky: { zenith: 0x64349a, horizon: 0xf89c5c, cloudLit: 0xffc890, cloudDark: 0x8a3a5e, sunCol: 0xffc894, fogTint: 0xf0c8c0, cov: .40, stars: .5, amb: 0xe8b0c0, ground: 0x6a4040, storm: 0, rainbow: 0, sunGlow: .38 }, sun: 1.08, amb: 1.4, fog: .7, exp: 1.2 },
  moon: { el: 'water', name: 'The Full Moon', text: 'Every drop of water answers. Blood itself obeys', col: '#6fd0ff', pow: 2.4, size: 1, cheap: .4,
    sky: { zenith: 0x061a5e, horizon: 0x2464b0, cloudLit: 0x4c78b8, cloudDark: 0x1c3c78, sunCol: 0xc4e0ff, fogTint: 0xb8d8fa, cov: .16, stars: 1.4, amb: 0xa4c8ff, ground: 0x4a6690, storm: 0, rainbow: 0, sunGlow: .12 }, sun: 1.2, amb: 3.1, fog: .55, exp: 1 },
  storm: { el: 'storm', name: 'The Thunderstorm', text: 'Lightning runs through every breath of air', col: '#a98cff', pow: 2.2, size: .8, cheap: .45,
    sky: { zenith: 0x4c5c98, horizon: 0xb0bce6, cloudLit: 0xd4d8f6, cloudDark: 0x6a70a4, sunCol: 0xc4ccff, fogTint: 0xd0d6f4, cov: .86, stars: 0, amb: 0xa8b4e8, ground: 0x4a4c64, storm: 2.4, rainbow: 0 }, sun: .8, amb: 1.4, fog: 1.1, exp: 1.2 },
};
export { EV as EVENTS };
const COLS = ['zenith', 'horizon', 'cloudLit', 'cloudDark', 'sunCol', 'fogTint', 'amb', 'ground'], NUM = ['cov', 'stars', 'storm', 'rainbow', 'sunGlow'];

export class Celestial {
  constructor(game) {
    this.g = game; this.kind = null; this.k = 0; this.left = 0; this.next = 1e9; this.t = 0;
    const m = new THREE.ShaderMaterial({ uniforms: { uTime: G.uTime, uC: G.uComet, uM: G.uMoon, uH: { value: V(0, .5, -1).normalize() }, uX: { value: V(1, .3, 0).normalize() }, uS: { value: V(0, .6, -1).normalize() }, tCloudA: G.tCloudA, uCloudOn: G.uCloudOn }, side: THREE.BackSide, transparent: true, depthWrite: false, depthFunc: THREE.LessEqualDepth, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
      fragmentShader: `varying vec3 vD;uniform float uTime,uC,uM,uCloudOn;uniform vec3 uH,uX,uS;uniform sampler2D tCloudA;${NOISE}
      void main(){vec3 d=normalize(vD);vec4 o=vec4(0.);
       if(uC>.001){float z=dot(d,uH);if(z>.02){vec3 Y=cross(uH,uX);vec2 p=vec2(dot(d,uX),dot(d,Y))/z;const float R=.062;float x=p.x,y=p.y;
        float bend=x*x*.10;y-=bend;float w=R*(1.15+max(x,0.)*4.2);float q=abs(y)/w;
        float n=fbm3(vec3(x*5.-uTime*.55,y/w*1.6,uTime*.12)),st=fbm(vec2(y/w*5.+n*1.2,x*2.6-uTime*.42)),st2=vn(vec2(y/w*17.+n*2.,x*4.-uTime*.9));
        float tail=x>-R?smoothstep(1.15,.0,q+(n-.5)*1.1)*exp(-max(x,0.)*1.55)*smoothstep(-R,R*.6,x):0.;tail*=.35+st*1.1+st2*.35;tail=clamp(tail,0.,1.3);
        float r=length(p),h=r/R;float hn=fbm3(vec3(p*26.,uTime*.5));float core=smoothstep(1.05,.55,h+(hn-.5)*.35);float glow=exp(-h*.62)*1.1+.055/(r+.05)*.45;
        // shell of fire swept back from the head
        vec2 s=vec2(x+R*.2,y);float sh=length(s*vec2(x>0.?.30:1.,1.))/R;float shell=smoothstep(2.1,.9,sh+(n-.5)*.9);
        vec3 c=vec3(0.);c+=mix(vec3(1.7,.16,.03),vec3(4.2,1.5,.22),clamp(tail*1.5,0.,1.))*tail*1.15;c+=mix(vec3(3.2,.62,.07),vec3(7.,3.4,.9),shell)*shell*.9;c=mix(c,mix(vec3(6.5,2.6,.5),vec3(13.,10.,5.4),smoothstep(.9,.1,h)*.8+hn*.3),core);c+=vec3(3.6,1.25,.28)*glow*.55;
        float a=clamp(tail*.85+shell*.8+core+glow*.35,0.,1.);
        for(int i=0;i<4;i++){float f=float(i);float ph=fract(uTime*(.10+f*.021)+f*.37);float sd=floor(uTime*(.10+f*.021)+f*.37)+f*17.;vec2 a0=vec2(h11(sd)*3.-1.2,h11(sd+3.)*1.8-.9),dr=normalize(vec2(-1.,-.35-.5*h11(sd+5.)));vec2 e=p-a0-dr*ph*1.6;float u=dot(e,-dr),v=dot(e,vec2(-dr.y,dr.x));float m=step(0.,u)*exp(-max(u,0.)*13.)*smoothstep(.006,.0,abs(v))*sin(ph*3.14);c+=vec3(6.,2.6,.7)*m;a=max(a,m*.6);}
        float ho=smoothstep(-.02,.10,d.y);o=vec4(c,a)*uC*ho;}}
       if(uM>.001){float z=dot(d,uS);if(z>0.){vec3 X=normalize(cross(vec3(0.,1.,0.),uS)),Y=cross(uS,X);vec2 p=vec2(dot(d,X),dot(d,Y))/z;const float R=.135;float r=length(p)/R;vec2 q=d.xz/(1.+d.y)*.49+.5;float cl=uCloudOn>.5?smoothstep(.2,.8,texture2D(tCloudA,q).a):0.;
        float disc=smoothstep(1.,.985,r);vec2 s=p/R;float zz=sqrt(max(0.,1.-r*r));vec3 N=vec3(s,zz);float sea=smoothstep(.42,.66,fbm(s*1.7+7.3)),cr=0.;for(int i=0;i<3;i++){float f=pow(2.,float(i))*3.2;vec2 g=s/(.35+zz*.65)*f+float(i)*9.1;vec2 c0=floor(g);vec2 e=fract(g)-.5+(h22(c0)-.5)*.5;float l=length(e),rr=.16+.2*h21(c0+3.);cr+=(smoothstep(rr+.06,rr,l)*.5-smoothstep(rr,rr-.10,l)*.8+smoothstep(.05,.0,abs(l-rr))*.55)*step(.45,h21(c0))/f*3.;}
        float ray=0.;for(int i=0;i<2;i++){vec2 c0=i==0?vec2(.25,-.55):vec2(-.45,.25);vec2 e=s-c0;float a=atan(e.y,e.x);ray+=pow(vn(vec2(a*7.,float(i)*4.)),4.)*exp(-length(e)*2.4)*1.3;}
        vec3 m=mix(vec3(1.02,1.06,1.12),vec3(.50,.62,.80),sea*.75)*(.82+fbm(s*9.)*.30)+cr*.24+ray*.5;m*=.70+.30*zz;m*=.98;
        float halo=exp(-max(r-1.,0.)*1.5)*.55+exp(-max(r-1.,0.)*.42)*.26;float rg=smoothstep(.06,.0,abs(r-3.1))*.10;
        vec3 c=m*disc*(1.-cl*.6)+vec3(.42,.72,1.25)*halo*(1.-disc)+vec3(.6,.8,1.2)*rg;float a=disc*(1.-cl*.6);o=mix(o,vec4(c,a),uM);o.rgb=o.rgb;}}
       if(o.a<.001&&dot(o.rgb,vec3(1.))<.002)discard;gl_FragColor=o;}` });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 30), m); this.dome.frustumCulled = false; this.dome.renderOrder = 101; this.dome.visible = false; this.dome.userData.noFar = true; game.scene.add(this.dome); this.u = m.uniforms;
  }
  reset() { this.kind = null; this.k = 0; this.left = 0; this.dir = 0; this.base = null; G.uComet.value = G.uMoon.value = 0; this.dome.visible = false; this.next = 1e9; this.g.ui?.celestial?.(null); }
  /** How much an event favours an art. Rivals in the story gain less than the hero. */
  _f(el, p) { const E = EV[this.kind]; if (!E || this.k < .02) return 0; const fav = E.el === el || this.kind === 'moon' && el === 'ice' || this.kind === 'storm' && el === 'air'; if (!fav) return 0; return this.k * (this.kind === 'storm' && el === 'air' ? .4 : 1) * (this.g.arena ? .62 : p?.team ? .3 : 1); }
  size(el, p) { const f = this._f(el, p); return f ? 1 + EV[this.kind].size * f * (this.g.arena ? 1.25 : 1) : 1; }
  power(el, p) { const f = this._f(el, p); return f ? 1 + (EV[this.kind].pow - 1) * f : 1; }
  cheap(el, p) { const f = this._f(el, p); return f ? lerp(1, EV[this.kind].cheap, f) : 1; }
  auto(first, gap) { this.next = first; this.gap = gap; this.order = null; }
  start(kind, dur = 50, o = {}) {
    if (this.kind === kind) { this.left = Math.max(this.left, dur); this.dir = 1; return; } if (this.kind) { this.queue = [kind, dur, o]; this.dir = -1; return; } const g = this.g, E = EV[kind]; if (!E || !g.sky.preset) return; const B = g.sky.preset; this.base = { ...B, az: g.sky.az, el: g.sky.el, z: { ...g.zb } }; this.kind = kind; this.k = o.now ? 1 : 0; this.left = dur; this.dir = 1; this.baked = 0; this.o = o;
    const f = g.state === 'play' ? g.player.flat : V(0, 0, -1), a = Math.atan2(f.z, f.x) + (o.turn ?? .25), P = this.u; const at = (az, el) => V(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)); if (kind === 'comet') { P.uH.value.copy(at(a, .33)); this.az0 = a; const up = V(0, 1, 0), side = V().crossVectors(up, P.uH.value).normalize().multiplyScalar(Math.random() < .5 || o.turn !== undefined ? 1 : -1), u2 = V().crossVectors(P.uH.value, side).normalize(); if (u2.y < 0) u2.negate(); P.uX.value.copy(side).multiplyScalar(.86).addScaledVector(u2, .36).normalize(); } else if (kind === 'moon') P.uS.value.copy(at(a, .36));
    this.tDir = kind === 'comet' ? [a, .62] : kind === 'moon' ? [a, .46] : [this.base.az, Math.max(.6, this.base.el)]; this.dome.visible = kind !== 'storm'; g.ui.celestial?.(kind, E); g.audio.play('stinger', null, .5); g.audio.play(kind === 'comet' ? 'roar_fire' : kind === 'moon' ? 'relic' : 'thunder', null, .7); if (kind === 'comet') g.audio.play('bigboom', null, .35); if (kind === 'storm') { this.w0 = g.level.def.weather; g.fx.setWeather({ ...(this.w0 || {}), rain: Math.max(this.w0?.rain || 0, .5) }); } g.shake(kind === 'comet' ? .8 : .3);
  }
  stop() { if (this.kind) this.dir = -1; }
  update(dt) {
    const g = this.g; if (g.state === 'play' && !g.cine.active && !this.kind && this.next < 1e8 && !g.bossMusic && !g.zone) { this.next -= dt; if (this.next <= 0) { this.order ||= ['comet', 'moon', 'storm'].sort(() => Math.random() - .5); const k = this.order.shift(); this.order.push(k); this.next = this.gap; this.start(k, 48); } }
    if (!this.kind) return; const E = EV[this.kind], b = this.base; this.t += dt; if (this.dir > 0 && this.k >= 1 && !this.o.hold) { if (g.state === 'play' && !g.cine.active) this.left -= dt; if (this.left <= 0) this.dir = -1; } const was = this.k; this.k = clamp(this.k + this.dir * dt / (this.dir > 0 ? 4.5 : 5)); const k = smooth(0, 1, this.k);
    if (this.k !== was || !this.baked) { const c = { ...b }, A = this._A ||= new THREE.Color(), B = this._B ||= new THREE.Color(); for (const n of COLS) { A.set(b[n] ?? (n === 'fogTint' ? 0xffffff : n === 'amb' ? b.horizon : 0x3a3226)); B.set(E.sky[n]); c[n] = A.lerp(B, k).clone(); } for (const n of NUM) c[n] = lerp(b[n] ?? (n === 'cov' ? .5 : n === 'sunGlow' ? 1 : 0), E.sky[n] ?? b[n] ?? 1, k); c.drift = null; let da = (this.tDir[0] - b.az) % TAU; if (da > Math.PI) da -= TAU; if (da < -Math.PI) da += TAU; c.az = b.az + da * k; c.el = lerp(b.el, this.tDir[1], k); c.sunI = (b.sunI ?? 3) * lerp(1, E.sun, k); c.amb0 = (b.amb0 ?? .84) * lerp(1, E.amb, k); c.fog = (b.fog ?? .003) * lerp(1, E.fog, k); g.sky.apply(c, false); const z = b.z; if (g.zb && z.sun !== undefined) { g.zb.sun = z.sun * lerp(1, E.sun, k); g.zb.amb = (z.amb ?? .7) * lerp(1, E.amb, k); g.zb.fog = z.fog * lerp(1, E.fog, k); g.zb.exp = z.exp * lerp(1, E.exp, k); g.zb.tint = c.fogTint.toArray(); if (!g.level.def.zones) { Object.assign(g.zk, { sun: g.zb.sun, amb: g.zb.amb, fog: g.zb.fog, exp: g.zb.exp }); g.post.exposure = g.zb.exp; } } const st = this.k >= 1 ? 3 : this.k > .5 ? 2 : 1; if (st !== this.baked) { this.baked = st; g.sky.bake((b.envI ?? .55) * lerp(1, E.amb, k)); } }
    G.uComet.value = this.kind === 'comet' ? k : 0; G.uMoon.value = this.kind === 'moon' ? k : 0;
    if (this.kind === 'comet') { this.u.uH.value.applyAxisAngle(V(0, 1, 0), dt * .0032); this.u.uX.value.applyAxisAngle(V(0, 1, 0), dt * .0032); g.audio.loop('comet', 'fire', k * .30); } else if (this.kind === 'storm') g.audio.loop('comet', 'wind', k * .5); if (!g.fx?.p) return;
    const p = g.camera.position, F = g.fx, n = 34 * dt * F.k * k; for (let i = 0; i < n || Math.random() < n - i; i++) { if (i > 6) break; const x = p.x + rand(-22, 22), y = p.y + rand(-5, 13), z = p.z + rand(-22, 22); if (this.kind === 'comet') F.p.emit(x, y, z, rand(-2, .5), rand(-1.6, .6), rand(-1, 1), rand(2, 4), .05, .02, T.GLOW, [7, 2.4, .5, 1], [3, .4, .05, 0], 0, .1, 1); else if (this.kind === 'moon') F.p.emit(x, y, z, rand(-.3, .3), rand(-.1, .5), rand(-.3, .3), rand(2, 4), .05, .02, T.GLOW, [1.2, 3.4, 6, .9], [.2, .8, 2, 0], 0, .1, 1); }
    if (this.dir < 0 && this.k <= 0) { const w = this.w0; g.sky.apply({ ...b }, false); g.sky.setSun(b.az, b.el); g.sky.bake(b.envI ?? .55); if (g.zb) { Object.assign(g.zb, b.z); if (!g.level.def.zones) { Object.assign(g.zk, b.z); g.post.exposure = b.z.exp; } } if (this.kind === 'storm') g.fx.setWeather(w); this.w0 = null; g.audio.loop('comet', null, 0); const nx = this.next, gp = this.gap, q = this.queue, od = this.order; this.reset(); this.next = nx; this.gap = gp; this.order = od; this.queue = null; if (q) this.start(...q); }
  }
}
