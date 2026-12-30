// Ortak malzeme, doku ve geometri parçaları.
import * as THREE from 'three';
let tohum = 7;
const rast = () => (tohum = (tohum * 16807) % 2147483647) / 2147483647;
const dokuBellek = {};
export function doku(ad) {
  if (dokuBellek[ad]) return dokuBellek[ad];
  const N = 128, c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d');
  tohum = 7; g.fillStyle = '#fff'; g.fillRect(0, 0, N, N);
  const leke = (n, r, koyu, a) => {
    for (let i = 0; i < n; i++) {
      const x = rast() * N, y = rast() * N, q = r * (0.5 + rast());
      g.fillStyle = `rgba(${koyu},${a})`;
      for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) { g.beginPath(); g.ellipse(x + dx, y + dy, q, q * 0.7, 0, 0, 7); g.fill(); }
    }
  };
  if (ad === 'izgara') { g.fillStyle = 'rgba(0,0,0,.07)'; g.fillRect(0, 0, 64, 64); g.fillRect(64, 64, 64, 64); g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(0, 0, N, 2); g.fillRect(0, 0, 2, N); }
  if (ad === 'cim') { leke(26, 13, '40,90,20', 0.1); leke(50, 2, '255,255,180', 0.4); leke(50, 2, '20,70,20', 0.2); }
  if (ad === 'arazi') { leke(24, 13, '50,50,60', 0.07); leke(40, 2, '40,40,50', 0.12); }
  if (ad === 'toprak') { leke(20, 14, '70,40,20', 0.13); leke(16, 4, '60,30,10', 0.25); }
  if (ad === 'kum') { leke(60, 2, '120,80,20', 0.2); leke(12, 16, '160,110,40', 0.1); }
  if (ad === 'kar') { leke(18, 14, '120,160,220', 0.09); leke(20, 2, '90,130,200', 0.18); }
  if (ad === 'tas') {
    g.fillStyle = 'rgba(40,45,60,.38)';
    for (let r = 0; r < 4; r++) { g.fillRect(0, r * 32, N, 3); for (let k = 0; k < 2; k++) g.fillRect((k * 64 + (r % 2) * 32), r * 32, 3, 32); }
    leke(26, 7, '40,45,60', 0.08);
  }
  if (ad === 'tahta') {
    for (let k = 0; k < 4; k++) { g.fillStyle = `rgba(80,40,10,${0.04 + 0.05 * (k % 3)})`; g.fillRect(0, k * 32, N, 32); }
    g.fillStyle = 'rgba(60,30,10,.5)'; for (let k = 0; k < 4; k++) g.fillRect(0, k * 32, N, 3);
    g.fillStyle = 'rgba(60,30,10,.16)'; for (let k = 0; k < 18; k++) g.fillRect(rast() * N, rast() * N, 20 + rast() * 40, 1.5);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return dokuBellek[ad] = t;
}
const malBellek = new Map();
export function mal(renk, d = 'duz', ek) {
  const k = renk + d + (ek ? JSON.stringify(ek) : '');
  if (!malBellek.has(k)) malBellek.set(k, new THREE.MeshLambertMaterial({ color: renk, map: d === 'duz' ? null : doku(d), ...ek }));
  return malBellek.get(k);
}
const ortak = {};
export const G = (ad, f) => ortak[ad] || (ortak[ad] = f());
export const kureG = () => G('kure', () => new THREE.SphereGeometry(1, 20, 14));
export const silG = () => G('sil', () => new THREE.CylinderGeometry(1, 1, 1, 14));
export const kutuG = () => G('kutu', () => new THREE.BoxGeometry(1, 1, 1));
export const koniG = () => G('koni', () => new THREE.ConeGeometry(1, 1, 12));
export function ag(geo, m, p = [0, 0, 0], s = [1, 1, 1], r) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(...p); o.scale.set(...s); if (r) o.rotation.set(...r);
  o.castShadow = o.receiveShadow = true;
  return o;
}
export const top = (m, p, s) => ag(kureG(), m, p, Array.isArray(s) ? s : [s, s, s]);
export const koyu = (renk, k) => '#' + new THREE.Color(renk).multiplyScalar(k).getHexString();
export const acik = (renk, k) => '#' + new THREE.Color(renk).lerp(new THREE.Color('#fff'), k).getHexString();
export function eklem(ust, p) { const e = new THREE.Group(); e.position.set(...p); ust.add(e); return e; }
