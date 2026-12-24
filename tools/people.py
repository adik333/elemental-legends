# Builds assets/people.bin: heads, hands, eyes, brows, lashes and hair from CC0 MakeHuman data, moved onto the game's bind skeleton.
from mh import *; import sys
SC=.108; NECK=np.array([0,1.5003,-.0268])
META,BA=pack(X+'base.pack'); BASE=BA['positions'].reshape(-1,3).astype(float); BF=BA['faceVerts'].reshape(-1,4).astype(int); BU=BA['faceUVs'].reshape(-1,4).astype(int); UV=BA['uvs'].reshape(-1,2).astype(float); JN=META['joints']; BN=[b['name'] for b in META['bones']]
joint=lambda V,n:V[JN[n]].mean(0)
def mix(L):
    V=BASE.copy()
    for n,k in L:
        if abs(k)>1e-4: i,d=target(n); V[i]+=d*k
    return V
def macro(male=1,old=0,asian=.5,african=0,muscle=.6,weight=.45):
    cau=max(0,1-asian-african); L=[]; mu={'maxmuscle':max(0,muscle*2-1),'averagemuscle':1-abs(muscle*2-1),'minmuscle':max(0,1-muscle*2)}; we={'maxweight':max(0,weight*2-1),'averageweight':1-abs(weight*2-1),'minweight':max(0,1-weight*2)}
    for g,gk in(('male',male),('female',1-male)):
        for a,ak in(('young',1-old),('old',old)):
            for r,rk in(('caucasian',cau),('asian',asian),('african',african)): L.append((f'macrodetails/{r}-{g}-{a}',gk*ak*rk))
            for m,mk in mu.items():
                for w,wk in we.items(): L.append((f'macrodetails/universal-{g}-{a}-{m}-{w}',gk*ak*mk*wk))
    return L
both=lambda p,k:[(p.replace('*','l'),k),(p.replace('*','r'),k)]
def face(**o):
    L=[]
    for n,k in o.items():
        if n in M: L.append((n,k))
    return L
# name: macro settings, face details, skin picture, eye colour, brow and lash style
def D(s):
    L=[]
    for t in s.split():
        n,k=t.split(':'); k=float(k); L+= both(n,k) if '*' in n else [(n,k)]
    return L
