// Nesne kataloğu, roller, hazır modeller ve karakterin kendiliğinden hareketleri.
import * as THREE from 'three';
import { clone as iskeletKopyala } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { mal, ag, top, koyu, acik, silG, kutuG, koniG, G, eklem } from './parca.js';
import { KARAKTERLER, KAR_VARSAYILAN, karakterYap } from './karakter.js';
import { araziVeri, araziYap } from './arazi.js';

const GRI = '#a4a9b0';
/** Ekle menüsü. tip verilmezse anahtarın kendisi. s: ilk ölçek. */
export const KATALOG = {
  ...Object.fromEntries(Object.entries(KARAKTERLER).map(([k, v]) => ['k_' + k, { ad: v.ad, grup: 'Karakterler', tip: 'karakter', renk: v.renk, kar: v.kar, rol: 'konus' }])),
  dusman: { ad: 'Canavar', grup: 'Karakterler', renk: '#8b4fc4', rol: 'dusman' },
  kutu: { ad: 'Kutu', grup: 'Şekiller', s: [2, 2, 2], renk: GRI, doku: 'izgara', kati: true },
  zemin: { ad: 'Zemin', grup: 'Şekiller', tip: 'kutu', s: [20, 1, 20], renk: GRI, doku: 'izgara', kati: true },
  rampa: { ad: 'Rampa', grup: 'Şekiller', s: [4, 2, 5], renk: GRI, doku: 'izgara', kati: true },
  silindir: { ad: 'Silindir', grup: 'Şekiller', s: [2, 2, 2], renk: GRI, doku: 'izgara', kati: true },
  kure: { ad: 'Küre', grup: 'Şekiller', s: [2, 2, 2], renk: GRI, kati: true },
  koni: { ad: 'Koni', grup: 'Şekiller', s: [2, 3, 2], renk: GRI, kati: true },
  kapsul: { ad: 'Kapsül', grup: 'Şekiller', s: [1, 2, 1], renk: GRI, kati: true },
  halka: { ad: 'Halka', grup: 'Şekiller', s: [2, 2, 2], renk: GRI },
  grup: { ad: 'Boş grup', grup: 'Şekiller', renk: '#ffffff' },
  arazi: { ad: 'Arazi', grup: 'Dünya', renk: '#ffffff', kati: true },
  cimkutu: { ad: 'Çim blok', grup: 'Dünya', tip: 'kutu', s: [6, 2, 6], renk: '#6cc24a', doku: 'cim', kati: true },
  cimada: { ad: 'Çim ada', grup: 'Dünya', tip: 'silindir', s: [12, 3, 12], renk: '#6cc24a', doku: 'cim', kati: true },
  cimrampa: { ad: 'Çim rampa', grup: 'Dünya', tip: 'rampa', s: [4, 2, 5], renk: '#6cc24a', doku: 'cim', kati: true },
  taskutu: { ad: 'Taş blok', grup: 'Dünya', tip: 'kutu', s: [3, 1, 3], renk: '#b9c0cb', doku: 'tas', kati: true },
  tahtakutu: { ad: 'Tahta blok', grup: 'Dünya', tip: 'kutu', s: [3, .5, 3], renk: '#c98b4e', doku: 'tahta', kati: true },
  kumkutu: { ad: 'Kum blok', grup: 'Dünya', tip: 'kutu', s: [6, 2, 6], renk: '#ecd08a', doku: 'kum', kati: true },
  karkutu: { ad: 'Kar blok', grup: 'Dünya', tip: 'kutu', s: [6, 2, 6], renk: '#f7fbff', doku: 'kar', kati: true },
  su: { ad: 'Su', grup: 'Dünya', s: [20, 1, 20], renk: '#2fa8d8', rol: 'tehlike' },
  lav: { ad: 'Lav', grup: 'Dünya', tip: 'su', s: [10, 1, 10], renk: '#ff5a1f', rol: 'tehlike' },
  bal: { ad: 'Bal', grup: 'Oyun', renk: '#ffb51f', rol: 'topla' },
  para: { ad: 'Para', grup: 'Oyun', renk: '#ffd23f', rol: 'topla' },
  yildiz: { ad: 'Yıldız', grup: 'Oyun', renk: '#ffe14d', rol: 'topla' },
  kalp: { ad: 'Can', grup: 'Oyun', renk: '#f0445c', rol: 'can' },
  anahtar: { ad: 'Anahtar', grup: 'Oyun', renk: '#ffd23f', rol: 'anahtar' },
  kapi: { ad: 'Kapı', grup: 'Oyun', s: [2, 3, .4], renk: '#a8683a', rol: 'kapi', kati: true },
  sandik: { ad: 'Kırılır kasa', grup: 'Oyun', s: [1.2, 1.2, 1.2], renk: '#c98b4e', rol: 'kirilir', kati: true },
  yay: { ad: 'Trambolin', grup: 'Oyun', s: [2, 0.6, 2], renk: '#e8443a', rol: 'zipla', kati: true },
  platform: { ad: 'Hareketli platform', grup: 'Oyun', s: [3, 0.6, 3], renk: '#c98b4e', doku: 'tahta', kati: true, rol: 'hareket' },
  dusen: { ad: 'Düşen platform', grup: 'Oyun', tip: 'platform', s: [2.5, .4, 2.5], renk: '#d9a066', doku: 'tahta', kati: true, rol: 'dusen' },
  diken: { ad: 'Diken', grup: 'Oyun', s: [2, 0.8, 2], renk: '#9aa7b5', rol: 'tehlike' },
  isin: { ad: 'Işınlayıcı', grup: 'Oyun', renk: '#9b5cff', rol: 'isinla' },
  kayit: { ad: 'Kayıt noktası', grup: 'Oyun', renk: '#3fa7f0', rol: 'kayit' },
  bayrak: { ad: 'Bitiş', grup: 'Oyun', renk: '#ffd23f', rol: 'bitis' },
  agac: { ad: 'Ağaç', grup: 'Süs', renk: '#3f9b46', kati: true },
  cam: { ad: 'Çam', grup: 'Süs', renk: '#2f7d4f', kati: true },
  palmiye: { ad: 'Palmiye', grup: 'Süs', renk: '#4fae4a', kati: true },
  kaktus: { ad: 'Kaktüs', grup: 'Süs', renk: '#4f9b57', kati: true },
  cali: { ad: 'Çalı', grup: 'Süs', renk: '#57b04c' },
  cicek: { ad: 'Çiçek', grup: 'Süs', renk: '#f06a9b' },
  mantar: { ad: 'Mantar', grup: 'Süs', renk: '#e0453c', kati: true },
  kaya: { ad: 'Kaya', grup: 'Süs', s: [1.6, 1.2, 1.6], renk: '#8d95a0', kati: true },
  cit: { ad: 'Çit', grup: 'Süs', renk: '#c98b4e', kati: true },
  ev: { ad: 'Ev', grup: 'Süs', renk: '#d8513f', kati: true },
  varil: { ad: 'Varil', grup: 'Süs', renk: '#b5713a', kati: true },
  bulut: { ad: 'Bulut', grup: 'Süs', s: [3, 3, 3], renk: '#ffffff' },
  kilic: { ad: 'Kılıç', grup: 'Süs', renk: '#cfd8e3' },
  tabela: { ad: 'Yazı tabelası', grup: 'Süs', renk: '#c98b4e' },
  isik: { ad: 'Işık', grup: 'Süs', renk: '#ffd9a0' },
};
const TIPLER = new Set([...Object.entries(KATALOG).map(([k, v]) => v.tip || k), 'model', 'ayi']);
export const tipVar = t => TIPLER.has(t);

