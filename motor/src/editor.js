// Dokunmatik sahne editörü. Oyunun kendisi window.Motor içinde.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';

const M = window.Motor, $ = id => document.getElementById(id);
const { KATALOG, ROLLER, DOKULAR } = M;
let proje, B, kopru = null, anD = null, oniz = null, fir = null, secili = null, modeller = {}, dugumler = new Map(), oyun = null, sekme = 'ozellik', arac = 'translate', yapis = true;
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
  return vtIs('readwrite', s => { s.put({ proje, zaman: Date.now() }, 'p:' + proje.id); return s.put(proje.id, 'sonId'); }).catch(() => { if (!kayitUyari) { kayitUyari = true; bildir('Otomatik kayıt çalışmıyor. Projeni menüden kaydet.'); } });
}
const projeler = async () => { const l = await vtIs('readonly', s => s.getAll(IDBKeyRange.bound('p:', 'p:\uffff'))); return l.sort((a, b) => b.zaman - a.zaman); };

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
  ortam = M.ortamKur(sahne, B.ortam); sahne.fog = null; sahne.add(yard);
  for (const o of B.nesneler) if (!o.ust) dugumKur(o);
  secimGoster();
}
const cocuklar = id => B.nesneler.filter(o => o.ust === id);
const soy = id => [id, ...cocuklar(id).flatMap(o => soy(o.id))];
/** Düğümü ve bağlı nesneleri yeniden kurar. */
function dugumKur(o) {
  dugumler.get(o.id)?.removeFromParent();
  const g = M.dugumYap(o, modeller); dugumler.set(o.id, g);
  if (o.tip === 'grup') { const i = new THREE.Mesh(new THREE.OctahedronGeometry(.25), new THREE.MeshBasicMaterial({ color: '#ffc62e', wireframe: true })); i.userData.nesne = o.id; g.add(i); }
  const u = o.ust && dugumler.get(o.ust); (u ? M.baglantiYeri(u, o.kemik) : sahne).add(g);
  for (const c of cocuklar(o.id)) dugumKur(c);
  ciz1(); return g;
}
function yenile(o) { dugumKur(o); if (secili === o.id) secimGoster(); }
const kokler = () => [...dugumler.values()].filter(g => g.parent === sahne);

let saat = 0;
(function dongu(z = 0) {
  requestAnimationFrame(dongu);
  const dt = Math.min(.1, (z - saat) / 1000); saat = z;
  if (oyun) return;
  if (oniz?.oyna) onizAdim(dt);
  yor.update();
  const b = gor.clientWidth, y = gor.clientHeight, r = ciz.getSize(new THREE.Vector2());
  if (b && y && (r.x !== b || r.y !== y)) { ciz.setSize(b, y, false); kam.aspect = b / y; kam.updateProjectionMatrix(); kirli = true; }
  if (!kirli || !ortam) return;
  kirli = false; ortam.odak(yor.target); if (secili) kutu.update(); ciz.render(sahne, kam);
})();

const bulO = id => B.nesneler.find(o => o.id === id);
function sec(id, panelAc = true) {
  if (id !== secili) { onizDur(); anD = null; fircaKapat(); }
  secili = id; secimGoster();
  if (id && panelAc && sekme !== 'anim') sekme = 'ozellik';
  panel();
}
function secimGoster() {
  const g = secili && dugumler.get(secili);
  if (g && !fir) { tasi.attach(anD ? M.parcalar(g)[anD.parca] || g : g); kutu.setFromObject(g); } else { if (!g) secili = null; tasi.detach(); }
  yapisAyar(); kutu.visible = !!g && !anD && !fir; $('secim').classList.toggle('var', !!g && !anD && !fir);
  $('mod').classList.toggle('ac', !!(anD || fir)); $('ekle').style.display = anD || fir ? 'none' : ''; $('mod').textContent = anD ? 'Animasyon: parçaya dokun, çevir' : fir ? 'Bir parmakla boya, iki parmakla kamerayı çevir' : ''; ciz1();
}
function yapisAyar() { const i = anD || secili && bulO(secili)?.ust; tasi.setTranslationSnap(yapis ? (i ? .05 : .5) : null); tasi.setRotationSnap(yapis ? Math.PI / (i ? 36 : 12) : null); tasi.setScaleSnap(yapis ? (i ? .05 : .25) : null); }

let surukle = false;
tasi.addEventListener('dragging-changed', e => {
  yor.enabled = !e.value; surukle = e.value;
  if (!e.value && anD) { panel(); isle(); return; }
  if (!e.value && secili) { const o = bulO(secili); dugumdenAl(o); yenile(o); panel(); isle(); }
});
tasi.addEventListener('objectChange', () => { if (surukle && anD) { parcadanKare(); return; } if (surukle && secili && sekme === 'ozellik') { const o = bulO(secili); dugumdenAl(o); for (const i of $('ic').querySelectorAll('[data-v]')) { const [k, n] = i.dataset.v.split('.'); i.value = o[k][n]; } } });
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
  if (!b || b.iptal || b.tut || surukle || fir || Math.hypot(e.clientX - b.x, e.clientY - b.y) > 8) return;
  const k = ciz.domElement.getBoundingClientRect(), r = new THREE.Raycaster();
  r.setFromCamera(new THREE.Vector2((e.clientX - k.left) / k.width * 2 - 1, 1 - (e.clientY - k.top) / k.height * 2), kam);
  const v = r.intersectObjects(anD ? [dugumler.get(secili)] : kokler(), true);
  if (anD) { // parçaya dokunma
    const l = Object.entries(M.parcalar(dugumler.get(secili))).filter(([k]) => M.PARCALAR[k]);
    for (let n = v[0]?.object; n; n = n.parent) { const x = l.find(([, y]) => y === n); if (x) { anD.parca = x[0]; secimGoster(); panel(); return; } }
    return;
  }
  sec(v.length ? v[0].object.userData.nesne : null);
});

