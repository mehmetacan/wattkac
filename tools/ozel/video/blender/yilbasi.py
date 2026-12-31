"""Yılbaşı: aydınlık odada ayakta duran defter ("2027 Tasarruf Planı") ve Faz. v/bin/python yilbasi.py <en> <boy> <örnek> <ilk> <son|virgüllü> [faz]"""
import sys,os; D=os.environ["KLASOR"]+"/"; sys.path.insert(0,D); sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import bpy; bpy.ops.wm.read_factory_settings(use_empty=True)
from ort import *; from faz import faz,canlan; from belir_zaman import guc
R=math.radians; A=sys.argv; YD=D+"yil/"; KAT=A[-1]=="faz"; FB=124  # Faz katmanının ilk karesi (belirme 0,55 sn sonra)
sc=bpy.context.scene
def kutu(b,m,p,bev,e=None,seg=4):
    bpy.ops.mesh.primitive_cube_add(size=1,location=p); o=bpy.context.object; o.scale=b; bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); o.data.materials.append(m); x=o.modifiers.new("b","BEVEL"); x.width=bev; x.segments=seg; o.parent=e; return o
def doku(m,yol,g,renk=True,olc=1):
    nt=m.node_tree; t=nt.nodes.new("ShaderNodeTexImage"); t.image=bpy.data.images.load(yol); t.image.colorspace_settings.name="sRGB" if renk else "Non-Color"; nt.links.new(t.outputs[0],nt.nodes["Principled BSDF"].inputs[g])
    c=nt.nodes.new("ShaderNodeTexCoord"); mp=nt.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value=(olc,)*3; nt.links.new(c.outputs["UV"],mp.inputs[0]); nt.links.new(mp.outputs[0],t.inputs[0]); return t
# masa
bpy.ops.mesh.primitive_plane_add(size=9,location=(0,2.6,0)); ma=mat("#C79A66",.45,coat=.25); doku(ma,YD+"oak_veneer_01/Diffuse.jpg","Base Color",olc=3); doku(ma,YD+"oak_veneer_01/Rough.jpg","Roughness",False,3); bpy.context.object.data.materials.append(ma)
# defter: arkaya yaslı
N=bpy.data.objects.new("defter",None); sc.collection.objects.link(N); N.rotation_euler=(R(-11),0,0); N.location=(0,0,.02)
kutu((2.14,.05,2.62),mat("#0E7490",.4,coat=.4),(0,.075,1.31),.03,N); kutu((2.04,.05,2.5),mat("#FBF8EE",.8),(0,.03,1.3),.012,N)
bpy.ops.mesh.primitive_plane_add(size=1); sf=bpy.context.object; sf.scale=(2.02,2.424,1); sf.rotation_euler=(R(90),0,0); sf.location=(0,-.001,1.3); sf.parent=N; ms=mat("#FFFFFF",.75); ST=doku(ms,YD+"sayfa/0000.png","Base Color"); ST.extension="EXTEND"; sf.data.materials.append(ms)
tel=mat("#D9DEE4",.2,met=1)
for i in range(17):
    x=-.92+i*.115; bpy.ops.mesh.primitive_torus_add(major_radius=.062,minor_radius=.0085,major_segments=28,minor_segments=8,location=(x,.04,2.6),rotation=(0,R(90),0)); o=ekle(tel); o.parent=N
