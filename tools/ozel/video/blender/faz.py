from ort import *
import bmesh, os, random
ENERJI=float(os.environ.get("ENERJI",".4")); 
SIM=((.12,.5),(-.3,-.08),(-.03,-.08),(-.12,-.5),(.3,.1),(.04,.1))
TARZ=os.environ.get("TARZ","holo")
def tuy(o,Hi,k=1.0):
    """Kısa, yatık, gerçek hayvan tüyü (pelüş değil): yüzde kısa, gövdede uzun; göz ve ağız çevresi boş."""
    me=o.data; src=me.color_attributes["renk"]; bc=me.color_attributes.new("tuyrenk","BYTE_COLOR","CORNER")
    for l in me.loops: c=src.data[l.vertex_index].color; d=max(0,min(1,(c[0]-c[2])*1.3)); bc.data[l.index].color=(c[0],c[1]*(1-.36*d),c[2]*(1+.0*d)+.012*d,1)
    yg=o.vertex_groups.new(name="yog"); ug=o.vertex_groups.new(name="uz")
    for v in me.vertices:
        g=Hi(v.co); d=min(((g.x-y*.18)/.1)**2+((g.z-.99)/.13)**2 for y in(-1,1)); a=(g.x/.12)**2+((g.z-.755)/.075)**2; b=(g.x/.035)**2+((g.z-.875)/.028)**2; on=g.y<-.15
        yg.add([v.index],0 if on and min(d,a,b)<1 else 1,"REPLACE"); yuz=max(0,min(1,(-.05-g.y)/.25)) if g.z>.62 else 0; ug.add([v.index],1-.62*yuz,"REPLACE")
    m=o.modifiers.new("tuy","PARTICLE_SYSTEM"); ps=m.particle_system; p=ps.settings; p.type="HAIR"; p.count=int(os.environ.get("TUY","26000")); p.hair_step=4; p.use_advanced_hair=True; p.normal_factor=.0095*k; p.object_align_factor=(0,.005*k,-.0105*k); p.factor_random=.0025*k
    ps.vertex_group_density="yog"; ps.vertex_group_length="uz"; p.child_type="INTERPOLATED"; p.child_percent=2; p.rendered_child_count=16; p.child_length=1; p.roughness_1=.004*k; p.roughness_endpoint=.008*k; p.clump_factor=.38; p.root_radius=.0032*100; p.tip_radius=.0; p.radius_scale=.0046*k; p.use_close_tip=True; p.render_step=3; p.display_step=3
    h=bpy.data.materials.new("TUY"); h.use_nodes=True; nt=h.node_tree; nt.nodes.clear(); ou=nt.nodes.new("ShaderNodeOutputMaterial"); b=nt.nodes.new("ShaderNodeBsdfHairPrincipled"); at=nt.nodes.new("ShaderNodeAttribute"); at.attribute_name="tuyrenk"; b.parametrization="COLOR"; b.inputs["Roughness"].default_value=.32; b.inputs["Radial Roughness"].default_value=.45; b.inputs["Random Roughness"].default_value=.3
    nt.links.new(at.outputs[0],b.inputs["Color"]); nt.links.new(b.outputs[0],ou.inputs[0]); o.data.materials.append(h); p.material=2