// ---------------------------------------------------------------- geri al / yinele
const anlik = () => JSON.stringify({ ad: proje.ad, menu: proje.menu, bolumler: proje.bolumler, animasyonlar: proje.animasyonlar });
function isle() {
  const a = anlik(); if (a === gecmis[konum]) return;
  gecmis.splice(konum + 1); gecmis.push(a); if (gecmis.length > 60) gecmis.shift(); konum = gecmis.length - 1; gecmisGoster(); kaydet();
}
function gecmisGoster() { $('geri').disabled = konum <= 0; $('ileri').disabled = konum >= gecmis.length - 1; }
function gecmisGit(n) {
  if (konum + n < 0 || konum + n >= gecmis.length) return;
  onizDur(); const an = anD?.id; konum += n; Object.assign(proje, JSON.parse(gecmis[konum])); B = proje.bolumler.find(b => b.id === B.id) || proje.bolumler[0]; if (an && !proje.animasyonlar[an]) anD = null; $('ad').value = proje.ad; sahneKur(); panel(); gecmisGoster(); kaydet();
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
  if (sekme !== 'anim' && anD) { anD = null; onizDur(); secimGoster(); }
  if (sekme !== 'ozellik' && fir) { fircaKapat(); secimGoster(); }
  for (const b of $('sekme').querySelectorAll('[data-s]')) b.classList.toggle('on', b.dataset.s === sekme);
  const ic = $('ic'), kay = ic.dataset.s === sekme + secili ? ic.scrollTop : 0; ic.dataset.s = sekme + secili;
  ic.replaceChildren(...({ liste, ozellik, anim: animP, ortam: ortamP })[sekme]()); ic.scrollTop = kay;
}
const dugme = (t, f, c = '') => el('button', { textContent: t, className: c, onclick: f });
const hap = (l, secilen, f) => el('div', { className: 'hap' }, ...l.map(([k, ad, renk]) => { const b = el('button', { className: k === secilen ? 'on' : '', onclick: () => f(k) }); if (renk) { const i = el('i'); i.style.background = renk; b.append(i); } b.append(ad); return b; }));
const surgu = (ad, d, min, max, adim, f, bit = isle) => alan(ad, el('input', { type: 'range', min, max, step: adim, value: d, ariaLabel: ad, oninput: e => f(+e.target.value), onchange: bit }));

function liste() {
  const sira = [], gez = (ust, der) => { for (const o of B.nesneler) if ((o.ust || '') === ust) { sira.push([o, der]); gez(o.id, der + 1); } };
  gez('', 0);
  return [
    el('div', { className: 'bolu' }, (() => { const s = el('select', { ariaLabel: 'Bölüm' }); proje.bolumler.forEach((b, i) => s.append(el('option', { value: b.id, textContent: `${i + 1}. ${b.ad}`, selected: b === B }))); s.onchange = () => bolumAc(proje.bolumler.find(b => b.id === s.value)); return s; })(),
      dugme('Yeni bölüm', () => { const b = M.bosBolum('Bölüm ' + (proje.bolumler.length + 1)); proje.bolumler.push(b); bolumAc(b); isle(); }), dugme('Düzenle', bolumPen)),
    ...(sira.length ? [] : [el('p', { className: 'not', textContent: 'Bölüm boş. "Ekle" ile başla.' })]),
    ...sira.map(([o, der]) => { const i = el('i'); i.style.background = o.renk; const b = el('button', { className: 'sat' + (o.id === secili ? ' on' : ''), onclick: () => { sec(o.id, false); odakla(); } }, i, el('span', { textContent: o.ad }), el('small', { textContent: (o.kod.trim() ? 'script ' : '') + (o.rol !== 'yok' ? ROLLER[o.rol].ad : '') })); b.style.paddingLeft = 10 + der * 20 + 'px'; return b; }),
  ];
}
function bolumPen() {
  const i = proje.bolumler.indexOf(B), ad = el('input', { value: B.ad, maxLength: 40, ariaLabel: 'Bölüm adı' }), yer = n => { proje.bolumler.splice(i, 1); proje.bolumler.splice(i + n, 0, B); kapa(); panel(); isle(); };
  ad.style.cssText = 'width:100%;height:44px;background:var(--z);border:1px solid var(--c);border-radius:9px;padding:0 11px;font-size:16px';
  pencere(el('h2', { textContent: 'Bölümü düzenle' }), ad, el('div', { className: 'dug' },
    dugme('Kopyasını oluştur', () => { const k = structuredClone(B); k.id = M.yeniId(); k.ad = (B.ad + ' kopya').slice(0, 40); proje.bolumler.splice(i + 1, 0, k); kapa(); bolumAc(k); isle(); }),
    i > 0 ? dugme('Öne al', () => yer(-1)) : null, i < proje.bolumler.length - 1 ? dugme('Sona al', () => yer(1)) : null,
    proje.bolumler.length > 1 ? dugme('Bölümü sil', () => { proje.bolumler.splice(i, 1); kapa(); bolumAc(proje.bolumler[Math.max(0, i - 1)]); isle(); bildir('Bölüm silindi. Geri al ile dönebilirsin.'); }) : null),
  el('div', { className: 'dug' }, dugme('Kapat', kapa), dugme('Kaydet', () => { B.ad = ad.value.trim() || B.ad; kapa(); panel(); isle(); }, 'ana')));
}
function ozellik() {
  const o = secili && bulO(secili);
  if (!o) return [el('p', { className: 'not', textContent: B.nesneler.length < 2 ? 'Burası senin boş dünyan. "Ekle" ile karakter, zemin ve eşya koy, sonra Oynat ile dene.' : 'Bir nesneye dokunup seç.' }), el('p', { className: 'not', textContent: 'Tek parmak kamerayı döndürür, iki parmak kaydırır ve yakınlaştırır.' })];
  if (fir) return fircaP(o);
  const uclu = (ad, k) => alan(ad, el('div', { className: 'uc' }, ...['X', 'Y', 'Z'].map((e, n) => el('div', { 'data-e': e }, sayi(o[k][n], 1, v => { o[k][n] = k === 's' ? Math.max(.05, Math.abs(v)) : v; yenile(o); }, { 'data-v': k + '.' + n, ariaLabel: ad + ' ' + e })))));
  const temel = ['kutu', 'rampa', 'silindir', 'kure', 'koni', 'kapsul', 'halka', 'platform'].includes(o.tip), rol = ROLLER[o.rol], kendi = new Set(soy(o.id)), ustG = o.ust && dugumler.get(o.ust);
  const metin = (ad, d, f) => alan(ad, el('input', { value: d, maxLength: 200, ariaLabel: ad, onchange: e => { f(e.target.value); isle(); } }));
  const kemikler = ustG?.userData.kemik ? Object.keys(ustG.userData.kemik).filter(k => M.PARCALAR[k] && k !== 'ic') : null;
  return [
    metin('Ad', o.ad, v => { o.ad = v.trim() || 'Nesne'; }), uclu('Konum', 'p'), uclu('Dönüş', 'r'), uclu('Ölçek', 's'),
    o.tip === 'arazi' ? el('button', { className: 'tam', textContent: 'Araziyi şekillendir ve boya', onclick: () => fircaAc() }) : null,
    /^(model|arazi|grup)$/.test(o.tip) ? null : alan('Renk', renkK(o.renk, v => { o.renk = v; yenile(o); }, 'Renk')),
    temel ? alan('Doku', secimK(Object.entries(DOKULAR), o.doku, v => { o.doku = v; yenile(o); }, 'Doku')) : null,
    o.tip === 'tabela' ? metin('Yazı', o.yazi, v => { o.yazi = v; yenile(o); }) : null,
    ...(o.tip === 'karakter' ? karakterP(o) : []),
    el('h3', { textContent: 'Davranış' }),
    alan('Rol', secimK(Object.entries(ROLLER).map(([k, v]) => [k, v.ad]), o.rol, v => {
      if (v === 'oyuncu') for (const x of B.nesneler) if (x.rol === 'oyuncu') { x.rol = x.tip === 'karakter' ? 'konus' : 'yok'; x.ayar = {}; }
      o.rol = v; o.ayar = {}; yenile(o); setTimeout(panel);
    }, 'Rol')),
    ...rol.ayar.map(([k, ad]) => alan(ad, sayi(M.rolAyar(o, k), 1, v => (o.ayar[k] = v), { ariaLabel: ad }))),
    ...(rol.metin || []).map(([k, ad]) => (k === 'hedef' ? alan(ad, secimK([['', 'Seç'], ...new Map(B.nesneler.filter(x => x !== o).map(x => [x.ad, x.ad]))], M.rolMetin(o, k), v => (o.ayar[k] = v), ad)) : metin(ad, M.rolMetin(o, k), v => (o.ayar[k] = v)))),
    o.rol === 'oyuncu' || o.rol === 'dusman' || o.tip === 'grup' ? null : alan('Katı (çarpışır)', el('input', { type: 'checkbox', checked: o.kati, ariaLabel: 'Katı', onchange: e => { o.kati = e.target.checked; isle(); } })),
    el('h3', { textContent: 'Bağlantı' }),
    alan('Bağlı olduğu', secimK([['', 'Hiçbiri'], ...B.nesneler.filter(x => !kendi.has(x.id)).map(x => [x.id, x.ad])], o.ust || '', v => { bagla(o, v); setTimeout(panel); }, 'Bağlı olduğu nesne')),
    kemikler ? alan('Parça', secimK([['', 'Tümü'], ...kemikler.map(k => [k, M.PARCALAR[k]])], o.kemik || '', v => { bagla(o, o.ust, v); setTimeout(panel); }, 'Bağlı olduğu parça')) : null,
    o.ust ? el('button', { className: 'tam', textContent: 'Bağlandığı yere oturt', onclick: () => { o.p = o.kemik === 'solKol' || o.kemik === 'sagKol' ? [0, -.36, .05] : [0, 0, 0]; o.r = [0, 0, 0]; yenile(o); panel(); isle(); } }) : null,
    el('p', { className: 'not', textContent: 'Bağlı nesne diğeriyle birlikte hareket eder. Kılıcı karakterin eline böyle verirsin.' }),
    el('h3', { textContent: 'Script' }),
    el('button', { className: 'tam', textContent: o.kod.trim() ? 'Scripti düzenle' : 'Script yaz', onclick: () => kodAc(o) }),
  ].filter(Boolean);
}
function bagla(o, ust, kemik = '') { // dünyadaki yeri değişmez
  const g = dugumler.get(o.id), u = ust && dugumler.get(ust); (u ? M.baglantiYeri(u, kemik) : sahne).attach(g); dugumdenAl(o);
  if (u) { o.ust = ust; if (kemik) o.kemik = kemik; else delete o.kemik; } else { delete o.ust; delete o.kemik; }
  yenile(o);
}
function karakterP(o) {
  const k = o.kar, ay = (a, v) => { k[a] = v; yenile(o); };
  return [
    el('h3', { textContent: 'Karakter' }),
    alan('Hazır görünüm', secimK([['', 'Seç'], ...Object.entries(M.KARAKTERLER).map(([a, v]) => [a, v.ad])], '', v => { const h = M.KARAKTERLER[v]; if (!h) return; o.kar = { ...h.kar }; o.renk = h.renk; yenile(o); setTimeout(panel); }, 'Hazır görünüm')),
    dugme('Rastgele karakter', () => { const r = a => a[Math.floor(Math.random() * a.length)], c = () => '#' + new THREE.Color().setHSL(Math.random(), .35 + Math.random() * .4, .4 + Math.random() * .35).getHexString(); for (const a in M.KAR_SECENEK) k[a] = r(Object.keys(M.KAR_SECENEK[a].s)); for (const a in M.KAR_ORAN) k[a] = yuv(.8 + Math.random() * .45); o.renk = c(); k.renk2 = '#' + new THREE.Color(o.renk).lerp(new THREE.Color('#fff'), .6).getHexString(); k.renk3 = c(); k.renk4 = c(); yenile(o); panel(); isle(); }, 'tam'),
    ...Object.entries(M.KAR_SECENEK).map(([a, v]) => alan(v.ad, secimK(Object.entries(v.s), k[a], x => ay(a, x), v.ad))),
    ...Object.entries(M.KAR_RENK).map(([a, ad]) => alan(ad, renkK(k[a], v => ay(a, v), ad))),
    ...Object.entries(M.KAR_ORAN).map(([a, [ad, min, max]]) => surgu(ad, k[a], min, max, .05, v => ay(a, v))),
  ];
}

