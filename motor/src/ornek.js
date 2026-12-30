// Açılışta gelen örnek bölüm. Her şeyi editörden değiştirilebilir.
import { KATALOG } from './modeller.js';

let sayac = 0;
export const yeniId = () => 'n' + Date.now().toString(36) + (sayac++).toString(36) + Math.random().toString(36).slice(2, 5);
export function yeniNesne(tip, p = [0, 0, 0], ek = {}) {
  const k = KATALOG[tip];
  return { id: yeniId(), ad: k.ad, tip, p, r: [0, 0, 0], s: [...(k.s || [1, 1, 1])], renk: k.renk, doku: k.doku || 'duz', kati: !!k.kati, rol: k.rol || 'yok', ayar: {}, kod: '', ...ek };
}
export const ORTAM = { gokUst: '#2f8fe0', gokAlt: '#c9ecfb', isik: 1, sis: .35, altSinir: -14 };
export const bosProje = () => ({ surum: 1, ad: 'Yeni oyun', ortam: { ...ORTAM }, modeller: {}, nesneler: [yeniNesne('kutu', [0, -.5, 0], { ad: 'Zemin', s: [24, 1, 24] }), yeniNesne('ayi', [0, 0, 5], { r: [0, 180, 0] })] });

export function ornekProje() {
  const N = [], e = (t, p, ek) => N.push(yeniNesne(t, p, ek));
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
  return { surum: 1, ad: 'Bal Adaları', ortam: { ...ORTAM }, modeller: {}, nesneler: N };
}
