"""Millimetre-scale fittings and ribbon. Local Y up, Z towards viewer.
Parts are centred on piercing pivots and on the actual necklace bail.
"""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent))
import math
from math import pi,cos,sin
import numpy as np
import bpy
from meshkit import geometry,material,group,new_scene,from_blender,vecs,view_at,sm
from paths import EDIT,record
import carry, optics, bags

tau=pi*2
finishes={
 'gold':('efba75',.19,.9),'platinum':('c8cfdd',.16,.84),
 'garnet':('8e1031',.12,.26),'onyx':('15131d',.13,.28),
 'pearl':('fff4e4',.23,.15),'crystal':('d2e2f3',.13,.55),
 'burnish':('754121',.34,.54),'ribbon':('2a2634',.59,.12),'rim':('524b60',.53,.15)}
finishes.update(carry.finishes)
finishes.update(optics.finishes)
finishes.update(bags.finishes)
materials={}

class Piece:
    def __init__(self,key,label):
        self.name=key
        self.label=label
        self.p,self.f,self.face=[],[],[]
    def grid(self,mat,n,m,sample,flip=False,wrap=False,turn=False):
        at=len(self.p)
        columns=n if wrap else n+1
        for j in range(m if turn else m+1):
            for i in range(columns):
                self.p.append(sample(i/n,j/m))
        for j in range(m):
            for i in range(n):
                next=(i+1)%columns
                a=at+j*columns+i
                b=at+j*columns+next
                c=at+((j+1)%m if turn else j+1)*columns+next
                d=c-next+i
                self.f.extend(((a,d,c),(c,b,a)) if flip else ((a,b,c),(c,d,a)))
                self.face.extend((mat,mat))
    def torus(self,mat,center,rx,ry,gauge,sides=48,section=10,yaw=0.,span=(0,1),flute=0.):
        def ring(u,v):
            h=tau*(span[0]+(span[1]-span[0])*u)
            a=tau*v
            r=gauge*(1.+flute*cos(18*h-2*a))
            x=(rx+r*cos(a))*cos(h)
            z=r*sin(a)
            return np.array(center)+(cos(yaw)*x+sin(yaw)*z,(ry+r*cos(a))*sin(h),-sin(yaw)*x+cos(yaw)*z)
        self.grid(mat,sides,section,ring,False,span==(0,1),True)
    def bead(self,mat,center,r,n=16,m=10):
        def bead(u,v):
            a,b=tau*u,pi*(v-.5)
            return np.array(center)+r*np.array([cos(a)*cos(b),sin(b),sin(a)*cos(b)])
        self.grid(mat,n,m,bead,True,True)
    def cut(self,mat,center,sw,sh,depth,drop=.0,sides=14):
        faces=[(.02,-.71),(.69,-.28),(1.,-.08),(1.,.06),(.763,.361),(.51,.57),(.0,.57)]
        def stone(u,v):
            k=round(v*(len(faces)-1))
            r,h=faces[k]
            a=tau*u+(pi/sides if k in (1,4) else .0)
            x=r*cos(a)
            y=r*sin(a)
            return np.array(center)+(x*sw*(1.-drop*y),y*sh,h*depth)
        self.grid(mat,sides,len(faces)-1,stone,False,True)
    def pin(self,mat,center,w,h,d,angle=0.,bevel=.28):
        # Rounded rectangles for the signet, post and raised star rays.
        def stamp(u,v):
            x,y,z=center
            t=tau*u
            size,depth=[(.01,-d),(.9,-d),(1.,-.63*d),(1.,.63*d),(.91,d),(.001,d)][round(v*5)]
            a=w*size*math.copysign(abs(cos(t))**bevel,cos(t))
            b=h*size*math.copysign(abs(sin(t))**bevel,sin(t))
            return (x+a*cos(angle)-b*sin(angle), y+a*sin(angle)+b*cos(angle),z+depth)
        self.grid(mat,28,5,stamp,False,True)
    def bail(self,mat,y):
        self.torus(mat,(0,y,.45),2.2,2.35,.67,32,10,pi*.44)
        self.torus(mat,(0,y-3.34,.78),1.91,2.08,.68,32,10,.25)
    def pendant(self,metal,gem,h=0.):
        self.bail(metal,h-1.3)
        self.torus(metal,(0,h-11.,0),6.2,7.55,.66,48,10,.0,flute=.08)
        self.cut(gem,(0,h-11.6,.92),4.5,6.55,4.1,.24)
        for j in range(6):
            a=tau*(j+.5)/6.
            self.bead(metal,(4.35*cos(a)*(1-.21*sin(a)),h-11.6+6.13*sin(a),1.78),.73)
        self.bead(metal,(0,h-19.2,.1),1.07)
    def medallion(self,metal,inlay):
        self.bail(metal,-1.4)
        y=-15.
        self.torus(metal,(0,y,0),10.55,10.55,1.02,64,12,flute=.083)
        self.pin(metal,(0,y,0),10.33,10.33,.87,bevel=1.)
        self.pin(inlay,(0,y,1.04),9.3,9.3,.37,bevel=1.)
        for j in range(32):
            a=j*tau/32
            self.bead(metal,(8.57*cos(a),y+8.57*sin(a),1.63),.46 if j%4 else .67,9,6)
        for i in range(4):
            self.pin(metal,(0,y,1.63),.8 if i%2==0 else .42,7.64-i%2*2.6,.34,i*pi/4.,1.75)
        self.cut('crystal',(0,y,2.4),1.88,1.88,1.8,.0,10)
    def put(self,dst,place):
        keys=sorted(set(self.face))
        obj=geometry(self.label,dst,self.p,self.f,None)
        obj.location=np.array(place)*.001
        obj['part']=self.name
        for k in keys:obj.data.materials.append(materials[k])
        ix=np.array([keys.index(k) for k in self.face],np.int32)
        obj.data.polygons.foreach_set('material_index',ix)
        obj.data.polygons.foreach_set('use_smooth',np.array([k not in ('crystal','garnet','onyx') for k in self.face],np.bool_))
        return obj