// ---------------------------------------------------------------- arazi fırçası
function fircaAc() { fir = { tur: 'yukselt', r: 4, guc: .25, boya: '0' }; yor.touches = { ONE: null, TWO: THREE.TOUCH.DOLLY_ROTATE }; yor.mouseButtons = { LEFT: null, MIDDLE: THREE.MOUSE.PAN, RIGHT: THREE.MOUSE.ROTATE }; secimGoster(); panel(); }
function fircaKapat() { if (!fir) return; fir = null; yor.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN }; yor.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN }; }
function fircaP(o) {
  const a = (k, v) => { fir[k] = v; panel(); };
  return [
    hap([['yukselt', 'Yükselt'], ['alcalt', 'Alçalt'], ['duzle', 'Düzle'], ['yumusat', 'Yumuşat'], ['boya', 'Boya']], fir.tur, k => a('tur', k)),
    fir.tur === 'boya' ? hap(Object.entries(M.BOYALAR).map(([k, [ad, r]]) => [k, ad, r]), fir.boya, k => a('boya', k)) : null,
    surgu('Fırça boyu', fir.r, 1, 14, .5, v => (fir.r = v), () => {}), fir.tur === 'boya' ? null : surgu('Güç', fir.guc, .05, .8, .05, v => (fir.guc = v), () => {}),
    el('div', { className: 'cift' }, dugme('Tümünü bu renge boya', () => { o.arazi.b = fir.boya.repeat(o.arazi.b.length); yenile(o); isle(); }), dugme('Dümdüz yap', () => { o.arazi.h.fill(0); yenile(o); isle(); })),
    dugme('Bitti', () => { fircaKapat(); secimGoster(); panel(); }, 'tam'),
  ].filter(Boolean);
}
let fircaP1 = null, fircaSira = false; const parmak = new Set();
ciz.domElement.addEventListener('pointerdown', e => { parmak.add(e.pointerId); if (!fir || e.pointerType === 'mouse' && e.button) return; if (parmak.size > 1) { fircaBit(); return; } fircaP1 = { x: e.clientX, y: e.clientY }; });
ciz.domElement.addEventListener('pointermove', e => { if (!fircaP1) return; fircaP1 = { x: e.clientX, y: e.clientY }; fircaVur(); });
for (const t of ['pointerup', 'pointercancel']) ciz.domElement.addEventListener(t, e => { parmak.delete(e.pointerId); if (fircaP1) { if (!fircaP1.oldu) fircaVur(true); fircaBit(); } });
function fircaVur(hemen) {
  if (fircaSira && !hemen) return; fircaSira = true;
  const is = () => {
    fircaSira = false; const o = secili && bulO(secili); if (!fircaP1 || !fir || o?.tip !== 'arazi') return;
    const g = dugumler.get(o.id), k = ciz.domElement.getBoundingClientRect(), r = new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2((fircaP1.x - k.left) / k.width * 2 - 1, 1 - (fircaP1.y - k.top) / k.height * 2), kam);
    const v = r.intersectObject(g.getObjectByName('arazi'))[0]; if (!v) return;
    const p = g.worldToLocal(v.point); M.firca(o, fir.tur, p.x, p.z, fir.r, fir.guc, fir.boya); M.araziGuncelle(g, o); fircaP1.oldu = true; fir.degisti = true; ciz1();
  };
  if (hemen) is(); else requestAnimationFrame(is);
}
function fircaBit() { fircaP1 = null; if (fir?.degisti) { fir.degisti = false; yenile(bulO(secili)); isle(); } }

