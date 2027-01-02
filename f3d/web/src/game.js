// Oyun motoru: fizik (Rapier), oyuncu, düşman, araba, davranışlar, kurallar, kod ve oyun içi arayüz.
import { wireOf } from './schema.js'; import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { Input } from './input.js';
import { sfx, music, stopMusic, setVol, suspend, resume } from './audio.js';
import { animateRig, propGeometry, solidParts, isProp, isRig, CRITTERS, CARS } from './models.js';
import { QUALITY, LEVELS, GLOW } from './stage.js'; import { TREES } from './real.js'; import { Shooter } from './shooter.js';
import { makeObject } from './schema.js';
import { icon } from './icons.js';
import { Water, carvePonds } from './water.js';
import { Horror } from './horror.js';
import { mapBoxes } from './plan.js';

const V3 = THREE.Vector3, D = Math.PI / 180, clamp = THREE.MathUtils.clamp, damp = THREE.MathUtils.damp;
const angDamp = (a, b, k, dt) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * (1 - Math.exp(-k * dt)); };
const v1 = new V3(), v2 = new V3(), v3 = new V3(), q1 = new THREE.Quaternion(), m1 = new THREE.Matrix4();
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let ready; export const initPhysics = () => ready ||= (() => { const w = console.warn; console.warn = () => { }; return RAPIER.init().finally(() => { console.warn = w; }); })();

export class Game {
  // opts: {embedded, onExit, onError}
  constructor(stage, project, ui, opts = {}) {
    this.stage = stage; this.project = structuredClone(project); this.ui = ui; this.opts = opts; this.state = 'load'; this.score = 0; this.coins = 0; this.keys = 0; this.stats = {}; this.errs = new Set();
    this.key = 'f3d:' + project.id; try { this.set = { q: null, sens: 1, vol: 1, mus: 1, fps: false, ...JSON.parse(localStorage.getItem(this.key + ':set') || '{}') }; } catch { this.set = { sens: 1, vol: 1, mus: 1 }; }
    this.fpsN = 0; this.fpsT = 0; this.slow = 0; this.fast = 0; this.buildUi(); setVol(this.set.vol, this.set.mus);
    this.quality = this.set.q || project.quality || 'auto'; this.applyQuality();
  }
  applyQuality() { this.stage.scaleK = 1; const l = this.quality === 'auto' ? (this.autoLevel ||= autoStart()) : this.quality; this.stage.setQuality(l); this.settle = (this.t || 0) + 1.5; }

