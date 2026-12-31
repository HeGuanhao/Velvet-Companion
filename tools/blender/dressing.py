"""Assign self-contained Principled surfaces to generated source garments.

Preserve the original UV layer for export and scale the yarn coordinates by
the measured square metres of each pattern. Author overrides stay untouched.
"""
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).parent))
import bpy
import numpy as np
from paths import EDIT,WORK,read
from skin_maps import stream
from knitwear import preview_material
from edits import open_work
from meshkit import vecs

def yarn(spec):
    name=spec.get('finish',spec['id'])
    if name in ('tweed','boucle'):return 'tweed'
    if name in ('cloud','cocoa'):return 'welt'
    if name in ('campus','petal','cardigan','top_knit'):return 'merino'
    return spec['yarn']

def thread_count(data,repeat):
    uv=data.uv_layers.get('UV')
    if uv is None:raise ValueError('Missing fabric UV')
    uv0=np.empty((len(data.loops),2),'f')
    uv.data.foreach_get('uv',uv0.ravel())
    shape=vecs(data.vertices)
    index=np.empty(len(data.loops),'i')
    data.loops.foreach_get('vertex_index',index)
    p=shape[index].reshape(-1,3,3)
    t=uv0.reshape(-1,3,2)
    area=np.linalg.norm(np.cross(p[:,1]-p[:,0],p[:,2]-p[:,0]),axis=-1)
    u=t[:,1]-t[:,0]
    v=t[:,2]-t[:,0]
    plan=np.abs(u[:,0]*v[:,1]-u[:,1]*v[:,0])
    keep=(area>1.e-10)&(plan>1.e-12)
    tile_size=(area[keep].sum()/plan[keep].sum())**.5
    factor=1000*float(tile_size)/repeat
    if not 1.<factor<400.:raise ValueError('Check scale for '+data.name+': '+str(factor))
    return factor

def dress(obj,mat):
    tag=obj['pattern']
    spec=read(tag)['spec']
    kind=yarn(spec)
    h,_=stream('surface_'+kind)
    pitch=h['repeatMM']
    density=thread_count(obj.data,pitch)
    color=tuple(mat.diffuse_color[:3])
    gain={'silk':.19,'merino':.56,'denim':.47,'tweed':.64,'wool':.34}.get(kind,.41)
    m=preview_material('Textile • '+spec['label'],kind,color,gain)
    m['baked']='surface_'+kind
    m['repeat_mm']=pitch
    m['repeats']=density
    tree=m.node_tree
    uv=tree.nodes.new('ShaderNodeUVMap')
    uv.uv_map='UV'
    uv.location=(-1480,130)
    scale=tree.nodes.new('ShaderNodeVectorMath')
    scale.operation='SCALE'
    scale.inputs['Scale'].default_value=density
    scale.location=(-1220,130)
    scale.label='%g mm • %s'%(pitch,kind)
    tree.links.new(uv.outputs[0],scale.inputs[0])
    for node in tree.nodes:
        if node.type=='TEX_IMAGE':
            tree.links.new(scale.outputs[0],node.inputs['Vector'])
        if node.type=='BSDF_PRINCIPLED':
            if kind in ('merino','wool','tweed','cable','rib','velvet'):
                node.inputs['Sheen Weight'].default_value=.26 if kind=='velvet' else .11
            if kind=='silk' and 'Anisotropic' in node.inputs:
                node.inputs['Anisotropic'].default_value=.35
    obj.data.materials[0]=m

def repack(path):
    open_work(path)
    bpy.context.preferences.filepaths.save_version=0
    bpy.context.scene.render.engine='CYCLES'
    count=0
    for obj in bpy.data.objects:
        if 'pattern' not in obj:continue
        old=obj.data.materials[0]
        if not old.get('baked'):dress(obj,old)
        count+=1
    if not count:raise ValueError('Empty rack '+path.name)
    bpy.data.orphans_purge(do_recursive=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(path),compress=True)
    # Read the saved file and verify actual packed image payloads.
    open_work(path)
    for obj in bpy.data.objects:
        if 'pattern' not in obj:continue
        m=obj.data.materials[0]
        assert m.get('baked') and m.use_nodes
        nt=m.node_tree
        imgs=[n.image for n in nt.nodes if n.type=='TEX_IMAGE']
        assert len(imgs)==2 and all(im.packed_file and im.colorspace_settings.name=='Non-Color' for im in imgs)
        bs=next(n for n in nt.nodes if n.type=='BSDF_PRINCIPLED')
        assert all(bs.inputs[name].is_linked for name in ('Normal','Base Color','Roughness'))
    print('PBR',path.name,count,'verified garments',flush=True)
    return count

if __name__=='__main__':
    count=0
    for path in sorted(EDIT.glob('Wardrobe-*.blend')):
        if not (WORK/'overrides'/path.name).is_file():count+=repack(path)
    print('Packed PBR garments',count,flush=True)