// ---------------------------------------------------------------- animasyon
function onizAdim(dt) { const g = dugumler.get(oniz.o), an = M.animBul(proje, oniz.id); if (!g || !an) { oniz = null; return; } oniz.t += dt; if (!an.dongu && oniz.t > an.sure + .4) oniz.t = 0; M.animUygula(g, an, oniz.t); if (anD) { anD.t = oniz.t % an.sure; zamanGoster(); } ciz1(); }
function onizDur() { const g = oniz && dugumler.get(oniz.o); oniz = null; if (g && !anD) M.pozSifirla(g); ciz1(); }
const kareler = () => (proje.animasyonlar[anD.id].izler[anD.parca] || []);
function pozGoster() { const g = dugumler.get(secili); if (g && anD) { M.animUygula(g, { ...proje.animasyonlar[anD.id], dongu: false, sure: 1e9 }, anD.t); ciz1(); } }
function zamanGoster() { const z = $('zaman'); if (z && document.activeElement !== z) z.value = anD.t; const y = $('zamanY'); if (y) y.textContent = anD.t.toFixed(2) + ' sn'; }
function degerler() { return M.ornekle(kareler().length ? kareler() : [{ t: 0 }], anD.t, { ...proje.animasyonlar[anD.id], dongu: false }); }
function kareYaz(k, v) { // şu anki zamana kare koyar ya da olanı değiştirir
  const iz = (proje.animasyonlar[anD.id].izler[anD.parca] ||= []); let f = iz.find(x => Math.abs(x.t - anD.t) < .02);
  if (!f) { const d = degerler(); f = { t: Math.round(anD.t * 100) / 100, p: [...d.p], r: [...d.r], s: [...d.s] }; iz.push(f); iz.sort((a, b) => a.t - b.t); }
  if (k) f[k] = v.map(yuv); return f;
}
function parcadanKare() {
  const n = M.parcalar(dugumler.get(secili))[anD.parca], d = n.userData.din, D = 180 / Math.PI;
  if (arac === 'rotate') { const eski = degerler().r; kareYaz('r', [n.rotation.x - d.r.x, n.rotation.y - d.r.y, n.rotation.z - d.r.z].map((x, i) => { x *= D; while (x - eski[i] > 180) x -= 360; while (x - eski[i] < -180) x += 360; return x; })); }
  else if (arac === 'translate') kareYaz('p', [n.position.x - d.p.x, n.position.y - d.p.y, n.position.z - d.p.z]);
  else kareYaz('s', [n.scale.x / d.s.x, n.scale.y / d.s.y, n.scale.z / d.s.z]);
}
function animSecenek(o, g) {
  const kar = !!g.userData.kemik?.bas, uygun = a => kar || Object.keys(a.izler).every(k => k === 'ic');
  return [['', kar || o.rol === 'dusman' ? 'Otomatik' : 'Yok'], ...(g.userData.klipler || []).map(k => ['klip:' + k.name, 'Model: ' + k.name]), ...Object.entries(proje.animasyonlar).map(([k, a]) => [k, 'Benim: ' + a.ad]), ...Object.entries(M.HAZIR).filter(([, a]) => uygun(a)).map(([k, a]) => [k, a.ad])];
}
function animP() {
  const o = secili && bulO(secili);
  if (!o) return [el('p', { className: 'not', textContent: 'Animasyon vermek için önce bir karaktere ya da nesneye dokun.' })];
  if (o.tip === 'arazi') return [el('p', { className: 'not', textContent: 'Araziye animasyon verilmez.' })];
  const g = dugumler.get(o.id), sc = animSecenek(o, g); if (anD) return animDuzenP(o, g);
  const yuruyen = o.rol === 'oyuncu' || o.rol === 'dusman', dur = yuruyen ? Object.entries(M.DURUMLAR).filter(([k]) => o.rol === 'oyuncu' || !/zipla|saldir/.test(k)) : [['dur', 'Hareketi']];
  const oynat1 = id => { onizDur(); if (id && !id.startsWith('klip:')) oniz = { o: o.id, id, t: 0, oyna: true }; };
  const kopya = a => { const id = M.yeniId(); proje.animasyonlar[id] = a; animAc(id); isle(); };
  return [
    ...dur.map(([k, ad]) => alan(ad, secimK(sc, o.animler?.[k] || '', v => { (o.animler ||= {})[k] = v; oynat1(v); setTimeout(panel); }, ad))),
    oniz ? dugme('Önizlemeyi durdur', () => { onizDur(); panel(); }, 'tam') : null,
    el('h3', { textContent: 'Hazır hareketleri dene' }), hap(sc.filter(x => x[0] && !x[0].startsWith('klip:')), oniz?.id, k => { oynat1(k); panel(); }),
    el('h3', { textContent: 'Kendi animasyonunu yap' }),
    el('div', { className: 'cift' }, dugme('Sıfırdan yap', () => kopya({ ad: 'Animasyonum ' + (Object.keys(proje.animasyonlar).length + 1), sure: 1, dongu: true, duz: false, izler: {} })), el('button', { textContent: 'Seçileni kopyala', disabled: !oniz, onclick: () => { const a = structuredClone(M.animBul(proje, oniz.id)); a.ad = (a.ad + ' kopya').slice(0, 40); kopya(a); } })),
    ...Object.entries(proje.animasyonlar).map(([id, a]) => el('div', { className: 'pr' }, dugme(a.ad, () => animAc(id)), dugme('Sil', () => { delete proje.animasyonlar[id]; onizDur(); panel(); isle(); bildir('Silindi. Geri al ile dönebilirsin.'); }))),
  ].filter(Boolean);
}
function animAc(id) { onizDur(); const g = dugumler.get(secili); M.pozSifirla(g); anD = { id, parca: g.userData.kemik?.sagKol ? 'sagKol' : 'ic', t: 0 }; aracSec('rotate'); secimGoster(); pozGoster(); panel(); }
function animDuzenP(o, g) {
  const an = proje.animasyonlar[anD.id], parca = Object.keys(M.parcalar(g)).filter(k => M.PARCALAR[k]), d = degerler(), simdi = kareler().find(k => Math.abs(k.t - anD.t) < .02);
  const git = t => { if (oniz) oniz = null; anD.t = Math.max(0, Math.min(an.sure, t)); pozGoster(); panel(); };
  const cizgi = el('div', { className: 'cizgi' });
  for (const [k, iz] of Object.entries(an.izler)) for (const f of iz) { const b = el('button', { className: (k === anD.parca ? 'ben' : '') + (k === anD.parca && f === simdi ? ' simdi' : ''), ariaLabel: `${M.PARCALAR[k]} karesi ${f.t} saniye`, onclick: () => { anD.parca = k; git(f.t); secimGoster(); } }); b.style.left = f.t / an.sure * 100 + '%'; cizgi.append(b); }
  const kay = (k, i, ad, min, max, adim) => {
    const s = el('input', { type: 'range', min, max, step: adim, value: d[k][i], ariaLabel: ad }), n = el('input', { type: 'number', step: 'any', value: Math.round(d[k][i] * 100) / 100, ariaLabel: ad + ' sayı', 'data-a': k + i });
    const yaz = x => { if (oniz) oniz = null; const v = [...degerler()[k]]; v[i] = x; kareYaz(k, v); pozGoster(); };
    s.oninput = () => { n.value = s.value; yaz(+s.value); }; s.onchange = () => { panel(); isle(); }; n.onchange = () => { const x = parseFloat(n.value); if (Number.isFinite(x)) { yaz(x); panel(); isle(); } };
    return el('div', { className: 'kay' }, el('b', { textContent: 'XYZ'[i] }), s, n);
  };
  const z = el('input', { type: 'range', id: 'zaman', min: 0, max: an.sure, step: .01, value: anD.t, ariaLabel: 'Zaman', oninput: e => { oniz = null; anD.t = +e.target.value; pozGoster(); zamanGoster(); }, onchange: () => panel() });
  return [
    el('div', { className: 'cift' }, dugme(oniz ? 'Durdur' : 'Oynat', () => { if (oniz) { oniz = null; git(anD.t); } else { oniz = { o: o.id, id: anD.id, t: anD.t >= an.sure - .01 ? 0 : anD.t, oyna: true }; panel(); } }), dugme('Bitti', () => { anD = null; oniz = null; M.pozSifirla(g); secimGoster(); panel(); })),
    cizgi, z,
    el('div', { className: 'cift' }, dugme(simdi ? 'Bu kareyi sil' : 'Buraya kare koy', () => { if (simdi) { const l = kareler().filter(x => x !== simdi); if (l.length) an.izler[anD.parca] = l; else delete an.izler[anD.parca]; } else kareYaz(); pozGoster(); panel(); isle(); }), el('span', { id: 'zamanY', textContent: anD.t.toFixed(2) + ' sn', style: 'align-self:center;text-align:center;font-weight:700' })),
    hap(parca.map(k => [k, M.PARCALAR[k]]), anD.parca, k => { anD.parca = k; secimGoster(); panel(); }),
    el('p', { className: 'not', textContent: 'Zamanı kaydır, parçayı çevir: kare kendiliğinden konur.' }),
    el('b', { textContent: 'Dönüş' }), ...[0, 1, 2].map(i => kay('r', i, 'Dönüş ' + 'XYZ'[i], -180, 180, 1)),
    el('b', { textContent: 'Kayma' }), ...[0, 1, 2].map(i => kay('p', i, 'Kayma ' + 'XYZ'[i], -3, 3, .05)),
    el('b', { textContent: 'Boyut' }), ...[0, 1, 2].map(i => kay('s', i, 'Boyut ' + 'XYZ'[i], .1, 3, .05)),
    el('h3', { textContent: 'Ayarlar' }),
    alan('Ad', el('input', { value: an.ad, maxLength: 40, ariaLabel: 'Animasyon adı', onchange: e => { an.ad = e.target.value.trim() || 'Animasyon'; isle(); } })),
    alan('Süre (sn)', sayi(an.sure, .1, v => { an.sure = Math.max(.05, v); for (const l of Object.values(an.izler)) for (const f of l) f.t = Math.min(f.t, an.sure); anD.t = Math.min(anD.t, an.sure); setTimeout(panel); }, { ariaLabel: 'Süre' })),
    alan('Tekrarlasın', el('input', { type: 'checkbox', checked: an.dongu, ariaLabel: 'Tekrarlasın', onchange: e => { an.dongu = e.target.checked; isle(); } })),
    alan('Yumuşak geçiş', el('input', { type: 'checkbox', checked: !an.duz, ariaLabel: 'Yumuşak geçiş', onchange: e => { an.duz = !e.target.checked; isle(); } })),
  ];
}

