# Reads the CC0 MakeHuman data packed by ara3d-data (gzip, 'MHP1', JSON header, raw arrays) and the upstream .target files.
import gzip,json,struct,os,numpy as np
DL='work/dl/'
X=DL+'npm/ara3d-data/x/package/assets/'; T=DL+'mh/r/makehuman/data/targets/'; DEB=DL+'deb/x/usr/share/makehuman/data/'
DT={'Uint32Array':'<u4','Float32Array':'<f4','Uint8Array':'u1','Uint16Array':'<u2','Int16Array':'<i2','Int32Array':'<i4','Int8Array':'i1'}
def pack(f):
    b=gzip.decompress(open(f,'rb').read()); n=struct.unpack('<I',b[4:8])[0]; h=json.loads(b[8:8+n]); o=8+n; r={}
    for a in h['arrays']: r[a['name']]=np.frombuffer(b,DT[a['type']],a['length'],o+a['offset'])
    return h['meta'],r
_c={}
def target(n):
    if n not in _c:
        I=[];D=[]
        for l in open(T+n+'.target',encoding='utf8',errors='ignore'):
            s=l.split()
            if len(s)==4 and s[0][0]!='#': I.append(int(s[0])); D.append([float(x) for x in s[1:]])
        _c[n]=(np.array(I,int),np.array(D,float).reshape(-1,3))
    return _c[n]
def quads(sizes,v,t):
    o=0;Q=[];U=[]
    v=v.reshape(-1,4) if len(v)==4*len(sizes) else None; t=t.reshape(-1,4)
    return v.astype(int),t.astype(int),sizes
