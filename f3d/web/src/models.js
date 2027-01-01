// Hazır modeller: hepsi kodla üretilen yumuşak hatlı 3D şekiller (kare/voksel değil).
import { driveHuman } from './human.js';
// Her model tek geometri + köşe rengi olduğu için telefonda tek çizim çağrısıdır.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { moreProps, MORE_COLORS } from './props.js';
import { heroParts } from './hero.js';
import { spookyProps, SPOOKY_COLORS, monsterParts, MON_COLORS } from './spooky.js';
import { animalParts, animateAnimal, ANIMAL_COLORS } from './animals.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
let lod = 1; // kalite ayarına göre ayrıntı çarpanı
export function setLod(v) { if (v !== lod) { lod = v; cache.forEach(g => g.dispose()); cache.clear(); } }
let prim = false; let col = 0; // 0 değilse sade çarpışma şekli üretiliyor: en fazla bu kadar kenar
const S = n => col ? Math.min(col, Math.max(5, Math.round(n))) : Math.max(5, Math.round(n * lod));
const cache = new Map();

// tekrarlanabilir rastgelelik
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const _c = new THREE.Color();
export const shade = (c, k) => { _c.set(c); const h = {}; _c.getHSL(h); _c.setHSL(h.h, h.s, Math.min(1, Math.max(0, h.l * k))); return '#' + _c.getHexString(); };

// parça: geometri + renk + dönüşüm. grad verilirse alttan üste renk geçişi yapar.
function P(geo, color, p = [0, 0, 0], r = [0, 0, 0], s = 1, grad) {
  const src = [geo.type, geo.parameters]; if (!geo.index) geo = mergeVertices(geo);
  const m = new THREE.Matrix4().compose(V(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), Array.isArray(s) ? V(...s) : V(s, s, s));
  geo.computeBoundingBox();
  const bb = geo.boundingBox, pos = geo.attributes.position, n = pos.count, col = new Float32Array(n * 3);
  const a = new THREE.Color(color), b = grad ? new THREE.Color(grad) : a, t = new THREE.Color();
  for (let i = 0; i < n; i++) { t.copy(a).lerp(b, grad ? (pos.getY(i) - bb.min.y) / (bb.max.y - bb.min.y || 1) : 0); t.toArray(col, i * 3); }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) geo.deleteAttribute(k);
  if (prim) geo.userData = { src, m };
  geo.applyMatrix4(m);
  return geo;
}
const join = parts => { if (col && parts.length > 1) { const v = new THREE.Vector3(), k = parts.filter(p => { p.boundingBox.getSize(v); return Math.max(v.x, v.y, v.z) > .3 && v.x * v.y * v.z > .004; }); if (k.length) parts = k; } if (prim) return parts; const g = mergeGeometries(parts); g.computeBoundingBox(); g.computeBoundingSphere(); return g; };
const sph = (r = 1, d = 16) => new THREE.SphereGeometry(r, S(d), S(d * .7));
const cyl = (a, b, h, d = 14) => new THREE.CylinderGeometry(a, b, h, S(d), 1);
const cap = (r, h, d = 10) => new THREE.CapsuleGeometry(r, h, S(d * .5), S(d));
const tor = (r, t, d = 12, a = Math.PI * 2) => new THREE.TorusGeometry(r, t, S(d * .6), S(d * 1.6), a);
const rb = (x, y, z, r = .08) => col ? new THREE.BoxGeometry(x, y, z) : new RoundedBoxGeometry(x, y, z, Math.max(1, Math.round(2 * lod)), Math.min(r, x / 2.01, y / 2.01, z / 2.01));
const cone = (r, h, d = 14) => new THREE.ConeGeometry(r, h, S(d), 1);

// organik yumru: dikişsiz, pürüzlü küre
function blob(r, amp, seed, d = 14) {
  let g = new THREE.SphereGeometry(1, S(d), S(d * .7));
  g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-3);
  const q = g.attributes.position, R = rng(seed), k = [R() * 6, R() * 6, R() * 6];
  for (let i = 0; i < q.count; i++) {
    const x = q.getX(i), y = q.getY(i), z = q.getZ(i);
    const n = Math.sin(x * 3.1 + k[0]) * Math.sin(y * 2.7 + k[1]) + Math.sin(z * 3.3 + k[2]) * .7 + Math.sin((x + z) * 5 + k[1]) * .3;
    const f = r * (1 + n * amp); q.setXYZ(i, x * f, y * f, z * f);
  }
  g.computeVertexNormals();
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(q.count * 2), 2));
  return g;
}
function shape(pts, depth, bevel = .05) {
  const s = new THREE.Shape(); pts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y));
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: !col && bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: Math.max(1, Math.round(2 * lod)), curveSegments: S(8) });
  g.translate(0, 0, -depth / 2); return g;
}
function heartGeo() {
  const s = new THREE.Shape(); s.moveTo(0, -.45); s.bezierCurveTo(-.75, .05, -.5, .6, -.18, .5); s.bezierCurveTo(-.06, .47, 0, .36, 0, .28); s.bezierCurveTo(0, .36, .06, .47, .18, .5); s.bezierCurveTo(.5, .6, .75, .05, 0, -.45);
  const g = new THREE.ExtrudeGeometry(s, { depth: .16, bevelEnabled: true, bevelSize: .06, bevelThickness: .08, bevelSegments: 3, curveSegments: S(10) }); g.translate(0, 0, -.08); return g;
}

