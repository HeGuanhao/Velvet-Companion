"""Velvet last room. Sculpt both collar heights of each shoe in Blender.
All dimensions are millimetres, with the ankle at (0,84,0). Each upper,
inlay and underfoot detail is exported from evaluated geometry.
"""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent))
import bpy
import numpy as np
from math import pi,sin,cos
from mathutils.bvhtree import BVHTree
from meshkit import geometry,material,shape,from_blender,vecs,sm,bell,group,new_scene,view_at
from paths import read,record,EDIT

names={'shoes04':'Oxford','shoes01':'Brogue','shoes03':'Logger','shoes05':'Chalk','shoes06':'Coast'}
colors={
 'Oxford':['44383b','8e7968','242027'],
 'Brogue':['984a23','c08451','452720'],
 'Logger':['775740','c39a62','312a29'],
 'Chalk':['d5cbbd','f7eee0','976e4b'],
 'Coast':['253c55','9caebc','333541']}
parts=['Findings','Calf','Grain','Nubuck','Mesh','Rubber','Stitch','Cord']

def fit(points,cut):
    """Pin the stack and contact plane. A single warp on the upper,
    cap and hardware avoids stitches falling into leather or floating."""
    q=points.copy()
    x,y,z=points.T
    fore=sm(89.,208.,z)
    heel=1.-sm(-51.,9.,z)
    waist=bell((z-51.)/45.)*sm(26.,48.,abs(x))
    curl=sm(137.,220.,z)
    instep=bell((z-72.)/50.)*sm(47.,99.,y)
    side=sm(13.,48.,abs(x))
    if cut=='Oxford':
        q[:,2]+=8.3*fore-1.5*heel
        q[:,0]*=1.-.107*fore-.049*waist
        q[:,1]+=curl*1.82+2.7*instep-1.48*fore*sm(33.,61.,y)
    elif cut=='Brogue':
        q[:,0]*=1.-.031*waist-.033*fore+.029*heel
        q[:,1]+=curl*2.1+3.1*instep+1.42*fore*sm(43.,61.,y)
        q[:,2]+=3.1*fore
    elif cut=='Logger':
        q[:,0]*=1.+.047*bell((z-161.)/71.)+.021*heel
        q[:,1]+=5.2*sm(49.,125.,y)+curl*1.65
        q[:,2]+=1.3*fore-1.1*heel
    elif cut=='Chalk':
        q[:,0]*=1.+.031*bell((z-167.)/57.)-.036*waist
        q[:,2]-=3.4*curl
        q[:,1]+=1.3*fore+2.1*sm(3.,30.,y)-3.2*instep
    else:
        q[:,1]+=5.6*heel*sm(4.,31.,y)-5.3*fore*sm(23.,77.,y)+8.1*curl
        q[:,2]+=8.9*fore-6.5*heel*(1.-sm(28.,73.,y))
        q[:,0]*=1.-.044*waist-.087*curl
    # Two shallow diagonal flex creases with different spans. Slightly
    # stronger where the vamp opens on the outer side of the instep.
    s=q.copy()
    flex=sm(22.,57.,y)*(1.-sm(83.,119.,y))
    a=(z-102.-.16*x+.0041*x*x)/5.4
    b=(z-117.+.04*x+.0027*x*x)/4.7
    pull=flex*(.63+.18*side+.14*sm(-37.,33.,x))
    seam=-1.4*bell(a)+.93*bell(a+.92)-.91*bell(b)+.59*bell(b-1.38)
    force=pull*seam*(.51 if cut in ['Chalk','Coast'] else 1.)
    s[:,1]+=force*(1-.77*side)
    s[:,0]+=force*side*np.sign(x)
    if cut in ('Chalk','Coast'):
        s[:,0]+=np.sign(x)*sm(32.,51.,abs(x))*.66*bell((y-15.)/4.4)
    return q,s

def attach(obj,style,color):
    g=obj.data
    cols=g.color_attributes.new(name='Finish',type='FLOAT_COLOR',domain='POINT')
    cols.data.foreach_set('color',np.ascontiguousarray(np.column_stack((color,np.ones(len(style)))),np.float32).ravel())
    for i,key in enumerate(['category','roughness','metal','seam_mm']):
        attr=g.attributes.new(name=key,type='FLOAT',domain='POINT')
        attr.data.foreach_set('value',np.ascontiguousarray(style[:,i],np.float32))
    obj['workshop']='last'
    # Each independent finish remains editable in material preview.
    colours=np.column_stack((style[:,:3],np.round(color,4)))
    _,ids=np.unique(colours,axis=0,return_inverse=True)
    ids=ids.ravel()
    unique=np.unique(colours,axis=0)
    for k,(cat,rough,metal,r,gc,b) in enumerate(unique):
        name=parts[int(cat)]+' '+''.join('%02X'%int(255*t**.45) for t in [r,gc,b])+' '+str(round(100*rough))
        mat=bpy.data.materials.get(name) or bpy.data.materials.new(name)
        mat.diffuse_color=(r,gc,b,1)
        mat.metallic=metal
        mat.roughness=rough
        g.materials.append(mat)
    first=np.empty(len(g.polygons),np.int32)
    g.polygons.foreach_get('loop_start',first)
    loops=np.empty(len(g.loops),np.int32)
    g.loops.foreach_get('vertex_index',loops)
    g.polygons.foreach_set('material_index',np.asarray(ids[loops[first]],np.int32))

