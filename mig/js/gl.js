// A small painter on WebGL2: one program, quads in batches. The world is a pencil sketch, and the light turns it into paint.
const VS = `#version 300 es
layout(location=0) in vec2 aPos; layout(location=1) in vec2 aUv; layout(location=2) in vec4 aCol; layout(location=3) in vec2 aMix;
uniform vec4 uView; uniform vec2 uRes;            // view: camera x, y, pixels in a tile, shake
out vec2 vUv, vP; out vec4 vCol; flat out float vMode; out float vLife;
void main(){ vUv=aUv; vP=aPos; vCol=aCol; vLife=aMix.x; vMode=aMix.y;
  vec2 s=(aPos-uView.xy)*uView.z; gl_Position=vec4(s.x/uRes.x*2.-1., 1.-s.y/uRes.y*2., 0., 1.); }`;
const FS = `#version 300 es
precision highp float; precision highp int;
in vec2 vUv, vP; in vec4 vCol; flat in float vMode; in float vLife; out vec4 o;
uniform sampler2D uTex, uNoise; uniform vec4 uLights[24]; uniform int uN; uniform float uTime, uRev, uWash, uPx; uniform vec3 uPaper, uInk, uGlow;
float nz(vec2 p){ return texture(uNoise,p).r; }
// how much of the paint has reached this place, and how close the wet edge is
vec2 lit(vec2 p){ float n=(nz(p*.09)-.5)*.62+(nz(p*.31+.3)-.5)*.2, m=0., e=0.;
  for(int i=0;i<uN;i++){ vec4 l=uLights[i]; if(l.z<.02) continue; float d=length(p-l.xy)+n*min(1.,l.z*.6)-l.z; m=max(m,(1.-smoothstep(-.07,.05,d))*l.w); e=max(e,smoothstep(-.42,-.05,d)*(1.-smoothstep(-.05,.04,d))*l.w); }
  return vec2(m,e); }
vec3 sketch(vec3 c, vec2 p, float white){
  float L=dot(c,vec3(.3,.58,.12)), d=1.-L; vec2 w=p+(nz(p*.13)-.5)*.16;
  float a=abs(fract((w.x+w.y)*5.2)-.5)*2., b=abs(fract((w.x-w.y*.9)*4.7)-.5)*2., g=nz(vec2(p.x*.83+p.y*.31,p.y*.79-p.x*.37)*.9)*.5+nz(vec2(p.x*.21-p.y*.13,p.y*.23+p.x*.11)+.2)*.5;
  float t=mix(.955,1.02,g);
  float h1=smoothstep(.30,.62,d+(g-.5)*.35)*smoothstep(.42,.05,a)*.34, h2=smoothstep(.55,.85,d+(g-.5)*.3)*smoothstep(.42,.05,b)*.34;
  float solid=smoothstep(.70,.93,d);
  float k=clamp(1.-(d*.22+h1+h2),0.,1.)*t; k=mix(k,.0,solid*.9);
  return mix(uInk,mix(uPaper,vec3(.985,.975,.96),white),clamp(k,0.,1.)); }
void main(){
  if(vMode>1.5&&vMode<2.5){                       // the dial round the light
    vec2 q=vUv*2.-1.; float r=length(q), R=vLife, px=uPx/R*1.2, a=atan(q.y,q.x)/6.2831853+vCol.r;
    float n=(nz(vP*.09)-.5)*.62+(nz(vP*.31+.3)-.5)*.2; float rr=(r*1.25*R+n*.35)/R;
    float s=fract(a*60.), big=step(.5,1.-step(1.,mod(floor(a*60.),5.)));
    float tick=smoothstep(.5,.5-px*14.,abs(s-.5)*(big>.5?1.3:2.4)+.18)*smoothstep(1.03-px,1.03,rr)*smoothstep(1.03+(big>.5?.10:.055)+px,1.03+(big>.5?.10:.055),rr);
    float line=smoothstep(px*1.6,px*.4,abs(rr-1.005)); float A=max(tick,line*.75)*vCol.a;
    o=vec4(mix(uInk,uGlow,step(tick,line*.75)),1.)*A; return; }
  if(vMode>3.5&&vMode<4.5){                       // the dark: it knows no time, so it is always moving
    float y=vUv.y, x=vP.x; float top=.16+.07*sin(x*2.3+uTime*.9)+.05*sin(x*5.1-uTime*1.3)+(nz(vec2(x*.12,uTime*.02))-.5)*.2;
    float m=vCol.g>.5?smoothstep(top-.03,top+.03,y):1.; float sm=vCol.g>.5?smoothstep(top-.34,top+.1,y+(nz(vec2(x*.2+uTime*.03,y*.3-uTime*.05))-.5)*.3)*.45:0.;
    vec3 c=mix(vec3(.13,.10,.20),vec3(.05,.035,.09),clamp(y+.2*nz(vec2(x,y)*.3+uTime*.02),0.,1.)); o=vec4(c,1.)*max(m,sm)*vCol.a; return; }
  vec2 uv=vUv; if(uWash>0.){ float b=floor(gl_FragCoord.y/7.); uv.x+=(nz(vec2(b*.037,uTime*3.))-.5)*.006*uWash; }
  vec4 t=texture(uTex,uv); if(t.a<.004) discard; vec3 c=t.rgb/t.a*vCol.rgb;
  if(vMode>6.5){ if(uWash>0.){ float g=dot(c,vec3(.3,.59,.11)); c=mix(c,mix(vec3(.24,.18,.42),vec3(.93,.88,1.),g),uWash*.8)*(1.-.10*uWash*step(.5,fract(gl_FragCoord.y/6.))); } o=vec4(c,1.)*t.a*vCol.a; return; }   // a sketch made beforehand
  if(vMode>2.5&&vMode<3.5){ o=vec4(c*t.a*vCol.a, vLife*t.a*vCol.a); return; }    // glow: life says how solid it is
  vec2 l=vMode>.5?lit(vP):vec2(vLife,0.);
  if(vMode>4.5&&vMode<5.5) l=vec2(max(vLife,lit(vP).x),0.);
  if(vMode<.5){ float n=nz(vP*.4); l.x=smoothstep(0.,1.,clamp(vLife*1.6-n*.6,0.,1.)); }
  if(vMode>5.5){ float q=l.x; vec3 cc=mix(c,c*c*1.02,l.y*.75); if(uRev>0.) cc=mix(cc,vec3(dot(cc,vec3(.4,.5,.1)))*vec3(.92,.78,1.22)+vec3(.05,.0,.1),uRev*.55); o=vec4(cc,1.)*q*t.a; return; }
  vec3 col=c, s=l.x<.999?sketch(c,vP,vMode<.5?.75:vMode<1.5?vLife:0.):c; col=mix(col,col*col*1.02,l.y*.75);                  // pigment gathers at the wet edge
  if(uRev>0.) col=mix(col,vec3(dot(col,vec3(.4,.5,.1)))*vec3(.92,.78,1.22)+vec3(.05,.0,.1),uRev*.55);
  col=mix(s,col,l.x);
  if(uWash>0.){ float g=dot(col,vec3(.3,.59,.11)); col=mix(col,mix(vec3(.24,.18,.42),vec3(.93,.88,1.),g),uWash*.8); col*=1.-.10*uWash*step(.5,fract(gl_FragCoord.y/6.)); }
  o=vec4(col,1.)*t.a*vCol.a; }`;