def ears(dst,male):
    metal,gem=('platinum','onyx') if male else ('gold','garnet')
    sex='M' if male else 'F'
    y=45 if male else -30
    for i,key in enumerate(['stud','hoop','hoop_long','drop','signature','helix']):
        if (not male and key in ['hoop','hoop_long','helix']) or (male and key=='signature'):continue
        obj=Piece(sex+'_'+key,sex+' · '+key)
        if key=='stud':
            obj.torus(metal,(0,0,0),4.01,4.01,.65)
            if male:
                obj.cut('onyx',(0,0,1.23),3.87,3.87,3.96,.0,12)
                for t in range(4):obj.bead(metal,(3.64*cos(pi*t/2.),3.64*sin(pi*t/2.),1.56),.64)
            else:
                obj.bead('pearl',(0,0,2.21),4.05,32,20)
                obj.torus(metal,(0,0,-.63),2.87,2.87,.31,36)
        elif key=='helix':
            obj.torus(metal,(0,-4.,0),5.34,4.64,1.14,48,10,flute=.12)
            obj.bead('crystal',(0,-8.25,1.14),1.13)
        elif key=='signature':
            obj.bead(metal,(0,0,0),2.7)
            obj.torus(metal,(0,-15.64,0),14.6,15.47,1.09,72,12,flute=.12)
            obj.torus(metal,(0,-15.64,-.13),12.75,13.73,.37,64)
            obj.pin(metal,(0,-12.,.32),.29,10.25,.29)
            obj.cut('garnet',(0,-23.,.42),4.23,5.77,4.1,.33)
            obj.bead(metal,(0,-17.81,.48),1.18)
            for k in range(9):
                a=pi*(1.31+.0475*k)
                obj.bead('crystal',(14.61*cos(a),-15.64+15.4*sin(a),.81),.62,10,6)
        else:
            obj.torus(metal,(0,-6.72,0),7.02,7.24,1.31,52,12,flute=.086)
            obj.bead(metal,(0,0,0),1.97)
            obj.torus(metal,(0,0,-.7),1.73,1.73,.54,24,8)
            if key=='drop':
                obj.pendant(metal,gem,-14.)
            if key=='hoop_long':
                obj.bail(metal,-14.4)
                obj.cut(metal,(0,-24.2,.45),3.79,6.3,4.21,.0,8)
                obj.cut(gem,(0,-24.2,2.),2.86,4.98,1.9,.0,8)
                obj.bead(metal,(0,-31.24,.55),1.27)
        obj.put(dst,(-104.+38.*i,y,0.))

def necklaces(dst):
    obj=Piece('link','Cable link')
    obj.torus('gold',(0,0,0),1.47,.83,.316,16,7)
    obj.put(dst,(.0,.0,.0))
    for i,metal in enumerate(['platinum','gold']):
        obj=Piece('medal_'+str(i),'Medallion · '+metal)
        obj.medallion(metal,'onyx' if not i else 'pearl')
        obj.put(dst,(75.,45.-75*i,0.))
    obj=Piece('tag','Rhodium · ingot')
    obj.bail('platinum',-.83)
    obj.pin('platinum',(0,-15,0),3.95,9.85,1.02)
    obj.pin('onyx',(0,-15,1.),2.86,8.83,.24)
    obj.pin('gold',(0,-15,1.32),.59,6.75,.154)
    for j in range(3):
        obj.bead('crystal',(0,-19.-1.4*j,1.66),.48)
    obj.put(dst,(109.,45.,0.))
    obj=Piece('pear','Vermeil · pear cut')
    obj.pendant('gold','garnet',-2.)
    obj.put(dst,(109.,-30.,0.))

