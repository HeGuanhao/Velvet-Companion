"""Editable brow grooms. UV clumps conform to the blink and facial shape keys."""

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
    (1688,1682,1692,.62,13.9,25,88,365),   # soft and low
    (1690,1676,1687,.68,11.9,24,91,384),
    (1692,1674,1684,.72,13.3,26,89,383),
    (1688,1680,1692,.63, 8.2,24,96,301),
    (1690.1,1676.9,1688.5,.657,13.8,22.5,95,539),
    (1692,1681,1695,.59,10.2,26,93,314),
    (1688,1682,1690,.63, 7.4,27,84,264),
    (1688,1680,1687,.58,13.2,23,90,363),
    (1691,1681,1692,.71,16.6,20,94,449),
    (1689,1678,1694,.64, 8.7,24,91,275),
    (1691,1679,1689,.72,13.2,27,79,313),
    (1691.4,1680.4,1694.3,.68,16.5,20.1,95.7,610),
    (1691,1678.6,1692.7,.695,15.4,21,96,525)  # single angled slit
]

# Lift at the head, sweep through the body, fibre length, and calibre.
# Wispy / misted arches have shorter fibres. Bold arches and the cut have
# a lower, longer upper row. Each retains its original shape id.
COMB=[
    (.84,.15,.96,1.01),  # soft straight
    (.92,.24,1.07,.99),  # crescent
    (.97,.33,1.05,1.04), # high arch
    (.67,.12,.89,.94),   # long fine
    (.96,.24,1.03,.99),  # gentle arch
    (.84,.20,.95,.96),   # willow
    (.71,.11,.82,.87),   # thin
    (.88,.23,.89,.94),   # mist
    (1.06,.35,.89,1.03), # untamed
    (.79,.18,.91,.93),   # curved
    (.92,.32,.84,1.05),  # cropped
    (1.03,.25,1.12,1.06), # bold
    (1.01,.23,1.08,1.05) # cut
]

def cut(line,centre,half):
    """Keep one physical strand on its side of the diagonal shave."""
    d=line[:,0]-centre+.74*(line[:,1]-1682.)
    if d.max()<=-half or d.min()>=half:return line
    sign=1 if d.max()>-d.min() else -1
    # Trim the start OR the tip. Resampling in the local fibre direction
    # keeps the remaining hairs combable without a painted skin-colour bar.
    keep=d*sign-half
    valid=np.flatnonzero(keep>=0)
    if not len(valid):return None
    i=valid[0] if sign==1 else valid[-1]
    j=i-sign
    if j<0 or j>=len(line):return None
    edge=i+(j-i)*keep[i]/(keep[i]-keep[j])
    start,end=(edge,len(line)-1) if sign==1 else (0,edge)
    if end-start<.91:return None
    u=np.linspace(start,end,len(line))
    return np.column_stack([np.interp(u,np.arange(len(line)),p) for p in line.T])

def flow(index,side):
    rng=np.random.default_rng(1700+index*23+side)
    start,peak,tail,arch,thick,left,width,n=STYLES[index]
    rise,lift,reach,weight=COMB[index]
    def outline(f):
        u=np.clip(f,0.,1.)
        t=np.minimum(u/arch,1.)
        k=np.maximum((u-arch)/(1.-arch),0.)
        spine=start+(peak-start)*(.76*t+.24*(3.-2.*t)*t*t)+(tail-peak)*k**1.56
        # UV compensation across the brow ridge, in texels.
        spine-=4.12*np.exp(-((u-.36)/.26)**2)
        spine+=.82*np.exp(-((u-.68)/.146)**2)+1.24*k*k
        breadth=thick*(.51+.49*np.minimum(1,u*4.65)**.83)*np.maximum(.015,1-u**2.72)**.71
        return spine,breadth
    paths=[]
    sizes=[]
    t=np.linspace(0.,1.,6)
    arc=np.sin(t*np.pi)
    # A reserve of finer filaments shares the same comb and cut. A
    # low-discrepancy order lets a live slider fill the whole length
    # uniformly, with no second scalp mesh or repeated texture bakes.
    reserve=n//2
    for i in range(n+reserve):
        # Stratification gives a steady density through the arch. A few
        # roots emerge closer to the nose, where the fibres stand upright.
        extra=i>=n
        u=-.029+.971*(((i-n+.5)*.61803398875)%1. if extra else (i+rng.random())/n)
        if u<.037 and rng.random()<.57:u+=rng.uniform(.018,.081)
        for attempt in range(12):
            if attempt:u=rng.uniform(.12,.92)
            head=np.clip((.27-u)/.26,0.,1.)
            tail_mix=np.clip((u-.58)/.32,0.,1.)
            # A soft lower fan under the crest. Stagger the three layers
            # instead of drawing a hard line around the eyebrow.
            tuft=i%11==0
            row=rng.uniform(-.54,.61) if extra else rng.uniform(-.51,.55)
            if tuft:row=rng.uniform(.04,.51)
            root=row*(1.-.53*head)+.23*head
            length=rng.uniform(.098,.171)*reach*(.88 if extra else 1.)
            if tuft:length*=.91+.19*(1.-head)
            forward=min(1.004+.016*np.sin(17.*i),u+length*(1.-.83*head))
            # Upper hairs lie over the lower upsweep. They do not cross
            # all the way through it, so the contour stays soft.
            # A short run of adjacent roots shares a common lean. Offset
            # the runs on either brow so the hairs never mirror exactly.
            group=np.sin(49.*u+side*.32+.67*row)
            sweep=lift*(1.14+.27*group)
            tip=.53*row-sweep*(.63+.64*row)-(.67*rise)*head+rng.normal(0,.082)
            # Longer, finer strands emerge just above the upper contour.
            # Keep them close to the descending tail and the slit.
            if tuft:tip-=(.126+.212*head)*(1.-tail_mix)
            # Soften the brow peak into a descending fan. In an oblique
            # view long flat hairs at the crest otherwise read as a shelf.
            turn=np.clip((u-arch+.14)/.325,0.,1.)
            tip+=.116*turn*(1.-tail_mix)
            tip=tip*(1.-.51*tail_mix)+.51*tail_mix*row
            f=u+(forward-u)*t-(.0028+.0073*head)*arc
            f+=(.0047*group+.002*rng.normal())*t
            x=left+width*f
            spine,breadth=outline(f)
            y=spine+breadth*(root+(tip-root)*t)
            y-=arc*(rng.uniform(.29,1.04)+.77*head+.36*row)*(1.-.62*tail_mix)
            y-=(.64*t+.22)*group*max(0,1.-u)
            # Separate the lifted heads and narrow the descending tip.
            y+=.51*t*head+tail_mix*tail_mix*1.12
            y+=(rng.normal(0,.41)+rng.normal(0,.64)*t)*(1.-.68*tail_mix)
            line=np.column_stack([x,y])
            if index==12 and side==1:
                line=cut(line,88.+rng.normal(0,.148),2.62)
                if line is None:continue
            paths.append(line)
            radius=rng.uniform(.239,.494)*weight*(.94 if extra else 1.)*(.81 if tuft else 1.)
            sizes.append(radius*(1.-.22*head)*(1.-.43*tail_mix))
            break
    assert len(paths)==n+reserve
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
        record('arch_'+key,{'count':n,'base':STYLES[i][-1],'steps':length},b''.join(raw))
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
        record('arch_'+key,{'count':n,'base':STYLES[i][-1],'steps':steps},b''.join(strands))

if __name__=='__main__':
    if 'export' in sys.argv:export()
    else:bake()
