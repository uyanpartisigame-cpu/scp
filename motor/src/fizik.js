// Karakter fiziği: iki küreden oluşan kapsül ile dışbükey şekillerin çarpışması.
import * as THREE from 'three';
import { yukseklik, AY } from './arazi.js';

/** Saat yönü tersine sıralı dışbükey çokgene işaretli uzaklık (eksi = içeride). */
function cokgen(P, x, y, c) {
  let ic = -Infinity, ix = 0, iy = 0, dis = Infinity, dx = 0, dy = 0;
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length], ex = b[0] - a[0], ey = b[1] - a[1], L = Math.hypot(ex, ey) || 1e-9;
    const nx = ey / L, ny = -ex / L, d = (x - a[0]) * nx + (y - a[1]) * ny;
    if (d > ic) { ic = d; ix = nx; iy = ny; }
    const t = Math.min(1, Math.max(0, ((x - a[0]) * ex + (y - a[1]) * ey) / (L * L)));
    const qx = x - a[0] - ex * t, qy = y - a[1] - ey * t, q = Math.hypot(qx, qy);
    if (q < dis) { dis = q; dx = qx; dy = qy; }
  }
  if (ic <= 0 || dis < 1e-7) { c.d = Math.min(ic, 0); c.x = ix; c.y = iy; } else { c.d = dis; c.x = dx / dis; c.y = dy / dis; }
  return c;
}
const elips = (a, b, n = 28) => Array.from({ length: n }, (_, i) => [a * Math.cos(i / n * 2 * Math.PI), b * Math.sin(i / n * 2 * Math.PI)]);
const dikdortgen = (a, b) => [[-a, -b], [a, -b], [a, b], [-a, b]];

/** Çarpışma şekli. merkez: nesnenin kendi uzayında kayma. */
function sekil(o, g, olcek) {
  const [x, y, z] = olcek.toArray().map(Math.abs), esit = Math.abs(x - z) < 1e-3;
  switch (o.tip) {
    case 'kure': case 'kaya':
      if (esit && Math.abs(x - y) < 1e-3) return { t: 'top', r: x / 2 };
      return { t: 'donel', P: elips((x + z) / 4, y / 2) };
    case 'arazi': return { t: 'arazi', r: 0, x, y, z, h: Math.hypot(AY * x, AY * z, 60 * y) };
    case 'kapsul': return { t: 'donel', P: [...Array.from({ length: 9 }, (_, i) => [Math.cos(i / 8 * Math.PI) * (x + z) / 4, y / 4 + Math.sin(i / 8 * Math.PI) * y / 4]), ...Array.from({ length: 9 }, (_, i) => [-Math.cos(i / 8 * Math.PI) * (x + z) / 4, -y / 4 - Math.sin(i / 8 * Math.PI) * y / 4])] };
    case 'silindir': case 'yay':
      return esit ? { t: 'donel', P: dikdortgen(x / 2, y / 2) } : { t: 'dikey', P: elips(x / 2, z / 2), h: y / 2 };
    case 'koni': { const r = (x + z) / 4; return { t: 'donel', P: [[-r, -y / 2], [r, -y / 2], [0, y / 2]] }; }
    case 'rampa': return { t: 'yatay', P: [[-z / 2, -y / 2], [z / 2, -y / 2], [-z / 2, y / 2]], h: x / 2 }; // (z, y) düzlemi, x boyunca
    case 'agac': return { t: 'donel', P: dikdortgen(.26 * Math.max(x, z), .85 * y), m: [0, .85 * y, 0] };
    case 'diken': return { t: 'kutu', P: dikdortgen(x / 2, y / 2), h: z / 2, m: [0, y / 2, 0] };
    case 'cam': case 'palmiye': return { t: 'donel', P: dikdortgen(.24 * Math.max(x, z), 1.2 * y), m: [0, 1.2 * y, 0] };
    case 'kaktus': return { t: 'donel', P: dikdortgen(.34 * Math.max(x, z), .95 * y), m: [0, .95 * y, 0] };
    case 'mantar': return { t: 'donel', P: elips(.6 * Math.max(x, z), .55 * y), m: [0, .57 * y, 0] };
    case 'varil': return { t: 'donel', P: dikdortgen(.43 * Math.max(x, z), .55 * y), m: [0, .55 * y, 0] };
    case 'cit': return { t: 'kutu', P: dikdortgen(x, y / 2), h: .1 * z, m: [0, y / 2, 0] };
    case 'ev': return { t: 'kutu', P: [[-1.7 * x, -1.6 * y], [1.7 * x, -1.6 * y], [1.7 * x, .9 * y], [0, 2.6 * y], [-1.7 * x, .9 * y]], h: 1.55 * z, m: [0, 1.6 * y, 0] };
    case 'tabela': return { t: 'kutu', P: dikdortgen(.95 * x, y), h: .08 * z, m: [0, y, 0] };
    case 'isin': return { t: 'kutu', P: dikdortgen(.7 * x, y), h: .12 * z, m: [0, y, 0] };
    case 'karakter': { const k = o.kar?.boy || 1; return { t: 'top', r: .5 * k * Math.max(x, y, z), m: [0, .55 * k * y, 0] }; }
    case 'ayi': case 'dusman': return { t: 'top', r: .5 * Math.max(x, y, z), m: [0, .55 * y, 0] };
    case 'bal': case 'kalp': case 'para': case 'yildiz': case 'anahtar': return { t: 'top', r: .5 * Math.max(x, y, z) };
    case 'kayit': return { t: 'donel', P: dikdortgen(.7 * x, .9 * y), m: [0, .9 * y, 0] };
    case 'bayrak': return { t: 'donel', P: dikdortgen(.8 * x, 1.5 * y), m: [0, 1.5 * y, 0] };
    case 'model': { const b = g.userData.boy || [1, 1, 1]; return { t: 'kutu', P: dikdortgen(b[0] * x / 2, b[1] * y / 2), h: b[2] * z / 2, m: [0, b[1] * y / 2, 0] }; }
    default: return { t: 'kutu', P: dikdortgen(x / 2, y / 2), h: z / 2 };
  }
}

