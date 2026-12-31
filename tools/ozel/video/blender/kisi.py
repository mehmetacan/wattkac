import bpy,math
from mathutils import Vector,Matrix,Euler
R=math.radians; up=lambda: bpy.context.view_layer.update()
def cer(y,p): y=Vector(y).normalized(); z=-Vector(p); z=(z-z.dot(y)*y).normalized(); return Matrix((y.cross(z),y,z)).transposed()
class Kisi:
    def __init__(s,rig,el,dir,par): s.rig=rig; s.pb=rig.pose.bones; s.ad=(el,dir,par)
    def el(s,y,yer,yon,avuc):
        """El bileği: yer (kişinin kendi ekseninde), parmakların yönü, avucun baktığı yön."""
        b=s.pb[s.ad[0]+y]; m=(cer(yon,avuc)@cer((-1 if y=="R" else 1,0,0),(0,0,-1)).inverted()@b.bone.matrix_local.to_3x3()).to_4x4(); m.translation=Vector(yer); b.matrix=m; up()
    def dirsek(s,y,p): b=s.pb[s.ad[1]+y]; m=b.matrix.copy(); m.translation=Vector(p); b.matrix=m; up()
    def kivir(s,y,a):
        for n,v in a.items():
            for i,x in enumerate(v):
                b=s.pb[s.ad[2].format(n=n,i=i+1,y=y)]; b.rotation_mode="XYZ"; b.rotation_euler.x=R(x)
    def bas(s,x,y,z):
        b=s.pb["FK-Head"]; b.rotation_mode="QUATERNION"; k=b.bone.matrix_local.to_3x3(); b.rotation_quaternion=(k.inverted()@Euler((R(x),R(y),R(z))).to_matrix()@k).to_quaternion()
    def goz(s,p): b=s.pb["TGT-Eyes"]; m=b.bone.matrix_local.copy(); m.translation=Vector(p); b.matrix=m
ACIK={"Index":(4,6,4),"Middle":(2,5,4),"Ring":(5,8,6),"Pinky":(8,10,8),"Thumb":(4,4,4)}
TEL={"Index":(6,12,10),"Middle":(8,13,10),"Ring":(10,16,12),"Pinky":(13,22,16),"Thumb":(26,10,14)}
RAHAT={"Index":(14,18,12),"Middle":(18,22,14),"Ring":(22,26,16),"Pinky":(26,28,18),"Thumb":(12,10,10)}
def ikili(): return Kisi(bpy.data.objects["RIG-rain"],"IK-Hand_Parent.","IK-Pole-Forearm.","FK-{n}{i}.{y}"),Kisi(bpy.data.objects["RIG-Snow"],"IK-Wrist.","POLE-Arm.","FK-Finger_{n}{i}.{y}")
