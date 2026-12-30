// Dokunmatik sahne editörü. Oyunun kendisi window.Motor içinde.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';

const M = window.Motor, $ = id => document.getElementById(id);
const { KATALOG, ROLLER, DOKULAR } = M;
let proje, secili = null, modeller = {}, dugumler = new Map(), oyun = null, sekme = 'ozellik', arac = 'translate', yapis = true;
const gecmis = []; let konum = -1;

function el(t, oz = {}, ...cocuk) {
  const e = document.createElement(t);
  for (const [k, v] of Object.entries(oz)) k.startsWith('on') ? e.addEventListener(k.slice(2), v) : k in e && k !== 'list' ? (e[k] = v) : e.setAttribute(k, v);
  e.append(...cocuk.filter(c => c != null)); return e;
}
let bT; const bildir = t => { const b = $('bildir'); b.textContent = t; b.style.opacity = 1; clearTimeout(bT); bT = setTimeout(() => (b.style.opacity = 0), 2600); };

// ---------------------------------------------------------------- kayıt (IndexedDB: büyük modeller sığar)
const vt = () => new Promise((ok, no) => { const r = indexedDB.open('scp-motor', 1); r.onupgradeneeded = () => r.result.createObjectStore('p'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
async function vtIs(mod, f) { const d = await vt(); try { return await new Promise((ok, no) => { const t = d.transaction('p', mod), r = f(t.objectStore('p')); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error); }); } finally { d.close(); } }
let kT, kayitUyari = false;
function kaydet() { clearTimeout(kT); kT = setTimeout(kaydetSimdi, 400); }
function kaydetSimdi() {
  clearTimeout(kT);
  return vtIs('readwrite', s => s.put(proje, 'son')).catch(() => { if (!kayitUyari) { kayitUyari = true; bildir('Otomatik kayıt çalışmıyor. Projeni menüden kaydet.'); } });
}

/** Dışarıdan gelen projeyi doğrular, eksikleri tamamlar. */
function duzelt(p) {
  if (!p || !Array.isArray(p.nesneler)) throw new Error('Bu bir motor projesi değil');
  const say = (x, v) => (Number.isFinite(x) ? x : v), uc = (a, v) => [0, 1, 2].map(i => say(a?.[i], v));
  const renk = (r, v) => (/^#[0-9a-f]{6}$/i.test(r) ? r : v), o = p.ortam || {}, idler = new Set();
  return {
    surum: 1, ad: String(p.ad || 'Oyun').slice(0, 40), modeller: p.modeller && typeof p.modeller === 'object' ? p.modeller : {},
    ortam: { gokUst: renk(o.gokUst, M.ORTAM.gokUst), gokAlt: renk(o.gokAlt, M.ORTAM.gokAlt), isik: say(o.isik, 1), sis: say(o.sis, .35), altSinir: say(o.altSinir, -14) },
    nesneler: p.nesneler.filter(n => n && (KATALOG[n.tip] || n.tip === 'model')).map(n => {
      const id = typeof n.id === 'string' && !idler.has(n.id) ? n.id : M.yeniId(); idler.add(id);
      return { id, ad: String(n.ad || 'Nesne'), tip: n.tip, ...(n.model ? { model: String(n.model) } : {}), p: uc(n.p, 0), r: uc(n.r, 0), s: uc(n.s, 1).map(x => x || 1), renk: renk(n.renk, '#cccccc'), doku: DOKULAR[n.doku] ? n.doku : 'duz', kati: !!n.kati, rol: ROLLER[n.rol] ? n.rol : 'yok', ayar: { ...(n.ayar || {}) }, kod: String(n.kod || '') };
    }),
  };
}

// ---------------------------------------------------------------- görünüm
const gor = $('gorunum'), ciz = M.cizer(gor); gor.prepend(ciz.domElement);
const kam = new THREE.PerspectiveCamera(55, 1, .1, 1500); kam.position.set(16, 15, 24);
const tasi = new TransformControls(kam, ciz.domElement); // yörüngeden önce: tutamak dokunuşu ilk buraya gelsin
const yor = new OrbitControls(kam, ciz.domElement);
yor.target.set(0, 1, -4); yor.maxDistance = 300; yor.minDistance = 2; yor.enableDamping = true; yor.dampingFactor = .15;
tasi.setSize(matchMedia('(pointer:coarse)').matches ? 1.25 : .95);
const yard = new THREE.Group(), izgara = new THREE.GridHelper(120, 60, '#ffffff', '#ffffff');
izgara.material.transparent = true; izgara.material.opacity = .22; izgara.material.depthWrite = false;
const kutu = new THREE.BoxHelper(new THREE.Object3D(), '#ffc62e'); kutu.material.depthTest = false; kutu.material.transparent = true;
yard.add(izgara, kutu, tasi.getHelper());
let sahne = new THREE.Scene(), ortam, kirli = true;
const ciz1 = () => (kirli = true);
yor.addEventListener('change', ciz1); tasi.addEventListener('change', ciz1);

function sahneKur() {
  tasi.detach(); sahne = new THREE.Scene(); dugumler.clear();
  ortam = M.ortamKur(sahne, proje.ortam); sahne.fog = null; sahne.add(yard);
  for (const o of proje.nesneler) dugumKur(o);
  secimGoster();
}
function dugumKur(o) {
  const e = dugumler.get(o.id); if (e) sahne.remove(e);
  const g = M.dugumYap(o, modeller); dugumler.set(o.id, g); sahne.add(g); ciz1(); return g;
}
function yenile(o) { dugumKur(o); if (secili === o.id) secimGoster(); }

(function dongu() {
  requestAnimationFrame(dongu);
  if (oyun) return;
  yor.update();
  const b = gor.clientWidth, y = gor.clientHeight, r = ciz.getSize(new THREE.Vector2());
  if (b && y && (r.x !== b || r.y !== y)) { ciz.setSize(b, y, false); kam.aspect = b / y; kam.updateProjectionMatrix(); kirli = true; }
  if (!kirli || !ortam) return;
  kirli = false; ortam.odak(yor.target); if (secili) kutu.update(); ciz.render(sahne, kam);
})();

const bulO = id => proje.nesneler.find(o => o.id === id);
function sec(id, panelAc = true) {
  secili = id; secimGoster();
  if (id && panelAc) sekme = 'ozellik';
  panel();
}
function secimGoster() {
  const g = secili && dugumler.get(secili);
  if (g) { tasi.attach(g); kutu.setFromObject(g); } else { secili = null; tasi.detach(); }
  kutu.visible = !!g; $('secim').classList.toggle('var', !!g); ciz1();
}
function yapisAyar() { tasi.setTranslationSnap(yapis ? .5 : null); tasi.setRotationSnap(yapis ? Math.PI / 12 : null); tasi.setScaleSnap(yapis ? .25 : null); }

let surukle = false;
tasi.addEventListener('dragging-changed', e => {
  yor.enabled = !e.value; surukle = e.value;
  if (!e.value && secili) { const o = bulO(secili); dugumdenAl(o); yenile(o); panel(); isle(); }
});
tasi.addEventListener('objectChange', () => { if (surukle && secili && sekme === 'ozellik') { const o = bulO(secili); dugumdenAl(o); for (const i of $('ic').querySelectorAll('[data-v]')) { const [k, n] = i.dataset.v.split('.'); i.value = o[k][n]; } } });
const yuv = x => Math.round(x * 1000) / 1000;
function dugumdenAl(o) {
  const g = dugumler.get(o.id), e = new THREE.Euler().setFromQuaternion(g.quaternion, 'YXZ');
  o.p = g.position.toArray().map(yuv); o.r = [e.x, e.y, e.z].map(x => yuv(THREE.MathUtils.radToDeg(x))); o.s = g.scale.toArray().map(x => yuv(Math.max(.05, Math.abs(x))));
}
// dokununca seç (sürüklemeden ayırt et)
let bas = null;
ciz.domElement.addEventListener('pointerdown', e => { bas = bas || !e.isPrimary ? { iptal: true } : { x: e.clientX, y: e.clientY, tut: tasi.dragging }; });
ciz.domElement.addEventListener('pointercancel', () => (bas = null));
ciz.domElement.addEventListener('pointerup', e => {
  const b = bas; bas = null;
  if (!b || b.iptal || b.tut || surukle || Math.hypot(e.clientX - b.x, e.clientY - b.y) > 8) return;
  const k = ciz.domElement.getBoundingClientRect(), r = new THREE.Raycaster();
  r.setFromCamera(new THREE.Vector2((e.clientX - k.left) / k.width * 2 - 1, 1 - (e.clientY - k.top) / k.height * 2), kam);
  const v = r.intersectObjects([...dugumler.values()], true);
  sec(v.length ? v[0].object.userData.nesne : null);
});

// ---------------------------------------------------------------- geri al / yinele
const anlik = () => JSON.stringify({ ad: proje.ad, ortam: proje.ortam, nesneler: proje.nesneler });
function isle() {
  const a = anlik(); if (a === gecmis[konum]) return;
  gecmis.splice(konum + 1); gecmis.push(a); if (gecmis.length > 80) gecmis.shift(); konum = gecmis.length - 1; gecmisGoster(); kaydet();
}
function gecmisGoster() { $('geri').disabled = konum <= 0; $('ileri').disabled = konum >= gecmis.length - 1; }
function gecmisGit(n) {
  if (konum + n < 0 || konum + n >= gecmis.length) return;
  konum += n; Object.assign(proje, JSON.parse(gecmis[konum])); $('ad').value = proje.ad; sahneKur(); panel(); gecmisGoster(); kaydet();
}

// ---------------------------------------------------------------- panel
const alan = (ad, ...g) => el('div', { className: 'al' }, el('span', { textContent: ad }), ...g);
function sayi(deger, adim, f, ek = {}) {
  const i = el('input', { type: 'number', value: deger, step: 'any', inputMode: 'decimal', ...ek });
  i.addEventListener('change', () => { const v = parseFloat(i.value); if (Number.isFinite(v)) { f(v); isle(); } else i.value = deger; });
  return i;
}
function secimK(secenek, deger, f, ad) { const s = el('select', { ariaLabel: ad }); for (const [k, v] of secenek) s.append(el('option', { value: k, textContent: v, selected: k === deger })); s.addEventListener('change', () => { f(s.value); isle(); }); return s; }
const renkK = (deger, f, ad) => el('input', { type: 'color', value: deger, ariaLabel: ad, oninput: e => f(e.target.value), onchange: isle });

function panel() {
  for (const b of $('sekme').querySelectorAll('[data-s]')) b.classList.toggle('on', b.dataset.s === sekme);
  const ic = $('ic'), kay = ic.dataset.s === sekme + secili ? ic.scrollTop : 0; ic.dataset.s = sekme + secili;
  ic.replaceChildren(...({ liste, ozellik, ortam: ortamP })[sekme]()); ic.scrollTop = kay;
}
function liste() {
  if (!proje.nesneler.length) return [el('p', { className: 'not', textContent: 'Sahne boş. "Ekle" ile başla.' })];
  return proje.nesneler.map(o => { const i = el('i'); i.style.background = o.renk; return el('button', { className: 'sat' + (o.id === secili ? ' on' : ''), onclick: () => { sec(o.id, false); odakla(); } }, i, el('span', { textContent: o.ad }), el('small', { textContent: (o.kod.trim() ? 'script ' : '') + (o.rol !== 'yok' ? ROLLER[o.rol].ad : '') })); });
}
function ozellik() {
  const o = secili && bulO(secili);
  if (!o) return [el('p', { className: 'not', textContent: 'Bir nesneye dokunup seç. Tek parmak kamerayı döndürür, iki parmak kaydırır ve yakınlaştırır.' })];
  const uclu = (ad, k) => alan(ad, el('div', { className: 'uc' }, ...['X', 'Y', 'Z'].map((e, n) => el('div', { 'data-e': e }, sayi(o[k][n], 1, v => { o[k][n] = k === 's' ? Math.max(.05, Math.abs(v)) : v; yenile(o); }, { 'data-v': k + '.' + n, ariaLabel: ad + ' ' + e })))));
  const temel = ['kutu', 'rampa', 'silindir', 'kure', 'koni', 'platform'].includes(o.tip), rol = ROLLER[o.rol];
  const adI = el('input', { value: o.ad, maxLength: 40, ariaLabel: 'Ad', onchange: e => { o.ad = e.target.value.trim() || 'Nesne'; isle(); } });
  return [
    alan('Ad', adI), uclu('Konum', 'p'), uclu('Dönüş', 'r'), uclu('Ölçek', 's'),
    o.tip === 'model' ? null : alan('Renk', renkK(o.renk, v => { o.renk = v; yenile(o); }, 'Renk')),
    temel ? alan('Doku', secimK(Object.entries(DOKULAR), o.doku, v => { o.doku = v; yenile(o); }, 'Doku')) : null,
    alan('Katı (çarpışır)', el('input', { type: 'checkbox', checked: o.kati, ariaLabel: 'Katı', onchange: e => { o.kati = e.target.checked; isle(); } })),
    el('h3', { textContent: 'Davranış' }),
    alan('Rol', secimK(Object.entries(ROLLER).map(([k, v]) => [k, v.ad]), o.rol, v => { o.rol = v; o.ayar = {}; setTimeout(panel); }, 'Rol')),
    ...rol.ayar.map(([k, ad, , adim]) => alan(ad, sayi(M.rolAyar(o, k), adim, v => (o.ayar[k] = v), { ariaLabel: ad }))),
    el('h3', { textContent: 'Script' }),
    el('button', { className: 'tam', textContent: o.kod.trim() ? 'Scripti düzenle' : 'Script yaz', onclick: () => kodAc(o) }),
  ].filter(Boolean);
}
function ortamP() {
  const o = proje.ortam, yen = () => { sahneKur(); };
  const kay = (ad, k, min, max) => alan(ad, el('input', { type: 'range', min, max, step: .05, value: o[k], ariaLabel: ad, oninput: e => { o[k] = +e.target.value; yen(); }, onchange: isle }));
  return [
    alan('Gökyüzü üstü', renkK(o.gokUst, v => { o.gokUst = v; yen(); }, 'Gökyüzü üstü')), alan('Ufuk', renkK(o.gokAlt, v => { o.gokAlt = v; yen(); }, 'Ufuk')),
    kay('Işık', 'isik', .2, 2), kay('Sis (oyunda)', 'sis', 0, 1),
    alan('Düşme sınırı Y', sayi(o.altSinir, 1, v => (o.altSinir = v), { ariaLabel: 'Düşme sınırı' })),
    el('p', { className: 'not', textContent: 'Oyuncu bu yüksekliğin altına düşerse can kaybeder ve son kayıt noktasına döner.' }),
  ];
}

// ---------------------------------------------------------------- pencereler
function pencere(...g) { $('kart').replaceChildren(...g.filter(Boolean)); $('pen').classList.add('ac'); }
const kapa = () => $('pen').classList.remove('ac');
$('pen').addEventListener('click', e => { if (e.target === $('pen')) kapa(); });
const dugme = (t, f, c = '') => el('button', { textContent: t, className: c, onclick: f });
const sor = (b, m, t, f) => pencere(el('h2', { textContent: b }), el('p', { className: 'not', textContent: m }), el('div', { className: 'dug' }, dugme('Vazgeç', kapa), dugme(t, () => { kapa(); f(); }, 'ana')));

const kucukler = {};
function kucukCiz() { // Ekle menüsü resimleri: aynı çizerle bir kez üretilir
  const rt = ciz.getSize(new THREE.Vector2()), po = ciz.getPixelRatio(), s = new THREE.Scene(), k = new THREE.PerspectiveCamera(30, 1.16, .1, 100);
  s.background = new THREE.Color('#242e3b'); s.add(new THREE.HemisphereLight('#fff', '#8a7a5c', 2)); const d = new THREE.DirectionalLight('#fff', 2.2); d.position.set(3, 6, 5); s.add(d);
  ciz.setPixelRatio(1); ciz.setSize(174, 150, false);
  for (const t of Object.keys(KATALOG)) {
    const o = M.yeniNesne(t); if (t === 'su') o.s = [4, 1, 4];
    const g = M.dugumYap(o), b = new THREE.Box3(); s.add(g); b.setFromObject(g);
    const m = b.getCenter(new THREE.Vector3()), r = b.getSize(new THREE.Vector3()).length() / 2;
    k.position.copy(m).add(new THREE.Vector3(.55, .42, 1).normalize().multiplyScalar(r / Math.sin(Math.PI / 12) * .84)); k.lookAt(m);
    ciz.render(s, k); kucukler[t] = ciz.domElement.toDataURL('image/png'); s.remove(g);
  }
  ciz.setPixelRatio(po); ciz.setSize(rt.x, rt.y, false); ciz1();
}
function ekleAc() {
  if (!kucukler.kutu) kucukCiz();
  const g = [];
  for (const grup of ['Karakter', 'Zemin', 'Oyun', 'Süs']) g.push(el('h3', { textContent: grup }), el('div', { className: 'izg' }, ...Object.entries(KATALOG).filter(([, k]) => k.grup === grup).map(([t, k]) => el('button', { onclick: () => { kapa(); koy(M.yeniNesne(t)); } }, el('img', { src: kucukler[t], alt: '' }), k.ad))));
  g.push(el('h3', { textContent: 'Kendi modelin' }), ...Object.entries(proje.modeller).map(([id, m]) => el('button', { className: 'tam', textContent: m.ad, onclick: () => { kapa(); modelKoy(id, m.ad); } })), dugme('GLB dosyası yükle', () => dosyaSec('.glb,model/gltf-binary,application/octet-stream', modelYukle), 'tam'));
  g.push(el('p', { className: 'not', textContent: 'GLB içindeki idle, walk, run, jump ve attack animasyonları oyunda kendiliğinden kullanılır.' }));
  pencere(el('h2', { textContent: 'Nesne ekle' }), ...g);
}
function koy(o) {
  if (o.rol === 'oyuncu' && proje.nesneler.some(x => x.rol === 'oyuncu')) { bildir('Sahnede zaten bir oyuncu var'); return; }
  // ekran ortasının baktığı yüzeye bırak
  const r = new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2(0, 0), kam);
  const v = r.intersectObjects([...dugumler.values()], true)[0], p = v && v.distance < 120 ? v.point : yor.target;
  const g = M.dugumYap({ ...o, p: [0, 0, 0] }, modeller), alt = o.rol === 'topla' || o.rol === 'can' ? -1 : new THREE.Box3().setFromObject(g).min.y;
  const n = x => (yapis ? Math.round(x * 2) / 2 : yuv(x));
  o.p = [n(p.x), yuv(p.y - alt), n(p.z)];
  proje.nesneler.push(o); dugumKur(o); sec(o.id); isle();
}
const modelKoy = (id, ad) => koy({ ...M.yeniNesne('kutu'), tip: 'model', model: id, ad, s: [1, 1, 1], doku: 'duz', kati: true });
function odakla() {
  const g = dugumler.get(secili); if (!g) return;
  const b = new THREE.Box3().setFromObject(g), m = b.getCenter(new THREE.Vector3()), r = Math.min(40, Math.max(6, b.getSize(new THREE.Vector3()).length() * 1.5));
  const y = kam.position.clone().sub(yor.target).normalize(); yor.target.copy(m); kam.position.copy(m).addScaledVector(y, r); yor.update(); ciz1();
}
let dosyaF;
function dosyaSec(kabul, f) { dosyaF = f; const d = $('dosya'); d.accept = kabul; d.value = ''; d.click(); }
$('dosya').addEventListener('change', async e => { const f = e.target.files[0]; if (!f) return; try { await dosyaF(f); } catch (x) { bildir('Açılamadı: ' + x.message); } });
async function modelYukle(f) {
  const b = new Uint8Array(await f.arrayBuffer());
  if (String.fromCharCode(...b.slice(0, 4)) !== 'glTF') throw new Error('Dosya GLB değil');
  let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768));
  const id = M.yeniId(), m = { ad: f.name.replace(/\.glb$/i, '').slice(0, 40), veri: btoa(s) };
  const y = await M.modelleriYukle({ modeller: { [id]: m } });
  if (!y[id]) throw new Error('Model okunamadı (Draco/KTX2 sıkıştırması desteklenmiyor)');
  proje.modeller[id] = m; modeller[id] = y[id]; kapa(); modelKoy(id, m.ad);
  if (b.length > 3e6) bildir('Model büyük: scp en fazla 5 MB oyun paketler');
}
async function projeAc(p) {
  proje = duzelt(p); modeller = await M.modelleriYukle(proje); secili = null; gecmis.length = 0; konum = -1;
  $('ad').value = proje.ad; sahneKur(); panel(); isle();
}

