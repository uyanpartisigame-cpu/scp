// Korku oyunu motoru: el feneri, uzanan eller, kapılar, renk hatları, saklanma, yol bulan canavar, yakalanma.
// Yöntemler Game sınıfına eklenir.
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { sfx, music } from './audio.js';
import { LINES, wireOf, wireTo } from './schema.js';
import { roomAt } from './plan.js';
import { KIT, animateRig, propGeometry, isMonster } from './models.js';
import { MON_H } from './spooky.js'; import { realArm } from './human.js';
import { icon } from './icons.js';
import { GLOW, LAMPS } from './stage.js';

const V3 = THREE.Vector3, clamp = THREE.MathUtils.clamp, damp = THREE.MathUtils.damp, a1 = new V3(), a2 = new V3(), a3 = new V3(), fw = new V3(), EU = new THREE.Euler(), DN = { x: 0, y: -1, z: 0 }, QH = new THREE.Quaternion();
const turn = (a, b, k, dt) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * (1 - Math.exp(-k * dt)); };
const LNAME = c => LINES[c]?.[0] || '', CELL = .5;
const HAND = { touch: 'Bas', hand: 'Uzanan elle bas', left: 'Sol elini uzat', right: 'Sağ elini uzat' };

// yürünebilir kareler: canavar buradan yol bulur
class Nav {
  constructor(g, e) {
    const maps = g.ents.filter(x => x.o.type === 'map'), y = e.home.y, b = { x0: 1e9, z0: 1e9, x1: -1e9, z1: -1e9 }; for (const m of maps) { const M = m.o.map, s = m.r.scale, w = M.n * M.cell / 2 * s.x, d = M.m * M.cell / 2 * s.z, p = m.r.position; b.x0 = Math.min(b.x0, p.x - w); b.x1 = Math.max(b.x1, p.x + w); b.z0 = Math.min(b.z0, p.z - d); b.z1 = Math.max(b.z1, p.z + d); }
    if (!maps.length) { b.x0 = e.home.x - 32; b.x1 = e.home.x + 32; b.z0 = e.home.z - 32; b.z1 = e.home.z + 32; } this.x0 = b.x0; this.z0 = b.z0; const n = this.n = Math.min(200, Math.ceil((b.x1 - b.x0) / CELL)), m = this.m = Math.min(200, Math.ceil((b.z1 - b.z0) / CELL)); this.free = new Uint8Array(n * m); this.q = new Int32Array(n * m); this.y = y;
    const sh = new RAPIER.Cuboid(.27, .4, .27), rot = { x: 0, y: 0, z: 0, w: 1 }, F = RAPIER.QueryFilterFlags.EXCLUDE_SENSORS | RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC, hit = c => { const q = g.byCol.get(c.handle); return !!q && q !== g.player && !q.comps.open && q.o.type !== 'terrain'; };
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const x = this.x0 + (i + .5) * CELL, z = this.z0 + (j + .5) * CELL; if (maps.length && !maps.some(q => q.r.rotation.y || roomAt(q.o.map, (x - q.r.position.x) / q.r.scale.x, (z - q.r.position.z) / q.r.scale.z))) continue; if (g.world.intersectionWithShape({ x, y: y + .95, z }, rot, sh, F, undefined, undefined, undefined, hit)) continue; if (!maps.length && !g.ray({ x, y: y + 1, z }, DN, 2.6)) continue; this.free[j * n + i] = 1; }
    // kapıların kapladığı kareler
    this.doors = g.ents.filter(d => d.comps.open).map(d => { const B = new THREE.Box3().setFromObject(d.r), c = []; for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const x = this.x0 + (i + .5) * CELL, z = this.z0 + (j + .5) * CELL; if (x > B.min.x - .2 && x < B.max.x + .2 && z > B.min.z - .25 && z < B.max.z + .25) c.push(j * n + i); } return { d, c }; });
    this.shut = new Uint8Array(n * m);
  }
  idx(x, z) { const i = Math.floor((x - this.x0) / CELL), j = Math.floor((z - this.z0) / CELL); return i < 0 || j < 0 || i >= this.n || j >= this.m ? -1 : j * this.n + i; }
  ok(k) { return k >= 0 && this.free[k] && !this.shut[k]; }
  near(x, z, r = 6) { const c = this.idx(x, z); if (this.ok(c)) return c; let b = -1, bd = 1e9; const ci = Math.floor((x - this.x0) / CELL), cj = Math.floor((z - this.z0) / CELL); for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const a = ci + i, d = cj + j; if (a < 0 || d < 0 || a >= this.n || d >= this.m) continue; const k = d * this.n + a; if (this.ok(k) && i * i + j * j < bd) { bd = i * i + j * j; b = k; } } return b; }
  pos(k) { return [this.x0 + (k % this.n + .5) * CELL, this.z0 + ((k / this.n | 0) + .5) * CELL]; }
  flow(k, D) { // hedefe uzaklık haritası
    D.fill(-1); if (k < 0) return D; const q = this.q, n = this.n; let a = 0, b = 0; q[b++] = k; D[k] = 0; while (a < b) { const c = q[a++], i = c % n, d = D[c] + 1; for (const t of [i > 0 ? c - 1 : -1, i < n - 1 ? c + 1 : -1, c - n, c + n]) if (t >= 0 && t < D.length && D[t] < 0 && this.ok(t)) { D[t] = d; q[b++] = t; } } return D;
  }
  clear(x0, z0, x1, z1) { const d = Math.hypot(x1 - x0, z1 - z0), s = Math.ceil(d / .2), px = -(z1 - z0) / (d || 1) * .22, pz = (x1 - x0) / (d || 1) * .22; for (let i = 0; i <= s; i++) { const x = x0 + (x1 - x0) * i / s, z = z0 + (z1 - z0) * i / s; if (!this.ok(this.idx(x + px, z + pz)) || !this.ok(this.idx(x - px, z - pz))) return false; } return true; }
  refresh(g) { this.shut.fill(0); for (const { d, c } of this.doors) if (d.alive && d.shown && g.locked(d)) for (const k of c) this.shut[k] = 1; }
}