def bow(dst):
    o=Piece('bow','Iris · double satin')
    for s in (-1,1):
        def bow_fold(u,v):
            a=u*pi
            t=2*v-1
            h=sin(a)
            width=12.+13.*h**.85
            x=s*(.6+62.*h**.75+2.*h*t-3.*h**3*t**6)
            y=t*width+h*(4.+s*1.52)+2.1*sin(3.41*t+.63*s)*h
            z=18.*sin(2.*a)+12.1*h+4.5*sin(t*5.25+2.32*a+s)*(.97-.58*h)+s*3.2*t*h
            return np.array((x,y,z))
        def bow_tail(u,v):
            t=2*v-1
            # A folded fork at the cut edge. Retain one quiet side,
            # one longer turn falling over the braid.
            h=sin(u*pi)
            width=11.+11.*sin(1.76*u)
            angle=-.12+.56*sin(4.*u+.33*s)
            length=149.-23.*s
            x=s*(7.+u*(48. if s>0 else 14.)+h*12.+t*width*cos(angle))
            y=-6.-u*length-(2.22+1.82*h)*t+u**6*(1.-abs(t))*12.
            z= -6.-8.*u-6.*h+2.4*sin(5.*u)+t*width*sin(angle)-2.85*cos(3.*t+u*4.37)
            return np.array((x,y,z))
        for panel,n in [(bow_fold,98),(bow_tail,80)]:
            o.grid('ribbon',n,34,panel,flip=s<0)
            for j in (0,1):
                def welt(u,v):
                    t=tau*v
                    return panel(u,j)+(.0,.61*cos(t),.67*sin(t))
                o.grid('rim',n,7,welt,turn=True)
                def selvedge(u,v):
                    return panel(u,(.038+.018*v) if j==0 else .962-.018*v)+(0.,0.,-.31)
                o.grid('rim',n,2,selvedge)
        def band(u,v):
            a=tau*u
            t=2*v-1
            return (t*11.6,14.7*sin(a)*(1.+.084*t*t),13.6*cos(a)*(1.+.067*t*t)+1.*sin(7.*t+1.2*a))
    o.grid('ribbon',48,27,band,wrap=True)
    o.put(dst,(220.,75.,0.))

def bake(obj,raw,spec):
    m=obj.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
    point=from_blender(vecs(m.vertices))
    assert len(point)<65536 and np.amax(np.abs(point))<251,(obj.name,len(point))
    idx=np.empty(len(m.loop_triangles)*3,np.int32)
    m.loop_triangles.foreach_get('vertices',idx)
    ix=np.empty(len(m.loop_triangles),np.int32)
    m.loop_triangles.foreach_get('material_index',ix)
    indices=[]
    ranges=[]
    for k,mat in enumerate(m.materials):
        faces=idx.reshape(-1,3)[ix==k].ravel().astype('<u2')
        if len(faces):
            ranges.append([mat.name,len(faces)])
            indices.append(faces)
    raw.extend(bytes((-len(raw))%4))
    at=len(raw)
    raw.extend(np.rint(point*128).astype('<i2').tobytes())
    raw.extend(np.concatenate(indices).astype('<u2').tobytes())
    spec[obj['part']]=[at,len(point),ranges]

if __name__=='__main__':
    if 'export' not in sys.argv:
        new_scene('Velvet · Goldsmith')
        materials={k:material(k,*v) for k,v in finishes.items()}
        ear=group('Piercings')
        ears(ear,True)
        ears(ear,False)
        necklaces(group('Bails + charms'))
        bow(group('Half-up'))
        carry.make(group('Accessories + café'),Piece)
        optics.make(group('Optical frames'),Piece)
        bags.make(group('Leather goods'),Piece)
        view_at((.085,0,-.016),.37)
        bpy.ops.wm.save_as_mainfile(filepath=str(EDIT/'Jewels.blend'),compress=True)
    raw=bytearray()
    spec={}
    for obj in sorted(bpy.context.scene.objects,key=lambda o:o.name):
        if 'part' in obj:
            bake(obj,raw,spec)
    assert len(spec)==32 and {'surf','ivory','classic','latte','obsidian','vesper','browline',
                              'glint','courier','baguette','folio','noir','feline','alloy','sliver',
                              'crescent','onyxbag','lockbox'}<=spec.keys(),spec.keys()
    record('jewels',spec,raw)
    print(len(spec),'jewels and ribbon /',len(raw),'bytes')