// ---------------------------------------------------------------- kaydet ve dışa aktar
const dosyaAdi = () => proje.ad.replace(/[^\p{L}\p{N}._-]+/gu, '-') || 'oyun';
function indir(ad, icerik, tur) { const u = URL.createObjectURL(new Blob([icerik], { type: tur })); const a = el('a', { href: u, download: ad }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); bildir(ad + ' indiriliyor'); }
async function kopyala(t) {
  try { await navigator.clipboard.writeText(t); bildir('Kopyalandı'); }
  catch { const a = el('textarea', { value: t }); document.body.append(a); a.select(); const ok = document.execCommand('copy'); a.remove(); bildir(ok ? 'Kopyalandı' : 'Kopyalanamadı, dosya olarak indir'); }
}
export function oyunHtml() {
  const kacis = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;'), kullan = new Set(proje.nesneler.map(o => o.model));
  const veri = JSON.stringify({ ...proje, modeller: Object.fromEntries(Object.entries(proje.modeller).filter(([k]) => kullan.has(k))) }).replace(/</g, '\\u003c').replace(/\u2028|\u2029/g, '');
  return '<!DOCTYPE html>\n<html lang="tr"><head><meta charset="utf-8"><title>' + kacis(proje.ad) + '</title><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover"><style>html,body{margin:0;height:100%;overflow:hidden;background:#8fd3f5;overscroll-behavior:none}#o{position:fixed;inset:0}</style></head><body><div id="o"></div>\n<script>' + $('motor').textContent + '</scr' + 'ipt>\n<script>(async function(){var p=' + veri + ';new Motor.Oyun({kap:document.getElementById("o"),proje:p,modeller:await Motor.modelleriYukle(p)})})()</scr' + 'ipt></body></html>';
}
function disaAktar() {
  const h = oyunHtml(), mb = h.length / 1048576;
  pencere(el('h2', { textContent: 'Oyunu dışa aktar' }),
    el('p', { className: 'not', textContent: `Tek dosyalık oyun hazır (${mb.toFixed(1)} MB). İnternetsiz çalışır.` }),
    el('p', { className: 'not', textContent: 'APK için: oyunu kopyala, scp uygulamasını aç, kod alanına yapıştır, dili HTML seç ve APK oluştur.' }),
    h.length > 5 * 1048576 ? el('p', { textContent: 'scp en fazla 5 MB kabul eder. Daha küçük modeller kullan.', style: 'color:var(--k)' }) : null,
    el('div', { className: 'dug' }, dugme('HTML indir', () => indir(dosyaAdi() + '.html', h, 'text/html')), dugme('Oyunu kopyala', () => kopyala(h), 'ana')),
    el('div', { className: 'dug' }, dugme('Kapat', kapa)));
}
function menu() {
  const m = (t, f) => el('button', { className: 'tam', textContent: t, onclick: () => { kapa(); f(); } });
  pencere(el('h2', { textContent: 'Proje' }), el('p', { className: 'not', textContent: 'Yaptıkların bu tarayıcıya kendiliğinden kaydedilir. Yedek için projeyi dosya olarak da sakla.' }),
    m('Oyunu dışa aktar (HTML / APK)', disaAktar),
    m('Projeyi dosyaya kaydet', () => indir(dosyaAdi() + '.motor.json', JSON.stringify(proje), 'application/json')),
    m('Projeyi kopyala', () => kopyala(JSON.stringify(proje))),
    m('Proje dosyası aç', () => dosyaSec('.json,application/json', async f => { const p = JSON.parse(await f.text()); duzelt(p); sor('Proje açılsın mı?', 'Şu anki projenin yerine geçer. Projedeki scriptler Oynat dediğinde çalışır; yalnızca güvendiğin dosyaları aç.', 'Aç', () => projeAc(p)); })),
    m('Yeni boş proje', () => sor('Yeni proje', 'Şu anki proje silinir. Saklamak istiyorsan önce dosyaya kaydet.', 'Yeni proje', () => projeAc(M.bosProje()))),
    m('Örnek bölümü yükle', () => sor('Örnek bölüm', 'Şu anki proje silinir. Saklamak istiyorsan önce dosyaya kaydet.', 'Yükle', () => projeAc(M.ornekProje()))));
}

