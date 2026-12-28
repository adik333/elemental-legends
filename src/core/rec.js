// Records the game into a video file. Clean mode writes what a viewer should see: the picture, black bars, subtitles and sound, without buttons.
import { t, loc } from './i18n.js';
import { clamp } from './util.js';

const TYPES = ['video/mp4;codecs=avc1.640033,mp4a.40.2', 'video/mp4;codecs=avc1.640033,opus', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'], LONGEST = 20 * 60;
const px = s => parseFloat(s) || 0;
/** A browser may accept the name of a format and still have nothing to encode it with: ask the encoder itself. */
const pick = async (w, h, bps) => { let mp4 = false; try { mp4 = !!(await VideoEncoder.isConfigSupported({ codec: 'avc1.640033', width: w, height: h, bitrate: bps, framerate: 60 })).supported; } catch { } return TYPES.find(q => (mp4 || !q.includes('mp4')) && MediaRecorder.isTypeSupported(q)); };

export class Recorder {
  constructor(g) { this.g = g; this.on = false; this.bar = 0; this.cache = new WeakMap(); addEventListener('keydown', e => { if (!e.repeat && e.code === (g.input.keys.rec || 'F9')) { e.preventDefault(); this.toggle(); } if (!e.repeat && g.state === 'play' && !g.reel && e.code === (g.input.keys.hide || 'F8')) { e.preventDefault(); g.ui.bare(); } }); }
  toggle() { return this.on ? this.stop() : this.start(); }
  note(text, s = 4) { this.g.ui.note(t(text), s); }
  async start() {
    const g = this.g; if (typeof MediaRecorder === 'undefined') return this.note('This browser cannot record video'); if (this.busy) return; this.busy = true;
    try {
      let S; g.audio.start(); const whole = g.settings.rec === 'ui' && navigator.mediaDevices?.getDisplayMedia;
      if (whole) { S = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 60 }, width: { ideal: 2560 }, height: { ideal: 1440 } }, audio: true, preferCurrentTab: true, selfBrowserSurface: 'include' }); S.getVideoTracks()[0].addEventListener('ended', () => this.stop()); this.cv = null; }
      else { const w = innerWidth, h = innerHeight, H = Math.min(w, h) * devicePixelRatio > 1250 ? 1440 : 1080, k = H / Math.min(w, h), c = this.cv = document.createElement('canvas'); c.width = Math.round(w * k / 2) * 2; c.height = Math.round(h * k / 2) * 2; this.x = c.getContext('2d', { alpha: false }); this.x.imageSmoothingQuality = 'high'; S = c.captureStream(60); if (g.audio.ok) { this.tap = g.audio.ctx.createMediaStreamDestination(); g.audio.out.connect(this.tap); S.addTrack(this.tap.stream.getAudioTracks()[0]); } }
      const big = (this.cv?.height || 1080) > 1080, bps = big ? 40e6 : 24e6, type = await pick(this.cv?.width || 1920, this.cv?.height || 1080, bps); if (!type) throw new Error('no format'); const R = this.R = new MediaRecorder(S, { mimeType: type, videoBitsPerSecond: bps, audioBitsPerSecond: 256e3 }); this.S = S; this.parts = []; this.type = type.split(';')[0]; this.t0 = performance.now();
      R.ondataavailable = e => { if (e.data.size) this.parts.push(e.data); }; R.onstop = () => this.save(); R.start(1000); this.on = true; g.ui.recMark(0); this.note('Recording. The same key stops it and saves the video.');
    } catch (e) { this.note(e?.name === 'NotAllowedError' ? 'Recording was not allowed' : 'Recording did not start'); } this.busy = false;
  }
  stop() { if (!this.on) return; this.on = false; this.g.ui.recMark(-1); if (this.R.state !== 'inactive') this.R.stop(); else this.save(); }
  save() {
    this.S.getTracks().forEach(q => q.stop()); if (this.tap) { try { this.g.audio.out.disconnect(this.tap); } catch { } this.tap = null; } const b = this.blob = new Blob(this.parts, { type: this.type }); this.parts = []; this.on = false; this.g.ui.recMark(-1); if (!b.size) return this.note('Recording did not start');
    const a = document.createElement('a'), d = new Date(), z = n => String(n).padStart(2, '0'); a.href = URL.createObjectURL(b); a.download = `elemental-legends-${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}.${this.type.includes('mp4') ? 'mp4' : 'webm'}`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); this.note('The video is saved in your downloads', 7);
  }
  /** After every drawn frame. */
  frame(raw) { if (!this.on) return; const s = (performance.now() - this.t0) / 1000; this.g.ui.recMark(s); if (s > LONGEST) return this.stop(); if (this.cv) this.paint(this.x, this.cv.width, this.cv.height, raw); }
  /** The film frame: canvas, bars, words. */
  paint(x, W, H, raw) {
    const g = this.g, o = g.ui.over, q = s => o.querySelector(s), film = o.classList.contains('cine') || o.classList.contains('film'); x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; if (g.state !== 'loading') x.drawImage(g.canvas, 0, 0, W, H);
    this.bar = clamp(this.bar + (film ? raw : -raw) * 1.7); if (this.bar > 0) { const k = 1 - (1 - this.bar) ** 3, b = Math.max(.055 * H, (H - W / 2.39) / 2) * k; x.fillStyle = '#000'; x.fillRect(0, 0, W, b); x.fillRect(0, H - b, W, b); }
    if (g.ui.scr) return; const st = q('.story'), k = W / innerWidth; if (st.hidden) { const c = q('.card'); if (!c.hidden) for (const e of c.children) this.words(x, e, k, c); if (g.ui.epEl) for (const e of g.ui.epEl.children) this.words(x, e, k, g.ui.epEl); const s = q('.sub'); if (!s.hidden) this.words(x, s, k); }
    const a = +getComputedStyle(q('.blk')).opacity; if (a > .004) { x.globalAlpha = a; x.fillStyle = this.g.reel ? '#000' : '#10233b'; x.fillRect(0, 0, W, H); x.globalAlpha = 1; }
    if (!st.hidden) { x.fillStyle = '#000'; x.fillRect(0, 0, W, H); for (const i of st.querySelectorAll('img')) { const cs = getComputedStyle(i), A = +cs.opacity; if (A < .01 || !i.naturalWidth) continue; const r = i.getBoundingClientRect(), s = Math.max(r.width / i.naturalWidth, r.height / i.naturalHeight), w = i.naturalWidth * s, h = i.naturalHeight * s; x.globalAlpha = A; x.drawImage(i, (r.left + (r.width - w) / 2) * k, (r.top + (r.height - h) / 2) * k, w * k, h * k); } x.globalAlpha = 1; if (!st.classList.contains('words')) { const b = Math.max(.055 * H, (H - W / 2.39) / 2), G = x.createLinearGradient(0, H * .52, 0, H - b); G.addColorStop(0, '#0000'); G.addColorStop(1, '#000a'); x.fillStyle = G; x.fillRect(0, H * .52, W, H); x.fillStyle = '#000'; x.fillRect(0, 0, W, b); x.fillRect(0, H - b, W, b); } this.words(x, st.querySelector('p'), k); }
    const l = g.ui.logoEl; if (l && !l.hidden) for (const e of l.querySelectorAll('span, p')) this.words(x, e, k, l);
  }
  /** Any piece of page text, word by word where the page put it. Layout is read once per text. */
  words(x, el, k, top) {
    const cs = getComputedStyle(el), A = +cs.opacity * (top ? +getComputedStyle(top).opacity : 1); if (A < .01) return; const r0 = el.getBoundingClientRect(), key = el.textContent + r0.width.toFixed() + innerWidth; let c = this.cache.get(el);
    if (c?.key !== key) { const L = [], R = document.createRange(), w = document.createTreeWalker(el, 4); let n; while (n = w.nextNode()) { const s = getComputedStyle(n.parentElement), f = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`; for (const m of n.data.matchAll(/\S+/g)) { R.setStart(n, m.index); R.setEnd(n, m.index + m[0].length); const r = R.getBoundingClientRect(); L.push({ s: m[0], x: r.left - r0.left, y: r.top - r0.top, h: r.height, f, c: s.color, w: px(s.webkitTextStrokeWidth), sc: s.webkitTextStrokeColor, sh: s.textShadow !== 'none', fs: px(s.fontSize) }); } } this.cache.set(el, c = { key, L }); }
    x.save(); x.globalAlpha = A; x.scale(k, k); x.lineJoin = 'round'; x.textBaseline = 'alphabetic'; for (const q of c.L) { x.font = q.f; const m = x.measureText(q.s), y = r0.top + q.y + (q.h - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent, X = r0.left + q.x; if (q.w) { x.lineWidth = q.w; x.strokeStyle = q.sc; x.strokeText(q.s, X, y); } else if (q.sh) { x.lineWidth = q.fs * .2; x.strokeStyle = '#000a'; x.strokeText(q.s, X, y); } x.fillStyle = q.c; x.fillText(q.s, X, y); } x.restore();
  }
}
