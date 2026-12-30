// Nesne kataloğu, dokular, hazır modeller ve karakter animasyonları.
import * as THREE from 'three';
import { clone as iskeletKopyala } from 'three/examples/jsm/utils/SkeletonUtils.js';

/** Ekle menüsündeki her şey. s: ilk ölçek, taban: orijin tabanda mı (false = merkezde). */
export const KATALOG = {
  kutu:     { ad: 'Kutu', grup: 'Zemin', s: [4, 1, 4], renk: '#6cc24a', doku: 'cim', kati: true },
  rampa:    { ad: 'Rampa', grup: 'Zemin', s: [4, 2, 5], renk: '#6cc24a', doku: 'cim', kati: true },
  silindir: { ad: 'Silindir', grup: 'Zemin', s: [4, 1, 4], renk: '#6cc24a', doku: 'cim', kati: true },
  kure:     { ad: 'Küre', grup: 'Zemin', s: [2, 2, 2], renk: '#f2b134', doku: 'duz', kati: true },
  koni:     { ad: 'Koni', grup: 'Zemin', s: [2, 3, 2], renk: '#d9724a', doku: 'duz', kati: true },
  su:       { ad: 'Su', grup: 'Zemin', s: [20, 1, 20], renk: '#2fa8d8', rol: 'tehlike' },
  ayi:      { ad: 'Oyuncu (ayı)', grup: 'Karakter', renk: '#a8683a', rol: 'oyuncu', taban: true },
  dusman:   { ad: 'Düşman', grup: 'Karakter', renk: '#8b4fc4', rol: 'dusman', taban: true },
  bal:      { ad: 'Bal', grup: 'Oyun', renk: '#ffb51f', rol: 'topla' },
  kalp:     { ad: 'Can', grup: 'Oyun', renk: '#f0445c', rol: 'can' },
  yay:      { ad: 'Trambolin', grup: 'Oyun', s: [2, 0.6, 2], renk: '#e8443a', rol: 'zipla', kati: true },
  platform: { ad: 'Hareketli platform', grup: 'Oyun', s: [3, 0.6, 3], renk: '#c98b4e', doku: 'tahta', kati: true, rol: 'hareket' },
  diken:    { ad: 'Diken', grup: 'Oyun', s: [2, 0.8, 2], renk: '#9aa7b5', rol: 'tehlike', taban: true },
  kayit:    { ad: 'Kayıt noktası', grup: 'Oyun', renk: '#3fa7f0', rol: 'kayit', taban: true },
  bayrak:   { ad: 'Bitiş', grup: 'Oyun', renk: '#ffd23f', rol: 'bitis', taban: true },
  agac:     { ad: 'Ağaç', grup: 'Süs', renk: '#3f9b46', kati: true, taban: true },
  kaya:     { ad: 'Kaya', grup: 'Süs', s: [1.6, 1.2, 1.6], renk: '#8d95a0', kati: true },
  bulut:    { ad: 'Bulut', grup: 'Süs', s: [3, 3, 3], renk: '#ffffff' },
};

/** Roller: Unity'deki hazır bileşenlerin karşılığı. ayar: [anahtar, etiket, varsayılan, adım] */
export const ROLLER = {
  yok:     { ad: 'Yok', ayar: [] },
  oyuncu:  { ad: 'Oyuncu', ayar: [['hiz', 'Hız', 6.5, 0.5], ['ziplama', 'Zıplama gücü', 11, 0.5], ['can', 'Can', 3, 1], ['cift', 'Zıplama sayısı', 2, 1]] },
  topla:   { ad: 'Toplanır (puan)', ayar: [['puan', 'Puan', 1, 1]] },
  can:     { ad: 'Can verir', ayar: [['miktar', 'Miktar', 1, 1]] },
  dusman:  { ad: 'Düşman', ayar: [['hiz', 'Hız', 2.2, 0.2], ['alan', 'Gezme alanı', 4, 0.5], ['gorus', 'Görüş mesafesi', 6, 0.5], ['hasar', 'Hasar', 1, 1]] },
  hareket: { ad: 'Gidip gelir', ayar: [['x', 'X yolu', 0, 1], ['y', 'Y yolu', 3, 1], ['z', 'Z yolu', 0, 1], ['sure', 'Süre (sn)', 4, 0.5]] },
  don:     { ad: 'Kendi etrafında döner', ayar: [['hiz', 'Derece/sn', 60, 10]] },
  zipla:   { ad: 'Zıplatır', ayar: [['guc', 'Güç', 18, 1]] },
  tehlike: { ad: 'Hasar verir', ayar: [['hasar', 'Hasar', 1, 1]] },
  kayit:   { ad: 'Kayıt noktası', ayar: [] },
  bitis:   { ad: 'Bitiş', ayar: [['gereken', 'Gereken puan', 0, 1]] },
};
export const DOKULAR = { duz: 'Düz renk', cim: 'Çim', toprak: 'Toprak', tas: 'Taş', tahta: 'Tahta' };

