// Boş gri dünya, örnek oyun ve proje dosyası denetimi.
import { ROLLER, DOKULAR, tipVar, yeniNesne, yeniId } from './modeller.js';
import { KAR_VARSAYILAN, KAR_SECENEK } from './karakter.js';
import { animDuzelt, HAZIR } from './animasyon.js';
import { araziDuzelt } from './arazi.js';

export const ORTAMLAR = {
  gri: { ad: 'Gri', gokUst: '#565c65', gokAlt: '#9299a3', isik: 1, sis: 0 },
  gunduz: { ad: 'Gündüz', gokUst: '#2f8fe0', gokAlt: '#c9ecfb', isik: 1, sis: .35 },
  aksam: { ad: 'Gün batımı', gokUst: '#54407f', gokAlt: '#ffb27a', isik: .9, sis: .4 },
  gece: { ad: 'Gece', gokUst: '#070d24', gokAlt: '#26375f', isik: .35, sis: .45 },
  sisli: { ad: 'Sisli', gokUst: '#a9b7bd', gokAlt: '#d5dedf', isik: .85, sis: .95 },
  seker: { ad: 'Şeker diyarı', gokUst: '#f58fc0', gokAlt: '#fff0cf', isik: 1.1, sis: .3 },
};
const ortamYap = k => { const { ad, ...o } = ORTAMLAR[k]; return { ...o, altSinir: -14 }; };
export const ORTAM = ortamYap('gunduz');
export const bosBolum = ad => ({ id: yeniId(), ad, muzik: 'yok', ortam: ortamYap('gri'), nesneler: [yeniNesne('zemin', [0, -.5, 0], { s: [40, 1, 40] })] });
export const bosProje = (ad = 'Yeni oyun') => ({ surum: 2, id: yeniId(), ad, menu: true, modeller: {}, sesler: {}, animasyonlar: {}, bolumler: [bosBolum('Bölüm 1')] });

