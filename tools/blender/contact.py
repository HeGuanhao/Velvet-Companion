"""Short-range garment self occlusion in bind space, never body/prop shadows."""
from pathlib import Path
import sys,struct,json,time
sys.path.insert(0,str(Path(__file__).parent))
import bpy
import numpy as np
from surface import select_device, mesh_object, material
from paths import RAW,record,read
from meshkit import read_attr,to_blender

def prep(name):
    raw = (RAW/('shape_'+name+'.bin')).read_bytes()
    head = struct.unpack_from('<I',raw)[0]+4
    desc = json.loads(raw[4:head])
    n = desc['count']
    src = read(name)
    rest = read_attr(src)
    delta = np.frombuffer(raw,offset=head+6*n,dtype='<i2').reshape(-1,3)/desc['units']
    if len(rest)!=n:
        raise ValueError('Reference count changed for '+name)
    pts = to_blender(rest+delta)
    faces = np.array(src['indices'],dtype='i').reshape(-1,3)
    # Shade both sides of a UV split alike. Isolated helpers have zero
    # contribution and must not occlude faces at a different height.
    used = np.unique(faces)
    _,first,remap = np.unique(np.rint(pts[used]*50000).astype('i'),axis=0,
                            return_index=True,return_inverse=True)
    weld = np.zeros(n,dtype='i')
    weld[used] = remap
    tri = weld[faces]
    tri = tri[np.all(np.diff(np.sort(tri),axis=1)!=0,axis=1)]
    return name,n,pts[used[first]],tri,used,remap

def occlusion(points,faces):
    obj=mesh_object('Garment fit • rest AO',points,faces)
    data=obj.data
    attr=data.color_attributes.new(name='Occlusion',type='FLOAT_COLOR',domain='POINT')
    data.color_attributes.active_color=attr
    m,nt,out=material('Contact • 17 mm')
    ao=nt.nodes.new('ShaderNodeAmbientOcclusion')
    ao.samples=64
    ao.inputs['Distance'].default_value=.017
    emit=nt.nodes.new('ShaderNodeEmission')
    nt.links.new(ao.outputs['AO'],emit.inputs['Color'])
    nt.links.new(emit.outputs[0],out.inputs[0])
    obj.data.materials.append(m)
    bpy.context.view_layer.objects.active=obj
    obj.select_set(True)
    result=bpy.ops.object.bake(type='EMIT',target='VERTEX_COLORS',use_selected_to_active=False,use_clear=True)
    if result!={'FINISHED'}:
        raise RuntimeError('Garment AO bake failed')
    col=np.empty(len(data.vertices)*4,dtype='f')
    attr.data.foreach_get('color',col)
    col=col.reshape(-1,4)[:,0]
    bpy.data.objects.remove(obj,do_unlink=True)
    bpy.data.orphans_purge(do_recursive=True)
    return col.copy()

def smooth_ao(occ,tri):
    # Only neighbours that share a real fabric edge.
    i,j=tri.ravel(),np.roll(tri,1,axis=1).ravel()
    counts=np.bincount(i,minlength=len(occ))+np.bincount(j,minlength=len(occ))
    totals=np.bincount(i,occ[j],minlength=len(occ))+np.bincount(j,occ[i],minlength=len(occ))
    return (2*occ+totals/np.maximum(1,counts))/3

def contact(batch):
    rows = [prep(name) for name in batch]
    pos,ix,offset=[],[],0
    for i,(_,n,points,faces,*_) in enumerate(rows):
        pos.append(points+[3.5*(i%4),3.5*(i//4),0.])
        ix.append(faces+offset)
        offset+=len(points)
    col=occlusion(np.concatenate(pos),np.concatenate(ix))
    offset=0
    for name,n,pts,tri,used,remap in rows:
        occ=col[offset:offset+len(pts)]
        offset+=len(pts)
        values=np.ones(n,dtype='f')
        # Remove Monte Carlo stipple in the vertex field; do not smooth
        # across loose corners, nearby sleeves, or opposing garment layers.
        occ=smooth_ao(occ,tri)
        if not np.all(np.isfinite(occ)) or np.mean(occ)<.45:
            raise ValueError('Unexpected AO for '+name+': '+str(occ.mean()))
        values[used]=np.clip(occ[remap],.22,1.)
        record('contact_'+name,dict(count=n,distanceMM=17,domain='rest',source='Cycles'),
               np.rint(255*values).astype('u1').tobytes())
        print('CONTACT',name,n,np.round(np.percentile(occ,[.5,10,50,90]),3),flush=True)

if __name__=='__main__':
    args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    bpy.ops.wm.read_factory_settings(use_empty=True)
    select_device('cpu' in args)
    options=[s for s in args if s!='cpu']
    garments=options or [p.stem[6:] for p in sorted(RAW.glob('shape_*.bin'))]
    for i in range(0,len(garments),10):
        contact(garments[i:i+10])