def metal(o):
    """Tek parça robot teni: fırçalanmış, eloksallı metal. Ek yeri ya da panel yoktur."""
    PUR=float(os.environ.get("PUR",".38")); mt=o.data.materials[0]; nt=mt.node_tree; nt.nodes.clear(); n=nt.nodes.new; L=nt.links.new
    ou=n("ShaderNodeOutputMaterial"); b=n("ShaderNodeBsdfPrincipled"); L(b.outputs[0],ou.inputs[0]); at=n("ShaderNodeVertexColor"); at.layer_name="renk"; tc=n("ShaderNodeTexCoord")
    def gur(ol,sc,de):
        m=n("ShaderNodeMapping"); m.inputs["Scale"].default_value=ol; L(tc.outputs["Object"],m.inputs[0]); x=n("ShaderNodeTexNoise"); x.inputs["Scale"].default_value=sc; x.inputs["Detail"].default_value=de; L(m.outputs[0],x.inputs["Vector"]); return x.outputs[0]
    def ara(a,x0,x1,y0,y1):
        m=n("ShaderNodeMapRange"); L(a,m.inputs[0])
        for i,v in enumerate((x0,x1,y0,y1)): m.inputs[i+1].default_value=v
        return m.outputs[0]
    fir=gur((1,1,28),7,4); leke=gur((1,1,1),3.2,5); L(ara(fir,.3,.7,PUR-.09,PUR+.12),b.inputs["Roughness"])
    b.inputs["Metallic"].default_value=1; b.inputs["Anisotropic"].default_value=.55
    k=n("ShaderNodeMix"); k.data_type="RGBA"; k.blend_type="MULTIPLY"; k.inputs[0].default_value=1; L(at.outputs[0],k.inputs[6]); g=n("ShaderNodeCombineColor"); q=ara(leke,.3,.7,.82,1.12); [L(q,g.inputs[i]) for i in range(3)]; L(g.outputs[0],k.inputs[7]); L(k.outputs[2],b.inputs["Base Color"])
    bu=n("ShaderNodeBump"); bu.inputs["Strength"].default_value=.12; bu.inputs["Distance"].default_value=.004; L(fir,bu.inputs["Height"]); L(bu.outputs[0],b.inputs["Normal"])
    d=n("ShaderNodeValue"); d.name="BOS"; z=n("ShaderNodeTexNoise"); z.noise_dimensions="4D"; z.name="ENERJI"
def kivrim(o,Hi,uc):
    """Boyun, omuz, bilek, kulak dibi ve karında esneme kıvrımları."""
    me=o.data; no=[v.normal.copy() for v in me.vertices]
    def seg(p,a,b,ts,der,w,on=None):
        d=b-a; t=(p-a).dot(d)/d.length; q=p-a-d.normalized()*t; ac=math.atan2(q.z,q.x+.3*q.y); s=0
        if q.length>(.155 if on is None or on else 0): return 0
        for i,x in enumerate(ts): s+=der*(.65+.35*math.sin(ac*2+i*2.1))*math.exp(-((t-x-.008*math.sin(ac*3+i))/w)**2)
        return s
    for v,n in zip(me.vertices,no):
        p=v.co; g=Hi(p); s=0
        if .5<p.z<.72 and abs(p.x)<.3: s+=sum(k*math.exp(-((p.z-z-.012*math.sin(p.x*9+i)-.05*p.x*p.x)/.011)**2) for i,(z,k) in enumerate(((.615,.012),(.575,.009))))*max(0,1-(abs(p.x)/.27)**4)
        if p.y<.1 and abs(p.x)<.3 and p.z<.3: s+=.007*math.exp(-((p.z-.2-.25*p.x*p.x)/.012)**2)*max(0,1-(abs(p.x)/.26)**2)
        if p.x>.2 and p.z<.95 and p.z>.4 and g.y>-.34 and (p-Vector((.22,-.03,.5))).dot(Vector((.38,-.13,.34)))>.02 and p.x>.24: s+=seg(p,Vector((.22,-.03,.5)),Vector((.6,-.16,.84)),(.1,.14,.36,.395),.009,.01)
        if p.x<-.2 and p.y<.06 and p.z<.56: s+=seg(p,Vector((-.23,-.05,.48)),Vector((-.4,-.24,.36)),(.05,.085,.2),.008,.01)
        for y in(-1,1):
            a,b=uc[y]
            if g.x*y>.1 and g.z>1.22 and p.y<.16: s+=seg(g,a,b,(.17,.205),.006,.01)
        if .13<p.z<.24 and p.y<.2 and abs(p.x)<.34: s+=.008*math.exp(-((p.z-.165-.1*p.y)/.01)**2)
        v.co=p-n*s
    me.update()
