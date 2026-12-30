// Oyunu çalıştıran çekirdek: sahne, girişler, roller, scriptler, kamera, ses ve ekran arayüzü.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { dugumYap, canlandir, klipBul, rolAyar, rolMetin, yeniNesne, baglantiYeri } from './modeller.js';
import { animBul, animUygula, parcalar, HAZIR } from './animasyon.js';
import { cal, muzikCal, muzikDur, sesAyar, sesAcik, sesUyandir } from './ses.js';
import { Carpisan, Govde } from './fizik.js';

const ADIM = 1 / 60;
const V = () => new THREE.Vector3();

export async function modelleriYukle(proje) {
  const sonuc = {}, l = new GLTFLoader();
  for (const [id, m] of Object.entries(proje.modeller || {})) {
    try { sonuc[id] = await l.parseAsync(Uint8Array.from(atob(m.veri), c => c.charCodeAt(0)).buffer, ''); }
    catch (e) { console.warn('Model yüklenemedi: ' + m.ad, e); }
  }
  return sonuc;
}

export function ortamKur(sahne, ort) {
  const ust = new THREE.Color(ort.gokUst), alt = new THREE.Color(ort.gokAlt);
  const gok = new THREE.Mesh(new THREE.SphereGeometry(400, 24, 12), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: ust }, b: { value: alt } },
    vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform vec3 a,b;varying vec3 p;void main(){gl_FragColor=vec4(mix(b,a,smoothstep(-.05,.6,p.y)),1.);\n#include <colorspace_fragment>\n}',
  }));
  gok.renderOrder = -1; gok.frustumCulled = false; gok.raycast = () => {};
  const gunes = new THREE.DirectionalLight('#fff3d6', 2.4 * ort.isik);
  gunes.castShadow = true; gunes.shadow.mapSize.set(1536, 1536); gunes.shadow.bias = -.0004; gunes.shadow.normalBias = .04;
  Object.assign(gunes.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 90 });
  const gok2 = new THREE.HemisphereLight(alt.clone().lerp(new THREE.Color('#fff'), .5), '#8a7a5c', 1.7 * ort.isik);
  sahne.fog = ort.sis > 0 ? new THREE.Fog(alt, 25 + 90 * (1 - ort.sis), 90 + 200 * (1 - ort.sis)) : null;
  sahne.add(gok, gunes, gunes.target, gok2);
  return { odak(p) { gok.position.copy(p); gunes.target.position.copy(p); gunes.position.set(p.x + 14, p.y + 34, p.z + 16); } };
}

export function cizer(kap) {
  const r = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  r.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  r.domElement.style.cssText = 'display:block;width:100%;height:100%;touch-action:none;outline:none';
  kap.append(r.domElement);
  return r;
}

const CSS = `.mo{position:absolute;inset:0;overflow:hidden;background:#8fd3f5;font-family:system-ui,sans-serif;color:#fff;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
.mo .ust{position:absolute;top:max(12px,env(safe-area-inset-top));left:14px;display:flex;gap:10px;pointer-events:none;font:800 20px system-ui}
.mo .ust div{background:rgba(20,30,45,.55);border-radius:99px;padding:7px 15px;display:flex;gap:8px;align-items:center;font-variant-numeric:tabular-nums}
.mo .ust svg{width:20px;height:20px}
.mo .joy{position:absolute;width:124px;height:124px;border-radius:50%;background:rgba(255,255,255,.2);border:2px solid rgba(255,255,255,.55);transform:translate(-50%,-50%);pointer-events:none}
.mo .joy i{position:absolute;left:50%;top:50%;width:54px;height:54px;margin:-27px;border-radius:50%;background:rgba(255,255,255,.85)}
.mo .tus{position:absolute;border:0;border-radius:50%;color:#fff;touch-action:none;display:grid;place-items:center;padding:0;box-shadow:inset 0 0 0 3px rgba(255,255,255,.6)}
.mo .tus.bas{transform:scale(.92);filter:brightness(1.25)}.mo .tus svg{width:46%;pointer-events:none}
.mo .z{right:24px;bottom:max(28px,env(safe-area-inset-bottom));width:86px;height:86px;background:rgba(47,125,224,.8)}
.mo .v{right:122px;bottom:max(20px,env(safe-area-inset-bottom));width:66px;height:66px;background:rgba(224,72,58,.8)}
.mo .msj{position:absolute;left:50%;top:17%;transform:translateX(-50%);background:rgba(20,30,45,.8);padding:11px 20px;border-radius:14px;font:600 17px system-ui;text-align:center;max-width:82%;opacity:0;transition:opacity .25s;pointer-events:none}
.mo .son{position:absolute;inset:0;display:none;place-content:center;justify-items:center;gap:14px;background:rgba(12,20,34,.62);text-align:center}
.mo .son b{font:800 40px/1.1 system-ui}.mo .son p{margin:0;font-size:18px}
.mo .son button{border:0;border-radius:14px;background:#ffc62e;color:#2b1c00;font:800 19px system-ui;padding:14px 30px;margin-top:6px}
.mo .gizli{display:none!important}
.mo .dur{position:absolute;right:calc(14px + var(--dx,0px));top:max(12px,env(safe-area-inset-top));width:44px;height:44px;border:0;border-radius:50%;background:rgba(20,30,45,.55);display:grid;place-items:center;padding:0}.mo .dur svg{width:20px}
.mo .menu{position:absolute;inset:0;display:none;align-content:safe center;justify-items:center;gap:11px;padding:20px;overflow:auto;background:linear-gradient(rgba(10,20,34,.3),rgba(10,20,34,.66));text-align:center}
.mo .menu h1{margin:0 0 12px;font:800 clamp(34px,9vmin,64px)/1.05 system-ui;text-shadow:0 4px 18px rgba(0,0,0,.45);overflow-wrap:anywhere}
.mo .menu button{border:0;border-radius:15px;background:rgba(255,255,255,.93);color:#17212e;font:700 18px system-ui;padding:13px 26px;width:min(290px,80vw)}.mo .menu button.a{background:#ffc62e;color:#2b1c00;font-weight:800;font-size:21px}.mo .menu button:disabled{opacity:.45}
.mo .bol{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:9px;width:min(560px,88vw)}.mo .menu .bol button{width:auto;padding:15px 8px;overflow-wrap:anywhere}
.mo .son button.i{background:rgba(255,255,255,.9);font-size:16px;padding:11px 24px;margin:0}
.mo .kir{position:absolute;inset:0;pointer-events:none;box-shadow:inset 0 0 90px 30px #e0342c;opacity:0;transition:opacity .4s}`;
const IK = {
  dur: '<svg viewBox="0 0 24 24" fill="#fff"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>',
  anahtar: '<svg viewBox="0 0 24 24" fill="none" stroke="#ffd23f" stroke-width="3" stroke-linecap="round"><circle cx="8" cy="8" r="4.500"/><path d="m11.500 11.500 8.500 8.500M16 16l3-3"/></svg>',
  bal: '<svg viewBox="0 0 24 24"><path d="M12 1l10 5.5v11L12 23 2 17.500V6.500z" fill="#ffb51f"/><path d="M12 6l5.500 3v6L12 18l-5.500-3V9z" fill="#ffe08a"/></svg>',
  kalp: '<svg viewBox="0 0 24 24"><path d="M12 22C-4 11 4 0 12 6.500 20 0 28 11 12 22z" fill="#ff5168"/></svg>',
  yukari: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3.600" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20V5M5 11l7-7 7 7"/></svg>',
  pence: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"><path d="M6 4c0 6-1 11-3 15M13 3c0 8-1 13-3 18M20 4c0 7-1 12-3 16"/></svg>',
};