export function rolAyar(o, k) {
  if (o.ayar && Number.isFinite(o.ayar[k])) return o.ayar[k];
  const a = ROLLER[o.rol]?.ayar.find(x => x[0] === k);
  return a ? a[2] : 0;
}

// ---------------------------------------------------------------- dokular
let tohum = 7;
const rast = () => (tohum = (tohum * 16807) % 2147483647) / 2147483647;
const dokuBellek = {};
function doku(ad) {
  if (dokuBellek[ad] || typeof document === 'undefined') return dokuBellek[ad] || null;
  const N = 128, c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d');
  tohum = 7;
  g.fillStyle = '#fff'; g.fillRect(0, 0, N, N);
  const leke = (n, r, koyu, a) => {
    for (let i = 0; i < n; i++) {
      const x = rast() * N, y = rast() * N, q = r * (0.5 + rast());
      g.fillStyle = `rgba(${koyu},${a})`;
      for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) { // kenarlarda dikişsiz
        g.beginPath(); g.ellipse(x + dx, y + dy, q, q * 0.7, 0, 0, 7); g.fill();
      }
    }
  };
  if (ad === 'cim') { leke(26, 13, '40,90,20', 0.1); leke(50, 2, '255,255,180', 0.4); leke(50, 2, '20,70,20', 0.2); }
  if (ad === 'toprak') { leke(20, 14, '70,40,20', 0.13); leke(16, 4, '60,30,10', 0.25); }
  if (ad === 'tas') {
    g.fillStyle = 'rgba(40,45,60,.38)';
    for (let r = 0; r < 4; r++) { g.fillRect(0, r * 32, N, 3); for (let k = 0; k < 2; k++) g.fillRect((k * 64 + (r % 2) * 32), r * 32, 3, 32); }
    leke(26, 7, '40,45,60', 0.08);
  }
  if (ad === 'tahta') {
    for (let k = 0; k < 4; k++) { g.fillStyle = `rgba(80,40,10,${0.04 + 0.05 * (k % 3)})`; g.fillRect(0, k * 32, N, 32); }
    g.fillStyle = 'rgba(60,30,10,.5)';
    for (let k = 0; k < 4; k++) g.fillRect(0, k * 32, N, 3);
    g.fillStyle = 'rgba(60,30,10,.16)';
    for (let k = 0; k < 18; k++) g.fillRect(rast() * N, rast() * N, 20 + rast() * 40, 1.5);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return dokuBellek[ad] = t;
}

const malBellek = new Map();
export function mal(renk, d = 'duz', ek) {
  const k = renk + d + (ek ? JSON.stringify(ek) : '');
  if (!malBellek.has(k)) malBellek.set(k, new THREE.MeshLambertMaterial({ color: renk, map: d === 'duz' ? null : doku(d), ...ek }));
  return malBellek.get(k);
}

