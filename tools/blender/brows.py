"""Twelve editable brow grooms. UV clumps conform to the blink and facial shape keys."""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent))
import math
import bpy
import numpy as np
from mathutils.bvhtree import BVHTree
from meshkit import read_attr, new_scene, material, group, view_at
from comb import curves, attribute
from paths import record, read, EDIT

# Inner height, apex, tail height, arch, breadth, start, span, fibre count.
STYLES=[
    (1688,1683,1692,.62,13.9,25,88,365),   # soft and low
    (1690,1676,1687,.68,11.9,24,91,384),
    (1692,1674,1684,.72,13.3,26,89,383),
    (1688,1680,1692,.63, 8.2,24,96,301),
    (1690.1,1676.9,1688.5,.657,13.8,22.5,95,539),
    (1692,1681,1695,.59,10.2,26,93,314),
    (1688,1683,1690,.63, 6.9,27,82,235),
    (1688,1680,1687,.58,13.6,23,90,294),
    (1691,1681,1692,.71,17.1,20,94,455),
    (1689,1678,1694,.64, 8.7,24,91,275),
    (1691,1679,1689,.72,13.2,27,79,313),
    (1691.4,1680.4,1694.3,.68,16.9,20.1,95.7,641)
]
def flow(index,side):
    rng=np.random.default_rng(1700+index*23+side)
    start,peak,tail,arch,thick,left,width,n=STYLES[index]
    def outline(u):
        u=max(0.,u)
        t=np.minimum(u/arch,1.)
        k=np.maximum((u-arch)/(1.-arch),0.)
        spine=start+(peak-start)*(.72*t+.28*(3.-2.*t)*t*t)+(tail-peak)*k**1.5
        breadth=thick*(.52+.48*np.minimum(1,u*5.9)**.77)*np.maximum(.015,1-u**2.72)**.7
        return spine,breadth
    paths=[]
    sizes=[]
    for i in range(n):
        # The head is made of distinct rising hairs. The upper row turns
        # over onto the laterally combed foot; tips meet near the outer arch.
        # Stratify the main grooms. Even coverage at the apex prevents
        # the stray, disconnected tufts left by pure random sampling.
        combed=index in (4,11)
        u=((-0.034+(i+rng.random())/n) if combed else rng.uniform(-.043,.961))
        if u<.03 and rng.random()<.46:u+=rng.uniform(.01,.055) if combed else rng.uniform(.04,.31)
        v=rng.uniform(-.515,.551)
        tuft=np.clip((.197-u)/.215,0.,1.)
        v=v*(1.-.401*tuft)+.21*tuft
        length=rng.uniform(.072,.174)
        forward=min(1.004+.027*np.sin(17.*i),u+length*(1.-.587*tuft))
        s0,w0=outline(max(0.,u))
        s1,w1=outline(forward)
        flick=.76*tuft+.167*max(.0,1.-u*2.5)
        # Overlapping rows meet softly through the arch. Blend
        # direction with the root position to avoid clipped chevrons.
        row=-.254+.441*np.clip((v+.37)/.49,0.,1.)
        end=np.clip(.65*v-row-flick+rng.normal(0,.149),-.84,.68)
        if combed:
            # Draw a softer tail on the strong arch. Keep the majority
            # of hairs aligned, with only the occasional short crossing.
            comb=np.clip((u-.036)/.28,0,1)
            end=(1.-.65*comb)*end+(.71*v-.029)*.65*comb
            v*=1.-.09*np.clip((u-.53)/.26,0,1)
        x0=left+width*u
        x1=left+width*forward
        y0=s0+v*w0+rng.normal(0,.625)
        y1=s1+end*w1+rng.normal(0,.862)*(1.-.76*np.clip((u-.71)/.21,0,1))
        t=np.linspace(0,1,6)
        x=x0+(x1-x0)*t-np.sin(t*np.pi)*(.241+tuft*1.27)
        y=y0+(y1-y0)*t-np.sin(t*np.pi)*rng.uniform(.26,1.76)
        if combed:
            # Compensate for the dip in the UVs over the frontal bone.
            # Steer the middle hairs upwards before combing the tail out.
            f=(x-left)/width
            y-=(4.15 if index==11 else 4.04)*np.exp(-((f-.36)/.260)**2)
            y+=.35*np.sin(np.pi*t)*(1.-tuft)+1.38*np.clip((f-.76)/.24,0,1)**2
            # A soft envelope preserves individual tips without a bright
            # gap before the arch or a hook on the inner edge.
            root=np.clip((.22-f)/.25,0.,1.)
            y+=root*(1.58*t**1.26-.34)
            y+=.84*np.exp(-((f-.68)/.146)**2)
            # Keep individual roots upright. A handful of slightly higher
            # fibres at the leading edge break up the solid outline.
            feather=root*(.5+.5*np.sin(1.65*i+side))
            x+=root*(1.49*t+.47*np.sin(np.pi*t))-feather*t*1.88
            y-=feather*(.72+1.52*t)
            y-=np.sin(2.61*i)*np.sin(t*np.pi/2)*.61*(1.-f)
            if index==11:
                # Keep the arch hairs within a gently narrowing envelope.
                # This retains gaps at the roots but avoids a double tail.
                envelope=np.array([outline(s)[0] for s in f])
                envelope-=4.15*np.exp(-((f-.36)/.260)**2)
                mix=.24*np.clip((f-.18)/.29,0,1)
                y=y*(1.-mix)+envelope*mix
        paths.append(np.column_stack([x,y]))
        radius=rng.uniform(.193,.424) if combed else rng.uniform(.251,.544)
        sizes.append(radius*(1.-.26*tuft)*(1.-.42*np.clip((u-.74)/.22,0,1)))
    return np.array(paths),np.array(sizes)