HEADS={
 'hero':(dict(male=.86,old=0,asian=.62,muscle=.6,weight=.4),'head/head-oval:.5 chin/chin-width-decr:.35 nose/nose-scale-horiz-decr:.3 nose/nose-point-up:.25 eyes/*-eye-scale-incr:.45 eyes/*-eye-corner2-up:.35 cheek/*-cheek-bones-incr:.25 eyebrows/eyebrows-angle-up:.2 mouth/mouth-scale-horiz-decr:.15'),
 'fire':(dict(male=1,old=.06,asian=.55,muscle=.75,weight=.42),'head/head-rectangular:.3 chin/chin-width-incr:.25 chin/chin-prominent-incr:.45 chin/chin-bones-incr:.5 cheek/*-cheek-bones-incr:.6 cheek/*-cheek-volume-decr:.4 nose/nose-hump-incr:.25 nose/nose-width1-decr:.4 eyes/*-eye-corner2-up:.5 eyes/*-eye-height2-decr:.25 eyebrows/eyebrows-angle-down:.5 eyebrows/eyebrows-trans-down:.3 mouth/mouth-angles-down:.25'),
 'water':(dict(male=0,old=0,asian=.35,african=.35,muscle=.5,weight=.45),'head/head-oval:.6 eyes/*-eye-scale-incr:.5 eyes/*-eye-corner2-up:.4 nose/nose-width1-decr:.35 nose/nose-flaring-decr:.35 mouth/mouth-upperlip-volume-incr:.3 mouth/mouth-lowerlip-volume-incr:.3 cheek/*-cheek-bones-incr:.45 chin/chin-triangle:.25'),
 'earth':(dict(male=1,old=.22,asian=.45,african=.12,muscle=.9,weight=.62),'head/head-square:.5 chin/chin-width-incr:.55 chin/chin-bones-incr:.5 nose/nose-volume-incr:.3 nose/nose-width2-incr:.35 forehead/forehead-nubian-incr:.2 eyebrows/eyebrows-trans-down:.35 cheek/*-cheek-volume-incr:.2 neck/neck-scale-horiz-incr:.5'),
 'air':(dict(male=1,old=.92,asian=.5,muscle=.45,weight=.34),'head/head-oval:.4 nose/nose-scale-vert-incr:.2 nose/nose-hump-incr:.3 ears/*-ear-lobe-incr:.8 ears/*-ear-scale-incr:.35 cheek/*-cheek-bones-incr:.5 mouth/mouth-angles-up:.35 eyebrows/eyebrows-angle-up:.3'),
 'storm':(dict(male=.12,old=0,asian=.6,muscle=.5,weight=.32),'head/head-diamond:.4 chin/chin-triangle:.4 chin/chin-width-decr:.3 cheek/*-cheek-bones-incr:.7 cheek/*-cheek-volume-decr:.35 eyes/*-eye-corner2-up:.8 eyes/*-eye-scale-incr:.3 nose/nose-width1-decr:.4 nose/nose-point-up:.2 mouth/mouth-scale-horiz-decr:.2 eyebrows/eyebrows-angle-down:.2'),
 'lord':(dict(male=1,old=.35,asian=.5,muscle=.85,weight=.45),'head/head-rectangular:.6 chin/chin-prominent-incr:.7 chin/chin-bones-incr:.7 chin/chin-width-incr:.3 cheek/*-cheek-bones-incr:.8 cheek/*-cheek-volume-decr:.6 nose/nose-hump-incr:.5 nose/nose-scale-vert-incr:.25 nose/nose-width1-decr:.3 eyebrows/eyebrows-angle-down:.8 eyebrows/eyebrows-trans-down:.5 eyes/*-eye-corner2-up:.5 eyes/*-eye-height2-decr:.35 mouth/mouth-angles-down:.5 forehead/forehead-scale-vert-incr:.2'),
 'woman':(dict(male=0,old=.05,asian=.7,muscle=.45,weight=.5),'head/head-round:.3 eyes/*-eye-scale-incr:.3 mouth/mouth-angles-up:.3 nose/nose-point-up:.2'),
 'granny':(dict(male=0,old=.95,asian=.55,muscle=.4,weight=.5),'head/head-round:.3 mouth/mouth-angles-up:.35 ears/*-ear-lobe-incr:.4'),
 'man':(dict(male=1,old=.1,asian=.3,african=.1,muscle=.55,weight=.5),'nose/nose-volume-incr:.25 mouth/mouth-angles-up:.2 chin/chin-width-incr:.2'),
 'elder':(dict(male=1,old=.85,asian=.4,muscle=.5,weight=.45),'head/head-rectangular:.3 nose/nose-hump-incr:.3 cheek/*-cheek-bones-incr:.4'),
}
SKIN={'hero':'young_lightskinned_male_diffuse3','fire':'young_lightskinned_male_diffuse2','water':'young_darkskinned_female_diffuse','earth':'middleage_lightskinned_male_diffuse','air':'old_lightskinned_male_diffuse','storm':'young_lightskinned_female_diffuse2','lord':'middleage_lightskinned_male_diffuse2','woman':'young_lightskinned_female_diffuse3','granny':'old_lightskinned_female_diffuse','man':'young_lightskinned_male_diffuse','elder':'old_lightskinned_male_diffuse2'}
BROW={'hero':'002','fire':'010','water':'001','earth':'008','air':'009','storm':'011','lord':'010','woman':'011','granny':'003','man':'008','elder':'009'}
HAIRS=['short01','short02','short03','short04','ponytail01','long01','braid01','bob01','bob02','afro01','rehmanpolanski_hair_bun_brown','elvs_double_mh_braid','elvs_french_braid_variation','elvs_reverse_french_braid_bun','culturalibre_hair_01','culturalibre_hair_02','culturalibre_hair_05','toigo_blunt_bob_with_bangs']
def fit(p,V):
    m,a=p; r=a['refs'].reshape(-1,3).astype(int); w=a['weights'].reshape(-1,3); o=a['offsets'].reshape(-1,3); s=[abs(V[q[0]][i]-V[q[1]][i])/q[2] for i,q in enumerate(m['scale'])]
    return (V[r]*w[...,None]).sum(1)+o*np.array(s)
def split(FV,FU,uv,nv):
    """one vertex per (position, uv) pair; returns source ids, uvs, triangles"""
    key={};src=[];ou=[];tri=[]
    for f,u in zip(FV,FU):
        q=[]
        for a,b in zip(f,u):
            k=(int(a),int(b)); i=key.get(k)
            if i is None: i=key[k]=len(src); src.append(k[0]); ou.append(uv[k[1]])
            q.append(i)
        if q[0]!=q[1] and q[1]!=q[2]: tri.append((q[0],q[1],q[2]))
        if q[2]!=q[3] and q[3]!=q[0]: tri.append((q[0],q[2],q[3]))
    return np.array(src),np.array(ou),np.array(tri)
