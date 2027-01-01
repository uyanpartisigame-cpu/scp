// Silah modelleri: düz parçalardan kurulan, ele oturan özgün silahlar. Namlu +z yönüne bakar, kabza sıfır noktasındadır.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
// ad, hasar, atış/sn, şarjör, yedek, dağılma, menzil, saçma, doldurma sn, tepme, yakınlaştırma, namlu ucu
export const GUNS = {
  rifle: { n: 'Tüfek', dmg: 1, rate: 8, mag: 30, pool: 120, spread: .016, range: 120, pel: 1, load: 1.9, kick: .6, zoom: 1.35, tip: [0, .045, .62], auto: true },
  pistol: { n: 'Tabanca', dmg: 1, rate: 4.5, mag: 12, pool: 60, spread: .014, range: 70, pel: 1, load: 1.3, kick: .8, zoom: 1.2, tip: [0, .05, .2] },
  shotgun: { n: 'Pompalı', dmg: 1, rate: 1.3, mag: 6, pool: 30, spread: .075, range: 28, pel: 8, load: 2.4, kick: 2, zoom: 1.15, tip: [0, .045, .66] },
  sniper: { n: 'Keskin nişancı', dmg: 5, rate: .9, mag: 5, pool: 20, spread: .002, range: 300, pel: 1, load: 2.6, kick: 2.4, zoom: 3.6, tip: [0, .045, .86] },
};
const C = new Map(), B = (w, h, d, x, y, z, c, rx = 0, r = .006) => { const g = new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1)); g.rotateX(rx); g.translate(x, y, z); return col(g, c); }, Y = (r, l, x, y, z, c, r2 = r, n = 14) => { const g = new THREE.CylinderGeometry(r2, r, l, n); g.rotateX(Math.PI / 2); g.translate(x, y, z); return col(g, c); };
function col(g, c) { if (g.index) g = g.toNonIndexed(); const k = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) k.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; }
const S = '#2b2d31', K = '#17181a', M = '#54585e', T = '#8a7a58', W = '#5b3a20';
const P = {
  rifle: () => [B(.046, .07, .27, 0, .035, .08, S), B(.04, .05, .2, 0, .045, .31, T), ...[0, 1, 2, 3].map(i => B(.043, .008, .03, 0, .045, .245 + i * .042, K)), Y(.0095, .2, 0, .045, .49, K), Y(.014, .05, 0, .045, .6, M), B(.02, .012, .36, 0, .075, .16, K), B(.032, .085, .04, 0, -.04, -.01, K, .32), B(.027, .13, .05, 0, -.055, .125, K, -.16), B(.02, .03, .1, 0, .04, -.1, K), B(.036, .09, .11, 0, .025, -.19, T), B(.038, .1, .014, 0, .02, -.25, K), B(.026, .034, .06, 0, .1, .1, K), Y(.013, .07, 0, .104, .1, M), B(.006, .03, .008, 0, .095, .32, K), B(.05, .014, .05, 0, .05, .06, M)],
  pistol: () => [B(.028, .032, .19, 0, .052, .08, S), B(.026, .022, .16, 0, .026, .075, K), ...[0, 1, 2, 3].map(i => B(.03, .024, .004, 0, .054, .0 + i * .009, M)), Y(.007, .02, 0, .054, .18, M), B(.028, .1, .045, 0, -.03, .005, K, .22), B(.004, .004, .04, 0, -.004, .06, K), B(.004, .024, .004, 0, .006, .08, K), B(.006, .009, .006, 0, .072, .17, M), B(.018, .009, .006, 0, .072, -.008, M)],
  shotgun: () => [B(.044, .065, .22, 0, .035, .06, S), Y(.013, .48, 0, .05, .41, K), Y(.012, .4, 0, .02, .37, M), B(.046, .042, .15, 0, .02, .36, W), ...[0, 1, 2, 3, 4].map(i => B(.049, .008, .008, 0, .02, .305 + i * .027, K)), B(.034, .05, .1, 0, .0, -.06, W, .45), B(.036, .085, .2, 0, -.02, -.19, W, .12), B(.038, .1, .014, 0, -.028, -.29, K), B(.006, .01, .006, 0, .068, .64, M)],
  sniper: () => [B(.044, .065, .32, 0, .035, .08, S), B(.046, .05, .26, 0, .025, .32, '#4b5240'), Y(.011, .42, 0, .05, .62, K, .009), Y(.017, .07, 0, .05, .84, K), B(.034, .09, .042, 0, -.035, -.02, K, .3), B(.026, .07, .06, 0, -.03, .12, K), B(.038, .09, .2, 0, .02, -.2, '#4b5240'), B(.03, .03, .1, 0, .07, -.18, '#4b5240'), B(.04, .11, .014, 0, .015, -.305, K), Y(.018, .2, 0, .115, .08, K), Y(.026, .06, 0, .115, .2, K, .024), Y(.022, .04, 0, .115, -.03, K), B(.012, .03, .02, 0, .085, .03, M), B(.012, .03, .02, 0, .085, .14, M), B(.05, .012, .012, .03, .045, .0, M)],
};
export function gunGeometry(k) { let g = C.get(k); if (!g) C.set(k, g = mergeGeometries((P[k] || P.rifle)())); return g; }
export function gunMesh(k, st) { const g = new THREE.Group(), c = { vertexColors: true }, m = new THREE.Mesh(gunGeometry(k), st.q.std ? new THREE.MeshStandardMaterial({ ...c, roughness: .42, metalness: .55 }) : new THREE.MeshLambertMaterial(c)); m.castShadow = !!st.q.shadow; g.add(m); g.userData.tip = (GUNS[k] || GUNS.rifle).tip; return g; }
