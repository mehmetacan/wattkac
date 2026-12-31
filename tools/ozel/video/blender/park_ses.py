"""Beş dakikalık park: ses kurgusu. python park_ses.py <klasör> → film/ses.wav, film/agiz.json (plan başına 24 kare/sn ağız açıklığı). Klasörde park_ses/{k,e,e2,f}.mp3 ve vizt.wav bulunur."""
import sys,json,subprocess,numpy as np
from scipy.io import wavfile
SR=48000; K=sys.argv[1]+"/"; MUZIK=sys.argv[2] if len(sys.argv)>2 else None
SAAT={"A":2.45,"B":1.7,"C":1.65,"D":1.9,"S":1.0,"E":2.8}; BAS={}; s=0
for p,d in SAAT.items(): BAS[p]=s; s+=d
EK=s; SON=EK+3.3; T=SON+2.5
SOZ=[("A",.1,"k",0,2.19),("B",.28,"e",0,1.07),("C",.1,"k",2.89,4.26),("D",.4,"e2",0,1.24),("E",1.0,"f",.3,1.88),("SON",.15,"f",2.66,4.1)]; BAS["SON"]=SON
def oku(f,af="anull"): return np.frombuffer(subprocess.run(["ffmpeg","-v","error","-i",f,"-af",af,"-ac","1","-ar",str(SR),"-f","f32le","-"],capture_output=True,check=True).stdout,np.float32).astype(float)
kay={a:oku(K+f"park_ses/{a}.mp3","loudnorm=I=-15:TP=-2") for a in ("k","e","e2","f")}; N=int(T*SR); o=np.zeros(N); agiz={}
for p,b,a,c,d in SOZ:
    q=kay[a][int(c*SR):int(d*SR)].copy(); n=int(.012*SR); q[:n]*=np.linspace(0,1,n); q[-n:]*=np.linspace(1,0,n); q/=np.sqrt((q[np.abs(q)>.02]**2).mean())/.15; i=int((BAS[p]+b)*SR); q=q[:N-i]; o[i:i+len(q)]+=q
    if p in SAAT:
        x=np.zeros(int(SAAT[p]*SR)+SR); j=int(b*SR); x[j:j+len(q)]=q; e=np.array([np.sqrt((x[int(max(0,(k/24-.02)*SR)):int((k/24+.03)*SR)]**2).mean()) for k in range(int(SAAT[p]*24)+2)]); agiz[p]=[round(float(v),3) for v in np.clip(e/np.percentile(e[e>.01],88),0,1)]
kon=np.convolve(np.abs(o),np.ones(SR//5)/(SR//5),"same"); kis=1-.72*np.clip(kon/.03,0,1)
v=oku(K+"vizt.wav")[:int(2.4*SR)]; v[-SR//2:]*=np.linspace(1,0,SR//2); i=int(BAS["E"]*SR); o[i:i+len(v)]+=v*.62
def tik(t,f=1500,g=.16): u=np.arange(int(.09*SR))/SR; i=int(t*SR); o[i:i+len(u)]+=g*np.sin(2*np.pi*f*u)*np.exp(-u/.014)
tik(EK+.78); tik(EK+1.72)
for j,f in enumerate((659,880)): u=np.arange(int(.8*SR))/SR; i=int((EK+2.3+.09*j)*SR); o[i:i+len(u)]+=.07*np.sin(2*np.pi*f*u)*np.exp(-u/.2)
if MUZIK:
    m=oku(MUZIK,"loudnorm=I=-24:TP=-6")[:N]; m=np.pad(m,(0,N-len(m))); m[-SR:]*=np.linspace(1,0,SR); o+=m*kis
o=np.tanh(o*1.25)*.8; wavfile.write(K+"film/ses.wav",SR,(np.stack([o,o],1)*32767).astype("int16")); json.dump({"SAAT":SAAT,"SOZ":[[p,b,b+d-c] for p,b,a,c,d in SOZ],"agiz":agiz},open(K+"film/agiz.json","w")); print("süre",T,BAS)
