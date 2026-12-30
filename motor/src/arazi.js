// Şekillendirilebilir arazi: yükseklik ızgarası, fırçalar ve çarpışma.
import * as THREE from 'three';
import { doku, mal } from './parca.js';
export const AN = 49, AY = (AN - 1) / 2; // 49x49 nokta, ölçek 1 iken 48x48 metre
export const BOYALAR = { 0: ['Çim', '#6cc24a'], 1: ['Toprak', '#a8744a'], 2: ['Kum', '#ecd08a'], 3: ['Taş', '#9aa3b0'], 4: ['Kar', '#f7fbff'], 5: ['Gri', '#8b9098'] };
export const araziVeri = (b = '5') => ({ h: Array(AN * AN).fill(0), b: b.repeat(AN * AN) });
export function araziDuzelt(a) {
  return { h: Array.from({ length: AN * AN }, (_, i) => (Number.isFinite(a?.h?.[i]) ? Math.max(-3000, Math.min(6000, a.h[i])) : 0)), b: typeof a?.b === 'string' && a.b.length === AN * AN && /^[0-5]+$/.test(a.b) ? a.b : '5'.repeat(AN * AN) };
}
const renkler = Object.values(BOYALAR).map(x => new THREE.Color(x[1]));
export function araziYap(o) {
  const g = new THREE.Group(), geo = new THREE.BufferGeometry(), p = new Float32Array(AN * AN * 3), uv = new Float32Array(AN * AN * 2), ix = [];
  for (let z = 0; z < AN; z++) for (let x = 0; x < AN; x++) { const i = z * AN + x; p[i * 3] = x - AY; p[i * 3 + 2] = z - AY; uv[i * 2] = x / 2; uv[i * 2 + 1] = z / 2; if (x < AN - 1 && z < AN - 1) ix.push(i, i + AN, i + 1, i + 1, i + AN, i + AN + 1); }
  geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(AN * AN * 3), 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(ix);
  const m = new THREE.Mesh(geo, mal('#ffffff', 'arazi', { vertexColors: true })); m.receiveShadow = m.castShadow = true; m.name = 'arazi'; g.add(m);
  araziGuncelle(g, o);
  // yan duvarlar
  const h = o.arazi.h, alt = Math.min(...h) / 100 - 3, v = [], kenar = [];
  for (let i = 0; i < AN - 1; i++) kenar.push([i + 1, i], [(AN - 1) * AN + i, (AN - 1) * AN + i + 1], [i * AN, (i + 1) * AN], [(i + 1) * AN + AN - 1, i * AN + AN - 1]);
  for (const [a, b] of kenar) { const n = i => [i % AN - AY, h[i] / 100, Math.floor(i / AN) - AY], A = n(a), B = n(b), C = [B[0], alt, B[2]], D = [A[0], alt, A[2]]; v.push(...A, ...D, ...B, ...B, ...D, ...C); }
  const yg = new THREE.BufferGeometry(); yg.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); yg.computeVertexNormals();
  g.add(new THREE.Mesh(yg, mal(/^5+$/.test(o.arazi.b) ? '#74797f' : '#a8744a')));
  return g;
}
export function araziGuncelle(g, o) {
  const m = g.getObjectByName('arazi'), p = m.geometry.attributes.position, c = m.geometry.attributes.color, { h, b } = o.arazi;
  for (let i = 0; i < h.length; i++) { p.setY(i, h[i] / 100); const r = renkler[+b[i]]; c.setXYZ(i, r.r, r.g, r.b); }
  p.needsUpdate = c.needsUpdate = true; m.geometry.computeVertexNormals(); m.geometry.computeBoundingSphere(); m.geometry.computeBoundingBox();
}
/** Fırça: x,z arazinin kendi uzayında. */
export function firca(o, tur, x, z, r, guc, boya) {
  const { h } = o.arazi, b = tur === 'boya' ? [...o.arazi.b] : null, cx = x + AY, cz = z + AY;
  const mi = Math.round(cz) * AN + Math.round(cx), hedef = h[Math.max(0, Math.min(h.length - 1, mi))], eski = tur === 'yumusat' ? h.slice() : h;
  for (let j = Math.max(0, Math.ceil(cz - r)); j <= Math.min(AN - 1, cz + r); j++) for (let i = Math.max(0, Math.ceil(cx - r)); i <= Math.min(AN - 1, cx + r); i++) {
    const u = Math.hypot(i - cx, j - cz) / r; if (u > 1) continue;
    const k = j * AN + i, f = (1 + Math.cos(u * Math.PI)) / 2;
    if (tur === 'boya') b[k] = boya;
    else if (tur === 'yukselt') h[k] = Math.round(Math.min(6000, h[k] + guc * f * 100));
    else if (tur === 'alcalt') h[k] = Math.round(Math.max(-3000, h[k] - guc * f * 100));
    else if (tur === 'duzle') h[k] = Math.round(h[k] + (hedef - h[k]) * Math.min(1, f * guc * 3));
    else if (tur === 'yumusat') { let t = 0, n = 0; for (const [a, c] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = i + a, w = j + c; if (q >= 0 && w >= 0 && q < AN && w < AN) { t += eski[w * AN + q]; n++; } } h[k] = Math.round(h[k] + (t / n - h[k]) * f); }
  }
  if (b) o.arazi.b = b.join('');
}
/** Yerel (ölçeksiz) noktanın altındaki yükseklik ve eğim; dışarıdaysa null. Ekrandaki üçgenlerle aynıdır. */
export function yukseklik(o, x, z) {
  const cx = x + AY, cz = z + AY;
  if (cx < 0 || cz < 0 || cx > AN - 1 || cz > AN - 1) return null;
  const i = Math.min(AN - 2, Math.floor(cx)), j = Math.min(AN - 2, Math.floor(cz)), u = cx - i, v = cz - j, h = o.arazi.h, k = j * AN + i;
  const a = h[k] / 100, b = h[k + 1] / 100, c = h[k + AN] / 100, d = h[k + AN + 1] / 100;
  return u + v <= 1 ? { y: a + (b - a) * u + (c - a) * v, dx: b - a, dz: c - a } : { y: d + (c - d) * (1 - u) + (b - d) * (1 - v), dx: d - c, dz: d - b };
}