def normals(V,F):
    n=np.zeros_like(V); T=np.vstack([F[:,[0,1,2]],F[:,[0,2,3]]]); c=np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]])
    for i in range(3): np.add.at(n,T[:,i],c)
    return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12)
# ---- regions and skin weights
JAWS=('head','jaw','special','oris','levator','temporalis','risorius','oculi','orbicularis','eye','tongue')
def bonemap(n):
    s='Left' if n.endswith('.L') else 'Right' if n.endswith('.R') else ''; b=n.split('.')[0]
    if b.startswith(JAWS): return [('Head',1)]
    if b in('neck01','neck02'): return [('Neck',1)]
    if b=='neck03': return [('Neck',.6),('Head',.4)]
    if b.startswith('spine') or b=='breast': return [('Spine2',1)]
    if b=='clavicle': return [('Spine2',.6),(s+'Shoulder',.4)]
    if b.startswith('shoulder'): return [('Spine2',.35),(s+'Shoulder',.3),(s+'Arm',.35)]
    if b.startswith('upperarm'): return [(s+'Arm',1)]
    if b.startswith('lowerarm'): return [(s+'ForeArm',1)]
    if b=='wrist' or b.startswith('metacarpal'): return [(s+'Hand',1)]
    if b.startswith('finger'): f,k=b[6:].split('-'); return [(s+'Hand'+['Thumb','Index','Middle','Ring','Pinky'][int(f)-1]+k,1)]
    return [('Spine',1)]
wO,wB,wV=BA['wOff'],BA['wBone'],BA['wVal']
def weights(ids,names):
    I=np.zeros((len(ids),4),'u1');W=np.zeros((len(ids),4))
    for q,i in enumerate(ids):
        d={}
        for k in range(wO[i],wO[i+1]):
            for b,f in bonemap(BN[wB[k]]): d[b]=d.get(b,0)+wV[k]*f
        L=sorted(d.items(),key=lambda t:-t[1])[:4]; t=sum(v for _,v in L) or 1
        for j,(b,v) in enumerate(L):
            if b not in names: names.append(b)
            I[q,j]=names.index(b); W[q,j]=v/t
    return I,np.round(W*255).astype('u1')
C=BASE[BF].mean(1); BODY=(BF<13380).all(1)
HEADF=np.where(BODY&(C[:,1]>4.95)&(abs(C[:,0])<1.75))[0]
place=lambda V:(V-joint(V,'neck01____head'))*SC+NECK
# ---- skin atlas: the face island plus the neck strip, packed into 1024 x 1280
def islands(FU):
    par={}
    def fd(a):
        while par.setdefault(a,a)!=a: par[a]=par[par[a]]; a=par[a]
        return a
    for u in FU:
        for k in u[1:]: par[fd(int(k))]=fd(int(u[0]))
    g={}
    for i,u in enumerate(FU): g.setdefault(fd(int(u[0])),[]).append(i)
    return sorted(g.values(),key=lambda q:-len(q))
class Bin:
    def __init__(s): s.h={};s.b=bytearray()
    def add(s,n,a,t):
        a=np.ascontiguousarray(a).astype(t)
        while len(s.b)%4: s.b.append(0)
        s.h[n]=[{'<i2':'i16','<u2':'u16','i1':'i8','u1':'u8','<u4':'u32','<f4':'f32'}[t],len(s.b),int(a.size)]; s.b+=a.tobytes()
    def write(s,f,meta):
        j=json.dumps({'m':meta,'a':s.h},separators=(',',':')).encode(); j+=b' '*((4-len(j)%4)%4)
        open(f,'wb').write(struct.pack('<I',len(j))+j+bytes(s.b)); print(f,len(j)+len(s.b)>>10,'KB raw',len(gzip.compress(j+bytes(s.b)))>>10,'KB gz')
Q=16000 # int16 units per metre around the origin of each part
# ---- hands: move MakeHuman's relaxed hand onto the straight bind pose of the game skeleton, finger by finger
sys.path.insert(0,'work'); from joints import P as XP
unit=lambda v:v/np.linalg.norm(v)
def rot(a,b):
    a,b=unit(a),unit(b); v=np.cross(a,b); c=a@b
    if c<-.9999: return -np.eye(3)
    K=np.array([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]]); return np.eye(3)+K+K@K/(1+c)