// ---------- model tarifleri: (renk) => geometri. Boyut birimi metre, taban y=0 (temel şekiller ortalı)
const R = {
  box: c => join([P(new THREE.BoxGeometry(1, 1, 1), c)]),
  rbox: c => join([P(rb(1, 1, 1, .14), c)]),
  sphere: c => join([P(sph(.5, 28), c)]),
  cylinder: c => join([P(cyl(.5, .5, 1, 28), c)]),
  cone: c => join([P(cone(.5, 1, 28), c)]),
  capsule: c => join([P(cap(.35, .6, 20), c)]),
  torus: c => join([P(tor(.5, .16, 24), c)]),
  dome: c => join([P(new THREE.SphereGeometry(.5, S(28), S(12), 0, Math.PI * 2, 0, Math.PI / 2), c), P(new THREE.CircleGeometry(.5, S(28)), c, [0, 0, 0], [Math.PI / 2, 0, 0])]),
  ramp: c => join([P(shape([[-.5, -.5], [.5, -.5], [.5, .5]], 1, 0), c)]),
  stairs: c => { const a = []; for (let i = 0; i < 6; i++) a.push(P(new THREE.BoxGeometry(1, (i + 1) / 6, 1 / 6), c, [0, (i + 1) / 12 - .5, -.5 + (i + .5) / 6])); return join(a); },
  arch: c => { const s = new THREE.Shape(); s.moveTo(-1, 0); s.lineTo(-1, 1); s.absarc(0, 1, 1, Math.PI, 0, true); s.lineTo(1, 0); s.lineTo(.6, 0); s.lineTo(.6, 1); s.absarc(0, 1, .6, 0, Math.PI, false); s.lineTo(-.6, 0); s.lineTo(-1, 0); const g = new THREE.ExtrudeGeometry(s, { depth: .5, bevelEnabled: true, bevelSize: .04, bevelThickness: .04, bevelSegments: 2, curveSegments: S(14) }); g.translate(0, 0, -.25); return join([P(g, c)]); },
  tube: c => { const g = new THREE.LatheGeometry([[.42, -.5], [.5, -.5], [.5, .5], [.42, .5], [.42, -.5]].map(a => new THREE.Vector2(...a)), S(28)); return join([P(g, c)]); },

  tree: c => join([
    P(cyl(.16, .28, 1.7, 9), '#7a5236', [0, .85, 0]), P(cyl(.06, .1, .7, 7), '#7a5236', [.32, 1.45, 0], [0, 0, -.9]),
    P(blob(1.05, .09, 3), shade(c, .72), [0, 2.35, 0], [0, 0, 0], [1, .85, 1], c), P(blob(.72, .1, 8), shade(c, .8), [.7, 1.95, .25], [0, 1, 0], 1, shade(c, 1.12)),
    P(blob(.66, .1, 5), shade(c, .75), [-.65, 2.05, -.2], [0, 2, 0], 1, shade(c, 1.08)), P(blob(.7, .1, 9), c, [.05, 3.05, .05], [0, 0, 0], [1, .8, 1], shade(c, 1.22))]),
  pine: c => { const a = [P(cyl(.12, .2, 1, 8), '#6b4630', [0, .5, 0])]; for (let i = 0; i < 4; i++) a.push(P(cone(1.05 - i * .22, 1.25, 12), shade(c, .7 + i * .06), [0, 1.35 + i * .68, 0], [0, i, 0], 1, shade(c, 1 + i * .08))); return join(a); },
  palm: c => { const a = []; for (let i = 0; i < 6; i++) a.push(P(cyl(.13 - i * .008, .17 - i * .008, .62, 8), i % 2 ? '#9a7548' : '#8a683f', [Math.sin(i * .28) * i * .12, .3 + i * .58, 0], [0, 0, -.07 * i])); const tx = Math.sin(1.4) * .6 + .05; for (let i = 0; i < 8; i++) { const t = i / 8 * Math.PI * 2; a.push(P(sph(1, 8), shade(c, .85), [tx + Math.cos(t) * .75, 3.42, Math.sin(t) * .75], [0, -t, -.42], [.95, .05, .2], c)); } for (let i = 0; i < 3; i++) a.push(P(sph(.13, 8), '#6b4428', [tx + Math.cos(i * 2.1) * .17, 3.3, Math.sin(i * 2.1) * .17])); return join(a); },
  bush: c => join([P(blob(.55, .1, 2, 12), shade(c, .7), [0, .4, 0], [0, 0, 0], [1.1, .8, 1.1], c), P(blob(.4, .1, 4, 10), shade(c, .75), [.5, .28, .1], [0, 0, 0], 1, shade(c, 1.1)), P(blob(.38, .1, 6, 10), shade(c, .75), [-.45, .26, .15], [0, 0, 0], 1, shade(c, 1.05))]),
  rock: c => join([P(blob(.75, .14, 7, 11), shade(c, .72), [0, .4, 0], [0, 0, 0], [1.1, .8, .95], c), P(blob(.35, .14, 11, 9), shade(c, .75), [.7, .18, .3], [0, 0, 0], 1, c)]),
  cliff: c => join([P(blob(1.5, .1, 21, 14), shade(c, .65), [0, 1.3, 0], [0, 0, 0], [1, 1.15, .9], c), P(blob(1.1, .12, 22, 12), shade(c, .65), [1.2, .8, .5], [0, 0, 0], 1, c), P(blob(1, .12, 23, 12), shade(c, .65), [-1.1, .7, .4], [0, 0, 0], 1, c)]),
  flower: c => { const a = [P(cyl(.02, .025, .4, 6), '#4c9a3f', [0, .2, 0]), P(sph(.075, 8), '#ffd34d', [0, .43, 0])]; for (let i = 0; i < 6; i++) { const t = i / 6 * Math.PI * 2; a.push(P(sph(.09, 7), c, [Math.cos(t) * .13, .42, Math.sin(t) * .13], [0, -t, .25], [1, .35, .7])); } return join(a); },
  mushroom: c => { const a = [P(cyl(.16, .22, .6, 12), '#f3e6cf', [0, .3, 0]), P(new THREE.SphereGeometry(.55, S(18), S(8), 0, 7, 0, Math.PI / 2), c, [0, .55, 0], [0, 0, 0], [1, .85, 1], shade(c, 1.12)), P(new THREE.CircleGeometry(.55, S(18)), '#ead9bd', [0, .56, 0], [Math.PI / 2, 0, 0])]; for (let i = 0; i < 6; i++) { const t = i * 1.05, h = i % 2 ? .75 : 1.15; a.push(P(sph(.09, 8), '#fff', [Math.sin(h) * Math.cos(t) * .54, .55 + Math.cos(h) * .46, Math.sin(h) * Math.sin(t) * .54], [0, 0, 0], [1, .6, 1])); } return join(a); },
  cloud: c => join([P(sph(1, 14), c, [0, 0, 0], [0, 0, 0], [1.2, .75, .9]), P(sph(.8, 12), c, [1.1, -.12, .1], [0, 0, 0], [1.1, .7, .9]), P(sph(.75, 12), c, [-1.1, -.15, 0], [0, 0, 0], [1.1, .65, .9]), P(sph(.6, 10), c, [.35, .5, -.1])]),
  log: c => join([P(cyl(.3, .32, 2, 14), c, [0, .3, 0], [0, 0, Math.PI / 2]), P(cyl(.24, .24, 2.03, 14), '#d9b483', [0, .3, 0], [0, 0, Math.PI / 2]), P(cyl(.06, .08, .3, 7), c, [.3, .62, 0], [0, 0, .4])]),
  cactus: c => join([P(cap(.26, 1.4, 12), c, [0, .95, 0]), P(cap(.14, .4, 10), c, [.5, 1.15, 0]), P(cap(.13, .25, 9), c, [.32, .9, 0], [0, 0, Math.PI / 2]), P(cap(.13, .3, 10), c, [-.45, 1.4, 0]), P(cap(.12, .2, 9), c, [-.28, 1.2, 0], [0, 0, Math.PI / 2]), P(sph(.1, 8), '#ff7ba5', [0, 1.95, 0])]),

  house: c => join([P(rb(3, 2.2, 2.6, .12), '#f4e4c6', [0, 1.1, 0]), P(shape([[-1.85, 0], [1.85, 0], [0, 1.6]], 2.9, .08), c, [0, 2.15, 0]), P(rb(.75, 1.35, .12, .05), '#7b4a2c', [0, .7, 1.31]), P(sph(.05, 7), '#ffd34d', [.24, .7, 1.4]),
    ...[-1, 1].flatMap(s => [P(rb(.68, .68, .1, .04), '#8a5a38', [s * .95, 1.3, 1.29]), P(rb(.52, .52, .12, .03), '#a9def5', [s * .95, 1.3, 1.31])]), P(rb(.4, 1, .4, .05), '#a8604a', [.95, 3.1, -.5]), P(rb(3.3, .2, 2.9, .06), '#9b9184', [0, .08, 0])]),
  tower: c => { const a = [P(cyl(1.1, 1.35, 4, 20), '#cfc6b8', [0, 2, 0], [0, 0, 0], 1, '#e8e0d2'), P(cyl(1.4, 1.2, .5, 20), '#b9ae9d', [0, 4.2, 0]), P(cone(1.6, 2, 20), c, [0, 5.4, 0]), P(sph(.14, 8), '#ffd34d', [0, 6.45, 0]), P(rb(.8, 1.5, .3, .08), '#7b4a2c', [0, .75, 1.22])]; for (let i = 0; i < 4; i++) { const t = i * Math.PI / 2 + .8; a.push(P(rb(.35, .6, .2, .08), '#53606e', [Math.sin(t) * 1.14, 2.9, Math.cos(t) * 1.14], [0, t, 0])); } return join(a); },
  fence: c => join([...[-.8, 0, .8].map(x => P(rb(.16, 1, .16, .05), c, [x, .5, 0])), P(rb(2, .12, .08, .03), shade(c, 1.1), [0, .72, 0]), P(rb(2, .12, .08, .03), shade(c, 1.1), [0, .38, 0])]),
  bridge: c => { const a = []; for (let i = 0; i < 12; i++) { const t = (i + .5) / 12, y = Math.sin(t * Math.PI) * .5; a.push(P(rb(1.7, .12, .44, .04), i % 2 ? c : shade(c, .9), [0, y, -3 + t * 6], [-Math.cos(t * Math.PI) * .25, 0, 0])); } for (const s of [-1, 1]) for (let i = 0; i <= 4; i++) { const t = i / 4, y = Math.sin(t * Math.PI) * .5; a.push(P(cyl(.06, .07, .9, 7), shade(c, .7), [s * .85, y + .4, -2.9 + t * 5.8])); if (i < 4) { const u = t + .125; a.push(P(cyl(.035, .035, 1.5, 6), shade(c, .8), [s * .85, Math.sin(u * Math.PI) * .5 + .78, -2.9 + u * 5.8], [Math.PI / 2 - Math.cos(u * Math.PI) * .25, 0, 0])); } } return join(a); },
  sign: c => join([P(cyl(.06, .08, 1.1, 8), shade(c, .7), [0, .55, 0]), P(rb(1.1, .6, .12, .06), c, [0, 1.15, .03]), P(rb(.8, .06, .03, .01), '#5a3b22', [0, 1.25, .1]), P(rb(.6, .06, .03, .01), '#5a3b22', [-.1, 1.08, .1])]),
  crate: c => { const a = [P(rb(.92, .92, .92, .04), c, [0, .5, 0])], d = shade(c, .72); for (const x of [-1, 1]) for (const y of [-1, 1]) { a.push(P(rb(1, .14, .14, .03), d, [0, .5 + y * .43, x * .43]), P(rb(.14, .14, 1, .03), d, [x * .43, .5 + y * .43, 0]), P(rb(.14, 1, .14, .03), d, [x * .43, .5, y * .43])); } return join(a); },
  barrel: c => { const g = new THREE.LatheGeometry([[0, 0], [.34, 0], [.42, .28], [.44, .5], [.42, .72], [.34, 1], [0, 1]].map(a => new THREE.Vector2(...a)), S(18)); return join([P(g, c), P(tor(.42, .025, 14), '#6d7480', [0, .26, 0], [Math.PI / 2, 0, 0]), P(tor(.42, .025, 14), '#6d7480', [0, .74, 0], [Math.PI / 2, 0, 0])]); },
  lamp: c => join([P(cyl(.05, .09, 2.4, 9), '#3f4653', [0, 1.2, 0]), P(sph(.24, 12), c, [0, 2.6, 0]), P(cone(.3, .25, 12), '#3f4653', [0, 2.88, 0]), P(cyl(.2, .25, .12, 10), '#3f4653', [0, .06, 0])]),
  platform: c => join([P(cyl(1.5, 1.5, .3, 26), c, [0, -.15, 0], [0, 0, 0], 1), P(cyl(1.45, .5, 1.1, 18), '#8f6b4c', [0, -.83, 0], [0, 0, 0], 1, '#a87f5b')]),
  island: c => join([P(blob(3, .05, 31, 20), c, [0, -.35, 0], [0, 0, 0], [1, .16, 1]), P(blob(2.7, .1, 32, 14), '#7d5d43', [0, -1.6, 0], [0, 0, 0], [1, .5, 1], '#a87f5b')]),

  coin: c => join([P(cyl(.34, .34, .08, 24), c, [0, .45, 0], [Math.PI / 2, 0, 0]), P(tor(.32, .05, 16), shade(c, .85), [0, .45, 0]), P(shape(star5(.18, .08), .1, .01), shade(c, 1.25), [0, .45, 0])]),
  gem: c => { const g = new THREE.CylinderGeometry(.22, .36, .18, 8, 1), h = new THREE.ConeGeometry(.36, .5, 8, 1); return join([P(g, shade(c, 1.2), [0, .74, 0]), P(h, c, [0, .4, 0], [Math.PI, 0, 0])]); },
  star: c => join([P(shape(star5(.5, .24), .12, .08), c, [0, .6, 0]), P(sph(.05, 7), '#3a2a12', [-.1, .66, .14], [0, 0, 0], [1, 1.7, .6]), P(sph(.05, 7), '#3a2a12', [.1, .66, .14], [0, 0, 0], [1, 1.7, .6])]),
  heart: c => join([P(heartGeo(), c, [0, .5, 0])]),
  key: c => join([P(tor(.18, .05, 14), c, [0, .72, 0]), P(cyl(.045, .045, .5, 9), c, [0, .3, 0]), P(rb(.16, .07, .06, .02), c, [.1, .1, 0]), P(rb(.12, .07, .06, .02), c, [.08, .24, 0])]),
  flag: c => join([P(cyl(.05, .07, 2.6, 9), '#e9e9ee', [0, 1.3, 0]), P(sph(.1, 9), '#ffd34d', [0, 2.65, 0]), P(shape([[0, 0], [1.1, -.35], [0, -.75]], .04, .02), c, [.05, 2.5, 0]), P(cyl(.3, .36, .12, 14), '#8a8f99', [0, .06, 0])]),
  spring: c => join([P(cyl(.6, .66, .14, 22), '#59606e', [0, .07, 0]), P(tor(.38, .05, 14), '#c9d0dc', [0, .2, 0], [Math.PI / 2, 0, 0]), P(tor(.38, .05, 14), '#c9d0dc', [0, .32, 0], [Math.PI / 2, 0, 0]), P(cyl(.62, .58, .14, 22), c, [0, .45, 0]), P(cyl(.3, .3, .02, 18), '#fff', [0, .53, 0])]),
  spikes: c => { const a = [P(rb(1.6, .1, 1.6, .04), '#59606e', [0, .05, 0])]; for (let i = 0; i < 9; i++) a.push(P(cone(.17, .6, 9), c, [(i % 3 - 1) * .5, .38, ((i / 3 | 0) - 1) * .5], [0, 0, 0], 1, '#ffffff')); return join(a); },
  portal: c => join([P(tor(1.1, .16, 26), c, [0, 1.25, 0]), P(new THREE.CircleGeometry(1.05, S(26)), shade(c, 1.45), [0, 1.25, 0]), P(new THREE.CircleGeometry(1.05, S(26)), shade(c, 1.45), [0, 1.25, 0], [0, Math.PI, 0]), P(rb(1.4, .2, .7, .08), '#7b8290', [0, .08, 0])]),
};
const half = (r, d = 16) => new THREE.SphereGeometry(r, S(d), S(d * .4), 0, Math.PI * 2, 0, Math.PI / 2), disc = (r, d = 16) => new THREE.CircleGeometry(r, S(d)), oct = r => new THREE.OctahedronGeometry(r), lathe = (pts, d = 16) => new THREE.LatheGeometry(pts.map(a => new THREE.Vector2(...a)), S(d));
// ince parçaların köşesi zaten görünmez: daha az üçgen
const thin = (x, y, z, r) => { const m = Math.min(x, y, z); return m < .075 ? new THREE.BoxGeometry(x, y, z) : col || m > .3 ? rb(x, y, z, r) : new RoundedBoxGeometry(x, y, z, 1, Math.min(r ?? .08, m / 2.01)); };
const KIT = { P, join, sph, cyl, cap, tor, rb: thin, cone, blob, shape, shade, lathe, half, disc, oct, star5 };
export { KIT };
Object.assign(R, moreProps(KIT), spookyProps(KIT), { zone: c => join([P(new THREE.BoxGeometry(1, 1, 1), c)]) });
// fizik için sade şekil: yuvarlak köşeler, kapı kolu, pencere gibi ayrıntılar atılır (yakınında kasmanın nedeni bunlardı)
const FINE = new Set(['cylinder', 'cone', 'torus', 'dome', 'tube', 'capsule', 'sphere', 'platform', 'island', 'arch', 'road', 'pipe']), solids = new Map();
// [{ src, m, geometri }] : fizik motoru kutu ve silindiri olduğu gibi kullanır, en hızlısı budur
export function solidParts(kind) { let g = solids.get(kind); if (!g) { col = FINE.has(kind) ? 16 : 8; prim = true; try { g = R[kind]('#fff'); } finally { col = 0; prim = false; } if (!Array.isArray(g)) g = [g]; solids.set(kind, g); } return g; }
function star5(o, i) { const a = []; for (let k = 0; k < 10; k++) { const t = k * Math.PI / 5 + Math.PI / 2, r = k % 2 ? i : o; a.push([Math.cos(t) * r, Math.sin(t) * r]); } return a; }

