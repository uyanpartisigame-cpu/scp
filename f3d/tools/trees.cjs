// Gerçekçi ağaçları ez-tree (MIT) ile üretip üç ayrıntı seviyesinde web/real/tree klasörüne yazar. Kullanım: node tools/trees.cjs EZ_TREE_PAKETİ GEÇİCİ_KLASÖR
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), [, , EZ, TMP] = process.argv, OUT = path.join(__dirname, '../web/real/tree/');
const src = `import * as THREE from 'three';import {Tree,TreePreset} from '${EZ}/build/ez-tree.es.js';
const K={oak:['Oak Medium',9,1],oakbig:['Oak Large',15,1],ash:['Ash Medium',10,1],aspen:['Aspen Medium',11,1],pine:['Pine Medium',11,1],pinebig:['Pine Large',19,1],bush1:['Bush 1',1.7,1],bush2:['Bush 2',2.1,1],bush3:['Bush 3',1.4,1]};
window.names=()=>Object.keys(TreePreset);
window.bake=(id,lod)=>{const [pr,H]=K[id],t=new Tree();t.options.copy(TreePreset[pr]);const b=t.options.branch,lf=t.options.leaves,bush=id.startsWith('bush'),pine=id.startsWith('pine');
b.segments=lod===0?{0:pine?8:9,1:5,2:3,3:3}:lod===1?{0:5,1:3,2:3,3:3}:{0:4,1:3,2:3,3:3};if(lod){for(const k in b.sections)b.sections[k]=Math.max(k==0?(lod>1?3:5):1,Math.round(b.sections[k]/(lod>1?4:2)))}
t.generate();const br=t.branchesMesh.geometry,le=t.leavesMesh.geometry,bx=new THREE.Box3().setFromBufferAttribute(br.attributes.position).union(new THREE.Box3().setFromBufferAttribute(le.attributes.position)),s=H/bx.max.y;
let I=Array.from(br.index.array);const P=br.attributes.position.array,U=br.attributes.uv.array,N=br.attributes.normal.array;
const LP=le.attributes.position.array,LU=le.attributes.uv.array,nq=LP.length/12;const keepN={0:bush?420:pine?900:1150,1:bush?110:pine?230:270,2:bush?34:60}[lod],st=Math.max(1,nq/keepN),gr=Math.min(lod===2?3.4:lod===1?2:1.35,Math.pow(st,.5)*(lod?1:.9)),p=[],u=[];
for(let f=0;f<nq;f+=st){const q=(f|0)*12;let c=[0,0,0];for(let i=0;i<4;i++)for(let k=0;k<3;k++)c[k]+=LP[q+i*3+k]/4;for(let i=0;i<4;i++){for(let k=0;k<3;k++)p.push((c[k]+(LP[q+i*3+k]-c[k])*Math.max(1,gr))*s);u.push(LU[(f|0)*8+i*2],LU[(f|0)*8+i*2+1])}}
if(lod===2){/* yalnız gövde kalın kısmı */const q=[];for(let i=0;i<I.length;i+=3){const r=Math.max(...[0,1,2].map(j=>{const v=I[i+j]*3;return Math.hypot(P[v],P[v+2])*s}));if(r<H*.1)q.push(I[i],I[i+1],I[i+2])}I=q.slice(0,540)}
if(lod<2)I=I.slice(0,3*(bush?[1300,380]:[5200,1300])[lod]);const map=new Map(),VP=[],VN=[],VU=[],J=I.map(i=>{let k=map.get(i);if(k==null){map.set(i,k=map.size);VP.push(P[i*3]*s,P[i*3+1]*s,P[i*3+2]*s);VN.push(N[i*3],N[i*3+1],N[i*3+2]);VU.push(U[i*2],U[i*2+1])}return k});
return{H,nq,P:VP,N:VN,U:VU,I:J,LP:p,LU:u,bark:t.options.bark.type,leaf:lf.type,tint:lf.tint,bt:t.options.bark.tint,ts:t.options.bark.textureScale,tri:[J.length/3,p.length/6]}}`;
(async () => {
  const { buildSync } = require('esbuild'); fs.writeFileSync(TMP + '/tb.js', src); buildSync({ entryPoints: [TMP + '/tb.js'], bundle: true, outfile: TMP + '/tb-b.js', nodePaths: [path.join(__dirname, '../node_modules')], logLevel: 'error' });
  const b = await chromium.launch(), p = await b.newPage(); p.on('pageerror', e => console.log(e.message)); await p.setContent('<body></body>'); await p.addScriptTag({ path: TMP + '/tb-b.js' }); const IX = {};
  for (const id of ['oak', 'oakbig', 'ash', 'aspen', 'pine', 'pinebig', 'bush1', 'bush2', 'bush3']) {
    const L = []; for (let l = 0; l < 3; l++) L.push(await p.evaluate(([a, c]) => bake(a, c), [id, l])); const o = L[0], parts = [], head = []; let off = 0; const put = a => { const B = Buffer.from(a.buffer); parts.push(B); head.push([off, a.length]); off += B.length; if (off % 4) { const z = 4 - off % 4; parts.push(Buffer.alloc(z)); off += z; } };
    const q = a => Int16Array.from(a, v => Math.max(-32767, Math.min(32767, Math.round(v * 1000)))); for (const x of L) { put(q(x.P)); put(Int8Array.from(x.N, v => Math.round(v * 127))); put(Float32Array.from(x.U)); put(Uint16Array.from(x.I)); put(q(x.LP)); put(Uint8Array.from(x.LU, v => Math.round(v * 255))); }
    fs.writeFileSync(OUT + id + '.bin', Buffer.concat(parts)); IX[id] = { h: o.H, bark: o.bark, leaf: o.leaf, tint: o.tint, bt: o.bt, ts: [o.ts.x, o.ts.y], a: head }; console.log(id, o.nq, L.map(x => x.tri.join('+')).join(' | '), off >> 10, 'KB');
  }
  fs.writeFileSync(OUT + 'index.json', JSON.stringify(IX)); await b.close();
})();