def skin(person):
    body=person['parts']['body']
    uv=read_attr(body,'uv')*2048
    id=np.array(body['full']).reshape(-1,3)
    mask=(abs(uv[id,1]-1058.4).max(axis=1)<180)&(abs(uv[id,0]-1685).max(axis=1)<84)
    bvh=BVHTree.FromPolygons(np.column_stack((uv,np.zeros(len(uv)))).tolist(),id[mask].tolist(),all_triangles=True)
    tri=uv[id[mask]]
    transform=np.linalg.pinv(np.concatenate((tri,np.ones((*tri.shape[:2],1))),axis=2))
    points=np.array(person['cage']).reshape(-1,3)[np.array(person['aliases'])[id[mask]]]
    def project(u):
        xyz=np.column_stack((u,np.zeros(len(u))))
        ix=np.array([bvh.find_nearest(q)[2] for q in xyz])
        return np.einsum('ij,ijk,ikl->il',np.column_stack((u,np.ones(len(u)))),transform[ix],points[ix])
    return project

def bake():
    new_scene('Velvet · Arches')
    mat=material('Soft umber','38241f')
    project=skin(read('person_F'))
    for i in range(len(STYLES)):
        key='eyebrow'+str(i+1).zfill(3)
        col=group(key)
        raw=[]
        for side in (-1,1):
            paths,radii=flow(i,side)
            n,length,_=paths.shape
            uv=paths.reshape(-1,2)
            assert np.isfinite(uv).all()
            p=project(np.column_stack((uv[:,1],1058.4+uv[:,0]*side)))
            r=(radii[:,None]*np.array([.17,.23,.25,.18,.124,.033])[None,:]).ravel()
            p[:,2]+=.34+.19*np.tile(np.sin(np.linspace(0,np.pi,length)),n)
            p[:,1]-=1543
            p[:,2]-=132
            ob=curves(key+(' R' if side==-1 else ' L'),col,np.full(n,length),p,r,mat)
            attribute(ob.data,'arch_u',uv[:,0],'POINT')
            attribute(ob.data,'arch_v',uv[:,1],'POINT')
            ob.location=((i%3-1)*.152,0,(1.5-i//3)*.041)
            # Store the same curves in face UVs. The renderer rasterizes them
            # once, so even a distant, animated eyelid retains the full arch.
            path=np.column_stack((radii,paths.reshape(n,-1)))
            raw.append(path.astype('<f4').tobytes())
        record('arch_'+key,{'count':n,'steps':length},b''.join(raw))
    view_at((0,0,0),.33)
    bpy.ops.wm.save_as_mainfile(filepath=str(EDIT/'Brows.blend'),compress=True)


def export():
    """Transfer small local-space comb edits back to the moving face UVs.

    Solve in each point's tangent plane so the brow remains attached to the
    cheek/forehead across all shape keys. Use the unrounded reference paths
    to avoid UV drift from repeated Blender save operations.
    """
    from comb import to_avatar
    from meshkit import vecs
    project=skin(read('person_F'))
    taper=np.array([.17,.23,.25,.18,.124,.033])
    for i in range(len(STYLES)):
        key='eyebrow'+str(i+1).zfill(3)
        strands=[]
        for side,label in ((-1,' R'),(1,' L')):
            paths,radii=flow(i,side)
            n,steps,_=paths.shape
            guide=bpy.data.objects[key+label].data
            starts=np.empty(n+1,np.int32)
            guide.curve_offset_data.foreach_get('value',starts)
            if len(guide.curves)!=n or not np.all(np.diff(starts)==steps):
                raise ValueError(key+': keep the original strand count and control points')
            p=to_avatar(vecs(guide.attributes['position'].data,'vector'))
            if not np.isfinite(p).all():raise ValueError('Invalid brow point')
            uv=paths.reshape(-1,2)
            field=np.column_stack((uv[:,1],1058.4+uv[:,0]*side))
            ref=project(field)
            ref[:,1]-=1543
            ref[:,2]+=.34+.19*np.tile(np.sin(np.linspace(0,np.pi,steps)),n)-132
            change=p-ref
            mask=np.linalg.norm(change,axis=1)>.00002
            if np.any(mask):
                # Derive each local tangent from the same triangle map used at bake.
                tex=field[mask]
                axes=np.eye(2)*.05
                jac=np.stack([(project(tex+d)-project(tex-d))/.1 for d in axes],axis=2)
                shift=(np.linalg.pinv(jac)@change[mask,:,None])[:,:,0]
                if not np.isfinite(shift).all() or np.max(abs(shift))>30:
                    raise ValueError(key+': brush moved outside the brow patch')
                uv[mask]+=shift[:,[1,0]]*[side,1]
            widths=np.empty(n*steps,np.float32)
            guide.attributes['radius'].data.foreach_get('value',widths)
            reference=(radii[:,None]*taper*.001).astype(np.float32)
            if not np.isfinite(widths).all() or widths.min()<0:
                raise ValueError(key+': invalid hair radius')
            ratio=np.sum(widths.reshape(n,steps),axis=1)/reference.sum(axis=1)
            data=np.column_stack((radii*ratio,paths.reshape(n,-1)))
            if not np.isfinite(data).all() or data[:,0].max()>2:
                raise ValueError(key+': invalid brow geometry')
            strands.append(data.astype('<f4').tobytes())
        record('arch_'+key,{'count':n,'steps':steps},b''.join(strands))

if __name__=='__main__':
    if 'export' in sys.argv:export()
    else:bake()
