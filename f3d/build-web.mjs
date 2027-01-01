// Web kısmını derler: dist/app (editör) ve dist/game (dışa aktarılan oyun oynatıcısı)
import { build } from 'esbuild'; import { mkdirSync, writeFileSync, readFileSync, rmSync, cpSync, readdirSync } from 'node:fs';
const html = (js, css, extra) => `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover"><title>F3D</title><link rel="stylesheet" href="/${css}"></head><body><canvas id="view"></canvas>${extra}<div id="ui"></div><div id="boot">Yükleniyor</div><script src="/${js}"></script></body></html>`;
rmSync('dist', { recursive: true, force: true });
for (const [d, e] of [['app', 'editor'], ['game', 'player']]) {
  mkdirSync(`dist/${d}`, { recursive: true });
  await build({ entryPoints: [`web/src/${e}.js`], bundle: true, minify: true, format: 'iife', target: 'chrome87', outfile: `dist/${d}/${e}.js`, legalComments: 'none', define: { 'import.meta.url': '"https://f3d.invalid/"' } });
  if (d === 'app') { cpSync('web/real', 'dist/app/real', { recursive: true }); const L = []; (function f(p) { for (const e of readdirSync('web/real/' + p, { withFileTypes: true })) e.isDirectory() ? f(p + e.name + '/') : p && !p.startsWith('thumb') && L.push(p + e.name); })(''); writeFileSync('dist/app/real/files.json', JSON.stringify(L)); } // dışa aktarılan oyuna yalnızca kullandıkları eklenir
  writeFileSync(`dist/${d}/style.css`, readFileSync('web/game.css', 'utf8') + (e === 'editor' ? readFileSync('web/editor.css', 'utf8') : ''));
  writeFileSync(`dist/${d}/index.html`, html(`${e}.js`, 'style.css', e === 'editor' ? '<div id="app"></div><div id="msg" role="status"></div>' : ''));
}