let sayac = 0;
export const yeniId = () => 'n' + Date.now().toString(36) + (sayac++).toString(36) + Math.random().toString(36).slice(2, 5);
export function yeniNesne(kat, p = [0, 0, 0], ek = {}) {
  if (kat === 'ayi') kat = 'k_ayi', ek = { rol: 'oyuncu', ...ek };
  const k = KATALOG[kat] || KATALOG['k_' + kat];
  if (!k) throw new Error('Bilinmeyen nesne türü: ' + kat);
  const tip = k.tip || kat;
  return { id: yeniId(), ad: k.ad, tip, p, r: [0, 0, 0], s: [...(k.s || [1, 1, 1])], renk: k.renk, doku: k.doku || 'duz', kati: !!k.kati, rol: k.rol || 'yok', ayar: {}, kod: '',
    ...(k.kar ? { kar: { ...k.kar } } : {}), ...(tip === 'arazi' ? { arazi: araziVeri() } : {}), ...(tip === 'tabela' ? { yazi: 'Merhaba!' } : {}), ...ek };
}

/** Roller: hazır bileşenler. ayar: [anahtar, etiket, varsayılan], metin: [anahtar, etiket, varsayılan] */
export const ROLLER = {
  yok: { ad: 'Yok', ayar: [] },
  oyuncu: { ad: 'Oyuncu', ayar: [['hiz', 'Hız', 6.5], ['ziplama', 'Zıplama gücü', 11], ['can', 'Can', 3], ['cift', 'Zıplama sayısı', 2]] },
  konus: { ad: 'Konuşan karakter', ayar: [], metin: [['soz', 'Sözü', 'Merhaba!']] },
  dusman: { ad: 'Düşman', ayar: [['hiz', 'Hız', 2.2], ['alan', 'Gezme alanı', 4], ['gorus', 'Görüş mesafesi', 6], ['hasar', 'Hasar', 1], ['can', 'Canı', 1]] },
  topla: { ad: 'Toplanır (puan)', ayar: [['puan', 'Puan', 1]] },
  can: { ad: 'Can verir', ayar: [['miktar', 'Miktar', 1]] },
  anahtar: { ad: 'Anahtar', ayar: [] },
  kapi: { ad: 'Kapı', ayar: [['anahtar', 'Gereken anahtar', 1], ['puan', 'Gereken puan', 0]] },
  kirilir: { ad: 'Vurunca kırılır', ayar: [['puan', 'Verdiği puan', 1]] },
  hareket: { ad: 'Gidip gelir', ayar: [['x', 'X yolu', 0], ['y', 'Y yolu', 3], ['z', 'Z yolu', 0], ['sure', 'Süre (sn)', 4]] },
  don: { ad: 'Kendi etrafında döner', ayar: [['hiz', 'Derece/sn', 60]] },
  dusen: { ad: 'Basınca düşer', ayar: [['sure', 'Bekleme (sn)', .6], ['geri', 'Geri gelme (sn)', 4]] },
  zipla: { ad: 'Zıplatır', ayar: [['guc', 'Güç', 18]] },
  tehlike: { ad: 'Hasar verir', ayar: [['hasar', 'Hasar', 1]] },
  isinla: { ad: 'Işınlar', ayar: [], metin: [['hedef', 'Hedefin adı', '']] },
  kayit: { ad: 'Kayıt noktası', ayar: [] },
  bitis: { ad: 'Bitiş', ayar: [['gereken', 'Gereken puan', 0]] },
};
export const DOKULAR = { duz: 'Düz renk', izgara: 'Izgara', cim: 'Çim', toprak: 'Toprak', kum: 'Kum', kar: 'Kar', tas: 'Taş', tahta: 'Tahta' };
export function rolAyar(o, k) { if (o.ayar && Number.isFinite(o.ayar[k])) return o.ayar[k]; const a = ROLLER[o.rol]?.ayar.find(x => x[0] === k); return a ? a[2] : 0; }
export function rolMetin(o, k) { if (typeof o.ayar?.[k] === 'string') return o.ayar[k]; const a = ROLLER[o.rol]?.metin?.find(x => x[0] === k); return a ? a[2] : ''; }

