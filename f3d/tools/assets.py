# Gerçekçi görünümün dosyalarını serbest lisanslı (CC0/MIT) kaynaklardan küçültüp web/real klasörüne yazar.
# Kullanım: python3 tools/assets.py KAYNAK_KLASÖRÜ   (ara3d-data, aframe-enviropacks, fitout-assets, ez-tree paketlerinin açılmış hâli)
import sys,os,io,re,json,gzip,struct,base64,numpy as np
from PIL import Image
S=sys.argv[1]+'/';O=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../web/real/');[os.makedirs(O+d,exist_ok=True) for d in('tex','human','model')]
EP=S+'aframe-enviropacks/x/package/asset/';EZ=S+'ez/package/src/app/public/';FO=S+'fitout-assets/x/package/models/';A=S+'ara3d-data/x/package/assets/'
only=sys.argv[2:] or ['tex','human','model'];N=1024
def img(p,m='RGB',s=N): return np.asarray(Image.open(p).convert(m).resize((s,s),Image.LANCZOS),np.float32)/255
def save(a,p,q=82): Image.fromarray((np.clip(a,0,1)*255+.5).astype('u1')).save(O+p,'WEBP',quality=q,method=6)
def noise(beta,seed,s=N,lo=0):
    r=np.random.default_rng(seed);f=np.hypot(np.fft.fftfreq(s)[:,None],np.fft.fftfreq(s)[None])*s;f[0,0]=1;k=f**-beta;k[f<lo]=0;k[0,0]=0;n=np.fft.ifft2(np.fft.fft2(r.standard_normal((s,s)))*k).real;return n/n.std()
def nrm(h,k): dx=(np.roll(h,-1,1)-np.roll(h,1,1))*k;dy=(np.roll(h,-1,0)-np.roll(h,1,0))*k;l=np.sqrt(dx*dx+dy*dy+1);return -dx/l*.5+.5,dy/l*.5+.5
def glb(n):
    s=open(FO+n+'.js').read();b=base64.b64decode(re.search(r'"([^"]+)"',s).group(1));l=struct.unpack('<I',b[12:16])[0];return b,json.loads(b[20:20+l]),28+l
def fin(n):
    b,j,o=glb(n);r=[]
    for i in j['images']:
        v=j['bufferViews'][i['bufferView']];k=o+v.get('byteOffset',0);r.append(np.asarray(Image.open(io.BytesIO(b[k:k+v['byteLength']])).convert('RGB').resize((N,N),Image.LANCZOS),np.float32)/255)
    return r[0],r[1],r[2][...,1]
def pack(name,d,n,r,meta,size): # renk + (normal x, normal y, pürüz)
    save(d,f'tex/{name}.webp');save(np.dstack([n[...,0],n[...,1],r]),f'tex/{name}_n.webp',80);lin=np.where(d<=.04045,d/12.92,((d+.055)/1.055)**2.4);meta.append([name,size,[round(float(x),4) for x in lin.mean((0,1))]])
