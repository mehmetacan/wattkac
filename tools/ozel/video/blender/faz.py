from ort import *
import bmesh
def faz(olc=1.0):
    """Tek parça Faz: kafa, kulak, gövde ve kollar voksel ile kaynaştırılır; renkler konuma göre yumuşak boyanır."""
    parc=[]
    def top(p,s,rot=(0,0,0)):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=48,ring_count=32,radius=1,location=p,rotation=rot); o=bpy.context.object; o.scale=s; parc.append(o)
    top((0,0,.36),(.33,.28,.37)); top((0,0,.92),(.43,.39,.39)); top((0,0,.62),(.25,.22,.2))
    uc={}
    for y in(-1,1):
        a=Vector((y*.2,.03,1.14)); b=Vector((y*.44,.03,1.74)); uc[y]=(a,b)
        for i in range(26):
            t=i/25; q=a.lerp(b,t)+Vector((y*.05*math.sin(t*3.1),0,0)); r=.135*(1-t)**.62*(1+.35*math.sin(t*3.0))*.95+.012; top(q,(r,r*.62,r))
        for i in range(9):
            t=i/8; q=Vector((y*.24,-.04,.5)).lerp(Vector((y*.44,-.2,.36)),t); top(q,(.085,.085,.085))
        top((y*.17,-.1,.06),(.13,.19,.085))
    bpy.ops.object.select_all(action="DESELECT")
    for o in parc: o.select_set(True)
    bpy.context.view_layer.objects.active=parc[0]; bpy.ops.object.join(); o=bpy.context.object; bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    m=o.modifiers.new("r","REMESH"); m.mode="VOXEL"; m.voxel_size=.013; s=o.modifiers.new("s","SMOOTH"); s.iterations=14; s.factor=.5
    bpy.ops.object.modifier_apply(modifier="r"); bpy.ops.object.modifier_apply(modifier="s"); bpy.ops.object.shade_smooth()
    me=o.data; ca=me.color_attributes.new("renk","FLOAT_COLOR","POINT"); S,K,Y,P=[Vector(lin(c)[:3]) for c in("#FFB414","#FFF1CF","#0E5F5A","#FF9A86")]
    ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(max(0,min(1,(x-a)/(b-a))))
    for v in me.vertices:
        p=v.co; c=S.copy()
        d=((p.x/.31)**2+((p.z-.79)/.2)**2)**.5; c=c.lerp(K,(1-ss(.93,1.03,d))*(1 if p.y<-.05 and p.z>.62 else 0))
        d=((p.x/.21)**2+((p.z-.34)/.25)**2)**.5; c=c.lerp(K,(1-ss(.9,1.03,d))*(1 if p.y<-.1 else 0))
        for y in(-1,1):
            a,b=uc[y]; t=(p-a).dot(b-a)/(b-a).length_squared
            if p.x*y>0: c=c.lerp(Y,ss(.55,.6,t))
            d=((p.x-y*.33)**2+(p.z-.83)**2)**.5; c=c.lerp(P,.85*(1-ss(.045,.075,d))*(1 if p.y<0 else 0))
        if p.z<.13: c=c.lerp(Y,1-ss(.1,.13,p.z))
        ca.data[v.index].color=(*c,1)
    mt=mat("#FFFFFF",.75,sheen=.15); nt=mt.node_tree; b=nt.nodes["Principled BSDF"]; at=nt.nodes.new("ShaderNodeVertexColor"); at.layer_name="renk"; nt.links.new(at.outputs[0],b.inputs["Base Color"]); b.inputs["Subsurface Weight"].default_value=.15; b.inputs["Subsurface Radius"].default_value=(.05,.03,.015)
    n=nt.nodes.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value=160; bu=nt.nodes.new("ShaderNodeBump"); bu.inputs["Strength"].default_value=.25; bu.inputs["Distance"].default_value=.006; nt.links.new(n.outputs[0],bu.inputs["Height"]); nt.links.new(bu.outputs[0],b.inputs["Normal"]); o.data.materials.clear(); o.data.materials.append(mt)
    E=bpy.data.objects.new("FAZ",None); bpy.context.scene.collection.objects.link(E); o.parent=E
    koyu=mat("#0A1024",.04,coat=1); bey=mat("#FFFFFF",.3,em=1)
    def kure(p,s,m): bpy.ops.mesh.primitive_uv_sphere_add(segments=40,ring_count=24,radius=1,location=p); q=ekle(m); q.scale=s; q.parent=E; return q
    goz=[]
    for y in(-1,1): goz+=[kure((y*.17,-.335,.98),(.062,.035,.082),koyu),kure((y*.17+.018,-.368,1.012),(.019,.01,.022),bey)]
    kure((0,-.392,.875),(.03,.02,.021),koyu)
    cu=bpy.data.curves.new("g","CURVE"); cu.dimensions="3D"; cu.bevel_depth=.0095; cu.bevel_resolution=5; cu.use_fill_caps=True; sp=cu.splines.new("NURBS"); sp.points.add(6); sp.use_endpoint_u=True
    for i,p in enumerate(sp.points): u=(i-3)/3; p.co=(u*.095,-.398+.03*u*u,.785+.045*u*u,1)
    q=bpy.data.objects.new("g",cu); cu.materials.append(mat("#5B1826",.5)); bpy.context.scene.collection.objects.link(q); q.parent=E
    # alındaki şimşek yüzeye sarılır
    bm=bmesh.new(); vs=[bm.verts.new((x*.17,-.6,1.17+z*.17)) for x,z in((.12,.5),(-.3,-.08),(-.03,-.08),(-.12,-.5),(.3,.1),(.04,.1))]; bm.faces.new(vs); bmesh.ops.triangulate(bm,faces=bm.faces[:]); bmesh.ops.subdivide_edges(bm,edges=bm.edges[:],cuts=7,use_grid_fill=True); sm=bpy.data.meshes.new("s"); bm.to_mesh(sm); q=bpy.data.objects.new("s",sm); bpy.context.scene.collection.objects.link(q); q.parent=E; sm.materials.append(mat("#FFFFFF",.4,em=.5)); w=q.modifiers.new("w","SHRINKWRAP"); w.target=o; w.wrap_method="PROJECT"; w.use_project_y=True; w.use_positive_direction=True; w.offset=.004
    E.scale=(olc,)*3; return E,goz
if __name__=="__main__":
    bpy.ops.wm.read_factory_settings(use_empty=True); faz(); dunya("#DCE8FF",.7); alan(110,(-2,-2.6,3),(0,0,.8),1.5,"#FFE9CF"); alan(40,(2.4,-2,2),(0,0,.8),2,"#CFE0FF"); alan(100,(1,2,3),(0,0,1),1,"#FFD0A0"); kamera((.55,-5,1.3),(0,0,.86),75); ciz("faz.jpg",720,900,12)