// ---------------------------------------------------------------- temel şekiller
/** Yüzün baktığı eksene göre, dünya ölçüsünde UV verir; ölçek değişince doku uzamaz. */
function dunyaUV(g, s) {
  g = g.index ? g.toNonIndexed() : g;
  const p = g.attributes.position, uv = new Float32Array(p.count * 2), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), S = new THREE.Vector3(...s);
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i).multiply(S); b.fromBufferAttribute(p, i + 1).multiply(S); c.fromBufferAttribute(p, i + 2).multiply(S);
    const n = b.clone().sub(a).cross(c.clone().sub(a)), x = Math.abs(n.x), y = Math.abs(n.y), z = Math.abs(n.z);
    [a, b, c].forEach((v, k) => { const q = y >= x && y >= z ? [v.x, v.z] : x > z ? [v.z, v.y] : [v.x, v.y]; uv[(i + k) * 2] = q[0] / 2; uv[(i + k) * 2 + 1] = q[1] / 2; });
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}
function rampaGeo() { // önde (+z) alçak, arkada (-z) yüksek
  const A = [-.5, -.5, .5], B = [.5, -.5, .5], C = [-.5, -.5, -.5], D = [.5, -.5, -.5], E = [-.5, .5, -.5], F = [.5, .5, -.5];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([A, B, F, A, F, E, C, E, F, C, F, D, A, C, D, A, D, B, A, E, C, B, D, F].flat(2), 3));
  g.computeVertexNormals();
  return g;
}
const GEO = {
  kutu: () => new THREE.BoxGeometry(1, 1, 1), rampa: rampaGeo, silindir: () => new THREE.CylinderGeometry(.5, .5, 1, 28), kure: () => new THREE.SphereGeometry(.5, 28, 18), koni: () => new THREE.ConeGeometry(.5, 1, 24),
  kapsul: () => { const g = new THREE.CapsuleGeometry(.5, 1, 8, 20); g.scale(1, .5, 1); return g; }, halka: () => new THREE.TorusGeometry(.4, .1, 12, 32),
};
function temel(o, tip, dokuAdi = o.doku || 'duz') {
  const g = new THREE.Group(), cimli = (dokuAdi === 'cim' || dokuAdi === 'kar') && (tip === 'kutu' || tip === 'silindir');
  g.add(ag(dunyaUV(GEO[tip](), o.s), cimli ? mal(dokuAdi === 'cim' ? '#a8744a' : '#8fa6c4', 'toprak') : mal(o.renk, dokuAdi)));
  if (cimli) {
    const h = Math.min(.35, o.s[1] * .6), t = [1 + .16 / o.s[0], h / o.s[1], 1 + .16 / o.s[2]];
    g.add(ag(dunyaUV(GEO[tip](), [o.s[0], h, o.s[2]]), mal(o.renk, dokuAdi), [0, .5 - t[1] / 2 + .012 / o.s[1], 0], t));
  }
  return g;
}