if 'tex' in only:
    M=[]; e=lambda d,c,n,r:(img(EP+d+c),img(EP+d+n),img(EP+d+r,'L')); ph=lambda k:e(k+'_2k_jpg/'+k,'_diff_2k.jpg','_nor_2k.jpg','_rough_2k.jpg'); ac=lambda d,k:e(d+'/'+k,'_Color.jpg','_Normal.jpg','_Roughness.jpg')
    gl=lambda t:(t[0],np.dstack([t[1][...,0],t[1][...,1],t[1][...,2]]),t[2])
    g=img(EZ+'grass.jpg');h=g.mean(2);x,y=nrm(h,5);pack('grass',g,np.dstack([x,y]),.92-.15*h,M,3)
    pack('forest',*ph('forrest_ground_03'),M,3)
    pack('dirt',img(EZ+'dirt_color.jpg'),img(EZ+'dirt_normal.jpg'),np.full((N,N),.95,'f4'),M,3)
    a=noise(1.6,1,lo=2)*.5+noise(.3,2,lo=60)*.25;yy,xx=np.mgrid[0:N,0:N]/N;rp=np.sin((yy*14+noise(2.2,3,lo=1)*.35)*2*np.pi)*.55;hh=a*.5+rp;x,y=nrm(hh,.9);base=np.array([.79,.68,.5])[None,None]*(1+.05*noise(.2,4,lo=90)+.05*noise(1.6,5,lo=2)+.03*rp)[...,None];pack('sand',base,np.dstack([x,y]),np.full((N,N),.93,'f4'),M,3)
    pack('rock',*ph('rock_05'),M,3);pack('snow',*ac('Snow004_2K-JPG','Snow004_2K'),M,3);pack('moss',*ph('mossy_rock'),M,3)
    sp=noise(.05,7,lo=120);sp2=noise(1.1,8,lo=8);v=.3+.055*sp+.03*sp2+.02*noise(1.8,9,lo=1);x,y=nrm(sp*.6+sp2*.4,.55);pack('asphalt',np.dstack([v,v,v*1.03]),np.dstack([x,y]),np.clip(.88-.05*sp,0,1),M,3)
    for n,k,s in [('brick','wall.brick-red',2),('brickw','wall.brick-white',2),('stone','floor.stone',2),('tile','floor.tile',2),('concrete','wall.concrete',3),('plaster','wall.plaster-white',3),('oak','floor.oak',2),('carpet','floor.carpet-wool',1.5)]: d,nn,r=fin(k);pack(n,d,nn,r,M,s)
    pack('planks',*ph('brown_planks_04'),M,2);pack('bark',*ph('bark_brown_02'),M,1.5);pack('metal',*ac('Metal009_2K-JPG','Metal009_2K'),M,2)
    R=12;C=8;v=yy*R;row=np.floor(v);f=v-row;u=xx*C+(row%2)*.5;cu=np.floor(u);w=u-cu;edge=np.minimum(w,1-w);h=(1-f)*.0+f*1.0;curve=np.sqrt(np.clip(edge*2,0,1));h=f*1.2+curve*.5;rng=np.random.default_rng(3);tone=rng.uniform(.78,1.12,(R,C+1))[row.astype(int)%R,(cu.astype(int))%C];x,y=nrm(h,12);d=np.array([.56,.25,.17])[None,None]*(tone*(1+.06*noise(1,11,lo=4))*(.45+.55*np.clip(f*9,0,1))*(.6+.4*np.clip(edge*16,0,1)))[...,None];pack('roof',d,np.dstack([x,y]),np.full((N,N),.8,'f4'),M,2.4)
    json.dump(M,open(O+'tex/index.json','w'));print('doku',len(M))