def frame(x,y): x=unit(x); z=unit(np.cross(x,y)); return np.stack([x,np.cross(z,x),z],1)
HW=np.zeros(19158)
for _i in range(19158):
    for _k in range(wO[_i],wO[_i+1]):
        if BN[wB[_k]].startswith(('wrist','metacarpal','finger')): HW[_i]+=wV[_k]
_h=BODY&((HW[BF].min(1)>.04)|((HW[BF].max(1)>0)&(abs(C[:,0])>3.98))|((abs(C[:,0])>3.98)&(C[:,1]>1.9)&(C[:,1]<3.4)))
HL=np.where(_h&(C[:,0]>0))[0]; HR=np.where(_h&(C[:,0]<0))[0]
FN=['Thumb','Index','Middle','Ring','Pinky']
def hand(V,ids,side):
    S='.L' if side>0 else '.R'; N='Left' if side>0 else 'Right'; J=lambda n,e='head':joint(V,n+S+'____'+e)
    w=J('wrist'); k=[J(f'finger{f}-1') for f in range(1,6)]; xw=XP[N+'Hand']; xk=[XP[N+'Hand'+f+'1'] for f in FN]
    Rm=frame(k[2]-w,(np.cross(k[1]-w,k[4]-w))*side); Rx=frame(xk[2]-xw,(np.cross(xk[1]-xw,xk[4]-xw))*side); R=Rx@Rm.T
    s=np.linalg.norm(xk[2]-xw)/np.linalg.norm(k[2]-w); s=min(s,SC*1.06); T={}
    palm=lambda p:(p-w)@R.T*s+xw; T['palm']=palm
    res=[xk[f]-palm(k[f]) for f in range(5)]
    for f in range(5):
        for i in range(3):
            b=f'finger{f+1}-{i+1}'; h,t=J(b),J(b,'tail'); xh=XP[N+f'Hand{FN[f]}{i+1}']; xt=XP[N+f'Hand{FN[f]}{i+2}']; d=R@unit(t-h); Rf=rot(d,xt-xh)@R; L=np.linalg.norm(xt-xh)/(np.linalg.norm(t-h)*s); ax=unit(xt-xh)
            if i==2: L=max(L,.9)
            def m(p,h=h,Rf=Rf,L=L,ax=ax,xh=xh): q=(p-h)@Rf.T*s; a=q@ax; return q+np.outer(a*(L-1),ax)+xh
            T[b]=m
    e=J('lowerarm02'); Ra=rot(R@unit(w-e),np.array([side,0,0.]))@R; T['fore']=lambda p:(p-w)@Ra.T*s+xw
    P=V[ids]; O=np.zeros_like(P); W=np.zeros(len(ids)); G={q:g(P) for q,g in T.items()}
    for q,i in enumerate(ids):
        for z in range(wO[i],wO[i+1]):
            b=BN[wB[z]].split('.')[0]; v=wV[z]
            if b.startswith('finger'): p=G[b][q]
            elif b.startswith('metacarpal'):
                f=int(b[-1]); a=np.clip((P[q]-w)@(k[f]-w)/((k[f]-w)@(k[f]-w)),0,1); p=G['palm'][q]+res[f]*a
            elif b=='wrist': p=G['palm'][q]
            else: p=G['fore'][q]
            O[q]+=p*v; W[q]+=v
    return O/np.maximum(W,1e-6)[:,None]
# ---- skin atlas 1024 x 1408
AW,AH=1024,1408
def atlasuv(u,isl):
    X=u[:,0]*2048;Y=(1-u[:,1])*2048
    if isl=='face': x,y=X-1309,Y-369
    elif isl=='neck': x,y=728+(Y-50)*.74,8+(X-402)*.74
    elif isl=='mouth': x,y=736+(X-1548)*.5,590+(Y-1765)*.5
    elif isl=='hand': x,y=728+(X-1164)*.72,760+(Y-1657)*.72
    elif isl=='handR': x,y=728+(X-736)*.72,1036+(Y-1652)*.72
    elif isl=='wristR': x,y=728+(X-15)*.7,1312+(Y-284)*.7
    elif isl=='wrist': x,y=900+(X-1449)*.7,640+(Y-288)*.7
    else: x,y=X*0+800,Y*0+640
    return np.stack([x/AW,y/AH],1)
