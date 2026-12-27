"""Editable pressings and hardware for every exposed waistband.
X follows the seam, Y is up, Z is the distance from the supporting panel.
"""
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).parent))
import bpy
import math
import numpy as np
from meshkit import group,new_scene,view_at,geometry,material,vecs,from_blender
from paths import record,EDIT

tau=2*math.pi
sine=lambda t:math.sin(math.pi*t)
out=bytearray()
parts={}
new_scene('Velvet • Waist details')
metal=material('Antique brass','b79369',.29,.78)
cloth=material('Indigo','384968',.77)
thread=material('Honey stitch','c99f6d',.71)

def make(name,n,m,shape,channel,mat):
    row,uv,faces=[],[],[]
    for j in range(m+1):
        for i in range(n+1):
            x,y,z,light=shape(i/n,j/m)
            row.append((x,y,z))
            uv.append((light,channel,i/n,j/m))
            b=j*(n+1)+i
            if i*j:faces.extend([(b-n-2,b-1,b),(b-n-2,b,b-n-1)])
    obj=geometry(name,collection,row,faces,mat)
    obj.location=cursor
    obj['stitch_channel']=channel
    mesh=obj.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
    points=from_blender(vecs(mesh.vertices))
    raw=np.column_stack((points,uv)).astype('<f4')
    parts[name]=[len(out),n,m]
    out.extend(raw.tobytes())

def lathe(name,profile,kind=35):
    def turn(u,v):
        r,h,w=profile[round(v*(len(profile)-1))]
        return r*math.cos(u*tau),r*math.sin(u*tau),h,w
    make(name,28,len(profile)-1,turn,kind,metal)

collection=group('Fly and folded waistband')
cursor=(0,0,0)
# x = 0..1000 around the full waist. Use a returned top edge folded
# back into the lining and two shallow stitch channels below it.
section=[(7.,-2.,.44),(1.2,-1.9,.62),(.1,-.7,.78),(-.5,.9,.99),(.2,2.,1.07),
   (1.4,2.35,1.03),(3.8,2.1,.86),(5.,1.75,.76),(7.2,2.4,.93),(16.,2.65,.96),
   (24.,2.65,.92),(28.,2.1,.94),(30.,1.9,.74),(31.8,2.2,.8),(33.,1.8,.75),(33.6,.2,.63),(32.,-.9,.42)]
def band(u,v):
    depth,lift,w=section[round(v*(len(section)-1))]
    return 1000*u,-depth,lift,w
make('Waist binding',160,len(section)-1,band,31,cloth)
cursor=(.038,0,0)
def belt(u,v):
    depth=1.7+39.*v
    ridge=(sine(u)**.52)*1.05
    h=3.4+ridge+3.7*sine(v)-3.7*(1.-sine(v))**12
    return 14.*(u-.5)+1.5*v,-depth,h,.74+.21*sine(u)+.11*math.cos(5*v)
make('Keeper',9,26,belt,32,cloth)
cursor=(.081,0,0)
def facing(u,v):
    belly=math.sqrt(max(0.,1.-v*v*v*v))
    angle=math.pi*min(1.,u*6.)
    depth=30.+v*(115.-6.*u)
    h=(1.1+1.8*(1.-u)+.55*math.sin(angle))*sine(v)**.39
    return 28.*belly*u-.6,-depth,h,.68+.25*math.sin(.25+u*math.pi)
make('Fly',10,30,facing,33,cloth)
cursor=(.115,0,0)
collection=group('Fastenings')
lathe('Tack',[(.1,-1,.44),(7.7,-1,.45),(8.6,.8,.63),(8.8,2,.72),
       (8.46,2.63,.98),(7.92,2.91,1.08),(7.46,2.78,.82),(7.2,2.15,.58),
       (6.8,1.93,.87),(3.4,2.3,1.12),(3.,2.,.64),(2.74,2.38,.97),(2.5,2.71,1.),(.01,3.05,.96)])
cursor=(.14,0,0)
lathe('Rivet',[(.01,-1.,.53),(3.2,-1,.42),(3.45,1.27,.85),(3.12,1.94,1.17),
              (2.68,1.88,.91),(2.45,1.37,.63),(1.8,1.68,.96),(.02,1.83,1.)])
cursor=(.166,0,0)
lathe('Horn',[(.01,-1,.42),(7.1,-1,.51),(7.9,1.11,.81),(7.54,2.15,1.06),(6.7,2.29,1.14),
       (5.23,1.75,.87),(3.06,1.49,.66),(.01,1.6,.9)],36)
record('waist',parts,out)
view_at((.086,0,-.048),.235)
bpy.ops.wm.save_as_mainfile(filepath=str(EDIT/'Hardware.blend'),compress=True)
print(len(parts),'notions',len(out),'bytes')