if 'human' in only:
    def load(f):
        b=gzip.open(A+f).read();n=struct.unpack('<I',b[4:8])[0];h=json.loads(b[8:8+n]);o=8+n;o+=(-o)%4;T={'Uint32Array':'<u4','Float32Array':'<f4','Uint8Array':'u1','Uint16Array':'<u2'};return h['meta'],{a['name']:np.frombuffer(b,T[a['type']],a['length'],o+a['offset']) for a in h['arrays']}
    def write(p,meta,arr):
        H=[];B=b''
        for k,v in arr.items():
            v=np.ascontiguousarray(v);B+=b'\0'*((-len(B))%4);H.append([k,{'f':'f','u':'u','i':'i'}[v.dtype.kind]+str(v.dtype.itemsize),len(B),int(v.size)]);B+=v.tobytes()
        j=json.dumps([meta,H],separators=(',',':')).encode();j+=b' '*((-len(j))%4);open(O+p,'wb').write(struct.pack('<I',len(j))+j+B)
    m,a=load('base.pack');t,ta=load('targets.pack');T=t['targets'];P0=a['positions'].reshape(-1,3).astype('f8');cat=json.load(open(A+'catalog.json'));ix=ta['idx']
    def dec(l,h): return ((l.astype('u2')|(h.astype('u2')<<8)).astype('i2')).astype('f8')
    X=np.stack([dec(ta[c+'lo'],ta[c+'hi']) for c in 'xyz'],1)
    def tgt(n):
        o,l,s=T['macrodetails/'+n];r=np.zeros_like(P0);i=ix[o:o+l];r[i]=X[o:o+l]*s;return r
    def body(g,age='young',mus='average',wei='average',race='caucasian'):
        q=f'{g}-{age}-{mus}muscle-{wei}weight';p=P0+tgt(f'{race}-{g}-{age}')+tgt('universal-'+q);k=f'proportions/{q}-idealproportions'
        return p+(tgt(k)*.75 if 'macrodetails/'+k in T else 0)
    BD={};G={'m':'male','f':'female'}
    for s,g in G.items():
        b=body(g);BD[s]=b
        for k,kw in {'mus':dict(mus='max'),'fat':dict(wei='max'),'old':dict(age='old'),'afr':dict(race='african'),'asi':dict(race='asian')}.items(): BD[s+'_'+k]=body(g,**kw)-b
        for k,n in (('tall','max'),('short','min')): BD[s+'_'+k]=tgt(f'height/{g}-young-averagemuscle-averageweight-{n}height')
    # kemikleri sadeleştir
    keep=['root','spine05','spine03','spine01','neck01','head']+[x+s for s in('.L','.R') for x in('clavicle','upperarm01','lowerarm01','wrist','finger1-1','finger1-2','finger2-1','finger2-2','finger4-1','finger4-2','upperleg01','lowerleg01','foot','toe1-1')]
    par={b['name']:b['parent'] for b in m['bones']};alias={}
    for s in('.L','.R'):
        for i in range(2,6): alias[f'metacarpal{i-1}{s}']='wrist'+s
        for i in(3,):
            for k,d in((1,1),(2,2),(3,2)): alias[f'finger{i}-{k}{s}']=f'finger2-{d}{s}'
        for k,d in((1,1),(2,2),(3,2)): alias[f'finger5-{k}{s}']=f'finger4-{d}{s}'
        for i in range(2,6):
            for k in(1,2,3): alias[f'toe{i}-{k}{s}']='toe1-1'+s
    def kb(n):
        while n not in keep:
            if n in alias: n=alias[n]
            elif n is None or par.get(n) is None: return 'root'
            else: n=par[n]
        return n
    bn=[b['name'] for b in m['bones']];mp=np.array([keep.index(kb(n)) for n in bn]);NV=len(P0);W=np.zeros((NV,len(keep)));o=a['wOff'];vi=np.repeat(np.arange(NV),np.diff(o));np.add.at(W,(vi,mp[a['wBone']]),a['wVal'])
    W[W.sum(1)==0,0]=1
    def top(w): i=np.argsort(-w,1)[:,:4];v=np.take_along_axis(w,i,1);v/=v.sum(1,keepdims=True)+1e-9;q=np.round(v*255).astype(int);q[:,0]+=255-q.sum(1);return i.astype('u1'),q.astype('u1')
    def parent(n):
        p=par[n]
        while p is not None and kb(p)==n: p=par[p]
        return -1 if p is None or n=='root' else keep.index(kb(p))
    jn=m['joints'];hd={b['name']:b['head'] for b in m['bones']};tl={b['name']:b['tail'] for b in m['bones']};joints=[jn[hd[n]] for n in keep];tails=[jn[tl[n]] for n in keep]
    i4,w4=top(W[:13380]);F=a['faceVerts'].reshape(-1,4);U=a['faceUVs'].reshape(-1,4);jv=sorted({v for l in joints+tails for v in l})
    ar={'pos':BD['m'].astype('f4').ravel(),'bi':i4.ravel(),'bw':w4.ravel(),'fv':F.astype('u2').ravel(),'fu':U.astype('u2').ravel(),'uv':a['uvs'].astype('f4')}
    ar['f']=(BD['f']-BD['m']).astype('f4').ravel()
    SC=8000;ar['f']=np.round((BD['f']-BD['m'])*SC).astype('i2').ravel()
    for k,v in BD.items():
        if '_' in k: ar[k]=np.clip(np.round(v*SC),-32767,32767).astype('i2').ravel()
    write('human/body.bin',{'bones':keep,'parent':[parent(n) for n in keep],'joints':joints,'tails':tails,'scale':SC},ar)
    def proxy(c,f):
        mm,x=load(c);r=x['refs'].reshape(-1,3);w=x['weights'].reshape(-1,3);pw=(W[r]*w[...,None]).sum(1);pw=np.clip(pw,0,None);i,q=top(pw);bm=np.zeros(13380,'u1');d=x['deleteVerts'];bm[d[d<13380]]=1
        assert (x['faceSizes']==4).all() or len(x['faceVerts'])%4==0 or 1
        fs=x['faceSizes'];fv=x['faceVerts'];fu=x['faceUVs'];Q=[];UQ=[];k=0
        if len(fv)==4*len(fs): Q=fv.reshape(-1,4);UQ=fu.reshape(-1,4)
        else:
            for s in fs: 
                v=list(fv[k:k+s]);u=list(fu[k:k+s]);k+=s;Q.append((v+[v[-1]])[:4]);UQ.append((u+[u[-1]])[:4])
            Q=np.array(Q);UQ=np.array(UQ)
        write(f,{'scale':mm['scale'],'z':mm['zDepth']},{'refs':r.astype('u2').ravel(),'w':w.astype('f4').ravel(),'o':x['offsets'].astype('f4'),'bi':i.ravel(),'bw':q.ravel(),'fv':Q.astype('u2').ravel(),'fu':UQ.astype('u2').ravel(),'uv':x['uvs'].astype('f4'),'hide':np.packbits(bm)})
    def tex(src,dst,s,q=82): 
        im=Image.open(A+'textures/'+src);im=im.convert('RGBA' if 'A' in im.getbands() or 'transparency' in im.info else 'RGB')
        if im.mode=='RGBA': # saydam yerlerin rengi kenara sızmasın
            x=np.asarray(im,'f4')/255;al=x[...,3:];mean=(x[...,:3]*al**4).sum((0,1))/((al**4).sum()+1e-6);r=lambda c:np.asarray(Image.fromarray(c).resize((s,s),Image.BILINEAR));w=(al**2)[...,0];ra=r(w);cc=np.dstack([r(x[...,c]*w)/(ra+1e-4) for c in range(3)]);k=np.clip(ra*6,0,1)[...,None];cc=cc*k+mean*(1-k);im=Image.fromarray((np.clip(np.dstack([cc,r(x[...,3])]),0,1)*255).astype('u1'),'RGBA')
        else: im=im.resize((s,s),Image.LANCZOS)
        im.save(O+'human/'+dst,'WEBP',quality=q,method=6,alpha_quality=90)
    idx={'outfit':[],'hair':[],'shoes':[],'skin':[],'hat':[]};by=lambda k,i:next(x for x in cat[k] if x['id']==i)
    def item(kind,sec,i,name,g,pre,s):
        c=by(sec,i);mt=c['material'];n=len(idx[kind]);f=f'{kind}{n}';proxy(c['file'],f'human/{f}.bin');tex(mt['diffuse'],f+'.webp',s);nm=mt.get('normal')
        if nm: tex(nm,f+'_n.webp',512,78)
        idx[kind].append([name,g,1 if nm else 0,mt['roughness']])
    for i,n,g in [('male_casualsuit01','Gömlek ve pantolon','m'),('male_casualsuit02','Tişört ve kot','m'),('male_casualsuit03','Kapüşonlu','m'),('male_casualsuit04','Günlük kıyafet','m'),('male_casualsuit05','Mont ve kot','m'),('male_casualsuit06','Kazak ve pantolon','m'),('male_elegantsuit01','Takım elbise','m'),('male_worksuit01','İş tulumu','m'),('female_casualsuit01','Günlük kıyafet','f'),('female_casualsuit02','Bluz ve kot','f'),('female_elegantsuit01','Şık kıyafet','f'),('female_sportsuit01','Spor kıyafet','f'),('toigo_female_double-breasted_suit','Ceketli takım','f'),('mindfront_kimono','Kimono','f'),('wdg_mycenaean_tunic','Antik tunik','m')]: item('outfit','outfits',i,n,g,'outfit',1024)
    for i,n,g in [('short01','Kısa dağınık','m'),('short02','Kısa düz','m'),('short03','Çok kısa','m'),('short04','Tıraşlı','m'),('culturalibre_hair_02','Yana taralı','m'),('afro01','Afro','m'),('bob01','Küt dalgalı','f'),('bob02','Küt düz','f'),('long01','Uzun','f'),('ponytail01','At kuyruğu','f'),('braid01','Örgülü','f'),('rehmanpolanski_hair_bun_brown','Topuz','f')]: item('hair','hair',i,n,g,'hair',512)
    for i,n in [('shoes01','Bot'),('shoes02','Spor ayakkabı'),('shoes04','Deri ayakkabı'),('shoes05','Günlük ayakkabı')]: item('shoes','shoes',i,n,'a','shoes',512)
    item('hat','hats','fedora01','Fötr şapka','a','hat',512)
    for i,n,g in [('young_caucasian_male','Açık','m'),('young_caucasian_male2','Buğday','m'),('young_asian_male','Asyalı','m'),('young_african_male','Koyu','m'),('old_caucasian_male','Yaşlı','m'),('young_caucasian_female','Açık','f'),('young_caucasian_female2','Buğday','f'),('young_asian_female','Asyalı','f'),('young_african_female','Koyu','f'),('old_caucasian_female','Yaşlı','f')]: tex(by('skins',i)['material']['diffuse'],f"skin{len(idx['skin'])}.webp",1024,86);idx['skin'].append([n,g])
    proxy(cat['eyeMesh'],'human/eyes.bin')
    for k,i in enumerate(('brown','blue','green','darkbrown','grey')): tex(by('eyes',i)['material']['diffuse'],f'eye{k}.webp',256)
    for k,i in (('brow','eyebrow001'),('lash','eyelashes01')): c=by('eyebrows' if k=='brow' else 'eyelashes',i);proxy(c['file'],f'human/{k}.bin');tex(c['material']['diffuse'],k+'.webp',256)
    json.dump(idx,open(O+'human/index.json','w'),ensure_ascii=False,separators=(',',':'));print('insan',{k:len(v) for k,v in idx.items()})