  // ---------- arayüz
  buildUi() {
    const u = this.ui; u.innerHTML = `<div class="g-in"></div><div class="hud"><div class="hp"></div><div class="cnt"></div></div><div class="g-top"><span class="fps"></span><button class="ib" data-a="pause" aria-label="Duraklat">${icon('pause')}</button></div><div class="bosses"></div><div class="toast" role="status"></div><div class="talk" hidden></div><div class="task"></div><i class="cross" hidden></i><div class="lab"></div><i class="bar" hidden></i><div class="paper" hidden><div></div><i>Kapatmak için dokun</i></div><div class="flash"></div><div class="over" hidden></div><div class="err" hidden></div>`;
    const $ = s => u.querySelector(s); this.el = { hp: $('.hp'), cnt: $('.cnt'), toast: $('.toast'), talk: $('.talk'), over: $('.over'), flash: $('.flash'), err: $('.err'), fps: $('.fps'), task: $('.task'), cross: $('.cross'), lab: $('.lab'), bar: $('.bar') }; $('.paper').onclick = () => this.nextTalk();
    $('[data-a=pause]').onclick = () => this.pause(); this.el.talk.onclick = () => this.nextTalk(); this.el.err.onclick = () => { this.el.err.hidden = true; };
    this.input = new Input($('.g-in'), this.stage.r.domElement); this.input.sens = this.set.sens; this.lefty();
    this.escH = e => { if (e.code === 'Escape') this.back(); }; addEventListener('keydown', this.escH);
  }
  lefty() { const l = localStorage.getItem('f3d:lefty') === '1'; this.input.lefty = l; this.ui.classList.toggle('lefty', l); }
  back() { if (this.state === 'play') this.pause(); else if (this.state === 'pause') this.unpause(); }
  hud() {
    const p = this.player, h = `${this.coins}|${this.score}|${this.keys}|${p?.hp}|${this.total}|${this.bag}|${this.partN}`; if (h === this.hudK) return; this.hudK = h;
    this.el.hp.innerHTML = p && !p.c.bare ? (p.max <= 6 ? Array.from({ length: p.max }, (_, i) => `<b class="${i < p.hp ? '' : 'off'}">${icon('heart', 24)}</b>`).join('') : `<b>${icon('heart', 24)}</b><span>${p.hp}</span>`) : ''; if (p?.sh) this.el.hp.innerHTML = `<div class="hb"><i style="width:${Math.max(0, p.hp / p.max * 100)}%"></i><span>${Math.max(0, Math.ceil(p.hp / p.max * 100))}</span></div>`;
    this.el.cnt.innerHTML = (this.total || this.coins ? `<span class="c">${icon('coin', 22)}${this.coins}${this.total ? `<small>/${this.total}</small>` : ''}</span>` : '') + (this.keys ? `<span class="c">${icon('key', 20)}${this.keys}</span>` : '') + (this.score ? `<span class="c">${icon('trophy', 20)}${this.score}</span>` : '') + this.hHud();
  }
  message(t, sec = 2.6) { this.el.toast.textContent = t; this.el.toast.classList.add('on'); clearTimeout(this.tt); this.tt = setTimeout(() => this.el.toast.classList.remove('on'), sec * 1000); }
  error(where, e) { const s = `${where}: ${e?.message || e}`; if (this.errs.has(s)) return; this.errs.add(s); console.warn(s); if (this.opts.embedded) { this.el.err.hidden = false; this.el.err.textContent = 'Kod hatası. ' + s; } }
  panel(title, body, btns, cls = '') { const o = this.el.over; o.hidden = false; o.innerHTML = `<div class="card ${cls}"><h2>${esc(title)}</h2>${body}<div class="row">${btns.map((b, i) => `<button class="${i ? '' : 'pri'}" data-i="${i}">${b[0]}</button>`).join('')}</div></div>`; o.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { sfx('click'); btns[b.dataset.i][1](); }); }
  pause() {
    if (this.state !== 'play') return; this.state = 'pause'; stopMusic(); document.exitPointerLock?.(); const s = this.set, rng = (k, l) => `<label><span>${l}</span><input type="range" min="0" max="${k === 'sens' ? 2.5 : 1}" step=".05" value="${s[k]}" data-k="${k}"></label>`;
    this.panel('Duraklatıldı', `<div class="opts"><label><span>Grafik</span><select data-k="q">${[['auto', 'Otomatik'], ...LEVELS.map(l => [l, QUALITY[l].label])].map(([v, l]) => `<option value="${v}" ${v === this.quality ? 'selected' : ''}>${l}</option>`).join('')}</select></label>${rng('sens', 'Kamera hızı')}${rng('vol', 'Ses')}${rng('mus', 'Müzik')}<label><span>Solak düzeni</span><input type="checkbox" data-lefty ${localStorage.getItem('f3d:lefty') === '1' ? 'checked' : ''}></label><label><span>FPS göster</span><input type="checkbox" data-k="fps" ${s.fps ? 'checked' : ''}></label></div>`,
      [['Devam et', () => this.unpause()], ['Baştan başla', () => this.start(this.sceneI)], ...(this.opts.onExit ? [[this.opts.embedded ? 'Editöre dön' : 'Çıkış', () => this.opts.onExit()]] : [])]);
    this.el.over.querySelector('[data-lefty]').onchange = e => { localStorage.setItem('f3d:lefty', e.target.checked ? '1' : '0'); this.lefty(); };
    this.el.over.querySelectorAll('[data-k]').forEach(i => i.oninput = () => { const k = i.dataset.k; s[k] = i.type === 'checkbox' ? i.checked : i.type === 'range' ? +i.value : i.value; if (k === 'q') { this.quality = s.q; this.qDirty = true; } this.input.sens = s.sens; setVol(s.vol, s.mus); try { localStorage.setItem(this.key + ':set', JSON.stringify(s)); } catch { } });
  }
  unpause() { this.el.over.hidden = true; if (this.qDirty) { this.qDirty = false; this.applyQuality(); this.refreshVisuals(); } this.state = 'play'; music(this.sc.env.music); }
  // kalite değişince görseller yeniden kurulur, oyun durumu korunur
  refreshVisuals() {
    const st = this.stage; st.applyEnv(this.sc.env); this.uninstance(); const std = st.q;
    st.root.traverse(m => { if (m.userData.mapSpec) { m.material = st.mat(m.userData.mapSpec); m.castShadow = !!std.shadow; return; } if (!m.isMesh || !m.userData.spec) return; const s = m.userData.spec; if (s.type === 'terrain') m.material = st.terrainMat(); else { m.material = st.mat(s.type === 'zone' ? { alpha: .3 } : GLOW[s.type] && !s.emis ? { ...s, emis: GLOW[s.type] } : s); if (isProp(s.type)) m.geometry = propGeometry(s.type, s.color); } m.castShadow = !!std.shadow && !s.noShadow; });
    if (st.spot) { st.torch(true); } this.hands?.forEach(h => { h.gun.material = h.hand.material = st.mat({ rough: .5 }); h.rope.material = st.mat({}); }); if (this.arms) { this.arms.root.removeFromParent(); this.makeArms(); } setTimeout(() => this.links?.forEach(e => this.lit(e, !e.r.userData.off))); st.killGrass(); const t = this.sc.objects.find(o => o.type === 'terrain'); if (t && this.sc.env.grass !== false) { const r = st.byId.get(t.id); r && st.makeGrass(r.userData.t, r); } this.instance();
  }

  // ---------- sahne başlatma
  async start(i = 0, keep = false) {
    const gen = this.gen = (this.gen || 0) + 1; this.state = 'load'; this.el.over.hidden = true; this.el.talk.hidden = true; this.el.err.hidden = true; this.talk = null; this.sceneI = i; if (!keep) { this.score = 0; } this.coins = 0; this.keys = 0;
    this.freeWorld(); await initPhysics(); if (gen !== this.gen || this.dead) return;
    this.sc = structuredClone(this.project.scenes[i]); const st = this.stage; st.playing = true; carvePonds(this.sc); await st.loadScene(this.sc, this.project.id); if (gen !== this.gen || this.dead) return;
    st.root.traverse(m => { if (m.isMesh) { let r = m; while (r && !r.userData.o) r = r.parent; if (r && !m.userData.mapSpec && !m.userData.keep && r.userData.o.type !== 'glb' && r.userData.o.type !== 'pond') m.userData.spec = r.userData.o; } });
    this.RAY = RAPIER.Ray; const e = this.sc.env; this.world = new RAPIER.World({ x: 0, y: -e.gravity, z: 0 }); this.ents = []; this.byCol = new Map(); this.timers = []; this.tweens = []; this.parts = []; this.t = 0; this.player = null; this.car = null; this.shake = 0; this.blobs = [];
    this.total = this.sc.objects.filter(o => !o.hidden && o.comps.collect?.what === 'coin').reduce((a, o) => a + o.comps.collect.amount, 0);
    for (const o of this.sc.objects) this.spawn(o, st.byId.get(o.id));
    this.waterInit(); this.world.step(); this.hStart(); this.sStart(); // sorgu ağacı hazırlansın
    if (!this.player) { const c = this.ents.find(x => x.o.comps.car); if (c) this.enterCar(c); }
    if (!this.player && !this.car) { st.camera.position.set(12, 10, 16); st.camera.lookAt(0, 0, 0); }
    this.compile(); this.instance(); this.bur ||= new Burst(st.scene); this.rip ||= new Ripples(st.scene); st.r.compile(st.scene, st.camera); this.settle = 2; this.hudK = ''; this.hud(); this.camInit(); music(e.music); this.state = 'play'; this.last = 0;
    this.fire('start'); for (const x of [...this.ents]) this.call(x, 'onStart');
    if (this.project.scenes.length > 1) this.message(this.sc.name);
  }
  freeWorld() { stopMusic(); if (this.el) { this.hFree(); this.sFree(); } this.uninstance(); this.parts?.forEach(p => p.dispose()); this.parts = []; this.ents?.forEach(e => { e.snd?.pause(); e.blob?.removeFromParent(); }); this.ents = []; this.world?.free(); this.world = null; this.cc = null; }
  spawn(o, r) {
    const e = { o, r, id: o.id, name: o.name, alive: true, comps: o.comps, touch: false, near: false, t: Math.random() * 9 }; r.userData.e = e; r.visible = !o.hidden; e.shown = !o.hidden; e.home = r.position.clone(); e.homeR = r.rotation.clone(); e.homeS = r.scale.clone(); this.ents.push(e);
    const c = o.comps; e.box = this.localBox(r);
    if (c.parts && this.stage.q.parts) this.parts.push(new Parts(this, e, c.parts));
    if (c.sound?.file) { e.snd = new Audio(this.stage.host.url(this.project.id, c.sound.file)); e.snd.loop = true; e.snd.volume = 0; e.snd.play().catch(() => { }); }
    if (c.player && !this.player) { this.makePlayer(e, c.player); return e; }
    if (c.car) { this.makeCar(e, c.car); return e; }
    if (c.enemy) { e.hp = c.enemy.hp; e.dir = r.rotation.y; e.wait = 0; e.vy = 0; this.addBlob(e); }
    if (c.breakable) e.hp = c.breakable.hp; if (o.type === 'hero') e.box.set(new V3(-.45, 0, -.4), new V3(.45, 1.6, .4)); /* eldeki eşya çarpışmaya katılmaz */
    e.moving = !!(c.soldier || c.move || c.roam || c.spin || c.bob || c.enemy || c.open || c.button || c.item || o.script || o.rules.length || c.door); // hareket edebilenler kinematik
    for (let p = o.parent; p;) { const q = this.sc.objects.find(x => x.id === p); if (!q) break; if (q.comps.move || q.comps.spin || q.comps.bob || q.script || q.rules.length || q.comps.enemy || q.comps.player) e.moving = true; p = q.parent; }
    if (!e.moving) for (const x of this.sc.objects) if (x.rules.some(u => u.do.some(a => a.to === o.id))) e.moving = true;
    if (o.phys !== 'none' && !c.monster && o.type !== 'zone' && o.type !== 'pond') this.makeBody(e); return e;
  }
  localBox(r) { r.updateMatrixWorld(true); const b = new THREE.Box3(), t = new THREE.Box3(), inv = m1.copy(r.matrixWorld).invert().clone(); r.traverse(m => { if (!m.isMesh || m.isInstancedMesh) return; let q = m; while (q && !q.userData.o) q = q.parent; if (q !== r) return; m.geometry.boundingBox || m.geometry.computeBoundingBox(); t.copy(m.geometry.boundingBox).applyMatrix4(v2 && new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld)); b.union(t); }); if (b.isEmpty()) b.set(new V3(-.5, -.5, -.5), new V3(.5, .5, .5)); return b; }
  makeBody(e) {
    const { o, r } = e, dyn = o.phys === 'dynamic'; if (dyn && o.parent) { this.stage.root.attach(r); } r.updateMatrixWorld(true);
    const p = new V3(), q = new THREE.Quaternion(), s = new V3(); r.matrixWorld.decompose(p, q, s);
    const bd = dyn ? RAPIER.RigidBodyDesc.dynamic().setLinearDamping(.05).setAngularDamping(.25) : e.moving ? RAPIER.RigidBodyDesc.kinematicPositionBased() : RAPIER.RigidBodyDesc.fixed(); bd.setTranslation(p.x, p.y, p.z).setRotation(q);
    const as = [Math.abs(s.x), Math.abs(s.y), Math.abs(s.z)], uni = Math.max(...as) - Math.min(...as) < .02; let cd = null, C = RAPIER.ColliderDesc; const isS = !dyn && TRUNK[o.type] || HULL.has(o.type);
    if (o.type === 'rbuild') { const h = e.r.userData.house, P = a => C.cuboid(a[0] / 2 * as[0], a[1] / 2 * as[1], a[2] / 2 * as[2]); cd = h.boxes.map(b => { const k = P(b.s).setTranslation(b.p[0] * as[0], b.p[1] * as[1], b.p[2] * as[2]); if (b.r) k.setRotation(q1.setFromEuler(new THREE.Euler(b.r[0] * D, b.r[1] * D, b.r[2] * D, 'ZYX'))); return k; }).concat(h.hull.map(f => C.convexHull(f.map((v, i) => v * as[i % 3]))).filter(Boolean)); }
    else if (o.type === 'rtree' || e.r.userData.tree && !TRUNK[o.type]) { const t = TREES[o.model || 'oak']; if (o.type !== 'rtree' || !t?.[1]) return; cd = C.cylinder(t[2] / 2 * as[1], t[1] * Math.max(as[0], as[2])).setTranslation(0, t[2] / 2 * as[1], 0); }
    else if (o.type === 'rmodel' || e.r.userData.rigRoot2) { const b = e.box, z = b.getSize(new V3()), m = b.getCenter(new V3()); if (/^rock/.test(o.model || '') || o.type !== 'rmodel') { const f = []; r.traverse(k => { if (!k.isMesh) return; const a = k.geometry.attributes.position, M = new THREE.Matrix4().compose(p, q1.copy(q), v1.set(1, 1, 1)).invert().multiply(k.matrixWorld), st = Math.max(1, a.count / 400 | 0); for (let i = 0; i < a.count; i += st) { v3.fromBufferAttribute(a, i).applyMatrix4(M); f.push(v3.x, v3.y, v3.z); } }); cd = C.convexHull(new Float32Array(f)); } else cd = C.cuboid(z.x / 2 * as[0], z.y / 2 * as[1], z.z / 2 * as[2]).setTranslation(m.x * as[0], m.y * as[1], m.z * as[2]); }
    else if (o.type === 'gun') cd = C.cuboid(.06, .15, .4).setTranslation(0, .3, 0);
    else if (o.type === 'map') cd = mapBoxes(o.map).filter(b => b.solid).map(b => C.cuboid(b.s[0] / 2 * as[0], b.s[1] / 2 * as[1], b.s[2] / 2 * as[2]).setTranslation(b.p[0] * as[0], b.p[1] * as[1], b.p[2] * as[2]));
    else if (o.type === 'box' || o.type === 'rbox' || o.type === 'crate' || o.type === 'questionbox') { cd = C.cuboid(as[0] / 2, as[1] / 2, as[2] / 2); if (o.type === 'crate' || o.type === 'questionbox') cd.setTranslation(0, as[1] / 2, 0); }
    else if (o.type === 'sphere' && uni) cd = C.ball(as[0] / 2);
    else if (isRig(o.type)) { const h = o.type === 'slime' ? .8 : 1.5, w = o.type === 'slime' ? .5 : .36; cd = C.capsule(Math.max(.01, (h / 2 - w) * as[1]), w * as[0]).setTranslation(0, h / 2 * as[1], 0); }
    else if (!dyn && TRUNK[o.type]) { const [tr, th] = TRUNK[o.type]; cd = C.cylinder(th / 2 * as[1], tr * Math.max(as[0], as[2])).setTranslation(0, th / 2 * as[1], 0); }
    else if (o.type === 'cylinder' && Math.abs(as[0] - as[2]) < .02) cd = C.cylinder(as[1] / 2, as[0] / 2);
    else if (isProp(o.type) && !isS) cd = compound(o.type, s, C);
    else { const pts = [], idx = []; r.traverse(m => { if (!m.isMesh) return; const G = m.geometry; let k = m; while (k && !k.userData.o) k = k.parent; if (k !== r) return; const b = pts.length / 3, a = G.attributes.position, M = new THREE.Matrix4().compose(p, q1.copy(q), v1.set(1, 1, 1)).invert().multiply(m.matrixWorld); for (let i = 0; i < a.count; i++) { v3.fromBufferAttribute(a, i).applyMatrix4(M); pts.push(v3.x, v3.y, v3.z); } if (G.index) for (const i of G.index.array) idx.push(i + b); else for (let i = 0; i < a.count; i++) idx.push(i + b); }); if (!pts.length || !idx.length) return; let f = new Float32Array(pts), ix = idx; if (o.type === 'glb' && idx.length > 4500) [f, ix] = simplify(f, idx); cd = dyn || HULL.has(o.type) ? C.convexHull(f) : C.trimesh(f, o.type === 'terrain' ? new Uint32Array(ix) : solidTris(f, ix), o.type === 'terrain' ? RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES : undefined); }
    const cds = [].concat(cd || []); if (!cds.length) return; e.body = this.world.createRigidBody(bd); e.dyn = dyn;
    e.cols = cds.map(c => { c.setFriction(o.fric ?? .7).setRestitution(o.bouncy || 0); if (dyn) c.setDensity(o.mass || 1); const k = this.world.createCollider(c, e.body); this.byCol.set(k.handle, e); return k; }); e.col = e.cols[0]; e.prevM = r.matrixWorld.clone(); if (!e.shown) this.colOn(e, false);
  }
  colOn(e, on) { if (e.cols) for (const c of e.cols) c.setEnabled(on); else e.col?.setEnabled(on); }
  setShown(e, on) { e.shown = on; e.r.visible = on; this.colOn(e, on); if (e.blob) e.blob.visible = on; e.r.traverse(m => { const k = m !== e.r && m.userData.e; if (k?.col) this.colOn(k, on && k.shown); }); }
  destroy(e) { if (!e.alive || e === this.player) return; e.alive = false; this.setShown(e, false); e.snd?.pause(); if (e.body) { for (const c of e.cols || [e.col]) this.byCol.delete(c.handle); this.world.removeRigidBody(e.body); e.body = e.col = e.cols = null; } this.ents = this.ents.filter(x => x !== e); if (e.comps.enemy && !this.ents.some(x => x.comps.enemy)) this.fire('enemies'); }
  addBlob(e) { BLOB ||= (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(.6, 'rgba(0,0,0,.3)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }); })(); e.blob = new THREE.Mesh(BLOBG, BLOB); e.blob.renderOrder = 1; this.stage.scene.add(e.blob); }
  ray(p, d, len, not) { const h = this.world.castRayAndGetNormal(new RAPIER.Ray(p, d), len, true, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, not?.body || undefined, c => this.byCol.get(c.handle) !== this.player); return h && { t: h.timeOfImpact, n: h.normal, e: this.byCol.get(h.collider.handle) }; }
  putBlob(e, p, s) { const b = e.blob; if (!b) return; const h = this.ray(v1.set(p.x, p.y + .4, p.z), { x: 0, y: -1, z: 0 }, 14, e); b.visible = !!h && e.shown; if (h) { b.position.set(p.x, p.y + .43 - h.t, p.z); b.quaternion.setFromUnitVectors(UP, v2.set(h.n.x, Math.abs(h.n.y), h.n.z)); b.scale.setScalar(s * clamp(1.1 - h.t * .05, .4, 1)); } }

  // durağan nesneler toplu çizilir; hareket eden, kuralı ya da kodu olan nesneler ayrı kalır
  instance() {
    const code = this.sc.objects.map(o => o.script || '').join('\n'), busy = new Set(this.sc.objects.filter(o => Object.keys(o.comps).length || o.phys === 'dynamic').map(o => o.id));
    this.stage.batchAll((o, r) => { const e = r.userData.e; return e && e.alive && !e.moving && !e.dyn && !o.hidden && !o.script && !o.ch && !wireOf(o) && !o.rules.length && !busy.has(o.id) && !(o.parent && busy.has(o.parent)) && !code.includes(o.name); });
    for (const e of this.ents) { e.still = !e.moving && !e.dyn && !e.vc && !e.snd && e !== this.player && !Object.keys(e.comps).length && !e.o.rules.length && !e.o.script && !e.r.userData.rigRoot; if (e.still && !this.sc.objects.some(k => k.parent === e.id)) { e.r.updateMatrixWorld(true); e.r.traverse(m => { m.matrixAutoUpdate = false; }); } }
  }
  uninstance() { this.stage.unbatch(); }

  // ---------- oyuncu
  makePlayer(e, c) {
    const s = e.r.scale.y; e.c = c; this.player = e; e.hp = e.max = c.hp; e.rad = .32 * s; e.hh = .4 * s; e.off = e.rad + e.hh; e.vel = new V3(); e.push = new V3(); e.face = e.r.rotation.y; e.spawn = e.r.position.clone(); e.coy = 0; e.buf = 0; e.air = 0; e.inv = 0; e.atk = 0; e.sq = 0; e.rt = 0;
    if (e.o.parent) this.stage.root.attach(e.r); e.pos = e.r.position.clone();
    e.body = this.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(e.pos.x, e.pos.y + e.off, e.pos.z)); e.col = this.world.createCollider(RAPIER.ColliderDesc.capsule(e.hh, e.rad), e.body); this.byCol.set(e.col.handle, e);
    const k = this.cc = this.world.createCharacterController(.02); k.enableAutostep(.38 * s, .15, false); k.enableSnapToGround(.35 * s); k.setMaxSlopeClimbAngle(52 * D); k.setMinSlopeSlideAngle(56 * D); k.setApplyImpulsesToDynamicBodies(true); k.setCharacterMass(3);
    if (e.o.type === 'glb') e.anim = new Clips(e.r); this.addBlob(e);
  }
  teleport(p) { const e = this.player; if (!e) return; e.pos.copy(p); e.vel.set(0, 0, 0); e.push.set(0, 0, 0); e.body.setTranslation({ x: p.x, y: p.y + e.off, z: p.z }, true); e.stand = null; }
  launch(h, dir) { const e = this.player; if (!e) return; e.vel.y = Math.sqrt(2 * this.sc.env.gravity * h); e.ground = false; e.coy = 0; e.jumps = 1; e.boost = true; if (dir) e.push.copy(dir); }
  hurt(n, from) {
    const e = this.player; if (!e || e.inv > 0 || this.state !== 'play' || e.dying) return; if (this.car) return; e.hp -= n; e.inv = 1.3; sfx('hurt'); this.stage.host.vibrate?.(60); this.shake = .35; this.el.flash.classList.remove('go'); void this.el.flash.offsetWidth; this.el.flash.classList.add('go');
    if (from) { v1.copy(e.pos).sub(from).setY(0); if (v1.lengthSq() < .01) v1.set(0, 0, 1); e.push.copy(v1.normalize().multiplyScalar(9)); e.vel.y = 6; } if (e.hp <= 0) this.die();
  }
  die() { const e = this.player; if (e.dying || this.state !== 'play') return; e.hp = Math.max(0, e.hp - (e.hp > 0 && e.pos.y < this.sc.env.killY ? 1 : 0)); e.dying = true; sfx('lose'); this.burst(e.pos, '#ffffff', 14); this.after(.9, () => { e.dying = false; if (e.hp > 0 || e.check) { if (e.hp <= 0) { e.hp = e.max; } this.teleport(e.spawn); e.inv = 1.5; this.camInit(); } else this.lose(); }); }
  playerStep(dt) {
    const e = this.player, I = this.input, c = e.c, env = this.sc.env, s = e.r.scale.y; if (!e || this.car) return; const pressed = this.pressedNow;
    e.inv = Math.max(0, e.inv - dt); e.atk = Math.max(0, e.atk - dt * 3.2); const free = !this.talk && !e.dying && !e.hid;
    let mx = 0, mz = 0; const mode = c.cam; if (free) { if (mode === 'side') { mx = I.x; mz = 0; } else if (mode === 'top') { mx = I.x; mz = -I.y; } else { const y = this.yaw, sx = Math.sin(y), cz = Math.cos(y); mx = -sx * I.y + cz * I.x; mz = -cz * I.y - sx * I.x; } }
    const wt = e.W = this.waterAt(e.pos), WY = wt ? wt.y : -1e6, low = wt?.pond && wt.depth < 1.3 * s, swim = !!wt && (low ? e.pos.y < WY + .2 && e.vel.y < 3 : e.pos.y + .75 * s < WY); if (swim !== e.swim) { if (e.swim !== undefined) { sfx('splash'); this.burst(v1.set(e.pos.x, wt ? WY : e.pos.y, e.pos.z), '#dff4ff', swim ? 18 : 10); for (let i = 0; i < 3; i++) this.after(i * .12, () => this.rip?.add(e.pos.x, wt ? WY : e.pos.y, e.pos.z, 1.5 + i * .5)); } e.swim = swim; if (swim) { e.vel.y *= .3; e.jumps = 0; } }
    const surf = WY - .85 * s; e.sink = damp(e.sink || 0, swim && low ? Math.max(0, e.pos.y - surf) : 0, 9, dt); const top = swim && e.pos.y > surf - .3, dn = swim && free && I.down.has('dive'); const sp = c.speed * (e.glide ? 2 : e.sh?.aim ? .55 : 1) * (swim ? .7 : this.hSpeed(e, mx, mz, dt)), acc = e.ground ? 14 : 6; e.vel.x = damp(e.vel.x, mx * sp, acc, dt); e.vel.z = damp(e.vel.z, mz * sp, acc, dt);
    e.coy = e.ground ? .12 : e.coy - dt; e.buf = pressed.has('jump') && free ? .13 : e.buf - dt; const jv = Math.sqrt(2 * env.gravity * Math.max(.01, c.jump * s));
    if (e.buf > 0 && e.crouch) { this.setCrouch(false); e.buf = 0; } if (e.buf > 0 && c.jump > 0) { if (swim) { if (top) { e.vel.y = jv * .85; e.boost = true; } else e.vel.y = Math.max(e.vel.y, 3.4); e.buf = 0; sfx('splash'); } else if (e.coy > 0) { e.vel.y = jv; e.buf = 0; e.coy = 0; e.jumps = 1; e.ground = false; e.boost = false; e.sq = -.2; sfx('jump'); } else if (c.dbl && e.jumps < 2) { e.vel.y = jv * .92; e.jumps = 2; e.buf = 0; e.boost = false; e.flip = 1; sfx('jump2'); this.burst(e.pos, '#ffffff', 5); } }
    if (swim && e.vel.y < 3.6) { e.boost = false; e.vel.y = damp(e.vel.y, dn ? -3.6 : free && I.down.has('jump') ? 3.4 : env.under && !wt.pond ? -.35 : clamp((surf - e.pos.y) * 2.4, -1.6, 1.8), 5, dt); } // su kaldırır; Dal düğmesi batırır
    else { const g = e.vel.y > 0 && !I.down.has('jump') && !e.boost ? env.gravity * 1.9 : env.gravity * (e.vel.y < 0 ? 1.25 : 1); e.vel.y = Math.max(e.glide ? e.pos.y - 28 > (e.gy ?? -99) && this.pitch > .55 ? -24 : -8 : -32, e.vel.y - g * dt); }
    if (pressed.has('attack') && free && c.attack && e.atk <= 0) { e.atk = 1; sfx('swing'); this.after(.08, () => this.strike()); }
    // hareketli zeminin taşıması
    const mv = v3.set((e.vel.x + e.push.x) * dt, e.vel.y * dt, (e.vel.z + e.push.z) * dt); e.push.multiplyScalar(Math.exp(-5 * dt));
    if (e.stand?.alive && e.stand.body) { const b = e.stand, d = new THREE.Matrix4().copy(b.prevM).invert().premultiply(b.r.matrixWorld); const n = e.pos.clone().applyMatrix4(d).sub(e.pos); if (n.lengthSq() < 9) { e.pos.add(n); e.body.setTranslation({ x: e.pos.x, y: e.pos.y + e.off, z: e.pos.z }, true); this.world.propagateModifiedBodyPositionsToColliders(); e.face += Math.atan2(d.elements[8], d.elements[0]); } }
    if (e.vel.y > 0) this.cc.disableSnapToGround(); else this.cc.enableSnapToGround(.35 * s);
    // yaslanılan duvar bilinir: 4 adımın 3'ünde hareket duvar boyunca kaydırılır, pahalı çözüm tekrarlanmaz (basamak ve kasa itme 4. adımda denenir)
    const W = e.walls ||= []; e.wn = (e.wn || 0) + 1; const clip = W.length && e.wn % 4 && e.ground; if (clip) { for (const n of W) { const d = mv.x * n.x + mv.z * n.z; if (d < 0) { mv.x -= n.x * d; mv.z -= n.z * d; } } if (W.length > 1 && W.some(n => mv.x * n.x + mv.z * n.z < -1e-5)) mv.x = mv.z = 0; }
    this.cc.computeColliderMovement(e.col, mv, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS); if (!clip) W.length = 0; for (let i = 0, k = this.cc.numComputedCollisions(); i < k && W.length < 3; i++) { const c = this.cc.computedCollision(i), n = c?.normal1; if (!n || Math.abs(n.y) > .3 || this.byCol.get(c.collider?.handle)?.dyn) continue; const l = Math.hypot(n.x, n.z); if (!W.some(q => q.x * n.x + q.z * n.z > .97 * l)) W.push({ x: n.x / l, z: n.z / l }); }
    const o = this.cc.computedMovement(), was = e.ground; e.ground = this.cc.computedGrounded() && e.vel.y <= 0.01;
    if (e.vel.y > 0 && o.y < mv.y * .4 && dt > .001) e.vel.y *= .2; e.pos.x += o.x; e.pos.y += o.y; e.pos.z += o.z; if (wt && e.pos.y < wt.bed) { e.pos.y = wt.bed; e.vel.y = Math.max(0, e.vel.y); } if (mode === 'side') e.pos.z = damp(e.pos.z, e.spawn.z, 8, dt);
    e.body.setTranslation({ x: e.pos.x, y: e.pos.y + e.off, z: e.pos.z }, true);
    if (e.ground) { if (!was) { if (e.air > .25) { sfx('land'); e.sq = .25; if (e.air > .7) this.burst(e.pos, '#e8dcc4', 6); } e.jumps = 0; e.boost = false; } if (!swim) e.vel.y = -1.5; e.air = 0; const h = this.ray(v1.set(e.pos.x, e.pos.y + .3, e.pos.z), { x: 0, y: -1, z: 0 }, .9, e); e.stand = h?.e?.moving ? h.e : null; } else { e.air += dt; e.jumps = Math.max(e.jumps || 0, e.coy > 0 ? 0 : 1); if (e.air > .1) e.stand = null; }
    const hs = Math.hypot(mx, mz); if (mode === 'first' || e.sh && mode === 'third' && !swim && (this.gun || e.sh.build)) e.face = this.yaw + Math.PI; else if (hs > .08) e.face = angDamp(e.face, Math.atan2(mx, mz), 14, dt);
    if (e.pos.y < env.killY && !e.dying) { this.shake = .2; e.hp = Math.max(e.hp, 1); this.die(); }
    // görünüm
    this.sBefore(e, dt);
    e.sq = damp(e.sq, 0, 10, dt); e.flip = Math.max(0, (e.flip || 0) - dt * 2.2); e.r.position.copy(e.pos); e.r.rotation.set(0, e.face, 0); const bs = e.homeS; e.r.scale.set(bs.x * (1 + e.sq * .5), bs.y * (1 - e.sq) * (e.crouch && !e.r.userData.rigRoot?.userData.human ? .6 : 1), bs.z * (1 + e.sq * .5));
    const spd = clamp(Math.hypot(e.vel.x, e.vel.z) / c.speed, 0, 1); e.rt += dt * (spd > .06 ? Math.max(.5, spd) : 1); const stt = swim ? spd > .1 || dn ? 'swim' : 'float' : !e.ground && e.air > .08 ? e.vel.y > 0 ? 'jump' : 'fall' : spd > .06 ? 'run' : 'idle';
    if (e.anim) e.anim.set(e.atk > 0 ? 'attack' : stt, spd); else if (e.r.userData.rigRoot) { const g = e.r.userData.rigRoot; animateRig(g, e.o.type, stt, e.rt, spd, e.atk); this.sAfter(e); e.tilt = damp(e.tilt || 0, stt === 'swim' ? clamp(1.32 - e.vel.y * .16, .7, 2.3) : swim ? .12 : 0, 6, dt); const f = e.flip > 0 && !swim; g.rotation.x = f ? (1 - e.flip) * Math.PI * 2 : e.tilt; g.rotation.y = 0; g.position.set(0, f ? Math.sin(e.flip * Math.PI) * .25 : .75 * (1 - Math.cos(e.tilt)) + (swim ? Math.sin(this.t * 2.1) * .05 : 0), f ? 0 : -.75 * Math.sin(e.tilt)); }
    if (e.r.userData.rigRoot && e.sink > .01) e.r.userData.rigRoot.position.y -= e.sink / s;
    if (swim) { e.wet = (e.wet || 0) - dt; if (e.wet < 0) { if (top) { e.wet = spd > .1 ? .26 : 1; this.rip?.add(e.pos.x, WY, e.pos.z, spd > .1 ? 1 : 1.4); if (spd > .3) this.burst(v1.set(e.pos.x - Math.sin(e.face) * .8 * s, WY, e.pos.z - Math.cos(e.face) * .8 * s), '#eaf8ff', 3, .5); } else { e.wet = .45; this.bubble(e.pos.x + Math.sin(e.face) * .5, e.pos.y + 1 * s, e.pos.z + Math.cos(e.face) * .5); } } }
    e.r.visible = mode !== 'first' && !e.scope && !e.hid && !e.dying && !(e.inv > 0 && (this.t * 14 | 0) % 2); this.putBlob(e, e.pos, 1.15 * s); if (mode === 'first') e.blob.visible = false;
    if (spd > .8 && e.ground && (e.dust = (e.dust || 0) + dt) > .22) { e.dust = 0; this.burst(e.pos, this.stage.sty === 'real' ? '#9a8a70' : '#e8dcc4', 1, this.stage.sty === 'real' ? .25 : .6); }
  }
  bubble(x, y, z) { (this.bubs ||= new Burst(this.stage.scene, true)).emit(v1.set(x, y, z), '#e3f7ff', 3, .35); }
  strike() { const e = this.player; if (!e || this.state !== 'play') return; const f = v1.set(Math.sin(e.face), 0, Math.cos(e.face)), c = e.pos.clone().addScaledVector(f, .9 * e.homeS.y).setY(e.pos.y + .7 * e.homeS.y); let hit = false; for (const x of [...this.ents]) { if (x === e || !x.shown) continue; if (!(x.comps.enemy || x.comps.breakable || x.dyn || x.o.rules.some(r => r.on === 'hit') || x.fn?.onHit)) continue; if (this.dist(x, c) > .95 * e.homeS.y) continue; hit = true; if (x.dyn) x.body.applyImpulse({ x: f.x * 6 * x.body.mass(), y: 4 * x.body.mass(), z: f.z * 6 * x.body.mass() }, true); this.damage(x, 1, f); this.fireOn(x, 'hit'); this.call(x, 'onHit'); } if (hit) { sfx('hit'); this.shake = Math.max(this.shake, .12); this.stage.host.vibrate?.(25); } }
  damage(x, n, dir) {
    if (!x.alive || !(x.comps.enemy || x.comps.breakable)) return; x.hp -= n; x.flash = .2; if (x.comps.enemy && dir) x.kb = dir.clone().multiplyScalar(7); if (x.hp > 0) return; const c = x.comps.enemy || x.comps.breakable, p = x.r.getWorldPosition(new V3()); this.burst(p.clone().setY(p.y + .5), x.comps.enemy ? '#ffffff' : '#c89a62', 14); sfx(x.comps.enemy ? 'hit' : 'boom');
    if (c.drop) { for (let i = 0; i < Math.min(12, c.drop); i++) this.burst(p.clone().setY(p.y + .8), '#ffc52e', 2); this.addCoins(c.drop, true); } if (x.comps.enemy) this.score += 10; this.fireOn(x, 'dead'); this.destroy(x);
  }
  // nokta ile nesnenin (dönük) kutusu arası uzaklık
  dist(x, p) { x.r.updateWorldMatrix(true, false); const m = x.r.matrixWorld; v2.copy(p).applyMatrix4(m1.copy(m).invert()); v2.copy(x.box.clampPoint(v2, new V3())).applyMatrix4(m); return v2.distanceTo(p); }

  // ---------- araba
  makeCar(e, c) {
    const s = e.r.scale.x, b = this.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(e.r.position.x, e.r.position.y + .6 * s, e.r.position.z).setRotation(e.r.quaternion).setLinearDamping(.12).setAngularDamping(1).setCanSleep(false)); if (e.o.parent) this.stage.root.attach(e.r);
    e.off = .6 * s; e.col = this.world.createCollider(RAPIER.ColliderDesc.cuboid(.72 * s, .25 * s, 1.45 * s).setDensity(40).setFriction(.2), b); e.body = b; e.isCar = true; e.s = s; this.byCol.set(e.col.handle, e);
    const v = e.vc = this.world.createVehicleController(b); [[-.72, .95], [.72, .95], [-.72, -.95], [.72, -.95]].forEach(([x, z], i) => { v.addWheel({ x: x * s, y: -.05 * s, z: z * s }, { x: 0, y: -1, z: 0 }, { x: -1, y: 0, z: 0 }, .3 * s, .34 * s); v.setWheelSuspensionStiffness(i, 38); v.setWheelSuspensionCompression(i, 3.2); v.setWheelSuspensionRelaxation(i, 4.2); v.setWheelFrictionSlip(i, 2.1); v.setWheelMaxSuspensionTravel(i, .3 * s); v.setWheelSideFrictionStiffness(i, 1); v.setWheelMaxSuspensionForce(i, 1e5); }); e.st = 0; e.spin = 0;
  }
  enterCar(e) { this.car = e; if (this.player) { this.player.r.visible = false; this.player.blob.visible = false; this.player.col.setEnabled(false); } this.yaw = this.yaw ?? 0; this.camFree = 0; sfx('power'); }
  exitCar() { const e = this.car; this.car = null; const p = this.player; if (!p) return; const q = new V3(-1.7 * e.s, .5, 0).applyQuaternion(e.r.quaternion).add(e.r.position); p.col.setEnabled(true); this.teleport(q); p.inv = .6; sfx('click'); }
  carStep(e, dt) {
    const I = this.input, on = this.car === e, c = e.comps.car, v = e.vc, m = e.body.mass(), lv = e.body.linvel(), fw = v1.set(0, 0, 1).applyQuaternion(e.r.quaternion), sp = fw.x * lv.x + fw.y * lv.y + fw.z * lv.z; let th = 0, br = 0, st = 0;
    if (on && !this.talk) { const gas = I.down.has('gas') ? 1 : 0, rev = I.down.has('brake') ? 1 : 0, j = Math.abs(I.y) > .35 ? I.y : 0; th = clamp(gas - rev + (gas || rev ? 0 : j), -1, 1); st = -I.x; if (th * sp < -1) { br = 1; } }
    const vmax = 28 * Math.sqrt(c.power), F = Math.abs(sp) < vmax ? th * m * 13 * c.power : 0; e.st = damp(e.st, st * .55 * c.steer / (1 + Math.abs(sp) * .035), 8, dt);
    for (let i = 0; i < 4; i++) { v.setWheelEngineForce(i, br ? 0 : F / 4); v.setWheelBrake(i, br ? m * .12 : !on ? m * .3 : th ? 0 : m * .012); if (i < 2) v.setWheelSteering(i, e.st); }
    v.updateVehicle(dt); e.spd = sp;
    if (on && this.pressedNow.has('jump')) { const up = v1.set(0, 1, 0).applyQuaternion(e.r.quaternion); if (up.y < .5) { const t = e.body.translation(); e.body.setTranslation({ x: t.x, y: t.y + 1.5, z: t.z }, true); const y = Math.atan2(v2.set(0, 0, 1).applyQuaternion(e.r.quaternion).x, v2.z); e.body.setRotation(q1.setFromAxisAngle(UP, y), true); e.body.setAngvel({ x: 0, y: 0, z: 0 }, true); e.body.setLinvel({ x: 0, y: 0, z: 0 }, true); } }
    const t = e.body.translation(); if (t.y < this.sc.env.killY) { e.body.setTranslation({ x: e.home.x, y: e.home.y + 1, z: e.home.z }, true); e.body.setRotation(q1.setFromEuler(e.homeR), true); e.body.setLinvel({ x: 0, y: 0, z: 0 }, true); e.body.setAngvel({ x: 0, y: 0, z: 0 }, true); }
  }
  carSync(e, dt) { const t = e.body.translation(), q = e.body.rotation(); e.r.quaternion.set(q.x, q.y, q.z, q.w); e.r.position.set(0, -e.off, 0).applyQuaternion(e.r.quaternion).add(t); const g = e.r.userData.rigRoot?.userData.rig; if (g?.w0) { e.spin += (e.spd || 0) * dt / (.34 * e.s); for (let i = 0; i < 4; i++) { const w = g['w' + i]; w.rotation.set(e.spin, i < 2 ? e.st : 0, 0, 'YXZ'); w.position.y = (.55 - (e.vc.wheelSuspensionLength(i) ?? .25) / e.s); } } }

  // ---------- düşman
  enemyStep(e, dt) {
    const c = e.comps.enemy, r = e.r, P = this.player, tgt = this.car ? this.car.r.position : P?.pos; if (e.o.parent) return; if (r.position.distanceToSquared(this.focusPt()) > 2500) { if (e.blob) e.blob.visible = false; return; } const s = r.scale.y; let sp = 0; e.t += dt;
    const d = tgt ? v1.copy(tgt).sub(r.position) : null, hd = d ? Math.hypot(d.x, d.z) : 1e9, see = d && hd < c.range && Math.abs(d.y) < (c.fly ? 12 : 4) && !P?.dying;
    if (see) { if (!e.saw) { e.saw = true; e.hop = 1; } e.dir = angDamp(e.dir, Math.atan2(d.x, d.z), 5, dt); sp = hd > .5 * s ? 1 : 0; }
    else { e.saw = false; const hx = e.home.x - r.position.x, hz = e.home.z - r.position.z; if (Math.hypot(hx, hz) > c.roam) { e.dir = angDamp(e.dir, Math.atan2(hx, hz), 4, dt); sp = .6; } else if ((e.wait -= dt) < 0) { if (e.wait < -1.6 - (e.t % 1)) { e.wait = .6 + (e.t * 7 % 1.2); e.dir += 1 + (e.t * 3 % 3); } sp = c.roam > 0 ? .5 : 0; } }
    const f = v2.set(Math.sin(e.dir), 0, Math.cos(e.dir)), w = .45 * s; if (sp && this.ray(v1.set(r.position.x, r.position.y + .5 * s, r.position.z), f, w + .35, e)) { sp = 0; if (!see) e.dir += 2 * dt * 4; }
    const nx = f.x * sp * c.speed * dt + (e.kb ? e.kb.x * dt : 0), nz = f.z * sp * c.speed * dt + (e.kb ? e.kb.z * dt : 0); e.kb?.multiplyScalar(Math.exp(-6 * dt));
    const at = (x, z) => this.ray({ x, y: r.position.y + 1 * s, z }, { x: 0, y: -1, z: 0 }, 30, e); let h = at(r.position.x + nx, r.position.z + nz);
    if (c.fly) { r.position.x += nx; r.position.z += nz; const y = (see ? tgt.y : e.home.y) + Math.sin(e.t * 2) * .15; r.position.y = damp(r.position.y, y, 2, dt); }
    else { if (h && h.t < 3.2 * s || !see && !h) { if (h) { r.position.x += nx; r.position.z += nz; } else e.dir += Math.PI * dt * 3; } else { h = at(r.position.x, r.position.z); if (!see) e.dir += Math.PI * dt * 3; } if (h) { const gy = r.position.y + 1 * s - h.t; if (r.position.y > gy + .06) { e.vy -= this.sc.env.gravity * dt; r.position.y = Math.max(gy, r.position.y + e.vy * dt); } else { r.position.y = gy; e.vy = 0; } } }
    r.rotation.set(0, e.dir, 0); if (r.userData.rigRoot && !r.userData.mixer) animateRig(r.userData.rigRoot, e.o.type, sp ? 'run' : 'idle', e.t, sp * .8); e.flash = Math.max(0, (e.flash || 0) - dt); const k = 1 + Math.sin(e.flash * 30) * e.flash; r.scale.copy(e.homeS).multiplyScalar(k); this.putBlob(e, r.position, 1.1 * s);
    if (P && !this.car && !P.dying && Math.min(this.dist(e, v3.copy(P.pos).setY(P.pos.y + P.off)), this.dist(e, v3.setY(P.pos.y + P.rad))) < P.rad + .12) { const top = r.position.y + e.box.max.y * s * .55; if (P.vel.y < 0 && P.pos.y > top - .15) { P.vel.y = 0; this.launch(this.input.down.has('jump') ? 2.8 : 1.3); this.damage(e, 1); } else if (c.dmg) this.hurt(c.dmg, r.position); }
    if (this.car && Math.abs(this.car.spd) > 5 && this.dist(e, this.car.r.position) < 1.8 * this.car.s) this.damage(e, 3, f);
  }

  // ---------- davranışlar
  compsPre(e, dt) {
    const c = e.comps, r = e.r; if (c.soldier) { this.soldierStep(e, dt); return; } if (c.move) { const m = c.move, T = m.time + m.wait, u = this.t % (T * 2), a = u < T ? Math.min(1, u / m.time) : 1 - Math.min(1, (u - T) / m.time), k = a * a * (3 - 2 * a); e.bx = m.x * k; e.by = m.y * k; e.bz = m.z * k; r.position.set(e.home.x + e.bx, e.home.y + e.by, e.home.z + e.bz); }
    if (c.bob) r.position.y = e.home.y + (c.move ? e.by : 0) + Math.sin(this.t * c.bob.sp * 2.4) * c.bob.h; if (c.spin && !e.dyn) { r.rotation.x += c.spin.x * D * dt; r.rotation.y += c.spin.y * D * dt; r.rotation.z += c.spin.z * D * dt; }
    if (c.open) this.doorStep(e, dt); if (c.monster) { this.monStep(e, dt); if (e.snd) e.snd.volume = clamp(1 - this.nearPt(e) / c.sound.dist, 0, 1) * c.sound.vol * this.set.vol; return; }
    if (c.enemy) this.enemyStep(e, dt); else if (c.roam) return this.roamStep(e, dt);
    if (c.npc && r.userData.rigRoot && !c.enemy) { e.t += dt; animateRig(r.userData.rigRoot, e.o.type, 'idle', e.t); const p = this.player; if (p && this.nearPt(e) < 4 && CRITTERS.includes(e.o.type)) r.rotation.y = angDamp(r.rotation.y, Math.atan2(p.pos.x - r.position.x, p.pos.z - r.position.z), 6, dt); }
    else if (r.userData.rigRoot && !c.enemy && !c.player && !r.userData.mixer && r.position.distanceToSquared(this.focusPt()) < 2500) { e.t += dt; animateRig(r.userData.rigRoot, e.o.type, 'idle', e.t); }
    if (e.snd) e.snd.volume = clamp(1 - this.nearPt(e) / c.sound.dist, 0, 1) * c.sound.vol * this.set.vol;
  }
  // hayvanlar: evlerinin çevresinde sekiz çizerek dolaşır; uzaktakiler hesaplanmaz
  roamStep(e, dt) {
    const c = e.comps.roam, r = e.r, env = this.sc.env, fp = this.focusPt(), sw = c.mode === 'swim', w = sw && (e.pw ??= this.waterAt(e.home) || 0), fly = c.mode === 'fly'; if (r.position.distanceToSquared(fp) > 8100) return; e.t += dt; const go = sw || fly || Math.sin(e.t * .45 + e.home.x) > -.25; if (go) e.ph = (e.ph ?? e.home.x * 3 + e.home.z) + dt * c.speed / Math.max(.5, c.area) * .8; e.ph ??= e.home.x * 3 + e.home.z;
    const a = e.ph, x = e.home.x + Math.sin(a) * c.area, z = e.home.z + Math.sin(a * 2) * c.area * .5, dir = Math.atan2(Math.cos(a), Math.cos(a * 2)); let y = e.home.y, pit = 0;
    if (fly) y += Math.sin(e.t * .9) * .7; else if (sw) { y += Math.sin(e.t * .8) * .25; if (w) y = Math.max(w.bed + .2, Math.min(y, w.y - .55 * r.scale.y)); const u = c.leap ? (e.t % 7) / 1.5 : 2; if (u < 1) { y = Math.max(y, (w ? w.y : y) - .5) + Math.sin(u * Math.PI) * 2.6 * r.scale.y; pit = -Math.cos(u * Math.PI) * .95; } const out = u > .12 && u < .88; if (c.leap && out !== e.out) { e.out = out; if (w) { this.burst(v1.set(x, w.y, z), '#eaf8ff', 12); this.rip?.add(x, w.y, z, 2.4); if (this.nearPt(e) < 18) sfx('splash'); } } }
    else { if (go || e.gy == null) { const h = this.ray({ x, y: r.position.y + 2.5, z }, { x: 0, y: -1, z: 0 }, 12, e); if (h) e.gy = r.position.y + 2.5 - h.t; else e.gy ??= y; } y = damp(r.position.y, e.gy, 12, dt); if (env.water && !env.under && e.gy < env.waterY - .3) { e.ph += dt * 1.5; } }
    r.position.set(x, y, z); e.dir = angDamp(e.dir ?? dir, dir + (e.o.type === 'crab' ? Math.PI / 2 : 0), 5, dt); r.rotation.set(pit, e.dir, 0, 'YXZ'); if (r.userData.rigRoot && !r.userData.mixer) animateRig(r.userData.rigRoot, e.o.type, go ? 'run' : 'idle', e.t, go ? Math.min(1, .25 + c.speed * .12) : 0);
  }
  nearPt(e) { return e.r.getWorldPosition(v1).distanceTo(this.focusPt()); }
  focusPt() { return this.car ? this.car.r.position : this.player ? this.player.pos : this.stage.camera.position; }
  addCoins(n, extra) { this.coins += n; if (extra) this.total && (this.total += n); this.score += n; sfx('coin'); this.fire('coins'); }
  compsTouch(e) {
    const P = this.player, c = e.comps, rel = c.collect || c.goal || c.hazard || c.bounce || c.check || c.door || c.npc || c.open || c.button || c.power || c.item || c.note || c.hide || c.weapon || e.o.rules.length || e.fn?.onTouch || e.fn?.onUse; if (!rel || !e.shown || c.enemy) return; const at = this.car ? v3.copy(this.car.r.position).setY(this.car.r.position.y + .6) : P && !P.dying ? v3.copy(P.pos).setY(P.pos.y + P.off) : null; if (!at) return;
    if (!e.rad2) { const b = e.box, m = Math.max(b.min.length(), b.max.length()); e.rad2 = m + 4 + Math.max(0, ...e.o.rules.filter(u => u.on === 'near').map(u => (+u.arg || 3))); } { const q = e.r.matrixWorld.elements, k = Math.max(Math.hypot(q[0], q[1], q[2]), Math.hypot(q[4], q[5], q[6]), Math.hypot(q[8], q[9], q[10]), 1) * e.rad2; if ((q[12] - at.x) ** 2 + (q[13] - at.y) ** 2 + (q[14] - at.z) ** 2 > k * k) { e.touch = false; for (const u of e.o.rules) if (u.on === 'near') u._n = false; return; } }
    const pad = this.car ? 1.2 * this.car.s : P.rad + (c.collect || c.weapon ? .4 : .09); let d; if (this.car || c.collect || c.weapon) d = this.dist(e, at); else { d = Math.min(this.dist(e, at), this.dist(e, v3.setY(P.pos.y + P.rad)), this.dist(e, v3.setY(P.pos.y + P.off * 2 - P.rad))); }
    const on = d < pad, first = on && !e.touch; e.touch = on;
    for (const u of e.o.rules) if (u.on === 'near') { const k = d < (u.arg || 3); if (k && !u._n) this.run(e, u); u._n = k; }
    if (c.npc && !this.talk || e.fn?.onUse || e.o.rules.some(u => u.on === 'use')) this.offer(e, d); if (!this.car) this.hTouch(e, d, on);
    if (!on) return; if (c.hazard && !this.car) { if (c.hazard.kill) { if (!P.dying && P.inv <= 0) { P.hp = 0; this.die(); } } else this.hurt(c.hazard.dmg, e.r.getWorldPosition(new V3())); }
    if (c.bounce && !this.car && P.vel.y <= 0 && P.pos.y > e.r.getWorldPosition(v1).y - .05) { this.launch(c.bounce.power); e.sq = 1; sfx('spring'); this.tween(e, 'scale', [e.homeS.x, e.homeS.y * .6, e.homeS.z], .08, () => this.tween(e, 'scale', e.homeS.toArray(), .25)); }
    if (!first) return; this.fireOn(e, 'touch'); this.call(e, 'onTouch', this.api(P || this.car)); if (!e.alive) return;
    if (c.weapon && !this.car) { this.takeWeapon(e); return; }
    if (c.collect) { const w = c.collect; if (w.what === 'wood') { if (P?.sh) P.sh.wood += w.amount; sfx('power'); this.burst(e.r.getWorldPosition(new V3()), '#c89a62', 8); this.destroy(e); return; } if (w.what === 'hp') { if (P && P.hp >= P.max) { e.touch = false; return; } if (P) P.hp = Math.min(P.max, P.hp + w.amount); sfx('power'); } else if (w.what === 'coin') this.addCoins(w.amount); else if (w.what === 'key') { this.keys += w.amount; sfx('power'); } else { this.score += w.amount; sfx('coin'); } this.burst(e.r.getWorldPosition(new V3()).add(v1.set(0, .5, 0)), e.o.color || '#ffe27a', 9); this.destroy(e); return; }
    if (c.check && P) { if (this.chk !== e) { this.chk = e; P.spawn = e.r.getWorldPosition(new V3()).add(v1.set(0, .3, 1)); P.check = true; P.hp = P.max; sfx('power'); this.message('Kayıt noktası'); this.burst(e.r.getWorldPosition(new V3()).add(v1.set(0, 2, 0)), '#ffd34d', 16); } }
    if (c.door) { const k = c.door; if (this.keys >= k.keys && this.coins >= k.coins) { this.keys -= k.keys; sfx('door'); const h = (e.box.max.y - e.box.min.y) * e.r.scale.y + .3; this.tween(e, 'position', [e.r.position.x, e.r.position.y - h, e.r.position.z], 1.1, () => this.destroy(e)); } else this.message([k.keys > this.keys && `${k.keys} anahtar`, k.coins > this.coins && `${k.coins} altın`].filter(Boolean).join(' ve ') + ' gerekiyor'); }
    if (c.goal) { if (this.coins < c.goal.need) this.message(`${c.goal.need - this.coins} altın daha topla`); else { this.burst(e.r.getWorldPosition(new V3()), '#ffd34d', 24); if (c.goal.next === 'next' && this.project.scenes[this.sceneI + 1]) { sfx('win'); this.state = 'wait'; this.ui.classList.add('fade'); setTimeout(() => { if (this.dead) return; this.ui.classList.remove('fade'); this.start(this.sceneI + 1, true); }, 900); } else this.win(); } }
  }
  startTalk(e) { this.talk = { who: e.name, l: e.comps.npc.text.split('\n').filter(s => s.trim()), i: -1 }; this.nextTalk(); }
  nextTalk() { const t = this.talk; if (!t) return; if (++t.i >= t.l.length) { this.talk = null; this.el.talk.hidden = true; this.ui.querySelector('.paper').hidden = true; this.noteSnd?.pause(); return; } sfx('talk'); this.el.talk.hidden = false; this.el.talk.innerHTML = `<b>${esc(t.who)}</b><p>${esc(t.l[t.i])}</p><i>${icon(t.i < t.l.length - 1 ? 'next' : 'close', 18)}</i>`; }
  win() { this.end('win', 'Kazandın!'); } lose() { this.end('lose', 'Oyun bitti'); }
  end(s, title) { if (this.state !== 'play') return; this.state = 'end'; stopMusic(); sfx(s); const best = Math.max(+localStorage.getItem(this.key + ':best') || 0, this.score); localStorage.setItem(this.key + ':best', best); this.panel(title, `<p class="sc">Altın <b>${this.coins}</b> &nbsp; Puan <b>${this.score}</b> &nbsp; En iyi <b>${best}</b></p>`, [[s === 'win' ? 'Yeniden oyna' : 'Tekrar dene', () => this.start(s === 'win' ? 0 : this.sceneI)], ...(this.opts.onExit ? [[this.opts.embedded ? 'Editöre dön' : 'Çıkış', () => this.opts.onExit()]] : [])], s); }

  // ---------- zamanlayıcı, animasyon, kural, kod
  after(s, f, every) { const t = { at: this.t + s, f, every }; this.timers.push(t); return t; }
  tween(e, prop, to, sec, done) { this.tweens = this.tweens.filter(x => !(x.e === e && x.prop === prop)); const cur = e.r[prop]; this.tweens.push({ e, prop, a: prop === 'rotation' ? [cur.x, cur.y, cur.z] : cur.toArray(), b: to, t: 0, sec: Math.max(.01, sec), done }); }
  fire(ev) { for (const e of [...this.ents]) for (const u of e.o.rules) if (u.on === ev) { if (ev === 'coins') { if (u._d || this.coins < (u.arg ?? 10)) continue; u._d = 1; } this.run(e, u); } }
  fireOn(e, ev) { for (const u of e.o.rules) if (u.on === ev) this.run(e, u); }
  run(e, u) { if (u.once && u._o) return; u._o = 1; for (const a of u.do) this.after(+a.wait || 0, () => this.act(e, a)); }
  act(self, a) {
    const e = a.to ? this.ents.find(x => x.id === a.to) : self, n = +a.n || 0, P = this.player; if (!e) return; const v = [+a.x || 0, +a.y || 0, +a.z || 0], sec = a.sec ?? 1;
    switch (a.do) {
      case 'msg': this.message(a.text || ''); break; case 'hide': this.burst(e.r.getWorldPosition(new V3()), '#ffffff', 8); this.setShown(e, false); break; case 'show': this.setShown(e, true); break;
      case 'move': if (e.dyn) e.body.setTranslation(v1.fromArray(v).add(e.r.position), true); else if (e !== P) { e.comps.move = null; this.tween(e, 'position', [e.r.position.x + v[0], e.r.position.y + v[1], e.r.position.z + v[2]], sec); } break;
      case 'turn': this.tween(e, 'rotation', [e.r.rotation.x + v[0] * D, e.r.rotation.y + v[1] * D, e.r.rotation.z + v[2] * D], sec); break; case 'scale': this.tween(e, 'scale', v.map(k => k || 1), sec); break;
      case 'coin': this.addCoins(n || 1, true); break; case 'score': this.score += n || 1; break; case 'hp': if (P) { if (n < 0) this.hurt(-n); else P.hp = Math.min(P.max, P.hp + (n || 1)); } break;
      case 'launch': this.launch(n || 5); sfx('spring'); break; case 'tp': if (P) this.teleport(e.r.getWorldPosition(new V3()).add(v1.set(0, (e.box.max.y) * e.r.scale.y + .1, 0))); break;
      case 'clone': this.clone(e, v1.fromArray(v).add(e.r.position).toArray()); break; case 'sfx': sfx(a.text || 'coin'); break; case 'scene': { const i = this.project.scenes.findIndex(s => s.id === a.text); this.gotoScene(i < 0 ? this.sceneI + 1 : i); break; } case 'win': this.win(); break; case 'lose': this.lose(); break; default: this.hAct(e, a);
    }
  }
  gotoScene(i) { if (this.project.scenes[i]) { this.state = 'wait'; setTimeout(() => !this.dead && this.start(i, true), 50); } else this.win(); }
  clone(e, p) { if (this.ents.length > 1500) { this.error('Kopya', 'çok fazla nesne'); return null; } const o = structuredClone(e.src || e.o); o.id = 'c' + (this.cl = (this.cl || 0) + 1); o.p = p; o.hidden = false; o.parent = null; return this.create(o); }
  create(o) { const r = this.stage.addObject(o); r.updateMatrixWorld(true); this.sc.objects.push(o); const e = this.spawn(o, r); this.bind(e); this.call(e, 'onStart'); return e; }
  compile() { this.gapi = this.gameApi(); for (const e of this.ents) this.bind(e); for (const e of this.ents) for (const u of e.o.rules) if (u.on === 'every') this.after(+u.arg || 1, () => e.alive && this.run(e, u), Math.max(.05, +u.arg || 1)); }
  bind(e) { const s = e.o.script; if (!s?.trim()) return; const names = ['onStart', 'onUpdate', 'onTouch', 'onHit', 'onTap', 'onUse']; try { e.fn = new Function('game', 'self', 'THREE', `${s}\n;return {${names.map(n => `${n}:typeof ${n}==='function'?${n}:null`).join()}}`)(this.gapi, this.api(e), THREE); } catch (x) { this.error(e.name, x); } }
  call(e, f, ...a) { if (e.fn?.[f]) try { e.fn[f](...a); } catch (x) { this.error(e.name + ' ' + f, x); if (f === 'onUpdate') e.fn.onUpdate = null; } }
  api(e) {
    if (!e) return null; if (e.api) return e.api; const G = this; return e.api = {
      get name() { return e.name; }, get position() { return e === G.player ? e.pos : e.r.position; }, get rotation() { return e.r.rotation; }, get scale() { return e.r.scale; }, get alive() { return e.alive; }, get visible() { return e.shown; }, object: e.r, data: {}, get hp() { return e.hp; }, set hp(v) { e.hp = v; },
      show() { G.setShown(e, true); }, hide() { G.setShown(e, false); }, destroy() { G.destroy(e); }, damage(n = 1) { e === G.player ? G.hurt(n) : G.damage(e, n); },
      moveTo(x, y, z, s = 1) { G.tween(e, 'position', [x, y, z], s); }, turnBy(x, y, z, s = 1) { G.act(e, { do: 'turn', x, y, z, sec: s }); }, teleport(x, y, z) { if (e === G.player) G.teleport(new V3(x, y, z)); else if (e.dyn || e.isCar) { e.body.setTranslation({ x, y, z }, true); e.body.setLinvel({ x: 0, y: 0, z: 0 }, true); } else e.r.position.set(x, y, z); },
      lookAt(t) { const p = t.position || t; e.r.rotation.set(0, Math.atan2(p.x - e.r.position.x, p.z - e.r.position.z), 0); }, distanceTo(t) { return e.r.getWorldPosition(new V3()).distanceTo(t.position || t); }, push(x, y, z) { if (e === G.player) { e.push.set(x, 0, z); if (y) e.vel.y = y; } else if (e.dyn || e.isCar) { const m = e.body.mass(); e.body.applyImpulse({ x: x * m, y: y * m, z: z * m }, true); } }, copy(x, y, z) { return G.api(G.clone(e, [x, y, z])); },
      setColor(c) { e.r.traverse(m => { if (m.isMesh && !m.userData.mapSpec && isProp(e.o.type)) { e.o.color = c; m.geometry = propGeometry(e.o.type, c); } }); }, play(n) { (e.anim ||= new Clips(e.r)).play(n); },
    };
  }
  gameApi() {
    const G = this; return {
      get player() { return G.api(G.player); }, get time() { return G.t; }, get coins() { return G.coins; }, set coins(v) { G.coins = v; }, get score() { return G.score; }, set score(v) { G.score = v; }, get keys() { return G.keys; }, set keys(v) { G.keys = v; }, input: { get x() { return G.input.x; }, get y() { return G.input.y; }, down: n => G.input.down.has(n), pressed: n => G.pressedNow.has(n) },
      find: n => G.api(G.ents.find(e => e.name === n)), findAll: n => G.ents.filter(e => e.name === n).map(e => G.api(e)), spawn: (type, x, y, z, ex) => G.api(G.create({ ...makeObject(type, type, ex), p: [x, y, z] })), message: (t, s) => G.message(String(t), s), sound: n => sfx(n), music: n => music(n), addCoins: n => G.addCoins(n, true), launch: h => G.launch(h), hurt: n => G.hurt(n), win: () => G.win(), lose: () => G.lose(), effect: (x, y, z, c = '#ffd34d', n = 12) => G.burst(new V3(x, y, z), c, n), shake: s => { G.shake = s; }, vibrate: ms => G.stage.host.vibrate?.(ms),
      after: (s, f) => G.after(s, () => { try { f(); } catch (x) { G.error('after', x); } }), every: (s, f) => { const t = G.after(s, () => { try { f(); } catch (x) { G.error('every', x); t.every = 0; } }, Math.max(.02, s)); return () => { t.every = 0; t.f = () => { }; }; }, scene: n => G.gotoScene(typeof n === 'number' ? n - 1 : G.project.scenes.findIndex(s => s.name === n)), restart: () => G.gotoScene(G.sceneI), save: (k, v) => localStorage.setItem(G.key + ':d:' + k, JSON.stringify(v)), load: (k, d) => { try { return JSON.parse(localStorage.getItem(G.key + ':d:' + k)) ?? d; } catch { return d; } }, camera: G.stage.camera, scene3d: G.stage.scene, random: (a, b) => a + Math.random() * (b - a),
    };
  }
  burst(p, color, n, s = 1) { const b = this.bur ||= new Burst(this.stage.scene); b.emit(p, color, Math.ceil(n * this.stage.q.parts), s); }

  // ---------- kamera
  camInit() { const e = this.car || this.player; if (!e) return; this.yaw = (e === this.player ? e.face : e.homeR.y) + Math.PI; const fp = e === this.player && e.c.cam === 'first'; this.pitch = fp ? 0 : .32; const cam = this.stage.camera; cam.fov = fp ? 70 : 60; cam.near = fp ? .05 : .1; cam.updateProjectionMatrix(); this.camT = this.focusPt().clone(); this.camD = null; }
  camStep(dt) {
    if (this.scareE && this.scareCam(dt)) return;
    const cam = this.stage.camera, I = this.input, e = this.car || this.player; if (!e) { this.stage.focus.copy(cam.position); return; } const c = this.car ? { cam: 'third', dist: e.comps.car.dist } : e.c, s = this.car ? e.s : e.homeS.y, p = this.focusPt(), mode = c.cam; if (this.state === 'play') { this.yaw -= I.lookX; this.pitch = clamp(this.pitch + I.lookY, mode === 'first' ? -1.4 : -.35, 1.35); }
    if (I.lookX || I.lookY) this.camFree = 1.6; else this.camFree -= dt; if (this.car) { const f = v1.set(0, 0, 1).applyQuaternion(e.r.quaternion); if (this.camFree < 0 && Math.abs(e.spd) > 1) this.yaw = angDamp(this.yaw, Math.atan2(f.x, f.z) + Math.PI, 2.6, dt); } else if (mode === 'third' && this.camFree < 0 && Math.abs(I.x) > .1) this.yaw -= I.x * dt * .9;
    const T = this.camT; T.x = damp(T.x, p.x, 18, dt); T.z = damp(T.z, p.z, 18, dt); T.y = damp(T.y, p.y, this.car || e.swim || !e.ground && e.vel?.y > -9 ? 5 : 11, dt); this.shake = Math.max(0, this.shake - dt); const sh = this.shake * .35, jx = Math.sin(this.t * 71) * sh, jy = Math.cos(this.t * 93) * sh; const look = v2.set(T.x + jx, T.y + (mode === 'first' ? 1.25 : 1.15) * s + jy, T.z);
    if (mode === 'first') { const P = this.player; this.sCam(look, s, dt); P.eye = damp(P.eye || 1.25, (P.crouch ? .58 : 1.25) - Math.min(.85, P.sink || 0), 12, dt); look.y += (P.eye - 1.25) * s + Math.abs(Math.sin(P.bob || 0)) * .035 * (this.sway ?? 1) * (P.ground ? 1 : 0); if (P.hid) { P.hid.r.getWorldPosition(look); look.y += 1.5 * P.hid.homeS.y; look.addScaledVector(v1.set(0, 0, .47).applyQuaternion(P.hid.r.quaternion), 1); } cam.position.copy(look); cam.rotation.set(-this.pitch, this.yaw, 0, 'YXZ'); this.yaw %= Math.PI * 2; }
    else { const cp = Math.cos(this.pitch), d = mode === 'side' ? v1.set(0, .22, 1).normalize() : mode === 'top' ? v1.set(0, 1, .62).normalize() : v1.set(Math.sin(this.yaw) * cp, Math.sin(this.pitch), Math.cos(this.yaw) * cp); const sk = mode === 'third' ? this.sCam(look, s, dt) : 1; let L = c.dist * sk * (mode === 'side' ? 1.4 : mode === 'top' ? 1.9 : 1) * Math.max(1, s * .8); const dir = d.clone(); if (mode === 'third') { const h = this.ray(look, dir, L + .3, e); if (h) L = Math.max(sk < .1 ? .05 : .6, h.t - .3); } this.camD = this.camD == null || L < this.camD ? L : damp(this.camD, L, 4, dt); cam.position.copy(look).addScaledVector(dir, this.camD); const wl = this.player?.swim && !this.car ? this.player.W?.y : this.sc.env.water ? this.sc.env.waterY : null; if (wl != null && !this.sc.env.under && cam.position.y < wl + .25 && p.y + s > wl) cam.position.y = wl + .25; cam.lookAt(look); }
    const pw = this.ponds?.length ? this.waterAt(cam.position) : null; this.stage.pool = pw?.pond ? pw.y : null; this.stage.focus.copy(p); this.stage.grassAt = p;
  }

  // ---------- ana döngü
  frame(now) {
    const raw = this.last ? (now - this.last) / 1000 : 1 / 60; this.last = now; const dt = Math.min(raw, .1); this.measure(raw);
    if (this.state === 'play' || this.state === 'end' || this.state === 'wait') { this.input.poll(dt); if (this.state !== 'play') { this.input.x = this.input.y = 0; this.input.pressed.clear(); } this.update(dt); this.input.endFrame(); }
    if (this.state !== 'load') this.stage.render(this.state === 'pause' ? 0 : dt);
  }
  update(dt) {
    const I = this.input, n = Math.max(1, Math.ceil(dt / (1 / 28))), h = dt / n, btn = []; this.useE = null; this.useD = 9;
    if (this.talk && (I.pressed.has('use') || I.pressed.has('jump') || I.pressed.has('attack') || I.pressed.has('handL'))) { this.nextTalk(); I.pressed.clear(); }
    this.pressedNow = new Set(I.pressed);
    for (let i = 0; i < n && this.world; i++) {
      this.t += h; for (const t of [...this.timers]) if (this.t >= t.at) { if (t.every) t.at += t.every; else this.timers.splice(this.timers.indexOf(t), 1); t.f(); }
      for (const w of [...this.tweens]) { w.t = Math.min(1, w.t + h / w.sec); const k = w.t * w.t * (3 - 2 * w.t); w.e.r[w.prop].set(...w.a.map((a, j) => a + (w.b[j] - a) * k)); if (w.t >= 1) { this.tweens.splice(this.tweens.indexOf(w), 1); w.done?.(); } }
      for (const e of [...this.ents]) if (!e.still && e.alive && e.shown) { if (e.moving && e.body) e.prevM.copy(e.r.matrixWorld); this.compsPre(e, h); if (e.fn?.onUpdate && this.state === 'play') this.call(e, 'onUpdate', h); if (e.vc) this.carStep(e, h); }
      this.stage.root.updateMatrixWorld();
      for (const e of this.ents) if (e.moving && e.body && !e.dyn && e.shown) { e.r.matrixWorld.decompose(v1, q1, v2); e.body.setNextKinematicTranslation(v1); e.body.setNextKinematicRotation(q1); }
      this.world.timestep = h; this.world.step(); if (this.player) this.playerStep(h); /* zemin önce hareket eder, oyuncu sonra */ this.pressedNow = new Set();
      for (const e of this.ents) if (e.dyn && e.body) { const t = e.body.translation(), q = e.body.rotation(); e.r.position.set(t.x, t.y, t.z); e.r.quaternion.set(q.x, q.y, q.z, q.w); if (t.y < this.sc.env.killY - 20) this.destroy(e); } else if (e.vc) this.carSync(e, h);
      if (this.state === 'play') for (const e of [...this.ents]) if (!e.still && e.alive && e !== this.player && this.state === 'play') this.compsTouch(e);
    }
    if (!this.world) return; for (const e of this.ents) { e.r.userData.mixer?.update(dt); if (e.anim) e.anim.tick(); } for (const p of this.parts) p.update(dt); this.bur?.update(dt); this.bubs?.update(dt); this.rip?.update(dt);
    if (I.tap && this.ents.some(e => e.fn?.onTap)) { const c = this.stage.r.domElement.getBoundingClientRect(); RC.setFromCamera(new THREE.Vector2((I.tap.x - c.left) / c.width * 2 - 1, 1 - (I.tap.y - c.top) / c.height * 2), this.stage.camera); const h = RC.intersectObject(this.stage.root, true)[0]; let o = h?.object; while (o && !o.userData.e) o = o.parent; if (o) this.call(o.userData.e, 'onTap'); }
    const P = this.player; this.hInput(); let act = null; if (this.car) { btn.push(['gas', 'jump', 'jump'], ['brake', 'jump', 'down']); if (P) act = 'exit'; btn.push(['jump', 'rotate', 'attack']); } else if (P) { if (P.c.jump > 0) btn.push(['jump', 'jump']); if (P.swim) btn.push(['dive', 'jump', 'down']); else if (P.c.attack) btn.push(['attack', 'fist']); const cr = this.ents.find(e => e.vc && e.r.position.distanceTo(P.pos) < 3.2 * e.s); if (cr) act = cr; else if (this.useE && !this.talk) act = this.useE; }
    if (P?.hid) { btn.length = 0; act = P.hid; } if (!this.car) this.hButtons(btn); if (!this.car) this.sButtons(btn); if (act) btn.push(['use', act === 'exit' ? 'back' : act.vc ? 'car' : act.comps.npc ? 'chat' : 'hand', P?.sh && !this.car && (this.gun || P.sh.build) ? 's-use' : undefined]); I.setButtons(btn);
    if (act && I.pressed.has('use')) { if (act === 'exit') this.exitCar(); else if (act.vc) this.enterCar(act); else if (act.comps.npc) this.startTalk(act); else if (act.r && !this.talk) this.hUse(act); if (act.r) { this.fireOn(act, 'use'); this.call(act, 'onUse'); } }
    this.camStep(dt); this.hStep(dt); this.sStep(dt); this.hud();
  }
  // otomatik kalite: önce çözünürlük, sonra seviye düşer; bolca pay varsa yükselir
  measure(raw) {
    if (raw > .5) return; this.fpsT += raw; this.fpsN++; if (this.fpsT < 1) return; const f = this.fpsN / this.fpsT; this.fpsNow = f; this.fpsT = this.fpsN = 0; this.el.fps.textContent = this.set.fps ? `${Math.round(f)} FPS · ${QUALITY[this.stage.level].label}` : ''; if (this.quality !== 'auto' || this.state !== 'play' || this.t < this.settle) return;
    const st = this.stage, i = LEVELS.indexOf(this.autoLevel); if (f < 42) { this.fast = 0; if (++this.slow >= 2) { this.slow = 0; this.noUp = true; if (st.scaleK > .75) { st.scaleK -= .15; st.resize(); } else if (i > 0) { this.autoLevel = LEVELS[i - 1]; this.applyQuality(); this.refreshVisuals(); } } } else { this.slow = 0; if (f > 57 && !this.noUp && i < 3 && ++this.fast >= 6) { this.fast = 0; this.autoLevel = LEVELS[i + 1]; this.applyQuality(); this.refreshVisuals(); } }
  }
  hide() { if (this.state === 'play') this.pause(); suspend(); this.ents.forEach(e => e.snd?.pause()); } resume() { resume(); this.ents.forEach(e => e.snd?.play().catch(() => { })); }
  dispose() { this.dead = true; this.stage.camera.fov = 60; this.stage.camera.near = .1; this.stage.camera.updateProjectionMatrix(); this.ui.classList.remove('black', 'hid', 'boo'); clearTimeout(this.tt); this.stage.playing = false; this.freeWorld(); this.bur?.dispose(); this.rip?.dispose(); this.bubs?.dispose(); this.input.dispose(); removeEventListener('keydown', this.escH); this.stage.grassAt = null; this.ui.innerHTML = ''; }
}
Object.defineProperties(Game.prototype, Object.getOwnPropertyDescriptors(Shooter)); Object.assign(Game.prototype, Water, Horror, { clips: r => new Clips(r) });
// doğa nesnelerinde ucuz çarpışma: gövde silindiri ya da dış kabuk
const TRUNK = { tree: [.27, 3.6], pine: [.3, 4.4], palm: [.18, 3.5], lamp: [.12, 2.9], cactus: [.3, 1.9], birch: [.15, 3.2], cherry: [.24, 2], appletree: [.26, 3], orangetree: [.2, 2.4], willow: [.32, 3], poplar: [.4, 4], maple: [.26, 3.2], baobab: [.8, 3.8], acacia: [.2, 2.6], deadtree: [.24, 2.6], bamboo: [.42, 3], snowpine: [.3, 4.4], xmastree: [.3, 4], lollipop: [.12, 3], cottontree: [.16, 3], crystaltree: [.22, 3], alientree: [.22, 2.8], streetlight: [.1, 3.6], trafficlight: [.1, 3.2], stopsign: [.08, 2], torch: [.09, 1.5], scarecrow: [.25, 2.1], balloon: [.05, .5] }, HULL = new Set(['rock', 'cliff', 'barrel', 'sphere', 'dome', 'capsule', 'cone', 'boulder', 'pumpkin', 'jacko', 'snowman', 'stump', 'bomb', 'hay', 'crystal', 'iceberg', 'chest', 'gift', 'mailbox', 'hydrant', 'trash', 'pot', 'cone_t', 'tombstone', 'cupcake', 'icecream', 'watermelon', 'target', 'cake']);
// ayrıntılı dış modellerin çarpışma şeklini sadeleştirir: yakın köşeleri birleştirir
function simplify(p, idx) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < p.length; i++) { lo[i % 3] = Math.min(lo[i % 3], p[i]); hi[i % 3] = Math.max(hi[i % 3], p[i]); } const st = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 26 || 1, M = new Map(), sum = [], n = [], map = new Uint32Array(p.length / 3);
  for (let i = 0; i < map.length; i++) { const k = [0, 1, 2].map(j => Math.round((p[i * 3 + j] - lo[j]) / st)).join(); let q = M.get(k); if (q === undefined) { M.set(k, q = n.length); n.push(0); sum.push(0, 0, 0); } n[q]++; for (let j = 0; j < 3; j++) sum[q * 3 + j] += p[i * 3 + j]; map[i] = q; }
  const seen = new Set(), out = []; for (let i = 0; i < idx.length; i += 3) { const t = [map[idx[i]], map[idx[i + 1]], map[idx[i + 2]]]; if (t[0] === t[1] || t[1] === t[2] || t[0] === t[2]) continue; const k = [...t].sort((a, b) => a - b).join(); if (seen.has(k)) continue; seen.add(k); out.push(...t); } if (!out.length) return [p, idx]; return [Float32Array.from(sum, (v, i) => v / n[i / 3 | 0]), out];
}
export const autoStart = () => 'medium'; // otomatik kalite Orta'dan başlar
// sıfır alanlı üçgenler fizik motorunu çökertir (küre kutupları gibi)
// eşyanın her parçası ayrı ve sade bir çarpışma şekli olur; boru, kemer gibi içi boş parçalar üçgen kalır
function compound(kind, s, C) {
  const out = [], P = [], I = [], S = new THREE.Matrix4().makeScale(s.x, s.y, s.z), M = new THREE.Matrix4(), inv = new THREE.Matrix4(), x = new V3(), y = new V3(), z = new V3(), v = new V3();
  for (const g of solidParts(kind)) { const { src: [t, p], m } = g.userData; M.multiplyMatrices(S, m); M.extractBasis(x, y, z); const a = x.length(), b = y.length(), c = z.length(), sq = Math.abs(x.dot(y)) + Math.abs(y.dot(z)) + Math.abs(x.dot(z)) < 1e-3 * (a * b + b * c); inv.copy(S).multiply(m); const at = d => { inv.makeBasis(x.divideScalar(a), y.divideScalar(b), z.divideScalar(c)); if (inv.determinant() < 0) inv.makeBasis(x.negate(), y, z); const q = new THREE.Quaternion().setFromRotationMatrix(inv); v.setFromMatrixPosition(M); return d.setTranslation(v.x, v.y, v.z).setRotation(q); }, big = Math.min(a, b, c) > 1e-4;
    if (big && sq && t === 'BoxGeometry') { out.push(at(C.cuboid(p.width * a / 2, p.height * b / 2, p.depth * c / 2))); continue; }
    if (big && sq && t === 'CylinderGeometry' && Math.abs(a - c) < .02 * a && Math.abs(p.radiusTop - p.radiusBottom) < .15 * p.radiusBottom) { out.push(at(C.cylinder(p.height * b / 2, (p.radiusTop + p.radiusBottom) / 2 * a))); continue; }
    if (big && sq && t === 'CapsuleGeometry' && Math.abs(a - c) < .02 * a && Math.abs(a - b) < .1 * a) { out.push(at(C.capsule((p.height ?? p.length) * b / 2, p.radius * a))); continue; }
    const A = g.attributes.position, pts = new Float32Array(A.count * 3); for (let i = 0; i < A.count; i++) { v.fromBufferAttribute(A, i).applyMatrix4(S); v.toArray(pts, i * 3); }
    if (!['LatheGeometry', 'TorusGeometry', 'ExtrudeGeometry', 'TubeGeometry', 'CircleGeometry', 'PlaneGeometry', 'ShapeGeometry', 'RingGeometry', 'BufferGeometry'].includes(t)) { const h = C.convexHull(pts); if (h) { out.push(h); continue; } }
    const n = P.length / 3; for (const q of pts) P.push(q); for (const i of g.index.array) I.push(i + n);
  }
  if (I.length) { const f = new Float32Array(P); out.push(C.trimesh(f, solidTris(f, I))); } return out;
}
function solidTris(p, idx) {
  const out = [], a = new V3(), b = new V3(), c = new V3(); for (let i = 0; i < idx.length; i += 3) { a.fromArray(p, idx[i] * 3); b.fromArray(p, idx[i + 1] * 3).sub(a); c.fromArray(p, idx[i + 2] * 3).sub(a); if (b.cross(c).lengthSq() > 1e-12) out.push(idx[i], idx[i + 1], idx[i + 2]); }
  return new Uint32Array(out.length ? out : idx);
}
let BLOB; const BLOBG = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), UP = new V3(0, 1, 0), RC = new THREE.Raycaster();