export const MODE = { obj: 0, world: 1, dial: 2, glow: 3, dark: 4, both: 5, lens: 6, flat: 7 };
const FL = 10, MAXQ = 3000;

export class Painter {
  constructor(canvas) {
    this.cv = canvas;
    this.gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    if (!this.gl) throw new Error('webgl2');
    this.data = new Float32Array(MAXQ * 4 * FL); this.n = 0; this.tex = null; this.lights = new Float32Array(24 * 4); this.nl = 0;
    this.view = { x: 0, y: 0, s: 40 }; this.paper = [0.9, 0.88, 0.85]; this.ink = [0.2, 0.18, 0.24]; this.glow = [1, 1, 1]; this.time = 0; this.rev = 0; this.wash = 0;
    this.setup();
  }
  setup() {
    const g = this.gl, sh = (t, s) => { const x = g.createShader(t); g.shaderSource(x, s); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS) && !g.isContextLost()) throw new Error(g.getShaderInfoLog(x)); return x; };
    const p = this.p = g.createProgram(); g.attachShader(p, sh(g.VERTEX_SHADER, VS)); g.attachShader(p, sh(g.FRAGMENT_SHADER, FS)); g.linkProgram(p);
    if (!g.getProgramParameter(p, g.LINK_STATUS) && !g.isContextLost()) throw new Error(g.getProgramInfoLog(p));
    this.u = {}; for (const n of ['uView', 'uRes', 'uTex', 'uNoise', 'uLights', 'uN', 'uTime', 'uRev', 'uWash', 'uPx', 'uPaper', 'uInk', 'uGlow']) this.u[n] = g.getUniformLocation(p, n);
    this.vao = g.createVertexArray(); g.bindVertexArray(this.vao);
    this.vb = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, this.vb); g.bufferData(g.ARRAY_BUFFER, this.data.byteLength, g.DYNAMIC_DRAW);
    [[0, 2, 0], [1, 2, 2], [2, 4, 4], [3, 2, 8]].forEach(([l, n, o]) => { g.enableVertexAttribArray(l); g.vertexAttribPointer(l, n, g.FLOAT, false, FL * 4, o * 4); });
    const ix = new Uint16Array(MAXQ * 6); for (let i = 0; i < MAXQ; i++) ix.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3], i * 6);
    g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ELEMENT_ARRAY_BUFFER, ix, g.STATIC_DRAW);
    g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); g.disable(g.DEPTH_TEST);
    this.noise = this.makeNoise();
  }
  makeNoise() {
    // soft blots that tile
    const N = 256, a = new Float32Array(N * N); let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (const [c, amp] of [[8, .45], [16, .27], [32, .16], [64, .12]]) {
      const v = Array.from({ length: c * c }, rnd), s = N / c;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const fx = x / s, fy = y / s, ix = Math.floor(fx), iy = Math.floor(fy); let tx = fx - ix, ty = fy - iy; tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
        const g = (i, j) => v[(j % c) * c + (i % c)];
        a[y * N + x] += amp * ((g(ix, iy) * (1 - tx) + g(ix + 1, iy) * tx) * (1 - ty) + (g(ix, iy + 1) * (1 - tx) + g(ix + 1, iy + 1) * tx) * ty);
      }
    }
    const b = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) { const v = Math.max(0, Math.min(255, (a[i] - .5) * 1.5 * 255 + 127)); b[i * 4] = b[i * 4 + 1] = b[i * 4 + 2] = v; b[i * 4 + 3] = 255; }
    const g = this.gl, t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, N, N, 0, g.RGBA, g.UNSIGNED_BYTE, b); g.generateMipmap(g.TEXTURE_2D);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); return t;
  }
  texture(canvas, old, mirror) {
    const g = this.gl, t = old || g.createTexture(); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, t); this.bound = null;
    g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, canvas); g.generateMipmap(g.TEXTURE_2D);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR);
    const w = mirror ? g.MIRRORED_REPEAT : g.CLAMP_TO_EDGE; g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, w); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, w); return t;
  }
  drop(t) { if (t) this.gl.deleteTexture(t); }
  // draws something once into a picture of its own. Such a picture stands on its head: use uv [0, 1, 1, 0]
  bake(w, h, view, old, draw) {
    const g = this.gl, t = old || g.createTexture(), keep = [this.view, this.nl, this.wash, this.rev]; w = Math.max(1, Math.min(4096, Math.round(w))); h = Math.max(1, Math.min(4096, Math.round(h))); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, w, h, 0, g.RGBA, g.UNSIGNED_BYTE, null);
    for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v);
    const f = this.fb && g.isFramebuffer(this.fb) ? this.fb : (this.fb = g.createFramebuffer()); g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0);
    this.view = view; this.nl = 0; this.wash = this.rev = 0; this.tex = null; this.begin(w, h, true); draw(); this.flush(); g.bindFramebuffer(g.FRAMEBUFFER, null); [this.view, this.nl, this.wash, this.rev] = keep; this.tex = this.bound = null; return t;
  }
  begin(w, h, clear) {
    const g = this.gl; g.viewport(0, 0, w, h); if (clear) g.clearColor(0, 0, 0, 0); else g.clearColor(this.paper[0], this.paper[1], this.paper[2], 1); g.clear(g.COLOR_BUFFER_BIT); g.useProgram(this.p); g.bindVertexArray(this.vao);
    const u = this.u, v = this.view; g.uniform4f(u.uView, v.x, v.y, v.s, 0); g.uniform2f(u.uRes, w, h); g.uniform1i(u.uTex, 0); g.uniform1i(u.uNoise, 1);
    g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, this.noise); g.activeTexture(g.TEXTURE0);
    g.uniform4fv(u.uLights, this.lights); g.uniform1i(u.uN, this.nl); g.uniform1f(u.uTime, this.time % 1000); g.uniform1f(u.uRev, this.rev); g.uniform1f(u.uWash, this.wash); g.uniform1f(u.uPx, 1 / v.s);
    g.uniform3fv(u.uPaper, this.paper); g.uniform3fv(u.uInk, this.ink); g.uniform3fv(u.uGlow, this.glow); this.n = 0; this.bound = null; this.calls = 0;
  }
  // move the camera in the middle of a frame, for layers that lie further away
  camera(x, y, s) { this.flush(); this.gl.uniform4f(this.u.uView, x, y, s, 0); }
  light(i, x, y, r, k) { const l = this.lights; l[i * 4] = x; l[i * 4 + 1] = y; l[i * 4 + 2] = r; l[i * 4 + 3] = k === undefined ? 1 : k; }
  use(t) { if (t !== this.tex) { this.flush(); this.tex = t; } }
  // x, y: the centre. uv: [u0, v0, u1, v1]
  quad(uv, x, y, w, h, rot, life, r, g, b, a, mode) {
    if (this.n >= MAXQ) this.flush();
    const d = this.data; let i = this.n++ * 4 * FL; const c = rot ? Math.cos(rot) : 1, s = rot ? Math.sin(rot) : 0, hw = w / 2, hh = h / 2;
    for (let k = 0; k < 4; k++) {
      const px = k & 1 ? hw : -hw, py = k & 2 ? hh : -hh;
      d[i++] = x + px * c - py * s; d[i++] = y + px * s + py * c; d[i++] = k & 1 ? uv[2] : uv[0]; d[i++] = k & 2 ? uv[3] : uv[1];
      d[i++] = r; d[i++] = g; d[i++] = b; d[i++] = a; d[i++] = life; d[i++] = mode;
    }
  }
  // four corners given one by one, for ribbons
  strip(uv, x0, y0, x1, y1, x2, y2, x3, y3, life, r, g, b, a, mode) {
    if (this.n >= MAXQ) this.flush();
    const d = this.data; let i = this.n++ * 4 * FL; const X = [x0, x1, x2, x3], Y = [y0, y1, y2, y3];
    for (let k = 0; k < 4; k++) { d[i++] = X[k]; d[i++] = Y[k]; d[i++] = k & 1 ? uv[2] : uv[0]; d[i++] = k & 2 ? uv[3] : uv[1]; d[i++] = r; d[i++] = g; d[i++] = b; d[i++] = a; d[i++] = life; d[i++] = mode; }
  }
  flush() {
    if (!this.n) return; const g = this.gl;
    if (this.bound !== this.tex) { g.bindTexture(g.TEXTURE_2D, this.tex); this.bound = this.tex; }
    g.bindBuffer(g.ARRAY_BUFFER, this.vb); g.bufferSubData(g.ARRAY_BUFFER, 0, this.data, 0, this.n * 4 * FL);
    g.drawElements(g.TRIANGLES, this.n * 6, g.UNSIGNED_SHORT, 0); this.n = 0; this.calls++;
  }
}

