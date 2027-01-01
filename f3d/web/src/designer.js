// Karakter tasarlama ekranı: parçaları resimlerinden seç, renklerini değiştir, karakter önizlemede canlanır.
import * as THREE from 'three';
import { PARTS, COLORS, HEROES, LOOK, randomLook } from './hero.js';
import { makeRig, animateRig } from './models.js';
import { icon } from './icons.js';
const el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };
const KEY = 'f3d:chars', esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
export const myChars = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
export const keepChars = l => keep(l); const keep = l => { try { localStorage.setItem(KEY, JSON.stringify(l.slice(0, 60))); return true; } catch { return false; } };
const SW = ['#f0c49c', '#e0a878', '#a8683a', '#6b4226', '#ee7f2d', '#ffd34d', '#7dba48', '#3f8a55', '#3fc6e8', '#4f7fc4', '#7a5ae0', '#b28cff', '#ff8fb8', '#e2483d', '#ffffff', '#b9c3d1', '#6d7385', '#22252c'];
const same = (a, b) => JSON.stringify({ ...LOOK, ...a }) === JSON.stringify({ ...LOOK, ...b });

// ui: { modal, pic, toast, ask, confirm }
export function designer({ look, name, stage, ui, done, label = 'Kullan' }) {
  let L = { ...LOOK, ...look }, nm = name || 'Karakterim', tab = 'ready', raf, rig, t0 = 0, turn = .35, act = 'idle', actT = 0, job = 0;
  const w = el('div', 'chr'), left = el('div', 'chrp'), cv = el('canvas'), right = el('div', 'chrr'), nav = el('div', 'chips'), body = el('div', 'chrb'); right.append(nav, body); w.append(left, right);
  const nameI = el('input'); nameI.value = nm; nameI.maxLength = 24; nameI.setAttribute('aria-label', 'Karakterin adı'); nameI.oninput = () => nm = nameI.value; const bt = el('div', 'chra'); left.append(cv, nameI, bt);
  for (const [i, l, f] of [['spark', 'Rastgele', () => { L = randomLook(); change(); draw(); }], ['play', 'Hareket', () => { const A = ['run', 'jump', 'swim', 'float', 'idle']; act = A[(A.indexOf(act) + 1) % A.length]; }], ['heart', 'Sakla', () => { const l = myChars().filter(c => c.name !== (nm.trim() || 'Karakterim')); l.unshift({ name: nm.trim() || 'Karakterim', look: L }); ui.toast(keep(l) ? 'Karakterlerim listesine eklendi. Bütün oyunlarında kullanabilirsin' : 'Saklanamadı'); if (tab === 'ready') draw(); }]]) { const b = el('button', '', `${icon(i, 18)}<small>${l}</small>`); b.onclick = f; bt.append(b); }
  // önizleme: küçük resimlerle aynı çizici, ayrı bir WebGL bağlamı açılmaz
  const W = 300, H = 330, st = stage(), g2 = cv.getContext('2d'), root = new THREE.Group(); cv.width = W; cv.height = H; const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .75 });
  const clear = r => { r?.traverse(m => m.geometry?.dispose()); r?.removeFromParent(); };
  function change() { clear(rig); rig = makeRig('hero', '', mat, L); root.add(rig); }
  function frame(t) {
    raf = requestAnimationFrame(frame); if (t - t0 < 30) return; const dt = Math.min(.1, (t - t0) / 1000); t0 = t; actT += dt; if (!drag) turn += dt * .35;
    animateRig(rig, 'hero', act === 'jump' ? (actT % 1.2 < .6 ? 'jump' : 'fall') : act, actT, .8, 0); rig.rotation.set(act === 'swim' ? 1.2 : 0, 0, 0); rig.position.set(0, act === 'jump' ? Math.abs(Math.sin(actT * 2.6)) * .3 : act === 'swim' ? .7 : 0, act === 'swim' ? -.7 : 0); root.rotation.y = turn;
    st.root.clear(); st.root.add(root); const c = st.camera; c.fov = 30; c.aspect = W / H; c.near = .1; c.far = 50; c.position.set(0, 1.35, 5.1); c.lookAt(0, .98, 0); c.updateProjectionMatrix(); st.r.setSize(W / 2, H / 2, false); st.skyU.sunD.value.set(.5, .7, .6); st.focus.set(0, 0, 0); st.render(0); g2.clearRect(0, 0, W, H); g2.drawImage(st.r.domElement, 0, 0, W, H); st.r.setSize(72, 72, false); st.root.clear();
  }
  let drag = null; cv.onpointerdown = e => { drag = e.clientX; cv.setPointerCapture(e.pointerId); }; cv.onpointermove = e => { if (drag != null) { turn += (e.clientX - drag) * .012; drag = e.clientX; } }; cv.onpointerup = cv.onpointercancel = () => drag = null;
  const lazy = q => { const id = ++job; const step = () => { if (id !== job || !w.isConnected) return; const a = performance.now(); while (q.length && performance.now() - a < 14) { const [im, f] = q.shift(); im.src = f(); } if (q.length) setTimeout(step, 16); }; setTimeout(step, 30); };
  function draw(keepScroll) {
    const top = keepScroll ? body.scrollTop : 0; nav.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.k === tab)); body.innerHTML = ''; const q = [], grid = el('div', 'grid'), tile = (lk, n, on, f, del) => { const b = el('button', on ? 'on' : '', `<img alt=""><span>${esc(n)}</span>`); q.push([b.firstChild, () => ui.pic('hero', '', lk)]); b.onclick = f; if (del) { const x = el('i', 'x', icon('trash', 15)); x.onclick = e => { e.stopPropagation(); del(); }; b.append(x); } return b; };
    if (tab === 'ready') { const mine = myChars().filter(c => !c.look?.g); if (mine.length) { body.append(el('h3', '', 'Karakterlerim')); const m = el('div', 'grid'); mine.forEach(c => m.append(tile(c.look, c.name, same(c.look, L), () => { L = { ...LOOK, ...c.look }; nameI.value = nm = c.name; change(); draw(true); }, () => ui.confirm('Karakteri sil', `"${c.name}" listeden silinecek. Oyunlarındaki kopyaları kalır.`, 'Sil', () => { keep(myChars().filter(y => y.name !== c.name)); draw(true); })))); body.append(m, el('h3', '', 'Hazır karakterler')); } for (const [n, k] of Object.values(HEROES)) grid.append(tile(k, n, same(k, L), () => { L = { ...LOOK, ...k }; nameI.value = nm = n; change(); draw(true); })); body.append(grid); }
    else if (tab === 'color') { for (const [k, n] of COLORS) { const r = el('div', 'crow', `<b>${n}</b>`), s = el('div', 'sw'); SW.forEach(c => { const b = el('button', L[k] === c ? 'on' : ''); b.style.background = c; b.setAttribute('aria-label', c); b.onclick = () => { L[k] = c; change(); draw(true); }; s.append(b); }); const i = el('input'); i.type = 'color'; i.value = L[k] || L.skin; i.setAttribute('aria-label', n + ' için başka renk'); i.oninput = () => { L[k] = i.value; change(); }; s.append(i); r.append(s); body.append(r); } }
    else if (tab === 'size') for (const [k, n, a, b] of [['head', 'Kafa', .75, 1.4], ['wide', 'Genişlik', .75, 1.4], ['tall', 'Boy', .75, 1.35]]) { const r = el('label', 'f', `<span>${n}</span>`), i = el('input'); i.type = 'range'; i.min = a; i.max = b; i.step = .01; i.value = L[k]; i.oninput = () => { L[k] = +i.value; change(); }; r.append(i); body.append(r); }
    else { const [, O] = PARTS[tab]; for (const [k, n] of Object.entries(O)) grid.append(tile({ ...L, [tab]: k }, n, L[tab] === k, () => { L[tab] = k; if (tab === 'hat' && k !== 'none' && L.skinHood) delete L.skinHood; change(); grid.querySelectorAll('.on').forEach(x => x.classList.remove('on')); grid.children[Object.keys(O).indexOf(k)].classList.add('on'); })); body.append(grid); }
    body.scrollTop = top; lazy(q);
  }
  for (const [k, n] of [['ready', 'Hazır'], ['color', 'Renkler'], ['size', 'Beden'], ...Object.entries(PARTS).map(([k, [n]]) => [k, n])]) { const b = el('button', '', n); b.dataset.k = k; b.onclick = () => { tab = k; draw(); }; nav.append(b); }
  ui.modal('Karakterini tasarla', w, { cls: 'chrm', btns: [['Vazgeç'], [label, () => done({ ...L }, nm.trim() || 'Karakterim'), 'pri']], onClose: () => { cancelAnimationFrame(raf); job++; clear(rig); mat.dispose(); st.root.clear(); st.r.setSize(72, 72, false); } });
  change(); draw(); raf = requestAnimationFrame(frame);
}
