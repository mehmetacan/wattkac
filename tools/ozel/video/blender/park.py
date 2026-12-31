# "Beş dakikalık park" kareleri: v/bin/python park.py <plan harfleri> <en> <boy> <örnek>
import sys,os; D=os.environ["KLASOR"]+"/"; sys.path.insert(0,D); sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import bpy; bpy.ops.wm.open_mainfile(filepath=D+"sahne.blend",use_scripts=False)
from ort import *; from faz import canlan; from kisi import *
ka,er=ikili(); K,E=ka.rig,er.rig; O=bpy.data.objects; FZ,AR,IS,Y=O["FZ"],O["AR"],O["IS"],O["YR"]
YUM={"Index":(66,82,50),"Middle":(68,84,50),"Ring":(70,84,50),"Pinky":(72,82,50)}
BASP={**YUM,"Thumb":(-8,-6,-4)}
ISARET={**YUM,"Index":(2,4,3),"Thumb":(30,30,24)}
def yuz(k,guz=0,kas=(0,0),cene=0,kapak=0):
    r=k is ka
    for i,s in enumerate("LR"):
        k.pb["ACT-Lips_Corner."+s].location=((.004 if s=="L" else -.004)*guz,.013*guz,0) if r else (0,.011*guz,0)
        k.pb["MSTR-Eyebrow."+s].location.y=kas[i]*.012; (k.pb["ACT-Eyelid_Upper."+s] if r else k.pb["MSTR-Eyelid_Upper."+s]).location.y=-.01*kapak
    j=k.pb["MSTR-Jaw" if r else "Jaw"]; j.rotation_mode="XYZ"; j.rotation_euler.x=R(cene)
def bak(k,p,en=17):
    """Göz hedefi başın baktığı yönden en çok `en` derece sapar (yoksa göz bebeği kaybolur)."""
    b=k.pb["FK-Head"]; up(); q=b.matrix.to_3x3()@b.bone.matrix_local.to_3x3().inverted(); g=q@Vector((0,-1,0)); c=b.matrix.translation+q@Vector((0,-.08,.1)); h=(k.rig.matrix_world.inverted()@Vector(p)-c).normalized(); a=h.angle(g)
    if a>R(en): h=g.slerp(h,R(en)/a)
    k.goz(c+h*1.6)
# kadının telefonu
T=O.new("tel",None); bpy.context.scene.collection.objects.link(T)
def kutu(b,m,p,bev,seg=4):
    bpy.ops.mesh.primitive_cube_add(size=1,location=p); o=bpy.context.object; o.scale=b; bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); o.data.materials.append(m); x=o.modifiers.new("b","BEVEL"); x.width=bev; x.segments=seg; o.parent=T
kutu((.073,.15,.008),mat("#17306B",.22,coat=1),(0,0,0),.0035); kutu((.024,.03,.003),mat("#0A1024",.1,coat=1),(-.018,.052,.005),.001); kutu((.068,.144,.0006),mat("#EAF3FF",.3,em=1.2),(0,0,-.0042),.0002,1)
def telefon():
    kk=lambda n:[ka.pb[f"FK-{n}3.L"].tail.copy()]; b=ka.pb["IK-Hand_Parent.L"]; A=ka.son; p0=A@Vector((0,.045,-.012)); Yt=((kk("Index")[0]+kk("Ring")[0])/2-p0).normalized(); N=A.to_3x3()@Vector((0,0,1)); N=(N-N.dot(Yt)*Yt).normalized(); X=Yt.cross(N); m=Matrix((X,Yt,N)).transposed().to_4x4(); m.translation=p0+Yt*.052-N*.0125+X*.004; T.matrix_world=K.matrix_world@m
def tut(yer,yon,avuc): ka.el("L",yer,yon,avuc); ka.son=cer(yon,avuc).to_4x4(); ka.son.translation=Vector(yer); ka.kivir("L",TEL); ka.dirsek("L",(.42,.2,.85)); up(); telefon()
def yer(kx,ky,kr,ex,ey,er_,ix=0,iy=.95): K.location=(kx,ky,0); K.rotation_euler=(0,0,R(kr)); E.location=(ex,ey,0); E.rotation_euler=(0,0,R(er_)); IS.location=(ix,iy,0); FZ.location=(ix,iy,1.3); up()
AR.scale=(.56,)*3; AR.location=(.55,3.2,0); AR.rotation_euler=(0,0,R(-28)); Y.location=(.55,3.2,0); Y.rotation_euler=(0,0,R(-28)); bpy.context.scene.world.node_tree.nodes["cevir"].inputs["Rotation"].default_value=(0,0,R(60))
alan(60,(-1.8,-2.4,2.8),(0,0,1.2),1.2,"#FFE6C6"); alan(45,(1.6,1.2,2.6),(0,0,1.4),.8,"#FFD8AA")
GIZLI={o:o.hide_render for o in [FZ]+list(FZ.children_recursive)}
def faz_goster(v):
    for o,g in GIZLI.items(): o.hide_render=g if v else True