if 'model' in only:
    TR={'art.frame-landscape':'Tablo','art.frame-portrait':'Dik tablo','bench.painted':'Bank','cabinet.wood-modern':'Ahşap dolap','chair.arm-classic':'Klasik koltuk','chair.arm-modern':'Modern koltuk','chair.dining':'Sandalye','chair.lounge-midcentury':'Dinlenme koltuğu','chair.shell-stacking':'Plastik sandalye','decor.books':'Kitaplar','decor.vase-brass':'Pirinç vazo','decor.vase-ceramic':'Seramik vazo','decor.vase-tall':'Uzun vazo','light.pendant-industrial':'Sarkıt lamba','light.pendant-modern':'Modern sarkıt','ottoman.round':'Puf','outdoor.table-set':'Bahçe masası','plant.floor-02':'Salon bitkisi','plant.floor-tall':'Büyük bitki','plant.table':'Saksı çiçeği','planter.box-long':'Uzun saksı','planter.box-low':'Alçak saksı','shelf.display-oak':'Meşe raf','shelf.steel-frame':'Çelik raf','shelf.steel-modern':'Modern raf','sofa.three-seat':'Üçlü kanepe','sofa.two-seat':'İkili kanepe','stool.bar-metal':'Bar taburesi','table.cafe-round':'Yuvarlak masa','table.coffee-industrial':'Sehpa','table.coffee-rect':'Dikdörtgen sehpa','table.side-tall':'Yüksek sehpa'}
    L=json.load(open(S+'fitout-assets/x/package/library.json'))['assets'];R=[]
    for k,n in TR.items():
        lite=L[k]['tris']>7000 or L[k]['files']['full']['bytes']>520000; b,_,_=glb(k+('-lite' if lite else ''));f=k.replace('.','_').replace('-','_');open(O+f'model/{f}.glb','wb').write(b);R.append([f,n,L[k]['dims'],L[k]['license']['source']])
    for i in(1,2,3): open(O+f'model/rock{i}.glb','wb').write(open(EZ+f'rock{i}.glb','rb').read());R.append([f'rock{i}',f'Gerçek kaya {i}',None,'ez-tree (MIT)'])
    json.dump(R,open(O+'model/index.json','w'),ensure_ascii=False,separators=(',',':'));print('model',len(R))