export const MODEL_COLORS = { box: '#7fa7d9', rbox: '#e39a5c', sphere: '#e5695f', cylinder: '#69b8a6', cone: '#e8b44c', capsule: '#a98bd8', torus: '#e98bb0', dome: '#7fa7d9', ramp: '#c9a77a', stairs: '#c4b8a4', arch: '#d8c3a0', tube: '#57a862', tree: '#5fae4a', pine: '#3f8a55', palm: '#5cae4b', bush: '#58a548', rock: '#a39c92', cliff: '#a8937c', flower: '#ff8fb8', mushroom: '#e2513f', cloud: '#ffffff', log: '#7d5638', cactus: '#4f9d58', house: '#d9604a', tower: '#4f7fc4', fence: '#b98a5a', bridge: '#b07d4e', sign: '#c89560', crate: '#c08a50', barrel: '#a86a3c', lamp: '#ffe9a8', platform: '#74bd57', island: '#74bd57', coin: '#ffc52e', gem: '#3fc6e8', star: '#ffd23c', heart: '#ff4d6a', key: '#ffc52e', flag: '#f0563f', spring: '#f0563f', spikes: '#a9b2c0', portal: '#8a5cf0', bear: '#a8683a', cat: '#8d93a3', bunny: '#e9ddd0', robot: '#7fb0c8', slime: '#6fce5a', bee: '#ffc52e', car: '#e2483d', racecar: '#ff9a2e', truck: '#4f7fc4', hero: '#a8683a', ...MORE_COLORS, ...ANIMAL_COLORS };
Object.assign(MODEL_COLORS, SPOOKY_COLORS, MON_COLORS, { zone: '#5dff9a' });
export const isMonster = k => k in MON_COLORS;
export const isProp = k => k in R;
export function propGeometry(kind, color) {
  color = color || MODEL_COLORS[kind]; const key = kind + color;
  let g = cache.get(key); if (!g) { g = R[kind](color); cache.set(key, g); } return g;
}