// many small pictures on one big sheet
export class Sheet {
  constructor(px, size) { this.px = px; this.size = size || 2048; this.cv = document.createElement('canvas'); this.cv.width = this.cv.height = this.size; this.c = this.cv.getContext('2d'); this.reset(); }
  reset() { this.c.setTransform(1, 0, 0, 1, 0, 0); this.c.clearRect(0, 0, this.size, this.size); this.map = {}; this.x = this.y = 2; this.row = 0; }
  // w, h in tiles; the painter draws with (0, 0) in the middle and one tile as the unit
  add(name, w, h, paint, k) {
    if (this.map[name]) return this.map[name];
    const px = this.px * (k || 1), W = Math.ceil(w * px), H = Math.ceil(h * px);
    if (this.x + W + 4 > this.size) { this.x = 2; this.y += this.row + 4; this.row = 0; }
    if (this.y + H + 2 > this.size) { console.warn('sheet is full at', name); return this.map[name] = Object.assign([0, 0, 0.001, 0.001], { w, h }); }
    const c = this.c; c.save(); c.beginPath(); c.rect(this.x, this.y, W, H); c.clip(); c.translate(this.x + W / 2, this.y + H / 2); c.scale(px, px); paint(c); c.restore();
    const S = this.size, r = Object.assign([this.x / S, this.y / S, (this.x + W) / S, (this.y + H) / S], { w, h }); this.x += W + 4; this.row = Math.max(this.row, H); return this.map[name] = r;
  }
}
