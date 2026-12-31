"""Editable two-level skin detail. The fitting mesh, UV charts, joint helpers
and expression keys retain their IDs. Only the preview skin is subdivided.

Each high resolution point belongs to a welded vertex or a unique edge. The
client can discard hidden triangles and still recover exactly the same point.
All authoring calculations use millimetres in Y-up space.
"""
import sys, math
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent))
import bpy
import numpy as np
from mathutils.bvhtree import BVHTree
from meshkit import (vecs,to_blender,from_blender,new_scene,geometry,
                     shape,material,view_at,sm,bell,group)
from paths import EDIT,read,record
from skin_maps import stream

STEP=512

def cage(tag):
    src=read('person_'+tag)
    p=np.array(src['cage'],dtype='d').reshape(-1,3)
    info,data=stream('avatar_'+tag)
    if len(p)!=info['count']:
        raise ValueError('Wrong figure '+tag)
    at=0
    for key,n in info['keys']:
        a=np.frombuffer(data,offset=at,count=n*4,dtype='<i2').reshape(n,4)
        p[a[:,0]]+=a[:,1:]/1024.
        at+=n*8
    ids=np.asarray(src['aliases'],dtype='i')
    tri=ids[np.asarray(src['parts']['body']['full']).reshape(-1,3)]
    if len(np.unique(tri))!=ids.max()+1:
        raise ValueError('Hole in welded index')
    bones={b['name']:np.array(b['rest'][12:15])*1000 for b in src['bones']}
    return p[:ids.max()+1],tri,bones

def split(p,tri):
    # Deterministic ascending parents allow binary lookup with no JS object map.
    links=np.sort(tri[:,[[0,1],[1,2],[2,0]]].reshape(-1,2),axis=1)
    pairs,rev=np.unique(links,return_inverse=True,axis=0)
    if len(p)>65535 or np.any(pairs[:,0]==pairs[:,1]):
        raise ValueError('Invalid edge table')
    a,b,c=tri.T
    d,e,f=rev.reshape(-1,3).T+len(p)
    faces=np.column_stack((a,d,f,b,e,d,c,f,e,d,e,f)).reshape(-1,3)
    return np.vstack((p,p[pairs].mean(axis=1))),faces,pairs

def normalize(v):
    return v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1.e-10)

def body_normals(p,t):
    a,b,c=p[t].transpose(1,0,2)
    face=np.cross(b-a,c-a)
    accum=np.zeros_like(p)
    for i in range(3):
        np.add.at(accum,t[:,i],face)
    return normalize(accum)

def project(source,tri,p,normals):
    # Intersect the *evaluated* Blender limit surface. Keep a bounded normal
    # displacement so opposite sides of a finger or the ear cannot exchange.
    obj=geometry('Limit surface',bpy.context.scene.collection,source,tri,None)
    mod=obj.modifiers.new('Skin limit','SUBSURF')
    mod.levels=mod.render_levels=2
    tree=BVHTree.FromObject(obj,bpy.context.evaluated_depsgraph_get())
    ray=to_blender(normals*1000)
    start=to_blender(p)-ray*.0029
    d=np.empty(len(p))
    for i,(o,v) in enumerate(zip(start,ray)):
        hit,n,idx,distance=tree.ray_cast(o,v,.0058)
        d[i]=(distance*1000-2.9) if hit is not None and n.dot(v)>.50 else 0.
    geo=obj.data
    bpy.data.objects.remove(obj,do_unlink=True)
    bpy.data.meshes.remove(geo)
    return d