// ---------------------------------------------------------------- script penceresi
const ORNEKLER = {
  'Boş': 'function basla() {\n  // oyun başlayınca bir kez\n}\n\nfunction guncelle(dt) {\n  // her karede\n}\n\nfunction dokununca() {\n  // oyuncu dokununca\n}\n',
  'Konuşan karakter': 'function dokununca() {\n  oyun.mesaj("Merhaba! Balları topla.", 4);\n}\n',
  'Açılan kapı': '// 5 puan olunca yukarı kalkar\nlet y = 0;\n\nfunction guncelle(dt) {\n  if (oyun.puan >= 5 && y < 4) {\n    y += dt * 2;\n    ben.konum.y += dt * 2;\n  }\n}\n',
  'Düşen zemin': '// Basınca yarım saniye sonra düşer\nlet sayac = -1;\n\nfunction dokununca() {\n  if (sayac < 0) sayac = 0.5;\n}\n\nfunction guncelle(dt) {\n  if (sayac < 0) return;\n  sayac -= dt;\n  if (sayac <= 0) {\n    sayac = 0;\n    ben.konum.y -= 9 * dt;\n    if (ben.konum.y < -20) ben.yokEt();\n  }\n}\n',
  'Oyuncuyu izle': 'function guncelle(dt) {\n  const o = oyun.oyuncu.konum;\n  ben.donus.y = Math.atan2(o.x - ben.konum.x, o.z - ben.konum.z);\n}\n',
};
$('yardim').textContent = `ben.konum.x / y / z     yeri
ben.donus.y             dönüşü (radyan)
ben.olcek(2)            boyutu
ben.renk("#ff0000")     rengi
ben.uzaklik(oyun.oyuncu)
ben.yokEt()
ben.mod                 kendi değişkenlerin

oyun.oyuncu             ayı
oyun.puan  oyun.can  oyun.zaman
oyun.puanEkle(5)
oyun.hasarVer(1)
oyun.firlat(18)         oyuncuyu yukarı at
oyun.mesaj("Selam", 3)
oyun.ses("topla")       zipla, vur, hasar, yay, kayit, can, kazan
oyun.bul("Kapı")        adıyla nesne bulur
oyun.olustur("bal", x, y, z)
oyun.kazan()
oyun.yaz("test")        ekrana günlük yazar`;
let kodO, kodSil;
for (const [ad, k] of Object.entries(ORNEKLER)) $('ornekler').append(dugme(ad, () => { const y = $('kodY'); if (y.value.trim() && !Object.values(ORNEKLER).includes(y.value) && kodSil !== ad) { kodSil = ad; $('kodH').textContent = 'Kodun silinip yerine örnek gelecek. Onaylamak için tekrar dokun.'; return; } kodSil = null; $('kodH').textContent = ''; y.value = k; }));
function kodAc(o) { kodO = o; kodSil = null; $('kodAd').textContent = o.ad + ' scripti'; $('kodY').value = o.kod || ORNEKLER['Boş']; $('kodH').textContent = ''; $('kod').classList.add('ac'); }
$('kodIptal').onclick = () => $('kod').classList.remove('ac');
$('kodTamam').onclick = () => {
  const k = $('kodY').value;
  try { M.kodDerle(k); } catch (e) { $('kodH').textContent = 'Yazım hatası: ' + e.message; return; }
  kodO.kod = k === ORNEKLER['Boş'] ? '' : k; $('kod').classList.remove('ac'); panel(); isle(); bildir('Script kaydedildi');
};
$('kodY').addEventListener('keydown', e => { if (e.key === 'Tab') { e.preventDefault(); e.target.setRangeText('  ', e.target.selectionStart, e.target.selectionEnd, 'end'); } });