function ortamP() {
  const o = B.ortam, yen = () => sahneKur(), kay = (ad, k, min, max) => surgu(ad, o[k], min, max, .05, v => { o[k] = v; yen(); });
  const muz = secimK([...Object.entries(M.MUZIKLER).map(([k, m]) => [k, m.ad]), ...Object.entries(proje.sesler).map(([k, m]) => [k, 'Benim: ' + m.ad])], B.muzik, v => { B.muzik = v; M.muzikCal(v, proje.sesler); }, 'Müzik');
  return [
    el('b', { textContent: 'Gökyüzü ve ışık' }), hap(Object.entries(M.ORTAMLAR).map(([k, v]) => [k, v.ad, v.gokUst]), null, k => { const { ad, ...v } = M.ORTAMLAR[k]; Object.assign(o, v); yen(); panel(); isle(); }),
    alan('Gökyüzü', renkK(o.gokUst, v => { o.gokUst = v; yen(); }, 'Gökyüzü')), alan('Ufuk', renkK(o.gokAlt, v => { o.gokAlt = v; yen(); }, 'Ufuk')),
    kay('Işık', 'isik', .1, 2), kay('Sis (oyunda)', 'sis', 0, 1),
    el('h3', { textContent: 'Müzik ve ses' }), alan('Bölüm müziği', muz),
    el('div', { className: 'cift' }, dugme('Dinle', () => M.muzikCal(B.muzik, proje.sesler)), dugme('Sustur', () => M.muzikDur())),
    dugme('Ses dosyası yükle (mp3, ogg, wav)', () => dosyaSec('audio/*', async f => { B.muzik = await sesYukle(f); panel(); kaydet(); M.muzikCal(B.muzik, proje.sesler); }), 'tam'),
    ...Object.entries(proje.sesler).map(([id, m]) => el('div', { className: 'pr' }, dugme(m.ad, () => M.muzikCal(id, proje.sesler)), dugme('Sil', () => { delete proje.sesler[id]; for (const b of proje.bolumler) if (b.muzik === id) b.muzik = 'yok'; M.muzikDur(); panel(); kaydet(); }))),
    el('p', { className: 'not', textContent: 'Yüklediğin sesi scriptte oyun.ses("adı") ile de çalabilirsin.' }),
    el('h3', { textContent: 'Kurallar' }), alan('Düşme sınırı Y', sayi(o.altSinir, 1, v => (o.altSinir = v), { ariaLabel: 'Düşme sınırı' })),
    el('p', { className: 'not', textContent: 'Oyuncu bu yüksekliğin altına düşerse can kaybeder ve son kayıt noktasına döner.' }),
  ];
}

