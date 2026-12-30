// Tarayıcıda uçtan uca test. Kullanım: npm run build && npm test (Playwright gerekir)
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
let pw; const r = createRequire(import.meta.url);
try { pw = r('playwright'); } catch { pw = r(execSync('npm root -g').toString().trim() + '/playwright'); }
const { chromium, devices } = pw;
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const yeniC = async a => { const x = await b.newContext(a); x.setDefaultTimeout(9000); return x; };
const c = await yeniC({ ...devices['Pixel 5'], deviceScaleFactor: 1 });
let hata = 0;
const esit = (ad, ok, ek = '') => { console.log((ok ? 'tamam ' : 'HATA  ') + ad, ok ? '' : ek); if (!ok) hata++; };
const izle = p => p.on('pageerror', e => esit('sayfa hatası: ' + e.message, false));
const adres = new URL('motor.html', import.meta.url).href;

const oynanis = async () => {
  const p = await c.newPage(); izle(p); await p.goto(adres); await p.waitForFunction(() => window.Editor?._test.proje);
  const s = await p.evaluate(() => {
    const M = Motor, S = {};
    const kos = (nesneler, f, ortam = {}, ek = {}) => {
      const kap = document.createElement('div'); kap.style.cssText = 'position:fixed;width:40px;height:40px'; document.body.append(kap);
      const loglar = [], o = new M.Oyun({ kap, menu: !!ek.menuT, proje: { ortam: { ...M.ORTAM, ...ortam }, nesneler, ...ek }, hata: t => loglar.push(t), gunluk: t => loglar.push(t) });
      cancelAnimationFrame(o.kare); o.loglar = loglar; o.sn = t => { for (let i = 0; i < t * 60; i++) o.adim(1 / 60); };
      o.git = (x, z) => { const a = o.oyuncu.govde.p, L = Math.hypot(x - a.x, z - a.z); o.aci = 0; o.giris.x = L < .2 ? 0 : (x - a.x) / L; o.giris.y = L < .2 ? 0 : (z - a.z) / L; };
      o.aci = 0; const sonuc = f(o, o.oyuncu.govde); o.kapat(); kap.remove(); return sonuc;
    };
    const N = M.yeniNesne, yer = () => N('kutu', [0, -.5, 0], { s: [60, 1, 60] }), ayi = (p = [0, 0, 0], a = {}) => N('ayi', p, { ayar: a });
    S.durus = kos([yer(), ayi()], (o, g) => { o.sn(1); return [g.yerde, g.p.y]; });
    S.yuru = kos([yer(), ayi()], (o, g) => { o.aci = 0; o.giris.y = -1; o.sn(2); return g.p.z; });
    S.tek = kos([yer(), ayi()], (o, g) => { o.sn(.2); o.oyuncu.basili = .13; o.giris.zipla = true; let e = 0; for (let i = 0; i < 90; i++) { o.adim(1 / 60); e = Math.max(e, g.p.y); } return [e, g.yerde]; });
    S.cift = kos([yer(), ayi()], (o, g) => { o.sn(.2); o.giris.zipla = true; let e = 0, n = 0; for (let i = 0; i < 150; i++) { if (i % 20 === 0) o.oyuncu.basili = .13; if (i > 60) o.oyuncu.basili = 0; o.adim(1 / 60); e = Math.max(e, g.p.y); n = Math.max(n, o.oyuncu.havada); } return [e, n]; });
    S.duvar = kos([yer(), ayi(), N('kutu', [0, 2, -5], { s: [10, 4, 1] })], (o, g) => { o.giris.y = -1; o.sn(3); return g.p.z; });
    S.donukDuvar = kos([yer(), ayi(), N('kutu', [0, 2, -5], { s: [20, 4, 1], r: [0, 30, 0] })], (o, g) => { o.giris.y = -1; o.sn(1.5); const d = o.dunya[1].uzaklik(g.p.clone().setY(1), g.p.clone()); return d; });
    S.rampa = kos([yer(), ayi([0, 0, 4]), N('rampa', [0, 1, 0], { s: [4, 2, 5] }), N('kutu', [0, 1, -5], { s: [4, 2, 5] })], (o, g) => { o.giris.y = -1; o.sn(1.5); return [g.p.y, g.yerde]; });
    S.rampaDur = kos([ayi([0, 1.3, 0]), N('rampa', [0, 1, 0], { s: [4, 2, 5] })], (o, g) => { o.sn(.5); const z = g.p.z; o.sn(3); return Math.abs(g.p.z - z); });
    S.inis = kos([yer(), ayi([0, 2.1, -4]), N('rampa', [0, 1, 0], { s: [4, 2, 5] }), N('kutu', [0, 1, -5], { s: [4, 2, 5] })], (o, g) => { o.sn(.4); o.giris.y = 1; let h = 0; for (let i = 0; i < 70; i++) { o.adim(1 / 60); if (!g.yerde) h++; } return [h, g.p.y]; });
    S.platform = kos([ayi([0, .3, 0]), N('platform', [0, 0, 0], { ayar: { x: 6, y: 3, z: 0, sure: 4 } })], (o, g) => { o.sn(2.1); return [g.p.x, g.p.y, g.yerde]; });
    S.don = kos([ayi([1, .5, 0]), N('kutu', [0, 0, 0], { s: [4, 1, 4], rol: 'don', ayar: { hiz: 90 } })], (o, g) => { o.sn(1); return [g.p.x, g.p.z]; });
    S.bal = kos([yer(), ayi(), N('bal', [0, 1, -2], { ayar: { puan: 3 } })], (o) => { o.giris.y = -1; o.sn(1); return o.puan; });
    S.dusman = kos([yer(), ayi(), N('dusman', [0, 0, -2], { ayar: { hiz: 0 } })], (o) => { o.giris.y = -1; o.sn(.5); return o.can; });
    S.ez = kos([yer(), ayi([0, 4, 0]), N('dusman', [0, 0, 0], { ayar: { hiz: 0 } })], (o) => { o.sn(2); return [o.can, o.varliklar.some(v => v.veri.rol === 'dusman')]; });
    S.vur = kos([yer(), ayi([0, 0, 0]), N('dusman', [0, 0, 1.5], { ayar: { hiz: 0 } })], (o) => { o.vur(); o.sn(1); return [o.can, o.varliklar.some(v => v.veri.rol === 'dusman')]; });
    S.yay = kos([yer(), ayi([0, 2, 0]), N('yay', [0, .3, 0])], (o, g) => { let e = 0; for (let i = 0; i < 120; i++) { o.adim(1 / 60); e = Math.max(e, g.p.y); } return e; });
    S.dusme = kos([ayi([0, 0, 0])], (o) => { o.sn(8); return [o.can, o.bitti]; });
    S.su = kos([yer(), ayi([0, 0, 0]), N('su', [0, 0, -6], { s: [4, 1, 4] })], (o, g) => { o.giris.y = -1; for (let i = 0; i < 120 && o.can === 3; i++) o.adim(1 / 60); return [o.can, g.p.z]; });
    S.kayit = kos([yer(), ayi(), N('kayit', [0, 0, -3])], (o) => { o.giris.y = -1; o.sn(1); return o.dogus.z; });
    S.bitis = kos([yer(), ayi(), N('bayrak', [0, 0, -3], { ayar: { gereken: 2 } })], (o) => { o.giris.y = -1; o.sn(1); const once = o.bitti; o.puan = 2; o.giris.y = 1; o.sn(1); return [once, o.bitti]; });
    S.kod = kos([yer(), ayi(), N('kutu', [0, 1, -3], { ad: 'K', kod: 'function basla(){oyun.yaz("bas")}\nfunction update(dt){ben.mod.t=(ben.mod.t||0)+dt}\nfunction dokununca(){oyun.puanEkle(7);ben.yokEt()}' }), N('kutu', [9, 1, 9], { ad: 'Bozuk', kod: 'function guncelle(){yok.x=1}' })], (o) => { o.giris.y = -1; o.sn(1.5); return [o.puan, o.loglar, o.bul('K') === null]; });
    const F = Math.fround, dn = o => o.dunya.length;
    S.ozellik = kos([yer(), ayi(), { ...N('anahtar', [0, 1, -2]) }, N('kapi', [0, 1.5, -5])], (o, g) => { o.giris.y = -1; o.sn(3); return [o.anahtar, g.p.z < -8]; });
    S.kilitli = kos([yer(), ayi(), N('kapi', [0, 1.5, -5])], (o, g) => { o.giris.y = -1; o.sn(2); return g.p.z; });
    S.isinla = kos([yer(), ayi(), N('isin', [0, 0, -3], { ayar: { hedef: 'H' } }), N('isin', [15, 0, 15], { ad: 'H', ayar: { hedef: '' } })], (o, g) => { o.giris.y = -1; o.sn(.55); return g.p.x; });
    S.dusen = kos([ayi([0, .3, 0]), N('dusen', [0, 0, 0]), N('zemin', [0, -8, 0])], (o, g) => { o.sn(.4); const a = g.yerde; o.sn(1.6); return [a, g.p.y < -5]; });
    S.kasa = kos([yer(), ayi(), N('sandik', [0, .6, 1.4], { ayar: { puan: 4 } })], o => { o.vur(); o.sn(.3); return [o.puan, dn(o)]; });
    S.dusmanCan = kos([yer(), ayi(), N('dusman', [0, 0, 1.5], { ayar: { hiz: 0, can: 2 } })], o => { const r = []; o.vur(); o.sn(.9); r.push(o.varliklar.length); o.vur(); o.sn(.9); r.push(o.varliklar.length); return r; });
    // iç içe: dönen ebeveynin üstündeki kutu dünyada dönmeli ve taşımalı
    S.icice = (() => { const u = N('grup', [0, 0, 0], { rol: 'don', ayar: { hiz: 90 } }), c = N('kutu', [4, 0, 0], { s: [2, 1, 2], ust: u.id }); return kos([ayi([4, .5, 0]), u, c], (o, g) => { o.sn(1); return [g.p.x, g.p.z, g.yerde]; }); })();
    S.sil = (() => { const u = N('kutu', [9, 1, 9]), c = N('kure', [0, 1, 0], { ust: u.id }); return kos([yer(), ayi(), u, c], o => { const a = dn(o); o.yokEt(o.varliklar.find(v => v.veri.id === u.id)); return [a, dn(o), o.varliklar.length]; }); })();
    S.kilic = (() => { const a = ayi(), k = N('kilic', [0, 0, 0], { ust: a.id, kemik: 'sagKol', kati: true }); return kos([yer(), a, k], (o, g) => { o.giris.y = -1; o.sn(1); return [o.bul('Kılıç').carp.p.distanceTo(g.p) < 1.5, dn(o), g.p.z < -5]; }); })();
    S.arazi = (() => { const a = N('arazi'); for (let i = 0; i < a.arazi.h.length; i++) a.arazi.h[i] = Math.max(0, 24 - Math.floor(i / 49)) * 40; return kos([ayi([0, 1, 8]), a], (o, g) => { o.giris.y = -1; o.sn(2.5); const q = M.yukseklik(a, g.p.x, g.p.z); return [g.yerde, g.p.y - q.y, g.p.y]; }); })();
    S.buyuk = kos([yer(), ayi([0, 3, 0], {})].map((o, i) => (i ? { ...o, kar: { ...o.kar, boy: 2 } } : o)), (o, g) => { o.sn(1); return [g.p.y, g.R]; });
    // animasyon: her hazır hareket her karakterde hatasız, asansör animasyonu oyuncuyu taşır
    S.hazir = (() => { let n = 0; for (const k of Object.values(M.HAZIR)) for (const t of ['kedi', 'robot', 'dusman']) { const g = M.dugumYap(N(t)); for (let i = 0; i < 12; i++) M.animUygula(g, k, i * .13); g.updateMatrixWorld(true); g.traverse(x => { if (x.matrixWorld.elements.some(e => !Number.isFinite(e))) n++; }); M.pozSifirla(g); } return n; })();
    S.dongu = [0, .5, .75, 1].map(t => M.ornekle([{ t: 0, r: [0, 0, 0] }, { t: .5, r: [100, 0, 0] }], t, { sure: 1, dongu: true, duz: true }).r[0]);
    S.asansor = kos([ayi([0, .5, 0]), N('kutu', [0, 0, 0], { s: [3, 1, 3], animler: { dur: 'x' } })], (o, g) => { o.sn(1); return [g.p.y, g.yerde]; }, {}, { animasyonlar: { x: { ad: 'x', sure: 2, dongu: true, duz: true, izler: { ic: [{ t: 0 }, { t: 1, p: [0, 3, 0] }] } } } });
    S.ozelYuru = kos([yer(), { ...ayi(), animler: { kos: 'tekme' } }], o => { o.giris.y = -1; let k = 0; for (let i = 0; i < 90; i++) { o.adim(1 / 60); k = Math.min(k, o.oyuncu.dugum.userData.kemik.sagBacak.rotation.x); } o.giris.y = 0; o.sn(1); return [k, Math.abs(o.oyuncu.dugum.userData.kemik.sagBacak.rotation.x)]; });
    S.muzik = Object.values(M.MUZIKLER).every(m => !m.ezgi || m.ezgi.length === 4 && m.ezgi.every(e => /^[0-9-]{16}$/.test(e)));
    S.karakterler = Object.keys(M.KARAKTERLER).length;
    S.bolumler = kos(null, o => { const l = [o.menude, o.menu.textContent]; o.basla(0); o.bitir(true); const [ileri] = o.son.querySelectorAll('button'); l.push(!ileri.classList.contains('gizli')); ileri.onclick(); l.push(o.bolumNo, o.bolum.ad); o.duraklat(); l.push(o.durdu); o.menuAc(); l.push(o.menu.textContent); return l; }, {}, { ad: 'T' + Math.random(), menuT: true, bolumler: M.ornekProje().bolumler });
    S.bozuk = (() => { const p = M.projeDuzelt({ bolumler: [{ nesneler: [{ id: 'a', tip: 'kutu', ust: 'b' }, { id: 'b', tip: 'kutu', ust: 'a' }, { id: 'c', tip: 'yokböyle' }, { id: 'd', tip: 'karakter', kar: { boy: 99, kulak: '<b>' } }] }], animasyonlar: { z: { sure: -1, izler: { govde: [{ t: 'x' }, { t: 1, r: [1] }], hack: [] } } } }); const n = p.bolumler[0].nesneler; return [n.length, n.filter(x => x.ust).length, n[2].kar.boy, n[2].kar.kulak, Object.keys(p.animasyonlar.z.izler).join()]; })();
    // ikinci bölüm: anahtarı al, kapıdan geç, bayrağa ulaş
    S.kale = kos(M.ornekProje().bolumler[1].nesneler, (o, g) => { const iz = []; for (const h of [[-4, 6], [-9, 0], [-4.5, 3.2], [-3, 4], [3, 4], [4.5, 4], [0, 1], [0, -4.6], [0, -9], [1, -11]]) { let i = 0; for (; i < 420 && !o.bitti && Math.hypot(h[0] - g.p.x, h[1] - g.p.z) > .5; i++) { o.git(...h); if (i % 40 === 0) o.vur(); o.adim(1 / 60); o.can = 3; } iz.push([h.join(), i, +g.p.y.toFixed(1)]); } return [o.bitti, o.puan, iz]; });
    S.rapor = kos(M.ornekProje().bolumler[0].nesneler, (o, g) => { // örnek bölümü baştan sona oyna
      const yol = [[0, 2], [0, 0], [0, -3], [0, -12], [-2.5, -14], [2.5, -14], [0, -16.2, 1], [0, -20], [3.6, -23, 1], [0, -26, 1], [0, -32, 1], [-3.5, -39], [0, -41.5], 'platform', [0, -58], [-1, -61], [-4, -64], [4, -64], [0, -68]];
      const iz = []; let t = 0; const adim = () => { o.adim(1 / 60); t += 1 / 60; o.can = 3; };
      for (const h of yol) {
        if (h === 'platform') {
          const pl = o.varliklar.find(v => v.ad === 'Hareketli platform');
          for (let i = 0; i < 300; i++) { o.git(1.6, -42.4); adim(); }
          for (let i = 0; i < 900 && !(pl.konum.z > -46.1 && Math.abs(pl.konum.y - 3.7) < .1); i++) { o.git(1.6, -42.4); adim(); }
          for (let i = 0; i < 700 && !(g.zemin === pl.carp && pl.konum.z < -52.8); i++) { if (g.zemin === pl.carp) o.git(pl.konum.x, pl.konum.z); else o.git(0, pl.konum.z); if (g.yerde && g.zemin !== pl.carp && g.p.z < -42.9) o.oyuncu.basili = .1; o.giris.zipla = true; adim(); }
          iz.push(['platform', g.zemin === pl.carp, g.p.toArray().map(x => +x.toFixed(1)).join()]); continue;
        }
        let i = 0; for (; i < 420 && Math.hypot(h[0] - g.p.x, h[1] - g.p.z) > .5; i++) { o.git(h[0], h[1]); o.giris.zipla = true; if ((h[2] || g.p.z < -52 && g.p.z > -58) && i === 12 || (h[2] && i === 40)) o.oyuncu.basili = .13; adim(); }
        iz.push([h.slice(0, 2).join(), i < 420, +g.p.y.toFixed(1)]);
      }
      o.sn(.5); return [o.bitti, o.puan, iz, o.loglar];
    });
    return S;
  });
  const yak = (a, b2, h) => Math.abs(a - b2) <= h, y = (ad, ok) => esit(ad, ok, JSON.stringify(s[ad]));
  y('durus', s.durus[0] && yak(s.durus[1], 0, .01)); y('yuru', yak(s.yuru, -12.5, 1)); y('tek', yak(s.tek[0], 2.1, .3) && s.tek[1]); y('cift', s.cift[0] > 3 && s.cift[1] === 2);
  y('duvar', yak(s.duvar, -4.1, .03)); y('donukDuvar', yak(s.donukDuvar, .4, .03)); y('rampa', yak(s.rampa[0], 2, .05) && s.rampa[1]); y('rampaDur', s.rampaDur < .01); y('inis', s.inis[0] < 3 && s.inis[1] < .1);
  y('platform', yak(s.platform[0], 6, .3) && yak(s.platform[1], 3.3, .15) && s.platform[2]); y('don', yak(s.don[0], 0, .1) && yak(s.don[1], -1, .1));
  y('bal', s.bal === 3); y('dusman', s.dusman === 2); y('ez', s.ez[0] === 3 && !s.ez[1]); y('vur', s.vur[0] === 3 && !s.vur[1]); y('yay', s.yay > 5); y('dusme', s.dusme[0] === 0 && s.dusme[1]);
  y('su', s.su[0] === 2 && yak(s.su[1], 0, .2)); y('kayit', yak(s.kayit, -3, .01)); y('bitis', !s.bitis[0] && s.bitis[1]); y('kod', s.kod[0] === 7 && s.kod[1].length === 2 && s.kod[1][1].startsWith('Bozuk') && s.kod[2]);
  y('ozellik', s.ozellik[0] === 0 && s.ozellik[1]); y('kilitli', yak(s.kilitli, -4.4, .05)); y('isinla', yak(s.isinla, 15, .1)); y('dusen', s.dusen[0] && s.dusen[1]); y('kasa', s.kasa[0] === 4 && s.kasa[1] === 1); y('dusmanCan', s.dusmanCan.join() === '3,2');
  y('icice', yak(s.icice[0], 0, .3) && yak(s.icice[1], -4, .3) && s.icice[2]); y('sil', s.sil.join() === '3,1,2'); y('kilic', s.kilic[0] && s.kilic[1] === 1 && s.kilic[2]); y('arazi', s.arazi[0] && yak(s.arazi[1], 0, .12) && s.arazi[2] > 1.5); y('buyuk', yak(s.buyuk[0], 0, .01) && yak(s.buyuk[1], .8, .01));
  y('muzik', s.muzik); y('hazir', s.hazir === 0); y('dongu', s.dongu.map(Math.round).join() === '0,100,50,0' || s.dongu.map(Math.round).join() === '0,100,50,100'); y('asansor', yak(s.asansor[0], 3.5, .2) && s.asansor[1]); y('ozelYuru', s.ozelYuru[0] < -1 && s.ozelYuru[1] < .1); y('karakterler', s.karakterler >= 12);
  y('bolumler', s.bolumler[0] && /Oyna.*Bölümler/.test(s.bolumler[1]) && s.bolumler[2] && s.bolumler[3] === 1 && s.bolumler[4] === 'Karlı Kale' && s.bolumler[5] && /Devam et/.test(s.bolumler[6])); y('bozuk', JSON.stringify(s.bozuk) === '[3,1,3,"yuvarlak","govde"]'); y('kale', s.kale[0]);
  y('rapor', s.rapor[0] && s.rapor[1] >= 8);
};