def form(p,n,bones,tag):
    male=tag=='M'
    x,y,z=p.T
    ax=np.abs(x)
    nx,ny,nz=n.T
    neck=bones['Neck'][1]
    head=bones['Head'][1]
    wrist=bones['RightHand']
    knee=bones['RightLeg']
    # The mouth, eyelids, brow and nose use the animated face detail system.
    # Taper off before the orbital rim and the vermilion border.
    face=sm(head-28,head+17,y)*sm(21,84,z)*(1-sm(53,81,ax))
    skull=sm(head-56,head-8,y)
    ear=skull*sm(60,80,ax)*bell((y-head-71)/60)*bell((z-6)/58)
    shoulder=bones['RightArm']
    hand=sm(-wrist[0]-44,-wrist[0]+14,ax)
    upper=sm(127,-10,neck-y)*sm(220,125,ax)
    ankle=sm(100,181,y)
    knee_mask=bell((y-knee[1])/111)
    leg=sm(835,709,y)*ankle
    fine=np.maximum.reduce((hand,upper,ear,skull*.56,knee_mask,1.-ankle,
          sm(-shoulder[0]-42,-shoulder[0]+4,ax)*.77))
    corr=np.zeros(len(p))
    # Two sternomastoid cords turn back under the ear. Ease into the hollow
    # between the clavicles instead of embossing a line across the neck.
    h=y-neck
    chest=z*0+1
    chest*=sm(.04,.85,nz)*sm(-124,-55,h)*sm(69,15,h)
    coll=h+58-16*sm(12,134,ax)+4*bell((ax-49)/26)
    clavicle=(1.46*bell(coll/8.6)-.45*bell((coll-11)/12.6))*sm(3,26,ax)*sm(166,111,ax)
    corr+=chest*(clavicle-.93*bell(ax/15)*bell((h+48)/14))
    cord=ax-(24+29*sm(-44,45,h))
    corr+=.99*bell(cord/9.8)*sm(-64,-24,h)*sm(68,24,h)*sm(-.34,.65,nz)
    corr+=bell(ax/17)*bell((h+1)/13)*sm(.22,.84,nz)*(.81 if male else .32)
    # Soft triceps edge and the shoulder insertion, measured on the rig.
    # Do not introduce a ring where the sleeve ends.
    for side in ('Right','Left'):
        key=side+'Hand'
        sign=1 if side=='Left' else -1
        elbow=bones[side+'ForeArm']
        shoulder=bones[side+'Arm']
        wrist=bones[key]
        def along(a,b):
            axis=normalize(b-a)
            u=(p-a)@axis
            side=normalize(np.cross(axis,np.array([0.,0.,1.])))
            return u/np.linalg.norm(b-a),(p-a)@side,(p-a)@normalize(np.cross(side,axis))
        u,across,out=along(shoulder,elbow)
        local=sm(142,77,np.hypot(across,out))
        belly=bell((u-.39)/.185)*bell((across*sign+12)/33)
        corr+=local*(1.08*belly*sm(0,39,out)-.47*bell((u-.48-.002*across*sign)/.081)*sm(.0,.68,nx*sign))
        u,across,out=along(elbow,wrist)
        local=sm(93,64,np.hypot(across,out))
        corr+=local*(.95*bell((u-.15)/.176)*sm(.2,.8,sign*nx)
                    +.69*bell((u-.89)/.051)*bell((across+23*sign)/11.3))
        # Separate the four knuckles in the plane of the metacarpals. Fade
        # the tendons out at each end. Never move the actual joint pivots.
        metacarpal=bones[key+'Middle1']-wrist
        palm=normalize(np.cross(metacarpal,bones[key+'Index1']-bones[key+'Pinky1']))
        if palm[1]<0:palm=-palm
        back=sm(.04,.85,n@palm)
        pos=(p-wrist)@palm
        for finger in ('Index','Middle','Ring','Pinky'):
            base=bones[key+finger+'1']
            root=wrist+(base-wrist-metacarpal)*.57
            tangent=normalize(base-root)
            width=normalize(np.cross(palm,tangent))
            across=(p-root)@width
            s=(p-root)@tangent/np.linalg.norm(base-root)
            border=sm(.03,.46,s)*sm(1.12,.89,s)*sm(55,32,np.abs(pos))
            corr+=border*back*(.57*bell(across/4.3)-.15*bell((np.abs(across)-6.5)/3.9))
            for j in range(1,4):
                joint=bones[key+finger+str(j)]
                local=np.linalg.norm(p-joint,axis=1)
                corr+=back*(.83 if j==1 else .44)*bell(local/(15 if j==1 else 10.5))
        # Follow patella, tibia and the two different heights of the ankle.
        joint=bones[side+'Leg']
        foot=bones[side+'Foot']
        u,across,out=along(joint,foot)
        near=sm(108,81,np.hypot(across,out))
        corr+=near*(1.36*sm(.1,.87,nz)*bell((u-.01)/.071)*bell(across/30)
                   +.79*bell((u-.44)/.254)*sm(.26,.89,nz)*bell(across/15))
        corr+=near*.93*bell((u-.89+.016*sign*nx)/.036)*sm(.28,.92,np.abs(nx))
    corr*=1. if male else .78
    # At the helix the projection supplies the shape. Leave clearance for
    # the earring mount and avoid growing the lobule.
    limit=.85+.51*fine-.78*hand-.39*ear
    mask=1.-face
    return np.clip(corr,-1.6,1.6)*mask,np.clip(limit,.39,1.37)*mask,fine*mask