def esnek(o):
    """Mat, esnek silikon ten: geniş yumuşak parlama, hafif ışık geçirgenliği, ince gözenek dokusu."""
    MAT=float(os.environ.get("MAT",".56")); MET=float(os.environ.get("MET","0")); mt=o.data.materials[0]; nt=mt.node_tree; nt.nodes.clear(); n=nt.nodes.new; L=nt.links.new
    ou=n("ShaderNodeOutputMaterial"); b=n("ShaderNodeBsdfPrincipled"); L(b.outputs[0],ou.inputs[0]); at=n("ShaderNodeVertexColor"); at.layer_name="renk"; L(at.outputs[0],b.inputs["Base Color"]); tc=n("ShaderNodeTexCoord")
    b.inputs["Metallic"].default_value=MET; b.inputs["Specular IOR Level"].default_value=.42; b.inputs["Subsurface Weight"].default_value=.22; b.inputs["Subsurface Radius"].default_value=(.05,.022,.01)
    z=n("ShaderNodeTexNoise"); z.inputs["Scale"].default_value=5; z.inputs["Detail"].default_value=4; L(tc.outputs["Object"],z.inputs["Vector"]); m=n("ShaderNodeMapRange"); L(z.outputs[0],m.inputs[0]); m.inputs[1].default_value=.3; m.inputs[2].default_value=.7; m.inputs[3].default_value=MAT-.06; m.inputs[4].default_value=MAT+.08; L(m.outputs[0],b.inputs["Roughness"])
    vo=n("ShaderNodeTexVoronoi"); vo.inputs["Scale"].default_value=75; L(tc.outputs["Object"],vo.inputs["Vector"]); bu=n("ShaderNodeBump"); bu.inputs["Strength"].default_value=.16; bu.inputs["Distance"].default_value=.004; L(vo.outputs[0],bu.inputs["Height"]); L(bu.outputs[0],b.inputs["Normal"])
    e=n("ShaderNodeTexNoise"); e.noise_dimensions="4D"; e.name="ENERJI"
def holo(o):
    mt=o.data.materials[0]; nt=mt.node_tree; nt.nodes.clear(); n=nt.nodes.new; L=nt.links.new; ou=n("ShaderNodeOutputMaterial"); at=n("ShaderNodeVertexColor"); at.layer_name="renk"; em=n("ShaderNodeEmission"); tr=n("ShaderNodeBsdfTransparent"); mx=n("ShaderNodeMixShader"); lw=n("ShaderNodeLayerWeight"); lw.inputs[0].default_value=.4; tc=n("ShaderNodeTexCoord"); w=n("ShaderNodeTexWave"); w.bands_direction="Z"; w.inputs["Scale"].default_value=26; L(tc.outputs["Object"],w.inputs[0]); nz=n("ShaderNodeTexNoise"); nz.name="ENERJI"; nz.noise_dimensions="4D"; nz.inputs["Scale"].default_value=3
    a=n("ShaderNodeMath"); a.operation="MULTIPLY_ADD"; a.inputs[1].default_value=.62; a.inputs[2].default_value=.46; L(lw.outputs["Facing"],a.inputs[0]); c=n("ShaderNodeMath"); c.operation="MULTIPLY_ADD"; c.inputs[1].default_value=.2; L(w.outputs[1],c.inputs[0]); L(a.outputs[0],c.inputs[2]); L(c.outputs[0],mx.inputs[0]); ge=n('ShaderNodeNewGeometry'); bk=n('ShaderNodeMath'); bk.operation='SUBTRACT'; bk.inputs[0].default_value=1; L(ge.outputs['Backfacing'],bk.inputs[1]); fr=n('ShaderNodeMath'); fr.operation='MULTIPLY'; L(c.outputs[0],fr.inputs[0]); L(bk.outputs[0],fr.inputs[1]); L(fr.outputs[0],mx.inputs[0]); L(tr.outputs[0],mx.inputs[1]); L(at.outputs[0],em.inputs[0]); em.inputs[1].default_value=2.5; L(em.outputs[0],mx.inputs[2]); L(mx.outputs[0],ou.inputs[0])