// ---------------------------------------------------------------- scriptler
/** Kullanıcı kodunu derler. new Function yasaksa (sıkı CSP) satır içi <script> ile dener. */
export function kodDerle(kod) {
  const adlar = [['basla', 'start'], ['guncelle', 'update'], ['dokununca', 'onTouch']];
  const govde = kod + '\n;return {' + adlar.map(([a, b]) => `${a}:typeof ${a}==="function"?${a}:typeof ${b}==="function"?${b}:null`).join(',') + '};';
  try { return new Function('ben', 'oyun', 'THREE', govde); }
  catch (e) {
    if (!(e instanceof EvalError) && !/Content Security|unsafe-eval/i.test(e.message)) throw e;
    const s = document.createElement('script');
    let hata = null;
    const yakala = ev => { hata = ev.message; ev.preventDefault(); };
    window.__motorKod = null; window.addEventListener('error', yakala);
    s.textContent = 'window.__motorKod=function(ben,oyun,THREE){' + govde + '\n}';
    document.head.append(s); s.remove(); window.removeEventListener('error', yakala);
    if (!window.__motorKod) throw new SyntaxError(hata || 'Kod derlenemedi');
    return window.__motorKod;
  }
}

/** Scriptlerin gördüğü nesne. */
class Varlik {
  constructor(oyun, o, g) {
    this.oyun = oyun; this.veri = o; this.dugum = g; this.ad = o.ad; this.canli = true; this.mod = {};
    this.ev = g.position.clone();
    this.konum = g.position; this.donus = g.rotation; // donus radyan
  }
  renk(r) { this.dugum.traverse(x => { if (x.isMesh && x.userData.nesne === this.veri.id) { x.material = x.material.clone(); x.material.color.set(r); } }); }
  olcek(x, y = x, z = x) { this.dugum.scale.set(x, y, z); this.veri.s = [x, y, z]; this.carp.yenile(); }
  uzaklik(d) { return this.carp.p.distanceTo(d.carp.p); }
  /** Hazır ya da editörde yapılmış animasyonu adıyla (veya anahtarıyla) oynatır. ad boşsa durdurur. */
  oynat(ad, sn) {
    if (!ad) { this.zorla = null; return; }
    const p = this.oyun.proje, bul = l => Object.entries(l || {}).find(([k, a]) => k === ad || a.ad === ad)?.[1], an = bul(p.animasyonlar) || bul(HAZIR);
    if (!an) throw new Error('Animasyon bulunamadı: ' + ad);
    this.zorla = { an, t: 0, son: sn ?? (an.dongu ? Infinity : an.sure) }; this.anT = 0; this.carp.canli = true;
  }
  yokEt() { this.oyun.yokEt(this); }
}

export class Oyun {
  constructor({ kap, proje, modeller = {}, hata = console.error, gunluk = console.log, bolum = 0, menu = false, duraklat = true }) {
    this.bolumler = proje.bolumler || [{ ad: proje.ad, ortam: proje.ortam, nesneler: proje.nesneler }]; this.bolumNo = Math.min(bolum, this.bolumler.length - 1); this.menude = menu; this.durdu = false; this.menuVar = menu;
    this.kap = kap; this.proje = proje; this.modeller = modeller; this.hata = hata; this.gunluk = gunluk;
    this.kok = document.createElement('div'); this.kok.className = 'mo';
    this.stil = document.createElement('style'); this.stil.textContent = CSS;
    kap.append(this.stil, this.kok);
    this.cizer = cizer(this.kok);
    this.kamera = new THREE.PerspectiveCamera(60, 1, .1, 900);
    this.arayuz(); this.girisler(); this.kur(); if (menu) this.menuAc(); if (!duraklat) this.durT.classList.add('gizli');
    this.saat = performance.now(); this.biriken = 0;
    const dongu = t => { this.kare = requestAnimationFrame(dongu); this.cerceve(t); };
    this.kare = requestAnimationFrame(dongu);
  }

  // ------------------------------------------------------------ kurulum
  kur() {
    const B = this.bolum = this.bolumler[this.bolumNo];
    this.sahne = new THREE.Scene(); this.ortamVeri = B.ortam;
    this.ortam = ortamKur(this.sahne, B.ortam); this.anahtar = 0; this.vites = {};
    this.varliklar = []; this.dunya = []; this.tetikler = []; this.karisimlar = []; this.tanecikler = [];
    this.puan = 0; this.zaman = 0; this.bitti = false; this.oyuncu = null; this.sars = 0;
    this.son.style.display = 'none';
    // önce tüm düğümler ve ebeveyn bağları, sonra davranışlar
    const veri = B.nesneler.map(o => structuredClone(o)), dug = new Map(veri.map(o => [o.id, dugumYap(o, this.modeller)]));
    for (const o of veri) { const u = o.ust && dug.get(o.ust), g = dug.get(o.id); (u ? baglantiYeri(u, o.kemik) : this.sahne).add(g); }
    this.sahne.updateMatrixWorld(true);
    for (const o of veri) if (o.ust && (o.rol === 'oyuncu' || o.rol === 'dusman')) this.sahne.attach(dug.get(o.id)); // kendi yürüyenler bağımsızdır
    for (const o of veri) this.ekle(o, dug.get(o.id));
    if (!this.oyuncu) { // oyuncu yoksa sahneyi yine de gösterebilelim
      this.ekle(yeniNesne('ayi', [0, 3, 0]));
      if (!this.menude) this.mesaj('Sahnede oyuncu yok, geçici bir ayı kondu.', 4);
    }
    const o = this.oyuncu;
    this.dogus = o.konum.clone(); this.can = this.enCok = Math.max(1, rolAyar(o.veri, 'can'));
    this.aci = o.donus.y + Math.PI; this.egim = .38; this.uzak = 7.5; this.hedef = o.konum.clone();
    this.toplam = this.varliklar.filter(v => v.veri.rol === 'topla').reduce((a, v) => a + rolAyar(v.veri, 'puan'), 0);
    this.hud(); if (!this.menude) for (const v of [...this.varliklar]) this.kodBaslat(v);
    muzikCal(B.muzik, this.proje.sesler);
  }

