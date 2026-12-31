"""Beş dakikalık park: hareketli planlar. v/bin/python park_film.py <plan> <en> <boy> <örnek> <ilk> <son|virgüllü liste> [arka|faz]  → film/<plan>/kb/%04d.jpg (Faz: kf/%04d.png)"""
import sys; ARG=sys.argv[:]
from park import *
from belir_zaman import guc
SAAT={"A":2.1,"B":1.9,"C":1.7,"D":2.2,"S":1.0,"E":2.8}   # plan süreleri (sn)
KON={"A":(.12,1.75),"B":(.3,1.55),"C":(.1,1.4),"D":(.35,1.75),"S":(9,9),"E":(9,9)}   # konuşma aralığı
yum=lambda a,b,t:(lambda x:x*x*x*(x*(6*x-15)+10))(max(0,min(1,(t-a)/(b-a))))
def yay(a,t,s=7,f=15): u=t-a; return 0 if u<=0 else 1-math.exp(-s*u)*math.cos(f*u)
def konus(t,p):
    a,b=KON[p]; z=yum(a-.06,a+.06,t)*(1-yum(b-.08,b+.05,t)); return z*(3+12*abs(math.sin(t*9.7))*(.55+.45*math.sin(t*4.1+1)))
kirp=lambda t,*L: max(math.exp(-((t-x)/.05)**2) for x in L)
def el2(k,y,A,B,u):
    a,b=(cer(X[1],X[2]).to_quaternion() for X in(A,B)); q=a.slerp(b,max(0,min(1,u))).to_matrix(); p=Vector(A[0]).lerp(Vector(B[0]),u); k.el(y,p,q.col[1],-q.col[2]); return q,p
def tut2(A,B,u): q,p=el2(ka,"L",A,B,u); ka.son=q.to_4x4(); ka.son.translation=p; telefon()
def kiv(k,y,A,B,u): k.kivir(y,{n:tuple(a+(b-a)*u for a,b in zip(A[n],B[n])) for n in A})
TF=((.15,-.27,1.10),(-.3,-.3,1),(-.15,1,.32)); YR_=((-.34,-.04,.82),(-.05,-.1,-1),(1,0,0)); YL=((.34,-.04,.82),(.05,-.1,-1),(-1,0,0)); KR=((-.3,-.05,.85),(-.05,-.1,-1),(1,0,0))
def kapak(k,v): 
    for s in "LR": k.pb[("ACT-Eyelid_Upper." if k is ka else "MSTR-Eyelid_Upper.")+s].location.y=v
def nefes(t,h=1): return h*(1.1*math.sin(t*2.1)+.6*math.sin(t*5.3+1))
def planA(t):
    u=yay(.05,t,8,13); kn=konus(t,"A"); tut2(TF,((.17,-.27,1.12),TF[1],TF[2]),.5+.5*math.sin(t*3)); el2(ka,"R",((-.2,-.3,1.0),(.3,-.8,-.3),(.2,-.1,1)),((-.12,-.42,1.12),(.55,-.75,-.12),(-.2,-.1,1)),u); ka.bas(-4+.35*kn+nefes(t),2*math.sin(t*4),18); yuz(ka,-.7,(-.7,-.7),kn); kapak(ka,-.03*kirp(t,1.2)); bak(ka,(.6,.1,1.6))
    z=yum(.55,.85,t); er.bas(3+nefes(t+1),4,8*(1-z)-12*z); yuz(er,.8*z,(.3,.4+.6*z),0); kapak(er,-.004-.012*kirp(t,.62)); bak(er,(-.5,-.2,1.5) if z>.3 else (1.6,-1.5,1.5))
def planB(t):
    u=yay(.02,t,8,12); kn=konus(t,"B"); s=math.sin(t*6)*.06*yum(.5,.8,t)*(1-yum(1.3,1.6,t)); el2(er,"R",((-.36,-.2,1.0),(-.2,-.5,-.5),(.5,-.6,-.3)),((-.27+s*.3,-.36,1.36),(-.12+s,-.12,1),(-.1,-1,.05)),u); kiv(er,"R",RAHAT,ACIK,min(1,u)); er.bas(2+.3*kn+nefes(t),-6+3*math.sin(t*3),-3); yuz(er,1.7,(.2,.7),kn); kapak(er,-.004-.012*kirp(t,1.62)); bak(er,(-.5,-2.6,1.45))