const editor = async () => {
  const c2 = await yeniC({ ...devices['Pixel 5'], deviceScaleFactor: 1 }), p = await c2.newPage(); izle(p); await p.goto(adres); await p.waitForFunction(() => window.Editor?._test.proje);
  esit('boş gri dünyayla açılır', await p.evaluate(() => Editor._test.B.nesneler.length === 1 && Editor._test.B.ortam.gokUst === '#565c65'));
  const say = () => p.evaluate(() => Editor._test.B.nesneler.length), n = await say();
  await p.tap('#ekle'); await p.locator('.izg button', { hasText: 'Kedi' }).tap(); esit('ilk karakter oyuncu olur', await p.evaluate(() => Editor._test.B.nesneler.at(-1).rol === 'oyuncu')); await p.tap('#geri');
  await p.tap('#ekle'); await p.locator('.hap button', { hasText: 'Süs' }).tap(); await p.locator('.izg button', { hasText: 'Kaya' }).tap();
  esit('ekle', await say() === n + 1); await p.tap('#kopya'); esit('çoğalt', await say() === n + 2); await p.tap('#sil'); esit('sil', await say() === n + 1);
  await p.tap('#geri'); esit('geri al', await say() === n + 2); await p.tap('#ileri'); esit('yinele', await say() === n + 1);
  // yeniden seç, tutamağı parmakla sürükle
  await p.evaluate(() => { const t = Editor._test, o = t.B.nesneler.at(-1); t.sec(o.id); }); await p.tap('#odak'); await p.waitForTimeout(700);
  const q = await p.evaluate(() => { const t = Editor._test, g = t.dugumler.get(t.secili), k = t.kam.position.distanceTo(g.position), v = x => { const w = g.position.clone(); w.y += x; w.project(t.kam); const r = document.querySelector('#gorunum canvas').getBoundingClientRect(); return [r.left + (w.x + 1) / 2 * r.width, r.top + (1 - w.y) / 2 * r.height]; }; const u = k * Math.min(1.9 * Math.tan(Math.PI * 55 / 360), 7) / 4 * t.tasi.size * .5; return { a: v(u * .8), b: v(u * .8 + 2), y: g.position.y }; });
  const cdp = await c2.newCDPSession(p), dok = (t, x) => cdp.send('Input.dispatchTouchEvent', { type: t, touchPoints: x ? [{ x: x[0], y: x[1] }] : [] });
  await dok('touchStart', q.a); for (let i = 1; i <= 6; i++) await dok('touchMove', [q.a[0] + (q.b[0] - q.a[0]) * i / 6, q.a[1] + (q.b[1] - q.a[1]) * i / 6]); await dok('touchEnd');
  const y2 = await p.evaluate(() => Editor._test.B.nesneler.at(-1).p[1]); esit('parmakla taşı', y2 - q.y > 1 && y2 - q.y < 3, `${q.y} -> ${y2}`);
  // dokunarak seçme
  await p.evaluate(() => Editor._test.sec(null)); const m = await p.evaluate(() => { const t = Editor._test, o = t.B.nesneler.at(-1), w = t.dugumler.get(o.id).position.clone().project(t.kam), r = document.querySelector('#gorunum canvas').getBoundingClientRect(); return [r.left + (w.x + 1) / 2 * r.width, r.top + (1 - w.y) / 2 * r.height]; });
  await p.touchscreen.tap(...m); esit('dokunarak seç', await p.evaluate(() => Editor._test.secili === Editor._test.B.nesneler.at(-1).id));
  // özellik ve script
  await p.fill('[data-v="s.0"]', '3'); await p.locator('[data-v="s.0"]').blur(); esit('ölçek alanı', await p.evaluate(() => Editor._test.B.nesneler.at(-1).s[0] === 3));
  await p.locator('text=Script yaz').tap(); await p.fill('#kodY', 'function guncelle( {'); await p.tap('#kodTamam'); esit('yazım hatası yakalanır', /Yazım hatası/.test(await p.textContent('#kodH')));
  await p.fill('#kodY', 'function basla(){ oyun.yaz("</script> merhaba") }'); await p.tap('#kodTamam');
  await p.tap('#oynat'); await p.waitForSelector('#konsol div'); esit('oynat ve günlük', (await p.textContent('#konsol')).includes('merhaba'));
  await p.tap('#dur'); esit('durdur', await p.evaluate(() => !Editor._test.oyun && document.querySelectorAll('.mo').length === 0));
  await p.waitForTimeout(600); await p.reload(); await p.waitForFunction(() => window.Editor?._test.proje); esit('otomatik kayıt', await p.evaluate(() => Editor._test.B.nesneler.at(-1).s[0] === 3));
  // animasyon editörü: karakter ekle, animasyon yap, kare koy
  await p.tap('#ekle'); await p.locator('.izg button', { hasText: 'Robot' }).tap(); await p.tap('[data-s=anim]'); await p.locator('text=Sıfırdan yap').tap();
  await p.fill('[data-a=r0]', '-90'); await p.locator('[data-a=r0]').blur(); await p.evaluate(() => { const z = document.getElementById('zaman'); z.value = .5; z.dispatchEvent(new Event('input')); z.dispatchEvent(new Event('change')); }); await p.fill('[data-a=r2]', '-60'); await p.locator('[data-a=r2]').blur();
  esit('animasyon kareleri', await p.evaluate(() => { const a = Object.values(Editor._test.proje.animasyonlar)[0].izler.sagKol; return a.length === 2 && a[0].r[0] === -90 && a[1].t === .5 && a[1].r[0] === -90 && a[1].r[2] === -60; }));
  await p.locator('text=Bitti').tap(); await p.locator('select[aria-label="Dururken"]').selectOption({ label: 'Benim: Animasyonum 1' }); esit('animasyon atanır', await p.evaluate(() => !!Editor._test.proje.animasyonlar[Editor._test.B.nesneler.at(-1).animler.dur]));
  // bağlama: dünya yeri korunur
  const bag = await p.evaluate(() => { const t = Editor._test, k = t.B.nesneler.find(o => o.ad === 'Kaya'), r = t.B.nesneler.at(-1); t.sec(k.id); return [k.id, r.id, t.dugumler.get(k.id).position.toArray()]; }); await p.tap('[data-s=ozellik]'); await p.locator('select[aria-label="Bağlı olduğu nesne"]').selectOption(bag[1]); await p.waitForTimeout(100); await p.locator('select[aria-label="Bağlı olduğu parça"]').selectOption('bas'); await p.waitForTimeout(100);
  const bg = await p.evaluate(i => { const t = Editor._test, g = t.dugumler.get(i); g.updateWorldMatrix(true, false); const e = g.matrixWorld.elements; return [t.B.nesneler.find(o => o.id === i).kemik, e[12], e[13], e[14]]; }, bag[0]); esit('bağlama yeri korur', bg[0] === 'bas' && Math.hypot(bg[1] - bag[2][0], bg[2] - bag[2][1], bg[3] - bag[2][2]) < .02, JSON.stringify([bag, bg]));
  // arazi fırçası gerçek parmakla
  await p.tap('#ekle'); await p.locator('.hap button', { hasText: 'Dünya' }).tap(); await p.locator('.izg button', { hasText: 'Arazi' }).tap(); await p.locator('text=Araziyi şekillendir').tap(); await dok('touchStart', [200, 330]); for (let i = 0; i < 6; i++) { await dok('touchMove', [200 + i * 4, 330]); await p.waitForTimeout(40); } await dok('touchEnd');
  const yuk = () => p.evaluate(() => Math.max(...Editor._test.B.nesneler.at(-1).arazi.h)); esit('arazi yükselir', await yuk() > 20, await yuk()); await p.tap('#geri'); esit('arazi geri alınır', await yuk() === 0);
  // bölüm ve projeler
  await p.tap('[data-s=liste]'); await p.locator('text=Yeni bölüm').tap(); esit('yeni bölüm', await p.evaluate(() => Editor._test.proje.bolumler.length === 2 && Editor._test.B.ad === 'Bölüm 2'));
  await p.tap('#menuT'); await p.locator('text=Projelerim').tap(); await p.locator('text=Örnek oyun').tap(); await p.waitForFunction(() => Editor._test.proje.ad === 'Bal Adaları'); await p.tap('#menuT'); await p.locator('text=Projelerim').tap(); await p.locator('.pr button', { hasText: 'Yeni oyun' }).tap(); await p.waitForFunction(() => Editor._test.proje.ad === 'Yeni oyun'); esit('proje değiştirme', await p.evaluate(() => Editor._test.proje.bolumler.length === 2));
  // scp köprüsü: APK isteği doğru içerikle gider
  const ist = await p.evaluate(() => new Promise(ok => { const c = new MessageChannel(); c.port1.onmessage = e => ok(JSON.parse(e.data)); window.dispatchEvent(new MessageEvent('message', { data: 'scp-init', ports: [c.port2] })); document.getElementById('menuT').click(); [...document.querySelectorAll('#kart button')].find(b => /APK/.test(b.textContent)).click(); [...document.querySelectorAll('#kart button')].find(b => /APK/.test(b.textContent)).click(); })); esit('scp ile tek tuş APK', ist.type === 'build' && ist.target === 'apk' && ist.html.startsWith('<!DOCTYPE'));
  await p.evaluate(() => { const q = Motor.ornekProje(); q.bolumler[0].nesneler.at(-1).kod = 'function basla(){ oyun.yaz("</script> merhaba") }'; return Editor._test.projeAc(q); });
  // dışa aktarılan oyun: gerçek joystick ve zıplama
  const d = mkdtempSync(tmpdir() + '/motor-'), h = await p.evaluate(() => Editor.oyunHtml()); writeFileSync(d + '/oyun.html', h); esit('dışa aktarılan boyut < 5 MB', h.length < 5 << 20);
  const o = await c2.newPage(); izle(o); const log = []; o.on('console', x => log.push(x.text())); await o.addInitScript(() => { const r = requestAnimationFrame; window._k = 0; window.requestAnimationFrame = f => r(t => { window._k++; f(t); }); });
  await o.goto('file://' + d + '/oyun.html'); await o.waitForFunction(() => window._k > 5); await o.locator('.menu button', { hasText: 'Oyna' }).tap(); await o.waitForTimeout(300); esit('dışa aktarılan oyunda script', log.some(x => x.includes('merhaba')));
  const cd = await c2.newCDPSession(o), dk = (t, x) => cd.send('Input.dispatchTouchEvent', { type: t, touchPoints: x ? [{ x: x[0], y: x[1] }] : [] });
  await dk('touchStart', [90, 560]); await dk('touchMove', [90, 500]);
  let puan = 0; try { await o.waitForFunction(() => parseInt(document.querySelector('.ust span').textContent) >= 1, null, { timeout: 15000 }); puan = 1; } catch { /* aşağıda raporlanır */ } await dk('touchEnd');
  esit('dışa aktarılan oyunda joystick ile bal topla', puan === 1);
};

