"""Bozuk numarası: hareketli planlar (A istasyon öksürür, B kadın, C rapor, S sessiz bakış, E Faz). v/bin/python hasta_film.py <plan> <en> <boy> <örnek> <ilk> <son|liste> [faz]  → hasta/film/<plan>/
Önce: KLASOR/hasta/saat.json (süreler, konuşma aralıkları) ve hasta_yuz.cjs (ekrandaki yüz)."""
import park_film as F
from park_film import *
HD=D+"hasta/"; SV=json.load(open(HD+"saat.json")); SAAT=SV["SAAT"]; KON=SV["KON"]
def kon(t,p):
    if SV.get("agiz"): F.SV=SV; return konus(t,p)
    a,b=KON.get(p,(9,9)); return 2+11*abs(math.sin(t*10.3))*(.6+.4*math.sin(t*4.7)) if a<t<b else 0
def boya(e,yeni):   # arabanın kırmızısı değişir (bu kez kadının kendi aracı)
    es=lin("#C4281B")
    for o in e.children_recursive:
        for s in o.material_slots:
            b=s.material and s.material.node_tree.nodes.get("Principled BSDF")
            if b and all(abs(x-y)<.004 for x,y in zip(b.inputs[0].default_value,es)): b.inputs[0].default_value=lin(yeni)
boya(AR,"#2E86B8")
def levha(ad,yol,b,p,g):
    bpy.ops.mesh.primitive_plane_add(size=1,rotation=(R(90),0,0)); o=bpy.context.object; o.name=ad; o.scale=(b[0],b[1],1); bpy.ops.object.transform_apply(location=False,rotation=True,scale=True); m=bpy.data.materials.new(ad); m.use_nodes=True; n=m.node_tree; bs=n.nodes["Principled BSDF"]; tx=n.nodes.new("ShaderNodeTexImage"); tx.image=bpy.data.images.load(yol); bs.inputs["Roughness"].default_value=.5
    n.links.new(tx.outputs[0],bs.inputs["Emission Color" if g else "Base Color"]); bs.inputs["Emission Strength"].default_value=g
    if g: bs.inputs["Base Color"].default_value=(.004,.006,.015,1)
    o.data.materials.append(m); o.parent=IS; o.location=p; return o,tx
for o in list(IS.children):   # şimşek ve yeşil çizgi gider, yerine yüz ve kırmızı ışık gelir
    if o.type=="CURVE": o.hide_render=True
    b=o.type=="MESH" and o.data.materials[0].node_tree.nodes.get("Principled BSDF")
    if b and b.inputs["Emission Strength"].default_value==3: b.inputs["Emission Color"].default_value=b.inputs["Base Color"].default_value=lin("#FF4B3E"); o.location.z-=.035
YZ,YT=levha("yuz",HD+"yuz/A_0000.png",(.388,.33),(0,-.1625,1.06),1.5); KG,_=levha("rapor",HD+"rapor.png",(.272,.38),(.06,-.206,.7),0)
def parca(o): o.parent=IS; bpy.ops.object.shade_smooth(); return o
bpy.ops.mesh.primitive_uv_sphere_add(segments=48,ring_count=24,radius=1,location=(.03,-.01,1.335)); BZ=parca(bpy.context.object); BZ.scale=(.15,.125,.062); BZ.rotation_euler=(0,R(5),0); BZ.data.materials.append(mat("#4FA8E8",.42,coat=.3)); tk=bpy.data.textures.new("t","CLOUDS"); tk.noise_scale=.5; x=BZ.modifiers.new("d","DISPLACE"); x.texture=tk; x.strength=.22
bpy.ops.mesh.primitive_cylinder_add(radius=.042,depth=.035,location=(.03,-.01,1.402)); KP=parca(bpy.context.object); KP.rotation_euler=(0,R(5),0); KP.data.materials.append(mat("#F4F6FA",.3,coat=.5)); x=KP.modifiers.new("b","BEVEL"); x.width=.008; x.segments=4
cu=bpy.data.curves.new("kablo","CURVE"); cu.dimensions="3D"; cu.bevel_depth=.014; sp=cu.splines.new("BEZIER"); sp.bezier_points.add(2)
for q,co,h in zip(sp.bezier_points,((.22,0,.62),(.5,.35,.03),(.75,1.5,.55)),((.18,0,-.1),(.15,.3,0),(0,.3,.25))): q.co=co; q.handle_right=Vector(co)+Vector(h); q.handle_left=Vector(co)-Vector(h)
KB=bpy.data.objects.new("kablo",cu); cu.materials.append(mat("#1B1D22",.5)); bpy.context.scene.collection.objects.link(KB); KB.parent=IS
def istasyon(t,p):
    x=0; s=0
    for o,g in (SV["OKSUR"] if p=="A" else ()): u=t-o; v=math.exp(-7*u)*math.sin(20*u) if u>0 else 0; x+=9*g*v; s+=.05*g*(math.exp(-9*u)*math.cos(20*u) if u>0 else 0)
    ur=.5*math.sin(t*31)*(.5+.5*math.sin(t*2.3)) if p in "AC" else 0; IS.rotation_euler=(R(x),R(1.6*math.sin(t*2.2)+ur*.5),F_IS); IS.scale=(1+s*.6,1+s*.6,1-s); BZ.rotation_euler.y=R(5+x*.8); KP.rotation_euler.y=R(5+x*.8)
