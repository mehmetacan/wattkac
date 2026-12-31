"""Vızt sesi: kısa elektrik çıtırtısı + vızıltı; zamanlar belir_zaman'dan."""
import sys,wave,numpy as np
from scipy.signal import butter,sosfilt
from belir_zaman import VIZT,SURE,ACIK,KAPAN
R=48000; n=int(SURE*R); T=np.arange(n)/R; rg=np.random.default_rng(3); y=np.zeros((n,2))
bp=lambda x,a,b:sosfilt(butter(3,[a,b],"band",fs=R,output="sos"),x)
def koy(s,t,g,pan=0):
    i=int(t*R); s=s[:n-i]; y[i:i+len(s),0]+=s*g*(1-pan*.4); y[i:i+len(s),1]+=s*g*(1+pan*.4)
for j,(a,d,g) in enumerate(VIZT):
    m=int((d+.09)*R); t=np.arange(m)/R; e=np.minimum(1,t/.003)*np.where(t<d,1,np.exp(-(t-d)/.018))
    f=(96+18*(j%3))*(1+.10*np.sin(2*np.pi*7*t)); ph=np.cumsum(f)/R; viz=np.sign(np.sin(2*np.pi*ph))*.5+((ph*2.01)%1-.5); viz=bp(viz,700,5200)
    kes=(rg.random(m//190+1)>.33).repeat(190)[:m]; cit=np.zeros(m); k=rg.integers(0,m,int(150*d/.12)); cit[k]=rg.normal(0,1,len(k)); cit=bp(cit,2500,12000)*9
    koy((viz*kes*.9+cit*.9+bp(rg.normal(0,1,m),3000,9000)*.16*kes)*e,a,g*.62,[-.5,.4,0,.5,-.3,.2][j])
    m2=int(.16*R); u=np.arange(m2)/R; koy(np.sin(2*np.pi*(95*u-150*u*u))*np.exp(-u/.045),a,g*.32)
# açılış: tatlı iki nota + çok hafif uğultu; kapanış: aşağı kayan ses
for f,t in((880,1.17),(1318.5,1.27)): u=np.arange(int(.7*R))/R; koy((np.sin(2*np.pi*f*u)+.3*np.sin(4*np.pi*f*u))*np.exp(-u/.16)*np.minimum(1,u/.004),t,.16)
h=((T>ACIK)&(T<KAPAN))*1.; h=np.convolve(h,np.ones(4800)/4800,"same"); y+=(np.sin(2*np.pi*100*T)*.5+np.sin(2*np.pi*200*T)*.35+bp(rg.normal(0,1,n),1800,2600)*.10)[:,None]*h[:,None]*.028
m=int(.2*R); u=np.arange(m)/R; koy(np.sin(2*np.pi*(1500*u-3200*u*u))*np.exp(-u/.07),3.1,.16)
y+=np.column_stack([bp(rg.normal(0,1,n),250,900)]*2)*.008
y=np.tanh(y*1.25); y*=.5/np.abs(y).max(); w=wave.open(sys.argv[1],"wb"); w.setnchannels(2); w.setsampwidth(2); w.setframerate(R); w.writeframes((y*32767).astype("<i2").tobytes()); w.close()