const v = new THREE.Vector3(), c = { d: 0, x: 0, y: 0 };
export class Carpisan {
  constructor(o, g) {
    this.o = o; this.g = g;
    this.p = new THREE.Vector3(); this.q = new THREE.Quaternion(); this.ters = new THREE.Quaternion();
    this.ep = new THREE.Vector3(); this.eq = new THREE.Quaternion(); this.olcek = new THREE.Vector3(); this.yeniO = new THREE.Vector3();
    this.g.updateWorldMatrix(true, false); this.g.matrixWorld.decompose(this.p, this.q, this.olcek);
    this.yenile(); this.guncelle(); this.guncelle();
  }
  yenile() {
    if (this.g.parent?.isScene) this.olcek.copy(this.g.scale);
    this.s = sekil(this.o, this.g, this.olcek);
    const { P = [[0, 0]], r, h = 0, m = [0, 0, 0] } = this.s;
    this.m = new THREE.Vector3(...m);
    this.yaricap = (r || Math.hypot(Math.max(...P.map(a => Math.hypot(...a))), h)) + this.m.length();
  }
  /** Düğümün yeni yerini alır; eskisini (platform taşıması için) saklar. */
  guncelle() {
    this.ep.copy(this.p); this.eq.copy(this.q);
    if (this.g.parent?.isScene) { this.p.copy(this.g.position); this.q.copy(this.g.quaternion); if (this.canli && this.olcek.distanceToSquared(this.g.scale) > 1e-6) this.yenile(); }
    else { // iç içe nesne: dünya yeri
      this.g.updateWorldMatrix(true, false); this.g.matrixWorld.decompose(this.p, this.q, this.yeniO);
      if (this.olcek.distanceToSquared(this.yeniO) > 1e-6) { this.olcek.copy(this.yeniO); this.yenile(); }
    }
    this.ters.copy(this.q).invert();
  }
  /** w noktasının yüzeye uzaklığı; n'ye dünya normalini yazar. */
  uzaklik(w, n) {
    v.copy(w).sub(this.p).applyQuaternion(this.ters).sub(this.m);
    const s = this.s;
    if (s.t === 'arazi') {
      const q = yukseklik(this.o, v.x / s.x, v.z / s.z); if (!q) return 99;
      const f = v.y - q.y * s.y; if (f < -3) return 99;
      n.set(-q.dx * s.y / s.x, 1, -q.dz * s.y / s.z).normalize(); const d = f * n.y; n.applyQuaternion(this.q); return d;
    }
    if (s.t === 'top') { const L = v.length() || 1e-6; n.copy(v).divideScalar(L).applyQuaternion(this.q); return L - s.r; }
    if (s.t === 'donel') {
      const r = Math.hypot(v.x, v.z); cokgen(s.P, r, v.y, c);
      const k = r > 1e-6 ? c.x / r : 0; n.set(v.x * k, c.y, v.z * k).normalize().applyQuaternion(this.q); return c.d;
    }
    // prizma: düzlemdeki çokgen × h
    const [a, b, e] = s.t === 'kutu' ? [v.x, v.y, v.z] : s.t === 'dikey' ? [v.x, v.z, v.y] : [v.z, v.y, v.x];
    cokgen(s.P, a, b, c);
    const de = Math.abs(e) - s.h, se = Math.sign(e) || 1;
    let na, nb, ne, d;
    if (c.d <= 0 && de <= 0) { if (c.d > de) { na = c.x; nb = c.y; ne = 0; d = c.d; } else { na = nb = 0; ne = se; d = de; } }
    else { const p = Math.max(c.d, 0), q = Math.max(de, 0); d = Math.hypot(p, q); na = c.x * p / d; nb = c.y * p / d; ne = se * q / d; }
    if (s.t === 'kutu') n.set(na, nb, ne); else if (s.t === 'dikey') n.set(na, ne, nb); else n.set(ne, nb, na);
    n.applyQuaternion(this.q);
    return d;
  }
}

