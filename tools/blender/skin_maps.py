"""Cycles face micro normals and cavity from each neutral subdivided head.
The atlas lives in the existing 320px local UV window. No colour, cosmetic
choice, smile pose, hair, shadow direction or identity is frozen into it.
"""
import sys, json, struct, math
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import bpy
import numpy as np
from paths import RAW, read, record
from meshkit import read_attr, to_blender
from surface import select_device, mesh_object, material, new_image

def stream(key):
    raw=(RAW/(key+'.bin')).read_bytes()
    offset=4+struct.unpack_from('<I',raw)[0]
    return json.loads(raw[4:offset]),memoryview(raw)[offset:]

def neutral(tag):
    person=read('person_'+tag)
    cage=np.array(person['cage'],dtype='d').reshape(-1,3)
    header,raw=stream('avatar_'+tag)
    if len(cage)!=header['count']:
        raise ValueError('Mismatched body: '+tag)
    at=0
    for key,n in header['keys']:
        block=np.frombuffer(raw,offset=at,count=n*4,dtype='<i2').reshape(n,4)
        if key not in ('Arms','Legs'):
            cage[block[:,0]]+=block[:,1:]/1024.
        at+=n*8
    body=person['parts']['body']
    field,data=stream('relief_'+tag)
    n=field['size']
    uv=(read_attr(body,'uv')[:,::-1]*2048.-field['offset'])*field['scale']/n
    idx=np.asarray(body['full']).reshape(-1,3)
    # Keep a one-ring buffer around the simulated patch for proper AO.
    selected=idx[np.all((uv[idx]>=-.044)&(uv[idx]<=1.044),axis=(1,2))]
    aliases=np.asarray(person['aliases'])[selected]
    ids,tris=np.unique(aliases,return_inverse=True)
    p=to_blender(cage[ids]-person['origin'])
    obj=mesh_object('Face • '+tag,p,tris.reshape(-1,3))
    layer=obj.data.uv_layers.new(name='Local portrait')
    layer.data.foreach_set('uv',np.ascontiguousarray(uv[selected],dtype='f').ravel())
    bpy.context.view_layer.objects.active=obj
    obj.select_set(True)
    sub=obj.modifiers.new('Pore carrier','SUBSURF')
    sub.levels=sub.render_levels=2
    sub.uv_smooth='NONE'
    bpy.ops.object.modifier_apply(modifier=sub.name)
    return obj,np.frombuffer(data,dtype='u1').reshape(n,n,4).astype('f')/255.

def complexion(nt,pixels):
    n=len(pixels)
    y,x=(np.arange(n,dtype='f')+.5)*(320/n)+1610,(np.arange(n,dtype='f')+.5)*(320/n)-160.
    x=np.abs(x)[None,:]
    y=y[:,None]
    def pool(cx,cy,dx,dy):
        return np.exp(-(((x-cx)/dx)**2+((y-cy)/dy)**2))
    nose=pool(0.,1763,22,49)
    cheek=pool(82.,1760.,38,25)
    forehead=pool(9.,1648.,72.,42.)
    lids=pool(71.,1710.,24.,17.)
    lips=pool(3.,1846.,38.,14.)
    # Keep millimetres here. Coarse forms also move geometry at portrait LOD.
    fold=(pixels[:,:,0]-.502)*1.333
    grain=pixels[:,:,1]-.5
    lines=pixels[:,:,2]
    surface=.28*fold+.119*grain-.039*lines
    rough=.595-.126*nose-.069*cheek-.052*forehead-.048*lids-.168*lips
    rough+=.14*np.abs(grain)+.11*grain+.036*lines+.044*(pixels[:,:,3]-.25)
    packed=np.stack((.50+surface,np.clip(rough,.34,.78),.5+fold,np.ones_like(rough)),-1)
    im=new_image('Complexion • linear height & roughness',n)
    im.pixels.foreach_set(packed.astype('f').ravel())
    source=nt.nodes.new('ShaderNodeTexImage')
    source.image=im
    source.extension='EXTEND'
    split=nt.nodes.new('ShaderNodeSeparateColor')
    nt.links.new(source.outputs['Color'],split.inputs[0])
    bump=nt.nodes.new('ShaderNodeBump')
    bump.inputs['Distance'].default_value=.001
    bump.inputs['Strength'].default_value=1.
    nt.links.new(split.outputs[0],bump.inputs['Height'])
    return bump.outputs[0],split.outputs[1]

