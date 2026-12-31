"""Faz katmanını (saydam PNG) sahnenin üstüne koyar: parça parça belirme, yatay kayma, renk ayrışması, elektrik arkı, parlama."""
import sys,os,math,numpy as np
from PIL import Image,ImageDraw
from scipy.ndimage import gaussian_filter
from belir_zaman import guc,dolu,VIZT
D=os.environ["KLASOR"]+"/"
def ark(d,rg,p,q,k,kal):
    n=2**k; P=[np.array(p,float),np.array(q,float)]; s=np.hypot(*(P[1]-P[0]))*.22
    for _ in range(k):
        Q=[P[0]]
        for a,b in zip(P,P[1:]): v=b-a; n=np.array([-v[1],v[0]])/(np.hypot(*v)+1e-6); Q+=[(a+b)/2+n*rg.normal(0,s),b]
        P=Q; s*=.52
    d.line([tuple(x) for x in P],fill=255,width=kal,joint="curve")
    return P
CANLI=float(os.environ.get("CANLI","1"))
def canli(f):
    """Renk doygunluğu ve koyuluk: CANLI=1 çizildiği gibi, büyüdükçe daha dolgun."""
    if CANLI==1: return f
    c=f[...,:3]; l=(c@np.array([.3,.59,.11]))[...,None]; return np.dstack([np.clip(l+(c-l)*CANLI,0,1)**(1+(CANLI-1)*.75),f[...,3]])
def kare(i):
    t=i/24; bg=np.asarray(Image.open(D+f"kb/{i:04d}.jpg"),float)/255; H,W=bg.shape[:2]; g,do=guc(t),dolu(t); o=W/720
    f=np.asarray(Image.open(D+f"kf/{i:04d}.png"),float)/255; a=f[...,3]**float(os.environ.get('SAYDAM','1')); f=canli(f); ys,xs=np.where(a>.1); y0,y1,x0,x1=ys.min(),ys.max(),xs.min(),xs.max(); rg=np.random.default_rng(100+i)
    vur=any(b<=t<b+d+.05 for b,d,_ in VIZT)
    if do>0:
        P=np.dstack([f[...,:3]*a[...,None],a]); Y=np.arange(H)
        # belirme: aşağıdan yukarı, bloklu kenarla
        b=int(10*o); bl=np.repeat(np.repeat(rg.random((H//b+1,W//(b*2)+1)),b,0),b*2,1)[:H,:W]; r=(y1-Y[:,None])/(y1-y0); es=do*1.12-.06; m=np.clip((es+(bl-.5)*.22-r)/.02,0,1) if do<1 else np.ones((H,W)); ke=np.exp(-((r-es)/.012)**2)*(do<1)
        P*=m[...,None]
        if vur and g>.15:
            y=0
            while y<H:
                h=int(rg.integers(5,38)*o)
                if rg.random()<.55*g+.1: P[y:y+h]=np.roll(P[y:y+h],int(rg.normal(0,34)*g*o),1)
                y+=h
            k=int((3+9*g)*o); P=np.dstack([np.roll(P[...,0],k,1),P[...,1],np.roll(P[...,2],-k,1),np.maximum(P[...,3],.6*np.maximum(np.roll(P[...,3],k,1),np.roll(P[...,3],-k,1)))])
            P*=(.72+.28*(rg.random((H//3+1,1))>.35).repeat(3,0)[:H])[...,None]
        ek=1+.12*g; al=np.clip(P[...,3:],0,1); out=bg*(1-al)+P[...,:3]*ek
        out+=gaussian_filter(P[...,:3],(26*o,26*o,0))*(.07+.22*g)*float(os.environ.get('PARLAMA','1'))
        kb=ke*(np.abs(np.arange(W)-(x0+x1)/2)<(x1-x0)*.5)*np.where(bl>.35,1,.2); out+=kb[...,None]*np.array([.55,.95,1.])*.9
    else: out=bg.copy()
    if vur and g>.12:
        im=Image.new("L",(W*2,H*2)); d=ImageDraw.Draw(im); cx,cy=(x0+x1)/2,(y0+y1)/2; w,h=(x1-x0)/2,(y1-y0)/2
        for _ in range(int(2+4*g)):
            u=rg.uniform(0,6.28); p=(cx+w*.95*math.cos(u),min(y1+4,cy+h*math.sin(u))); q=(cx+w*1.1*math.cos(u+rg.uniform(.7,1.7)),min(y1+4,cy+h*1.05*math.sin(u+rg.uniform(.7,1.7)))); Q=ark(d,rg,(p[0]*2,p[1]*2),(q[0]*2,q[1]*2),6,max(2,int(3.2*o)))
            c=Q[len(Q)//2]; ark(d,rg,c,c+rg.normal(0,95*o,2),4,max(1,int(1.8*o)))
        L=np.asarray(im.resize((W,H),Image.LANCZOS),float)/255; out+=L[...,None]*np.array([.85,.98,1.])*1.1*min(1,g+.3)+(gaussian_filter(L,5*o)*2.0+gaussian_filter(L,18*o)*2.6)[...,None]*np.array([.18,.68,1.])*g
    Image.fromarray((np.clip(out,0,1)*255).astype("uint8")).save(D+f"kare/{i:04d}.jpg",quality=95)
if __name__=="__main__":
    for i in map(int,sys.argv[1].split(",")) if "," in sys.argv[1] else range(int(sys.argv[1]),int(sys.argv[2])): kare(i)