// ---------------------------------------------------------------- temel şekiller
/** Yüzün baktığı eksene göre, dünya ölçüsünde UV verir; ölçek değişince doku uzamaz. */
function dunyaUV(g, s) {
  g = g.index ? g.toNonIndexed() : g;
  const p = g.attributes.position, uv = new Float32Array(p.count * 2), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const S = new THREE.Vector3(...s);
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i).multiply(S); b.fromBufferAttribute(p, i + 1).multiply(S); c.fromBufferAttribute(p, i + 2).multiply(S);
    const n = b.clone().sub(a).cross(c.clone().sub(a)), x = Math.abs(n.x), y = Math.abs(n.y), z = Math.abs(n.z);
    [a, b, c].forEach((v, k) => {
      const q = y >= x && y >= z ? [v.x, v.z] : x > z ? [v.z, v.y] : [v.x, v.y];
      uv[(i + k) * 2] = q[0] / 2; uv[(i + k) * 2 + 1] = q[1] / 2;
    });
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}
function rampaGeo() {
  // Yandan üçgen: önde (+z) alçak, arkada (-z) yüksek
  const A = [-.5, -.5, .5], B = [.5, -.5, .5], C = [-.5, -.5, -.5], D = [.5, -.5, -.5], E = [-.5, .5, -.5], F = [.5, .5, -.5];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([A, B, F, A, F, E, C, E, F, C, F, D, A, C, D, A, D, B, A, E, C, B, D, F].flat(2), 3));
  g.computeVertexNormals();
  return g;
}
const GEO = {
  kutu: () => new THREE.BoxGeometry(1, 1, 1),
  rampa: rampaGeo,
  silindir: () => new THREE.CylinderGeometry(.5, .5, 1, 28),
  kure: () => new THREE.SphereGeometry(.5, 28, 18),
  koni: () => new THREE.ConeGeometry(.5, 1, 24),
};
const ortak = {};
const G = (ad, f) => ortak[ad] || (ortak[ad] = f());
const kureG = () => G('kure', () => new THREE.SphereGeometry(1, 20, 14));
const silG = () => G('sil', () => new THREE.CylinderGeometry(1, 1, 1, 14));

function ag(geo, m, p = [0, 0, 0], s = [1, 1, 1], r) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(...p); o.scale.set(...s);
  if (r) o.rotation.set(...r);
  o.castShadow = o.receiveShadow = true;
  return o;
}
const top = (m, p, s) => ag(kureG(), m, p, Array.isArray(s) ? s : [s, s, s]);
const koyu = (renk, k) => '#' + new THREE.Color(renk).multiplyScalar(k).getHexString();
const acik = (renk, k) => '#' + new THREE.Color(renk).lerp(new THREE.Color('#fff'), k).getHexString();

function temel(o, tip, dokuAdi = o.doku || 'duz') {
  const g = new THREE.Group(), cim = dokuAdi === 'cim', geo = dunyaUV(GEO[tip](), o.s);
  const govde = ag(geo, cim && tip !== 'kure' && tip !== 'rampa' && tip !== 'koni' ? mal('#a8744a', 'toprak') : mal(o.renk, dokuAdi));
  g.add(govde);
  if (cim && (tip === 'kutu' || tip === 'silindir')) {
    const h = Math.min(.35, o.s[1] * .6), t = [1 + .16 / o.s[0], h / o.s[1], 1 + .16 / o.s[2]];
    g.add(ag(dunyaUV(GEO[tip](), [o.s[0], h, o.s[2]]), mal(o.renk, 'cim'), [0, .5 - t[1] / 2 + .012 / o.s[1], 0], t));
  }
  return g;
}

// ---------------------------------------------------------------- karakterler
function eklem(ust, p) { const e = new THREE.Group(); e.position.set(...p); ust.add(e); return e; }

