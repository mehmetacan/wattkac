import sys; import os; D=os.environ["KLASOR"]+"/"; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import bpy; bpy.ops.wm.open_mainfile(filepath=D+"rain/rain.blend",use_scripts=False)
from ort import *; from faz import faz,canlan
MOD=sys.argv[1]; rig=bpy.data.objects["RIG-rain"]; pb=rig.pose.bones; up=bpy.context.view_layer.update; R=math.radians; coll=bpy.context.scene.collection
def cer(y,p): y=Vector(y).normalized(); z=-Vector(p); z=(z-z.dot(y)*y).normalized(); return Matrix((y.cross(z),y,z)).transposed()
def el(s,yer,q):
    b=pb["IK-Hand_Parent."+s]; A=q.to_matrix(); Q=A@cer((-1 if s=="R" else 1,0,0),(0,0,-1)).inverted(); m=(Q@b.bone.matrix_local.to_3x3()).to_4x4(); m.translation=yer; b.matrix=m; A=A.to_4x4(); A.translation=yer; return A
def dirsek(s,p): b=pb["IK-Pole-Forearm."+s]; m=b.matrix.copy(); m.translation=Vector(p); b.matrix=m; up()
def kivir(s,a):
    for n,v in a.items():
        for i,x in enumerate(v): pb[f"FK-{n}{i+1}.{s}"].rotation_euler.x=R(x)
dirsek("R",(-.42,.2,.85)); dirsek("L",(.42,.2,.85))
kivir("R",{"Index":(62,80,42),"Middle":(66,82,44),"Ring":(70,82,46),"Pinky":(72,80,46),"Thumb":(34,30,34)})
kivir("L",{"Index":(6,12,10),"Middle":(8,13,10),"Ring":(10,16,12),"Pinky":(13,22,16),"Thumb":(26,10,14)})
def kemik(s,n): return [rig.matrix_world@v for v in (pb[f"FK-{n}1.{s}"].head,pb[f"FK-{n}2.{s}"].head,pb[f"FK-{n}3.{s}"].head,pb[f"FK-{n}3.{s}"].tail)]
def yumruk():
    m=[sum(kemik("R",n),Vector())/4 for n in("Index","Middle","Ring","Pinky")]; return (m[1]+m[2])/2,(m[0]-m[3]).normalized()
def bos(n): o=bpy.data.objects.new(n,None); coll.objects.link(o); return o
def bagla(o,e): o.parent=e
# fincan: yerel z yukarı, kulp -x yönünde
F=bos("fincan"); ser=mat("#FFFFFF",.15,coat=.6)
pr=[(0,-.046),(.028,-.046),(.034,-.04),(.036,.046),(.0345,.048),(.033,.046),(.0315,-.036),(0,-.038)]; n=72; vs=[(r*math.cos(a*2*math.pi/n),r*math.sin(a*2*math.pi/n),z) for r,z in pr for a in range(n)]; me=bpy.data.meshes.new("f"); me.from_pydata(vs,[],[(i*n+a,i*n+(a+1)%n,(i+1)*n+(a+1)%n,(i+1)*n+a) for i in range(len(pr)-1) for a in range(n)]); [setattr(f,"use_smooth",True) for f in me.polygons]; o=bpy.data.objects.new("f",me); coll.objects.link(o); me.materials.append(ser); o.parent=F
bpy.ops.mesh.primitive_cylinder_add(radius=.0324,depth=.001,vertices=64,location=(0,0,.034)); bagla(ekle(mat("#4A2412",.12,coat=1)),F)
bpy.ops.mesh.primitive_torus_add(major_radius=.024,minor_radius=.0055,major_segments=48,location=(-.05,0,0),rotation=(R(90),0,0)); o=ekle(ser); o.scale=(1,1.35,1); bagla(o,F)
# telefon
T=bos("tel")
def kutu(b,m,p,e,bev,seg=4,rot=(0,0,0)):
    bpy.ops.mesh.primitive_cube_add(size=1,location=p,rotation=rot); o=bpy.context.object; o.scale=b; bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); o.data.materials.append(m); x=o.modifiers.new("b","BEVEL"); x.width=bev; x.segments=seg; bpy.ops.object.shade_auto_smooth() if False else None; o.parent=e; return o
