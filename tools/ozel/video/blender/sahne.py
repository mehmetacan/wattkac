import sys,os; D=os.environ["KLASOR"]+"/"; sys.path.insert(0,D); sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import bpy; bpy.ops.wm.open_mainfile(filepath=D+"rain/rain.blend",use_scripts=False)
from ort import *; from faz import faz,canlan
R=math.radians; coll=bpy.context.scene.collection; up=bpy.context.view_layer.update
with bpy.data.libraries.load(D+"snowx/Snow v4.3/snow_v4.3.blend") as (a,b): SC=[c for c in a.collections if c.lower() in("ch-snow","snow","char-snow")]; print("KOL",a.collections); b.collections=SC
for c in b.collections: coll.children.link(c)
K=bpy.data.objects["RIG-rain"]; E=bpy.data.objects["RIG-Snow"]
from kisi import *
# benzinli araba (Vroum Car, CC0)
once=set(bpy.data.objects); bpy.ops.import_scene.fbx(filepath=D+"oga/vroum/ic/VroumCar.fbx"); AR=bpy.data.objects.new("araba",None); coll.objects.link(AR)
MR={"Base":mat("#C4281B",.32,coat=1),"Glass":mat("#9FC4D6",.04,tr=.85),"Light01":mat("#FFF3C4",.15,coat=1,em=.35),"Light02":mat("#FF9A2E",.2,coat=1),"Light03":mat("#B3151A",.2,coat=1),"Metal":mat("#D8DCE2",.16,met=1),"Plates":mat("#F6F6F2",.4),"PlateTextures":mat("#F6F6F2",.4),"DarkPlastic":mat("#1B1D22",.45),"Klaxon":mat("#C4281B",.3),"MetalPlaxon":mat("#E0B45A",.2,met=1),"Rub":mat("#17181B",.75),"Wheel":mat("#D8DCE2",.2,met=1)}
for o in set(bpy.data.objects)-once-{AR}:
    if o.type=="MESH":
        for i,m in enumerate(o.data.materials): o.data.materials[i]=MR[m.name.split(".")[0]]
    if not o.parent: o.parent=AR
def kutu(b,m,p,e,bev,seg=4):
    bpy.ops.mesh.primitive_cube_add(size=1,location=p); o=bpy.context.object; o.scale=b; bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); o.data.materials.append(m); x=o.modifiers.new("b","BEVEL"); x.width=bev; x.segments=seg; o.parent=e; return o
def simsek(e,p,s,m,yat=False):
    cu=bpy.data.curves.new("s","CURVE"); cu.dimensions="2D"; cu.fill_mode="BOTH"; cu.extrude=.002; sp=cu.splines.new("POLY"); sp.points.add(5); sp.use_cyclic_u=True
    for q,(a,b) in zip(sp.points,((.12,.5),(-.3,-.08),(-.03,-.08),(-.12,-.5),(.3,.1),(.04,.1))): q.co=(a,b,0,1)
    o=bpy.data.objects.new("s",cu); cu.materials.append(m); coll.objects.link(o); o.parent=e; o.location=p; o.scale=(s,)*3; o.rotation_euler=(0 if yat else R(90),0,0); return o
# şarj istasyonu
I=bpy.data.objects.new("ist",None); coll.objects.link(I); bey=mat("#F4F6FA",.3,coat=.5); tur=mat("#0E7490",.3,coat=.5); koyu=mat("#0A1024",.12,coat=1)
kutu((.46,.3,1.3),bey,(0,0,.65),I,.035,6); kutu((.4,.02,.34),koyu,(0,-.15,1.06),I,.008); kutu((.462,.302,.05),tur,(0,0,.78),I,.02); kutu((.33,.004,.012),mat("#35E08A",.3,em=3),(0,-.162,.95),I,.002); kutu((.1,.06,.16),koyu,(-.1,-.17,.6),I,.02); simsek(I,(0,-.165,1.09),.2,mat("#FFCC14",.3,em=1.6))
# zemin: asfalt ve yeşil şarj yeri çizgisi
bpy.ops.mesh.primitive_plane_add(size=30,location=(0,8,0)); z=bpy.context.object; ma=mat("#777777",.8); nt=ma.node_tree; bs=nt.nodes["Principled BSDF"]; tc=nt.nodes.new("ShaderNodeTexCoord"); mp=nt.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value=(12,12,12); nt.links.new(tc.outputs["UV"],mp.inputs[0])
for f,g in(("Diffuse","Base Color"),("Rough","Roughness")): t=nt.nodes.new("ShaderNodeTexImage"); t.image=bpy.data.images.load(D+f"asf/{f}.jpg"); t.image.colorspace_settings.name="sRGB" if f=="Diffuse" else "Non-Color"; nt.links.new(mp.outputs[0],t.inputs[0]); nt.links.new(t.outputs[0],bs.inputs[g])
z.data.materials.append(ma); Y=bpy.data.objects.new("yer",None); coll.objects.link(Y); ye=mat("#2FA36B",.7); bz=mat("#F2F5F0",.7)
kutu((4.7,2.5,.004),ye,(0,0,.002),Y,.001,1)
for p,b in(((0,1.25,.004),(4.8,.09,.006)),((0,-1.25,.004),(4.8,.09,.006)),((2.4,0,.004),(.09,2.5,.006)),((-2.4,0,.004),(.09,2.5,.006))): kutu(b,bz,p,Y,.001,1)
FZ,GZ=faz(.27)
# ışık: gerçek sokak
w=bpy.data.worlds.new("w"); bpy.context.scene.world=w; w.use_nodes=True; nt=w.node_tree; e=nt.nodes.new("ShaderNodeTexEnvironment"); e.image=bpy.data.images.load(D+"hdr/sokak.hdr"); wm=nt.nodes.new("ShaderNodeMapping"); tc=nt.nodes.new("ShaderNodeTexCoord"); nt.links.new(tc.outputs["Generated"],wm.inputs[0]); nt.links.new(wm.outputs[0],e.inputs[0]); nt.links.new(e.outputs[0],nt.nodes["Background"].inputs[0]); nt.nodes["Background"].inputs[1].default_value=2.3
if __name__=="__main__":
    for n,o in(("FZ",FZ),("AR",AR),("IS",I),("YR",Y)): o.name=n
    bpy.context.scene.world.name="sokak"; wm.name="cevir"; bpy.ops.wm.save_as_mainfile(filepath=D+"sahne.blend"); print("KAYIT")