function ayi(renk) {
  const kok = new THREE.Group(), govde = eklem(kok, [0, .62, 0]);
  const k = mal(renk), a = mal(acik(renk, .55)), s = mal('#2a1c16'), b = mal('#ffffff'), at = mal('#2f7de0'), ko = mal(koyu(renk, .75));
  govde.add(top(k, [0, .02, 0], [.36, .42, .32]), top(a, [0, -.02, .1], [.26, .31, .25]), top(k, [0, -.12, -.32], .09));
  // atkı
  const atki = ag(G('atki', () => new THREE.TorusGeometry(.26, .075, 8, 22)), at, [0, .33, 0], [1, 1, 1], [Math.PI / 2, 0, 0]);
  const uc = eklem(govde, [.12, .32, -.24]);
  uc.add(ag(G('kutu', () => new THREE.BoxGeometry(1, 1, 1)), at, [0, -.14, -.05], [.13, .32, .04]));
  govde.add(atki);
  const bas = eklem(govde, [0, .42, .02]);
  bas.add(top(k, [0, .24, 0], [.37, .34, .33]), top(a, [0, .16, .27], [.18, .13, .13]), top(s, [0, .22, .39], [.07, .05, .045]));
  for (const x of [-1, 1]) {
    bas.add(top(k, [x * .27, .5, -.02], [.13, .13, .08]), top(a, [x * .27, .5, .04], [.075, .075, .05]));
    bas.add(top(s, [x * .15, .3, .29], [.045, .062, .035]), top(b, [x * .135, .325, .322], .017));
  }
  const kol = x => { const e = eklem(govde, [x * .33, .2, 0]); e.add(top(k, [x * .05, -.17, 0], [.115, .24, .125]), top(ko, [x * .06, -.36, .02], .11)); return e; };
  const bacak = x => { const e = eklem(kok, [x * .17, .36, 0]); e.add(top(k, [0, -.13, 0], [.14, .21, .15]), top(ko, [0, -.27, .06], [.14, .09, .19])); return e; };
  kok.userData.kemik = { govde, bas, solKol: kol(1), sagKol: kol(-1), solBacak: bacak(1), sagBacak: bacak(-1), atki: uc };
  return kok;
}
function dusman(renk) {
  const kok = new THREE.Group(), govde = eklem(kok, [0, .5, 0]), k = mal(renk), ko = mal(koyu(renk, .6)), b = mal('#ffffff'), s = mal('#1d1326');
  govde.add(top(k, [0, .08, 0], [.46, .44, .43]), top(mal(acik(renk, .35)), [0, -.05, .14], [.31, .27, .32]));
  for (const x of [-1, 1]) {
    govde.add(top(b, [x * .16, .2, .33], [.11, .13, .09]), top(s, [x * .14, .19, .405], [.05, .065, .035]));
    govde.add(ag(G('boynuz', () => new THREE.ConeGeometry(1, 1, 10)), mal('#ffe9b8'), [x * .25, .54, 0], [.08, .24, .08], [0, 0, -x * .45]));
    govde.add(ag(G('kutu', () => new THREE.BoxGeometry(1, 1, 1)), s, [x * .16, .35, .38], [.2, .045, .05], [0, 0, x * .45]));
  }
  const ayak = x => { const e = eklem(kok, [x * .2, .2, 0]); e.add(top(ko, [0, -.1, .05], [.15, .11, .2])); return e; };
  kok.userData.kemik = { govde, solBacak: ayak(1), sagBacak: ayak(-1) };
  return kok;
}

/** d: {hiz: 0..1.3, yerde, vy, saldiri: 1→0, inis: 1→0}. Kod ile canlandırır; her pozdan diğerine yumuşak geçer. */
export function canlandir(kok, d, dt) {
  const k = kok.userData.kemik;
  if (!k) return;
  const u = kok.userData, y = 1 - Math.exp(-14 * dt);
  u.t = (u.t || 0) + dt; u.faz = (u.faz || 0) + dt * (4 + 9 * d.hiz) * (d.hiz > .05 ? 1 : 0);
  const git = (n, x = 0, yy = 0, z = 0) => { n.rotation.x += (x - n.rotation.x) * y; n.rotation.y += (yy - n.rotation.y) * y; n.rotation.z += (z - n.rotation.z) * y; };
  if (u.gy === undefined) u.gy = k.govde.position.y;
  const s = Math.sin(u.faz), h = Math.min(1, d.hiz);
  if (!k.bas) { // düşman
    git(k.solBacak, s * .8 * h); git(k.sagBacak, -s * .8 * h); git(k.govde, .12 * h, 0, s * .12 * h);
    k.govde.position.y = u.gy + Math.abs(s) * .07 * h;
    const n = 1 + Math.sin(u.t * 3) * .03; k.govde.scale.set(1 / n, n, 1 / n);
    return;
  }
  let sy = 1 + Math.sin(u.t * 2.4) * .018, gy = 0;
  if (!d.yerde) {
    const yukari = d.vy > 0;
    git(k.solBacak, yukari ? -.9 : .35); git(k.sagBacak, yukari ? .5 : -.35);
    git(k.solKol, yukari ? -.4 : 0, 0, yukari ? 2.3 : 1.7 + Math.sin(u.t * 22) * .3); git(k.sagKol, yukari ? -.4 : 0, 0, yukari ? -2.3 : -1.7 - Math.sin(u.t * 22) * .3);
    git(k.govde, yukari ? .1 : .2); git(k.bas, yukari ? -.25 : .2); sy = yukari ? 1.07 : 1;
  } else if (h > .05) {
    git(k.solBacak, s * 1.05 * h); git(k.sagBacak, -s * 1.05 * h);
    git(k.solKol, -s * 1.15 * h, 0, .25); git(k.sagKol, s * 1.15 * h, 0, -.25);
    git(k.govde, .24 * h, s * .12 * h, Math.cos(u.faz) * .05); git(k.bas, -.16 * h, -s * .1 * h);
    gy = Math.abs(Math.cos(u.faz)) * .08 * h;
  } else {
    git(k.solBacak); git(k.sagBacak); git(k.solKol, 0, 0, .16 + Math.sin(u.t * 2.4) * .04); git(k.sagKol, 0, 0, -.16 - Math.sin(u.t * 2.4) * .04);
    git(k.govde); git(k.bas, Math.sin(u.t * 1.2) * .05, Math.sin(u.t * .7) * .28);
  }
  if (d.saldiri > 0) { // pençe: geniş savurma ve gövde dönüşü
    const a = 1 - d.saldiri;
    k.sagKol.rotation.set(-1.5, 0, -1.3 + a * 2.6); k.govde.rotation.y = -.7 + a * 1.6; k.solKol.rotation.set(.5, 0, .5);
  }
  if (d.inis > 0) { sy -= .22 * d.inis; gy -= .06 * d.inis; }
  git(k.atki, .15 + .9 * h + (d.yerde ? 0 : .6), 0, Math.sin(u.t * 9) * .15 * h);
  k.govde.position.y += (u.gy + gy - k.govde.position.y) * Math.min(1, y * 2);
  k.govde.scale.set(1 / Math.sqrt(sy), sy, 1 / Math.sqrt(sy));
}

