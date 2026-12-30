// Karakter yapıcı: kulak, kuyruk, şapka, giysi, oran ve renklerden karakter üretir. Hepsi aynı iskeleti kullanır.
import * as THREE from 'three';
import { mal, ag, top, koyu, acik, silG, kutuG, koniG, G, eklem } from './parca.js';

export const KAR_SECENEK = {
  kulak: { ad: 'Kulak', s: { yuvarlak: 'Yuvarlak', sivri: 'Sivri', uzun: 'Uzun', sarkik: 'Sarkık', anten: 'Anten', yok: 'Yok' } },
  burun: { ad: 'Yüz', s: { hayvan: 'Hayvan burnu', gaga: 'Gaga', insan: 'İnsan', vizor: 'Robot vizörü', kurbaga: 'Kurbağa' } },
  kuyruk: { ad: 'Kuyruk', s: { top: 'Ponpon', uzun: 'Uzun', kabarik: 'Kabarık', kalin: 'Kalın', yok: 'Yok' } },
  sac: { ad: 'Saç', s: { yok: 'Yok', kisa: 'Kısa', uzun: 'Uzun', topuz: 'Topuz', dik: 'Dik' } },
  sapka: { ad: 'Şapka', s: { yok: 'Yok', kep: 'Kep', silindir: 'Silindir', tac: 'Taç', sihirbaz: 'Sihirbaz', boynuz: 'Boynuz', kulaklik: 'Kulaklık' } },
  giysi: { ad: 'Giysi', s: { yok: 'Yok', atki: 'Atkı', pelerin: 'Pelerin', canta: 'Sırt çantası', tulum: 'Tulum', kemer: 'Kemer', maske: 'Ninja bandı' } },
};
export const KAR_RENK = { renk2: 'Yüz ve karın', renk3: 'Giysi', renk4: 'Saç ve şapka', goz: 'Göz' };
export const KAR_ORAN = { boy: ['Boy', .4, 2.5], kafa: ['Kafa', .6, 1.7], kilo: ['Genişlik', .6, 1.7], kol: ['Kol boyu', .6, 1.6] };
export const KAR_VARSAYILAN = { kulak: 'yuvarlak', burun: 'hayvan', kuyruk: 'top', sac: 'yok', sapka: 'yok', giysi: 'atki', renk2: '#dbbfa9', renk3: '#2f7de0', renk4: '#5a3a22', goz: '#2a1c16', boy: 1, kafa: 1, kilo: 1, kol: 1 };
const K = (ad, renk, kar) => ({ ad, renk, kar: { ...KAR_VARSAYILAN, ...kar } });
export const KARAKTERLER = {
  ayi: K('Ayı', '#a8683a', {}),
  panda: K('Panda', '#f4f4f1', { renk2: '#2b2b31', giysi: 'kemer', renk3: '#39a86b', kilo: 1.15 }),
  kedi: K('Kedi', '#f08a35', { kulak: 'sivri', kuyruk: 'uzun', renk2: '#fff0dc', giysi: 'kemer', renk3: '#d8344f', goz: '#1d6b3a', kilo: .88 }),
  tilki: K('Tilki', '#e2602a', { kulak: 'sivri', kuyruk: 'kabarik', renk2: '#fff4e6', giysi: 'pelerin', renk3: '#2c8f7b', kilo: .9 }),
  tavsan: K('Tavşan', '#e9e3f0', { kulak: 'uzun', renk2: '#ffd3df', giysi: 'tulum', renk3: '#5a86e8', kilo: .9 }),
  kopek: K('Köpek', '#c99a63', { kulak: 'sarkik', kuyruk: 'uzun', renk2: '#fff2de', sapka: 'kep', renk4: '#e0453c', renk3: '#e0453c' }),
  kurbaga: K('Kurbağa', '#5dbb4b', { kulak: 'yok', burun: 'kurbaga', kuyruk: 'yok', renk2: '#e4f5b5', giysi: 'canta', renk3: '#d9822b', boy: .85, kilo: 1.1 }),
  penguen: K('Penguen', '#2c3550', { kulak: 'yok', burun: 'gaga', kuyruk: 'yok', renk2: '#ffffff', renk3: '#e0453c', boy: .85, kilo: 1.15, kol: .85 }),
  dino: K('Dinozor', '#4aa86a', { kulak: 'yok', kuyruk: 'kalin', sapka: 'boynuz', renk4: '#ffe2a0', renk2: '#d6efb0', giysi: 'yok', boy: 1.15, kol: .75 }),
  kiz: K('Kız', '#f1c3a0', { kulak: 'yok', burun: 'insan', kuyruk: 'yok', sac: 'uzun', renk2: '#f1c3a0', giysi: 'tulum', renk3: '#e05a8d', renk4: '#5b2f1c', kilo: .85 }),
  oglan: K('Oğlan', '#e0ac82', { kulak: 'yok', burun: 'insan', kuyruk: 'yok', sac: 'dik', renk2: '#e0ac82', giysi: 'tulum', renk3: '#2f7de0', renk4: '#2a1d18', kilo: .88 }),
  ninja: K('Ninja', '#2b2f3d', { kulak: 'yok', burun: 'insan', kuyruk: 'yok', renk2: '#e6b48c', giysi: 'maske', renk3: '#d8344f', kilo: .85 }),
  robot: K('Robot', '#a9b6c6', { kulak: 'anten', burun: 'vizor', kuyruk: 'yok', renk2: '#d9e2ec', giysi: 'kemer', renk3: '#ffb51f', renk4: '#ff5a4a', goz: '#36e0ff' }),
  kral: K('Kral aslan', '#e0a23c', { kulak: 'yuvarlak', kuyruk: 'uzun', sac: 'uzun', renk4: '#8a4b1f', sapka: 'tac', renk2: '#fff0c9', giysi: 'pelerin', renk3: '#b3263f', kilo: 1.1 }),
};

