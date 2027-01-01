// Kumandalar: dokunmatik çubuk + düğmeler, klavye/fare ve oyun kolu.
import { icon } from './icons.js';
export class Input {
  constructor(layer, view) {
    this.x = this.y = 0; this.lookX = this.lookY = 0; this.keys = new Set(); this.down = new Set(); this.pressed = new Set(); this.sens = 1; this.layer = layer; this.tap = null; this.btns = {};
    this.ac = new AbortController(); const on = (t, e, f) => t.addEventListener(e, f, { signal: this.ac.signal, passive: false });
    layer.innerHTML = '<div class="stick"><i></i></div><div class="pads"></div>'; this.stick = layer.querySelector('.stick'); this.nub = this.stick.firstChild; this.pads = layer.querySelector('.pads');
    const P = this.ptr = new Map();
    on(view, 'pointerdown', e => {
      e.preventDefault(); if (this.lock && e.pointerType === 'mouse') { if (document.pointerLockElement !== view) { try { view.requestPointerLock()?.catch?.(() => { }); } catch { } } else if (e.button === 0) { this.press('attack'); this.press('fire'); this.press('handL'); } else if (e.button === 2) { this.press('handR'); this.rmb = true; } return; } const left = (this.lefty ? e.clientX > innerWidth * .58 : e.clientX < innerWidth * .42) && e.pointerType !== 'mouse'; try { view.setPointerCapture(e.pointerId); } catch { }
      if (left && ![...P.values()].some(p => p.stick)) { P.set(e.pointerId, { stick: 1, x: e.clientX, y: e.clientY }); this.stick.style.cssText = `left:${e.clientX}px;top:${e.clientY}px;bottom:auto`; this.stick.classList.add('on'); }
      else P.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now() });
    });
    on(view, 'pointermove', e => {
      if (this.lock && document.pointerLockElement === view) { this.lookX += e.movementX * .0028 * this.sens; this.lookY += e.movementY * .0022 * this.sens; return; } const p = P.get(e.pointerId); if (!p) return;
      if (p.stick) { let dx = e.clientX - p.x, dy = e.clientY - p.y; const d = Math.hypot(dx, dy), R = 52; if (d > R) { dx *= R / d; dy *= R / d; } this.jx = dx / R; this.jy = -dy / R; this.nub.style.transform = `translate(${dx}px,${dy}px)`; }
      else { this.lookX += (e.clientX - p.x) * .0055 * this.sens; this.lookY += (e.clientY - p.y) * .0045 * this.sens; p.x = e.clientX; p.y = e.clientY; }
    });
    const up = e => { if (this.lock && e.pointerType === 'mouse') { if (e.button === 2) { this.rmb = false; this.down.delete('handR'); } else { this.down.delete('attack'); this.down.delete('fire'); this.down.delete('handL'); } } const p = P.get(e.pointerId); if (!p) return; P.delete(e.pointerId); if (p.stick) { this.jx = this.jy = 0; this.nub.style.transform = ''; this.stick.style.cssText = ''; this.stick.classList.remove('on'); } else if (e.type === 'pointerup' && performance.now() - p.t < 260 && Math.hypot(p.x - p.sx, p.y - p.sy) < 12) this.tap = { x: e.clientX, y: e.clientY }; };
    on(view, 'pointerup', up); on(view, 'pointercancel', up);
    on(view, 'contextmenu', e => e.preventDefault()); const K = { Space: ['jump'], KeyJ: ['attack'], KeyF: ['attack', 'light'], KeyL: ['light'], KeyE: ['use'], KeyC: ['dive', 'crouch'], ControlLeft: ['crouch'], ShiftLeft: ['dive', 'run'], KeyQ: ['handL'], KeyR: ['handR', 'reload'], KeyB: ['build'], KeyX: ['swap'], KeyZ: ['aim'], Digit7: ['bwall'], Digit8: ['bramp'], Digit9: ['bfloor'], KeyK: ['fire'] };
    on(window, 'keydown', e => { if (e.target.matches?.('input,textarea')) return; if (!e.repeat) { this.keys.add(e.code); K[e.code]?.forEach(n => this.press(n)); } if (/Arrow|Space/.test(e.code)) e.preventDefault(); });
    on(window, 'keyup', e => { this.keys.delete(e.code); K[e.code]?.forEach(n => this.down.delete(n)); });
    on(window, 'blur', () => { this.keys.clear(); this.down.clear(); });
  }
  press(n) { this.down.add(n); this.pressed.add(n); }
  // basılı tutulan düğme, liste değişince elden kaçmaz; ateş düğmesi sürüklenince kamera döner
  setButtons(list) { // [[ad, ikon, sınıf]]
    list = list.filter((b, i) => list.findIndex(q => q[0] === b[0]) === i); const k = list.map(b => b.join()).join('|'); if (k === this.bk) return; this.bk = k; const old = this.pe ||= {}, want = new Set(list.map(b => b[0])); for (const n in old) if (!want.has(n)) { old[n].remove(); delete old[n]; this.down.delete(n); }
    for (const [n, ic, cl] of list) { let b = old[n]; if (!b) { b = old[n] = document.createElement('div'); b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); try { b.setPointerCapture(e.pointerId); } catch { } b.px = e.clientX; b.py = e.clientY; b.classList.add('on'); this.press(n); }); if (n === 'fire' || n === 'aim') b.addEventListener('pointermove', e => { if (!b.classList.contains('on')) return; this.lookX += (e.clientX - b.px) * .005 * this.sens; this.lookY += (e.clientY - b.py) * .004 * this.sens; b.px = e.clientX; b.py = e.clientY; }); const u = () => { b.classList.remove('on'); this.down.delete(n); }; b.addEventListener('pointerup', u); b.addEventListener('pointercancel', u); } b.className = 'pad ' + (cl || n) + (b.classList.contains('on') ? ' on' : ''); if (b.ic !== ic) { b.ic = ic; b.innerHTML = icon(ic, 28); } if (b.parentNode !== this.pads) this.pads.append(b); }
  }
  poll(dt) {
    const k = this.keys, a = (p, q) => (k.has(p) || k.has(q) ? 1 : 0); let x = (this.jx || 0) + a('KeyD', 'ArrowRight') - a('KeyA', 'ArrowLeft'), y = (this.jy || 0) + a('KeyW', 'ArrowUp') - a('KeyS', 'ArrowDown');
    for (const g of navigator.getGamepads?.() || []) if (g) { const z = v => Math.abs(v) > .15 ? v : 0; x += z(g.axes[0]); y -= z(g.axes[1]); this.lookX += z(g.axes[2] || 0) * dt * 2.8; this.lookY += z(g.axes[3] || 0) * dt * 1.8; [['jump', 0], ['use', 1], ['attack', 2], ['gas', 7], ['brake', 6]].forEach(([n, i]) => { const v = g.buttons[i]?.pressed, id = 'g' + n; if (v && !this[id]) this.press(n); if (!v && this[id]) this.down.delete(n); this[id] = v; }); }
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } this.x = x; this.y = y;
  }
  endFrame() { this.pressed.clear(); this.lookX = this.lookY = 0; this.tap = null; }
  dispose() { this.ac.abort(); this.layer.innerHTML = ''; }
}