// dışarıdan alınan modellerin animasyonlarını duruma göre seçer
class Clips {
  constructor(r) { this.r = r; this.m = r.userData.mixer; this.c = r.userData.clips || []; this.cur = r.userData.act; }
  find(re) { return this.c.find(a => re.test(a.name)); }
  set(st, sp) { if (!this.m) return; const c = { idle: this.find(/idle|stand/i), run: (sp < .5 && this.find(/walk/i)) || this.find(/run/i) || this.find(/walk|move/i), jump: this.find(/jump/i), fall: this.find(/fall|jump/i), swim: this.find(/swim/i) || this.find(/run|walk/i), attack: this.find(/attack|punch|hit|slash/i) }[st] || this.find(/idle/i) || this.c[0]; if (c) this.to(c); }
  play(n) { const c = this.c.find(a => a.name === n); if (c) this.to(c); }
  to(c) { const a = this.m.clipAction(c); if (a === this.cur) return; a.reset().fadeIn(.15).play(); this.cur?.fadeOut(.15); this.cur = a; }
  tick() { }
}
// kısa süreli patlama parçacıkları
class Burst {
  constructor(scene, up) { this.up = up; this.N = up ? 60 : 240; this.i = 0; this.m = new THREE.InstancedMesh(new THREE.SphereGeometry(.09, 7, 5), new THREE.MeshBasicMaterial(), this.N); this.m.frustumCulled = false; this.m.count = this.N; this.p = Array.from({ length: this.N }, () => ({ l: 0, p: new V3(), v: new V3(), s: 1 })); const z = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < this.N; i++) { this.m.setMatrixAt(i, z); this.m.setColorAt(i, WHITE); } scene.add(this.m); }
  emit(p, c, n, s) { const C = new THREE.Color(c); for (let k = 0; k < n; k++) { const q = this.p[this.i], a = Math.random() * 6.28, v = (1.5 + Math.random() * 3) * s; q.l = q.L = .35 + Math.random() * .35; q.p.copy(p); q.v.set(Math.cos(a) * v, (1 + Math.random() * 4) * s, Math.sin(a) * v); q.s = .6 + Math.random(); this.m.setColorAt(this.i, C); this.i = (this.i + 1) % this.N; } this.m.instanceColor.needsUpdate = true; }
  update(dt) { let any = false; for (let i = 0; i < this.N; i++) { const q = this.p[i]; if (q.l <= 0) continue; any = true; q.l -= dt; if (this.up) q.v.y = 1.4; else q.v.y -= 9 * dt; q.p.addScaledVector(q.v, dt); const s = Math.max(0, q.l / q.L) * q.s; this.m.setMatrixAt(i, m1.makeScale(s, s, s).setPosition(q.p)); } this.m.visible = any; if (any) this.m.instanceMatrix.needsUpdate = true; }
  dispose() { this.m.removeFromParent(); this.m.geometry.dispose(); this.m.dispose(); }
}
// su yüzeyinde büyüyüp sönen halkalar
class Ripples {
  constructor(scene) { this.N = 24; this.i = 0; this.m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: ringTex(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide }), this.N); this.m.frustumCulled = false; this.m.renderOrder = 3; this.p = Array.from({ length: this.N }, () => ({ l: 0 })); const z = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < this.N; i++) { this.m.setMatrixAt(i, z); this.m.setColorAt(i, WHITE); } scene.add(this.m); }
  add(x, y, z, s) { Object.assign(this.p[this.i], { l: 1, x, y: y + .03, z, s }); this.i = (this.i + 1) % this.N; }
  update(dt) { let any = false; for (let i = 0; i < this.N; i++) { const q = this.p[i]; if (q.l <= 0) continue; any = true; q.l = Math.max(0, q.l - dt * .8); const k = q.l ? (.5 + (1 - q.l) * 2.4) * q.s : 0; this.m.setMatrixAt(i, m1.makeScale(k, 1, k).setPosition(q.x, q.y, q.z)); this.m.setColorAt(i, RC0.setScalar(q.l * q.l * .55)); } this.m.visible = any; if (any) this.m.instanceMatrix.needsUpdate = this.m.instanceColor.needsUpdate = true; }
  dispose() { this.m.removeFromParent(); this.m.geometry.dispose(); this.m.material.map.dispose(); this.m.material.dispose(); this.m.dispose(); }
}
const ringTex = () => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); for (const [a, b] of [[0, 0], [.42, 0], [.56, .28], [.62, .02], [.78, .05], [.88, .8], [.93, .25], [1, 0]]) g.addColorStop(a, `rgba(255,255,255,${b})`); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); };
const RC0 = new THREE.Color(), WHITE = new THREE.Color('#fff'); let DOT;
const PK = { fire: ['#ffb02e', '#ff4a1c', 26, .8, 1.7, .42, 1], smoke: ['#9a9a9a', '#4a4a4a', 12, 2.2, 1.1, .8, 0], spark: ['#fff3a8', '#ffc52e', 16, 1.1, .5, .13, 1], snow: ['#ffffff', '#ffffff', 60, 5, -1.6, .11, 0], bubble: ['#d8f5ff', '#9fdcff', 10, 1.8, .9, .16, 0], leaf: ['#8fc94c', '#d99a3c', 8, 4, -.9, .17, 0] };
export class Parts {
  constructor(g, e, c) {
    DOT ||= (() => { const k = document.createElement('canvas'); k.width = k.height = 32; const x = k.getContext('2d'), r = x.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, '#fff'); r.addColorStop(.45, 'rgba(255,255,255,.75)'); r.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = r; x.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(k); })();
    this.g = g; this.e = e; this.c = c; const k = this.k = PK[c.kind] || PK.fire, n = this.n = Math.min(500, Math.ceil(k[2] * k[3] * c.rate * g.stage.q.parts)); this.p = Array.from({ length: n }, () => { const q = { s: Math.random() }; this.reset(q); q.t = Math.random() * k[3]; return q; }); this.b = new THREE.BufferGeometry(); this.b.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); this.b.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 4), 4)); this.o = new THREE.Points(this.b, new THREE.PointsMaterial({ size: k[5] * c.size, map: DOT, vertexColors: true, transparent: true, depthWrite: false, blending: k[6] ? THREE.AdditiveBlending : THREE.NormalBlending })); this.o.frustumCulled = false; this.o.raycast = () => { }; this.a = new THREE.Color(k[0]); this.z = new THREE.Color(k[1]); (g.partRoot || g.stage.scene).add(this.o);
  }
  reset(q) { const a = this.c.area, y = this.c.kind === 'snow' || this.c.kind === 'leaf' ? 7 : 0; q.x = (Math.random() - .5) * 2 * a; q.z = (Math.random() - .5) * 2 * a; q.y = y; q.t = 0; }
  update(dt) { const k = this.k, P = this.b.attributes.position.array, C = this.b.attributes.color.array, w = this.e.r.getWorldPosition(v1); this.o.visible = this.e.alive !== false && this.e.shown !== false; for (let i = 0; i < this.n; i++) { const q = this.p[i]; q.t += dt; if (q.t > k[3]) this.reset(q); const u = q.t / k[3], s = Math.sin(q.t * 3 + q.s * 20) * .15; P[i * 3] = w.x + q.x * (k[4] > 1.5 ? 1 - u * .7 : 1) + s; P[i * 3 + 1] = w.y + q.y + q.t * k[4] * (.7 + q.s * .6); P[i * 3 + 2] = w.z + q.z * (k[4] > 1.5 ? 1 - u * .7 : 1) + s * .7; C[i * 4] = this.a.r + (this.z.r - this.a.r) * u; C[i * 4 + 1] = this.a.g + (this.z.g - this.a.g) * u; C[i * 4 + 2] = this.a.b + (this.z.b - this.a.b) * u; C[i * 4 + 3] = Math.min(1, u * 8) * (1 - u) * (k[6] ? 1 : .8); } this.b.attributes.position.needsUpdate = this.b.attributes.color.needsUpdate = true; }
  dispose() { this.o.removeFromParent(); this.b.dispose(); this.o.material.dispose(); }
}
