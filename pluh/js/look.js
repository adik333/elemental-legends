// The picture: glossy jelly drops lying in sunlit shallow water. WebGL2, a few small programs, everything instanced.
// Lengths are in world units (the screen is always 400 wide), y grows downwards.

const COMMON = `#version 300 es
precision highp float; precision highp int;
uniform vec2 uShake;
uniform vec4 uView;   // width and height of the world, pixels in a unit, time
`;

// ---- the bottom of the pool: colour, a net of sunlight, rings from every touch
const GROUND_VS = COMMON + `
layout(location=0) in vec2 aQ; out vec2 vP;
void main(){ vP=aQ*uView.xy; gl_Position=vec4(aQ.x*2.-1., 1.-aQ.y*2., 0., 1.); }`;
const NET_FS = COMMON + `
in vec2 vP; out vec4 o; uniform vec4 uRing[8];
// thin bright threads, as the sun draws them on the bottom of a shallow sea
float net(vec2 p, float t){ mat3 M=mat3(-2.,-1.,2., 3.,-2.,1., 1.,2.,2.); vec3 k=vec3(p,t); float d=1.; k=M*k*.5; d=min(d,length(.5-fract(k))); k=M*k*.4; d=min(d,length(.5-fract(k))); k=M*k*.3; d=min(d,length(.5-fract(k))); return pow(d,7.)*25.; }
void main(){ vec2 p=vP; float lift=0.;
  for(int i=0;i<8;i++){ vec4 r=uRing[i]; if(r.w<=0.) continue; vec2 d=vP-r.xy; float l=length(d)+.001, x=(l-r.z)/(10.+r.z*.10); float w=exp(-x*x)*r.w; float s=cos(x*2.2); p-=d/l*w*s*16.; lift+=w*s; }
  float n=net(p*.0042, uView.w*.055); o=vec4(clamp(n,0.,1.), clamp(lift*.5+.5,0.,1.), 0., 1.); }`;
const GROUND_FS = COMMON + `
in vec2 vP; out vec4 o; uniform sampler2D uNet; uniform vec3 uTop, uLow, uSun; uniform vec4 uDark;  // uDark: colour of danger and how much
float h(vec2 p){ return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5); }
void main(){ vec2 u=vP/uView.xy; vec2 t=texture(uNet, vec2(u.x,1.-u.y)).rg; float g=clamp(u.y*.9+(u.x-.5)*.25,0.,1.);
  vec3 c=mix(uTop,uLow,g); float near=1.-smoothstep(0.,1.1,length((u-vec2(.25,.05))*vec2(1.,.8)));
  c+=uSun*(t.r*(.16+.16*near)+near*.07); c+=(t.g-.5)*.35*uSun; c=mix(c,uDark.rgb,uDark.a*(smoothstep(.55,0.,u.y)*.55+.12));
  c+=(h(gl_FragCoord.xy)-.5)/255.; o=vec4(c,1.); }`;

// ---- drops. The same numbers go to the shadow and to the body
const DROP_VS = COMMON + `
layout(location=0) in vec2 aQ;
layout(location=1) in vec4 aPos;    // x, y, radius, seed
layout(location=2) in vec4 aForm;   // stretch along x and along the diagonal, height above the bottom, brightness
layout(location=3) in vec4 aCol;    // colour, how visible
layout(location=4) in vec4 aCut;    // the fresh side of a cut: direction, size of the parent, how fresh
layout(location=5) in vec4 aEye;    // where it looks, how closed the lids are, mood: -1 afraid, 0 calm, 1 happy
layout(location=6) in vec4 aKind;   // ice, soap, oil, hollow (negative)
uniform float uShadow;
out vec2 vL; flat out vec4 fPos, fForm, fCol, fCut, fEye, fKind;
void main(){ fPos=aPos; fForm=aForm; fCol=aCol; fCut=aCut; fEye=aEye; fKind=aKind;
  float r=aPos.z, k=uShadow>.5?2.1:1.5+aCut.w*.4; vec2 l=(aQ*2.-1.)*k; vL=l; vec2 p=aPos.xy+l*r;
  if(uShadow>.5) p+=vec2(.20,.34)*r+vec2(10.,20.)*aForm.z;
  p+=uShake; gl_Position=vec4(p.x/uView.x*2.-1., 1.-p.y/uView.y*2., 0., 1.); }`;