export const Horror = {
  hStart() {
    const P = this.player; this.sig = {}; this.forced = new Set(); this.bag = []; this.partN = 0; this.charge = null; this.hands = null; this.nav = null; this.scareE = null; this.darkT = 0; this.chasing = false; this.heartT = 0; this.ui.querySelector('.paper').hidden = true; this.el.task.textContent = ''; this.ui.classList.remove('black');
    this.mons = this.ents.filter(e => e.comps.monster); this.links = this.ents.filter(e => e.o.ch && !wireOf(e.o)); this.wireInit(); if (P) { P.torch = !!P.c.light; P.eye = 1.25; P.stam = 1; P.hid = null; P.crouch = false; }
    this.stage.torch(!!P && (!!P.c.light || this.mons.length > 0 || this.ents.some(e => e.comps.item?.kind === 'light'))); if (P?.c.hands) this.makeHands(); if (P?.c.arms) this.makeArms();
    if (this.mons.length) { const m = this.mons[0]; this.nav = new Nav(this, m); for (const e of this.mons) this.monInit(e); }
    for (const e of this.ents) { if (e.comps.open) { e.k = e.goal = 0; } if (e.comps.button || e.comps.power || e.comps.open) this.setSig(e); }
    for (const ch in LINES) this.sig[ch] = false; this.links.forEach(e => this.lit(e, !!e.o.inv));
  },
  hFree() { this.arms?.root.removeFromParent(); this.arms = null; if (this.hands) for (const h of this.hands) { for (const m of [h.gun, h.hand, h.rope]) { m.removeFromParent(); m.geometry?.dispose(); } } this.hands = null; this.noteSnd?.pause(); this.noteSnd = null; this.stage.torch(false); },

  // ---------- kablosuz güç: alıcıya elektrik gelince ona bağlı ampuller yanar
  wireInit() {
    this.zaps = []; this.stage.glow = 0; const L = this.ents.map(e => e.o), by = new Map(this.ents.map(e => [e.o, e])), at = o => by.get(o).r.getWorldPosition(new V3()).toArray(); this.wired = this.ents.filter(e => e.r.userData.o && LAMPS[e.o.type] && wireOf(e.o)).concat(this.ents.filter(e => e.o.type === 'light' && wireOf(e.o))); for (const e of this.wired) { const q = wireTo(e.o, L, at); e.src = q ? by.get(q) : null; e.lit = false; this.lit(e, false); if (e.o.type === 'ebulbbig') this.bigRoom(e); }
  },
  // dev ampulün odası: ışık odanın en uzak köşesine kadar yeter
  bigRoom(e) { const p = e.r.getWorldPosition(new V3()); e.room = null; for (const q of this.ents) { if (q.o.type !== 'map' || q.r.rotation.y || p.y < q.r.position.y - .5 || p.y > q.r.position.y + (q.o.map.h + .5) * q.r.scale.y) continue; const M = q.o.map, x = (p.x - q.r.position.x) / q.r.scale.x, z = (p.z - q.r.position.z) / q.r.scale.z, no = roomAt(M, x, z); if (!no) continue; let d = 0; for (let j = 0; j < M.m; j++) for (let i = 0; i < M.n; i++) if (M.c[j * M.n + i] === no) for (const a of [0, 1]) for (const b of [0, 1]) d = Math.max(d, Math.hypot((i + a - M.n / 2) * M.cell - x, (j + b - M.m / 2) * M.cell - z)); e.room = { q, no }; e.r.userData.far = Math.max(10, d * q.r.scale.x * 1.6 + 3); } },
  wireOn(src) { const a = src.r.getWorldPosition(new V3()), L = this.wired.filter(e => e.src === src && e.alive); for (const e of L) this.zaps.push({ e, a: a.clone(), b: e.r.getWorldPosition(new V3()).add(new V3(0, (LAMPS[e.o.type] || 0) * .8 * e.r.scale.y, 0)), t: 0 }); return L; },
  wireStep(dt) {
    for (const z of [...this.zaps]) { const n = Math.ceil(dt * 90); z.t += dt / .55; for (let i = 0; i < n; i++) { const k = Math.min(1, z.t - i / n * dt / .55); if (k > 0) this.burst(a1.copy(z.a).lerp(z.b, k).add(a2.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(.22)), i % 2 ? '#ffffff' : '#4fc3ff', 1, .25); } if (z.t >= 1) { this.zaps.splice(this.zaps.indexOf(z), 1); z.e.lit = true; this.lit(z.e, true); sfx('power'); this.burst(z.b, z.e.o.color || '#ffe9b8', z.e.o.type === 'ebulbbig' ? 26 : 12); } }
    // dev ampul odanın her köşesini aydınlatır, ışık kalitesi düşük olsa bile
    const P = this.player; let g = 0; if (P) for (const e of this.wired) if (e.o.type === 'ebulbbig' && e.lit && e.shown && !(this.darkT > 0)) { let on; if (e.room) { const { q, no } = e.room; on = roomAt(q.o.map, (P.pos.x - q.r.position.x) / q.r.scale.x, (P.pos.z - q.r.position.z) / q.r.scale.z) === no && Math.abs(P.pos.y - q.r.position.y) < q.o.map.h * q.r.scale.y + 1; } else on = P.pos.distanceTo(e.r.position) < (e.o.dist || 24) * .7; if (on) g = Math.max(g, (this.stage.q.env ? .5 : 1.1) * Math.min(2, (e.o.power ?? .7) / .7)); } this.stage.glow = damp(this.stage.glow || 0, g, 5, dt);
  },

  // ---------- renk hatları
  setSig(e) { const m = e.r.userData.sig; if (!m) return; const c = e.comps, on = c.open ? !this.locked(e) : e.on, col = on ? '#5dff7a' : LINES[(c.open || c.button || c.power).ch]?.[1]; if (e.lc !== col) { e.lc = col; m.geometry = propGeometry('sphere', col); } },
  lit(e, on) { e.r.userData.off = !on; const m = e.r.children[0]; if (m?.isMesh) m.material = this.stage.mat(on ? { ...e.o, emis: GLOW[e.o.type] || .5 } : e.o.type.startsWith('ebulb') ? { pure: 1, rough: .25 } : {}); },
  signal(ch) {
    if (!ch) return; const L = this.ents.filter(e => e.comps.button?.ch === ch || e.comps.power?.role === 'dst' && e.comps.power.ch === ch), n = L.filter(e => e.on).length, on = this.forced.has(ch) || n > 0 && n === L.length; L.forEach(e => this.setSig(e));
    if (on === !!this.sig[ch]) { if (n && !on) this.message(`${LNAME(ch)} hat: ${n}/${L.length}`); return; } this.sig[ch] = on; this.links.forEach(e => { if (e.o.ch === ch) this.lit(e, on !== !!e.o.inv); });
    for (const e of this.ents) { if (e.comps.open?.lock === 'signal' && e.comps.open.ch === ch) { e.goal = on ? 1 : 0; e.byUser = on; sfx('door', this.near01(e, 22)); this.setSig(e); } if (on && e.comps.monster?.ch === ch) this.wake(e); } if (on) { sfx('power'); for (const e of [...this.ents]) for (const u of e.o.rules) if (u.on === 'signal' && (u.arg || 'red') === ch) this.run(e, u); }
  },
  near01(e, r) { return clamp(1 - this.nearPt(e) / r, 0, 1); },
  press(e, by) {
    const b = e.comps.button; if (b.how === 'step') return; if ((b.how === 'left' || b.how === 'right' || b.how === 'hand') && !by) { this.message(this.hands ? HAND[b.how] : 'Buna elin yetişmiyor'); return sfx('click'); } if (by && (b.how === 'left' && by !== 'L' || b.how === 'right' && by !== 'R')) { this.message(HAND[b.how]); return sfx('click'); }
    if (e.on && !b.tog) return; if (!e.on && b.parts > (e.got || 0)) { const n = Math.min(this.partN, b.parts - (e.got || 0)); e.got = (e.got || 0) + n; this.partN -= n; if (n) sfx('power'); if (e.got < b.parts) { this.message(`${b.parts - e.got} parça daha gerekiyor`); return n || sfx('click'); } }
    e.on = !e.on; sfx('click', 1); sfx('power', .4); this.fireOn(e, 'hit'); if (e.o.type === 'lever') this.tween(e, 'scale', [e.homeS.x, e.homeS.y * (e.on ? -1 : 1), e.homeS.z], .25); else { const k = .05 * e.homeS.z * (e.on ? -1 : 0); a1.set(0, 0, k).applyEuler(e.homeR); this.tween(e, 'position', [e.home.x + a1.x, e.home.y + a1.y, e.home.z + a1.z], .12); } this.signal(b.ch);
  },
  electric(e) {
    const p = e.comps.power; if (p.role === 'src') { this.charge = { ch: p.ch, t: p.time, T: p.time }; sfx('zap'); this.burst(e.r.getWorldPosition(new V3()), LINES[p.ch][1], 16); this.message(`${LNAME(p.ch)} elektriği aldın. Alıcıya götür!`); return; }
    if (e.on) return; if (this.charge && (this.charge.ch === p.ch || !this.ents.some(q => q.comps.power?.role === 'src' && q.comps.power.ch === p.ch))) { e.on = true; this.charge = null; sfx('zap'); this.burst(e.r.getWorldPosition(new V3()), '#ffffff', 24); const L = this.wireOn(e), ch = p.ch; this.signal(ch); this.setSig(e); if (L.length) this.message(L.length > 1 ? `${L.length} ampule kablosuz güç gitti` : 'Ampule kablosuz güç gitti'); else if (!this.ents.some(q => q.o.ch === ch || q.comps.open?.lock === 'signal' && q.comps.open.ch === ch || q.comps.monster?.ch === ch || q.o.rules.some(u => u.on === 'signal' || u.on === 'use' && q === e))) this.message('Alıcıya elektrik geldi ama ona bağlı ampul yok'); } else { sfx('click'); this.message(`Önce ${LNAME(p.ch).toLowerCase()} elektriği kaynaktan al`); }
  },
  take(e) {
    if (!e.alive) return; const i = e.comps.item, P = this.player; this.burst(e.r.getWorldPosition(new V3()), e.o.color || '#ffe27a', 8); sfx('power'); this.fireOn(e, 'touch');
    if (i.kind === 'key') { this.bag.push(i.ch); this.message(`${LNAME(i.ch)} anahtarı aldın`); } else if (i.kind === 'part') { this.partN++; this.message('Parça aldın'); } else if (i.kind === 'light') { P.c.light = true; P.torch = true; this.message('El fenerini aldın'); } else { P.c.hands = true; if (!this.hands) this.makeHands(); this.message('Uzanan elleri aldın'); } this.destroy(e);
  },

  // ---------- kapılar
  locked(e) { const d = e.comps.open; return d.lock === 'key' ? !e.unl : d.lock === 'signal' ? !this.sig[d.ch] : false; },
  useDoor(e) {
    const d = e.comps.open; if (this.locked(e)) { const i = d.lock === 'key' ? this.bag.indexOf(d.ch) : -1; if (i < 0) { sfx('knock', .5); this.message(d.lock === 'key' ? `Kilitli. ${LNAME(d.ch)} anahtar gerekiyor` : `Kilitli. ${LNAME(d.ch)} hattı çalıştır`); return; } this.bag.splice(i, 1); e.unl = true; this.setSig(e); sfx('power'); }
    e.goal = e.goal ? 0 : 1; e.byUser = !!e.goal; sfx(d.how === 'swing' ? 'creak' : 'door');
  },
  doorStep(e, dt) {
    const d = e.comps.open, P = this.player; let g = e.goal; if (!this.locked(e) && this.mons.some(m => m.shown && m.awake && Math.hypot(m.r.position.x - e.home.x, m.r.position.z - e.home.z) < 1.7)) { g = 1; if (!e.goal && e.k === 0) sfx('creak', this.near01(e, 20)); }
    const close = P && Math.hypot(P.pos.x - e.home.x, P.pos.z - e.home.z); if (d.auto && e.goal && e.byUser && d.lock !== 'signal') { e.at = close > 3 ? (e.at || 0) + dt : 0; if (e.at > 1.5) { e.goal = 0; e.at = 0; sfx('door', this.near01(e, 20)); } } if (!g && e.k > 0 && close < 1) g = 1;
    if (e.k === g) return; e.k = clamp(e.k + Math.sign(g - e.k) * dt * (d.how === 'swing' ? 2.4 : 1.5), 0, 1); const k = e.k * e.k * (3 - 2 * e.k), w = (e.box.max.x - e.box.min.x) * e.homeS.x, h = (e.box.max.y - e.box.min.y) * e.homeS.y;
    if (d.how === 'swing') { const s = e.swing ||= P && a1.copy(P.pos).sub(e.home).applyAxisAngle(a2.set(0, 1, 0), -e.homeR.y).z > 0 ? 1 : -1, t = k * 1.7 * s; if (!e.k) e.swing = 0; const hx = -w / 2; a1.set(hx - Math.cos(t) * hx, 0, Math.sin(t) * hx).applyEuler(e.homeR); e.r.position.copy(e.home).add(a1); e.r.rotation.set(e.homeR.x, e.homeR.y + t, e.homeR.z); }
    else if (d.how === 'slide') { a1.set(-k * (w - .06), 0, 0).applyEuler(e.homeR); e.r.position.copy(e.home).add(a1); } else e.r.position.y = e.home.y + k * (h - .05);
    const on = e.k < .05; if (on !== e.colS) { e.colS = on; if (e.body && e.shown) this.colOn(e, on); }
  },

  // ---------- oyuncunun yanındaki her şey
  hTouch(e, d, on) {
    const c = e.comps; if (c.button?.how === 'step') { const w = on || this.ents.some(x => x.dyn && Math.abs(x.r.position.x - e.home.x) < .8 * e.homeS.x && Math.abs(x.r.position.z - e.home.z) < .8 * e.homeS.z && Math.abs(x.r.position.y - e.home.y) < 1.4); if (w !== !!e.on) { e.on = w; sfx('click'); e.r.position.y = e.home.y - (w ? .05 : 0); this.signal(c.button.ch); } return; }
    if ((c.open && !(c.open.lock === 'signal' && this.sig[c.open.ch])) || c.button && (!e.on || c.button.tog) || c.item || c.note || c.hide || c.power && !(c.power.role === 'dst' && e.on)) this.offer(e, d);
  },
  // baktığımız ve önü açık olan nesne öncelikli
  offer(e, d) {
    if (d > 2) return; let s = d; if (this.player?.c.cam === 'first') { const c = this.stage.camera; e.r.updateWorldMatrix(true, false); a1.copy(e.box.min).add(e.box.max).multiplyScalar(.5).applyMatrix4(e.r.matrixWorld).sub(c.position); const L = a1.length(); c.getWorldDirection(fw); const a = a1.angleTo(fw); if (a > .95 && !(d < .5 && a < 1.5)) return; const h = this.ray(c.position, a1.divideScalar(L || 1), Math.max(.05, L - .15), this.player); if (h && h.e !== e && h.t < L - .5 && !(e.box.containsPoint(a2.copy(c.position).addScaledVector(a1, h.t).applyMatrix4(new THREE.Matrix4().copy(e.r.matrixWorld).invert())))) return; s = d + a * 1.6; }
    if (!this.useE || s < this.useD) { this.useE = e; this.useD = s; }
  },
  label(e) {
    const c = e.comps; if (c.open) return this.locked(e) ? c.open.lock === 'key' ? this.bag.includes(c.open.ch) ? 'Kilidi aç' : `Kilitli: ${LNAME(c.open.ch)} anahtar` : `Kilitli: ${LNAME(c.open.ch)} hat` : e.goal ? 'Kapat' : 'Aç';
    if (c.button) return b2(c.button, e, this.partN); if (c.power) return c.power.role === 'src' ? 'Elektriği al' : 'Elektriği ver'; if (c.item) return 'Al'; if (c.note) return 'Oku'; if (c.hide) return 'Saklan'; if (c.npc) return 'Konuş'; return 'Kullan';
  },
  hUse(e) {
    if (this.arms) this.arms.use = 1;
    const c = e.comps; if (c.open) this.useDoor(e); else if (c.button) this.press(e); else if (c.power) this.electric(e); else if (c.item) this.take(e); else if (c.note) this.read(e); else if (c.hide) this.hide1(e);
  },
  read(e) { const p = this.ui.querySelector('.paper'), n = e.comps.note; p.hidden = false; p.classList.toggle('tp', e.o.type === 'tape'); p.querySelector('div').textContent = n.text || ''; this.talk = { l: [], i: 0 }; sfx('swing', .6); this.noteSnd?.pause(); if (n.file) { this.noteSnd = new Audio(this.stage.host.url(this.project.id, n.file)); this.noteSnd.volume = this.set.vol; this.noteSnd.play().catch(() => { }); } },
  hide1(e) { const P = this.player; if (P.hid) return this.unhide(); P.hid = e; P.vel.set(0, 0, 0); this.setCrouch(false); sfx('door'); P.seenIn = this.mons.some(m => m.st === 'hunt' && m.sees); e.r.updateWorldMatrix(true, false); a1.set(0, 0, 1).transformDirection(e.r.matrixWorld); this.yaw = Math.atan2(a1.x, a1.z) + Math.PI; this.pitch = 0; },
  unhide() { const P = this.player; if (!P.hid) return; P.hid = null; sfx('door'); },

  // ---------- oyuncu: koşma, eğilme, fener
  setCrouch(on) { const e = this.player; if (!e || !!e.crouch === on) return; if (!on) { const r = this.ray({ x: e.pos.x, y: e.pos.y + e.rad, z: e.pos.z }, { x: 0, y: 1, z: 0 }, 1.5 * e.homeS.y - e.rad, e); if (r) { this.message('Burada ayağa kalkılmaz', 1); return; } } e.crouch = on; e.hh = (on ? .07 : .4) * e.homeS.y; e.off = e.rad + e.hh; e.col.setHalfHeight(e.hh); e.body.setTranslation({ x: e.pos.x, y: e.pos.y + e.off, z: e.pos.z }, true); },
  hSpeed(e, mx, mz, dt) { // hız çarpanı
    const c = e.c, I = this.input, mv = Math.hypot(mx, mz), run = c.run > 1 && I.down.has('run') && mv > .3 && !e.crouch && !e.tired; if (c.run > 1) { e.stam = clamp(e.stam + (run ? -dt / 6 : dt / 5), 0, 1); if (e.stam <= 0) { e.tired = true; } if (e.stam > .35) e.tired = false; } e.noise = mv < .1 || e.crouch ? 0 : run ? 11 : 4.5 * mv; e.running = run;
    if (c.cam === 'first' && e.ground && mv > .1) { e.bob = (e.bob || 0) + dt * (run ? 11 : e.crouch ? 5 : 7.5) * Math.max(.5, mv); const s = Math.floor(e.bob / Math.PI); if (s !== e.bobN) { e.bobN = s; if (!this.sc.env.water) sfx('step', e.crouch ? .25 : run ? 1 : .55); } } return e.crouch ? .45 : run ? c.run : 1;
  },
  hButtons(btn) {
    const P = this.player; if (!P) return; if (this.hands && !P.hid) btn.push(['handL', 'grabL', 'handL'], ['handR', 'grabL', 'handR']); if (P.c.run > 1 && !P.hid) btn.push(['run', 'run', 'run']); if (P.c.crouch && !P.hid) btn.push(['crouch', 'crouch', 'crouch' + (P.crouch ? ' act' : '')]); if (P.c.light) btn.push(['light', 'torch', 'light' + (P.torch ? ' act' : '')]);
  },
  hInput() {
    const I = this.input, P = this.player; if (!P || P.dying || this.talk) return; if (I.pressed.has('crouch') && P.c.crouch && !P.hid) this.setCrouch(!P.crouch); if (I.pressed.has('light') && P.c.light) { P.torch = !P.torch; sfx('click'); } if (this.hands && !P.hid) { if (I.pressed.has('handL')) this.fireHand(0); if (I.pressed.has('handR')) this.fireHand(1); }
  },

  // ---------- uzanan eller
  makeHands() {
    const { P, rb, cyl, cap, tor, join, sph } = KIT, PI = Math.PI, mat = this.stage.mat({ rough: .5 }); this.hands = [['L', '#21b6a8'], ['R', '#ff8a2e']].map(([n, c], i) => {
      const s = i ? 1 : -1, gun = new THREE.Mesh(join([P(rb(.13, .13, .34, .03), '#3a404d', [0, 0, 0]), P(cyl(.05, .06, .14, 14), c, [0, .01, -.2], [PI / 2, 0, 0]), P(tor(.055, .012, 14), '#d5dde8', [0, .01, -.27]), P(rb(.05, .15, .07, .02), '#22262f', [0, -.12, .07], [-.25, 0, 0]), P(rb(.14, .03, .16, .01), c, [0, .07, .04]), P(cyl(.035, .035, .1, 12), '#ffd34d', [s * .07, 0, .06], [0, 0, PI / 2])]), mat);
      const hand = new THREE.Mesh(join([P(rb(.13, .05, .13, .024), c, [0, 0, -.02]), P(cyl(.032, .04, .08, 10), '#f4f1e8', [0, 0, .07], [PI / 2, 0, 0]), ...[0, 1, 2, 3].map(k => P(cap(.019, .075, 7), c, [-.05 + k * .033, .004, -.125 + Math.abs(k - 1.5) * .008], [PI / 2 - .12, 0, 0])), P(cap(.02, .06, 7), c, [-s * .085, 0, -.03], [PI / 2, 0, s * .8]), P(sph(.03, 10), '#f4f1e8', [0, .025, -.02], [0, 0, 0], [1, .4, 1])]), mat);
      const rope = new THREE.Mesh(propGeometry('cylinder', '#22262f'), this.stage.mat({})); rope.visible = false; this.stage.scene.add(gun, hand, rope); for (const m of [gun, hand, rope]) m.frustumCulled = false; return { n, s, c, gun, hand, rope, st: 'rest', p: new V3(), to: new V3() };
    });
  },
  // ---------- gerçek insan elleri (gözünden kamerada). Uzanan eller açıksa kol uzayıp yakalar.
  makeArms() {
    const P = this.player, look = P.o.look, root = new THREE.Group(), A = this.arms = { root, side: [], use: 0, t: 0 }, std = !!this.stage.q.std, dirty = P.c.arms === 'dirty'; root.visible = false; this.stage.scene.add(root);
    const poses = ['rest', 'reach', 'grip']; A.sleeve = (q, L) => { for (const p in q.g) { const m = q.g[p]; if (!m.visible) continue; if (L && !q.rope) { const [, cl] = m.children; q.rope = new THREE.Mesh(new THREE.CylinderGeometry(.03, .044, 1, 14, 1, true).rotateX(Math.PI / 2), cl.material); q.rope.frustumCulled = false; q.root.add(q.rope); } } if (q.rope) { const Z = A.len * .8; q.rope.visible = L > Z + .05; q.rope.scale.set(1, 1, Math.max(.01, L - Z)); q.rope.position.set(0, 0, Z + (L - Z) / 2); } }; A.ready = Promise.all([-1, 1].flatMap(s => poses.map(p => realArm(look, s, p, std, dirty).then(g => { (A.side[s < 0 ? 0 : 1] ||= { s, g: {} }).g[p] = g; })))).then(() => { if (this.arms !== A) return; A.on = true; for (const q of A.side) { q.root = new THREE.Group(); for (const p of poses) q.root.add(q.g[p]); root.add(q.root); } A.len = A.side[0].g.rest.userData.len; A.mat = A.side[0].g.rest.children[1].material; const { P: p, cyl } = KIT; A.torch = new THREE.Mesh(KIT.join([p(cyl(.017, .017, .16, 14), '#2a2c30', [0, 0, 0], [Math.PI / 2, 0, 0]), p(cyl(.028, .018, .05, 16), '#2a2c30', [0, 0, -.1], [-Math.PI / 2, 0, 0]), p(cyl(.025, .025, .004, 16), '#fff4d0', [0, 0, -.126], [Math.PI / 2, 0, 0]), p(cyl(.019, .019, .012, 14), '#8b8f94', [0, 0, -.06], [Math.PI / 2, 0, 0])]), this.stage.mat({ pure: 1, rough: .35, metal: .3 })); A.torch.frustumCulled = false; A.side[1].root.add(A.torch); }).catch(e => console.error('Eller kurulamadı', e));
  },
  armsStep(dt, show) {
    const A = this.arms; if (!A?.on) return; const P = this.player, c = this.stage.camera, H = this.hands, on = show && P.c.cam === 'first' && !this.gun && !P.sh?.build && !P.swim; A.root.visible = on; if (!on) return; A.t += dt; A.use = Math.max(0, A.use - dt * 2.4); A.root.position.copy(c.position); A.root.quaternion.copy(c.quaternion);
    const b = P.bob || 0, k = this.sway || 0, run = Math.min(1, Math.hypot(P.vel.x, P.vel.z) / (P.c.speed * 1.5)) * k, torch = !!(P.c.light && P.torch), u = Math.sin(Math.min(1, A.use) * Math.PI); this.sway = damp(k, Math.hypot(P.vel.x, P.vel.z) > .5 && P.ground ? 1 : 0, 8, dt);
    for (const q of A.side) { const s = q.s, h = H?.[s < 0 ? 0 : 1], out = h && h.st !== 'rest', hold = s > 0 && torch && !h, pose = hold ? 'grip' : out || s < 0 && u > .25 ? h?.st === 'back' && (h.grab || h.pull) ? 'grip' : 'reach' : 'rest'; for (const p in q.g) q.g[p].visible = p === pose; if (s > 0) A.torch.visible = hold; const R = q.root, ph = b + (s > 0 ? Math.PI : 0), br = Math.sin(A.t * 1.6 + s) * .004; q.lift = damp(q.lift ?? 0, hold || h || u > .05 ? 1 : 0, 9, dt);
      R.scale.set(1, 1, 1); if (out) { const p = a1.copy(h.p).sub(c.position).applyQuaternion(QH.copy(c.quaternion).invert()); R.position.copy(p); a2.set(s * .2, -.3, .1).sub(p); const L = a2.length(); R.quaternion.setFromUnitVectors(a3.set(0, 0, 1), a2.normalize()); R.children.forEach(g => g.scale?.set(1, 1, 1)); A.sleeve(q, L); continue; }
      A.sleeve(q, 0); const l = q.lift; R.position.set(s * (.17 + .035 * (1 - l)) + Math.sin(ph) * .01 * k, -.19 - .045 * (1 - l) + br - Math.abs(Math.cos(b)) * .016 * k + Math.sin(ph) * .03 * run, -.34 + Math.sin(ph) * .055 * run * (hold ? .3 : 1)); EU.set(.34 - .16 * l + (hold ? -.16 : 0) + br * 2, s * .22, s * (hold ? -.35 : .5 - .3 * l), 'YXZ'); R.quaternion.setFromEuler(EU); if (s < 0 && !h && u) { R.position.lerp(a1.set(-.05, -.09, -.52), u); R.quaternion.slerp(QH.setFromEuler(EU.set(.12, -.16, -.25, 'YXZ')), u); }
      if (hold) { A.torch.position.set(-s * .012, -.038, -.088); A.torch.rotation.set(-.14, 1.25 * 0, 0); }
    }
  },
  handable(e) { const c = e.comps; return e.shown && e.alive && (c.button && c.button.how !== 'step' || c.item || c.power || c.open || e.dyn || c.breakable || e.o.rules.some(u => u.on === 'hit')); },
  aimAt() { // nişangâhın altındaki nesne; biraz yanından geçse de yakalar
    const c = this.stage.camera, o = c.position; c.getWorldDirection(fw); const hit = this.ray(o, fw, 13, this.player); let best = null, bs = 1e9; for (const e of this.ents) { if (!this.handable(e) || e.comps.open && hit?.e !== e) continue; e.r.updateWorldMatrix(true, false); const p = e.box.getCenter(new V3()).applyMatrix4(e.r.matrixWorld), v = a1.copy(p).sub(o), L = v.length(); if (L > 13) continue; const a = v.angleTo(fw); if (a > .11 + .25 / L && hit?.e !== e) continue; const h = this.ray(o, a2.copy(v).divideScalar(L), L, this.player); if (h && h.e !== e && h.t < L - .35) continue; const s = a * 8 + L * .05; if (s < bs) { bs = s; best = { e, p }; } }
    return best || { e: null, p: hit ? new V3().copy(o).addScaledVector(fw, hit.t - .05) : new V3().copy(o).addScaledVector(fw, 11), far: !hit };
  },
  fireHand(i) { const h = this.hands[i]; if (h.st !== 'rest') return; const a = this.aimAt(); h.st = 'out'; h.e = a.e; h.to.copy(a.p); h.p.copy(h.hand.position); sfx('spring', .25, h.s * .5); sfx('swing'); },
  handHit(h) {
    const e = h.e; if (!e || !e.alive) { sfx('click', .7); return; } const c = e.comps; sfx('hit', .5); if (c.button) this.press(e, h.n); else if (c.power) this.electric(e); else if (c.item) { h.grab = e; } else if (c.open) this.useDoor(e); else if (e.dyn) { h.pull = e; } else if (c.breakable) this.damage(e, 1); this.fireOn(e, 'hit'); this.call(e, 'onHit');
  },
  handsStep(dt) {
    const H = this.hands; if (!H) return this.armsStep(dt, this.player && !this.player.hid && !this.player.dying && !this.car); const P = this.player, c = this.stage.camera, first = P.c.cam === 'first', show = !P.hid && !P.dying && !this.car, b = P.bob || 0, amp = Math.hypot(P.vel.x, P.vel.z) > .5 && P.ground ? 1 : 0; this.sway = damp(this.sway || 0, amp, 8, dt);
    for (const h of H) {
      h.gun.visible = h.hand.visible = show; if (!show) { h.rope.visible = false; h.st = 'rest'; h.grab = h.pull = null; continue; }
      const base = first ? a1.set(h.s * .25 + Math.sin(b) * .012 * this.sway, -.2 - Math.abs(Math.cos(b)) * .014 * this.sway, -.4).applyQuaternion(c.quaternion).add(c.position) : a1.set(h.s * .42, .72, .25).applyAxisAngle(a2.set(0, 1, 0), P.face).add(P.pos), q = first ? c.quaternion : h.hand.quaternion.setFromEuler(EU.set(0, P.face + Math.PI, 0)); h.gun.position.copy(base); h.gun.quaternion.copy(q); if (first) h.gun.scale.setScalar(.55);
      const rest = a2.set(0, .005, first ? -.2 : -.3).applyQuaternion(h.gun.quaternion).add(base); if (h.st === 'rest') { h.p.copy(rest); h.hand.quaternion.copy(h.gun.quaternion); }
      else if (h.st === 'out') { const d = a3.copy(h.to).sub(h.p), L = d.length(), s = 26 * dt; if (L <= s) { h.p.copy(h.to); h.st = 'hold'; h.t = .12; this.handHit(h); } else h.p.addScaledVector(d, s / L); } else if (h.st === 'hold') { if ((h.t -= dt) < 0) h.st = 'back'; }
      else { const d = a3.copy(rest).sub(h.p), L = d.length(), s = (h.pull ? 9 : 24) * dt; if (L <= s + .05) { h.st = 'rest'; if (h.grab?.alive) this.take(h.grab); h.grab = h.pull = null; } else h.p.addScaledVector(d, s / L); if (h.grab?.alive) h.grab.r.position.copy(h.p).y -= .2; if (h.pull?.alive && h.pull.body) { const e = h.pull, t = e.body.translation(), v = new V3(h.p.x - t.x, h.p.y - t.y, h.p.z - t.z).multiplyScalar(7); if (v.length() > 11) v.setLength(11); e.body.setLinvel(v, true); if (P.pos.distanceTo(t) < 2) { h.pull = null; } } }
      h.hand.position.copy(h.p); h.hand.scale.setScalar(first ? h.st === 'rest' ? .6 : 1.1 : 1); const away = h.p.distanceTo(rest); h.rope.visible = away > .05; if (h.rope.visible) { h.rope.position.copy(h.p).add(rest).multiplyScalar(.5); h.rope.quaternion.setFromUnitVectors(a3.set(0, 1, 0), a1.copy(h.p).sub(rest).normalize()); h.rope.scale.set(.022, away, .022); } if (this.charge && Math.random() < dt * 9) this.burst(h.p, LINES[this.charge.ch][1], 1, .3);
    }
    if (this.arms?.on) { if (first) for (const h of H) { h.gun.visible = h.hand.visible = h.rope.visible = false; } this.armsStep(dt, show); }
    if (first && (this.aimT = (this.aimT || 0) - dt) < 0) { this.aimT = .12; this.el.cross.classList.toggle('on', show && !!this.aimAt().e); }
  },

  // ---------- canavar
  monInit(e) { const c = e.comps.monster; e.awake = !c.sleep; e.st = 'roam'; e.D = new Int16Array(this.nav.free.length); e.ft = 0; e.goalK = -1; e.dir = e.r.rotation.y; e.sees = false; e.look = 0; if (!e.blob) this.addBlob(e); },
  wake(e) { if (e.awake || !e.comps.monster) return; e.awake = true; sfx('growl', Math.max(.35, this.near01(e, 30))); },
  monGoal(e, x, z) { const k = this.nav.near(x, z); if (k < 0) return false; this.nav.refresh(this); this.nav.flow(k, e.D); e.goalK = k; e.done = false; return e.D[this.nav.near(e.r.position.x, e.r.position.z)] >= 0; },
  monH(e, d = 1.15) { const g = e.r.userData.rigRoot, h = g?.userData.human; return h ? (h.wp[h.id.head].y + .07) * e.homeS.y : (MON_H[e.o.type] || d) * e.homeS.y; },
  monSees(e) {
    const P = this.player, c = e.comps.monster; if (!P || P.dying || this.car || P.hid && !P.seenIn) return false; const h = this.monH(e, 1.3), dx = P.pos.x - e.r.position.x, dz = P.pos.z - e.r.position.z, d = Math.hypot(dx, dz), R = c.range * (P.crouch ? .55 : 1) * (P.torch || this.sc.env.sky !== 'dark' ? 1 : .7); if (d > R || Math.abs(P.pos.y - e.r.position.y) > 4) return false;
    if (d > 2.2 && e.st !== 'hunt') { let a = Math.atan2(dx, dz) - e.dir; a = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); if (a > 1.15) return false; } const o = a1.copy(e.r.position).setY(e.r.position.y + h), v = a2.copy(P.pos).setY(P.pos.y + P.eye * .9).sub(o), L = v.length(), r = this.ray(o, v.divideScalar(L), L, e); return !r || r.t > L - .4 || r.e === P.hid;
  },
  monStep(e, dt) {
    const c = e.comps.monster, r = e.r, P = this.player, N = this.nav; e.t += dt; if (!P || !N || this.scareE) { if (this.scareE !== e) this.monPose(e, 'idle', 0); return; } if (!e.D) this.monInit(e); this.putBlob(e, r.position, 1.2 * e.homeS.y); const dx = P.pos.x - r.position.x, dz = P.pos.z - r.position.z, dist = Math.hypot(dx, dz);
    if (!e.awake) return this.monPose(e, 'idle', 0);
    // bakınca ya da fenerle donan türler
    if (c.mode !== 'normal') { const cam = this.stage.camera; cam.getWorldDirection(fw); a1.copy(r.position).setY(r.position.y + 1.2).sub(cam.position); const L = a1.length(), dot = a1.divideScalar(L || 1).dot(fw), seen = (c.mode === 'look' ? dot > .62 && !P.hid : P.torch && dot > .9 && L < 11) && !this.ray(cam.position, a1, Math.max(.1, L - .6), e); if (seen) { if (!e.froze) { e.froze = true; } return this.monPose(e, e.st === 'hunt' ? 'chase' : 'idle', 0, true); } e.froze = false; }
    e.look -= dt; if (e.look < 0) { e.look = .12; const s = this.monSees(e); if (s && e.st !== 'hunt') { e.st = 'hunt'; e.ft = 0; sfx('growl', Math.max(.4, this.near01(e, 25))); for (const q of this.ents) this.fireOn(q, 'seen'); } if (s) { e.last = [P.pos.x, P.pos.z]; e.lost = 0; } else if (!P.hid && P.noise * c.hear > dist && e.st !== 'hunt') { e.st = 'search'; e.find = 2; e.ft = 9; if (this.monGoal(e, P.pos.x, P.pos.z)) e.pause = 0; } e.sees = s; }
    let sp = 0; if (e.st === 'hunt') { sp = c.speed; e.ft -= dt; if (e.sees || e.lost < .7 && !P.hid) { if (e.ft < 0) { e.ft = .25; this.monGoal(e, P.pos.x, P.pos.z); } } else if (e.ft < 0) { e.ft = 1e9; this.monGoal(e, ...e.last); } e.lost = (e.lost || 0) + dt; if (e.sees) e.lost = 0; if (e.lost > 6 || !e.sees && e.lost > .8 && e.done) { e.st = 'search'; e.find = 3; e.pause = 1.2; e.goalK = -1; P.seenIn = false; } }
    else { sp = e.st === 'search' ? (c.walk + c.speed) / 2 : c.walk; if (e.done || e.goalK < 0) { e.pause = (e.pause ?? .5) - dt; sp = 0; e.dir += Math.sin(e.t * 1.7) * dt * 1.3; if (e.pause < 0) { this.monWander(e, e.st === 'search'); if (e.st === 'search' && --e.find <= 0) e.st = 'roam'; e.pause = e.st === 'search' ? .8 : .6 + Math.random() * 2.2; } } }
    // akış haritasında aşağı in, görünen en uzak kareye yürü
    if (sp > 0 && e.goalK >= 0) { e.done = true;
      let k = N.near(r.position.x, r.position.z), best = k, n = N.n; if (k >= 0 && e.D[k] > 0) { let cur = k; for (let i = 0; i < 14; i++) { let nx = -1; for (const t of [cur - 1, cur + 1, cur - n, cur + n]) if (t >= 0 && t < e.D.length && e.D[t] >= 0 && e.D[t] < e.D[cur] && (nx < 0 || e.D[t] < e.D[nx])) nx = t; if (nx < 0) break; cur = nx; const [x, z] = N.pos(cur); if (i < 1 || N.clear(r.position.x, r.position.z, x, z)) best = cur; } }
      let [tx, tz] = k < 0 ? N.pos(e.goalK) : N.pos(best); if (e.st === 'hunt' && e.sees && N.clear(r.position.x, r.position.z, P.pos.x, P.pos.z)) { tx = P.pos.x; tz = P.pos.z; } const gx = tx - r.position.x, gz = tz - r.position.z, L = Math.hypot(gx, gz); if (L > .12 && (k < 0 || e.D[k] !== 0 || L > .3)) { e.done = false; const s = Math.min(L, sp * dt); r.position.x += gx / L * s; r.position.z += gz / L * s; e.dir = turn(e.dir, Math.atan2(gx, gz), e.st === 'hunt' ? 10 : 5, dt); } else sp = 0;
    } else sp = 0;
    const h = this.ray({ x: r.position.x, y: r.position.y + 1, z: r.position.z }, DN, 4, e); if (h && h.n.y > .3) r.position.y = damp(r.position.y, r.position.y + 1 - h.t, 14, dt);
    if (sp) { e.stp = (e.stp || 0) + sp * dt; if (e.stp > (e.st === 'hunt' ? 1.5 : .95)) { e.stp = 0; const cam = this.stage.camera; a1.set(1, 0, 0).applyQuaternion(cam.quaternion); sfx('stomp', .9 * this.near01(e, 17) ** 1.5, clamp((-dx * a1.x - dz * a1.z) / (dist + 1), -1, 1) * .8); } }
    this.monPose(e, e.st === 'hunt' ? sp ? 'chase' : 'idle' : sp ? 'run' : 'idle', clamp(sp / 5, .18, 1)); if (dist < .85 * Math.max(1, e.homeS.x) && Math.abs(P.pos.y - r.position.y) < 1.6 && (!P.hid || P.seenIn) && !P.dying && P.inv <= 0) this.catchP(e);
  },
  monWander(e, near) { const N = this.nav; N.refresh(this); const here = N.near(e.r.position.x, e.r.position.z); N.flow(here, e.D); const c = near ? e.last || [e.r.position.x, e.r.position.z] : null; for (let i = 0; i < 60; i++) { const k = Math.random() * N.free.length | 0; if (e.D[k] < 5) continue; if (c && i < 45) { const [x, z] = N.pos(k); if (Math.hypot(x - c[0], z - c[1]) > 8) continue; } this.monGoal(e, ...N.pos(k)); return; } e.goalK = -1; },
  monPose(e, st, sp, still) { e.r.rotation.set(0, e.dir, 0); if (still) return; const g = e.r.userData.rigRoot; if (g && !e.r.userData.mixer) animateRig(g, e.o.type, st, e.t, sp); else if (e.r.userData.mixer) (e.anim ||= this.clips(e.r)).set(st === 'chase' ? 'run' : st, sp); },
  catchP(e) {
    const P = this.player; P.dying = true; P.vel.set(0, 0, 0); this.unhide(); if (this.hands) this.hands.forEach(h => { h.st = 'rest'; }); this.scareE = e; this.scareT = 0; const on = e.comps.monster.scare !== false; this.camFrom = this.stage.camera.position.clone(); e.dir = Math.atan2(P.pos.x - e.r.position.x, P.pos.z - e.r.position.z); if (on) { sfx('scream'); this.shake = 1.2; this.stage.host.vibrate?.(400); } else sfx('hurt'); for (const q of [...this.ents]) this.fireOn(q, 'caught');
    this.after(on ? 1.35 : .5, () => { this.ui.classList.add('black'); this.after(.9, () => { this.scareE = null; P.dying = false; this.ui.classList.remove('black'); P.hp--; if (P.hp <= 0) return this.end('lose', 'Yakalandın!'); this.setCrouch(false); this.teleport(P.spawn); P.inv = 2.5; P.seenIn = false; for (const m of this.mons) { m.r.position.copy(m.home); m.dir = m.homeR.y; m.st = 'roam'; m.goalK = -1; m.sees = false; m.pause = 2; } this.camInit(); this.message(`Kalan hak: ${P.hp}`); }); });
  },
  scareCam(dt) { const e = this.scareE, c = this.stage.camera; if (!e || e.comps.monster.scare === false) return false; this.scareT += dt; const h = this.monH(e), f = a2.set(Math.sin(e.dir), 0, Math.cos(e.dir)), H = e.r.userData.rigRoot?.userData.human, fz = H ? H.wp[H.id.head].z + .05 : 0, head = a1.copy(e.r.position).setY(e.r.position.y + h).addScaledVector(f, fz * e.homeS.x), k = Math.min(1, this.scareT / .14), j = Math.max(0, 1 - this.scareT) * .05; a3.copy(head).addScaledVector(f, (H ? .56 : isMonster(e.o.type) ? 1.15 : .95) * e.homeS.x - Math.min(.2, this.scareT * .2)).setY(head.y - .03); c.position.copy(this.camFrom).lerp(a3, k); c.position.x += Math.sin(this.t * 90) * j; c.position.y += Math.cos(this.t * 77) * j; c.lookAt(head); this.monPose(e, 'scare', 1); this.stage.focus.copy(c.position); return true; },

  // ---------- her kare
  hStep(dt) {
    this.wireStep(dt);
    const P = this.player, st = this.stage, E = this.el; if (!P) return; const first = P.c.cam === 'first', sp = st.spot, c = st.camera; if (this.charge && (this.charge.t -= dt) <= 0) { this.charge = null; sfx('zap', .5); this.message('Elektrik bitti. Yeniden al'); }
    this.darkT = Math.max(0, this.darkT - dt); if (this.darkT > 0) st.lightPool.forEach(l => { l.intensity = 0; if (l.userData) l.userData.k = 0; }); st.lightsOff = this.darkT > 0;
    if (sp) { const f = this.scareE; c.getWorldDirection(fw); if (first || f) { sp.position.copy(c.position).addScaledVector(a1.set(1, 0, 0).applyQuaternion(c.quaternion), f ? 0 : .06); if (!f) sp.position.addScaledVector(fw, .3); } else { fw.set(Math.sin(P.face), -.12, Math.cos(P.face)); sp.position.copy(P.pos).setY(P.pos.y + 1); } sp.target.position.copy(sp.position).addScaledVector(fw, 8); const on = f ? 9 : P.torch && !P.hid ? 46 : 0; sp.intensity = on * (this.chasing && Math.sin(this.t * 23) > .93 ? .3 : 1); if (this.scareE && sp) sp.intensity *= .22; sp.angle = f ? .8 : .52; }
    let hunt = false, nd = 1e9; for (const m of this.mons) if (m.shown && m.alive && m.awake) { if (m.st === 'hunt') hunt = true; nd = Math.min(nd, m.r.position.distanceTo(P.pos)); } if (hunt !== this.chasing && !this.scareE) { this.chaseT = (this.chaseT || 0) + dt; if (hunt || this.chaseT > 2) { this.chasing = hunt; this.chaseT = 0; music(hunt ? 'chase' : this.sc.env.music); } } else this.chaseT = 0;
    if (nd < 13 && !P.dying) { this.heartT -= dt; if (this.heartT < 0) { this.heartT = .5 + nd * .07; sfx('heart', clamp(1.1 - nd / 13, .1, .9)); } }
    this.handsStep(dt); const act = this.useE && !this.talk && !this.car ? this.useE : null, lab = P.hid ? 'Çık' : act && (first || this.label(act) !== 'Kullan') && !act.comps.npc ? this.label(act) : ''; if (lab !== this.labN) { this.labN = lab; E.lab.textContent = lab; E.lab.classList.toggle('on', !!lab); } E.cross.hidden = !first || !!P.hid || P.dying; this.ui.classList.toggle('boo', !!this.scareE); this.ui.classList.toggle('hid', !!P.hid && !P.dying);
    const sh = P.c.run > 1 && P.stam < .99, ch = this.charge; E.bar.hidden = !sh && !ch; if (!E.bar.hidden) { E.bar.style.setProperty('--w', (ch ? ch.t / ch.T : P.stam) * 100 + '%'); E.bar.style.setProperty('--c', ch ? LINES[ch.ch][1] : P.tired ? '#ff5a4d' : '#ffffff'); }
  },
  hHud() { return (this.bag || []).map(c => `<span class="c" style="--k:${LINES[c][1]}"><i class="ky">${icon('key', 20)}</i></span>`).join('') + (this.partN ? `<span class="c">${icon('gear', 20)}${this.partN}</span>` : ''); },
  hAct(e, a) { // kural eylemleri
    if (a.do === 'task') { this.el.task.textContent = a.text || ''; sfx('click', .5); } else if (a.do === 'signal') { const c = a.text || 'red'; this.forced.add(c); this.signal(c); } else if (a.do === 'wake') this.wake(e); else if (a.do === 'dark') { this.darkT = a.sec ?? 3; sfx('zap'); } else if (a.do === 'scare') { sfx('scream', .6); this.shake = .8; this.stage.host.vibrate?.(150); this.el.flash.classList.remove('go'); void this.el.flash.offsetWidth; this.el.flash.classList.add('go'); }
  },
};
const b2 = (b, e, n) => b.parts > (e.got || 0) && !e.on ? n ? 'Parçayı tak' : `${b.parts - (e.got || 0)} parça gerekiyor` : HAND[b.how] || 'Bas';