def planC(t,sus=False):
    if sus:
        el2(ka,"R",((-.24,-.34,1.08),(-.3,-.7,.4),(.1,-.4,1)),((-.27,-.3,1.0),(-.25,-.8,.1),(.1,-.3,1)),yum(.1,.8,t)); tut2(TF,TF,0); ka.bas(-1+nefes(t,.4),9-5*yum(.35,.6,t),4); yuz(ka,-.9,(-.3,-.5),0); kapak(ka,-.006-.026*kirp(t,.38,.62)); bak(ka,(.7,-2.6,1.55)); return
    u=yay(.02,t,8,12); kn=konus(t,"C"); el2(ka,"R",((-.26,-.3,.98),(-.2,-.8,.1),(.1,-.3,1)),((-.2,-.36,1.14),(-.35,-.6,.55),(.1,-.5,1)),u); tut2(TF,((.17,-.28,1.13),(-.2,-.35,1),TF[2]),.5*u); ka.bas(-3+.35*kn+nefes(t),9*yum(0,.4,t),4+3*math.sin(t*2.5)); yuz(ka,-.1,(1.1,-.6),kn); kapak(ka,-.004-.03*kirp(t,1.5)); bak(ka,(.7,-2.6,1.6))
def planD(t):
    u=yay(.25,t,8,12); kn=konus(t,"D"); d=.04*math.sin(t*11)*yum(.7,.8,t)*(1-yum(1.3,1.5,t)); el2(er,"L",YL,((.3+d,-.27,1.27),(-.12+d,.05,1),(-.1,1,0)),u); kiv(er,"L",RAHAT,BASP,min(1,u)); el2(er,"R",YR_,YR_,0); er.bas(-3+.3*kn+nefes(t),7*yum(.2,.5,t),4+6*yum(1.7,2,t)); yuz(er,2,(-.1,1.1),kn); kapak(er,-.004-.012*kirp(t,.3,1.95)); bak(er,(-.3,-2.8,1.5))
ISIK=O.new("i",bpy.data.lights.new("i","POINT")); bpy.context.scene.collection.objects.link(ISIK); ISIK.data.color=lin("#8FE9FF")[:3]; ISIK.data.shadow_soft_size=.15; ISIK.data.energy=0
def planE(t):
    z=yum(.6,.82,t); m=yum(1.05,1.45,t); tut2(TF,TF,0); el2(ka,"R",KR,((-.27,-.2,1.12),(-.1,-.3,1),(.2,-1,0)),.8*yum(.6,.85,t)*(1-.6*yum(1.3,1.8,t))); kiv(ka,"R",RAHAT,ACIK,z); ka.bas(6*(1-z)-6*z+nefes(t),0,8*(1-z)+27*z); yuz(ka,-.6+1.9*m,(1.3*z,1.3*z),11*z*(1-m)+6*m); kapak(ka,-.012*(1-z)-.03*kirp(t,.58,2.1)); bak(ka,(.35,.1,1.6) if z>.35 else (-.1,-.7,1.15))
    FZ.location=(.24,.35,1.33+.012*math.sin(t*3.2)); FZ.scale=(.29,)*3; FZ.rotation_euler=(0,R(3*math.sin(t*2.6)),R(-16)); canlan(FZ,t,kirp(t,2.05)); ISIK.location=(.2,-.05,1.6); ISIK.data.energy=26*guc(t)
PL={"A":planA,"B":planB,"C":planC,"D":planD,"S":lambda t:planC(t,True),"E":planE}
YAK={"A":(0,.18,0),"B":(0,.22,0),"C":(0,.2,0),"D":(0,.3,0),"S":(0,.45,0),"E":(0,.12,0)}  # yavaş yaklaşan kamera
if __name__=="__main__":
    p=ARG[1]; W,H,N=map(int,ARG[2:5]); L=[int(x) for x in ARG[5].split(",")] if "," in ARG[5] else range(int(ARG[5]),int(ARG[6])); KAT=ARG[-1] if ARG[-1]=="faz" else "arka"; T.location=(0,0,-9); P["C" if p=="S" else p](); sc=bpy.context.scene; up()
    if p=="A": sc.camera.location.y-=.75
    if p=="B": K.location.x=-2.5
    if p=="E": sc.camera.location.x+=.05; AR.location.x=1.75; Y.location.x=1.2
    if p=="S": sc.camera.location+=Vector((0,.35,.03)); sc.camera.data.lens=66
    if p in "ABCDS": K.location.z=E.location.z=0
    ff={FZ,*FZ.children_recursive}
    for o in list(O):
        if o.type in("LIGHT","CAMERA"): continue
        if (o in ff)!=(KAT=="faz"): o.driver_remove("hide_render"); o.hide_render=True
        elif o in ff: o.hide_render=GIZLI[o]
    sc.render.film_transparent=KAT=="faz"; sc.render.use_persistent_data=True; k0=sc.camera.location.copy(); f0=sc.camera.data.dof.focus_distance; q=D+f"film/{p}/"; [os.makedirs(q+x,exist_ok=True) for x in("kb","kf","kare")]
    for i in L:
        t=i/24; PL[p](t); d=YAK[p][1]*t/SAAT[p]; sc.camera.location=k0+Vector((0,d,0)); sc.camera.data.dof.focus_distance=f0-d; up()
        (ciz_png(q+f"kf/{i:04d}.png",W,H,N) if KAT=="faz" else ciz(q+f"kb/{i:04d}.jpg",W,H,N))