export const R = .4, UST = .95; // kapsül: yarıçap ve üst kürenin merkezi
const w = new THREE.Vector3(), n = new THREE.Vector3(), gq = new THREE.Quaternion(), eskiTers = new THREE.Quaternion();

export class Govde {
  constructor(p, k = 1) { this.R = R * k; this.UST = UST * k; this.p = new THREE.Vector3(...p); this.v = new THREE.Vector3(); this.yerde = false; this.zemin = null; this.inisHizi = 0; }

  /** Üstünde durduğu platformla birlikte taşınır. */
  tasi() {
    const z = this.zemin;
    if (!this.yerde || !z) return 0;
    gq.copy(z.q).multiply(eskiTers.copy(z.eq).invert());
    this.p.sub(z.ep).applyQuaternion(gq).add(z.p);
    return 2 * Math.atan2(gq.y, gq.w);
  }

  coz(dunya) {
    let yerde = null;
    for (let tur = 0; tur < 4; tur++) {
      let degdi = false;
      for (const k of dunya) {
        if (this.p.distanceToSquared(k.p) > (k.yaricap + 2 * this.UST) ** 2) continue;
        for (const y of [this.R, this.UST]) {
          const d = this.R - k.uzaklik(w.set(this.p.x, this.p.y + y, this.p.z), n);
          if (d <= 1e-4) continue;
          degdi = true;
          if (n.y > .6 && y === this.R) { // yürünebilir eğim: yukarı it, yana kaydırma
            this.p.y += d / n.y;
            if (this.v.y <= .01) { yerde = k; if (this.v.y < 0) { this.inisHizi = Math.max(this.inisHizi, -this.v.y); this.v.y = 0; } }
          } else {
            this.p.addScaledVector(n, d);
            const hiz = this.v.dot(n);
            if (hiz < 0) this.v.addScaledVector(n, -hiz);
          }
        }
      }
      if (!degdi) break;
    }
    return yerde;
  }

  ilerle(dt, dunya, yercekimi) {
    const once = this.yerde;
    this.inisHizi = 0;
    this.v.y = Math.max(-22, this.v.y - yercekimi * dt);
    this.p.addScaledVector(this.v, dt);
    let z = this.coz(dunya);
    if (!z && once && this.v.y <= .01) { // yokuş aşağı inerken yere yapış
      const y = this.p.clone(), hv = this.v.clone();
      this.p.y -= .28;
      z = this.coz(dunya);
      if (!z) { this.p.copy(y); this.v.copy(hv); }
    }
    this.zemin = z; this.yerde = !!z;
    return this.yerde && !once;
  }
}
