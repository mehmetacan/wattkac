"""Kapanıştaki Faz: saydam katmandan kırpılır, birlestir.py ile aynı doygunluk (SAYDAM, CANLI). python faz_png.py <kf.png> <çıktı.png>"""
import sys,os,numpy as np
from PIL import Image
from birlestir import canli
f=np.asarray(Image.open(sys.argv[1]).convert("RGBA"),float)/255; f=canli(f); f[...,3]**=float(os.environ.get("SAYDAM","1")); g=Image.fromarray((f*255).astype("uint8")); b=g.getchannel("A").point(lambda a:255*(a>90)).getbbox(); g.crop((b[0]-6,b[1]-6,b[2]+6,b[3]+6)).resize(((b[2]-b[0]+12)*2,(b[3]-b[1]+12)*2),3).save(sys.argv[2])
