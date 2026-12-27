// Keyboard, mouse (pointer lock with graceful fallback) and gamepad input.
export const DEFAULT_KEYS = { fwd: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD', jump: 'Space', sprint: 'ShiftLeft', dash: 'KeyC', fly: 'KeyF', heal: 'KeyH', interact: 'KeyG', view: 'KeyV', el1: 'Digit1', el2: 'Digit2', el3: 'Digit3', el4: 'Digit4', el5: 'Digit5', s1: 'KeyQ', s2: 'KeyE', s3: 'KeyR', s4: 'KeyX', s5: 'KeyZ', ult: 'KeyT', sky: 'KeyN', photo: 'KeyP', shop: 'KeyB', skills: 'Tab', hide: 'F8', rec: 'F9', skip: 'Enter' };
export class Input {
  constructor(canvas) {
    this.canvas = canvas; this.keys = { ...DEFAULT_KEYS }; this.down = {}; this.pressed = {}; this.mx = this.my = 0; this.locked = false; this.active = false; this.wheel = 0; this.free = false; this.fails = 0; this.everLocked = false; this.pad = { x: 0, y: 0, lx: 0, ly: 0 };
    addEventListener('keydown', e => { if (!this.active && e.code !== 'Escape' && e.code !== 'Tab') return; if (this.active && ['Space', 'Tab', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault(); if (!e.repeat) { this.down[e.code] = true; this.pressed[e.code] = true; } });
    addEventListener('keyup', e => { this.down[e.code] = false; }); addEventListener('blur', () => { this.down = {}; });
    addEventListener('mousedown', e => { if (!this.active) return; if (!this.locked && !this.free) { this.lock(); return; } this.down['Mouse' + e.button] = this.pressed['Mouse' + e.button] = true; });
    addEventListener('mouseup', e => { this.down['Mouse' + e.button] = false; }); addEventListener('contextmenu', e => { if (this.active) e.preventDefault(); });
    addEventListener('mousemove', e => { if (this.active && (this.locked || this.free)) { this.mx += clampMove(e.movementX); this.my += clampMove(e.movementY); this.ex = e.clientX / innerWidth; } });
    addEventListener('wheel', e => { if (this.active) this.wheel += Math.sign(e.deltaY); }, { passive: true });
    document.addEventListener('pointerlockchange', () => { const l = document.pointerLockElement === canvas; if (this.locked && !l && this.active) this.onUnlock?.(); this.locked = l; if (l) this.everLocked = true; });
    
  }
  /** Must be called from a click. If the host refuses pointer lock we steer with the bare cursor. */
  lock() {
    if (this.free || document.pointerLockElement) return; const fail = () => { if (!this.everLocked && ++this.fails > 1) this.free = true; };
    try { const p = this.canvas.requestPointerLock(); p?.catch?.(() => { this.fails = this.fails || 0; fail(); if (!this.free) setTimeout(() => { if (this.active && !document.pointerLockElement) try { this.canvas.requestPointerLock()?.catch?.(fail); } catch { fail(); } }, 1300); }); } catch { this.free = true; }
  }
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); }
  is(a) { return !!this.down[this.keys[a] ?? a] || !!this.pd?.[a]; }
  hit(a) { return !!this.pressed[this.keys[a] ?? a] || !!this.pp?.[a]; }
  poll(dt) {
    const g = navigator.getGamepads?.()?.find?.(p => p && p.connected); const prev = this.pd || {}; this.pd = {}; this.pp = {}; this.pad.x = this.pad.y = this.pad.lx = this.pad.ly = 0;
    if (g) { const dz = v => Math.abs(v) < .16 ? 0 : v, b = i => g.buttons[i]?.pressed; this.pad.x = dz(g.axes[0]); this.pad.y = dz(g.axes[1]); this.pad.lx = dz(g.axes[2]); this.pad.ly = dz(g.axes[3]); const m = { Mouse0: b(7), Mouse2: b(6), jump: b(0), dash: b(1), s1: b(2), s2: b(3), s3: b(5), ult: b(4), sprint: b(10), fly: b(11), el1: b(12), el2: b(15), el3: b(13), el4: b(14), Escape: b(9), skills: b(8) }; for (const k in m) { this.pd[k] = m[k]; if (m[k] && !prev[k]) this.pp[k] = true; } }
    if (this.free && this.ex !== undefined && this.active) { if (this.ex < .04) this.mx -= 700 * dt; if (this.ex > .96) this.mx += 700 * dt; }
  }
  endFrame() { this.pressed = {}; this.mx = this.my = 0; this.wheel = 0; }
}
const clampMove = v => Math.abs(v) > 400 ? 0 : v;