const SHAPE = `
in vec2 vL; flat in vec4 fPos, fForm, fCol, fCut, fEye, fKind; out vec4 o;
vec2 form(vec2 p){ float a=fForm.x, b=fForm.y, m=sqrt(max(1.-a*a-b*b,.2)); return mat2(1.-a,-b,-b,1.+a)*p/m; }   // undo the stretch, keep the area
float body(vec2 p){ float d=length(p)-1.;
  if(fCut.w>.001){ vec2 n=fCut.xy; float R=fCut.z; vec2 c=p-n*.424*R; float half_=max(length(c)-R, dot(c,n)); d=mix(d,half_,fCut.w); }
  return d; }`;
const SHADOW_FS = COMMON + SHAPE + `
void main(){ vec2 p=form(vL); float lift=fForm.z, d=body(p*(1.+.05*lift)), soft=.30+.5*lift;
  float s=smoothstep(soft,-soft*.9,d); vec3 c=fCol.rgb; float solid=1.-fKind.w*.7;
  // light goes through the jelly and gathers in a warm spot inside its own shadow
  float spot=exp(-dot(p-vec2(.10,.14),p-vec2(.10,.14))*(4.2-lift*1.5)); vec3 shade=c*c*.35;
  float a=s*(.50-.18*lift)*solid; vec3 light=(c*.95+.12)*spot*.85*s*solid;
  o=vec4(shade*a+light*.9, a)*fCol.a; }`;
