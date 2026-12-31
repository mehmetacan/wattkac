import bpy, math, time
from mathutils import Vector, Matrix, Euler
def lin(h): return tuple(((int(h[i:i+2],16)/255)**2.2) for i in (1,3,5))+(1,)
def mat(c,r=.45,coat=0,em=0,tr=0,met=0,sheen=0):
    m=bpy.data.materials.new("m"); m.use_nodes=True; b=m.node_tree.nodes.get("Principled BSDF")
    for k,v in (("Base Color",lin(c)),("Roughness",r),("Coat Weight",coat),("Transmission Weight",tr),("Metallic",met),("Sheen Weight",sheen),("Emission Color",lin(c)),("Emission Strength",em)): b.inputs[k].default_value=v
    return m
def ekle(m,yum=True):
    o=bpy.context.object; o.data.materials.append(m)
    if yum: bpy.ops.object.shade_smooth()
    return o
def alan(e,loc,hedef,b,c):
    l=bpy.data.lights.new("l","AREA"); l.energy=e; l.size=b; l.color=lin(c)[:3]; o=bpy.data.objects.new("l",l); bpy.context.scene.collection.objects.link(o); o.location=loc; o.rotation_euler=(Vector(hedef)-Vector(loc)).to_track_quat("-Z","Y").to_euler(); return o
def dunya(c,g):
    w=bpy.data.worlds.new("w"); bpy.context.scene.world=w; w.use_nodes=True; n=w.node_tree.nodes["Background"]; n.inputs[0].default_value=lin(c); n.inputs[1].default_value=g
def kamera(loc,hedef,mm,fs=2.8,odak=None):
    c=bpy.data.cameras.new("c"); o=bpy.data.objects.new("c",c); s=bpy.context.scene; s.collection.objects.link(o); s.camera=o; o.location=loc; d=Vector(hedef)-Vector(loc); o.rotation_euler=d.to_track_quat("-Z","Y").to_euler(); c.lens=mm; c.sensor_fit="VERTICAL"; c.dof.use_dof=True; c.dof.focus_distance=odak or d.length; c.dof.aperture_fstop=fs; return o
def ciz(out,w,h,s,png=False):
    sc=bpy.context.scene; r=sc.render; r.engine="CYCLES"; sc.cycles.device="CPU"; sc.cycles.samples=s; sc.cycles.use_denoising=True; sc.cycles.max_bounces=6; r.use_simplify=True; r.simplify_subdivision_render=1; r.resolution_x,r.resolution_y,r.resolution_percentage=w,h,100; sc.view_settings.view_transform="AgX"; sc.view_settings.look="AgX - Medium High Contrast"; r.image_settings.file_format="PNG" if png else "JPEG"; r.image_settings.color_mode="RGBA" if png else "RGB"; r.filepath=out; r.use_compositing=False; r.use_sequencer=False
    t=time.time(); bpy.ops.render.render(write_still=True); print("SURE",out,round(time.time()-t,1))

def ciz_png(o,w,h,s): ciz(o,w,h,s,True)