// ---------------------------------------------------------------- pencereler
function pencere(...g) { $('kart').replaceChildren(...g.filter(Boolean)); $('pen').classList.add('ac'); }
const kapa = () => $('pen').classList.remove('ac');
$('pen').addEventListener('click', e => { if (e.target === $('pen')) kapa(); });
const sor = (b, m, t, f) => pencere(el('h2', { textContent: b }), el('p', { className: 'not', textContent: m }), el('div', { className: 'dug' }, dugme('Vazgeç', kapa), dugme(t, () => { kapa(); f(); }, 'ana')));

const kucukler = {}; let ekleGrup = 'Karakterler';
function kucukCiz(liste) { // Ekle menüsü resimleri: aynı çizerle grup açılınca bir kez üretilir
  const rt = ciz.getSize(new THREE.Vector2()), po = ciz.getPixelRatio(), s = new THREE.Scene(), k = new THREE.PerspectiveCamera(30, 1.16, .1, 400);
  s.background = new THREE.Color('#242e3b'); s.add(new THREE.HemisphereLight('#fff', '#8a7a5c', 2)); const d = new THREE.DirectionalLight('#fff', 2.2); d.position.set(3, 6, 5); s.add(d);
  ciz.setPixelRatio(1); ciz.setSize(174, 150, false);
  for (const t of liste) {
    const o = M.yeniNesne(t); if (o.tip === 'su') o.s = [4, 1, 4]; if (t === 'zemin') o.s = [6, .4, 6];
    if (t === 'arazi') o.arazi = { h: o.arazi.h.map((_, i) => Math.max(0, 900 - 9 * ((i % 49 - 30) ** 2 + (i / 49 - 18) ** 2))), b: o.arazi.b.replace(/5/g, '0') };
    const g = M.dugumYap(o), b = new THREE.Box3(); if (t === 'grup') g.add(new THREE.Mesh(new THREE.OctahedronGeometry(.4), new THREE.MeshBasicMaterial({ color: '#ffc62e', wireframe: true })));
    s.add(g); b.setFromObject(g); const m = b.getCenter(new THREE.Vector3()), r = b.getSize(new THREE.Vector3()).length() / 2;
    k.position.copy(m).add(new THREE.Vector3(.55, .42, 1).normalize().multiplyScalar(r / Math.sin(Math.PI / 12) * .84)); k.lookAt(m);
    ciz.render(s, k); kucukler[t] = ciz.domElement.toDataURL('image/png'); s.remove(g);
  }
  ciz.setPixelRatio(po); ciz.setSize(rt.x, rt.y, false); ciz1();
}
function ekleAc() {
  const gr = [...new Set(Object.values(KATALOG).map(k => k.grup)), 'Modellerim'], l = Object.entries(KATALOG).filter(([, k]) => k.grup === ekleGrup), yok = l.map(x => x[0]).filter(t => !kucukler[t]);
  if (yok.length) kucukCiz(yok);
  const ic = ekleGrup !== 'Modellerim' ? [el('div', { className: 'izg' }, ...l.map(([t, k]) => el('button', { onclick: () => { kapa(); koy(M.yeniNesne(t)); } }, el('img', { src: kucukler[t], alt: '' }), k.ad))), ekleGrup === 'Karakterler' ? el('p', { className: 'not', textContent: 'İlk eklediğin karakter oyuncu olur. Görünüşünü ve rolünü Özellikler kısmından değiştir.' }) : null]
    : [...Object.entries(proje.modeller).map(([id, m]) => el('button', { className: 'tam', textContent: m.ad, onclick: () => { kapa(); modelKoy(id, m.ad); } })), dugme('GLB dosyası yükle', () => dosyaSec('.glb,model/gltf-binary,application/octet-stream', modelYukle), 'tam'), el('p', { className: 'not', textContent: 'GLB içindeki idle, walk, run, jump ve attack animasyonları kendiliğinden kullanılır. Başka birini Animasyon kısmından seçebilirsin.' })];
  pencere(el('h2', { textContent: 'Nesne ekle' }), hap(gr.map(g => [g, g]), ekleGrup, g => { ekleGrup = g; ekleAc(); }), ...ic, el('div', { className: 'dug' }, dugme('Kapat', kapa)));
}
function koy(o) {
  if (o.tip === 'karakter' && !B.nesneler.some(x => x.rol === 'oyuncu')) { o.rol = 'oyuncu'; bildir(o.ad + ' oyuncu oldu. Oynat ile dene.'); }
  // ekran ortasının baktığı yüzeye bırak
  const r = new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2(0, 0), kam);
  const v = r.intersectObjects(kokler(), true)[0], p = v && v.distance < 120 ? v.point : yor.target;
  const g = M.dugumYap({ ...o, p: [0, 0, 0] }, modeller), alt = o.tip === 'arazi' ? 0 : /^(topla|can|anahtar)$/.test(o.rol) || o.tip === 'isik' ? -1 : o.tip === 'bulut' ? -10 : o.tip === 'grup' ? 0 : new THREE.Box3().setFromObject(g).min.y;
  const n = x => (yapis ? Math.round(x * 2) / 2 : yuv(x));
  o.p = o.tip === 'arazi' ? [0, .02, 0] : [n(p.x), yuv(p.y - alt), n(p.z)];
  B.nesneler.push(o); dugumKur(o); sec(o.id); isle();
}
const modelKoy = (id, ad) => koy({ ...M.yeniNesne('kutu'), tip: 'model', model: id, ad, s: [1, 1, 1], doku: 'duz', kati: true, rol: 'yok' });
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
  proje = M.projeDuzelt(p); B = proje.bolumler[0]; modeller = await M.modelleriYukle(proje); secili = null; anD = null; oniz = null; fircaKapat(); gecmis.length = 0; konum = -1;
  $('ad').value = proje.ad; sahneKur(); panel(); isle();
}
function bolumAc(b) { B = b; secili = null; anD = null; oniz = null; fircaKapat(); sahneKur(); panel(); }
const sesYukle = async f => {
  if (f.size > 4e6) throw new Error('Ses dosyası 4 MB altında olmalı');
  const v = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(f); });
  if (!v.startsWith('data:audio/')) throw new Error('Bu bir ses dosyası değil');
  const id = M.yeniId(); proje.sesler[id] = { ad: f.name.replace(/\.[^.]+$/, '').slice(0, 40), veri: v }; return id;
};