def hA(t):
    tut2(TF,TF,0); u=yay(.3,t,7,12); el2(ka,"R",((-.24,-.28,1.02),(-.1,-.6,.5),(.1,-.3,1)),((-.16,-.33,1.16),(.1,-.35,1),(.2,-1,.1)),u*(1-.6*yum(1.5,2.1,t))); kiv(ka,"R",RAHAT,ACIK,min(1,u)); sr=yum(.28,.42,t)*(1-yum(1.3,1.8,t)); ka.bas(3-9*sr+nefes(t),7*yum(1.5,1.9,t),20); yuz(ka,-.2-.4*yum(1.6,2,t),(.2+1*sr,-.1+1.1*sr),5*sr); kapak(ka,-.006*(1-sr)-.03*kirp(t,.3,.8,2.3)); bak(ka,(.45,.1,1.12))
def hB(t):
    u=yay(.02,t,8,12); kn=kon(t,"B"); el2(ka,"R",((-.26,-.3,.98),(-.2,-.8,.1),(.1,-.3,1)),((-.2,-.36,1.15),(-.35,-.6,.55),(.1,-.5,1)),u); tut2(TF,((.17,-.28,1.13),(-.2,-.35,1),TF[2]),.5*u); ka.bas(-2+.35*kn+nefes(t),-4*yum(0,.4,t),14+3*math.sin(t*2.5)); yuz(ka,-.6,(-.5,-.7),kn); kapak(ka,-.004-.03*kirp(t,1.45)); bak(ka,(.7,-.3,1.25))
def hC(t):
    y=max(.01,min(1.04,yay(.25,t,5,8))); KG.scale.y=1; KG.scale.z=y; KG.location.z=.872-.19*y; KG.rotation_euler=(R(-3-3*math.sin(t*5)*math.exp(-1.5*max(0,t-.4))),0,0)
def hE(t): 
    planE(t); FZ.location=(.27,.22,1.56+.012*math.sin(t*3.2)); ISIK.location=(.25,-.1,1.75)
PH={"A":hA,"B":hB,"C":hC,"S":lambda t:planC(t,True),"E":hE}; F_IS=0
def kur(p):
    global F_IS
    if p=="A": yer(-.36,-.05,38,3,.4,0,.31,.12); F_IS=R(-14); tut(*TF); ka.kivir("R",RAHAT); ka.dirsek("R",(-.6,.1,.8)); kamera((-.05,-5.2,1.35),(.0,.1,1.02),50,3.2,5.2)
    if p=="B": P["C"](); K.location=(-.08,0,0); IS.location=(.52,.5,0); F_IS=R(-22)
    if p=="C": yer(-3,0,0,3,.4,0,0,.0); F_IS=R(-5); kamera((-.12,-3.1,1.12),(0,0,.98),52,3.2)
    if p=="S": P["C"](); K.location=(-.08,0,0); IS.location=(.52,.5,0); F_IS=R(-22)
    if p=="E": P["E"](); K.location.x+=.04; IS.location=(.27,.35,0); F_IS=R(-10); bpy.context.scene.camera.location.z+=.05
    KG.hide_render=p in "AB"; E.location=(6,0,0); AR.location=(.75,3.4,0); AR.rotation_euler=(0,0,R(-28)); Y.location=(.75,3.4,0)
YAKH={"A":.35,"B":.2,"C":.3,"S":.4,"E":.12}
if __name__=="__main__":
    p=ARG[1]; W,H,N=map(int,ARG[2:5]); L=[int(x) for x in ARG[5].split(",")] if "," in ARG[5] else range(int(ARG[5]),int(ARG[6])); FK=ARG[-1]=="faz"; T.location=(0,0,-9); kur(p); up(); sc=bpy.context.scene
    ff={FZ,*FZ.children_recursive}
    for o in list(O):
        if o.type in("LIGHT","CAMERA"): continue
        if (o in ff)!=FK: o.driver_remove("hide_render"); o.hide_render=True
        elif o in ff: o.hide_render=GIZLI[o]
    sc.render.film_transparent=FK; sc.render.use_persistent_data=True; k0=sc.camera.location.copy(); f0=sc.camera.data.dof.focus_distance; q=HD+f"film/{p}/"; [os.makedirs(q+x,exist_ok=True) for x in("kb","kf","kare")]
    for i in L:
        t=i/24
        if p!="C": PH[p](t)
        else: hC(t)
        istasyon(t,p); d=YAKH[p]*t/SAAT[p]; sc.camera.location=k0+Vector((0,d,0)); sc.camera.data.dof.focus_distance=f0-d; YT.image.filepath=HD+f"yuz/{p if p in 'ACE' else 'C'}_{i:04d}.png"; YT.image.reload(); up()
        (ciz_png(q+f"kf/{i:04d}.png",W,H,N) if FK else ciz(q+f"kb/{i:04d}.jpg",W,H,N))