kutu((.073,.15,.008),mat("#17306B",.22,coat=1),(0,0,0),T,.0035); kutu((.024,.03,.003),mat("#0A1024",.1,coat=1),(-.018,.052,.005),T,.001)
kutu((.068,.144,.0006),mat("#EAF3FF",.3,em=1.2),(0,0,-.0042),T,.0002,1)
# şarj istasyonu
I=bos("ist"); I.location=(.56,.3,0); I.rotation_euler=(0,0,R(-16)); bey=mat("#F4F6FA",.3,coat=.5); tur=mat("#0E7490",.3,coat=.5); koy=mat("#0A1024",.12,coat=1)
kutu((.46,.3,1.3),bey,(0,0,.65),I,.035,6); kutu((.4,.02,.34),koy,(0,-.15,1.06),I,.008); kutu((.462,.302,.05),tur,(0,0,.78),I,.02); kutu((.33,.004,.012),mat("#35E08A",.3,em=3),(0,-.162,.95),I,.002)
kutu((.1,.06,.16),koy,(-.1,-.17,.6),I,.02)
def simsek(e,p,s,m):
    cu=bpy.data.curves.new("s","CURVE"); cu.dimensions="2D"; cu.fill_mode="BOTH"; cu.extrude=.01; sp=cu.splines.new("POLY"); sp.points.add(5); sp.use_cyclic_u=True
    for q,(a,b) in zip(sp.points,((.12,.5),(-.3,-.08),(-.03,-.08),(-.12,-.5),(.3,.1),(.04,.1))): q.co=(a,b,0,1)
    o=bpy.data.objects.new("s",cu); cu.materials.append(m); coll.objects.link(o); o.parent=e; o.location=p; o.scale=(s,)*3; o.rotation_euler=(R(90),0,0)
simsek(I,(0,-.165,1.09),.2,mat("#FFCC14",.3,em=1.6))
FZ,GZ=faz(.27); FZ.location=(.5,.28,1.3); FZ.rotation_euler=(0,0,R(-12))
# ışık: gerçek sokak
w=bpy.data.worlds.new("w"); bpy.context.scene.world=w; w.use_nodes=True; nt=w.node_tree; e=nt.nodes.new("ShaderNodeTexEnvironment"); e.image=bpy.data.images.load(D+"hdr/sokak.hdr"); mp=nt.nodes.new("ShaderNodeMapping"); tc=nt.nodes.new("ShaderNodeTexCoord"); nt.links.new(tc.outputs["Generated"],mp.inputs[0]); nt.links.new(mp.outputs[0],e.inputs[0]); nt.links.new(e.outputs[0],nt.nodes["Background"].inputs[0]); mp.inputs["Rotation"].default_value=(0,0,R(float(sys.argv[2]))); nt.nodes["Background"].inputs[1].default_value=float(sys.argv[3]) if MOD!='s' else 2.3
alan(38,(-1.5,-2,2.5),(0,0,1.3),1,"#FFE6C6"); alan(40,(.4,1.7,2.4),(0,0,1.4),.8,"#FFD8AA")
kam=kamera((.15,-4.6,1.42),(.235,0,1.24),62,1.6)
qA=cer((.45,-1,.12),(1,.35,0)).to_quaternion(); qB=cer((.12,-.85,.5),(1,.18,.05)).to_quaternion(); pA=Vector((-.19,-.24,1.14)); Zb=Vector((0,.5,.86)).normalized(); pB=Vector((-.004,-.152,1.394))-Zb*.047-Vector((0,.86,-.5))*.034-qB.to_matrix()@Vector((0,.068,-.077))
qT=cer((-.3,-.3,1),(-.15,1,.32)).to_quaternion(); pT=Vector((.15,-.27,1.10))
KULP=.0735
yum=lambda a,b,t:(lambda x:x*x*x*(x*(6*x-15)+10))(max(0,min(1,(t-a)/(b-a))))
kaf=pb["FK-Head"]; kaf.rotation_mode="QUATERNION"; K0=kaf.bone.matrix_local.to_3x3()
from belir_zaman import guc
ISIK=bpy.data.objects.new("i",bpy.data.lights.new("i","POINT")); coll.objects.link(ISIK); ISIK.location=(.42,-.05,1.55); ISIK.data.color=lin("#8FE9FF")[:3]; ISIK.data.shadow_soft_size=.15
def ayar():
    global pB
    for _ in range(3):
        poz(2.4,0); m=F.matrix_world; Z=m.to_3x3().col[2]; d=Vector((0,1,-.1)); d=(d-d.dot(Z)*Z).normalized(); pB=pB+Vector((-.002,-.158,1.392))-(m.translation+Z*.047+d*.033)
