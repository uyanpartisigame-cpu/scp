// Tarayıcıda uçtan uca test. Kullanım: npm run build && npm test (Playwright gerekir)
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
let pw; const r = createRequire(import.meta.url);
try { pw = r('playwright'); } catch { pw = r(execSync('npm root -g').toString().trim() + '/playwright'); }
const { chromium, devices } = pw;
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const c = await b.newContext({ ...devices['Pixel 5'], deviceScaleFactor: 1 });
let hata = 0;
const esit = (ad, ok, ek = '') => { console.log((ok ? 'tamam ' : 'HATA  ') + ad, ok ? '' : ek); if (!ok) hata++; };
const izle = p => p.on('pageerror', e => esit('sayfa hatası: ' + e.message, false));
const adres = new URL('motor.html', import.meta.url).href;

const oynanis = async () => {
  const p = await c.newPage(); izle(p); await p.goto(adres); await p.waitForFunction(() => window.Editor?._test.proje);
  const s = await p.evaluate(() => {
    const M = Motor, S = {};
    const kos = (nesneler, f, ortam = {}) => {
      const kap = document.createElement('div'); kap.style.cssText = 'position:fixed;width:40px;height:40px'; document.body.append(kap);
      const loglar = [], o = new M.Oyun({ kap, proje: { ortam: { ...M.ORTAM, ...ortam }, nesneler }, hata: t => loglar.push(t), gunluk: t => loglar.push(t) });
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
    S.don = kos([ayi([1, .5, 0]), N('kutu', [0, 0, 0], { rol: 'don', ayar: { hiz: 90 } })], (o, g) => { o.sn(1); return [g.p.x, g.p.z]; });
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
    S.rapor = kos(M.ornekProje().nesneler, (o, g) => { // örnek bölümü baştan sona oyna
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
  y('rapor', s.rapor[0] && s.rapor[1] >= 8);
};

const editor = async () => {
  const c2 = await b.newContext({ ...devices['Pixel 5'], deviceScaleFactor: 1 }), p = await c2.newPage(); izle(p); await p.goto(adres); await p.waitForFunction(() => window.Editor?._test.proje);
  const say = () => p.evaluate(() => Editor._test.proje.nesneler.length), n = await say();
  await p.tap('#ekle'); await p.locator('.izg button', { hasText: 'Kaya' }).tap();
  esit('ekle', await say() === n + 1); await p.tap('#kopya'); esit('çoğalt', await say() === n + 2); await p.tap('#sil'); esit('sil', await say() === n + 1);
  await p.tap('#geri'); esit('geri al', await say() === n + 2); await p.tap('#ileri'); esit('yinele', await say() === n + 1);
  // yeniden seç, tutamağı parmakla sürükle
  await p.evaluate(() => { const t = Editor._test, o = t.proje.nesneler.at(-1); t.sec(o.id); }); await p.tap('#odak'); await p.waitForTimeout(700);
  const q = await p.evaluate(() => { const t = Editor._test, g = t.dugumler.get(t.secili), k = t.kam.position.distanceTo(g.position), v = x => { const w = g.position.clone(); w.y += x; w.project(t.kam); const r = document.querySelector('#gorunum canvas').getBoundingClientRect(); return [r.left + (w.x + 1) / 2 * r.width, r.top + (1 - w.y) / 2 * r.height]; }; const u = k * Math.min(1.9 * Math.tan(Math.PI * 55 / 360), 7) / 4 * t.tasi.size * .5; return { a: v(u * .8), b: v(u * .8 + 2), y: g.position.y }; });
  const cdp = await c2.newCDPSession(p), dok = (t, x) => cdp.send('Input.dispatchTouchEvent', { type: t, touchPoints: x ? [{ x: x[0], y: x[1] }] : [] });
  await dok('touchStart', q.a); for (let i = 1; i <= 6; i++) await dok('touchMove', [q.a[0] + (q.b[0] - q.a[0]) * i / 6, q.a[1] + (q.b[1] - q.a[1]) * i / 6]); await dok('touchEnd');
  const y2 = await p.evaluate(() => Editor._test.proje.nesneler.at(-1).p[1]); esit('parmakla taşı', y2 - q.y > 1 && y2 - q.y < 3, `${q.y} -> ${y2}`);
  // dokunarak seçme
  await p.evaluate(() => Editor._test.sec(null)); const m = await p.evaluate(() => { const t = Editor._test, o = t.proje.nesneler.at(-1), w = t.dugumler.get(o.id).position.clone().project(t.kam), r = document.querySelector('#gorunum canvas').getBoundingClientRect(); return [r.left + (w.x + 1) / 2 * r.width, r.top + (1 - w.y) / 2 * r.height]; });
  await p.touchscreen.tap(...m); esit('dokunarak seç', await p.evaluate(() => Editor._test.secili === Editor._test.proje.nesneler.at(-1).id));
  // özellik ve script
  await p.fill('[data-v="s.0"]', '3'); await p.locator('[data-v="s.0"]').blur(); esit('ölçek alanı', await p.evaluate(() => Editor._test.proje.nesneler.at(-1).s[0] === 3));
  await p.locator('text=Script yaz').tap(); await p.fill('#kodY', 'function guncelle( {'); await p.tap('#kodTamam'); esit('yazım hatası yakalanır', /Yazım hatası/.test(await p.textContent('#kodH')));
  await p.fill('#kodY', 'function basla(){ oyun.yaz("</script> merhaba") }'); await p.tap('#kodTamam');
  await p.tap('#oynat'); await p.waitForSelector('#konsol div'); esit('oynat ve günlük', (await p.textContent('#konsol')).includes('merhaba'));
  await p.tap('#dur'); esit('durdur', await p.evaluate(() => !Editor._test.oyun && document.querySelectorAll('.mo').length === 0));
  await p.waitForTimeout(600); await p.reload(); await p.waitForFunction(() => window.Editor?._test.proje); esit('otomatik kayıt', await p.evaluate(() => Editor._test.proje.nesneler.at(-1).s[0] === 3));
  // dışa aktarılan oyun: gerçek joystick ve zıplama
  const d = mkdtempSync(tmpdir() + '/motor-'), h = await p.evaluate(() => Editor.oyunHtml()); writeFileSync(d + '/oyun.html', h); esit('dışa aktarılan boyut < 5 MB', h.length < 5 << 20);
  const o = await c2.newPage(); izle(o); const log = []; o.on('console', x => log.push(x.text())); await o.addInitScript(() => { const r = requestAnimationFrame; window._k = 0; window.requestAnimationFrame = f => r(t => { window._k++; f(t); }); });
  await o.goto('file://' + d + '/oyun.html'); await o.waitForFunction(() => window._k > 5); esit('dışa aktarılan oyunda script', log.some(x => x.includes('merhaba')));
  const cd = await c2.newCDPSession(o), dk = (t, x) => cd.send('Input.dispatchTouchEvent', { type: t, touchPoints: x ? [{ x: x[0], y: x[1] }] : [] });
  await dk('touchStart', [90, 560]); await dk('touchMove', [90, 500]);
  let puan = 0; try { await o.waitForFunction(() => parseInt(document.querySelector('.ust span').textContent) >= 1, null, { timeout: 15000 }); puan = 1; } catch { /* aşağıda raporlanır */ } await dk('touchEnd');
  esit('dışa aktarılan oyunda joystick ile bal topla', puan === 1);
};

/** Animasyonlu GLB: küçük bir model üretip içe aktarır. */
const model = async () => {
  const c3 = await b.newContext({ ...devices['Pixel 5'], deviceScaleFactor: 1 }), p = await c3.newPage(); izle(p); await p.goto(adres); await p.waitForFunction(() => window.Editor?._test.proje);
  const f = new Float32Array([0, 0, 0, 1, 0, 0, 0, 4, 0, 0, 1, 0, 0, 0, 1, 0, 0]), bin = Buffer.from(f.buffer); // 3 köşe, 2 zaman, 2 konum
  const j = { asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0, name: 'g' }], meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }], buffers: [{ byteLength: bin.length }], bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: 36 }, { buffer: 0, byteOffset: 36, byteLength: 8 }, { buffer: 0, byteOffset: 44, byteLength: 24 }],
    accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', min: [0, 0, 0], max: [1, 4, 0] }, { bufferView: 1, componentType: 5126, count: 2, type: 'SCALAR', min: [0], max: [1] }, { bufferView: 2, componentType: 5126, count: 2, type: 'VEC3' }], animations: ['Idle', 'Run'].map(name => ({ name, channels: [{ sampler: 0, target: { node: 0, path: 'translation' } }], samplers: [{ input: 1, output: 2 }] })) };
  let js = Buffer.from(JSON.stringify(j)); js = Buffer.concat([js, Buffer.alloc((4 - js.length % 4) % 4, 32)]); const u = (...a) => { const x = Buffer.alloc(a.length * 4); a.forEach((v, i) => x.writeUInt32LE(v, i * 4)); return x; };
  const glb = Buffer.concat([u(0x46546C67, 2, 28 + js.length + bin.length, js.length, 0x4E4F534A), js, u(bin.length, 0x004E4942), bin]);
  await p.tap('#ekle'); const [d] = await Promise.all([p.waitForEvent('filechooser'), p.locator('text=GLB dosyası yükle').tap()]); await d.setFiles({ name: 'kahraman.glb', mimeType: 'model/gltf-binary', buffer: glb });
  await p.waitForFunction(() => Editor._test.proje.nesneler.at(-1).tip === 'model');
  const s = await p.evaluate(async () => { const pr = structuredClone(Editor._test.proje); pr.nesneler = [Motor.yeniNesne('kutu', [0, -.5, 0], { s: [40, 1, 40] }), { ...pr.nesneler.at(-1), rol: 'oyuncu', p: [0, 0, 0] }]; const kap = document.createElement('div'); document.body.append(kap); const o = new Motor.Oyun({ kap, proje: pr, modeller: await Motor.modelleriYukle(pr) }); cancelAnimationFrame(o.kare); for (let i = 0; i < 30; i++) o.adim(1 / 60); const a = o.oyuncu.oynayan.getClip().name; o.giris.y = -1; for (let i = 0; i < 60; i++) o.adim(1 / 60); const z = o.oyuncu.oynayan.getClip().name; const boy = o.oyuncu.dugum.userData.boy[1]; o.kapat(); return [a, z, boy]; });
  esit('GLB karakter animasyonları', s[0] === 'Idle' && s[1] === 'Run' && Math.abs(s[2] - 2) < .01, JSON.stringify(s));
};
for (const x of await Promise.allSettled([oynanis(), editor(), model()])) if (x.status === 'rejected') esit(String(x.reason).slice(0, 400), false);
await b.close(); console.log(hata ? hata + ' hata' : 'Hepsi geçti'); process.exit(hata ? 1 : 0);