const BODY_FS = COMMON + SHAPE + `
float hash(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }
void main(){ vec2 p=form(vL); float d=body(p), px=1.6/(fPos.z*uView.z); float edge=smoothstep(px,-px,d); if(edge<.003) discard;
  float rho=clamp(1.+d,0.,1.), t=uView.w; vec2 dir=p/max(length(p),.001), L=normalize(vec2(-.52,-.85));
  float side=dot(p,L), z=sqrt(max(0.,1.-pow(rho,2.6)));
  vec3 mid=fCol.rgb, deep=mid*mid*(.62+.25*mid)+vec3(.20,.03,0.)*smoothstep(.55,.8,mid.g)*smoothstep(.5,.2,mid.b)*mid.r, warm=1.-(1.-mid)*(1.-mid*.75-.10);
  if(fKind.y>.5){ float w=sin(p.x*3.+t*.7+fPos.w)+sin(p.y*4.-t*.5)+sin((p.x+p.y)*3.+t*.4); vec3 film=.62+.38*cos(vec3(0.,2.1,4.2)+w*1.3+rho*3.); mid=film; deep=film*vec3(.55,.55,.72); warm=mix(film,vec3(1.),.5); }
  // light enters at the top left, is swallowed, and comes out bright at the far side
  vec3 c=mix(mid,deep,smoothstep(-.35,.95,side)*.62); float far=smoothstep(-.05,-.85,side)*smoothstep(1.02,.72,rho); c=mix(c,warm,far*.85);
  c=mix(c,deep,smoothstep(.80,1.,rho)*(.62-.30*far)); c+=mid*fForm.w*.36;
  // tiny bubbles hang inside
  for(int i=0;i<4;i++){ float s=hash(vec2(fPos.w,float(i))), q=hash(vec2(float(i)*3.1,fPos.w)); vec2 b=vec2(cos(s*6.28),sin(s*6.28))*(.35+.42*q)+vec2(0.,.03*sin(t*(.6+s)+s*9.)); float br=.022+.030*q, bd=length(p-b)-br; c+=(smoothstep(.02,-.01,bd)*.16+smoothstep(.016,.0,abs(bd))*.22)*warm; }
  if(fKind.w>.5){ float hole=smoothstep(.66,.60,rho); c=mix(c,deep*.55,hole*.75); }
  float a=1.-.12*z; if(fKind.y>.5) a*=.55+.45*smoothstep(.55,1.,rho); if(fKind.w>.5) a*=.86;
  // the eyes
  float mood=fEye.w, happy=smoothstep(.35,.8,mood), scare=smoothstep(-.3,-.9,mood); vec3 ink=deep*.16;
  if(fEye.z<1.5){ for(int i=0;i<2;i++){ float sx=i==0?-1.:1.; vec2 e=p-vec2(sx*.265+fEye.x*.05,-.43+fEye.y*.04); float er=.158+.028*scare; float ed=length(e*vec2(1.06,.92))-er, open=fEye.z;
      float lid=smoothstep(-px,px,e.y-(-er*1.1+open*er*2.3)); float w=smoothstep(px,-px,ed)*lid*(1.-happy); c=mix(c,vec3(1.,.995,.98),w);
      vec2 pu=e-fEye.xy*er*.46; float pr=er*(.62-.20*scare); c=mix(c,ink,smoothstep(px,-px,length(pu)-pr)*w); c=mix(c,vec3(1.),smoothstep(px,-px,length(pu-vec2(-.34,-.38)*pr)-pr*.30)*w);
      vec2 z2=e+vec2(0.,er*.45); float line=smoothstep(.028+px,.028-px,abs(length(z2)-er*.92))*smoothstep(-px,px,z2.y-er*.12)*smoothstep(.75,1.,open)*(1.-happy); c=mix(c,ink,line);
      vec2 h=e-vec2(0.,er*.55); float arc=smoothstep(.030+px,.030-px,abs(length(h)-er*.92))*smoothstep(px,-px,h.y+er*.16); c=mix(c,ink,arc*happy); } }
  // the shine
  vec2 g=p-L*.75; g=mat2(L.x,-L.y,L.y,L.x)*g; float win=length(vec2(g.x*2.5,g.y))-.25; float sp=smoothstep(.05,-.04,win)*.92; vec2 g2=p-normalize(vec2(-.86,-.50))*.80; sp=max(sp,smoothstep(.055,.02,length(g2))*.8);
  float rim=smoothstep(.90,.965,rho)*smoothstep(1.,.975,rho)*(smoothstep(.25,.95,side)*.75+smoothstep(-.35,-.95,side)*.55); c=mix(c,vec3(1.),clamp(sp+rim*.7,0.,1.)); a=max(a,sp);
  if(fKind.x>.0){ // frost
    float f=0.; for(int i=0;i<6;i++){ float an=float(i)*1.0472+fPos.w; vec2 ax=vec2(cos(an),sin(an)); float al=dot(p,ax), ac=abs(dot(p,vec2(-ax.y,ax.x))); f=max(f,smoothstep(.030,.008,ac)*step(0.,al)*step(al,.93)); for(int k=1;k<4;k++){ float at=float(k)*.24; f=max(f,smoothstep(.024,.006,abs(ac-(al-at)*.9))*step(at,al)*step(al,at+.17)); } }
    vec3 ice=mix(vec3(.80,.93,1.),vec3(1.),f); float cover=min(1.,fKind.x)*(.55+.20*rho); c=mix(c,ice,max(cover,f*.9*min(1.,fKind.x))); c=mix(c,vec3(1.),sp*.6); a=1.; }
  o=vec4(c,1.)*a*edge*fCol.a; }`;

// ---- numbers, painted on a sheet once each
const GLYPH_VS = COMMON + `
layout(location=0) in vec2 aQ; layout(location=1) in vec4 aPos; layout(location=2) in vec4 aUv; layout(location=3) in vec4 aCol; layout(location=4) in vec4 aForm;
out vec2 vUv; flat out vec4 fCol; flat out float fShade;
void main(){ vec2 q=(aQ-.5)*aPos.zw; float a=aForm.x*.8, b=aForm.y*.8; q=mat2(1.+a,b,b,1.-a)*q; vec2 p=aPos.xy+q+uShake; vUv=mix(aUv.xy,aUv.zw,aQ); fCol=aCol; fShade=aForm.z; gl_Position=vec4(p.x/uView.x*2.-1., 1.-p.y/uView.y*2., 0., 1.); }`;
const GLYPH_FS = COMMON + `
in vec2 vUv; flat in vec4 fCol; flat in float fShade; out vec4 o; uniform sampler2D uTex;
void main(){ vec4 t=texture(uTex,vUv); if(fShade<0.){ o=t*fCol.a; return; } float a=t.r, s=t.g*fShade*(1.-a); o=vec4(fCol.rgb*a+fCol.rgb*0., a)*fCol.a+vec4(vec3(0.),s*.42)*fCol.a; }`;

