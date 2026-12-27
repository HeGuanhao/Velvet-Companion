"""Friday's stripe shirt and Night's silk shirt share a cut, cuffs and skeleton.

Blender evaluates each panel and all fastening details. Batch the results by
material and bind the batch to a regular lattice inside the live avatar's shirt.
No runtime triangulation of the pocket or pin, and no dependency on a Blender
installation for the player.
"""
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).parent))
import bpy
import numpy as np
import json,struct
from mathutils.kdtree import KDTree
from meshkit import read_attr,view_at
from paths import WORK,RAW,EDIT,read,load,record

def grid(points,lo,size,spacing,samples,writer):
    """Sample positions in both shirt blocks. The volume grid is stable when
    the runtime changes its subdivision pattern with a different body shape.
    """
    ref=read(points)
    n=ref['block']['base']
    anchors=read_attr(ref)[:n]
    shape=(RAW/('shape_'+points+'.bin')).read_bytes()
    length=struct.unpack('<I',shape[:4])[0]
    h=json.loads(shape[4:4+length])
    anchors=anchors+np.frombuffer(shape,'<i2',count=n*3,offset=4+length+6*h['count']).reshape(-1,3)/h['units']
    used=np.unique(ref['indices'])
    tree=KDTree(n)
    for i in used[used<n]:
        tree.insert(anchors[i],int(i))
    tree.balance()
    features=[]
    for a in np.ndindex(tuple(size)):
        pos=np.array(a)*spacing+lo
        neighbours=tree.find_n(pos,samples)
        row=[(idx,dist) for v,idx,dist in neighbours]
        features.append(row)
    data=np.array(features)
    dist=data[:,:,1]
    # Gaussian compact fit across the 12 nearest construction vertices.
    weight=np.exp(-((dist-dist[:,:1])*(dist+dist[:,:1]))/(26**2))
    weight/=weight.sum(axis=1,keepdims=True)
    return {'target':writer(anchors*.001,'<f4'),
            'indices':writer(data[:,:,0],'<u2'),
            'weights':writer(np.rint(weight*65535),'<u2')}

def pack():
    src=load(WORK/'look.json')
    binary=(WORK/'look.dat').read_bytes()
    groups=[]
    out=bytearray()
    def put(a,t):
        out.extend(bytes((-len(out))%4))
        i=len(out)
        out.extend(np.ascontiguousarray(a,t).tobytes())
        return [i,a.size]
    def data(part,key):
        dtype={'index':'<u4','skinIndex':'<u2'}.get(key,'<f4')
        start,n=part[key]
        return np.frombuffer(binary,dtype,n,start)
    rows=sorted(src['parts'],key=lambda v:v['material'])
    merged={key:np.concatenate([data(part,key) for part in rows]) for key in
            ('position','normal','uv','wash','skinIndex','skinWeight')}
    runs=[]
    vertex=0
    indices=0
    for p in rows:
        idx=data(p,'index')
        runs.append(idx+vertex)
        m=int(p['material'][:2])
        if not groups or groups[-1]['mat']!=m:
            groups.append({'mat':m,'start':indices,'count':0})
        groups[-1]['count']+=len(idx)
        indices+=len(idx)
        vertex+=len(data(p,'position'))//3
    # 1/16 mm, normalized normals and weights. UV keeps signed seam repeats.
    pos=merged['position']
    coords=np.rint(pos*16000)
    assert np.max(np.abs(coords))<32767
    arrays={
      'position':put(coords,'<i2'),
      'normal':put(np.rint(merged['normal']*32767),'<i2'),
      'uv':put(np.rint(merged['uv']*224),'<i2'),
      'wash':put(np.rint(np.clip(merged['wash'],0,1.5)*16384),'<u2'),
      'skinIndex':put(merged['skinIndex'],'u1'),
      'skinWeight':put(np.rint(merged['skinWeight']*65535),'<u2'),
      'index':put(np.concatenate(runs),'<u4')}
    assert np.max(np.abs(merged['uv']))*224<32767
    samples=12
    spacing=29
    points=pos.reshape(-1,3)*1000
    lo=np.floor(points.min(0)-1.)
    size=np.ceil((points.max(0)-lo+1.)/spacing).astype(int)+1
    blocks={name:grid(name,lo,size,spacing,samples,put) for name in ('top_friday','top_shirt')}
    materials={int(k[:2]):v for k,v in src['materials'].items()}
    record('panel_shirt',dict(arrays=arrays,groups=groups,materials=materials,blocks=blocks,
        samples=samples,spacing=spacing,size=size.tolist(),origin=lo.tolist()),out)
    print('Cotton and silk',vertex,'vertices',len(groups),'materials',len(out),'bytes')

if __name__=='__main__':
    if 'pack' not in sys.argv:
        import cut
        from atelier import export,rig
        cut.make()
        export()
        rig.hide_set(True)
        view_at((0,0,1.22),1.24)
        bpy.ops.wm.save_as_mainfile(filepath=str(EDIT/'Friday.blend'),compress=True)
    pack()