/** Animasyonlu GLB: küçük bir model üretip içe aktarır. */
const model = async () => {
  const c3 = await yeniC({ ...devices['Pixel 5'], deviceScaleFactor: 1 }), p = await c3.newPage(); izle(p); await p.goto(adres); await p.waitForFunction(() => window.Editor?._test.proje);
  const f = new Float32Array([0, 0, 0, 1, 0, 0, 0, 4, 0, 0, 1, 0, 0, 0, 1, 0, 0]), bin = Buffer.from(f.buffer); // 3 köşe, 2 zaman, 2 konum
  const j = { asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0, name: 'g' }], meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }], buffers: [{ byteLength: bin.length }], bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: 36 }, { buffer: 0, byteOffset: 36, byteLength: 8 }, { buffer: 0, byteOffset: 44, byteLength: 24 }],
    accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', min: [0, 0, 0], max: [1, 4, 0] }, { bufferView: 1, componentType: 5126, count: 2, type: 'SCALAR', min: [0], max: [1] }, { bufferView: 2, componentType: 5126, count: 2, type: 'VEC3' }], animations: ['Idle', 'Run'].map(name => ({ name, channels: [{ sampler: 0, target: { node: 0, path: 'translation' } }], samplers: [{ input: 1, output: 2 }] })) };
  let js = Buffer.from(JSON.stringify(j)); js = Buffer.concat([js, Buffer.alloc((4 - js.length % 4) % 4, 32)]); const u = (...a) => { const x = Buffer.alloc(a.length * 4); a.forEach((v, i) => x.writeUInt32LE(v, i * 4)); return x; };
  const glb = Buffer.concat([u(0x46546C67, 2, 28 + js.length + bin.length, js.length, 0x4E4F534A), js, u(bin.length, 0x004E4942), bin]);
  await p.tap('#ekle'); await p.locator('.hap button', { hasText: 'Modellerim' }).tap(); const [d] = await Promise.all([p.waitForEvent('filechooser'), p.locator('text=GLB dosyası yükle').tap()]); await d.setFiles({ name: 'kahraman.glb', mimeType: 'model/gltf-binary', buffer: glb });
  await p.waitForFunction(() => Editor._test.B.nesneler.at(-1).tip === 'model');
  const s = await p.evaluate(async () => { const pr = structuredClone(Editor._test.proje); pr.bolumler[0].nesneler = [Motor.yeniNesne('kutu', [0, -.5, 0], { s: [40, 1, 40] }), { ...pr.bolumler[0].nesneler.at(-1), rol: 'oyuncu', p: [0, 0, 0] }]; const kap = document.createElement('div'); document.body.append(kap); const o = new Motor.Oyun({ kap, proje: pr, modeller: await Motor.modelleriYukle(pr) }); cancelAnimationFrame(o.kare); for (let i = 0; i < 30; i++) o.adim(1 / 60); const a = o.oyuncu.oynayan.getClip().name; o.giris.y = -1; for (let i = 0; i < 60; i++) o.adim(1 / 60); const z = o.oyuncu.oynayan.getClip().name; const boy = o.oyuncu.dugum.userData.boy[1]; o.kapat(); return [a, z, boy]; });
  esit('GLB karakter animasyonları', s[0] === 'Idle' && s[1] === 'Run' && Math.abs(s[2] - 2) < .01, JSON.stringify(s));
};
for (const x of await Promise.allSettled([oynanis(), editor(), model()])) if (x.status === 'rejected') esit(String(x.reason).slice(0, 400), false);
await b.close(); console.log(hata ? hata + ' hata' : 'Hepsi geçti'); process.exit(hata ? 1 : 0);