def poz(t,_=1):
    k=0; u=yum(.62,.84,t)
    A=el("R",pA.lerp(pB,k)+Vector((0,-.03*math.sin(k*math.pi),0)),qA.slerp(qB,k)); L=el("L",pT+Vector((0,0,.003*math.sin(t*2.4))),qT); up()
    # kulp yumruğun boşluğundan geçer; fincan avucun baktığı yöndedir
    g0,Z=yumruk(); X=-(A.to_3x3()@Vector((0,0,1))); X=(X+A.to_3x3()@Vector((0,.25,0))); X=(X-X.dot(Z)*Z).normalized(); m=Matrix((X,Z.cross(X),Z)).transposed().to_4x4(); m.translation=g0+X*KULP; F.matrix_world=m
    # telefon avuç içi ile parmak uçlarına yaslanır
    i3,o3,p0=kemik("L","Index"),kemik("L","Ring"),L@Vector((0,.045,-.012)); Yt=((i3[3]+o3[3])/2-p0).normalized(); Nt=(L.to_3x3()@Vector((0,0,1))); Nt=(Nt-Nt.dot(Yt)*Yt).normalized(); Xt=Yt.cross(Nt); m=Matrix((Xt,Yt,Nt)).transposed().to_4x4(); m.translation=p0+Yt*.052-Nt*.0125+Xt*.004; T.matrix_world=m
    # baş: önce telefona, sonra Faz'a, sonra yuduma
    b=0; don=Euler((R(9*(1-u)+(-3)*u-3*b),R(3*math.sin(t*1.5)),R(7*(1-u)+16*u*(1-b))),"XYZ").to_matrix(); kaf.rotation_quaternion=(K0.inverted()@don@K0).to_quaternion()
    g=pb["TGT-Eyes"]; h=Vector((.12,-.75,1.05)).lerp(Vector((.75,-1.5,1.5)),u).lerp(Vector((-.05,-2.5,1.38)),b); m=g.bone.matrix_local.copy(); m.translation=h; g.matrix=m
    gu=.45-.5*yum(.6,.72,t)+1.05*yum(1.05,1.5,t); bl=max(math.exp(-((t-x)/.05)**2) for x in(.6,1.75,2.7))
    for s in "LR":
        pb["ACT-Lips_Corner."+s].location=((.004 if s=="L" else -.004)*gu,.013*gu,0); pb["MSTR-Eyebrow."+s].location.y=.011*yum(.6,.72,t)-.005*yum(1.1,1.5,t); pb["ACT-Eyelid_Upper."+s].location.y=-.03*bl-.004*k
    pb["MSTR-Jaw"].rotation_mode="XYZ"
    FZ.location.z=1.33+.012*math.sin(t*3.2); FZ.scale=(.29,)*3; FZ.rotation_euler=(0,R(3*math.sin(t*2.6)),R(-16)); canlan(FZ,t,math.exp(-((t-2.05)/.05)**2)); ISIK.data.energy=26*guc(t); up()
sc=bpy.context.scene; W,H,S=map(int,sys.argv[3:6]); KAT=sys.argv[6]; fz={FZ,*FZ.children_recursive}
for o in bpy.data.objects:
    if o.type in("LIGHT","CAMERA"): continue
    if (o in fz)!=(KAT=="faz"):
        o.driver_remove("hide_render"); o.hide_render=True
if KAT=="faz": sc.render.film_transparent=True
sc.render.use_persistent_data=True
import ort
for i in [int(x) for x in sys.argv[7].split(",")] if "," in sys.argv[7] else range(int(sys.argv[7]),int(sys.argv[8])):
    poz(i/24)
    if KAT=="faz":
        yol=D+f"kf/{i:04d}.png"; orj=sc.render.image_settings
        sc.render.engine="CYCLES"; ciz_png(yol,W,H,S)
    else: ciz(D+f"kb/{i:04d}.jpg",W,H,S)