def nokta(o):
    holo(o); m=bpy.data.materials.new("NOKTA"); m.use_nodes=True; nt=m.node_tree; b=nt.nodes["Principled BSDF"]; at=nt.nodes.new("ShaderNodeAttribute"); at.attribute_name="renk"; nt.links.new(at.outputs[0],b.inputs["Base Color"]); nt.links.new(at.outputs[0],b.inputs["Emission Color"]); b.inputs["Emission Strength"].default_value=.9; b.inputs["Roughness"].default_value=.4
    g=bpy.data.node_groups.new("n","GeometryNodeTree"); g.interface.new_socket("G",in_out="INPUT",socket_type="NodeSocketGeometry"); g.interface.new_socket("G",in_out="OUTPUT",socket_type="NodeSocketGeometry"); n=g.nodes.new; L=g.links.new; i=n("NodeGroupInput"); ou=n("NodeGroupOutput"); d=n("GeometryNodeDistributePointsOnFaces"); d.distribute_method="POISSON"; d.inputs["Distance Min"].default_value=.017; d.inputs["Density Max"].default_value=9000
    ic=n("GeometryNodeMeshIcoSphere"); ic.inputs["Radius"].default_value=.0085; ic.inputs["Subdivisions"].default_value=2; ip=n("GeometryNodeInstanceOnPoints"); re=n("GeometryNodeRealizeInstances"); sm=n("GeometryNodeSetMaterial"); sm.inputs["Material"].default_value=m; j=n("GeometryNodeJoinGeometry"); L(i.outputs[0],d.inputs[0]); L(d.outputs[0],ip.inputs["Points"]); L(ic.outputs[0],ip.inputs["Instance"]); L(ip.outputs[0],re.inputs[0]); L(re.outputs[0],sm.inputs[0]); L(sm.outputs[0],j.inputs[0]); L(i.outputs[0],j.inputs[0]); L(j.outputs[0],ou.inputs[0]); x=o.modifiers.new("n","NODES"); x.node_group=g