  ekle(o, g) {
    if (!g) { g = dugumYap(o, this.modeller); this.sahne.add(g); g.updateMatrixWorld(true); }
    const v = new Varlik(this, o, g); g.userData.varlik = v; parcalar(g); if (o.rol !== 'oyuncu' && o.rol !== 'dusman' && o.rol !== 'konus' && !g.userData.kemik) g.userData.anKok = true;
    v.carp = new Carpisan(o, g); v.carp.varlik = v;
    this.varliklar.push(v);
    if (o.rol === 'oyuncu') {
      if (!this.oyuncu) {
        this.oyuncu = v; v.boy = Math.min(3, Math.max(.35, v.carp.olcek.y * (o.kar?.boy || 1))); v.govde = new Govde(g.position.toArray(), v.boy); v.d = { hiz: 0, yerde: true, vy: 0, saldiri: 0, inis: 0 };
        v.yon = g.rotation.y; v.ziplama = 0; v.havada = 0; v.basili = 0; v.dokunulmaz = 0;
      }
    } else if (o.rol === 'konus') { v.d = { hiz: 0, yerde: true, vy: 0 }; v.yon = v.ilkYon = g.rotation.y; }
    else if (o.rol === 'dusman') { v.d = { hiz: 0, yerde: true, vy: 0 }; v.canPuan = rolAyar(o, 'can'); v.yon = g.rotation.y; v.bekle = Math.random() * 2; v.git = v.ev.clone(); }
    if (Object.values(o.animler || {}).some(Boolean)) v.carp.canli = true;
    let tasinan = false; // karakterin taktığı eşya engel olmaz
    g.traverseAncestors(u => { if (u.userData.nesne && this.bolum.nesneler.some(n => n.id === u.userData.nesne && /^(oyuncu|dusman)$/.test(n.rol))) tasinan = true; });
    if (o.kati && o.tip !== 'grup' && o.rol !== 'oyuncu' && o.rol !== 'dusman' && !tasinan) this.dunya.push(v.carp);
    if (g.userData.klipler?.length) {
      const m = v.karisim = new THREE.AnimationMixer(g.userData.ic); v.klip = {};
      for (const t of ['dur', 'yuru', 'kos', 'zipla', 'saldir']) { const sec = o.animler?.[t], k = sec?.startsWith('klip:') ? g.userData.klipler.find(x => x.name === sec.slice(5)) : klipBul(g.userData.klipler, t); if (k) v.klip[t] = m.clipAction(k); }
      if (o.rol !== 'oyuncu' && o.rol !== 'dusman' && !v.klip.dur) v.klip.dur = m.clipAction(g.userData.klipler[0]);
      if (v.klip.zipla) { v.klip.zipla.setLoop(THREE.LoopOnce); v.klip.zipla.clampWhenFinished = true; }
      this.klipOyna(v, 'dur');
    }
    return v;
  }

  klipOyna(v, ad) {
    if (!v.klip) return;
    const a = v.klip[ad] || (ad === 'kos' && v.klip.yuru) || (ad === 'yuru' && v.klip.kos) || v.klip.dur;
    if (!a || a === v.oynayan) return;
    a.reset().fadeIn(.18).play(); v.oynayan?.fadeOut(.18); v.oynayan = a;
  }

  kodBaslat(v) {
    if (!v.veri.kod?.trim()) return;
    try { v.kod = kodDerle(v.veri.kod)(v, this, THREE); v.kod.basla?.(); }
    catch (e) { this.kodHatasi(v, e); }
  }
  kodHatasi(v, e) { v.kod = null; this.hata(`${v.ad}: ${e.message}`); }

  // ------------------------------------------------------------ scriptlerin kullandığı işlevler
  bul(ad) { return this.varliklar.find(v => v.ad === ad) || null; }
  hepsi(ad) { return this.varliklar.filter(v => v.ad === ad); }
  olustur(tip, x, y, z, ek = {}) { const v = this.ekle(yeniNesne(tip, [x, y, z], ek)); this.kodBaslat(v); return v; }
  yokEt(v) {
    if (!v.canli) return;
    v.dugum.traverse(x => { const c = x.userData.varlik; if (c) { c.canli = false; c.karisim?.stopAllAction(); } }); // çocuklarıyla birlikte
    v.dugum.removeFromParent(); this.varliklar = this.varliklar.filter(x => x.canli); this.dunya = this.dunya.filter(x => x.varlik.canli);
  }
  ses(ad) { cal(ad, this.proje.sesler); }
  muzik(ad) { muzikCal(Object.entries(this.proje.sesler || {}).find(([, x]) => x.ad === ad)?.[0] || ad, this.proje.sesler); }
  bolumeGit(i) { if (typeof i === 'string') i = this.bolumler.findIndex(b => b.ad === i); if (!this.bolumler[i]) throw new Error('Bölüm bulunamadı'); this.menude = false; this.bolumNo = i; this.sira = true; }
  mesaj(t, sn = 2.5) { this.msj.textContent = t; this.msj.style.opacity = 1; clearTimeout(this.msjT); this.msjT = setTimeout(() => (this.msj.style.opacity = 0), sn * 1000); }
  puanEkle(n) { this.puan += n; this.hud(); }
  yaz(...a) { this.gunluk(a.map(x => (typeof x === 'object' ? JSON.stringify(x) : String(x))).join(' ')); }
  firlat(guc) { const g = this.oyuncu.govde; g.v.y = guc; g.yerde = false; g.zemin = null; this.oyuncu.havada = 1; }