// ---------------------------------------------------------------- hazır modeller
const OZEL = {
  ayi: o => ayi(o.renk),
  dusman: o => dusman(o.renk),
  bal: o => {
    const g = new THREE.Group(), pr = () => G('alti', () => new THREE.CylinderGeometry(1, 1, 1, 6));
    g.add(ag(pr(), mal(o.renk, 'duz', { emissive: '#5a2c00' }), [0, 0, 0], [.36, .16, .36], [Math.PI / 2, 0, 0]));
    g.add(ag(pr(), mal(acik(o.renk, .5), 'duz', { emissive: '#5a3a00' }), [0, 0, 0], [.23, .2, .23], [Math.PI / 2, 0, 0]));
    return g;
  },
  kalp: o => {
    const g = new THREE.Group(), m = mal(o.renk, 'duz', { emissive: '#4a0010' });
    const geo = G('kalp', () => {
      const s = new THREE.Shape(); s.moveTo(0, -.4); s.bezierCurveTo(-.65, .05, -.4, .5, 0, .2); s.bezierCurveTo(.4, .5, .65, .05, 0, -.4);
      const e = new THREE.ExtrudeGeometry(s, { depth: .14, bevelSize: .05, bevelThickness: .05, bevelSegments: 2 }); e.translate(0, 0, -.07); return e;
    });
    g.add(ag(geo, m)); return g;
  },
  yay: o => {
    const g = new THREE.Group();
    g.add(ag(silG(), mal('#4a5260'), [0, -.15, 0], [.44, .7, .44]), ag(silG(), mal(o.renk), [0, .36, 0], [.5, .28, .5]), ag(silG(), mal('#ffffff'), [0, .5, 0], [.3, .02, .3]));
    return g;
  },
  diken: o => {
    const g = new THREE.Group(), geo = G('boynuz', () => new THREE.ConeGeometry(1, 1, 10));
    g.add(ag(G('kutu', () => new THREE.BoxGeometry(1, 1, 1)), mal('#59616d'), [0, .06, 0], [1, .12, 1]));
    for (const x of [-.33, 0, .33]) for (const z of [-.33, 0, .33]) g.add(ag(geo, mal(o.renk), [x, .55, z], [.13, .9, .13]));
    return g;
  },
  kayit: o => {
    const g = new THREE.Group();
    const kure = top(mal(o.renk, 'duz', { emissive: koyu(o.renk, .35) }), [0, 1.25, 0], .26); kure.name = 'isik';
    g.add(ag(silG(), mal('#8d95a0'), [0, .12, 0], [.5, .24, .5]), ag(silG(), mal('#c98b4e'), [0, .6, 0], [.1, .9, .1]), kure);
    return g;
  },
  bayrak: o => {
    const g = new THREE.Group(), bez = eklem(g, [0, 2.45, 0]); bez.name = 'bez';
    bez.add(ag(G('kutu', () => new THREE.BoxGeometry(1, 1, 1)), mal(o.renk), [.62, 0, 0], [1.15, .75, .06]));
    g.add(ag(silG(), mal('#8d95a0'), [0, .1, 0], [.6, .2, .6]), ag(silG(), mal('#f3f5f7'), [0, 1.5, 0], [.07, 2.9, .07]), top(mal('#ffd23f'), [0, 3, 0], .13));
    return g;
  },
  agac: o => {
    const g = new THREE.Group(), y = mal(o.renk), y2 = mal(acik(o.renk, .14));
    g.add(ag(G('govde', () => new THREE.CylinderGeometry(.7, 1, 1, 10)), mal('#8a5a34'), [0, .8, 0], [.24, 1.6, .24]));
    g.add(top(y, [0, 2.1, 0], [1.05, .85, 1.05]), top(y2, [.1, 2.75, .05], [.78, .68, .78]), top(y, [-.45, 1.85, .35], .55), top(y2, [.5, 1.95, -.3], .52));
    return g;
  },
  kaya: o => {
    const g = new THREE.Group();
    g.add(ag(G('kaya', () => { const d = new THREE.DodecahedronGeometry(.54, 0); d.computeVertexNormals(); return d; }), mal(o.renk)));
    return g;
  },
  bulut: o => {
    const g = new THREE.Group(), m = mal(o.renk, 'duz', { emissive: '#8fa3b5' });
    g.add(top(m, [0, 0, 0], [.5, .26, .3]), top(m, [-.45, -.06, .03], [.32, .19, .23]), top(m, [.45, -.05, 0], [.36, .2, .25]), top(m, [.12, .16, 0], [.3, .24, .25]));
    g.traverse(x => { x.castShadow = x.receiveShadow = false; });
    return g;
  },
  su: o => {
    const m = ag(G('kutu', () => new THREE.BoxGeometry(1, 1, 1)), mal(o.renk, 'duz', { transparent: true, opacity: .78 }));
    m.castShadow = false;
    const g = new THREE.Group(); g.add(m); return g;
  },
};