// ---------------------------------------------------------------- kaydet ve dışa aktar
const dosyaAdi = () => proje.ad.replace(/[^\p{L}\p{N}._-]+/gu, '-') || 'oyun';
function indir(ad, icerik, tur) {
  if (kopru) { kopru.postMessage(JSON.stringify({ type: 'save', name: ad, mime: tur, content: icerik })); return; }
  const u = URL.createObjectURL(new Blob([icerik], { type: tur })); const a = el('a', { href: u, download: ad }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); bildir(ad + ' indiriliyor');
}
async function kopyala(t) {
  try { await navigator.clipboard.writeText(t); bildir('Kopyalandı'); }
  catch { const a = el('textarea', { value: t }); document.body.append(a); a.select(); const ok = document.execCommand('copy'); a.remove(); bildir(ok ? 'Kopyalandı' : 'Kopyalanamadı, dosya olarak indir'); }
}
export function oyunHtml() {
  const kacis = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;'), kullan = new Set(proje.bolumler.flatMap(b => b.nesneler.map(o => o.model)));
  const veri = JSON.stringify({ ...proje, modeller: Object.fromEntries(Object.entries(proje.modeller).filter(([k]) => kullan.has(k))) }).replace(/</g, '\\u003c').replace(/\u2028|\u2029/g, '');
  return '<!DOCTYPE html>\n<html lang="tr"><head><meta charset="utf-8"><title>' + kacis(proje.ad) + '</title><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover"><style>html,body{margin:0;height:100%;overflow:hidden;background:#8fd3f5;overscroll-behavior:none}#o{position:fixed;inset:0}</style></head><body><div id="o"></div>\n<script>' + $('motor').textContent + '</scr' + 'ipt>\n<script>(async function(){var p=' + veri + ';new Motor.Oyun({kap:document.getElementById("o"),proje:p,modeller:await Motor.modelleriYukle(p),menu:p.menu})})()</scr' + 'ipt></body></html>';
}
function disaAktar() {
  const h = oyunHtml(), mb = h.length / 1048576, yap = t => () => { kapa(); kopru.postMessage(JSON.stringify({ type: 'build', target: t, name: proje.ad, lang: 'html', langName: 'HTML', code: '', stdin: '', html: h })); };
  pencere(el('h2', { textContent: 'Oyunu dışa aktar' }), el('p', { className: 'not', textContent: `Oyun hazır (${mb.toFixed(1)} MB). İnternetsiz çalışır.` }),
    kopru ? el('div', { className: 'dug' }, dugme('Android uygulaması (APK) yap', yap('apk'), 'ana'), dugme('Windows (EXE)', yap('0')), dugme('Linux', yap('1')))
      : el('p', { className: 'not', textContent: 'APK için: oyunu kopyala, scp uygulamasını aç, kod alanına yapıştır, dili HTML seç ve APK oluştur.' }),
    !kopru && h.length > 5 * 1048576 ? el('p', { textContent: 'Yapıştırma yolu en fazla 5 MB kabul eder. Daha küçük model ve ses kullan.', style: 'color:var(--k)' }) : null,
    el('div', { className: 'dug' }, dugme('HTML indir', () => indir(dosyaAdi() + '.html', h, 'text/html')), dugme('Oyunu kopyala', () => kopyala(h), kopru ? '' : 'ana')), el('div', { className: 'dug' }, dugme('Kapat', kapa)));
}
const yeniAc = async p => { await kaydetSimdi(); kapa(); await projeAc(p); };
async function projelerPen() {
  await kaydetSimdi(); let l = []; try { l = await projeler(); } catch { bildir('Bu tarayıcıda kayıt kapalı'); }
  pencere(el('h2', { textContent: 'Projelerim' }), el('div', { className: 'cift' }, dugme('Yeni boş dünya', () => yeniAc(M.bosProje()), 'ana'), dugme('Örnek oyun', () => yeniAc(M.ornekProje()))),
    ...l.map(({ proje: p }) => el('div', { className: 'pr' }, dugme(p.ad + (p.id === proje.id ? ' (açık)' : ''), () => (p.id === proje.id ? kapa() : yeniAc(p))), p.id === proje.id ? dugme('Açık', kapa) : dugme('Sil', () => sor('Proje silinsin mi?', `"${p.ad}" bu cihazdan kalıcı olarak silinir.`, 'Sil', async () => { await vtIs('readwrite', s => s.delete('p:' + p.id)); projelerPen(); })))),
    el('div', { className: 'dug' }, dugme('Kapat', kapa)));
}
function menu() {
  const m = (t, f) => el('button', { className: 'tam', textContent: t, onclick: () => { kapa(); f(); } });
  pencere(el('h2', { textContent: proje.ad }), el('p', { className: 'not', textContent: 'Yaptıkların bu cihaza kendiliğinden kaydedilir. Yedek için projeyi dosya olarak da sakla.' }),
    m('Projelerim ve yeni dünya', projelerPen), m('Oyunu ana menüden oynat', () => oynat(true)), m(kopru ? 'Dışa aktar (APK, EXE, HTML)' : 'Dışa aktar (HTML / APK)', disaAktar),
    alan('Oyunda ana menü', el('input', { type: 'checkbox', checked: proje.menu, ariaLabel: 'Oyunda ana menü', style: 'width:24px;height:24px', onchange: e => { proje.menu = e.target.checked; isle(); } })),
    m('Projeyi dosyaya kaydet', () => indir(dosyaAdi() + '.motor.json', JSON.stringify(proje), 'application/json')), m('Projeyi kopyala', () => kopyala(JSON.stringify(proje))),
    m('Proje dosyası aç', () => dosyaSec('.json,application/json', async f => { const p = M.projeDuzelt(JSON.parse(await f.text())); if ((await projeler().catch(() => [])).some(x => x.proje.id === p.id)) p.id = M.yeniId(); sor('Proje açılsın mı?', 'Projedeki scriptler Oynat dediğinde çalışır; yalnızca güvendiğin dosyaları aç.', 'Aç', () => yeniAc(p)); })),
    el('div', { className: 'dug' }, dugme('Kapat', kapa)));
}