function canavar(renk) {
  const kok = new THREE.Group(), ic = eklem(kok, [0, 0, 0]), govde = eklem(ic, [0, .5, 0]), k = mal(renk), ko = mal(koyu(renk, .6)), b = mal('#ffffff'), s = mal('#1d1326');
  govde.add(top(k, [0, .08, 0], [.46, .44, .43]), top(mal(acik(renk, .35)), [0, -.05, .14], [.31, .27, .32]));
  for (const x of [-1, 1]) {
    govde.add(top(b, [x * .16, .2, .33], [.11, .13, .09]), top(s, [x * .14, .19, .405], [.05, .065, .035]));
    govde.add(ag(koniG(), mal('#ffe9b8'), [x * .25, .54, 0], [.08, .24, .08], [0, 0, -x * .45]), ag(kutuG(), s, [x * .16, .35, .38], [.2, .045, .05], [0, 0, x * .45]));
  }
  const ayak = x => { const e = eklem(ic, [x * .2, .2, 0]); e.add(top(ko, [0, -.1, .05], [.15, .11, .2])); return e; };
  kok.userData.kemik = { ic, govde, solBacak: ayak(1), sagBacak: ayak(-1) };
  return kok;
}

/** d: {hiz: 0..1.3, yerde, vy, saldiri: 1→0, inis: 1→0}. Her pozdan diğerine yumuşak geçer. */
export function canlandir(kok, d, dt) {
  const k = kok.userData.kemik;
  if (!k) return;
  const u = kok.userData, y = 1 - Math.exp(-14 * dt);
  u.t = (u.t || 0) + dt; u.faz = (u.faz || 0) + dt * (4 + 9 * d.hiz) * (d.hiz > .05 ? 1 : 0);
  const git = (n, x = 0, yy = 0, z = 0) => { if (!n) return; n.rotation.x += (x - n.rotation.x) * y; n.rotation.y += (yy - n.rotation.y) * y; n.rotation.z += (z - n.rotation.z) * y; };
  if (u.gy === undefined) u.gy = k.govde.userData.din?.p.y ?? k.govde.position.y;
  const s = Math.sin(u.faz), h = Math.min(1, d.hiz);
  if (!k.bas) {
    git(k.solBacak, s * .8 * h); git(k.sagBacak, -s * .8 * h); git(k.govde, .12 * h, 0, s * .12 * h);
    k.govde.position.y = u.gy + Math.abs(s) * .07 * h; const n = 1 + Math.sin(u.t * 3) * .03; k.govde.scale.set(1 / n, n, 1 / n);
    return;
  }
  let sy = 1 + Math.sin(u.t * 2.4) * .018, gy = 0;
  if (!d.yerde) {
    const yukari = d.vy > 0;
    git(k.solBacak, yukari ? -.9 : .35); git(k.sagBacak, yukari ? .5 : -.35);
    git(k.solKol, yukari ? -.4 : 0, 0, yukari ? 2.3 : 1.7 + Math.sin(u.t * 22) * .3); git(k.sagKol, yukari ? -.4 : 0, 0, yukari ? -2.3 : -1.7 - Math.sin(u.t * 22) * .3);
    git(k.govde, yukari ? .1 : .2); git(k.bas, yukari ? -.25 : .2); sy = yukari ? 1.07 : 1;
  } else if (h > .05) {
    git(k.solBacak, s * 1.05 * h); git(k.sagBacak, -s * 1.05 * h); git(k.solKol, -s * 1.15 * h, 0, .25); git(k.sagKol, s * 1.15 * h, 0, -.25);
    git(k.govde, .24 * h, s * .12 * h, Math.cos(u.faz) * .05); git(k.bas, -.16 * h, -s * .1 * h); gy = Math.abs(Math.cos(u.faz)) * .08 * h;
  } else {
    git(k.solBacak); git(k.sagBacak); git(k.solKol, 0, 0, .16 + Math.sin(u.t * 2.4) * .04); git(k.sagKol, 0, 0, -.16 - Math.sin(u.t * 2.4) * .04);
    git(k.govde); git(k.bas, Math.sin(u.t * 1.2) * .05, Math.sin(u.t * .7) * .28);
  }
  if (d.saldiri > 0) { const a = 1 - d.saldiri; k.sagKol.rotation.set(-1.5, 0, -1.3 + a * 2.6); k.govde.rotation.y = -.7 + a * 1.6; k.solKol.rotation.set(.5, 0, .5); }
  if (d.inis > 0) { sy -= .22 * d.inis; gy -= .06 * d.inis; }
  git(k.atki, .15 + .9 * h + (d.yerde ? 0 : .6), 0, Math.sin(u.t * 9) * .15 * h); git(k.kuyruk, h * .15, Math.sin(u.t * (3 + 8 * h)) * .35);
  k.govde.position.y += (u.gy + gy - k.govde.position.y) * Math.min(1, y * 2); k.govde.scale.set(1 / Math.sqrt(sy), sy, 1 / Math.sqrt(sy));
}

