"""Small Blender readers shared by the character exporter and local AO baker."""
from mathutils import Vector
import numpy as np

SMILE = {'lip_corner_puller_l': .413, 'lip_corner_puller_r': .457,
         'cheek_raiser_l': .19, 'cheek_raiser_r': .206, 'upper_lip_raiser_l': .052,
         'upper_lip_raiser_r': .052, 'jaw_drop': .031}


def read(seq,field,cols=3,kind='f'):
    data=np.empty(len(seq)*cols,dtype=kind)
    seq.foreach_get(field,data)
    return data.reshape(-1,cols) if cols>1 else data

def attrib(mesh,key,default=None):
    attr=mesh.attributes.get(key)
    if attr is None:return default
    if attr.data_type=='BOOLEAN':return read(attr.data,'value',1,'?')
    if attr.data_type=='FLOAT_VECTOR':return read(attr.data,'vector')
    return read(attr.data,'value',1)


def block_weights(ob,indices,default='head'):
    mapping={g.index:indices[g.name] for g in ob.vertex_groups if g.name in indices}
    j=np.zeros((len(ob.data.vertices),4),'u1')
    w=np.zeros(j.shape,'f')
    for i,v in enumerate(ob.data.vertices):
        rows=sorted(((entry.weight,mapping[entry.group]) for entry in v.groups
                    if entry.group in mapping and entry.weight>1.e-6),reverse=True)[:4] or [(1.,indices[default])]
        for col,(factor,bone) in enumerate(rows):
            w[i,col]=factor
            j[i,col]=bone
    w/=np.maximum(w.sum(axis=1,keepdims=True),.00001)
    return j,w

def faces(me):
    me.calc_loop_triangles()
    return read(me.loop_triangles,'vertices',3,'i')

SHAPES=('frame.shoulders','frame.chest','frame.waist','frame.hips','frame.arms','frame.legs',
        'Build.forearm','Build.palm','Build.calf')


def occlusion(p,t,radius=.023,count=34,base=.062):
    """Local bent-fold ambient visibility in bind space. Leave large,
    pose-dependent shadows to the render. Does not sample other garments."""
    from mathutils.bvhtree import BVHTree
    bvh=BVHTree.FromPolygons(p.tolist(),t.tolist(),all_triangles=True)
    n=np.zeros_like(p)
    tri=p[t]
    nn=np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0])
    for ix in range(3):np.add.at(n,t[:,ix],nn)
    n/=np.maximum(np.linalg.norm(n,axis=-1,keepdims=True),1.e-9)
    ids=np.unique(t)
    u=(np.arange(count,dtype='f')+.5)/count
    angle=np.arange(count,dtype='f')*2.3999632297
    z=1.-2.*u
    xy=np.sqrt(1.-z*z)
    rays=np.stack((xy*np.cos(angle),xy*np.sin(angle),z),axis=1)
    basis=[Vector(d) for d in rays]
    near=p+n*.00029
    out=np.ones(len(p),dtype='f')
    for i in ids:
        x=Vector(near[i])
        nor=Vector(n[i])
        a=0.
        for d in basis:
            dot=d.dot(nor)
            if dot<.018:continue
            dist=bvh.ray_cast(x,d,radius)[3]
            if dist is not None:a+=dot*(1.-dist/radius)**1.15
        out[i]=min(1.,base+(1.-base)*max(0.,1.-a*4./count)**1.51)
    for _ in range(2):
        a=np.zeros(len(p),'f')
        b=np.zeros(len(p),'f')
        center=out[t].mean(1)
        for k in range(3):
            np.add.at(a,t[:,k],center)
            np.add.at(b,t[:,k],1.)
        out=.64*out+.36*np.divide(a,b,out=out.copy(),where=b>0)
    return out