  hasarVer(n = 1, yon) {
    const o = this.oyuncu;
    if (this.bitti || o.dokunulmaz > 0) return false;
    this.can -= n; o.dokunulmaz = 1.5; this.sars = .35; cal('hasar'); this.hud();
    this.kir.style.opacity = .7; setTimeout(() => (this.kir.style.opacity = 0), 130);
    if (yon) { o.govde.v.set(yon.x * 9, 7, yon.z * 9); o.govde.yerde = false; o.sersem = .25; }
    if (this.can <= 0) this.bitir(false);
    return true;
  }
  yenidenDog() { const g = this.oyuncu.govde; g.p.copy(this.dogus); g.v.set(0, 0, 0); g.yerde = false; g.zemin = null; this.oyuncu.dokunulmaz = 1.5; }
  kazan() { this.bitir(true); }
  bitir(k) {
    if (this.bitti) return;
    this.bitti = true; muzikDur(); cal(k ? 'kazan' : 'kaybet'); this.oyuncu.kazandi = k;
    const sonra = k && this.bolumNo + 1 < this.bolumler.length;
    if (k) this.kayitYaz(Math.min(this.bolumler.length - 1, this.bolumNo + 1));
    this.son.querySelector('b').textContent = !k ? 'Oyun bitti' : sonra || this.bolumler.length < 2 ? 'Kazandın!' : 'Oyunu bitirdin!';
    this.son.querySelector('p').textContent = `Puan: ${this.puan}${this.toplam ? ' / ' + this.toplam : ''}   Süre: ${Math.floor(this.zaman / 60)}:${String(Math.floor(this.zaman % 60)).padStart(2, '0')}`;
    const [ileri, tekrar, menu] = this.son.querySelectorAll('button');
    ileri.classList.toggle('gizli', !sonra); tekrar.className = sonra ? 'i' : ''; menu.classList.toggle('gizli', !this.menuVar);
    setTimeout(() => { if (this.kare && this.bitti) this.son.style.display = 'grid'; }, 900);
  }
  anahtarAd() { return 'motor:' + (this.proje.id || this.proje.ad); }
  acikBolum() { try { return Math.max(0, +localStorage.getItem(this.anahtarAd()) || 0); } catch { return 0; } }
  kayitYaz(n) { try { if (this.menuVar && n > this.acikBolum()) localStorage.setItem(this.anahtarAd(), n); } catch { /* depo yok */ } }

  // ------------------------------------------------------------ menüler
  panelAc(baslik, dugmeler, izgara) {
    const m = this.menu, d = ([t, f, c = '', kapali]) => { const b = document.createElement('button'); b.textContent = t; b.className = c; b.disabled = !!kapali; b.onclick = f; return b; };
    const h = document.createElement('h1'); h.textContent = baslik; m.replaceChildren(h);
    if (izgara) { const g = document.createElement('div'); g.className = 'bol'; g.append(...izgara.map(d)); m.append(g); }
    m.append(...dugmeler.map(d)); m.style.display = 'grid'; this.oyunArayuz(false);
  }
  panelKapa() { this.menu.style.display = 'none'; this.oyunArayuz(true); }
  oyunArayuz(a) { for (const e of [this.ust, this.zTus, this.vTus, this.durT]) e.style.visibility = a ? '' : 'hidden'; this.giris.x = this.giris.y = 0; this.joy.style.display = 'none'; }
  menuAc() {
    if (!this.menude) { this.menude = true; this.temizle(); this.kur(); }
    this.durdu = false; const n = this.acikBolum();
    this.panelAc(this.proje.ad, [[n ? 'Devam et' : 'Oyna', () => this.basla(Math.min(n, this.bolumler.length - 1)), 'a'], ...(this.bolumler.length > 1 ? [['Bölümler', () => this.bolumSec()]] : []), this.sesDugme(() => this.menuAc())]);
  }
  bolumSec() { const n = this.acikBolum(); this.panelAc('Bölümler', [['Geri', () => this.menuAc()]], this.bolumler.map((b, i) => [`${i + 1}. ${b.ad}`, () => this.basla(i), '', i > n])); }
  sesDugme(f) { return [sesAcik() ? 'Ses: açık' : 'Ses: kapalı', () => { sesAyar(!sesAcik()); f(); }]; }
  basla(i) { this.menude = false; this.bolumNo = i; this.panelKapa(); this.bastan(); if (this.bolumler.length > 1) this.mesaj(this.bolum.ad); }
  duraklat() {
    if (this.bitti || this.menude) return;
    this.durdu = true;
    this.panelAc('Duraklatıldı', [['Devam et', () => { this.durdu = false; this.panelKapa(); }, 'a'], ['Bölüme baştan başla', () => { this.durdu = false; this.panelKapa(); this.bastan(); }], this.sesDugme(() => this.duraklat()), ...(this.menuVar ? [['Ana menü', () => this.menuAc()]] : [])]);
  }

  // ------------------------------------------------------------ arayüz ve girişler
  arayuz() {
    const e = (c, h = '', t = 'div') => { const x = document.createElement(t); x.className = c; x.innerHTML = h; this.kok.append(x); return x; };
    this.kir = e('kir');
    const u = this.ust = e('ust', `<div>${IK.bal}<span></span></div><div>${IK.kalp}<span></span></div><div>${IK.anahtar}<span></span></div>`);
    [this.puanY, this.canY, this.anahtarY] = u.querySelectorAll('span'); this.durT = e('dur', IK.dur, 'button'); this.durT.setAttribute('aria-label', 'Duraklat'); this.durT.onclick = () => this.duraklat();
    this.joy = e('joy', '<i></i>'); this.joy.style.display = 'none';
    this.zTus = e('tus z', IK.yukari, 'button'); this.vTus = e('tus v', IK.pence, 'button');
    this.zTus.setAttribute('aria-label', 'Zıpla'); this.vTus.setAttribute('aria-label', 'Vur');
    this.msj = e('msj');
    this.son = e('son', '<b></b><p></p><button>Sonraki bölüm</button><button>Tekrar oyna</button><button class="i">Ana menü</button>'); this.menu = e('menu');
    const [ileri, tekrar, menu] = this.son.querySelectorAll('button');
    ileri.onclick = () => this.basla(this.bolumNo + 1); tekrar.onclick = () => this.bastan(); menu.onclick = () => this.menuAc();
  }
  hud() { this.puanY.textContent = this.puan + (this.toplam ? ' / ' + this.toplam : ''); this.canY.textContent = Math.max(0, this.can ?? 0); this.anahtarY.textContent = this.anahtar; this.anahtarY.parentNode.classList.toggle('gizli', !this.anahtar); }
  bastan() { this.temizle(); this.kur(); }