// ---------------------------------------------------------------- hazır modeller
const grup = (...m) => { const g = new THREE.Group(); g.add(...m); return g; };
const parlak = (r, k = .35) => mal(r, 'duz', { emissive: koyu(r, k) });
function yaziDoku(yazi) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#fff4dc'; g.fillRect(0, 0, 512, 256); g.fillStyle = '#3a2412'; g.textAlign = 'center'; g.textBaseline = 'middle';
  let b = 84, l = []; for (; b > 18; b -= 6) { g.font = `800 ${b}px system-ui,sans-serif`; l = ['']; for (const k of String(yazi).split(/\s+/)) { const y = (l.at(-1) + ' ' + k).trim(); if (g.measureText(y).width > 460 && l.at(-1)) l.push(k); else l[l.length - 1] = y; } if (l.length * b * 1.12 < 236 && l.every(x => g.measureText(x).width < 480)) break; }
  l.forEach((x, i) => g.fillText(x, 256, 128 + (i - (l.length - 1) / 2) * b * 1.12)); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const OZEL = {
  ayi: o => karakterYap({ ...o, kar: KAR_VARSAYILAN }), karakter: karakterYap, dusman: o => canavar(o.renk), arazi: araziYap, grup: () => new THREE.Group(),
  bal: o => { const pr = G('alti', () => new THREE.CylinderGeometry(1, 1, 1, 6)); return grup(ag(pr, mal(o.renk, 'duz', { emissive: '#5a2c00' }), [0, 0, 0], [.36, .16, .36], [Math.PI / 2, 0, 0]), ag(pr, mal(acik(o.renk, .5), 'duz', { emissive: '#5a3a00' }), [0, 0, 0], [.23, .2, .23], [Math.PI / 2, 0, 0])); },
  para: o => grup(ag(silG(), parlak(o.renk), [0, 0, 0], [.36, .08, .36], [Math.PI / 2, 0, 0]), ag(silG(), parlak(koyu(o.renk, .8)), [0, 0, 0], [.25, .1, .25], [Math.PI / 2, 0, 0])),
  yildiz: o => grup(ag(G('yildiz', () => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, r = i % 2 ? .2 : .44; s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); } const e = new THREE.ExtrudeGeometry(s, { depth: .12, bevelSize: .03, bevelThickness: .03, bevelSegments: 1 }); e.translate(0, 0, -.06); return e; }), parlak(o.renk))),
  kalp: o => grup(ag(G('kalp', () => { const s = new THREE.Shape(); s.moveTo(0, -.4); s.bezierCurveTo(-.65, .05, -.4, .5, 0, .2); s.bezierCurveTo(.4, .5, .65, .05, 0, -.4); const e = new THREE.ExtrudeGeometry(s, { depth: .14, bevelSize: .05, bevelThickness: .05, bevelSegments: 2 }); e.translate(0, 0, -.07); return e; }), mal(o.renk, 'duz', { emissive: '#4a0010' }))),
  anahtar: o => { const m = parlak(o.renk); return grup(ag(G('halkak', () => new THREE.TorusGeometry(.17, .055, 8, 18)), m, [0, .25, 0]), ag(kutuG(), m, [0, -.12, 0], [.09, .5, .09]), ag(kutuG(), m, [.11, -.32, 0], [.18, .08, .08]), ag(kutuG(), m, [.09, -.18, 0], [.13, .07, .08])); },
  kapi: o => grup(ag(dunyaUV(GEO.kutu(), o.s), mal(o.renk, 'tahta')), ...[-.36, .36].map(y => ag(kutuG(), mal('#59616d'), [0, y, 0], [1.02, .07, 1.15])), ag(kureG2(), mal('#ffd23f'), [.33, 0, .6], [.06, .04, .25])),
  sandik: o => { const m = mal(koyu(o.renk, .62)); return grup(ag(dunyaUV(GEO.kutu(), o.s), mal(o.renk, 'tahta')), ...[-.46, .46].flatMap(a => [-.46, .46].flatMap(b => [ag(kutuG(), m, [a, b, 0], [.1, .1, 1.03]), ag(kutuG(), m, [a, 0, b], [.1, 1.03, .1]), ag(kutuG(), m, [0, a, b], [1.03, .1, .1])]))); },
  yay: o => grup(ag(silG(), mal('#4a5260'), [0, -.15, 0], [.44, .7, .44]), ag(silG(), mal(o.renk), [0, .36, 0], [.5, .28, .5]), ag(silG(), mal('#ffffff'), [0, .5, 0], [.3, .02, .3])),
  diken: o => { const g = grup(ag(kutuG(), mal('#59616d'), [0, .06, 0], [1, .12, 1])); for (const x of [-.33, 0, .33]) for (const z of [-.33, 0, .33]) g.add(ag(koniG(), mal(o.renk), [x, .55, z], [.13, .9, .13])); return g; },
  isin: o => { const h = ag(G('halkai', () => new THREE.TorusGeometry(.8, .09, 10, 32)), parlak(o.renk, .6), [0, 1.05, 0]), i = ag(G('daire', () => new THREE.CircleGeometry(.76, 28)), new THREE.MeshBasicMaterial({ color: o.renk, transparent: true, opacity: .5, side: THREE.DoubleSide }), [0, 1.05, 0]); i.castShadow = false; i.name = 'don'; return grup(h, i, ag(silG(), mal('#59616d'), [0, .08, 0], [.7, .16, .4])); },
  kayit: o => { const kure = top(parlak(o.renk), [0, 1.25, 0], .26); kure.name = 'isik'; return grup(ag(silG(), mal('#8d95a0'), [0, .12, 0], [.5, .24, .5]), ag(silG(), mal('#c98b4e'), [0, .6, 0], [.1, .9, .1]), kure); },
  bayrak: o => { const g = new THREE.Group(), bez = eklem(g, [0, 2.45, 0]); bez.name = 'bez'; bez.add(ag(kutuG(), mal(o.renk), [.62, 0, 0], [1.15, .75, .06])); g.add(ag(silG(), mal('#8d95a0'), [0, .1, 0], [.6, .2, .6]), ag(silG(), mal('#f3f5f7'), [0, 1.5, 0], [.07, 2.9, .07]), top(mal('#ffd23f'), [0, 3, 0], .13)); return g; },
  agac: o => { const y = mal(o.renk), y2 = mal(acik(o.renk, .14)); return grup(govdeA(.24, 1.6), top(y, [0, 2.1, 0], [1.05, .85, 1.05]), top(y2, [.1, 2.75, .05], [.78, .68, .78]), top(y, [-.45, 1.85, .35], .55), top(y2, [.5, 1.95, -.3], .52)); },
  cam: o => grup(govdeA(.2, 1), ...[0, 1, 2].map(i => ag(koniG(), mal(i % 2 ? acik(o.renk, .1) : o.renk), [0, 1.35 + i * .72, 0], [1.05 - i * .26, 1.25, 1.05 - i * .26]))),
  palmiye: o => { const g = new THREE.Group(); for (let i = 0; i < 6; i++) g.add(ag(silG(), mal(i % 2 ? '#9a6a3e' : '#8a5a34'), [i * i * .018, .25 + i * .48, 0], [.17 - i * .012, .5, .17 - i * .012], [0, 0, -i * .05])); for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2, e = eklem(g, [.45, 2.95, 0]); e.rotation.y = a; e.add(top(mal(i % 2 ? o.renk : acik(o.renk, .12)), [0, -.06, .62], [.2, .05, .68])); e.children[0].rotation.x = .38; } g.add(top(mal('#6b4226'), [.6, 2.8, .1], .13), top(mal('#6b4226'), [.35, 2.8, -.1], .13)); return g; },
  kaktus: o => { const m = mal(o.renk); return grup(ag(GEOK(), m, [0, .95, 0], [.6, .95, .6]), ag(GEOK(), m, [.42, 1.15, 0], [.34, .4, .34]), top(m, [.28, .92, 0], [.22, .12, .13]), ag(GEOK(), m, [-.42, .95, 0], [.34, .35, .34]), top(m, [-.28, .75, 0], [.22, .12, .13]), top(mal('#f06a9b'), [0, 1.93, 0], .11)); },
  cali: o => grup(top(mal(o.renk), [0, .3, 0], [.5, .38, .5]), top(mal(acik(o.renk, .12)), [.38, .24, .1], .3), top(mal(koyu(o.renk, .88)), [-.36, .24, -.05], .32)),
  cicek: o => grup(ag(silG(), mal('#4f9b46'), [0, .25, 0], [.03, .5, .03]), ...[0, 1, 2, 3, 4].map(i => top(mal(o.renk), [Math.sin(i * 1.257) * .13, .55 + Math.cos(i * 1.257) * .13, 0], [.085, .085, .04])), top(mal('#ffd23f'), [0, .55, .02], [.075, .075, .05])),
  mantar: o => grup(ag(silG(), mal('#f6e9d2'), [0, .35, 0], [.2, .7, .2]), top(mal(o.renk), [0, .75, 0], [.6, .38, .6]), ...[[0, 1.1, .1], [.35, .92, .2], [-.3, .95, .25], [.1, .93, -.4], [-.42, .85, -.15]].map(p => top(mal('#ffffff'), p, [.1, .06, .1]))),
  kaya: o => grup(ag(G('kaya', () => { const d = new THREE.DodecahedronGeometry(.54, 0); d.computeVertexNormals(); return d; }), mal(o.renk))),
  cit: o => { const m = mal(o.renk, 'tahta'); return grup(...[-.8, 0, .8].map(x => ag(kutuG(), m, [x, .5, 0], [.16, 1, .16])), ...[.35, .75].map(y => ag(kutuG(), m, [0, y, 0], [2, .14, .08]))); },
  ev: o => { const c = ag(G('cati', () => { const g = new THREE.ConeGeometry(1, 1, 4); g.rotateY(Math.PI / 4); return g; }), mal(o.renk), [0, 3.35, 0], [2.9, 1.7, 2.7]); return grup(ag(kutuG(), mal('#fbeed6'), [0, 1.25, 0], [3.4, 2.5, 3.1]), c, ag(kutuG(), mal('#7a4a28'), [0, .8, 1.56], [.8, 1.6, .08]), top(mal('#ffd23f'), [.26, .8, 1.62], .05), ...[-1.1, 1.1].flatMap(x => [ag(kutuG(), mal('#7a4a28'), [x, 1.5, 1.55], [.78, .78, .06]), ag(kutuG(), mal('#9fdcff', 'duz', { emissive: '#23495c' }), [x, 1.5, 1.57], [.62, .62, .06])]), ag(kutuG(), mal('#a5574a'), [.9, 3.5, -.5], [.42, 1.2, .42])); },
  varil: o => grup(ag(silG(), mal(o.renk, 'tahta'), [0, .55, 0], [.42, 1.1, .42]), ...[.2, .9].map(y => ag(silG(), mal('#59616d'), [0, y, 0], [.44, .09, .44]))),
  bulut: o => { const m = mal(o.renk, 'duz', { emissive: '#8fa3b5' }), g = grup(top(m, [0, 0, 0], [.5, .26, .3]), top(m, [-.45, -.06, .03], [.32, .19, .23]), top(m, [.45, -.05, 0], [.36, .2, .25]), top(m, [.12, .16, 0], [.3, .24, .25])); g.traverse(x => { x.castShadow = x.receiveShadow = false; }); return g; },
  kilic: o => grup(ag(kutuG(), mal(o.renk, 'duz', { emissive: '#30363d' }), [0, .62, 0], [.11, .85, .035]), ag(koniG(), mal(o.renk, 'duz', { emissive: '#30363d' }), [0, 1.12, 0], [.06, .16, .02]), ag(kutuG(), mal('#ffd23f'), [0, .18, 0], [.34, .07, .09]), ag(silG(), mal('#6b4226'), [0, 0, 0], [.04, .3, .04])),
  tabela: o => { const m = mal(o.renk, 'tahta'), y = ag(G('duzlem', () => new THREE.PlaneGeometry(1, 1)), new THREE.MeshLambertMaterial({ map: yaziDoku(o.yazi ?? 'Merhaba!') }), [0, 1.45, .066], [1.7, .85, 1]); y.castShadow = false; return grup(ag(kutuG(), m, [0, .6, -.02], [.16, 1.2, .12]), ag(kutuG(), m, [0, 1.45, 0], [1.9, 1.05, .12]), y); },
  isik: o => { const i = new THREE.PointLight(o.renk, 14, 14, 1.6), k = ag(kureG2(), new THREE.MeshBasicMaterial({ color: o.renk }), [0, 0, 0], [.14, .14, .14]); k.castShadow = false; return grup(i, k); },
  su: o => { const lav = parseInt(o.renk.slice(1, 3), 16) > parseInt(o.renk.slice(5, 7), 16) + 60, m = ag(kutuG(), mal(o.renk, 'duz', lav ? { emissive: koyu(o.renk, .7) } : { transparent: true, opacity: .78 })); m.castShadow = false; return grup(m); },
};
function kureG2() { return G('kure', () => new THREE.SphereGeometry(1, 20, 14)); }
function GEOK() { return G('kaps', () => { const g = new THREE.CapsuleGeometry(.5, 1, 6, 14); return g; }); }
function govdeA(r, h) { return ag(G('govde', () => new THREE.CylinderGeometry(.7, 1, 1, 10)), mal('#8a5a34'), [0, h / 2, 0], [r, h, r]); }

