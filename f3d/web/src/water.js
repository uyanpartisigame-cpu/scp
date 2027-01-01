// Yüzülebilen sular: havuz ve göller araziyi kazar, deniz dibi haritanın dışında da sürer, hiçbir suda boşluğa düşülmez.
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { unpackTerrain, packTerrain, terrainHeight, PAINT_RGB } from './stage.js';
const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, V = new THREE.Vector3(), I = new THREE.Matrix4();
const FLOATS = new Set(['boat', 'sailboat', 'iceberg', 'duck', 'pond', 'terrain', 'map', 'light', 'cloud', 'zone', 'empty']);
// oyunun kendi kopyasında suyun altındaki araziyi çukurlaştırır (kayıtlı sahne değişmez)
export function carvePonds(sc) {
  const T = sc.objects.find(o => o.type === 'terrain'), ponds = sc.objects.filter(o => o.type === 'pond' && !o.parent && !o.hidden); if (!T || !ponds.length) return; const t = unpackTerrain(T.terrain), old = { ...t, h: t.h.slice() }, st = t.size / (t.n - 1);
  for (const q of ponds) { const a = (q.r[1] || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), hx = Math.abs(q.s[0]) / 2, hz = Math.abs(q.s[2]) / 2, D = Math.max(1, q.depth || 3), rim = Math.max(st * 1.1, Math.min(D * .9, Math.min(hx, hz) * .6)), y = q.p[1] - T.p[1], R = Math.hypot(hx, hz), px = q.p[0] - T.p[0], pz = q.p[2] - T.p[2];
    const lo = v => Math.max(0, Math.floor((v - R + t.size / 2) / st)), hi = v => Math.min(t.n - 1, Math.ceil((v + R + t.size / 2) / st));
    for (let j = lo(pz); j <= hi(pz); j++) for (let i = lo(px); i <= hi(px); i++) { const dx = i * st - t.size / 2 - px, dz = j * st - t.size / 2 - pz, e = Math.min(hx - Math.abs(dx * c - dz * s), hz - Math.abs(dx * s + dz * c)); if (e <= 0) continue; const k = j * t.n + i, h = t.h[k]; if (h > y + 2.5 || h < y - D) continue; t.h[k] = Math.min(h, y - .06 - (D - .06) * ss(0, rim, e)); if (e > st * .5) t.c[k] = 3; } }
  T.terrain = packTerrain(t); for (const o of sc.objects) { if (o.parent || FLOATS.has(o.type) || o.comps.player || o.comps.roam || o.comps.car || o.comps.move || o.comps.bob) continue; const x = o.p[0] - T.p[0], z = o.p[2] - T.p[2], a = terrainHeight(old, x, z), b = terrainHeight(t, x, z); if (a != null && a - b > .3 && Math.abs(o.p[1] - T.p[1] - a) < 1) o.p[1] += b - a; }
}
// arazinin kenarından dışarı uzanan deniz dibi
function seabed(t, wy) {
  const n = t.n, E = []; for (let i = 0; i < n - 1; i++) E.push([i, 0]); for (let j = 0; j < n - 1; j++) E.push([n - 1, j]); for (let i = n - 1; i > 0; i--) E.push([i, n - 1]); for (let j = n - 1; j > 0; j--) E.push([0, j]);
  const pos = [], col = [], uv = [], idx = [], H = t.size / 2, rings = [[1, 0], [1 + 9 / H, 1], [1 + 500 / H, 1]], m = E.length; for (const [k, d] of rings) for (const [i, j] of E) { const h = t.h[j * n + i], x = (i / (n - 1) - .5) * t.size * k, z = (j / (n - 1) - .5) * t.size * k; pos.push(x, d ? Math.min(h, wy - 4) : h, z); uv.push(x / 4, z / 4); const c = PAINT_RGB[d ? 3 : t.c[j * n + i]] || PAINT_RGB[3]; col.push(c.r, c.g, c.b); }
  for (let r = 0; r < 2; r++) for (let i = 0; i < m; i++) { const a = r * m + i, b = r * m + (i + 1) % m; idx.push(a, b, a + m, b, b + m, a + m); }
  const g = new THREE.BufferGeometry(); g.setIndex(idx); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}
export const Water = {
  waterInit() {
    const env = this.sc.env, st = this.stage; if (env.water) { env.killY = Math.min(env.killY, env.waterY - 80); const e = this.ents.find(e => e.o.type === 'terrain' && e.shown); this.ground = e; if (e) { const g = seabed(e.r.userData.t, env.waterY - e.r.position.y), m = new THREE.Mesh(g, st.terrainMat()); m.position.copy(e.r.position); m.userData.own = true; m.userData.spec = { type: 'terrain' }; m.receiveShadow = true; st.root.add(m); this.world.createCollider(RAPIER.ColliderDesc.trimesh(g.attributes.position.array, new Uint32Array(g.index.array)).setTranslation(m.position.x, m.position.y, m.position.z)); } }
    this.ponds = this.ents.filter(e => e.o.type === 'pond').map(e => ({ e, max: e.o.depth || 3, depth: null }));
  },
  // suyun gerçek derinliği: dibe bakan ışınların en uzunu; dip yoksa ayarlanan derinlik
  pondDepth(q) { let d = 0; for (const x of [-.3, 0, .3]) for (const z of [-.3, 0, .3]) { const h = this.ray(V.set(x, 0, z).applyMatrix4(q.e.r.matrixWorld).setY(q.y + .04), { x: 0, y: -1, z: 0 }, q.max + 1, q.e); if (!h) return q.max; d = Math.max(d, h.t - .04); } return d; },
  // noktadaki su: { y: yüzey, bed: en alt sınır, depth }
  waterAt(p) {
    const env = this.sc.env; let W = env.water && p.y < env.waterY + 1 ? { y: env.waterY, bed: env.waterY - (this.ground ? 60 : 25), depth: 60 } : null;
    for (const q of this.ponds || []) { if (!q.e.alive || !q.e.shown) continue; const M = q.e.r.matrixWorld; q.y = M.elements[13]; if (p.y > q.y + 1 || p.y < q.y - q.max - .8) continue; V.set(p.x, q.y, p.z).applyMatrix4(I.copy(M).invert()); if (Math.abs(V.x) > .5 || Math.abs(V.z) > .5) continue; q.depth ??= this.pondDepth(q); if (p.y > q.y - q.depth - .8 && (!W || q.y > W.y)) W = { y: q.y, bed: q.y - q.depth, depth: q.depth, pond: true }; } return W;
  },
};