// ---- droplets of a splash, flashes and rings
const SPARK_VS = COMMON + `
layout(location=0) in vec2 aQ; layout(location=1) in vec4 aPos; layout(location=2) in vec4 aCol; layout(location=3) in vec4 aMode;  // kind, stretch, angle, inner
out vec2 vL; flat out vec4 fCol, fMode; flat out float fPx;
void main(){ vec2 l=(aQ*2.-1.)*1.2; vL=l; float c=cos(aMode.z), s=sin(aMode.z); vec2 q=l*vec2(1.+aMode.y,1./(1.+aMode.y))*aPos.z; q=vec2(q.x*c-q.y*s,q.x*s+q.y*c); vec2 p=aPos.xy+q+uShake; fCol=aCol; fMode=aMode; fPx=1.5/(aPos.z*uView.z); gl_Position=vec4(p.x/uView.x*2.-1., 1.-p.y/uView.y*2., 0., 1.); }`;
const SPARK_FS = COMMON + `
in vec2 vL; flat in vec4 fCol, fMode; flat in float fPx; out vec4 o;
void main(){ float r=length(vL), k=fMode.x;
  if(k<.5){ float a=smoothstep(1.+fPx,1.-fPx,r); float s=smoothstep(.34,.20,length(vL-vec2(-.34,-.42))); vec3 c=mix(fCol.rgb*fCol.rgb*.8+fCol.rgb*.2,fCol.rgb,smoothstep(-.8,.7,vL.y+.3)); c=mix(c,vec3(1.),s*.9); o=vec4(c,1.)*a*fCol.a; }
  else if(k<1.5){ float a=pow(max(0.,1.-r),2.2); o=vec4(fCol.rgb*a,a*.15)*fCol.a; }                     // a flash
  else { float a=smoothstep(1.+fPx,1.-fPx,r)*smoothstep(fMode.w-fPx,fMode.w+fPx,r); o=vec4(fCol.rgb,1.)*a*fCol.a; } }`;  // a ring

const FLOATS = { drop: 24, glyph: 16, spark: 12 }, MAX = { drop: 160, glyph: 220, spark: 700 };