/** Nesne verisinden 3B düğüm üretir. modeller: içe aktarılmış GLB'ler (id → gltf). */
export function dugumYap(o, modeller) {
  let g;
  if (o.tip === 'model') {
    g = new THREE.Group(); const m = modeller?.[o.model];
    if (m) {
      const ic = iskeletKopyala(m.scene), kutu = new THREE.Box3().setFromObject(ic, true), b = kutu.getSize(new THREE.Vector3()), c = kutu.getCenter(new THREE.Vector3()), k = 2 / (Math.max(b.x, b.y, b.z) || 1); // en uzun kenar 2 birim, taban y=0
      const tut = new THREE.Group(); tut.add(ic); tut.scale.setScalar(k); tut.position.set(-c.x * k, -kutu.min.y * k, -c.z * k); g.add(tut);
      ic.traverse(x => { if (x.isMesh) { x.castShadow = x.receiveShadow = true; x.frustumCulled = !x.isSkinnedMesh; } });
      g.userData.boy = [b.x * k, b.y * k, b.z * k]; g.userData.klipler = m.animations; g.userData.ic = ic;
    } else { g.add(ag(kutuG(), mal('#ff00aa'), [0, .5, 0])); g.userData.boy = [1, 1, 1]; }
  } else if (OZEL[o.tip]) g = OZEL[o.tip](o);
  else g = temel(o, o.tip === 'platform' ? 'kutu' : GEO[o.tip] ? o.tip : 'kutu');
  if (!g.userData.kemik && (o.rol === 'oyuncu' || o.rol === 'dusman' || o.rol === 'konus')) { const ic = new THREE.Group(); ic.add(...g.children); g.add(ic); g.userData.icGrup = ic; } // yerini oyun belirler, animasyon içini oynatır
  g.position.set(...o.p); g.rotation.set(...o.r.map(THREE.MathUtils.degToRad), 'YXZ'); g.scale.set(...o.s);
  g.traverse(x => { x.userData.nesne = o.id; });
  return g;
}
/** Çocuğun bağlanacağı yer: ebeveynin kendisi ya da seçilen kemiği. */
export const baglantiYeri = (g, kemik) => g.userData.kemik?.[kemik] || g;

/** GLB klip adlarını duruma eşler (İngilizce/Türkçe adlar). */
export function klipBul(klipler, tur) {
  const d = { dur: /idle|stand|bekle|dur/i, kos: /run|sprint|ko[sş]/i, yuru: /walk|y[uü]r[uü]/i, zipla: /jump|z[iı]pla|fall/i, saldir: /attack|punch|slash|sald[iı]r/i };
  return klipler.find(k => d[tur].test(k.name)) || null;
}