// ---------------------------------------------------------------- script penceresi
const ORNEKLER = {
  'Boş': 'function basla() {\n  // oyun başlayınca bir kez\n}\n\nfunction guncelle(dt) {\n  // her karede\n}\n\nfunction dokununca() {\n  // oyuncu dokununca\n}\n',
  'Konuşan karakter': 'function dokununca() {\n  oyun.mesaj("Merhaba! Balları topla.", 4);\n}\n',
  'Açılan kapı': '// 5 puan olunca yukarı kalkar\nlet y = 0;\n\nfunction guncelle(dt) {\n  if (oyun.puan >= 5 && y < 4) {\n    y += dt * 2;\n    ben.konum.y += dt * 2;\n  }\n}\n',
  'Düşen zemin': '// Basınca yarım saniye sonra düşer\nlet sayac = -1;\n\nfunction dokununca() {\n  if (sayac < 0) sayac = 0.5;\n}\n\nfunction guncelle(dt) {\n  if (sayac < 0) return;\n  sayac -= dt;\n  if (sayac <= 0) {\n    sayac = 0;\n    ben.konum.y -= 9 * dt;\n    if (ben.konum.y < -20) ben.yokEt();\n  }\n}\n',
  'Dokununca dans': 'function dokununca() {\n  ben.oynat("Dans", 3);\n  oyun.ses("kazan");\n}\n',
  'Oyuncuyu izle': 'function guncelle(dt) {\n  const o = oyun.oyuncu.konum;\n  ben.donus.y = Math.atan2(o.x - ben.konum.x, o.z - ben.konum.z);\n}\n',
};
$('yardim').textContent = `ben.konum.x / y / z     yeri
ben.donus.y             dönüşü (radyan)
ben.olcek(2)            boyutu
ben.renk("#ff0000")     rengi
ben.uzaklik(oyun.oyuncu)
ben.yokEt()
ben.oynat("Dans")       hazır ya da kendi animasyonun
ben.oynat(null)         animasyonu durdur
ben.mod                 kendi değişkenlerin

oyun.oyuncu             ayı
oyun.puan  oyun.can  oyun.zaman  oyun.anahtar
oyun.puanEkle(5)
oyun.hasarVer(1)
oyun.firlat(18)         oyuncuyu yukarı at
oyun.mesaj("Selam", 3)
oyun.ses("topla")       zipla, vur, hasar, yay, kayit, can, kazan
oyun.bul("Kapı")        adıyla nesne bulur
oyun.olustur("bal", x, y, z)
oyun.bolumeGit("Bölüm 2")
oyun.muzik("macera")    neseli, sakin, macera, gece, patron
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
function oynat(menu = false) {
  if (oyun) return;
  onizDur(); M.muzikDur();
  document.activeElement?.blur(); $('konsol').replaceChildren(); $('oyna').classList.add('ac');
  try { oyun = new M.Oyun({ kap: $('oyna'), proje: structuredClone(proje), modeller, hata: t => konsol(t, true), gunluk: t => konsol(t), bolum: menu ? 0 : proje.bolumler.indexOf(B), menu, duraklat: true }); $('oyna').append($('konsol'), $('dur')); }
  catch (e) { $('oyna').classList.remove('ac'); bildir('Oyun başlatılamadı: ' + e.message); }
}
function dur() { oyun?.kapat(); oyun = null; $('oyna').classList.remove('ac'); ciz1(); }

// ---------------------------------------------------------------- bağlantılar
$('oynat').onclick = () => oynat(); $('dur').onclick = dur; $('ekle').onclick = ekleAc; $('menuT').onclick = menu;
$('geri').onclick = () => gecmisGit(-1); $('ileri').onclick = () => gecmisGit(1); $('odak').onclick = odakla;
$('ad').onchange = e => { proje.ad = e.target.value.trim() || 'Oyun'; e.target.value = proje.ad; isle(); };
const silF = () => { if (!secili || anD) return; const s = new Set(soy(secili)); for (const i of s) { dugumler.get(i)?.removeFromParent(); dugumler.delete(i); } B.nesneler = B.nesneler.filter(o => !s.has(o.id)); sec(null); isle(); };
const kopyaF = () => {
  const o = secili && !anD && bulO(secili); if (!o) return;
  const yeni = new Map(soy(o.id).map(i => [i, M.yeniId()])), l = [...yeni].map(([i, y]) => { const k = structuredClone(bulO(i)); k.id = y; if (yeni.has(k.ust)) k.ust = yeni.get(k.ust); if (k.rol === 'oyuncu') k.rol = 'konus'; return k; });
  const g = dugumler.get(o.id), b = new THREE.Box3().setFromObject(g).getSize(new THREE.Vector3()).x; l[0].p[0] = yuv(l[0].p[0] + (o.ust ? .3 : Math.max(.5, Math.round(b * 2) / 2)));
  B.nesneler.push(...l); dugumKur(l[0]); sec(l[0].id); isle();
};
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
// scp uygulamasının içindeyse: özel mesaj kanalı (tek tuşla APK)
addEventListener('message', e => { if (kopru || e.source !== null || e.data !== 'scp-init' || !e.ports?.[0]) return; kopru = e.ports[0]; kopru.start?.(); });
(async () => {
  let p = null;
  try {
    const eski = await vtIs('readonly', s => s.get('son')); // önceki sürümün tek projesi: listeye taşınır
    if (eski) { const x = M.projeDuzelt(eski); await vtIs('readwrite', s => { s.put({ proje: x, zaman: Date.now() - 1000 }, 'p:' + x.id); return s.delete('son'); }); }
    else { const id = await vtIs('readonly', s => s.get('sonId')); p = id && (await vtIs('readonly', s => s.get('p:' + id)))?.proje; }
  } catch { /* depo yok */ }
  try { await projeAc(p || M.bosProje()); } catch { await projeAc(M.bosProje()); }
})();
export const _test = { projeAc, firca: () => fir, get B() { return B; }, get anD() { return anD; }, get oniz() { return oniz; }, get proje() { return proje; }, get oyun() { return oyun; }, get secili() { return secili; }, sec, kam, dugumler, tasi };