// ---------------------------------------------------------------- oynat
function konsol(t, h) { const k = $('konsol'); k.append(el('div', { textContent: t, className: h ? 'h' : '' })); while (k.children.length > 8) k.firstChild.remove(); }
function oynat() {
  if (oyun) return;
  document.activeElement?.blur(); $('konsol').replaceChildren(); $('oyna').classList.add('ac');
  try { oyun = new M.Oyun({ kap: $('oyna'), proje: structuredClone(proje), modeller, hata: t => konsol(t, true), gunluk: t => konsol(t) }); $('oyna').append($('konsol'), $('dur')); }
  catch (e) { $('oyna').classList.remove('ac'); bildir('Oyun başlatılamadı: ' + e.message); }
}
function dur() { oyun?.kapat(); oyun = null; $('oyna').classList.remove('ac'); ciz1(); }

// ---------------------------------------------------------------- bağlantılar
$('oynat').onclick = oynat; $('dur').onclick = dur; $('ekle').onclick = ekleAc; $('menuT').onclick = menu;
$('geri').onclick = () => gecmisGit(-1); $('ileri').onclick = () => gecmisGit(1); $('odak').onclick = odakla;
$('ad').onchange = e => { proje.ad = e.target.value.trim() || 'Oyun'; e.target.value = proje.ad; isle(); };
const silF = () => { if (!secili) return; proje.nesneler = proje.nesneler.filter(o => o.id !== secili); sahne.remove(dugumler.get(secili)); dugumler.delete(secili); sec(null); isle(); };
const kopyaF = () => { const o = secili && bulO(secili); if (!o) return; if (o.rol === 'oyuncu') { bildir('Sahnede tek oyuncu olabilir'); return; } const k = structuredClone(o); k.id = M.yeniId(); k.p[0] = yuv(k.p[0] + (dugumler.get(o.id).userData.boy?.[0] || 1) * k.s[0]); proje.nesneler.push(k); dugumKur(k); sec(k.id); isle(); };
$('sil').onclick = silF; $('kopya').onclick = kopyaF;
for (const b of document.querySelectorAll('[data-a]')) b.onclick = () => aracSec(b.dataset.a);
function aracSec(a) { arac = a; tasi.setMode(a); tasi.setSpace(a === 'translate' ? 'world' : 'local'); for (const b of document.querySelectorAll('[data-a]')) b.classList.toggle('on', b.dataset.a === a); ciz1(); }
$('izgara').onclick = e => { yapis = !yapis; e.currentTarget.classList.toggle('on', yapis); yapisAyar(); bildir(yapis ? 'Izgaraya yapışma açık' : 'Izgaraya yapışma kapalı'); };
for (const b of $('sekme').querySelectorAll('[data-s]')) b.onclick = () => { sekme = b.dataset.s; $('panel').classList.remove('kapali'); panel(); };
$('kucult').onclick = () => $('panel').classList.toggle('kapali');
addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (oyun) dur(); else kapa(); return; }
  if (oyun || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || $('pen').classList.contains('ac') || $('kod').classList.contains('ac')) return;
  const c = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
  if (c && k === 'z') { e.preventDefault(); gecmisGit(e.shiftKey ? 1 : -1); } else if (c && k === 'y') { e.preventDefault(); gecmisGit(1); } else if (c && k === 'd') { e.preventDefault(); kopyaF(); }
  else if (k === 'delete') silF(); else if (k === 'w') aracSec('translate'); else if (k === 'e') aracSec('rotate'); else if (k === 'r') aracSec('scale'); else if (k === 'f') odakla();
});
addEventListener('visibilitychange', () => { if (document.hidden && proje) kaydetSimdi(); });

yapisAyar();
(async () => {
  let p = null; try { p = await vtIs('readonly', s => s.get('son')); } catch { /* depo yok */ }
  try { await projeAc(p || M.ornekProje()); } catch { await projeAc(M.ornekProje()); }
})();
export const _test = { get proje() { return proje; }, get oyun() { return oyun; }, get secili() { return secili; }, sec, kam, dugumler, tasi };