if 'tree' in only:
    os.makedirs(O+'tree',exist_ok=True);T=S+'ez/package/src/lib/assets/'
    def leaf(im,p,s=512):
        x=np.asarray(im.convert('RGBA'),'f4')/255;al=x[...,3:];mean=(x[...,:3]*al**4).sum((0,1))/((al**4).sum()+1e-6);r=lambda c:np.asarray(Image.fromarray(c).resize((s,s),Image.BOX));w=(al**2)[...,0];ra=r(w);cc=np.dstack([r(x[...,c]*w)/(ra+1e-4) for c in range(3)]);k=np.clip(ra*6,0,1)[...,None];Image.fromarray((np.clip(np.dstack([cc*k+mean*(1-k),r(x[...,3])]),0,1)*255).astype('u1'),'RGBA').save(O+p,'WEBP',quality=84,method=6)
    for k in('ash','aspen','oak','pine'): leaf(Image.open(T+f'leaves/{k}_color.png'),f'tree/leaf_{k}.webp')
    for k in('birch','oak','pine','willow'): save(img(T+f'bark/{k}_color_1k.jpg',s=512),f'tree/bark_{k}.webp');save(img(T+f'bark/{k}_normal_1k.jpg',s=512),f'tree/bark_{k}_n.webp',78)
    # palmiye yaprağı: ortada damar, iki yana ince dilimler
    s=512;yy,xx=np.mgrid[0:s,0:s]/s;r=np.random.default_rng(5);u=np.abs(xx-.5)*2;t=yy+u*.16;n=46;k=np.floor(t*n);f=t*n-k;L=.97-.12*r.random(n+20)[k.astype(int)];w=np.clip((1-(u/L)**2),0,1);a=(np.abs(f-.5)<.47*w**.6)&(u<L*np.clip(np.minimum(yy*9+.35,(1-yy)*3.5),0,1));a=a|(u<.03);sh=.75+.35*r.random(n+20)[k.astype(int)]-.25*np.abs(f-.5);c=np.dstack([.27*sh,.42*sh,.13*sh]);c[u<.03]=[.5,.5,.26];leaf(Image.fromarray((np.clip(np.dstack([c,a]),0,1)*255).astype('u1'),'RGBA'),'tree/leaf_palm.webp')