def skin(n):
    im=Image.open(DEB+'skins/textures/'+n+'.png').convert('RGB'); o=Image.new('RGB',(AW,AH)); a=np.asarray(im)
    o.paste(im.crop((1309,369,2039,1747)),(0,0)); o.paste(im.crop((402,50,1156,447)).transpose(Image.TRANSPOSE).resize((round(397*.74),round(754*.74)),Image.LANCZOS),(728,8))
    o.paste(im.crop((1548,1765,1896,2028)).resize((174,132)),(736,590)); o.paste(im.crop((1164,1657,1567,2029)).resize((290,268),Image.LANCZOS),(728,760)); o.paste(im.crop((1449,288,1544,423)).resize((66,94)),(900,640)); o.paste(im.crop((736,1652,1139,2027)).resize((290,270),Image.LANCZOS),(728,1036)); o.paste(im.crop((15,284,136,421)).resize((85,96)),(728,1312)); return o
from PIL import Image,ImageFilter
BOX={'wrist':(1445,1625,1545,1770),'wristR':(10,1620,140,1770),'face':(1305,300,2040,1680),'neck':(400,1595,1160,2000),'mouth':(1545,15,1900,285),'hand':(1160,15,1570,392),'handR':(735,15,1140,396)}
def isle(FU):
    o=np.empty(len(FU),object); u=UV[FU].mean(1)*2048
    for i,(x,y) in enumerate(u): o[i]=next((k for k,b in BOX.items() if b[0]<x<b[2] and b[1]<y<b[3]),'socket')
    return o
# ---- shared skin topology: head and both hands in one mesh
hi=isle(BU[HEADF]); keep=hi!='socket'; HF=HEADF[keep]; hi=hi[keep]
def build():
    tab=[]; FV=[];FU=[]; mp={}
    for ids,isl in((HF,hi),(HL,isle(BU[HL])),(HR,isle(BU[HR]))):
        for f,s in zip(ids,isl):
            q=[]
            for v,u in zip(BF[f],BU[f]):
                k=(int(u),s)
                if k not in mp: mp[k]=len(tab); tab.append(atlasuv(UV[[u]],s)[0])
                q.append(mp[k])
            FV.append(BF[f]);FU.append(q)
    return split(np.array(FV),np.array(FU),np.array(tab),0)
SRC,SUV,STRI=build()
inhand=np.zeros(19158,int); inhand[np.unique(BF[HL])]=1; inhand[np.unique(BF[HR])]=-1
def skinpos(V):
    O=place(V)
    for s in(1,-1): ids=np.where(inhand==s)[0]; O[ids]=hand(V,ids,s)
    return O
RHEAD=np.concatenate([BF[HF],BF[HL],BF[HR]])
# ---- beards: curved ribbons rooted on the jaw, using the loose strands of the long hair picture
sm=lambda a,b,x:np.clip((x-a)/(b-a),0,1)**2*(3-2*np.clip((x-a)/(b-a),0,1))
def beardmask(c):
    x,y,z=abs(c[:,0]),c[:,1],c[:,2]; lips=(x<.30)&(y>6.485)&(y<6.76)&(z>1.2); top=6.52+np.maximum(0,x-.26)*1.05
    chin=sm(.44,.24,x)*sm(6.54,6.47,y)*sm(5.98,6.08,y)*sm(.75,1.0,z); jaw=sm(top,top-.12,y)*sm(6.0,6.12,y)*sm(.22,.42,z); mo=(x<.33)&(y>6.765-.5*np.maximum(0,x-.2))&(y<6.90-x*.25)&(z>1.36)
    return np.where(lips,0,chin),np.where(lips,0,jaw),mo*1.