def rgb(hexcode):
    return np.array([(c/255./12.92 if c<=10 else ((c/255.+.055)/1.055)**2.4) for c in bytes.fromhex(hexcode)])

class Detail:
    def __init__(self,point,tri,cut):
        self.bvh=BVHTree.FromPolygons(point.tolist(),tri.tolist(),all_triangles=True)
        self.v,self.f,self.style,self.paint=[],[],[],[]
        self.cut=cut
        self.col=[rgb(s) for s in colors[cut]]

    def hit(self,pt,axis):
        p,normal,index,depth=self.bvh.ray_cast(pt,axis,400.)
        if p is None:return
        return np.array(p)
    def section(self,n,m,get,mat,style):
        first=len(self.v)
        vs=[]
        for j in range(m+1):
            for i in range(n+1):
                p=get(i/n,j/m)
                if p is None:return
                vs.append(p)
        self.v.extend(vs)
        self.paint.extend([self.col[mat]]*len(vs))
        self.style.extend([style]*len(vs))
        for j in range(m):
            for i in range(n):
                k=first+j*(n+1)+i
                self.f.extend([(k,k+1,k+n+1),(k+n+1,k+1,k+n+2)])

    def leather(self):
        # The small inset rubber chevrons follow the curved, upturned sole
        # rather than an arbitrary flat plane beneath the toe.
        for sign in (-1,1):
            for k in range(10):
                def line(u,v):
                    x=sign*(4.+u*(38.-max(0,k-6)*3.))-3.
                    z=103.+k*10.2+u*9.+4.4*v
                    p=self.hit((x,-16.,z),(0,1,0))
                    if p is None:return
                    p[1]-=.84*min(1.,6.*min(v,u,1.-u,1.-v))
                    return p
                self.section(18,7,line,2,(5,.78,0,0))
        # Short brass heel pins, flush with the outsole.
        for j in range(16):
            a=(j/15-.5)*pi*1.41
            x=30.*sin(a)
            z=-28.-24.*cos(a)
            self.section(12,1,lambda u,v:(x+v*1.41*sin(2*pi*u),.047,z+v*1.41*cos(2*pi*u)),1,(0,.38,.55,0))
        for side in (-1,1):
            for i in range(5):
                def vent(u,v):
                    z=-33.+i*4.3+1.26*sin(u*2*pi)*v
                    y=55.+i*.93+1.26*cos(u*2*pi)*v
                    p=self.hit((side*92.,y,z),(-side,0.,0.))
                    if p is None:return
                    p[0]+=side*.5*(1.-v**4)
                    return p
                self.section(14,4,vent,1 if i==2 else 2,(0,.29,.42,0))
    def boot(self):
        # Raised leather heel counter, double topstitched rolled margin.
        for side in (-1,1):
            def edge(u,v):
                z=-48.+50.*u
                low=46.-5.*sin(pi*u)
                y=low+(20.+8.*(1.-u))*v
                p=self.hit((side*92.,y,z),(-side,0.,0.))
                if p is None:return
                p[0]+=side*(1.29*max(0.,sin(pi*u)*sin(pi*v))**.4)
                return p
            self.section(33,14,edge,2,(2,.47,0,0))
            for j in range(13):
                def stitch(u,v):
                    p=edge(.019+(j+u*.66)*.074,.86+v*.039)
                    if p is None:return
                    p[0]+=side*.53
                    return p
                self.section(3,2,stitch,0,(1,.61,0,0))
            for j in range(8):
                def ribs(u,v):
                    z=82.+j*11.52+4.4*u+3.3*v
                    y=14.+10.3*u
                    p=self.hit((side*90.,y,z),(-side,0,0))
                    if p is None:return
                    p[0]+=side*.92*sin(pi*v)*sin(pi*u)**.26
                    return p
                self.section(9,6,ribs,2,(5,.79,0,0))
    def sport(self):
        # Runner heel cage vs low court-shoe counter. Wrap each insert
        # over the measured side of the foam, with rounded ramped edges.
        coast=self.cut=='Coast'
        for side in (-1,1):
            def counter(u,v):
                z= -45.+(114. if coast else 74.)*u
                y= (16.9+6.*sin(4.*u)+4.*u if coast else 14.+3.*u)
                y+= (14. if coast else 9.)*sin(pi*u)**.51*(v-.5)
                p=self.hit((90.*side,y,z),(-side,0.,0.))
                if p is None:return
                p[0]+=side*(.7+1.54*sin(pi*v)**.39)*sm(0.,.081,min(u,1.-u))
                return p
            self.section(51,11,counter,0,(5,.43,0,0))
            def glint(u,v):
                p=counter(.068+.86*u,.37+.26*v)
                if p is None:return
                p[0]+=side*.32
                return p
            self.section(51,4,glint,1,(5,.37,.041,0))
            for k in range(12 if coast else 8):
                def tread(u,v):
                    z=89.+k*8.+v*2.5+u*(5.1 if coast else 1.1)
                    y=10.8+u*7.6+10.*sm(130.,204.,z)
                    p=self.hit((side*90.,y,z),(-side,0.,0.))
                    if p is None:return
                    p[0]+=side*.83*sin(pi*v)*sm(0.,.19,min(u,1.-u))
                    return p
                self.section(10,6,tread,1 if coast else 0,(5,.71,0,0))
    def object(self,collection):
        if self.cut in ('Oxford','Brogue'):self.leather()
        elif self.cut=='Logger':self.boot()
        else:self.sport()
        obj=geometry(self.cut+' · details',collection,self.v,self.f,None)
        attach(obj,np.array(self.style),np.array(self.paint))
        return obj