/** Nesne verisinden 3B düğüm üretir. modeller: içe aktarılmış GLB'ler (id → gltf). */
export function dugumYap(o, modeller) {
  let g;
  if (o.tip === 'model') {
    g = new THREE.Group();
    const m = modeller?.[o.model];
    if (m) {
      const ic = iskeletKopyala(m.scene);
      const kutu = new THREE.Box3().setFromObject(ic, true), b = kutu.getSize(new THREE.Vector3()), c = kutu.getCenter(new THREE.Vector3());
      const k = 2 / (Math.max(b.x, b.y, b.z) || 1); // en uzun kenar 2 birim, taban y=0
      const tut = new THREE.Group(); tut.add(ic); tut.scale.setScalar(k); tut.position.set(-c.x * k, -kutu.min.y * k, -c.z * k);
      g.add(tut);
      ic.traverse(x => { if (x.isMesh) { x.castShadow = x.receiveShadow = true; x.frustumCulled = !x.isSkinnedMesh; } });
      g.userData.boy = [b.x * k, b.y * k, b.z * k]; g.userData.klipler = m.animations; g.userData.ic = ic;
    } else {
      g.add(ag(G('kutu', () => new THREE.BoxGeometry(1, 1, 1)), mal('#ff00aa'), [0, .5, 0])); g.userData.boy = [1, 1, 1];
    }
  } else if (OZEL[o.tip]) g = OZEL[o.tip](o);
  else g = temel(o, o.tip === 'platform' ? 'kutu' : GEO[o.tip] ? o.tip : 'kutu');
  g.position.set(...o.p);
  g.rotation.set(...o.r.map(THREE.MathUtils.degToRad), 'YXZ');
  g.scale.set(...o.s);
  g.traverse(x => { x.userData.nesne = o.id; });
  return g;
}

/** GLB klip adlarını duruma eşler (İngilizce/Türkçe adlar). */
export function klipBul(klipler, tur) {
  const d = { dur: /idle|stand|bekle|dur/i, kos: /run|sprint|ko[sş]/i, yuru: /walk|y[uü]r[uü]/i, zipla: /jump|z[iı]pla|fall/i, saldir: /attack|punch|slash|sald[iı]r/i };
  return klipler.find(k => d[tur].test(k.name)) || null;
}