export function karakterYap(o) {
  const q = { ...KAR_VARSAYILAN, ...(o.kar || {}) }, kok = new THREE.Group(), ic = eklem(kok, [0, 0, 0]);
  ic.scale.setScalar(q.boy);
  const govde = eklem(ic, [0, .62, 0]), w = q.kilo, robot = q.burun === 'vizor';
  const k = mal(o.renk), a = mal(q.renk2), g = mal(q.renk3), sa = mal(q.renk4), s = mal('#2a1c16'), ko = mal(koyu(o.renk, .75)), goz = mal(q.goz), b = mal('#ffffff');
  const kutu = (m, p, b2, r) => ag(kutuG(), m, p, b2, r);
  if (robot) govde.add(kutu(k, [0, 0, 0], [.62 * w, .7, .5 * w]), kutu(a, [0, .02, .24 * w], [.4 * w, .42, .06]), top(g, [0, .06, .28 * w], .07));
  else govde.add(top(k, [0, .02, 0], [.36 * w, .42, .32 * w]), top(a, [0, -.02, .1 * w], [.26 * w, .31, .25 * w]));
  // kuyruk
  const ku = eklem(govde, [0, -.14, -.27 * w]);
  if (q.kuyruk === 'top') ku.add(top(k, [0, .02, -.05], .1));
  if (q.kuyruk === 'uzun') for (let i = 0; i < 7; i++) ku.add(top(i > 5 ? a : k, [0, i * i * .014, -.05 - i * .075], .068 - i * .003));
  if (q.kuyruk === 'kabarik') ku.add(top(k, [0, .06, -.2], [.13, .13, .24]), top(a, [0, .13, -.4], [.09, .09, .13]));
  if (q.kuyruk === 'kalin') for (let i = 0; i < 6; i++) ku.add(top(k, [0, -.08 - i * .012, -.04 - i * .1], .19 - i * .026));
  // giysi
  const atki = eklem(govde, [.12, .32, -.24 * w]);
  if (q.giysi === 'atki') { govde.add(ag(G('atki', () => new THREE.TorusGeometry(.26, .075, 8, 22)), g, [0, .33, 0], [w, w, 1], [Math.PI / 2, 0, 0])); atki.add(kutu(g, [0, -.14, -.05], [.13, .32, .04])); }
  if (q.giysi === 'pelerin') { atki.position.set(0, .34, -.2 * w); atki.add(kutu(g, [0, -.34, -.08], [.6 * w, .7, .03], [.12, 0, 0])); govde.add(ag(G('atki', () => new THREE.TorusGeometry(.26, .075, 8, 22)), g, [0, .33, 0], [w, w, .6], [Math.PI / 2, 0, 0])); }
  if (q.giysi === 'canta') govde.add(kutu(g, [0, .06, -.36 * w], [.42, .46, .2]), kutu(mal(koyu(q.renk3, .7)), [0, -.02, -.47 * w], [.28, .2, .06]), ...[-1, 1].map(x => kutu(g, [x * .19 * w, .12, .06], [.07, .5, .56 * w], [.1, 0, 0])));
  if (q.giysi === 'tulum') govde.add(top(g, [0, -.1, .004], [.375 * w, .33, .345 * w]), kutu(g, [0, .12, .285 * w], [.3 * w, .24, .07]), ...[-1, 1].map(x => top(mal('#ffd23f'), [x * .1 * w, .2, .325 * w], .028)));
  if (q.giysi === 'kemer' || q.giysi === 'maske') govde.add(ag(silG(), g, [0, robot ? -.2 : -.1, 0], [.375 * w, .09, .345 * w]), kutu(mal('#ffd23f'), [0, robot ? -.2 : -.1, .345 * w], [.12, .1, .04]));
  // baş
  const bas = eklem(govde, [0, .42, .02]), kf = new THREE.Group(); kf.scale.setScalar(q.kafa); bas.add(kf);
  const insan = q.burun === 'insan', ten = q.giysi === 'maske' ? k : insan ? a : k;
  kf.add(robot ? kutu(k, [0, .24, 0], [.66, .52, .56]) : top(ten, [0, .24, 0], [.37, .34, .33]));
  if (q.burun === 'hayvan') kf.add(top(a, [0, .16, .27], [.18, .13, .13]), top(s, [0, .22, .39], [.07, .05, .045]));
  if (q.burun === 'gaga') kf.add(top(a, [0, .2, .1], [.28, .26, .25]), ag(koniG(), mal('#ff9d2e'), [0, .19, .42], [.11, .26, .08], [Math.PI / 2, 0, 0]));
  if (insan) { if (q.giysi === 'maske') kf.add(top(a, [0, .3, .09], [.3, .12, .255]), kutu(g, [0, .44, 0], [.7, .07, .62])); else kf.add(top(mal(koyu(q.renk2, .9)), [0, .2, .335], .045), kutu(mal('#b8534a'), [0, .1, .305], [.11, .025, .03])); }
  if (q.burun === 'kurbaga') kf.add(top(a, [0, .12, .1], [.31, .17, .25]), kutu(s, [0, .17, .34], [.26, .018, .02]));
  if (robot) kf.add(kutu(s, [0, .28, .27], [.52, .2, .05]), kutu(mal('#56616f'), [0, .08, .28], [.3, .06, .03]));
  for (const x of [-1, 1]) {
    if (robot) kf.add(top(mal(q.goz, 'duz', { emissive: q.goz }), [x * .13, .28, .3], [.06, .06, .03]));
    else if (q.burun === 'kurbaga') kf.add(top(k, [x * .2, .54, .08], .13), top(b, [x * .2, .56, .16], .085), top(goz, [x * .19, .56, .235], [.04, .055, .02]));
    else kf.add(top(goz, [x * .15, .3, .29], [.045, .062, .035]), top(b, [x * .135, .325, .322], .017));
    if (q.kulak === 'yuvarlak') kf.add(top(q.giysi === 'kemer' && o.renk === '#f4f4f1' ? a : k, [x * .27, .5, -.02], [.13, .13, .08]), top(a, [x * .27, .5, .04], [.075, .075, .05]));
    if (q.kulak === 'sivri') kf.add(ag(koniG(), k, [x * .22, .59, 0], [.12, .27, .08], [0, 0, -x * .25]), ag(koniG(), a, [x * .22, .57, .045], [.07, .18, .05], [0, 0, -x * .25]));
    if (q.kulak === 'uzun') kf.add(top(k, [x * .14, .78, -.02], [.085, .29, .06]), top(a, [x * .14, .78, .03], [.05, .22, .035]));
    if (q.kulak === 'sarkik') kf.add(top(ko, [x * .36, .22, 0], [.08, .22, .13]));
    if (q.kulak === 'anten') kf.add(ag(silG(), mal('#56616f'), [x * .2, .6, 0], [.02, .22, .02]), top(sa, [x * .2, .73, 0], .055));
  }
  // saç ve şapka
  const sc = q.sac;
  if (sc !== 'yok') kf.add(top(sa, [0, .32, -.05], [.4, .33, .34]));
  if (sc === 'uzun') kf.add(top(sa, [0, .08, -.17], [.38, .42, .24]));
  if (sc === 'topuz') kf.add(top(sa, [0, .68, -.1], .15));
  if (sc === 'dik') for (let i = -2; i < 3; i++) kf.add(ag(koniG(), sa, [i * .12, .63 - Math.abs(i) * .04, .04], [.1, .26, .12], [.3, 0, -i * .25]));
  if (sc !== 'yok' && insan) kf.add(top(a, [0, .2, .06], [.33, .29, .29]));
  const sp = q.sapka;
  if (sp === 'kep') kf.add(top(sa, [0, .38, 0], [.385, .27, .35]), ag(silG(), sa, [0, .42, .32], [.24, .035, .2]));
  if (sp === 'silindir') kf.add(ag(silG(), sa, [0, .53, 0], [.42, .04, .42]), ag(silG(), sa, [0, .73, 0], [.27, .4, .27]), ag(silG(), g, [0, .59, 0], [.277, .08, .277]));
  if (sp === 'tac') { const al = mal('#ffd23f', 'duz', { emissive: '#5a3a00' }); kf.add(ag(silG(), al, [0, .58, 0], [.25, .1, .25])); for (let i = 0; i < 6; i++) { const u = i / 6 * Math.PI * 2; kf.add(ag(koniG(), al, [Math.sin(u) * .21, .69, Math.cos(u) * .21], [.06, .16, .06])); } }
  if (sp === 'sihirbaz') kf.add(ag(silG(), sa, [0, .5, 0], [.5, .03, .5]), ag(koniG(), sa, [0, .83, -.03], [.31, .68, .31], [-.1, 0, 0]), top(mal('#ffd23f'), [0, .7, .23], .05));
  if (sp === 'boynuz') for (const x of [-1, 1]) kf.add(ag(koniG(), sa, [x * .2, .62, .04], [.07, .26, .07], [0, 0, -x * .4]));
  if (sp === 'kulaklik') { kf.add(ag(G('band', () => new THREE.TorusGeometry(.38, .035, 8, 20, Math.PI)), sa, [0, .27, 0])); for (const x of [-1, 1]) kf.add(ag(silG(), sa, [x * .37, .25, 0], [.13, .09, .13], [0, 0, Math.PI / 2])); }
  const el2 = robot ? mal('#56616f') : insan || q.giysi === 'maske' ? a : ko, kolM = q.giysi === 'tulum' && insan ? mal('#ffffff') : k;
  const kol = x => { const e = eklem(govde, [x * .33 * w, .2, 0]); e.add(top(kolM, [x * .05, -.17 * q.kol, 0], [.115, .24 * q.kol, .125]), top(el2, [x * .06, -.36 * q.kol, .02], .11)); return e; };
  const bacak = x => { const e = eklem(ic, [x * .17 * w, .36, 0]); e.add(top(q.giysi === 'tulum' ? g : k, [0, -.13, 0], [.14, .21, .15]), top(insan ? s : q.burun === 'gaga' ? mal('#ff9d2e') : ko, [0, -.27, .06], [.14, .09, .19])); return e; };
  kok.userData.kemik = { ic, govde, bas, solKol: kol(1), sagKol: kol(-1), solBacak: bacak(1), sagBacak: bacak(-1), kuyruk: ku, atki };
  return kok;
}