// ---------- hareketli modeller (iskelet yerine parça grubu)
function group(parts, mat, pivots) {
  const g = new THREE.Group(); g.userData.rig = {};
  for (const [name, list] of Object.entries(parts)) {
    const m = new THREE.Mesh(join(list), mat); const pv = pivots[name] || [0, 0, 0];
    m.geometry.translate(-pv[0], -pv[1], -pv[2]); m.position.set(...pv); m.userData.rest = m.position.clone(); m.userData.own = true;
    g.add(m); g.userData.rig[name] = m;
  }
  return g;
}
function critter(kind, c, mat) {
  const light = kind === 'robot' ? '#e8f2f7' : shade(c, kind === 'bunny' ? 1.1 : 1.75), dark = shade(c, .62), eye = '#231a16';
  const head = [P(sph(.4, 20), c, [0, 1.12, 0], [0, 0, 0], [1.05, .95, .95])], body = [P(sph(.36, 18), c, [0, .58, 0], [0, 0, 0], [1, 1.08, .88]), P(sph(.27, 14), light, [0, .55, .13], [0, 0, 0], [.95, 1.05, .8])];
  for (const s of [-1, 1]) {
    head.push(P(sph(.062, 10), eye, [s * .155, 1.18, .345], [0, 0, 0], [1, 1.45, .6]), P(sph(.02, 6), '#ffffff', [s * .155 + .015, 1.215, .382]));
    if (kind === 'bear') head.push(P(sph(.14, 12), c, [s * .29, 1.42, -.02], [0, 0, 0], [1, 1, .6]), P(sph(.085, 10), light, [s * .29, 1.42, .05], [0, 0, 0], [1, 1, .5]));
    if (kind === 'cat') head.push(P(cone(.14, .28, 10), c, [s * .25, 1.5, 0], [0, 0, -s * .3]), P(cone(.08, .17, 8), '#ffb3b8', [s * .25, 1.47, .06], [0, 0, -s * .3]));
    if (kind === 'bunny') head.push(P(cap(.08, .38, 10), c, [s * .15, 1.7, -.02], [0, 0, -s * .13], [1, 1, .6]), P(cap(.045, .32, 8), '#ffb3b8', [s * .15, 1.7, .025], [0, 0, -s * .13], [1, 1, .6]));
    if (kind === 'robot') head.push(P(cyl(.1, .1, .1, 12), dark, [s * .43, 1.12, 0], [0, 0, Math.PI / 2]));
  }
  if (kind === 'robot') head.push(P(cyl(.02, .02, .25, 6), dark, [0, 1.6, 0]), P(sph(.065, 8), '#ff5a4d', [0, 1.75, 0]), P(rb(.26, .05, .05, .02), dark, [0, .95, .35]));
  else head.push(P(sph(.16, 14), light, [0, 1.02, .31], [0, 0, 0], [1.1, .8, .8]), P(sph(.06, 10), kind === 'bear' ? eye : '#f27f8c', [0, 1.09, .43], [0, 0, 0], [1.2, .8, .7]));
  if (kind === 'cat') body.push(P(cap(.055, .4, 8), c, [0, .6, -.42], [-.7, 0, 0]));
  else if (kind !== 'robot') body.push(P(sph(.1, 9), kind === 'bunny' ? '#ffffff' : c, [0, .42, -.33]));
  const limb = s => ({ arm: [P(cap(.095, .24, 10), c, [s * .4, .62, 0], [0, 0, s * .35]), P(sph(.11, 10), dark, [s * .46, .46, .01])], leg: [P(cap(.115, .16, 10), c, [s * .17, .24, 0]), P(sph(.14, 11), dark, [s * .17, .1, .06], [0, 0, 0], [1, .72, 1.3])] });
  const L = limb(-1), Rr = limb(1);
  return group({ body, head, armL: L.arm, armR: Rr.arm, legL: L.leg, legR: Rr.leg }, mat, { body: [0, .3, 0], head: [0, .85, 0], armL: [-.31, .78, 0], armR: [.31, .78, 0], legL: [-.17, .36, 0], legR: [.17, .36, 0] });
}
function slime(c, mat) {
  const b = [P(new THREE.SphereGeometry(.5, S(20), S(12)), shade(c, .8), [0, .4, 0], [0, 0, 0], [1.1, .85, 1.1], shade(c, 1.2))];
  for (const s of [-1, 1]) b.push(P(sph(.12, 10), '#fff', [s * .18, .5, .43]), P(sph(.06, 8), '#1f1a17', [s * .17, .49, .53]), P(rb(.2, .05, .06, .02), shade(c, .4), [s * .18, .66, .47], [0, 0, s * .4]));
  return group({ body: b }, mat, {});
}
function bee(c, mat) {
  const b = [P(sph(.38, 16), c, [0, .9, 0], [0, 0, 0], [1, .92, 1.25]), P(tor(.35, .06, 14), '#2c241d', [0, .9, -.08], [0, 0, 0], [1.02, .95, 1.2]), P(tor(.28, .06, 14), '#2c241d', [0, .9, -.28], [0, 0, 0], [1.02, .95, 1.2]), P(cone(.07, .2, 8), '#2c241d', [0, .9, -.55], [-Math.PI / 2, 0, 0])];
  for (const s of [-1, 1]) b.push(P(sph(.09, 9), '#fff', [s * .15, 1, .4]), P(sph(.05, 7), '#1f1a17', [s * .14, 1, .47]), P(rb(.17, .04, .05, .02), '#2c241d', [s * .14, 1.12, .42], [0, 0, s * .4]));
  const w = s => [P(sph(.25, 10), '#e8f6ff', [s * .32, 1.32, -.05], [0, 0, s * -.9], [.55, 1, .1])];
  return group({ body: b, armL: w(-1), armR: w(1) }, mat, { armL: [-.12, 1.15, -.05], armR: [.12, 1.15, -.05] });
}
function car(c, mat, kind) {
  const body = kind === 'racecar' ? [P(rb(1.1, .3, 3, .14), c, [0, .42, 0]), P(cone(.42, 1, 12), c, [0, .42, 1.55], [Math.PI / 2, 0, 0], [1.2, 1, .45]), P(rb(.7, .3, .9, .14), '#262a33', [0, .62, -.1]), P(sph(.2, 12), '#ffffff', [0, .85, -.15]), P(rb(.24, .09, .1, .03), '#33363f', [0, .86, .03]), P(rb(1.6, .07, .4, .03), shade(c, .8), [0, 1.02, -1.45]), P(rb(.08, .5, .3, .02), '#33363f', [.5, .78, -1.45]), P(rb(.08, .5, .3, .02), '#33363f', [-.5, .78, -1.45]), P(rb(1.6, .06, .35, .03), shade(c, .8), [0, .25, 1.75]), P(rb(.24, .02, 2.4, .01), '#ffffff', [0, .575, .3])]
    : kind === 'truck' ? [P(rb(1.5, .5, 3.1, .12), '#33363f', [0, .5, 0]), P(rb(1.45, 1, 1, .2), c, [0, 1.15, .95]), P(rb(1.3, .45, .3, .08), '#bfe4f5', [0, 1.35, 1.36]), P(rb(1.55, 1.3, 1.9, .06), '#f4f1e8', [0, 1.4, -.6]), P(rb(1.57, .25, 1.92, .03), c, [0, 1.2, -.6]), P(rb(1.55, .16, .2, .07), '#aab2c0', [0, .42, 1.55])] : [P(rb(1.5, .45, 3, .2), c, [0, .55, 0]), P(rb(1.25, .5, 1.5, .22), '#bfe4f5', [0, .95, -.15]), P(rb(1.28, .1, 1.3, .05), c, [0, 1.2, -.15]), P(rb(1.55, .16, .25, .07), '#3c4250', [0, .4, 1.45]), P(rb(1.55, .16, .25, .07), '#3c4250', [0, .4, -1.45])];
  for (const s of [-1, 1]) body.push(P(sph(.14, 10), '#fff6c9', [s * .5, .62, 1.45], [0, 0, 0], [1, 1, .5]), P(sph(.11, 9), '#ff4b3e', [s * .52, .62, -1.47], [0, 0, 0], [1, 1, .5]));
  const wheel = [P(cyl(.34, .34, kind === 'racecar' ? .34 : .26, 20), '#262a33', [0, 0, 0], [0, 0, Math.PI / 2]), P(cyl(.19, .19, .28, 14), '#d5dae3', [0, 0, 0], [0, 0, Math.PI / 2]), P(rb(.3, .3, .07, .02), '#8b93a1')];
  const parts = { body }, pv = {};
  [[-.72, .95], [.72, .95], [-.72, -.95], [.72, -.95]].forEach(([x, z], i) => { parts['w' + i] = wheel.map(g => g.clone().translate(x, .34, z)); pv['w' + i] = [x, .34, z]; });
  return group(parts, mat, pv);
}
export const CARS = ['car', 'racecar', 'truck'];
export const CRITTERS = ['bear', 'cat', 'bunny', 'robot', 'hero'];
export const isAnimal = k => k in ANIMAL_COLORS;
function hero(look, mat) { const { L, ...parts } = heroParts(look, KIT), g = group(parts, mat, { body: [0, .3, 0], head: [0, .85, 0], armL: [-.31, .78, 0], armR: [.31, .78, 0], legL: [-.17, .36, 0], legR: [.17, .36, 0] }); g.userData.rig.head.scale.setScalar(L.head); g.scale.set(L.wide, L.tall, L.wide); return g; }
export const isRig = k => k === 'human' || k === 'rcar' || CRITTERS.includes(k) || k === 'slime' || k === 'bee' || CARS.includes(k) || isAnimal(k) || isMonster(k);
export function makeRig(kind, color, mat, look) {
  if (isMonster(kind)) return group(...((a) => [a[0], mat, a[1]])(monsterParts(kind, color || MON_COLORS[kind], KIT))); if (kind === 'hero') return hero(color ? { ...look, skin: color } : look, mat); if (isAnimal(kind)) return group(...((a) => [a[0], mat, a[1]])(animalParts(kind, color || MODEL_COLORS[kind], KIT)));
  const c = color || MODEL_COLORS[kind];
  return kind === 'slime' ? slime(c, mat) : kind === 'bee' ? bee(c, mat) : CARS.includes(kind) ? car(c, mat, kind) : critter(kind, c, mat);
}
// durum: idle | run | jump | fall | attack | swim ; sp: hız oranı 0..1
export function animateRig(root, kind, state, t, sp = 1, atk = 0) {
  if (root.userData.human) return driveHuman(root, state, t, sp, atk); const r = root.userData.rig; if (!r) return;
  if (kind === 'slime') { const k = Math.sin(t * (sp > .05 ? 9 : 3)) * (sp > .05 ? .16 : .06); r.body.scale.set(1 - k * .6, 1 + k, 1 - k * .6); return; }
  if (kind === 'bee') { r.armL.rotation.z = Math.sin(t * 45) * .6; r.armR.rotation.z = -r.armL.rotation.z; r.body.position.y = Math.sin(t * 3) * .08; r.armL.position.y = r.armL.userData.rest.y + r.body.position.y; r.armR.position.y = r.armR.userData.rest.y + r.body.position.y; return; }
  if (CARS.includes(kind) || kind === 'rcar') return; if (isAnimal(kind)) return animateAnimal(r, kind, t, state === 'idle' ? 0 : sp);
  const { body, head, armL, armR, legL, legR } = r, y = (m, d) => m.position.y = m.userData.rest.y + d;
  let la = 0, ra = 0, ll = 0, rl = 0, bx = 0, dy = 0, hz = 0, az = 0;
  if (state === 'run') { const w = t * (6 + sp * 7), a = .35 + sp * .75; ll = Math.sin(w) * a; rl = -ll; la = -ll * 1.1; ra = ll * 1.1; bx = sp * .16; dy = Math.abs(Math.cos(w)) * .07 * sp; hz = Math.sin(w) * .04; }
  else if (state === 'chase') { const w = t * (7 + sp * 7), a = .95; ll = Math.sin(w) * a; rl = -ll; la = -1.5 + Math.sin(w) * .25; ra = -1.5 - Math.sin(w) * .25; bx = .28; dy = Math.abs(Math.cos(w)) * .08; hz = Math.sin(w * .5) * .22; }
  else if (state === 'scare') { la = -2 + Math.sin(t * 40) * .12; ra = -2 - Math.sin(t * 37) * .12; az = .45; hz = Math.sin(t * 46) * .16; }
  else if (state === 'jump') { la = ra = -2.6; ll = .5; rl = -.35; az = .2; }
  else if (state === 'fall') { la = ra = -1.9; ll = .25; rl = -.25; az = .7 + Math.sin(t * 22) * .15; }
  else if (state === 'swim') { const w = t * 5.2; la = -w; ra = -w + Math.PI; ll = Math.sin(w * 2.2) * .42; rl = -ll; hz = Math.sin(w) * .16; } // serbest stil: kollar sırayla döner, ayaklar çırpar
  else if (state === 'float') { const w = t * 2.6; la = -.35 + Math.sin(w) * .45; ra = -.35 - Math.sin(w) * .45; az = 1.05 + Math.cos(w) * .3; ll = Math.sin(w * 1.5) * .55; rl = -ll; dy = Math.sin(t * 1.8) * .05; }
  else { const b = Math.sin(t * 2.2); dy = b * .012; la = ra = b * .05; hz = Math.sin(t * .9) * .05; }
  if (atk > 0 && state !== 'swim') { ra = -1.9 + Math.sin(atk * Math.PI) * .7; bx += .12; }
  legL.rotation.x = ll; legR.rotation.x = rl; armL.rotation.set(la, 0, -az); armR.rotation.set(ra, 0, az); body.rotation.x = bx; head.rotation.set(state === 'swim' ? -.75 : bx * .3, state === 'swim' ? hz * 1.6 : 0, hz);
  head.position.z = Math.sin(bx) * .55; armL.position.z = armR.position.z = Math.sin(bx) * .48;
  y(body, dy); y(head, dy * 1.4); y(armL, dy); y(armR, dy);
}
