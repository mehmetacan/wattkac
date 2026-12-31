"""Kurşun kalem sesi: gerçek kaydı (OpenGameArt "Pencil Sounds", CC0) vuruşlarına ayırıp yazıların çıktığı saniyelere dizer. python kalem_ses.py <pencil_write.flac> <çıktı.wav> <süre>"""
import sys,subprocess,numpy as np
from scipy.io import wavfile
from scipy.ndimage import gaussian_filter1d
SR=48000; a=np.frombuffer(subprocess.run(["ffmpeg","-v","error","-i",sys.argv[1],"-ac","1","-ar",str(SR),"-af","highpass=f=180","-f","f32le","-"],capture_output=True,check=True).stdout,np.float32).astype(float)
z=gaussian_filter1d(np.abs(a),SR*.006); es=np.percentile(z,99)*.10; ac=z>es; k=np.flatnonzero(np.diff(np.r_[0,ac.astype(int),0])); V=[(b,s) for b,s in zip(k[::2],k[1::2]) if s-b>SR*.025]
print("vuruşlar",[(round(b/SR,2),round((s-b)/SR,2)) for b,s in V])
P=[a[max(0,b-int(.006*SR)):s+int(.02*SR)] for b,s in V]; P=[p/np.sqrt((p**2).mean()) for p in P]
YAZI=[(.3,1.0),(1.35,2.25),(2.6,3.5),(3.85,4.5),(4.7,5.0),(6.7,7.5)]; TIK=[(1.08,1.3),(2.33,2.55),(3.58,3.8),(8.0,8.25)]
rg=np.random.default_rng(3); T=float(sys.argv[3]); o=np.zeros(int(T*SR)+SR); son=-1
def koy(p,t,g,h):
    q=np.interp(np.arange(0,len(p)-1,h),np.arange(len(p)),p); n=int(.004*SR); m=min(int(.018*SR),len(q)//3); q[:n]*=np.linspace(0,1,n); q[-m:]*=np.linspace(1,0,m); i=int(t*SR); o[i:i+len(q)]+=q*g; return len(q)/SR
for b,s in YAZI:
    t=b
    while t<s-.03:
        j=rg.choice([x for x in range(len(P)) if x!=son or len(P)==1]); son=j; p=P[j]; m=int(min(len(p),max(.06,min(s-t+.03,rg.uniform(.09,.2)))*SR)); k=rg.integers(0,max(1,len(p)-m+1)); t+=koy(p[k:k+m],t,rg.uniform(.7,1.1),rg.uniform(.94,1.08))*rg.uniform(.86,1.02)
for b,s in TIK:
    p=max(P,key=len); koy(p[:int(.07*SR)],b,1.0,1.12); koy(p[-int(.15*SR):] if len(p)>.15*SR else p,b+.075,1.35,1.02)
o=o[:int(T*SR)]; o=np.tanh(o/np.percentile(np.abs(o)[np.abs(o)>1e-4],99.5)*1.1)*.5; wavfile.write(sys.argv[2],SR,(np.stack([o,o],1)*32767).astype("int16"))
