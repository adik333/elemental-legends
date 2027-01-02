// Sky dome, sun/ambient rig, image-based lighting, weather and lightning.
import { EXTRA } from './extras.js';
import * as THREE from 'three';
import { NOISE, ATMOS_PARS, SKY_FULL, CLOUD_FS, atmosUniforms, G } from '../core/shaderlib.js';
import { lerp } from '../core/util.js';

export class Sky {
  constructor(scene, renderer, shadowSize, cloudSize = 0) {
    this.scene = scene; this.renderer = renderer;
    const m = new THREE.ShaderMaterial({ uniforms: atmosUniforms(), side: THREE.BackSide, depthWrite: false, depthFunc: THREE.LessEqualDepth,
      vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
      fragmentShader: `varying vec3 vD;uniform float uTime;${NOISE}${ATMOS_PARS}${SKY_FULL}void main(){gl_FragColor=vec4(skyFull(normalize(vD),1.),1.);}` });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), m); this.dome.frustumCulled = false; this.dome.renderOrder = 100; scene.add(this.dome);
    this.sun = new THREE.DirectionalLight(0xffffff, 3); const s = this.sun.shadow; this.sun.castShadow = true; s.mapSize.set(shadowSize, shadowSize); s.camera.near = 1; s.camera.far = 260; s.bias = -.0004; s.normalBias = .06; s.radius = 2.2; this.setShadowRange(46);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x444444, .6); scene.add(this.sun, this.sun.target, this.hemi);
    this.sun.layers.enableAll(); this.hemi.layers.enableAll(); this.pm = new THREE.PMREMGenerator(renderer); this.envScene = new THREE.Scene(); this.envDome = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), new THREE.ShaderMaterial({ uniforms: atmosUniforms(), side: THREE.BackSide, vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 vD;uniform float uTime;uniform vec3 uGnd;${NOISE}${ATMOS_PARS}${SKY_FULL}void main(){vec3 d=normalize(vD);vec3 c=min(skyFull(d,0.),vec3(5.));c=mix(c,uGnd,smoothstep(.02,-.12,d.y));gl_FragColor=vec4(c,1.);}` })); this.envDome.material.uniforms.uGnd = { value: new THREE.Color(.1, .09, .07) }; this.envScene.add(this.envDome);
    this.az = 0; this.el = .6; this.flash = 0; this.nextBolt = 6; this.storm = 0; this.setClouds(cloudSize);
  }
  /** Volumetric clouds live in two hemisphere maps: one shows while the next is marched strip by strip. */
  setClouds(n) {
    this.cl?.forEach(t => t.dispose()); this.cl = null; this.cn = n; G.uCloudOn.value = 0; G.tCloudA.value = G.tCloudB.value = null; if (!n) return;
    this.cl = [0, 1, 2].map(() => new THREE.WebGLRenderTarget(n, n, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }));
    if (!this.cq) { this.cq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { uTime: { value: 0 }, uCloudCov: G.uCloudCov, uSunDir: G.uSunDir }, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: CLOUD_FS })); this.cq.frustumCulled = false; this.cs = new THREE.Scene(); this.cs.add(this.cq); this.cc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); }
    if (this.preset) this.fillClouds();
  }
  _march(t, y0, y1) { const r = this.renderer, o = r.getRenderTarget(), a = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; t.scissorTest = true; t.scissor.set(0, y0, this.cn, y1 - y0); r.setRenderTarget(t); r.render(this.cs, this.cc); r.setRenderTarget(o); r.shadowMap.autoUpdate = a; }
  fillClouds() { if (!this.cl) return; const u = this.cq.material.uniforms.uTime; u.value = G.uTime.value; this._march(this.cl[0], 0, this.cn); G.tCloudA.value = G.tCloudB.value = this.cl[0].texture; G.uCloudMix.value = 1; G.uCloudOn.value = this.preset?.soft ? 2 : 1; this.ca = 0; this.cb = 0; this.cw = 1; this.cy = 0; this.ct = 0; u.value += 9; }
  _clouds(dt) {
    if (!this.cl) return; this.ct += dt; G.uCloudMix.value = Math.min(1, this.ct / 8); const S = 48, h = this.cn / S;
    if (this.cy < S && this.ct > this.cy * .15) { this._march(this.cl[this.cw], Math.floor(this.cy * h), Math.floor((this.cy + 1) * h)); this.cy++; }
    if (this.cy >= S && this.ct >= 8) { const w = this.cw; this.cw = this.ca === this.cb ? 2 : this.ca; this.ca = this.cb; this.cb = w; G.tCloudA.value = this.cl[this.ca].texture; G.tCloudB.value = this.cl[this.cb].texture; G.uCloudMix.value = 0; this.ct = 0; this.cy = 0; this.cq.material.uniforms.uTime.value = G.uTime.value + 9; }
  }
  setShadowRange(r) { const c = this.sun.shadow.camera; c.left = c.bottom = -r; c.right = c.top = r; c.updateProjectionMatrix(); this.range = r; }
  /** a: atmosphere preset (see levels). */
  apply(a, bake = true) {
    const set = (k, v) => G[k].value.set(v);
    this.preset = a; set('uZenith', a.zenith); set('uHorizon', a.horizon); set('uCloudLit', a.cloudLit); set('uCloudDark', a.cloudDark); set('uFogTint', a.fogTint ?? 0xffffff);
    G.uCloudCov.value = a.cov ?? .5; G.uStars.value = a.stars ?? 0; G.uRainbow.value = a.rainbow ?? 0; a.fog = a.fog0 ??= (a.fog ?? .003) * .40; G.uFogD.value = a.fog; G.uFogY.value = a.fogY ?? 0; G.uFogK.value = a.fogK ?? .06;
    G.tSky.value = EXTRA.sky; G.uSkyOn.value = a.photo && EXTRA.sky ? 1 : 0; G.uSunCol.value.set(a.sunCol).multiplyScalar(a.sunGlow ?? 1); this.sun.color.set(a.sunCol); a.sunI = a.sun0 ??= (a.sunI ?? 3) * 1.22; this.sun.intensity = a.sunI; this.hemi.color.set(a.amb ?? a.horizon); this.hemi.groundColor.set(a.ground ?? 0x3a3226); a.ambI = a.amb0 ??= (a.ambI ?? .7) * .62; this.hemi.intensity = a.ambI;
    { const s = a.split; G.uSplit.value.set(s ? s.dir[0] : 0, s ? s.dir[1] : 0, s ? 1 : 0, 0); if (s) { set('uZenB', s.zenith); set('uHorB', s.horizon); } } this.envDome.material.uniforms.uGnd.value.set(a.ground ?? 0x3a3226).multiplyScalar(.5); this.storm = a.storm ?? 0; this.setSun(a.az, a.el);
    if (bake) this.fillClouds(); if (bake) this.bake(a.envI ?? .55);
  }
  bake(I = .55) { this.env?.dispose(); this.env = this.pm.fromScene(this.envScene, 0, .1, 100); this.scene.environment = this.env.texture; this.scene.environmentIntensity = I; this.envI = I; }
  setSun(az, el) { this.az = az; this.el = el; G.uSunDir.value.set(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)).normalize(); }
  bolt(k = 1) { this.flash = k; this.onBolt?.(k); }
  update(dt, focus) {
    if (this.preset?.drift) this.setSun(this.az + this.preset.drift[0] * dt, Math.max(.06, this.el + this.preset.drift[1] * dt));
    this._clouds(dt); const d = G.uSunDir.value, t = this.sun.target.position, snap = this.range * 2 / this.sun.shadow.mapSize.x * 8;
    t.set(Math.round(focus.x / snap) * snap, Math.round(focus.y / snap) * snap, Math.round(focus.z / snap) * snap); this.sun.position.copy(t).addScaledVector(d, 130);
    if (this.storm) { this.nextBolt -= dt; if (this.nextBolt < 0) { this.nextBolt = 4 + Math.random() * 11 / this.storm; this.bolt(.6 + Math.random() * .5); } }
    this.flash = Math.max(0, this.flash - dt * 2.4); const f = this.flash * (Math.random() < .25 ? .4 : 1); G.uFlash.value = f * .8; this.hemi.intensity = (this.preset?.ambI ?? .7) + f * 2.2;
  }
}