def bake(tag,n=1024):
    obj,pixels=neutral(tag)
    m,nt,out=material('Face • '+tag)
    obj.data.materials.append(m)
    normal_in,rough_in=complexion(nt,pixels)
    bsdf=nt.nodes.new('ShaderNodeBsdfPrincipled')
    nt.links.new(normal_in,bsdf.inputs['Normal'])
    nt.links.new(rough_in,bsdf.inputs['Roughness'])
    nt.links.new(bsdf.outputs[0],out.inputs[0])
    sink=nt.nodes.new('ShaderNodeTexImage')
    def run(kind):
        im=new_image(tag+' • '+kind,n)
        sink.image=im
        nt.nodes.active=sink
        for node in nt.nodes:
            node.select=node==sink
        result=bpy.ops.object.bake(type=kind,use_selected_to_active=False,
                 normal_space='TANGENT',normal_r='POS_X',normal_g='POS_Y',normal_b='POS_Z',
                 use_clear=True,margin=9,margin_type='EXTEND',target='IMAGE_TEXTURES')
        if result!={'FINISHED'}:
            raise ValueError('Cannot bake '+kind)
        data=np.empty(n*n*4,'f')
        im.pixels.foreach_get(data)
        sink.image=None
        bpy.data.images.remove(im)
        return data.reshape(n,n,4)
    normal=run('NORMAL')[:,:,:3]
    rough=run('ROUGHNESS')[:,:,0]
    ao=nt.nodes.new('ShaderNodeAmbientOcclusion')
    ao.samples=48
    ao.inputs['Distance'].default_value=.0085
    emit=nt.nodes.new('ShaderNodeEmission')
    nt.links.new(ao.outputs['AO'],emit.inputs['Color'])
    nt.links.new(emit.outputs[0],out.inputs[0])
    contact=run('EMIT')[:,:,0]
    live=(rough>=.28)&(normal[:,:,2]>.55)
    contact[~live]=1.
    # Denoise only the cavity pass. No diffusion of pores or the labial edge.
    for _ in range(5):
        c=np.pad(contact,1,mode='edge')
        contact=(4*contact+c[2:,1:-1]+c[:-2,1:-1]+c[1:-1,2:]+c[1:-1,:-2])/8.
    packed=np.dstack((normal[:,:,:2],contact,rough))
    packed[~live]=[.5,.5,1.,.607]
    stats=packed[live].std(axis=0,dtype='d')
    print('PORTRAIT',tag,'polygons',len(obj.data.polygons),'coverage',round(live.mean(),4),
          'mean',packed[live].mean(axis=0,dtype='d'),'std',stats,flush=True)
    if not np.isfinite(packed).all() or min(stats)<.0009 or live.mean()<.69:
        raise ValueError('Check UV coverage and actual normal slopes: '+tag)
    raw=np.rint(np.clip(packed,0.,1.)*255).astype('u1')
    record('portrait_'+tag,dict(size=n,space='linear',bake='Cycles',channels='Nx Ny AO Roughness',
           rangeMM=8.5,offset=[898.4,1610],span=320),raw.tobytes())
    bpy.data.objects.remove(obj,do_unlink=True)
    bpy.data.orphans_purge(do_recursive=True)

if __name__=='__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True)
    select_device('cpu' in sys.argv)
    for tag in 'MF':
        bake(tag)
