"""Velvet · fine ribbed stocking and a rolled, double-knit cuff."""
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).parent))
import bpy
import numpy as np
from math import cos,sin,pi
from meshkit import new_scene,group,geometry,material,view_at,vecs,from_blender
from paths import EDIT,record

N=240
# Height, nominal radius (mm), depth of knit ribs. Returning to the inside
# of the opening gives a real turnover above the calf rather than a cut edge.
profile=[
 (68,30,.06),(86,31,.07),(98,31.5,.08),(106,31.5,.08),(111,31.7,.09),(116,31.9,.09),
 (121,32.4,.12),(126,32.6,.13),(132,32.8,.1),(138,32.8,.17),(143,32.7,.18),
 (148,32.9,.13),(152,32.8,.13),(157,32.6,.16),(161,32.6,.16),(165,32.5,.16),
 (169,32.5,.15),(173,32.5,.15),(178,32.5,.16),(181,32.4,.16),(184,32.4,.16),
 (185.5,32.18,.16),(186.4,32.04,.16),(187.,32.38,.19),(187.8,32.82,.24),
 (188.5,32.98,.29),(189.4,32.7,.28),(190.1,32.61,.34),(191.,32.91,.33),
 (193.,33.,.36),(197.,33.,.36),(202.,32.96,.36),(206.,32.88,.34),
 (208.,32.75,.35),(209.7,32.72,.28),(210.2,32.62,.12),(210.7,32.79,.12),
 (211.2,32.94,.09),(212.,32.87,.09),(212.58,32.57,.08),(213.,31.87,.07),
 (213.28,31.,.035),(213.1,30.,.03),(212.5,29.,.01),(211.,28.,0),
 (208.,26.,0),(202.,25.,0)]
def make():
    new_scene('Velvet · Rib room')
    dst=group('Folded cuff')
    pts=[]
    faces=[]
    for j,(height,radius,amplitude) in enumerate(profile):
        for i in range(N):
            angle=2.*pi*i/N
            r=radius+amplitude*(cos(angle*N/4)-.14*cos(angle*N/2))
            r+=.81*sin(.254*height+.52*sin(angle*3.))*np.exp(-((height-147.)/22.)**2)
            pts.append((sin(angle)*r,height,cos(angle)*r))
            if j:
                a=j*N+i
                b=j*N+(i+1)%N
                faces.extend([(a-N,b-N,a),(a,b-N,b)])
    obj=geometry('Rib 60',dst,pts,faces,material('Combed cotton','46414c',.91))
    obj['knit']=N
    view_at((0,0,.147),.33)
    bpy.ops.wm.save_as_mainfile(filepath=str(EDIT/'Hosiery.blend'),compress=True)
    return obj
if __name__=='__main__':
    obj=next(o for o in bpy.data.objects if 'knit' in o) if 'export' in sys.argv else make()
    mesh=obj.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
    p=from_blender(vecs(mesh.vertices))
    faces=np.empty(len(mesh.loop_triangles)*3,np.int32)
    mesh.loop_triangles.foreach_get('vertices',faces)
    assert len(p)==N*len(profile)
    data=np.rint(p*128).astype('<i2').tobytes()+faces.astype('<u2').tobytes()
    record('knit',dict(columns=N,points=len(p),elements=len(faces)),data)
    print(len(p),'vertices /',len(faces)//3,'faces')
