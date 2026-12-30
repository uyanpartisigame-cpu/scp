// src/ -> motor.html (tek dosya: motor + editör). Kullanım: npm install && npm run build
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
const ortak = { bundle: true, minify: true, format: 'iife', target: 'chrome90', write: false, legalComments: 'none', charset: 'utf8' };
const motor = (await build({ ...ortak, entryPoints: ['src/calisma.js'], globalName: 'Motor', banner: { js: '/* three.js (MIT) - threejs.org/license */' } })).outputFiles[0].text;
const editor = (await build({ ...ortak, entryPoints: ['src/editor.js'], globalName: 'Editor', plugins: [{ name: 'three', setup(b) { // three tek kopya: motorun içindeki
  b.onResolve({ filter: /^three$/ }, () => ({ path: 'three', namespace: 'g' }));
  b.onLoad({ filter: /.*/, namespace: 'g' }, () => ({ contents: 'module.exports = window.Motor.THREE' }));
} }] })).outputFiles[0].text;
const oku = f => readFileSync('src/' + f, 'utf8');
const html = `<!DOCTYPE html>
<html lang="tr"><head><meta charset="utf-8"><title>Oyun motoru</title>
<meta name="claude:search" content="Telefonda çalışan 3D platform oyunu motoru ve sahne editörü. Nesneleri yerleştirir, davranış ve script ekler, oyunu oynatır ve tek HTML dosyası olarak dışa aktarır. Unity benzeri oyun yapma aracı.">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,interactive-widget=resizes-content">
<style>${oku('editor.css')}</style></head><body>
${oku('editor.html')}
<script id="motor">${motor}</script>
<script>${editor}</script>
</body></html>
`;
writeFileSync('motor.html', html);
console.log('motor.html', (html.length / 1024).toFixed(0) + ' KB');