BEARD={'earth':dict(chin=.034,jaw=.020,mo=.014,n=2600,w=.0042),'air':dict(chin=.235,jaw=.075,mo=.075,n=1300,w=.009),'lord':dict(chin=.115,jaw=0,mo=.032,n=800,w=.0055),'elder':dict(chin=.12,jaw=.035,mo=.026,n=1500,w=.007)}
def beard(n,V,P):
    o=BEARD[n]; R=np.random.default_rng(5); cb=C[HF]; ch,ja,mo=beardmask(cb); F=BF[HF]; N=normals(P,RHEAD); area=np.linalg.norm(np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,3]]-P[F[:,0]]),axis=1)
    w=area*(np.maximum(ch,ja*(o['jaw']>0))+mo*1.6); w/=w.sum(); pick=R.choice(len(F),o['n'],p=w); pos=[];nr=[];uv=[];tri=[]
    for q,f in enumerate(pick):
        a,b=R.random(2); v=F[f]; r=(P[v[0]]*(1-a)+P[v[1]]*a)*(1-b)+(P[v[3]]*(1-a)+P[v[2]]*a)*b; nn=unit((N[v[0]]*(1-a)+N[v[1]]*a)*(1-b)+(N[v[3]]*(1-a)+N[v[2]]*a)*b)
        m=mo[f]>.5; L=o['mo'] if m else max(o['chin']*ch[f]**1.5,o['jaw']*ja[f],.008); S=2 if L<.05 else 5; L*=R.uniform(.7,1.15); sx=np.sign(r[0]) if abs(r[0])>.002 else R.choice([-1,1]); down=np.array([0,-1.,0])
        d=unit(nn*.22+np.array([sx*1.25,-.55,0])) if m else unit(nn*.32+down*.9); side=np.cross(d,nn); side=unit(side) if np.linalg.norm(side)>1e-3 else np.array([1.,0,0]); side=unit(side+R.normal(0,.35,3)); W=o['w']*R.uniform(.7,1.3); p=r-nn*.002; base=len(pos); u0=R.choice([R.uniform(.05,.25),R.uniform(.36,.56)]); v1=R.uniform(.955,.985); v0=v1-min(.75,.12+L*2.6)
        for i in range(S+1):
            t=i/S; k=W*(1-.45*t**2); 
            for e in(-.5,.5): pos.append(p+side*e*k); nr.append(unit(nn*(1-.5*t)+np.array([0,0,.5])*t+side*e*.5)); uv.append((u0+(e*.045),v0+(v1-v0)*t))
            g=unit(d*(1-t)+down*t+np.array([-p[0]*3,0,0])*(t if L>.06 else 0)); p=p+g*L/S
            if p[1]<1.47: p[2]=max(p[2],.118+.02*np.clip((1.47-p[1])/.1,0,1))
        for i in range(S): j=base+i*2; tri+=[(j,j+1,j+3),(j,j+3,j+2)]
    return np.array(pos),np.array(nr),np.array(uv),np.array(tri)
def stubble(im,n):
    """darken the skin under a beard so roots do not float on clean cheeks"""
    ch,ja,mo=beardmask(C[HF]); w=np.maximum(np.maximum(ch,ja if BEARD[n]['jaw']>0 else 0),mo); from PIL import ImageDraw
    M=Image.new('L',(AW,AH)); d=ImageDraw.Draw(M)
    for f,k,s in zip(HF,w,hi):
        if k>.02 and s in('face','neck'): d.polygon([tuple(q) for q in atlasuv(UV[BU[f]],s)*[AW,AH]],fill=int(k*255))
    m=np.asarray(M.filter(ImageFilter.GaussianBlur(7)),np.float32)/255; r=np.random.default_rng(1).random((AH,AW)); r=np.asarray(Image.fromarray((r*255).astype('uint8')).filter(ImageFilter.GaussianBlur(.8)),np.float32)/255; k=m*(.35+.5*(r>.5)); a=np.asarray(im,np.float32); g=a@np.array([.3,.6,.1]); t=np.stack([g*.36]*3,-1)*(np.array([1,.95,.95]) if n=='earth' or n=='lord' else np.array([1.9,1.9,1.9]))
    return Image.fromarray(np.clip(a*(1-k[...,None]*.75)+t*k[...,None]*.75,0,255).astype('uint8'))
