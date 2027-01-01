// Gerçekçi görünüm dosyalarının adresi. Bilgisayar paketinde dosyalar sayfanın içindedir.
export const realUrl = f => window.F3D_REAL ? window.F3D_REAL[f] || '' : '/real/' + f;
const J = new Map(); export const realJson = f => { let p = J.get(f); if (!p) J.set(f, p = fetch(realUrl(f)).then(r => r.json())); return p; };