# süsler
def top(p,r,c,met=0,rou=.12):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48,ring_count=24,radius=r,location=(p[0],p[1],r)); ekle(mat(c,rou,coat=1,met=met)); bpy.ops.mesh.primitive_cylinder_add(radius=r*.2,depth=r*.24,location=(p[0],p[1],2*r+r*.06)); ekle(mat("#E3B653",.2,met=1)); bpy.ops.mesh.primitive_torus_add(major_radius=r*.12,minor_radius=r*.022,location=(p[0],p[1],2*r+r*.28),rotation=(R(90),0,R(30))); ekle(mat("#E3B653",.2,met=1))
top((-.86,-.42),.21,"#C4281B"); top((-.5,-.62),.13,"#E8B93A",.9,.22); top((.98,-.35),.17,"#0E7490"); top((-1.25,.5),.26,"#E8B93A",.9,.25)
rg=__import__("random").Random(5); isik=mat("#FFD27A",.3,em=9); tl=mat("#2E5B3C",.6)
P=[(-1.6+i*.2,-.86+.09*math.sin(i*1.7)+.05*math.sin(i*.6),.02) for i in range(18)]; cu=bpy.data.curves.new("k","CURVE"); cu.dimensions="3D"; cu.bevel_depth=.007; s=cu.splines.new("BEZIER"); s.bezier_points.add(len(P)-1)
for q,p in zip(s.bezier_points,P): q.co=p; q.handle_left_type=q.handle_right_type="AUTO"
o=bpy.data.objects.new("k",cu); cu.materials.append(tl); sc.collection.objects.link(o)
for p in P[::2]: bpy.ops.mesh.primitive_uv_sphere_add(segments=20,ring_count=12,radius=.026,location=(p[0],p[1]-.01,.035)); ekle(isik)
# kalem
K=bpy.data.objects.new("kalem",None); sc.collection.objects.link(K); K.location=(.42,-.6,.036); K.rotation_euler=(0,0,R(-17))
for r,d,x,c in((.036,.8,0,"#FFCC14"),(.037,.07,.43,"#D9DEE4"),(.036,.09,.51,"#E58A8A")): bpy.ops.mesh.primitive_cylinder_add(vertices=6 if c=="#FFCC14" else 32,radius=r,depth=d,location=(x,0,0),rotation=(0,R(90),0)); o=ekle(mat(c,.35,coat=.4),c!="#FFCC14"); o.parent=K
bpy.ops.mesh.primitive_cone_add(vertices=32,radius1=.035,radius2=.007,depth=.12,location=(-.46,0,0),rotation=(0,R(-90),0)); ekle(mat("#E8C79A",.7)).parent=K; bpy.ops.mesh.primitive_cone_add(vertices=16,radius1=.0085,radius2=0,depth=.03,location=(-.53,0,0),rotation=(0,R(-90),0)); ekle(mat("#1B2A55",.4)).parent=K
FZ,_=faz(.5); FY=(-.3,.0,2.66)
w=bpy.data.worlds.new("w"); sc.world=w; w.use_nodes=True; nt=w.node_tree; e=nt.nodes.new("ShaderNodeTexEnvironment"); e.image=bpy.data.images.load(YD+"oda/a.hdr"); mp=nt.nodes.new("ShaderNodeMapping"); tc=nt.nodes.new("ShaderNodeTexCoord"); nt.links.new(tc.outputs["Generated"],mp.inputs[0]); nt.links.new(mp.outputs[0],e.inputs[0]); nt.links.new(e.outputs[0],nt.nodes["Background"].inputs[0]); mp.inputs["Rotation"].default_value=(0,0,R(float(os.environ.get("DON","187")))); nt.nodes["Background"].inputs[1].default_value=float(os.environ.get("ISI","1.3"))
alan(95,(-2.2,-3.2,3.6),(0,0,1.4),1.6,"#FFF1DC"); alan(60,(2.4,1.6,3.4),(0,0,1.8),1,"#FFD9A0")
ISIK=bpy.data.objects.new("i",bpy.data.lights.new("i","POINT")); sc.collection.objects.link(ISIK); ISIK.location=(-.3,-.5,2.9); ISIK.data.color=lin("#8FE9FF")[:3]; ISIK.data.shadow_soft_size=.2
kam=kamera((0,-8.4,2.2),(0,0,1.62),43,1.1,8.3); k0=kam.location.copy()
sc.view_settings.exposure=.3
if __name__=="__main__":
    W,H,S=map(int,A[1:4]); L=[int(x) for x in A[4].split(",")] if "," in A[4] else range(int(A[4]),int(A[5])); ff={FZ,*FZ.children_recursive}
    for o in bpy.data.objects:
        if o.type not in("LIGHT","CAMERA") and (o in ff)!=KAT: o.driver_remove("hide_render"); o.hide_render=True
    sc.render.film_transparent=KAT; sc.render.use_persistent_data=True
    for i in L:
        t=i/24; ST.image.filepath=YD+f"sayfa/{i:04d}.png"; ST.image.reload(); y=t-FB/24; ISIK.data.energy=60*guc(y) if y>0 else 0
        FZ.location=(FY[0],FY[1],FY[2]+.02*math.sin(t*3.2)); FZ.rotation_euler=(0,R(3*math.sin(t*2.6)),R(8+8*math.sin(t*1.1))); canlan(FZ,max(0,y),math.exp(-((y-1.3)/.05)**2)+math.exp(-((y-3.1)/.05)**2))
        kam.location=k0+Vector((.05*math.sin(t*.5),.09*t,0)); bpy.context.view_layer.update()
        (ciz_png(YD+f"film/kf/{i-FB:04d}.png",W,H,S) if KAT else ciz(YD+f"film/kb/{i:04d}.jpg",W,H,S))