# ---- export
OUT='./assets/people/'; os.makedirs(OUT,exist_ok=True)
MORPH={'blink':[('eye-left-closure',1),('eye-right-closure',1)],'frown':[('eyebrows-left-down',1),('eyebrows-right-down',1),('nose-compression',.5)],'open':[('mouth-open',1)],'smile':[('mouth-corner-puller',1),('eye-left-slit',.35),('eye-right-slit',.35)],'raise':[('eyebrows-left-up',1),('eyebrows-right-up',1),('eye-left-opened-up',.7),('eye-right-opened-up',.7)]}
BST=['001','002','003','008','009','010','011']
def cards(n):
    """brows and lashes share one strip atlas: cell k of a 3 x 3 grid"""
    L=[]
    for k,f in((BST.index(BROW[n]),f'eyebrows_eyebrow{BROW[n]}'),(7,'eyelashes_eyelashes0'+('2' if HEADS[n][0]['male']<.5 else '1'))):
        m,a=pack(X+f'proxies/{f}.pack'); u=a['uvs'].reshape(-1,2).astype(float); u=np.stack([(k%3+u[:,0])/3,(k//3+1-u[:,1])/3],1); L.append(((m,a),u))
    return L
def topo(p,u=None):
    m,a=p; F=a['faceVerts'].reshape(-1,4).astype(int); FU=a['faceUVs'].reshape(-1,4).astype(int); uv=u if u is not None else np.stack([a['uvs'][0::2],1-a['uvs'][1::2]],1); s,o,t=split(F,FU,uv,0); return s,o,t,F
def hairweights(P):
    y=P[:,1]; z=P[:,2]; k=np.clip((1.53-y)/.16,0,1)*(np.maximum(np.abs(P[:,0])/.12,-z/.10)>.35); I=np.zeros((len(P),4),'u1'); W=np.zeros((len(P),4)); I[:,1]=1; W[:,0]=1-k*.8; W[:,1]=k*.8; return I,np.round(W*255).astype('u1')   # 0 Head, 1 Spine2
i16=lambda P:np.clip(np.round(P*Q),-32768,32767)
i8=lambda N:np.clip(np.round(N*127),-127,127)
O0=np.array([0,1.5,0.])
def export(hairs,sets):
    B=Bin(); names=[]; I,W=weights(SRC,names); lod=json.load(open(OUT+'../../tools/lod.json')) if os.path.exists(OUT+'../../tools/lod.json') else None
    B.add('skin.uv',np.round(SUV*65535),'<u2'); B.add('skin.ix',I,'u1'); B.add('skin.w',W,'u1'); B.add('skin.tri',STRI,'<u2')
    if lod: B.add('skin.tri1',np.array(lod['skin1']),'<u2'); B.add('skin.tri2',np.array(lod['skin2']),'<u2')
    EP=pack(X+'proxies/eyes_high-poly.pack'); es,eu,et,eF=topo(EP); et=et[~((eu[et][:,:,0].mean(1)>.86)&(eu[et][:,:,1].mean(1)>.86))]; B.add('eye.uv',np.round(np.clip(eu,0,1)*65535),'<u2'); B.add('eye.tri',et,'<u2')
    meta={'bones':names,'heads':{},'hair':{},'morph':list(MORPH),'Q':Q}; HP={h:pack(X+f'proxies/hair_{h}.pack') for h in hairs}; HT={h:topo(HP[h]) for h in hairs}
    for h,(s,u,t,F) in HT.items(): B.add(f'h.{h}.uv',np.round(np.clip(u,0,1)*65535),'<u2'); B.add(f'h.{h}.tri',t,'<u2')
    base=mix(macro(**HEADS['hero'][0])); 
    for m,L in MORPH.items():
        d=mix(macro(**HEADS['hero'][0])+[('expression/units/caucasian/'+n,k) for n,k in L])-base; dv=d[SRC]*SC; hot=np.where((np.abs(dv).max(1)>2e-4)&(inhand[SRC]==0))[0]; B.add(f'm.{m}.i',hot,'<u2'); B.add(f'm.{m}.d',np.clip(np.round(dv[hot]*Q),-32768,32767),'<i2'); MD[m]=d
    for n,(ma,de) in HEADS.items():
        if n not in sets: continue
        V=mix(macro(**ma)+D(de)); P=skinpos(V); N=normals(P,RHEAD); B.add(f'{n}.p',i16((P-O0)[SRC]),'<i2'); B.add(f'{n}.n',i8(N[SRC]),'i1')
        E=place(np.vstack([V,fit(EP,V)]))[len(V):]; B.add(f'{n}.ep',i16((E-O0)[es]),'<i2'); B.add(f'{n}.en',i8(normals(E,eF)[es]),'i1'); c=(joint(V,'eye.L____head')-joint(V,'neck01____head'))*SC+NECK; meta['heads'][n]={'eye':[round(float(q),4) for q in c],'top':round(float(P[np.unique(BF[HF])][:,1].max()),4),'hair':sets[n]}
        cp=[];cu=[];ct=[];cd={m:[] for m in MORPH};cn=[];o=0
        for p,u in cards(n):
            s,uu,t,F=topo(p,u); G=place(np.vstack([V,fit(p,V)]))[len(V):]; cp.append(G[s]); cu.append(uu); ct.append(t+o); cn.append(normals(G,F)[s]); o+=len(s)
            for m in MORPH: V2=V+MD[m]; G2=fit(p,V2)*SC; cd[m].append((G2-fit(p,V)*SC)[s])
        cp=np.vstack(cp); B.add(f'{n}.cp',i16(cp-O0),'<i2'); B.add(f'{n}.cn',i8(np.vstack(cn)),'i1'); B.add(f'{n}.cu',np.round(np.clip(np.vstack(cu),0,1)*65535),'<u2'); B.add(f'{n}.ct',np.vstack(ct),'<u2')
        for m in MORPH: B.add(f'{n}.c.{m}',np.clip(np.round(np.vstack(cd[m])*Q),-32768,32767),'<i2')
        for h in sets[n]:
            if h=='beard': continue
            s,u,t,F=HT[h]; G=place(np.vstack([V,fit(HP[h],V)]))[len(V):]; B.add(f'{n}.{h}.p',i16((G-O0)[s]),'<i2'); B.add(f'{n}.{h}.n',i8(normals(G,F)[s]),'i1'); hi_,hw=hairweights(G[s]); B.add(f'{n}.{h}.w',hw[:,1],'u1')
        if n in BEARD:
            p,nn,u,t=beard(n,V,P); B.add(f'{n}.bp',i16(p-O0),'<i2'); B.add(f'{n}.bn',i8(nn),'i1'); B.add(f'{n}.bu',np.round(np.clip(u,0,1)*65535),'<u2'); B.add(f'{n}.bt',t,'<u2'); meta['heads'][n]['beard']=1
    return B,meta
MD={}
def write(B,meta):
    import base64; j=json.dumps({'m':meta,'a':B.h},separators=(',',':')).encode(); j+=b' '*((4-len(j)%4)%4); raw=struct.pack('<I',len(j))+j+bytes(B.b); g=gzip.compress(raw,9,mtime=0)
    open('./assets/people.js','w').write('// Heads, hands, eyes and hair (CC0 MakeHuman data), gzip + base64. Built by tools/people.py.\nexport default "'+base64.b64encode(g).decode()+'";\n'); print('people.js',len(raw)>>10,'KB raw',len(g)*4//3>>10,'KB')
def texskin(n): i=skin(SKIN[n]); (stubble(i,n) if n in BEARD else i).save(OUT+f'skin_{n}.jpg',quality=86,subsampling=0,optimize=True)
def texhair(h):
    f=pack(X+f'proxies/hair_{h}.pack')[0]['material']['diffuse']; i=Image.open(X+'textures/'+f).convert('RGBA'); a=np.asarray(i.split()[3]); s=512 if h in('short01',) else min(1024,i.size[0])
    # keep only strand brightness; colour is chosen per person
    L=np.asarray(i.convert('RGB').convert('L'),np.float32)/255; m=np.average(L,weights=a.astype(float)+1e-3); L=np.clip((L/m)*.42,0,1); L=np.where(a>8,L,.36); Image.merge('RGBA',[Image.fromarray((L*255).astype('uint8'))]*3+[i.split()[3]]).resize((s,s),Image.LANCZOS).save(OUT+f'hair_{h}.webp',quality=74,method=5,alpha_quality=80,exact=True)
def texmisc(_):
    A=Image.new('L',(1020,1020))
    for k,f in enumerate([f'eyebrows_eyebrow{b}' for b in BST]+['eyelashes_eyelashes02']): A.paste(Image.open(X+'textures/'+f+'.png').convert('RGBA').split()[3].resize((340,340),Image.LANCZOS),(k%3*340,k//3*340))
    A.save(OUT+'cards.jpg',quality=88); Image.open(X+'textures/eyes_grey.png').convert('RGB').resize((512,512),Image.LANCZOS).save(OUT+'eye.jpg',quality=90)
def _run(j): j[0](j[1])
def textures(sets,hairs):
    from multiprocessing import Pool
    with Pool(4) as p: p.map(_run,[(texskin,n) for n in sets]+[(texhair,h) for h in hairs]+[(texmisc,0)],chunksize=1)
SETS={'hero':['ponytail01','culturalibre_hair_02'],'fire':['rehmanpolanski_hair_bun_brown'],'water':['braid01'],'earth':['short01'],'air':['long01'],'storm':['bob02'],'lord':['ponytail01'],'woman':['long01','rehmanpolanski_hair_bun_brown','toigo_blunt_bob_with_bangs'],'granny':['rehmanpolanski_hair_bun_brown'],'man':['short04','short01','culturalibre_hair_02'],'elder':['short04']}
if __name__=='__main__':
    H=sorted({h for v in SETS.values() for h in v}|{'long01'}); w=sys.argv[1] if len(sys.argv)>1 else 'all'
    if w!='tex': B,meta=export(H,SETS); write(B,meta)
    if w!='geo':
        textures(SETS,H); keep={f'hair_{h}.webp' for h in H}|{f'skin_{n}.jpg' for n in SETS}|{'cards.jpg','eye.jpg'}
        for f in os.listdir(OUT):
            if f not in keep: os.remove(OUT+f)
        os.system('du -sh '+OUT)