def make(tag):
    p,t,bones=cage(tag)
    q,f,first=split(p,t)
    fine,tri,second=split(q,f)
    norm=body_normals(fine,tri)
    delta,limit,detail=form(fine,norm,bones,tag)
    raw=project(p,t,fine,norm)
    move=np.clip(raw,-limit,limit)*.85
    # Suppress spikes from unusual valences without blurring the reference
    # silhouette, artist-controlled edge sharpness or a user-defined expression.
    v=tri.ravel()
    smooth=np.bincount(v,np.repeat(move[tri].mean(axis=1),3))/np.maximum(1,np.bincount(v))
    move=np.clip(.65*move+.35*smooth,-limit,limit)
    mat=material('Clay • '+tag,'95857b',.69)
    obj=geometry('Anatomy.'+tag,group('Figure '+tag),fine,tri,mat)
    obj.location.x=.735 if tag=='M' else -.735
    shape(obj,'Limit',fine+move[:,None]*norm)
    shape(obj,'Modelling',fine+delta[:,None]*norm)
    obj['source']='Welded skin, two levels. Keep vertex and face order.'
    obj['units']='mm'
    attr=obj.data.attributes.new('fidelity','FLOAT','POINT')
    attr.data.foreach_set('value',np.ascontiguousarray(detail,'f'))
    obj.active_shape_key_index=2
    print('Author',tag,len(p),len(q),len(fine),len(tri),'max %.3f mm'%np.abs(move+delta).max(),flush=True)

def export(tag):
    ob=bpy.data.objects['Anatomy.'+tag]
    p,t,bones=cage(tag)
    q,f,pairs=split(p,t)
    base,tri,edges=split(q,f)
    n,m,k=len(p),len(q),len(base)
    ref=ob.data
    idx=np.empty(tri.size,dtype='i')
    if len(ref.loops)!=tri.size or len(ref.vertices)!=k or ob.modifiers:
        raise ValueError('Anatomy topology changed '+tag)
    ref.loops.foreach_get('vertex_index',idx)
    if not np.array_equal(idx,tri.ravel()):
        raise ValueError('Anatomy vertex order changed '+tag)
    obj=ob.evaluated_get(bpy.context.evaluated_depsgraph_get())
    posed=from_blender(vecs(obj.data.vertices))
    # Artist deltas are relative to their own carrier. If Figures.blend is
    # changed the same detail still applies to that newly fitted character.
    source=from_blender(vecs(ref.shape_keys.key_blocks['Basis'].data))
    displacement=posed-source
    if not np.isfinite(displacement).all() or np.linalg.norm(displacement,axis=1).max()>4.1:
        raise ValueError('Anatomy offset too large '+tag)
    fidelity=np.empty(k,dtype='f')
    ref.attributes['fidelity'].data.foreach_get('value',fidelity)
    if not np.isfinite(fidelity).all():
        raise ValueError('Invalid anatomy density '+tag)
    # Record changes relative to linear parents, keeping the first coarse
    # cage untouched. Set all locations in the face-detail field to zero.
    atom=displacement.copy()
    atom[m:]-=displacement[edges].mean(axis=1)
    atom[n:m]-=displacement[pairs].mean(axis=1)
    packed=np.rint(atom*STEP).astype('<i2')
    fine=fidelity[m:]>.42
    vertices=np.concatenate((packed[:m],packed[m:][fine]))
    links=np.vstack((pairs,edges[fine])).astype('<u2')
    if np.abs(vertices).max()<40 or not fine.any():
        raise ValueError('Missing anatomy detail')
    record('anatomy_'+tag,dict(cage=n,level1=m,level2=len(vertices),sculpt=k,
           triangles=len(tri),units=STEP,domain='welded',source='Blender'),
           links.tobytes()+vertices.tobytes())
    print('Export',tag,'layers',n,m,len(vertices),'fine parents',fine.sum(),flush=True)

if __name__=='__main__':
    if 'export' not in sys.argv:
        new_scene('Velvet • contour studies')
        for tag in 'FM':make(tag)
        view_at((0,0,.99),3.70)
        bpy.ops.wm.save_as_mainfile(filepath=str(EDIT/'Anatomy.blend'),compress=True)
    for tag in 'FM':export(tag)