def faz(olc=1.0,egik=9):
    """Tek parça, içten ışıyan Faz. Kafa boyun etrafında eğiktir; yüz parçaları KAFA boşuna bağlıdır."""
    sc=bpy.context.scene.collection; N=Vector((0,0,.64)); Q=Matrix.Rotation(math.radians(egik),3,"Y"); H=lambda p:Q@(Vector(p)-N)+N; Hi=lambda p:Q.transposed()@(p-N)+N
    parc=[]
    def top(p,s,m=None):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=48,ring_count=32,radius=1,location=p); o=bpy.context.object; o.scale=s; parc.append(o); return o
    top((0,0,.34),(.31,.27,.35)); h=top(H((0,0,.94)),(.47,.41,.41)); h.rotation_euler=Q.to_euler(); top((0,0,.62),(.24,.21,.2))
    uc={}
    for y in(-1,1):
        a=Vector((y*.23,.03,1.16)); b=Vector((y*(.46 if y>0 else .62),.03,1.76 if y>0 else 1.6)); uc[y]=(a,b)
        for i in range(30):
            t=i/29; q=a.lerp(b,t)+Vector((y*(.05 if y>0 else -.09)*math.sin(t*3.1),0,(.0 if y>0 else .07)*math.sin(t*3.1))); r=.145*(1-t)**.6*(1+.35*math.sin(t*3.0))*.95+.012; o=top(H(q),(r,r*.62,r))
        A,B=((.22,-.03,.5),(.6,-.16,.84)) if y>0 else ((-.23,-.05,.48),(-.4,-.24,.36))
        for i in range(12):
            t=i/11; top(Vector(A).lerp(Vector(B),t)+Vector((0,0,-.05*math.sin(t*3.1) if y>0 else 0)),(.075+.022*t,)*3)
        top((y*.17,-.1,.06),(.135,.2,.085))
    K=[(-.02,.2,.06),(-.46,.3,.075),(-.4,.55,.09),(-.8,.68,.11),(-.74,1.08,.17)]
    for (x0,z0,w0),(x1,z1,w1) in zip(K,K[1:]):
        d=Vector((x1-x0,z1-z0)).normalized(); nx,nz=-d.y,d.x; e=.0 if z1>1 else .05
        q=[(x0-d.x*.04+nx*w0,z0-d.y*.04+nz*w0),(x1+d.x*e+nx*w1,z1+d.y*e+nz*w1),(x1+d.x*e-nx*w1,z1+d.y*e-nz*w1),(x0-d.x*.04-nx*w0,z0-d.y*.04-nz*w0)]
        me=bpy.data.meshes.new("k"); me.from_pydata([(x,y,z) for y in(.17,.27) for x,z in q],[],[(0,1,2,3),(7,6,5,4),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)]); k=bpy.data.objects.new("k",me); sc.objects.link(k); parc.append(k)
    bpy.ops.object.select_all(action="DESELECT")
    for o in parc: o.select_set(True)
    bpy.context.view_layer.objects.active=parc[0]; bpy.ops.object.join(); o=bpy.context.object; bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    m=o.modifiers.new("r","REMESH"); m.mode="VOXEL"; m.voxel_size=.010 if TARZ=='esnek' else .013; s=o.modifiers.new("s","SMOOTH"); s.iterations=60 if TARZ in('metal','esnek') else 30; s.factor=.5
    bpy.ops.object.modifier_apply(modifier="r"); bpy.ops.object.modifier_apply(modifier="s"); bpy.ops.object.shade_smooth()
    if TARZ=="esnek": kivrim(o,Hi,uc)
    me=o.data; ca=me.color_attributes.new("renk","FLOAT_COLOR","POINT"); S,Kr,Y,P,A2=[Vector(lin(c)[:3]) for c in(("#F59A0A","#F2DDB4","#0B5E59","#EE6A55","#EE8206") if TARZ=="esnek" else ("#FFB000","#FFEFC4","#0B6E68","#FF7F6E","#FF8A00"))]
    ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(max(0,min(1,(x-a)/(b-a))))
    for v in me.vertices:
        p=v.co; g=Hi(p); kafa=ss(.6,.68,p.z)*(1 if p.x>-.5 or p.y<.1 else 0); c=S.lerp(A2,.75*(1-ss(.05,.6,p.z)))
        d=((g.x/.33)**2+((g.z-.79)/.2)**2)**.5; c=c.lerp(Kr,(1-ss(.86,1.06,d))*(1 if g.y<-.05 else 0)*kafa)
        d=((p.x/.2)**2+((p.z-.33)/.23)**2)**.5; c=c.lerp(Kr,(1-ss(.8,1.05,d))*(1 if p.y<-.1 else 0)*(1-kafa))
        for y in(-1,1):
            a,b=uc[y]; t=(g-a).dot(b-a)/(b-a).length_squared
            if g.x*y>.1 and g.z>1.2: c=c.lerp(Y,ss(.5,.68,t))
            d=((g.x-y*.35)**2+(g.z-.83)**2)**.5; c=c.lerp(P,.8*(1-ss(.02,.1,d))*(1 if g.y<0 else 0)*kafa)
        if p.x<-.45 and p.y>.12: c=c.lerp(Y,ss(.8,.94,p.z+.2*(p.x+.7)))
        if p.z<.17: c=c.lerp(Y,1-ss(.08,.16,p.z))
        ca.data[v.index].color=(*c,1)
    bpy.context.view_layer.objects.active=o; o.shape_key_add(name="Basis"); sk=o.shape_key_add(name="kuyruk"); sk.slider_min=-1
    for v in me.vertices:
        p=v.co
        if p.y>.1 and p.x<-.2 and not ((p.x/.5)**2+((p.z-.94)/.44)**2<1):
            a=.16*ss(.22,.75,-p.x); sk.data[v.index].co=Matrix.Rotation(a,3,"Y")@(p-Vector((-.2,.22,.25)))+Vector((-.2,.22,.25))
    ko=o.shape_key_add(name="kol"); ko.slider_min=-1; om=Vector((.24,-.03,.52))
    for v in me.vertices:
        p=v.co; d=p-om; t=d.dot(Vector((.72,-.25,.64)).normalized()); yan=(d-Vector((.72,-.25,.64)).normalized()*t).length
        if t>.03 and yan<.17 and Hi(p).y>-.9 and not ((Hi(p).x/.47)**2+((Hi(p).z-.94)/.41)**2+(Hi(p).y/.41)**2<1.03): ko.data[v.index].co=Matrix.Rotation(-.30*ss(.03,.2,t),3,"Y")@d+om
    # yumuşak, içten ışıyan yüzey + içinde dolaşan enerji
    mt=mat("#FFFFFF",.5); mt.name="FAZ_YUZEY"; nt=mt.node_tree; b=nt.nodes["Principled BSDF"]; L=nt.links.new; nn=nt.nodes.new
    at=nn("ShaderNodeVertexColor"); at.layer_name="renk"; L(at.outputs[0],b.inputs["Base Color"]); b.inputs["Subsurface Weight"].default_value=.55; b.inputs["Subsurface Radius"].default_value=(.16,.08,.03); b.inputs["Specular IOR Level"].default_value=.25
    tc=nn("ShaderNodeTexCoord"); n=nn("ShaderNodeTexNoise"); n.name="ENERJI"; n.noise_dimensions="4D"; n.inputs["Scale"].default_value=2.1; n.inputs["Detail"].default_value=1.5; n.inputs["Distortion"].default_value=.7; L(tc.outputs["Object"],n.inputs["Vector"])
    r=nn("ShaderNodeValToRGB"); e=r.color_ramp.elements; e[0].position=.44; e[0].color=(0,0,0,1); e[1].position=.56; e[1].color=(0,0,0,1); q=e.new(.5); q.color=(1,1,1,1); L(n.outputs[0],r.inputs[0])
    lw=nn("ShaderNodeLayerWeight"); lw.inputs["Blend"].default_value=.35
    def is_(op,a,k,c=0.):
        x=nn("ShaderNodeMath"); x.operation=op; L(a,x.inputs[0]); 
        for i,v in((1,k),(2,c)):
            if hasattr(v,"links"): L(v,x.inputs[i])
            else: x.inputs[i].default_value=v
        return x.outputs[0]
    ken=is_("POWER",lw.outputs["Facing"],1.6); gu=is_("MULTIPLY_ADD",ken,.75,.16); gu=is_("MULTIPLY_ADD",r.outputs[0],.55*ENERJI,gu); L(gu,b.inputs["Emission Strength"])
    mx=nn("ShaderNodeMix"); mx.data_type="RGBA"; L(is_("MULTIPLY",r.outputs[0],.6),mx.inputs[0]); L(at.outputs[0],mx.inputs[6]); mx.inputs[7].default_value=lin("#FFF0A0"); L(mx.outputs[2],b.inputs["Emission Color"])
    o.data.materials.clear(); o.data.materials.append(mt)
    if TARZ=='tuy': r.color_ramp.elements[1].color=(0,0,0,1); ken.node.inputs[1].default_value=9; b.inputs['Emission Strength'].default_value=0; nt.links.remove(b.inputs['Emission Strength'].links[0]); govde_tuy=True
    elif TARZ=='metal': metal(o)
    elif TARZ=='esnek': esnek(o)
    elif TARZ=='holo': holo(o)
    elif TARZ=='nokta': nokta(o)
    E=bpy.data.objects.new("FAZ",None); sc.objects.link(E); o.parent=E; KF=bpy.data.objects.new("KAFA",None); sc.objects.link(KF); KF.parent=E; KF.location=N; KF.rotation_euler=Q.to_euler()
    bey=mat("#FFFFFF",.3,em=.9); koyu=mat("#0A1024",.15)
    gm=mat("#FFFFFF",.06,coat=1); nt=gm.node_tree; b=nt.nodes["Principled BSDF"]; tc=nt.nodes.new("ShaderNodeTexCoord"); gr=nt.nodes.new("ShaderNodeSeparateXYZ"); nt.links.new(tc.outputs["Object"],gr.inputs[0]); r=nt.nodes.new("ShaderNodeValToRGB"); mr=nt.nodes.new("ShaderNodeMapRange"); mr.inputs[1].default_value=-1; mr.inputs[2].default_value=1; nt.links.new(gr.outputs[2],mr.inputs[0]); nt.links.new(mr.outputs[0],r.inputs[0])
    e=r.color_ramp.elements; e[0].position=.04; e[0].color=lin("#2FD9E8"); e[1].position=.62; e[1].color=lin("#081230"); q=e.new(.3); q.color=lin("#0B6B9A"); nt.links.new(r.outputs[0],b.inputs["Base Color"]); nt.links.new(r.outputs[0],b.inputs["Emission Color"]); b.inputs["Emission Strength"].default_value=.7
    def kure(p,s,m): bpy.ops.mesh.primitive_uv_sphere_add(segments=40,ring_count=24,radius=1); q=ekle(m); q.parent=KF; q.location=Vector(p)-N; q.scale=s; return q
    goz=[]
    for y in(-1,1):
        for q in(kure((y*.18,-.335,.99),(.085,.05,.115),gm),kure((y*.18+.025,-.386,1.035),(.021,.01,.026),bey),kure((y*.18-.01,-.372,.94),(.009,.006,.011),bey),kure((y*.18,-.362,.99),(.034,.0265,.046),koyu)): goz.append(q)
    kure((0,-.418,.875),(.028,.018,.019),koyu)
    def egri(ps,kal,m):
        cu=bpy.data.curves.new("g","CURVE"); cu.dimensions="3D"; cu.bevel_depth=kal; cu.bevel_resolution=5; cu.use_fill_caps=True; sp=cu.splines.new("NURBS"); sp.points.add(len(ps)-1); sp.use_endpoint_u=True
        for p,q in zip(sp.points,ps): p.co=(*(Vector(q)-N),1)
        q=bpy.data.objects.new("g",cu); cu.materials.append(m); sc.objects.link(q); q.parent=KF
    ks=mat("#8A4B00",.6)
    for y in(-1,1): egri([(y*.11,-.352,1.15),(y*.17,-.335,1.185+.012*y),(y*.245,-.29,1.155+.012*y)],.012,ks)
    def yapis(ps,m,of,mrk):
        bm=bmesh.new(); f=bm.faces.new([bm.verts.new((x,-.7,z)) for x,z in ps]); bmesh.ops.triangulate(bm,faces=[f]); bmesh.ops.subdivide_edges(bm,edges=bm.edges[:],cuts=9,use_grid_fill=True); sm=bpy.data.meshes.new("y"); bm.to_mesh(sm)
        for v in sm.vertices: v.co-=N
        q=bpy.data.objects.new("y",sm); sc.objects.link(q); q.parent=KF; sm.materials.append(m); w=q.modifiers.new("w","SHRINKWRAP"); w.target=o; w.wrap_method="PROJECT"; w.use_project_y=True; w.use_positive_direction=True; w.offset=of
        for f in sm.polygons: f.use_smooth=True
        return q
    n=22; ust=[(-.115+.23*i/n,.795+.018*((2*i/n-1)**2)) for i in range(n+1)]; alt=[(.115*math.cos(i*math.pi/n),.81-.125*math.sin(i*math.pi/n)**.8) for i in range(1,n)]
    yapis(ust+alt,mat("#6A1022",.6),.004,"agiz"); yapis([(.062*math.cos(a*math.pi/16),.722+.034*math.sin(a*math.pi/16)) for a in range(32)],mat("#FF6F7D",.45,em=.2),.007,"dil")
    yapis([(x*.17,1.215+z*.15) for x,z in SIM],mat("#FFF6E0",.5,em=0 if TARZ=="esnek" else 3),.004,"s")
    # çevresinde süzülen küçük enerji parçacıkları
    random.seed(4); pm=mat("#FFD33A",.3,em=3); PR=bpy.data.objects.new("PARCACIK",None); sc.objects.link(PR); PR.parent=E; parcacik=[]
    for i in range(1 if TARZ=='esnek' else 26):
        a=random.uniform(0,6.28); R=random.uniform(.6,.95); bpy.ops.mesh.primitive_uv_sphere_add(segments=12,ring_count=8,radius=(random.uniform(.007,.017) if TARZ!='esnek' else .00001)); q=ekle(pm); q.parent=PR; q.location=(R*math.cos(a),R*.6*math.sin(a)+.1,random.uniform(.1,1.7)); q["z0"]=q.location.z; q["h"]=random.uniform(.12,.4); q["f"]=a; parcacik.append(q)
    if TARZ=="holo":
        from mathutils.bvhtree import BVHTree
        bpy.context.view_layer.update(); bv=BVHTree.FromPolygons([v.co for v in me.vertices],[p.vertices for p in me.polygons]); bas=Matrix.Translation(N)@Q.to_4x4()
        for q in KF.children:
            if q.type!="MESH" or q.modifiers: continue
            M=bas@q.matrix_basis; bm=bmesh.new(); bm.from_mesh(q.data)
            bmesh.ops.delete(bm,geom=[v for v in bm.verts if (lambda w,h:h[0] is not None and w.y>h[0].y+.012)(M@v.co,bv.ray_cast(Vector(((M@v.co).x,-2,(M@v.co).z)),Vector((0,1,0))))],context="VERTS"); bm.to_mesh(q.data); bm.free()
    if TARZ=="tuy": tuy(o,Hi,olc)
    E.scale=(olc,)*3; E["govde"]=o.name; E["pn"]=len(parcacik); E["parc"]=",".join(p.name for p in parcacik); E["goz"]=",".join(q.name for q in goz); return E,goz
