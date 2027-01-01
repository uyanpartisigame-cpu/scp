// Android köprüsü. Köprü yoksa (tarayıcıda deneme) tarayıcı deposu kullanılır.
const A = window.F3DHost; const wait = {}; let n = 0;
window.__f3d = (id, ok, val) => { const w = wait[id]; if (!w) return; if (w.prog && ok === 'p') return w.prog(val); delete wait[id]; ok === true ? w.y(val) : w.n(new Error(val || 'İptal edildi')); };
const call = (f, prog) => new Promise((y, no) => { const id = 'c' + ++n; wait[id] = { y, n: no, prog }; f(id); });
const blobs = {}; const LS = k => JSON.parse(localStorage.getItem(k) || 'null');
export const native = !!A;
export const host = A ? {
  list: () => JSON.parse(A.list()), load: id => JSON.parse(A.load(id)), save: (id, name, j) => A.save(id, name, j), thumb: (id, b64) => A.thumb(id, b64), del: id => A.remove(id),
  url: (id, f) => id ? `/p/${encodeURIComponent(id)}/${encodeURIComponent(f)}` : `/game/${encodeURIComponent(f)}`, delFile: (id, f) => A.removeFile(id, f),
  pick: (id, kind) => call(c => A.pick(c, id, kind)).then(JSON.parse), exportZip: id => call(c => A.exportZip(c, id)), exportPc: (id, files = []) => call(c => A.exportPc(c, id, files.join('\n'))).then(JSON.parse), keep: f => call(c => A.keep(c, f)), playWeb: id => A.playWeb(id), opened: () => JSON.parse(A.opened()), importZip: () => call(c => A.importZip(c)), buildApk: (id, name, icon, files, prog) => call(c => A.buildApk(c, id, name, icon, files.join('\n')), prog).then(JSON.parse),
  install: f => A.install(f), share: f => A.share(f), vibrate: ms => { try { A.vibrate(ms); } catch { } }, exit: () => A.exit(),
} : {
  list: () => LS('f3d:list') || [], load: id => LS('f3d:p:' + id), save(id, name, j) { localStorage.setItem('f3d:p:' + id, j); const l = this.list().filter(p => p.id !== id); l.unshift({ id, name, time: Date.now(), thumb: localStorage.getItem('f3d:t:' + id) || '' }); localStorage.setItem('f3d:list', JSON.stringify(l)); return true; },
  thumb(id, b) { localStorage.setItem('f3d:t:' + id, 'data:image/jpeg;base64,' + b); }, del(id) { localStorage.removeItem('f3d:p:' + id); localStorage.setItem('f3d:list', JSON.stringify(this.list().filter(p => p.id !== id))); }, url: (id, f) => blobs[f] || '/game/' + f, delFile() { },
  pick: (id, kind) => new Promise(y => { const i = document.createElement('input'); i.type = 'file'; i.accept = { model: '.glb', image: 'image/*', audio: 'audio/*' }[kind]; i.onchange = () => { const f = i.files[0]; blobs[f.name] = URL.createObjectURL(f); y({ name: f.name }); }; i.click(); }),
  exportZip: async () => { throw new Error('Bu özellik Android uygulamasında çalışır'); }, importZip: async () => { throw new Error('Bu özellik Android uygulamasında çalışır'); }, exportPc: async () => { throw new Error('Bu özellik Android uygulamasında çalışır'); }, keep: async () => { }, playWeb() { }, buildApk: async () => { throw new Error('APK yapma Android uygulamasında çalışır'); }, install() { }, share() { }, vibrate: ms => navigator.vibrate?.(ms), exit() { },
};