export class Look {
  constructor(canvas, font) {
    const g = this.gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' }); if (!g) throw new Error('webgl2');
    this.canvas = canvas; this.font = font; this.rings = []; this.setup();
  }
  setup() {
    const g = this.gl; this.p = {}; const make = (vs, fs) => { const p = g.createProgram(); for (const [t, s] of [[g.VERTEX_SHADER, vs], [g.FRAGMENT_SHADER, fs]]) { const h = g.createShader(t); g.shaderSource(h, s); g.compileShader(h); if (!g.getShaderParameter(h, g.COMPILE_STATUS) && !g.isContextLost()) throw new Error(g.getShaderInfoLog(h)); g.attachShader(p, h); } g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS) && !g.isContextLost()) throw new Error(g.getProgramInfoLog(p)); const u = {}; for (const n of ['uView', 'uRing', 'uNet', 'uTop', 'uLow', 'uSun', 'uDark', 'uShadow', 'uTex', 'uShake']) u[n] = g.getUniformLocation(p, n); return { p, u }; };
    this.p.net = make(GROUND_VS, NET_FS); this.p.ground = make(GROUND_VS, GROUND_FS); this.p.shadow = make(DROP_VS, SHADOW_FS); this.p.body = make(DROP_VS, BODY_FS); this.p.glyph = make(GLYPH_VS, GLYPH_FS); this.p.spark = make(SPARK_VS, SPARK_FS);
    const quad = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, quad); g.bufferData(g.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), g.STATIC_DRAW);
    this.b = {}; for (const [k, n] of Object.entries(FLOATS)) {
      const vao = g.createVertexArray(), buf = g.createBuffer(), data = new Float32Array(MAX[k] * n); g.bindVertexArray(vao); g.bindBuffer(g.ARRAY_BUFFER, quad); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
      g.bindBuffer(g.ARRAY_BUFFER, buf); g.bufferData(g.ARRAY_BUFFER, data.byteLength, g.DYNAMIC_DRAW); for (let i = 0; i < n / 4; i++) { g.enableVertexAttribArray(i + 1); g.vertexAttribPointer(i + 1, 4, g.FLOAT, false, n * 4, i * 16); g.vertexAttribDivisor(i + 1, 1); } this.b[k] = { vao, buf, data, n: 0, f: n };
    }
    this.plain = g.createVertexArray(); g.bindVertexArray(this.plain); g.bindBuffer(g.ARRAY_BUFFER, quad); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0); g.bindVertexArray(null);
    this.net = null; this.netW = 0; this.sheet(); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
  }
  size(w, h, W, H) { const c = this.canvas; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } this.W = W; this.H = H; this.s = w / W; }

  // ---- the sheet of numbers: red is the letter, green its soft shadow
  sheet() { const g = this.gl; this.cells = new Map(); this.cx = 0; this.cy = 0; const c = this.sc = this.sc || Object.assign(document.createElement('canvas'), { width: 256, height: 128 }); this.s2 = c.getContext('2d', { willReadFrequently: true }); this.tex = g.createTexture(); g.bindTexture(g.TEXTURE_2D, this.tex); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, 2048, 2048, 0, g.RGBA, g.UNSIGNED_BYTE, null); for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v); }
  cell(text) {
    const old = this.cells.get(text); if (old) return old; const g = this.gl, x = this.s2, W = 256, H = 128; if (this.cy + H > 2048) { this.cells.clear(); this.cx = this.cy = 0; }
    const part = text.split('/'), size = part[1] ? 62 : 104, write = (x0, blur) => { x.shadowColor = blur ? '#fff' : 'transparent'; x.shadowBlur = blur * 2; x.shadowOffsetX = blur ? 600 : 0; x.fillStyle = '#fff'; if (part[1]) { x.fillText(part[0], x0, -6); x.fillText(part[1], x0, 50); x.beginPath(); x.roundRect ? x.roundRect(x0 - 30, -1, 60, 8, 4) : x.rect(x0 - 30, -1, 60, 8); x.fill(); } else x.fillText(text, x0, 36); };
    const paint = (blur, dy) => { x.clearRect(0, 0, W, H); x.font = `900 ${size}px ${this.font}`; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; const m = part[1] ? 70 : x.measureText(text).width, k = Math.min(1, 236 / m); x.save(); x.translate(W / 2, H / 2 + 4 + dy); x.scale(k, k); write(blur ? -600 / k : 0, blur); x.restore(); return [x.getImageData(0, 0, W, H).data, m * k]; };
    const [a, w] = paint(0, 0), [b] = paint(5, 5), out = new Uint8Array(W * H * 4); for (let i = 0; i < W * H; i++) { out[i * 4] = a[i * 4 + 3]; out[i * 4 + 1] = b[i * 4 + 3]; out[i * 4 + 3] = 255; }
    g.bindTexture(g.TEXTURE_2D, this.tex); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, false); g.texSubImage2D(g.TEXTURE_2D, 0, this.cx, this.cy, W, H, g.RGBA, g.UNSIGNED_BYTE, out); const c = { u: [(this.cx + .5) / 2048, (this.cy + .5) / 2048, (this.cx + W - .5) / 2048, (this.cy + H - .5) / 2048], w: w / 104 }; this.cells.set(text, c); this.cx += W; if (this.cx >= 2048) { this.cx = 0; this.cy += H; } return c;
  }

  // a thing to wear, in its own colours
  wear(f) {
    const key = '#' + f.id, old = this.cells.get(key); if (old) return old; const g = this.gl, x = this.s2, W = 256, H = 128; if (this.cy + H > 2048) { this.cells.clear(); this.cx = this.cy = 0; }
    x.clearRect(0, 0, W, H); x.save(); x.translate(128, 153); x.shadowColor = 'transparent'; for (const [c, d] of f.art) { x.fillStyle = c; x.fill(new Path2D(d), 'evenodd'); } x.restore(); const q = x.getImageData(0, 0, W, H).data, out = new Uint8Array(q.length); for (let i = 0; i < q.length; i += 4) { const a = q[i + 3]; for (let k = 0; k < 3; k++) out[i + k] = q[i + k] * a / 255; out[i + 3] = a; }
    g.bindTexture(g.TEXTURE_2D, this.tex); g.texSubImage2D(g.TEXTURE_2D, 0, this.cx, this.cy, W, H, g.RGBA, g.UNSIGNED_BYTE, out); const c = { u: [(this.cx + .5) / 2048, (this.cy + .5) / 2048, (this.cx + W - .5) / 2048, (this.cy + H - .5) / 2048] }; this.cells.set(key, c); this.cx += W; if (this.cx >= 2048) { this.cx = 0; this.cy += H; } return c;
  }
  hat(f, x, y, r, a, form) { this.put('glyph', [x, y - r * .89 * (1 + form[0] * -.8), r * 2.56, r * 1.28, ...this.wear(f).u, 1, 1, 1, a, form[0], form[1], -1, 0]); }

  // ---- filling the lists
  begin() { for (const k in this.b) this.b[k].n = 0; }
  put(k, v) { const b = this.b[k]; if (b.n >= MAX[k]) return; b.data.set(v, b.n * b.f); b.n++; }
  // a number in the middle of (x, y), h is the height of a line
  text(text, x, y, h, col, a = 1, form = [0, 0], shade = 1) { const c = this.cell(text); this.put('glyph', [x, y, h * 2, h, ...c.u, ...col, a, form[0], form[1], shade, 0]); }
  ring(x, y, power = 1) { this.rings.push({ x, y, t: 0, p: power }); if (this.rings.length > 8) this.rings.shift(); }
  tick(dt) { for (const r of this.rings) r.t += dt; this.rings = this.rings.filter(r => r.t < 1.6); }

  use(p, t) { const g = this.gl; g.useProgram(p.p); g.uniform4f(p.u.uView, this.W, this.H, this.s, t); if (p.u.uShake) g.uniform2f(p.u.uShake, this.shakeX || 0, this.shakeY || 0); return p.u; }
  batch(k, prog, t, shadow) { const g = this.gl, b = this.b[k]; if (!b.n) return; const u = this.use(prog, t); if (u.uShadow) g.uniform1f(u.uShadow, shadow || 0); g.bindVertexArray(b.vao); g.bindBuffer(g.ARRAY_BUFFER, b.buf); g.bufferSubData(g.ARRAY_BUFFER, 0, b.data.subarray(0, b.n * b.f)); if (k === 'glyph') { g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, this.tex); g.uniform1i(u.uTex, 0); } g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, b.n); }
  ground(look, t) {
    const g = this.gl, w = Math.max(2, Math.round(this.canvas.width / 3)), h = Math.max(2, Math.round(this.canvas.height / 3));
    if (!this.net || this.netW !== w * 10000 + h) { if (this.net) { g.deleteTexture(this.net.t); g.deleteFramebuffer(this.net.f); } const x = g.createTexture(), f = g.createFramebuffer(); g.bindTexture(g.TEXTURE_2D, x); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, w, h, 0, g.RGBA, g.UNSIGNED_BYTE, null); for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v); g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, x, 0); this.net = { t: x, f }; this.netW = w * 10000 + h; }
    g.disable(g.BLEND); g.bindVertexArray(this.plain); g.bindFramebuffer(g.FRAMEBUFFER, this.net.f); g.viewport(0, 0, w, h); let u = this.use(this.p.net, t); const R = new Float32Array(32); this.rings.forEach((r, i) => { R.set([r.x, r.y, 14 + r.t * 260, r.p * Math.max(0, 1 - r.t / 1.6) ** 1.6], i * 4); }); g.uniform4fv(u.uRing, R); g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
    g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, this.canvas.width, this.canvas.height); u = this.use(this.p.ground, t); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, this.net.t); g.uniform1i(u.uNet, 0); g.uniform3fv(u.uTop, look.top); g.uniform3fv(u.uLow, look.low); g.uniform3fv(u.uSun, look.sun); g.uniform4fv(u.uDark, look.dark || [0, 0, 0, 0]); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); g.enable(g.BLEND);
  }
  // draws everything put so far as one layer, the next things will lie above it
  flush(t) { this.batch('drop', this.p.shadow, t, 1); this.batch('drop', this.p.body, t, 0); this.batch('glyph', this.p.glyph, t); this.batch('spark', this.p.spark, t); this.begin(); }
}
export const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