def canlan(E,t,kirp=0):
    """Enerjiyi, parçacıkları, kuyruğu ve göz kırpmayı t anına getirir."""
    bpy.data.materials["FAZ_YUZEY"].node_tree.nodes["ENERJI"].inputs["W"].default_value=t*.45
    bpy.data.objects[E["govde"]].data.shape_keys.key_blocks["kuyruk"].value=math.sin(t*7); bpy.data.objects[E["govde"]].data.shape_keys.key_blocks["kol"].value=math.sin(t*11)
    for n in E["parc"].split(","): q=bpy.data.objects[n]; q.location.z=(q["z0"]+q["h"]*t)%1.8; s=math.sin(q["f"]*3+t*5)*.3+.8; q.scale=(s,)*3
    g=E["goz"].split(",")
    for i,n in enumerate(g): bpy.data.objects[n].scale.z=(.115,.026,.011,.046)[i%4]*max(.06,1-kirp)
def sokak(D,g=2.3):
    w=bpy.data.worlds.new("w"); bpy.context.scene.world=w; w.use_nodes=True; nt=w.node_tree; e=nt.nodes.new("ShaderNodeTexEnvironment"); e.image=bpy.data.images.load(D+"hdr/sokak.hdr"); nt.links.new(e.outputs[0],nt.nodes["Background"].inputs[0]); nt.nodes["Background"].inputs[1].default_value=g
if __name__=="__main__":
    bpy.ops.wm.read_factory_settings(use_empty=True); E,_=faz(); canlan(E,float(os.environ.get("T","1"))); sokak(os.environ["KLASOR"]+"/",1.5); alan(90,(-2,-2.6,3),(0,0,.8),1.5,"#FFE9CF"); alan(110,(1,2,3),(0,0,1),1,"#FFD0A0"); alan(60,(1.8,-3,1.2),(0,0,.8),2,"#FFF3E0")
    kamera((float(os.environ.get("AX",".35")),-6,1.3),(-.05,0,.9),72,.5); ciz(os.environ["O"],720,900,12)