/** Dışarıdan gelen ya da eski sürüm projeyi doğrular ve tamamlar. */
export function projeDuzelt(p) {
  if (!p || !(Array.isArray(p.nesneler) || Array.isArray(p.bolumler) && p.bolumler.length)) throw new Error('Bu bir motor projesi değil');
  const say = (x, v) => (Number.isFinite(x) ? x : v), uc = (a, v) => [0, 1, 2].map(i => say(a?.[i], v)), renk = (r, v) => (/^#[0-9a-f]{6}$/i.test(r) ? r : v), sozluk = x => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
  const kar = k => { const c = { ...KAR_VARSAYILAN }; for (const a in c) { if (KAR_SECENEK[a]) { if (KAR_SECENEK[a].s[k?.[a]]) c[a] = k[a]; } else if (typeof c[a] === 'number') c[a] = Math.min(3, Math.max(.3, say(k?.[a], c[a]))); else c[a] = renk(k?.[a], c[a]); } return c; };
  const nesneler = l => {
    const idler = new Set(), son = l.filter(n => n && tipVar(n.tip)).map(n => {
      const id = typeof n.id === 'string' && !idler.has(n.id) ? n.id : yeniId(), tip = n.tip === 'ayi' ? 'karakter' : n.tip; idler.add(id);
      return { id, ad: String(n.ad || 'Nesne'), tip, ...(n.model ? { model: String(n.model) } : {}), p: uc(n.p, 0), r: uc(n.r, 0), s: uc(n.s, 1).map(x => x || 1), renk: renk(n.renk, '#cccccc'), doku: DOKULAR[n.doku] ? n.doku : 'duz', kati: !!n.kati, rol: ROLLER[n.rol] ? n.rol : 'yok', ayar: { ...sozluk(n.ayar) }, kod: String(n.kod || ''),
        ...(tip === 'karakter' ? { kar: kar(n.kar) } : {}), ...(tip === 'arazi' ? { arazi: araziDuzelt(n.arazi) } : {}), ...(tip === 'tabela' ? { yazi: String(n.yazi ?? '').slice(0, 200) } : {}), ...(n.ust ? { ust: String(n.ust), ...(n.kemik ? { kemik: String(n.kemik) } : {}) } : {}), ...(n.animler ? { animler: Object.fromEntries(Object.entries(sozluk(n.animler)).filter(([, v]) => typeof v === 'string')) } : {}) };
    });
    const bul = new Map(son.map(o => [o.id, o]));
    for (const o of son) { const g = new Set([o.id]); for (let u = o.ust; u; u = bul.get(u)?.ust) if (!bul.has(u) || g.has(u)) { delete o.ust; delete o.kemik; break; } else g.add(u); }
    return son;
  };
  const ortam = o => ({ gokUst: renk(o?.gokUst, ORTAM.gokUst), gokAlt: renk(o?.gokAlt, ORTAM.gokAlt), isik: say(o?.isik, 1), sis: say(o?.sis, .35), altSinir: say(o?.altSinir, -14) });
  const veri = (x, bas) => Object.fromEntries(Object.entries(sozluk(x)).filter(([, m]) => typeof m?.veri === 'string' && m.veri.startsWith(bas)).map(([k, m]) => [k, { ad: String(m.ad || 'Dosya'), veri: m.veri }]));
  return {
    surum: 2, id: typeof p.id === 'string' ? p.id : yeniId(), ad: String(p.ad || 'Oyun').slice(0, 40), menu: p.menu !== false, modeller: veri(p.modeller, ''), sesler: veri(p.sesler, 'data:audio/'),
    animasyonlar: Object.fromEntries(Object.entries(sozluk(p.animasyonlar)).filter(([k]) => !HAZIR[k]).map(([k, a]) => [k, animDuzelt(a)])),
    bolumler: (p.bolumler || [{ ad: 'Bölüm 1', muzik: 'neseli', ortam: p.ortam, nesneler: p.nesneler }]).map((b, i) => ({ id: typeof b.id === 'string' ? b.id : yeniId(), ad: String(b.ad || 'Bölüm ' + (i + 1)).slice(0, 40), muzik: String(b.muzik || 'yok'), ortam: ortam(b.ortam), nesneler: nesneler(Array.isArray(b.nesneler) ? b.nesneler : []) })),
  };
}

export function ornekProje() {
  let N = []; const CIM = { kutu: 'cimkutu', silindir: 'cimada', rampa: 'cimrampa' }, e = (t, p, ek) => { const o = yeniNesne(CIM[t] || t, p, ek); N.push(o); return o; };
  e('su', [0, -5, -30], { ad: 'Deniz', s: [260, 1, 260] });
  // başlangıç adası
  e('silindir', [0, -1.5, 0], { ad: 'Başlangıç adası', s: [24, 3, 24] });
  e('ayi', [0, 0, 7], { r: [0, 180, 0] });
  e('agac', [-7.5, 0, 3]); e('agac', [8, 0, 1], { s: [1.2, 1.25, 1.2] }); e('agac', [-6, 0, -6], { s: [.85, .9, .85] });
  e('kaya', [6, .4, 6]); e('kaya', [-8.6, .3, -1.5], { s: [1.1, .9, 1.1] });
  e('bal', [0, 1, 2]); e('bal', [0, 1, 0]); e('bal', [0, 1, -2]);
  e('dusman', [4.5, 0, -3.5], { ayar: { alan: 3 } });
  // rampa ve tepe
  e('rampa', [0, 1, -8.5], { s: [4, 2, 5] });
  e('kutu', [0, .5, -14], { ad: 'Tepe', s: [8, 3, 6] });
  e('bal', [-2.5, 3, -14]); e('bal', [2.5, 3, -14]);
  // taş basamaklar
  e('kutu', [0, 1.6, -20], { ad: 'Basamak', s: [2.6, .8, 2.6], doku: 'tas', renk: '#b9c0cb' });
  e('kutu', [3.6, 2.6, -23], { ad: 'Basamak', s: [2.6, .8, 2.6], doku: 'tas', renk: '#b9c0cb' });
  e('kutu', [0, 3.6, -26], { ad: 'Basamak', s: [2.6, .8, 2.6], doku: 'tas', renk: '#b9c0cb' });
  e('bal', [3.6, 4, -23]);
  // orta ada
  e('silindir', [0, 2.5, -36], { ad: 'Orta ada', s: [15, 3, 15] });
  e('kayit', [0, 4, -31]); e('agac', [5.2, 4, -38]); e('agac', [-5.4, 4, -36], { s: [1.1, 1.1, 1.1] });
  e('dusman', [3, 4, -35.5], { ayar: { alan: 2 } }); e('dusman', [-2.5, 4, -36], { renk: '#d2493f', ayar: { hiz: 3, alan: 2.5 } });
  e('bal', [-3.5, 5, -39]); e('kalp', [4, 5, -34]);
  e('yay', [0, 4.3, -41.5]); e('bal', [0, 8.500, -41.5]); e('bal', [0, 10, -41.5]);
  // platform ve bitiş adası
  e('platform', [0, 3.7, -46], { ayar: { x: 0, y: 4.5, z: -7, sure: 7 } });
  e('silindir', [0, 6.7, -63], { ad: 'Bitiş adası', s: [15, 3, 15], renk: '#8fd14f' });
  e('diken', [-3, 8.2, -59]); e('diken', [3, 8.2, -59]);
  e('silindir', [0, 9.1, -65], { ad: 'Dönen taş', s: [1.6, 1.8, 1.6], doku: 'tas', renk: '#cfd5de',
    kod: '// Örnek script: yukarı aşağı süzülür ve döner\nlet t = 0;\n\nfunction guncelle(dt) {\n  t += dt;\n  ben.konum.y = 9.6 + Math.sin(t * 2) * 0.4;\n  ben.donus.y += dt;\n}\n\nfunction dokununca() {\n  oyun.mesaj("Bayrağa git!");\n}\n' });
  e('bal', [-4, 9.200, -64]); e('bal', [4, 9.200, -64]);
  e('bayrak', [0, 8.2, -68], { ayar: { gereken: 8 } });
  for (const [x, y, z, k] of [[-22, 15, -30, 6], [26, 18, -52, 8], [-18, 20, -75, 7], [20, 14, -8, 5], [4, 24, -100, 9]]) e('bulut', [x, y, z], { s: [k, k, k] });
  e('k_tavsan', [-3.5, 0, 4.5], { ad: 'Pamuk', r: [0, 120, 0], ayar: { soz: 'Merhaba! Balları topla, bayrağa ulaş. İki kez basarsan çift zıplarsın.' } });
  const b1 = { id: yeniId(), ad: 'Bal Adaları', muzik: 'neseli', ortam: { ...ORTAM }, nesneler: N };
  // ikinci bölüm: karlı kale, arazi, anahtar ve kapı
  N = [];
  const a = e('arazi', [0, 0, 0]); a.arazi.b = '4'.repeat(a.arazi.b.length);
  a.arazi.h = a.arazi.h.map((_, i) => { const x = i % 49 - 24, z = Math.floor(i / 49) - 24, k = Math.max(0, Math.hypot(x, z) - 15); return Math.round(Math.min(700, k * k * 9) + Math.sin(x * .5) * Math.cos(z * .45) * 35); });
  e('k_ayi', [0, 1, 14], { ad: 'Oyuncu', rol: 'oyuncu', r: [0, 180, 0] }); const pen = e('k_penguen', [3, .4, 10], { ad: 'Paytak', r: [0, 200, 0], ayar: { soz: 'Kapı kilitli. Anahtar canavarların arasında!' } }); pen.animler = { dur: 'dans' };
  for (const [x, z] of [[-9, 8], [10, 6], [-11, -4], [12, -5], [-7, -11], [8, -12]]) e('cam', [x, .1, z], { renk: '#3c8c72' });
  e('dusman', [-7, .3, 0], { ayar: { alan: 3 }, renk: '#3f8fd0' }); e('dusman', [-10, .3, 2], { ayar: { alan: 2.5 }, renk: '#3f8fd0' }); e('anahtar', [-9, 1.3, 0]);
  for (const x of [-4.5, -3, 3, 4.5]) e('yildiz', [x, 1.4, 4]);
  e('sandik', [6, .8, 1], { ayar: { puan: 2 } }); e('sandik', [7.3, .8, 1.4], { ayar: { puan: 2 } });
  // kale
  for (const x of [-3.5, 3.5]) e('taskutu', [x, 2, -6], { ad: 'Kale duvarı', s: [5, 4, 1.2] });
  e('kapi', [0, 1.6, -6], { s: [2, 3.6, .5], renk: '#6b4a8a' }); e('taskutu', [0, 3.9, -6], { ad: 'Kapı üstü', s: [2.2, .9, 1.2] });
  for (const x of [-6, 6]) { const k = e('silindir', [x, 3, -6], { ad: 'Kule', s: [2.6, 6, 2.6], doku: 'tas', renk: '#b9c0cb' }); e('koni', [0, .7, 0], { ad: 'Kule çatısı', s: [1.25, .4, 1.25], renk: '#4a62c8', ust: k.id }); }
  for (const x of [-6, 6]) e('taskutu', [x, 2, -10], { ad: 'Kale duvarı', s: [1.2, 4, 7] });
  const kral = e('k_kral', [-2.5, .3, -10], { ad: 'Kral', r: [0, 30, 0], ayar: { soz: 'Kaleme hoş geldin!' } }); e('kilic', [.06, -.36, .1], { ust: kral.id, kemik: 'sagKol', r: [75, 0, 0] });
  e('isik', [0, 4, -10]); e('bayrak', [1, .3, -11], { ayar: { gereken: 4 } });
  return { surum: 2, id: yeniId(), ad: 'Bal Adaları', menu: true, modeller: {}, sesler: {}, animasyonlar: {}, bolumler: [b1, { id: yeniId(), ad: 'Karlı Kale', muzik: 'sakin', ortam: ortamYap('aksam'), nesneler: N }] };
}