def adam_rahat(): er.el("L",(.34,-.04,.82),(.05,-.1,-1),(-1,0,0)); er.kivir("L",RAHAT); er.dirsek("L",(.6,.6,1.1))
def A():   # geniş: "Abi, burası şarj yeri!"
    yer(-.52,-.1,34,.62,.15,-34); tut((.15,-.27,1.10),(-.3,-.3,1),(-.15,1,.32))
    ka.el("R",(-.12,-.42,1.12),(.55,-.75,-.12),(-.2,-.1,1)); ka.kivir("R",ACIK); ka.dirsek("R",(-.6,.1,.8)); ka.bas(-4,0,18); yuz(ka,-.7,(-.7,-.7),13); bak(ka,(.6,.1,1.6))
    adam_rahat(); er.el("R",(-.34,-.04,.82),(-.05,-.1,-1),(1,0,0)); er.kivir("R",RAHAT); er.dirsek("R",(-.6,.6,1.1)); er.bas(3,4,-10); yuz(er,.8,(.5,.9),0,.5); bak(er,(-.5,-.2,1.5)); kamera((0,-6.3,1.4),(.02,.4,1.08),50,3.2,6.3)
def B():   # adam: "Beş dakika duracağım."
    yer(-.75,-.3,34,.12,.1,-16); er.el("R",(-.27,-.36,1.36),(-.12,-.12,1),(-.1,-1,.05)); er.kivir("R",ACIK); er.dirsek("R",(-.62,.2,.85)); adam_rahat(); er.bas(2,-6,-3); yuz(er,1.7,(.2,.7),9,.6); bak(er,(-.5,-2.6,1.45)); kamera((-.1,-3.4,1.5),(.06,.1,1.36),62,2.4)
def C():   # kadın: "Araban elektrikli mi?"
    yer(-.06,0,20,1.3,.6,-34); tut((.15,-.27,1.10),(-.3,-.3,1),(-.15,1,.32)); ka.el("R",(-.2,-.36,1.14),(-.35,-.6,.55),(.1,-.5,1)); ka.kivir("R",RAHAT); ka.dirsek("R",(-.55,.2,.8)); ka.bas(-3,9,4); yuz(ka,-.1,(1.1,-.6),9,.4); bak(ka,(.7,-2.6,1.6)); kamera((.05,-3.2,1.45),(-.02,0,1.3),62,2.4)
def Dd():  # adam: "Camları elektrikli."
    yer(-1.2,-.3,34,-.1,.1,-10); er.el("R",(-.3,-.24,1.2),(-.75,-.45,.1),(.1,.35,-1)); er.kivir("R",RAHAT); er.dirsek("R",(-.62,.2,.85)); er.el("L",(.3,-.27,1.27),(-.12,.05,1),(-.1,1,0)); er.kivir("L",BASP); er.dirsek("L",(.65,.3,.85)); er.el("R",(-.34,-.04,.82),(-.05,-.1,-1),(1,0,0)); er.dirsek("R",(-.6,.6,1.1)); er.bas(-3,7,4); yuz(er,2,(-.1,1.1),11,.6); bak(er,(-.3,-2.8,1.5)); kamera((-.05,-3.5,1.45),(.03,.1,1.3),58,2.6)
def Ee():  # Faz: "Yakında boş soket var, gel!"
    yer(-.33,0,34,2.5,.4,-34,.24,.35); tut((.15,-.27,1.10),(-.3,-.3,1),(-.15,1,.32)); ka.el("R",(-.3,-.05,.85),(-.05,-.1,-1),(1,0,0)); ka.kivir("R",RAHAT); ka.dirsek("R",(-.5,.5,1)); ka.bas(-5,0,26); yuz(ka,1.2,(1,1),9); bak(ka,(.35,.1,1.62)); canlan(FZ,.9,0); FZ.rotation_euler=(0,0,R(-14)); kamera((.03,-4.0,1.45),(.03,.1,1.27),54,2.8)
P={"A":A,"B":B,"C":C,"D":Dd,"E":Ee}
if __name__=="__main__":
    W,H,S=map(int,sys.argv[2:5])
    for h in sys.argv[1]:
        faz_goster(h=="E"); T.location=(0,0,-9); P[h](); up(); ciz(D+f"p{h}.jpg",W,H,S)