  girisler() {
    const g = this.giris = { x: 0, y: 0, tus: {}, zipla: false }, ac = this.kes = new AbortController(), s = { signal: ac.signal };
    const c = this.cizer.domElement, par = new Map(); this.kok.addEventListener('pointerdown', sesUyandir, s); this.kok.addEventListener('click', sesUyandir, s);
    c.addEventListener('pointerdown', e => {
      try { c.setPointerCapture(e.pointerId); } catch { /* sentetik olay */ }
      const b = c.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
      const sol = x < b.width * .45 && e.pointerType !== 'mouse' && ![...par.values()].some(p => p.sol);
      par.set(e.pointerId, { sol, x, y, sx: x, sy: y });
      if (sol) { this.joy.style.display = 'block'; this.joy.style.left = x + 'px'; this.joy.style.top = y + 'px'; this.joy.firstChild.style.transform = ''; }
    }, s);
    c.addEventListener('pointermove', e => {
      const p = par.get(e.pointerId);
      if (!p) return;
      const b = c.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
      if (p.sol) {
        let dx = (x - p.sx) / 50, dy = (y - p.sy) / 50; const L = Math.hypot(dx, dy);
        if (L > 1) { dx /= L; dy /= L; }
        this.joy.firstChild.style.transform = `translate(${dx * 42}px,${dy * 42}px)`;
        g.x = L < .12 ? 0 : dx; g.y = L < .12 ? 0 : dy;
      } else { this.aci -= (x - p.x) * .0065; this.egim = Math.min(1.25, Math.max(-.15, this.egim + (y - p.y) * .005)); this.elle = 1.6; }
      p.x = x; p.y = y;
    }, s);
    const birak = e => { const p = par.get(e.pointerId); par.delete(e.pointerId); if (p?.sol) { g.x = g.y = 0; this.joy.style.display = 'none'; } };
    c.addEventListener('pointerup', birak, s); c.addEventListener('pointercancel', birak, s);
    c.addEventListener('wheel', e => { e.preventDefault(); this.uzak = Math.min(16, Math.max(3.5, this.uzak + e.deltaY * .006)); }, { passive: false, ...s });
    const dugme = (el, bas, bit) => {
      el.addEventListener('pointerdown', e => { e.preventDefault(); el.classList.add('bas'); bas(); }, s);
      for (const t of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(t, () => { el.classList.remove('bas'); bit?.(); }, s);
    };
    dugme(this.zTus, () => { this.oyuncu.basili = .13; g.zipla = true; }, () => (g.zipla = false));
    dugme(this.vTus, () => this.vur());
    this.kok.addEventListener('contextmenu', e => e.preventDefault(), s);
    window.addEventListener('keydown', e => {
      if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      if (/^(Arrow|Space)/.test(e.code)) e.preventDefault();
      if (e.repeat) return;
      if (e.code === 'KeyP') { if (this.durdu) { this.durdu = false; this.panelKapa(); } else this.duraklat(); return; }
      if (this.menude || this.durdu) return;
      g.tus[e.code] = true;
      if (e.code === 'Space') { this.oyuncu.basili = .13; g.zipla = true; }
      if (e.code === 'KeyJ' || e.code === 'KeyF') this.vur();
    }, s);
    window.addEventListener('keyup', e => { g.tus[e.code] = false; if (e.code === 'Space') g.zipla = false; }, s);
    window.addEventListener('blur', () => { g.tus = {}; g.x = g.y = 0; g.zipla = false; }, s);
  }
  vur() { const o = this.oyuncu; if (!this.bitti && !this.menude && !this.durdu && !(o.d.saldiri > 0)) { o.d.saldiri = 1; cal('vur'); } }

  // ------------------------------------------------------------ döngü
  cerceve(t) {
    const gecen = Math.min(.1, (t - this.saat) / 1000 || 0); this.saat = t;
    this.biriken += Math.max(0, gecen);
    if (this.durdu) this.biriken = 0;
    while (this.biriken >= ADIM) { this.biriken -= ADIM; this.adim(ADIM); }
    if (this.sira) { this.sira = false; this.basla(this.bolumNo); }
    this.goruntu(Math.max(gecen, 0));
  }

  adim(dt) {
    this.zaman += this.bitti ? 0 : dt; this.saatT = (this.saatT || 0) + dt;
    for (const v of [...this.varliklar]) {
      if (!v.canli) continue;
      const o = v.veri, g = v.dugum;
      switch (o.rol) {
        case 'topla': case 'can': case 'anahtar': g.rotation.y += 2.4 * dt; g.position.y = v.ev.y + Math.sin(this.saatT * 2.5 + v.ev.x) * .1; break;
        case 'don': g.rotation.y += rolAyar(o, 'hiz') * Math.PI / 180 * dt; break;
        case 'hareket': {
          const k = (1 - Math.cos(this.saatT / Math.max(.2, rolAyar(o, 'sure')) * 2 * Math.PI)) / 2;
          g.position.set(v.ev.x + rolAyar(o, 'x') * k, v.ev.y + rolAyar(o, 'y') * k, v.ev.z + rolAyar(o, 'z') * k); break;
        }
        case 'dusman': this.dusmanAdim(v, dt); break;
        case 'zipla': v.ez = Math.max(0, (v.ez || 0) - dt * 4); g.scale.y = o.s[1] * (1 - .5 * v.ez * Math.cos(v.ez * 12)); break;
        case 'kapi': if (v.aciliyor && (v.ac = v.ac || 0) < 1) { v.ac = Math.min(1, v.ac + dt * 1.1); g.position.y = v.ev.y + v.ac * g.scale.y * 1.02; } break;
        case 'dusen': {
          if (v.dustu === undefined) { if (this.oyuncu.govde.zemin === v.carp) v.dustu = 0; break; }
          v.dustu += dt; const b = rolAyar(o, 'sure'), k = v.dustu - b;
          if (k < 0) g.position.x = v.ev.x + Math.sin(v.dustu * 60) * .03; else { g.position.x = v.ev.x; g.position.y = v.ev.y - 9 * k * k; }
          if (k > rolAyar(o, 'geri')) { v.dustu = undefined; g.position.copy(v.ev); } break;
        }
        case 'konus': this.konusAdim(v, dt); break;
        case 'isinla': { const i = g.getObjectByName('don'); if (i) i.material.opacity = .42 + Math.sin(this.saatT * 4) * .18; v.bekle = Math.max(0, (v.bekle || 0) - dt); break; }
        case 'bitis': { const b = g.getObjectByName('bez'); if (b) b.rotation.y = Math.sin(this.saatT * 2.6) * .3; break; }
      }
      if (g.userData.anKok) { // eşya animasyonu
        const an = this.anim(v, 'dur', dt); if (an) animUygula(g, an, v.anT);
      }
      if (v.kod?.guncelle && !this.bitti) { try { v.kod.guncelle(dt); } catch (e) { this.kodHatasi(v, e); } }
    }
    for (const v of this.varliklar) v.carp.guncelle();
    this.oyuncuAdim(dt);
    if (!this.bitti && !this.menude) this.temaslar();
  }

  /** Bu durumda oynayacak özel animasyon; yoksa null (kendiliğinden hareket). */
  anim(v, durum, dt) {
    if (v.zorla) { v.zorla.t += dt; v.anT = v.zorla.t; if (v.zorla.t < v.zorla.son) return v.zorla.an; v.zorla = null; v.anD = null; }
    const an = animBul(this.proje, v.veri.animler?.[durum]);
    if (v.anD !== durum) { v.anD = durum; v.anT = 0; } else v.anT = (v.anT || 0) + dt;
    return an;
  }
  karakterCiz(v, durum, dt) {
    const an = this.anim(v, durum, dt);
    if (an) { if (durum === 'saldir' && !v.zorla) v.anT = (1 - v.d.saldiri) * an.sure; animUygula(v.dugum, an, v.anT, 1 - Math.exp(-20 * dt)); v.ozel = true; return; }
    if (v.ozel) { v.ozel = false; for (const n of Object.values(parcalar(v.dugum))) { const d = n.userData.din; n.position.copy(d.p); n.scale.copy(d.s); if (n === v.dugum.userData.kemik?.ic || n === v.dugum.userData.icGrup) n.rotation.copy(d.r); } }
    canlandir(v.dugum, v.d, dt);
  }
  konusAdim(v, dt) {
    const o = this.oyuncu.konum, u = v.carp.p.distanceTo(o), yakin = u < 2.8 * Math.max(1, v.carp.olcek.y) && !this.menude;
    if (yakin && !v.yakin) { const s = rolMetin(v.veri, 'soz'); if (s) { this.mesaj(v.ad + ': ' + s, Math.max(3, s.length * .07)); cal('konus'); } if (v.dugum.userData.kemik?.sagKol && !v.zorla && !v.veri.animler?.dur) v.oynat('salla', 1.6); }
    v.yakin = yakin;
    if (v.dugum.parent === this.sahne) { const f = (yakin ? Math.atan2(o.x - v.konum.x, o.z - v.konum.z) : v.ilkYon) - v.yon; v.yon += Math.atan2(Math.sin(f), Math.cos(f)) * Math.min(1, 6 * dt); v.donus.set(0, v.yon, 0); }
    this.karakterCiz(v, 'dur', dt);
  }

  oyuncuAdim(dt) {
    const v = this.oyuncu, g = v.govde, o = v.veri, i = this.giris, d = v.d, T = i.tus;
    const donus = g.tasi(); v.yon += donus;
    let x = i.x + ((T.KeyD || T.ArrowRight) ? 1 : 0) - ((T.KeyA || T.ArrowLeft) ? 1 : 0), y = i.y + ((T.KeyS || T.ArrowDown) ? 1 : 0) - ((T.KeyW || T.ArrowUp) ? 1 : 0);
    let L = Math.hypot(x, y); if (L > 1) { x /= L; y /= L; L = 1; }
    if (this.bitti || this.menude) x = y = L = 0;
    const s = Math.sin(this.aci), c = Math.cos(this.aci), hx = x * c + y * s, hz = y * c - x * s, hiz = rolAyar(o, 'hiz');
    v.sersem = Math.max(0, (v.sersem || 0) - dt);
    if (!v.sersem) { const k = 1 - Math.exp(-(g.yerde ? 13 : 6) * dt); g.v.x += (hx * hiz - g.v.x) * k; g.v.z += (hz * hiz - g.v.z) * k; }
    if (L > .1) { const f = Math.atan2(hx, hz) - v.yon; v.yon += Math.atan2(Math.sin(f), Math.cos(f)) * (1 - Math.exp(-13 * dt)); }
    // zıplama: kenardan sonra kısa tolerans + önceden basma + basılı tutunca yükseğe
    v.yerdenBeri = g.yerde ? 0 : (v.yerdenBeri || 0) + dt; v.basili = Math.max(0, v.basili - dt);
    if (g.yerde) v.havada = 0; else if (v.yerdenBeri > .12 && !v.havada) v.havada = 1;
    if (v.basili > 0 && !this.bitti && !this.menude && v.havada < rolAyar(o, 'cift')) {
      g.v.y = rolAyar(o, 'ziplama') * (v.havada ? .92 : 1); g.yerde = false; g.zemin = null; v.havada++; v.basili = 0; v.kesilir = true; v.yerdenBeri = 1;
      cal('zipla'); this.toz(g.p, '#ffffff', 5);
      if (v.klip?.zipla) { v.oynayan = null; }
    }
    if (v.kesilir && !i.zipla && g.v.y > 4) { g.v.y *= .55; v.kesilir = false; }
    if (g.v.y < 0) v.kesilir = false;
    if (g.ilerle(dt, this.dunya, 28) && g.inisHizi > 6) { d.inis = 1; this.toz(g.p, '#e9dcc0', 6); }
    v.dokunulmaz = Math.max(0, v.dokunulmaz - dt); d.saldiri = Math.max(0, d.saldiri - dt * 3.2); d.inis = Math.max(0, d.inis - dt * 5);
    v.konum.copy(g.p); v.donus.set(0, v.yon, 0);
    d.hiz = Math.hypot(g.v.x, g.v.z) / hiz; d.yerde = g.yerde || v.yerdenBeri < .07; d.vy = g.v.y;
    v.dugum.visible = !(v.dokunulmaz > 0 && Math.floor(v.dokunulmaz * 14) % 2) || this.bitti;
    if (v.zorla && (L > .1 || !d.yerde || d.saldiri > 0) && v.zorla.son === Infinity) v.zorla = null;
    const durum = d.saldiri > 0 ? 'saldir' : !d.yerde ? 'zipla' : d.hiz > .65 ? 'kos' : d.hiz > .08 ? 'yuru' : 'dur';
    if (this.bitti && v.kazandi && !v.zorla && !v.klip) v.oynat('sevin');
    this.karakterCiz(v, durum, dt); this.klipOyna(v, durum === 'saldir' && !v.klip?.saldir ? (d.hiz > .3 ? 'kos' : 'dur') : durum);
    if (g.p.y < this.ortamVeri.altSinir && !this.bitti) { v.dokunulmaz = 0; if (!this.menude) this.hasarVer(1); if (!this.bitti) this.yenidenDog(); }
  }

  dusmanAdim(v, dt) {
    const o = v.veri, p = v.konum, og = this.oyuncu.konum, alan = rolAyar(o, 'alan');
    if (v.oluyor) { v.oluyor -= dt; v.dugum.scale.set(o.s[0] * 1.3, o.s[1] * Math.max(.08, v.oluyor * 1.6), o.s[2] * 1.3); if (v.oluyor <= 0) this.yokEt(v); return; }
    const kovala = p.distanceTo(og) < rolAyar(o, 'gorus') && Math.abs(og.y - p.y) < 2.5 && Math.hypot(og.x - v.ev.x, og.z - v.ev.z) < alan + 1 && !this.bitti && !this.menude;
    let hiz = rolAyar(o, 'hiz');
    if (kovala) { v.git.copy(og); hiz *= 1.5; v.bekle = .6; }
    else if (v.bekle > 0) { v.bekle -= dt; hiz = 0; if (v.bekle <= 0) { const a = Math.random() * 7, r = Math.sqrt(Math.random()) * alan; v.git.set(v.ev.x + Math.cos(a) * r, 0, v.ev.z + Math.sin(a) * r); } }
    const dx = v.git.x - p.x, dz = v.git.z - p.z, L = Math.hypot(dx, dz);
    if (hiz && L > .15) {
      const nx = p.x + dx / L * hiz * dt, nz = p.z + dz / L * hiz * dt;
      if (Math.hypot(nx - v.ev.x, nz - v.ev.z) <= alan + .05) { p.x = nx; p.z = nz; for (const c of this.dunya) if (c.s.t === 'arazi') { const n = V(), q = p.clone(); q.y += 1; const u = c.uzaklik(q, n); if (u < 2.5) p.y = q.y - u / n.y; } } else hiz = 0;
      const f = Math.atan2(dx, dz) - v.yon; v.yon += Math.atan2(Math.sin(f), Math.cos(f)) * Math.min(1, 9 * dt);
    } else { if (hiz && !kovala) v.bekle = 1 + Math.random() * 2; hiz = 0; }
    v.donus.set(0, v.yon, 0); v.d.hiz = hiz ? .9 : 0;
    v.vurulmaz = Math.max(0, (v.vurulmaz || 0) - dt); v.dugum.visible = !(v.vurulmaz && Math.floor(v.vurulmaz * 16) % 2);
    this.karakterCiz(v, hiz ? (kovala ? 'kos' : 'yuru') : 'dur', dt); this.klipOyna(v, hiz ? 'yuru' : 'dur');
  }

  temaslar() {
    const oy = this.oyuncu, g = oy.govde, a = V(), n = V(), K = oy.boy, icinde = u => { for (; u; u = u.parent) if (u === oy.dugum) return true; return false; };
    for (const v of [...this.varliklar]) {
      if (v === oy || !v.canli || v.oluyor || /^(yok|don|hareket|dusen|konus)$/.test(v.veri.rol) && !v.kod?.dokununca || icinde(v.dugum)) continue;
      const o = v.veri, k = v.carp;
      const yakin = g.p.distanceTo(k.p) < k.yaricap + 3 * K;
      if (o.rol === 'dusman' && oy.d.saldiri > .15 && yakin) {
        a.copy(v.konum).sub(g.p); const u = Math.hypot(a.x, a.z);
        if (u < 1.4 + .5 * K + .45 * (v.carp.olcek.x - 1) && Math.abs(a.y) < 1.4 * Math.max(K, v.carp.olcek.y) && (u < .8 || (a.x * Math.sin(oy.yon) + a.z * Math.cos(oy.yon)) / u > .1)) { this.dusmanOl(v); continue; }
      }
      const uz = yakin ? Math.min(k.uzaklik(a.copy(g.p).setY(g.p.y + .4 * K), n), k.uzaklik(a.setY(g.p.y + .95 * K), n)) : 9;
      if (o.rol === 'kirilir' && oy.d.saldiri > .15 && uz < 1.15 * K) { this.toz(k.p, o.renk, 14); cal('vur'); this.yokEt(v); this.puanEkle(rolAyar(o, 'puan')); continue; }
      if (o.rol === 'kapi' && !v.aciliyor && uz < 1.6 * K) {
        const an = rolAyar(o, 'anahtar'), pu = rolAyar(o, 'puan');
        if (this.anahtar >= an && this.puan >= pu) { this.anahtar -= an; v.aciliyor = true; cal('kapi'); this.hud(); }
        else if (!v.uyardi) { v.uyardi = true; this.mesaj(this.anahtar < an ? (an > 1 ? an + ' anahtar gerekiyor' : 'Anahtar gerekiyor') : `${pu - this.puan} puan daha gerekiyor`); }
      } else if (uz > 3) v.uyardi = false;
      const degdi = uz < (/^(topla|can|anahtar)$/.test(o.rol) ? .62 : .46) * K;
      const ilk = degdi && !v.degiyor; v.degiyor = degdi;
      if (!degdi) continue;
      switch (o.rol) {
        case 'anahtar': this.anahtar++; this.toz(k.p, o.renk, 8); cal('anahtar'); this.yokEt(v); this.hud(); break;
        case 'isinla': {
          const h = !v.bekle && this.bul(rolMetin(o, 'hedef')); if (!h) { if (ilk && !v.bekle) this.mesaj('Işınlayıcının hedefi yok'); break; }
          this.toz(g.p, o.renk, 12); g.p.copy(h.carp.p).add(a.set(0, h.veri.rol === 'isinla' ? .3 : 1, 0)); g.v.set(0, 0, 0); g.zemin = null; g.yerde = false; h.bekle = v.bekle = 2; cal('isinla'); return;
        }
        case 'topla': this.toz(k.p, o.renk, 8); cal('topla'); this.yokEt(v); this.puanEkle(rolAyar(o, 'puan')); break;
        case 'can': if (this.can < this.enCok) { this.can = Math.min(this.enCok, this.can + rolAyar(o, 'miktar')); cal('can'); this.toz(k.p, o.renk, 8); this.yokEt(v); this.hud(); } break;
        case 'dusman':
          if (g.v.y < -1 && g.p.y > v.konum.y + .35) { this.dusmanOl(v); g.v.y = this.giris.zipla ? 12 : 8.5; oy.havada = 1; }
          else { a.copy(g.p).sub(v.konum).setY(0).normalize(); this.hasarVer(rolAyar(o, 'hasar'), a); }
          break;
        case 'zipla': if (g.yerde || g.v.y <= 0) { this.firlat(rolAyar(o, 'guc')); oy.kesilir = false; v.ez = 1; cal('yay'); } break;
        case 'tehlike': {
          const suda = o.tip === 'su';
          if (suda) oy.dokunulmaz = 0;
          if (this.hasarVer(rolAyar(o, 'hasar'), suda ? null : a.copy(g.p).sub(v.konum).setY(0).normalize()) && suda && !this.bitti) this.yenidenDog();
          break;
        }
        case 'kayit': if (!v.acik) { v.acik = true; this.dogus.copy(k.p).add(a.set(0, 1, 0)); const i = v.dugum.getObjectByName('isik'); if (i) { i.material = new THREE.MeshBasicMaterial({ color: '#7dff8a' }); } cal('kayit'); this.mesaj('Kayıt noktası!'); } break;
        case 'bitis': { const l = rolAyar(o, 'gereken'); if (this.puan >= l) { this.toz(g.p, '#ffd23f', 14); this.bitir(true); } else if (ilk) this.mesaj(`${l - this.puan} puan daha gerekiyor`); break; }
      }
      if (ilk && v.kod?.dokununca) { try { v.kod.dokununca(oy); } catch (e) { this.kodHatasi(v, e); } }
      if (this.bitti) return;
    }
  }
  dusmanOl(v) {
    if (v.vurulmaz) return; v.canPuan--;
    if (v.canPuan > 0) { v.vurulmaz = .5; cal('vur'); this.toz(v.konum, v.veri.renk, 6); return; }
    v.oluyor = .35; cal('vur'); this.sars = .15; this.toz(v.konum, v.veri.renk, 12);
  }

  toz(p, renk, n) {
    this.tozG ||= new THREE.SphereGeometry(.12, 7, 5);
    const m = new THREE.MeshBasicMaterial({ color: renk });
    for (let i = 0; i < n; i++) {
      const t = new THREE.Mesh(this.tozG, m); t.position.copy(p); t.position.y += .2;
      const a = i / n * 7; t.userData.v = new THREE.Vector3(Math.cos(a) * 2.4, 1.5 + Math.random() * 3, Math.sin(a) * 2.4); t.userData.t = .55;
      this.sahne.add(t); this.tanecikler.push(t);
    }
  }

  goruntu(dt) {
    const b = this.kok.clientWidth, y = this.kok.clientHeight, o = this.oyuncu;
    if (!b || !y) return;
    if (b !== this.b || y !== this.y) { this.b = b; this.y = y; this.cizer.setSize(b, y, false); this.kamera.aspect = b / y; this.kamera.fov = b < y ? 72 : 58; this.kamera.updateProjectionMatrix(); }
    this.tanecikler = this.tanecikler.filter(t => { const u = t.userData; u.t -= dt; u.v.y -= 9 * dt; t.position.addScaledVector(u.v, dt); t.scale.setScalar(Math.max(.01, u.t / .55)); if (u.t <= 0) this.sahne.remove(t); return u.t > 0; });
    if (!this.durdu) for (const v of this.varliklar) v.karisim?.update(dt);
    // kamera: elle çevrilmiyorsa yürüyüş yönünün arkasına yavaşça geçer
    this.elle = Math.max(0, (this.elle || 0) - dt);
    if (this.menude) { this.aci += dt * .12; this.egim = .3; }
    if (!this.elle && o.d.hiz > .3) { const f = o.yon + Math.PI - this.aci, k = Math.atan2(Math.sin(f), Math.cos(f)); this.aci += Math.sin(k) * dt * .9; }
    const h = o.konum; this.hedef.x += (h.x - this.hedef.x) * (1 - Math.exp(-14 * dt)); this.hedef.z += (h.z - this.hedef.z) * (1 - Math.exp(-14 * dt)); this.hedef.y += (h.y - this.hedef.y) * (1 - Math.exp(-(o.govde.yerde ? 9 : 5) * dt));
    if (this.hedef.distanceTo(h) > 9) this.hedef.copy(h);
    const bak = V().copy(this.hedef).setY(this.hedef.y + 1.25 * o.boy), yon = V().set(Math.sin(this.aci) * Math.cos(this.egim), Math.sin(this.egim), Math.cos(this.aci) * Math.cos(this.egim));
    // duvar arkasında kalmasın: hedeften geriye doğru küre yürüt
    const uzak = this.menude ? 12 : this.uzak * Math.max(.7, o.boy); let u = .6; const n = V(), q = V();
    for (let i = 0; i < 40 && u < uzak; i++) {
      q.copy(bak).addScaledVector(yon, u); let en = uzak - u;
      for (const k of this.dunya) if (!/^(agac|cam|palmiye|kaktus|cit|tabela)$/.test(k.o.tip) && q.distanceTo(k.p) < k.yaricap + uzak) en = Math.min(en, k.uzaklik(q, n) - .25);
      if (en < .02) break; u += en;
    }
    u = Math.min(u, uzak); this.kamU = this.kamU === undefined || u < this.kamU ? u : this.kamU + (u - this.kamU) * (1 - Math.exp(-4 * dt));
    if (this.kamU < 1.5 * o.boy) o.dugum.visible = false; else if (!o.dokunulmaz) o.dugum.visible = true; // duvar dibinde görüşü kapatmasın
    this.kamera.position.copy(bak).addScaledVector(yon, this.kamU);
    if (this.sars > 0) { this.sars -= dt; this.kamera.position.x += (Math.random() - .5) * this.sars * .5; this.kamera.position.y += (Math.random() - .5) * this.sars * .5; }
    this.kamera.lookAt(bak);
    this.ortam.odak(this.hedef);
    this.cizer.render(this.sahne, this.kamera);
  }

  temizle() { clearTimeout(this.msjT); this.msj.style.opacity = 0; this.sahne.traverse(x => { if (x.isMesh && x.material.isShaderMaterial) x.material.dispose(); if (x.isLight) x.dispose?.(); }); this.sahne.clear(); }
  kapat() {
    cancelAnimationFrame(this.kare); this.kare = 0; muzikDur(); this.kes.abort(); this.temizle();
    this.cizer.dispose(); this.cizer.forceContextLoss(); this.kok.remove(); this.stil.remove();
  }
}