def export(collection):
    parts=[]
    offset=0
    tris=[]
    for obj in sorted(collection.objects,key=lambda ob:ob.name):
        mesh=obj.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
        p=from_blender(vecs(mesh.vertices))
        idx=np.empty(len(mesh.loop_triangles)*3,np.int32)
        mesh.loop_triangles.foreach_get('vertices',idx)
        coords=np.empty(len(p)*4,np.float32)
        mesh.color_attributes['Finish'].data.foreach_get('color',coords)
        cols=coords.reshape(-1,4)[:,:3]
        style=np.empty((4,len(p)),np.float32)
        for k,key in enumerate(['category','roughness','metal','seam_mm']):
            mesh.attributes[key].data.foreach_get('value',style[k])
        parts.append((p,style.T,cols))
        tris.append(offset+idx)
        offset+=len(p)
    p,styles,colors=[np.vstack(chunk) for chunk in zip(*parts)]
    idx=np.concatenate(tris)
    assert len(p)<65535 and idx.max()<len(p) and np.all(np.isfinite(p))
    assert np.max(np.abs(p))<455. and np.min(p[:,1])>-.2 and np.max(np.abs(styles[:,3]))<1023.
    # Pack material parameters separately so gzip can share long runs.
    data=bytearray()
    header={}
    def put(name,ar,dtype):
        data.extend(bytes((-len(data))%4))
        header[name]=(len(data),ar.size)
        data.extend(ar.astype(dtype).tobytes())
    put('position',np.rint(p*64),'<i2')
    put('material',np.rint(styles[:,:3]*[1,255,255]),'u1')
    put('seam',np.rint(styles[:,3]*64),'<u2')
    put('color',np.rint(colors*65535),'<u2')
    put('faces',idx,'<u2')
    record(collection['last'],header,data)
    print(collection['last'],len(p),'vertices /',len(idx)//3,'faces')

def make():
    new_scene('Velvet • Last room')
    for i,(id,cut) in enumerate(names.items()):
        for long in (0,1):
            key=id+'_'+str(long)
            src=read(key)
            p=np.asarray(src['vertices']).reshape(-1,3)
            tri=np.asarray(src['indices']).reshape(-1,3)
            style=np.asarray(src['styles']).reshape(-1,4)
            color=np.asarray(src['colors']).reshape(-1,3)
            coll=group(src['label']+(' · Trouser' if long else ' · Exposed'))
            coll['last']=key
            obj=geometry(cut+' · Last',coll,p,tri,None)
            body,creased=fit(p,cut)
            shape(obj,'Fit · '+cut,body)
            shape(obj,'Vamp · flex',p+(creased-body))
            attach(obj,style,color)
            det=Detail(creased,tri,cut).object(coll)
            obj.location=det.location=((i-2)*.192,.265-long*.43,0)
            bpy.context.view_layer.update()
            export(coll)
    view_at((0,0,.045),1.35)
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.region_3d.view_rotation=(.8,.48,.18,.31)
    bpy.ops.wm.save_as_mainfile(filepath=str(EDIT/'Lasts.blend'),compress=True)

if __name__=='__main__':
    if 'export' in sys.argv:
        for c in bpy.context.scene.collection.children:
            if 'last' in c:export(c)
    else:make()
