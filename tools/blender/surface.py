"""Bake repeatable, dye-independent material surfaces from the Blender loom.

A real intermeshed yarn is used for the cardigan. Other swatches are relief
casts of the edited loom. All passes are transferred *by Cycles* to a flat
receiver. There is no scene light, body shadow, dye, or pose baked into them.
"""
from pathlib import Path
import math, struct, sys, json, time
sys.path.insert(0, str(Path(__file__).parent))
import bpy
import numpy as np
from paths import WORK, RAW, record

# Size, physical repeat (mm), target roughness and relief in yarn spacings.
FINISH = {
    'merino': (512, 44, .798, .13),
    'welt': (384, 38, .785, .17),
    'cotton': (384, 23, .772, .066),
    'wool': (384, 27, .816, .065),
    'silk': (384, 26, .468, .031),
    'denim': (384, 32, .755, .097),
    'tweed': (384, 47, .812, .083),
    'rib': (384, 39, .794, .091),
    'cable': (384, 58, .807, .086),
    'jersey': (384, 26, .762, .083),
    'velvet': (384, 41, .692, .049),
}

def select_device(force_cpu=False):
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    if not force_cpu and 'cycles' in bpy.context.preferences.addons:
        p = bpy.context.preferences.addons['cycles'].preferences
        for backend in ('OPTIX','CUDA','HIP','METAL','ONEAPI'):
            try:
                p.compute_device_type = backend
                p.refresh_devices()
                if not any(d.type == backend for d in p.devices):
                    continue
                for d in p.devices:
                    d.use = d.type == backend
                scene.cycles.device = 'GPU'
                print('Cycles:',backend,[d.name for d in p.devices if d.use],flush=True)
                break
            except (RuntimeError,TypeError,ValueError):
                continue
    if scene.cycles.device == 'CPU':
        print('Cycles: CPU',flush=True)
    scene.cycles.samples = 1
    scene.cycles.use_denoising = False
    scene.cycles.use_adaptive_sampling = False
    scene.cycles.seed = 4107
    scene.render.bake.use_clear = True
    scene.render.bake.margin = 0

def mesh_object(name,xyz,faces):
    pts = np.ascontiguousarray(xyz,dtype='f').reshape(-1,3)
    faces = np.ascontiguousarray(faces,dtype='i')
    data = bpy.data.meshes.new(name)
    data.vertices.add(len(pts))
    data.vertices.foreach_set('co',pts.ravel())
    data.loops.add(faces.size)
    data.loops.foreach_set('vertex_index',faces.ravel())
    data.polygons.add(len(faces))
    data.polygons.foreach_set('loop_start',np.arange(0,faces.size,faces.shape[1],dtype='i'))
    data.update(calc_edges=True)
    data.polygons.foreach_set('use_smooth',np.ones(len(faces),dtype=bool))
    obj = bpy.data.objects.new(name,data)
    bpy.context.collection.objects.link(obj)
    return obj

def field(data,key,values):
    attr = data.attributes.new(key,'FLOAT','POINT')
    attr.data.foreach_set('value',np.ascontiguousarray(values,dtype='f').ravel())

def loom_high(name):
    raw = (RAW/('weave_'+name+'.bin')).read_bytes()
    head = struct.unpack_from('<I',raw)[0]+4
    desc = json.loads(raw[4:head])
    n = desc['size']
    count = desc['threads'][0]
    src = np.frombuffer(raw,dtype='u1',offset=head).reshape(n,n,4).astype('f')/255.
    # A padded repeat gives AO rays the same neighbours at all four edges.
    # Pixel centres agree with the earlier scoured-dye map.
    pad = int(np.ceil(2.1*n/count))+3
    m = n+2*pad
    y,x = np.mgrid[-pad:n+pad,-pad:n+pad]
    def channel(i):
        return np.pad(src[:,:,i]-.5,pad,mode='wrap')
    relief = channel(0)/.185
    top = FINISH[name][3]*relief/count
    ids = np.arange(m*m,dtype='i').reshape(m,m)[:-1,:-1].ravel()
    faces = ids[:,None]+np.array([0,1,m+1,m],dtype='i')
    obj = mesh_object('Loom cast • '+name,np.stack(((x+.5)/n,(y+.5)/n,top),-1),faces)
    field(obj.data,'velvet_matte',np.clip(FINISH[name][2]-.041*relief+.20*channel(3),.24,.965))
    return [obj],count

def knit_high(name):
    """An interlocking course of actual closed-section yarn, including the
    reverse bed on the rib. Endpoints meet neighbouring repeats exactly."""
    trim = name=='welt'
    nx,ny = (9,13) if trim else (9,12)
    rng = np.random.default_rng(771+int(trim))
    points = np.array([
        [-.500,-.18,.04],[-.31,-.12,.18],[-.215,.17,.245],[-.122,.53,.06],
        [-.14,.80,-.22],[-.238,1.01,-.29],[-.205,1.15,-.065],[0.,1.20,.095],
        [.205,1.15,-.065],[.238,1.01,-.29],[.14,.80,-.22],[.122,.53,.06],
        [.215,.17,.245],[.31,-.12,.18],[.500,-.18,.04]])
    if trim:
        points[:,0] *= .83
        points[:,2] *= 1.19
    # Small variations are authored once per repeat, then reused in the apron.
    knots = np.tile(points[None,None,:-1],(ny,nx,1,1))
    knots += rng.normal(0,(.015,.022,.013),knots.shape)
    width = rng.uniform(.935,1.075,(ny,nx,1))
    knots[:,:,:,0] += np.arange(nx)[None,:,None]+.5
    knots[:,:,:,1] += np.arange(ny)[:,None,None]
    knots /= [nx,ny,nx]
    steps,sides = 6,12
    def unit(x):
        return x/np.maximum(np.linalg.norm(x,axis=-1,keepdims=True),1.e-8)
    positions,matte,faces=[],[],[]
    cursor = 0
    for j in range(-4,ny+4):
        base = knots[j%ny].reshape(-1,3)+[0,j//ny,0]
        extra = 3*(len(points)-1)
        span = np.concatenate((base[-extra-1:]-[1,0,0],base,base[:extra+2]+[1,0,0]))
        t = np.arange(steps).reshape(1,steps,1)/steps
        a,b,c,d = (span[i:i+len(span)-3,None,:] for i in range(4))
        path = (.5*(2*b+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t**3)).reshape(-1,3)
        u = unit(np.gradient(path,axis=0))
        n = unit(np.cross(u,[0,0,1]))
        b = np.cross(n,u)
        w = np.arange(sides)[None,:,None]*2*math.pi/sides
        section = n[:,None]*np.cos(w)+b[:,None]*np.sin(w)
        col = np.arange(len(path))/(steps*(len(points)-1))-3
        vol = np.interp(col-.5,np.arange(nx),width[j%ny,:,0],period=nx)
        twist = np.cos(3*w+2*math.pi*col[:,None,None]*4)
        r = (.146 if trim else .169)/nx
        pts = path[:,None,:]+r*section*vol[:,None,None]*(1.+.043*twist)
        positions.append(pts.reshape(-1,3))
        rough = FINISH[name][2]+.048*twist[:,:,0]-.042*section[:,:,2]
        matte.append(rough.ravel())
        idx = np.arange((len(path)-1)*sides,dtype='i').reshape(-1,sides)+cursor
        following = np.roll(idx,-1,axis=1)
        faces.append(np.stack((idx,idx+sides,following+sides,following),axis=2).reshape(-1,4))
        cursor += pts.size//3
    yarn = mesh_object('Interlocked courses • '+name,np.concatenate(positions),np.concatenate(faces))
    field(yarn.data,'velvet_matte',np.concatenate(matte))
    z = -.49/nx
    lining = mesh_object('Reverse bed',[[-.5,-.5,z],[1.5,-.5,z],[1.5,1.5,z],[-.5,1.5,z]],[[0,1,2,3]])
    field(lining.data,'velvet_matte',[.93]*4)
    return [yarn,lining],nx

def material(name):
    m = bpy.data.materials.new(name)
    if not m.use_nodes:
        m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    output = nt.nodes.new('ShaderNodeOutputMaterial')
    output.location = (540,0)
    return m, nt, output

def new_image(name,n):
    image = bpy.data.images.new(name,width=n,height=n,alpha=False,float_buffer=True,is_data=True)
    image.colorspace_settings.name = 'Non-Color'
    return image

def receiver(name):
    low = mesh_object('Receiver • '+name,[[0,0,0],[1,0,0],[1,1,0],[0,1,0]],[[0,1,2,3]])
    uv = low.data.uv_layers.new(name='Surface')
    uv.data.foreach_set('uv',np.array([0,0,1,0,1,1,0,1],dtype='f'))
    m,nt,out = material(name+' • receiver')
    low.data.materials.append(m)
    tex = nt.nodes.new('ShaderNodeTexImage')
    nt.nodes.active = tex
    return low,tex

def yarn_shader(src,name,count):
    m,nt,out = material(name+' • high')
    attr = nt.nodes.new('ShaderNodeAttribute')
    attr.attribute_name = 'velvet_matte'
    attr.location = (-400,100)
    bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
    bsdf.inputs['Base Color'].default_value = (.042,.072,.119,1.)
    nt.links.new(attr.outputs['Fac'],bsdf.inputs['Roughness'])
    nt.links.new(bsdf.outputs[0],out.inputs[0])
    for obj in src:
        obj.data.materials.append(m)
    def ambient():
        # Bounded AO avoids baking the tile border, the body or a default
        # world horizon. This is a true Cycles ambient occlusion ray query.
        ao = nt.nodes.new('ShaderNodeAmbientOcclusion')
        ao.samples = 20
        ao.inputs['Distance'].default_value = 1.52/count
        emit = nt.nodes.new('ShaderNodeEmission')
        nt.links.new(ao.outputs['AO'],emit.inputs['Color'])
        nt.links.new(emit.outputs[0],out.inputs[0])
    return ambient

def transfer(name,low,tex,src,kind,n,distance):
    image = new_image(name+' • '+kind,n)
    tex.image = image
    bpy.ops.object.select_all(action='DESELECT')
    for obj in [*src,low]:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = low
    result = bpy.ops.object.bake(type=kind,use_selected_to_active=True,
            use_cage=False,cage_extrusion=distance,max_ray_distance=2.1*distance,
            normal_space='TANGENT',normal_r='POS_X',normal_g='POS_Y',normal_b='POS_Z',
            use_clear=True,margin=0,target='IMAGE_TEXTURES')
    if result != {'FINISHED'}:
        raise RuntimeError(f'Cycles {name} {kind}: {result}')
    pixels = np.empty(n*n*4,dtype='f')
    image.pixels.foreach_get(pixels)
    tex.image = None
    bpy.data.images.remove(image)
    return pixels.reshape(n,n,4)

def bake(name):
    then = time.monotonic()
    n,pitch,rough,gain = FINISH[name]
    src,count = knit_high(name) if name in ('merino','welt') else loom_high(name)
    emit_ao = yarn_shader(src,name,count)
    low,tex = receiver(name)
    def run(kind):
        return transfer(name,low,tex,src,kind,n,1.5/count)
    normal = run('NORMAL')[:,:,:3]
    matte = run('ROUGHNESS')[:,:,0]
    emit_ao()
    ao = run('EMIT')[:,:,0]
    if not (.21<float(ao.mean())<.999) or np.mean(normal[:,:,2]) < .68:
        raise ValueError(f'Check orientation and ray distance for {name}: AO {ao.mean()}, Nz {normal[:,:,2].mean()}')
    if np.any(matte < .1) or not np.all(np.isfinite(ao+matte+normal.sum(axis=-1))):
        raise RuntimeError(f'Missing ray hits or invalid texels on {name} ({(matte<.1).sum()})')
    # Project the upper hemisphere normal onto XY. Keep the linear values
    # unpremultiplied. No sRGB conversion, gamma, lighting or transparency.
    data = np.dstack((normal[:,:,:2],ao,matte))
    if np.any(data.std(axis=(0,1))<.001):
        raise RuntimeError(f'Constant channel on {name}: {data.std(axis=(0,1))}')
    raw = np.clip(np.rint(data*255),0,255).astype('u1')
    header = dict(size=n,repeatMM=pitch,channels='Nx Ny AO Roughness',
                  bake='Cycles',threads=count,space='linear',kind=name,
                  avgAO=round(float(ao.mean()),6),avgRoughness=round(float(matte.mean()),6))
    record('surface_'+name,header,raw.tobytes())
    print('MAP',name, 'polys',sum(len(o.data.polygons) for o in src),
          'avg',np.round(data.mean(axis=(0,1),dtype='d'),3),
          'std',np.round(data.std(axis=(0,1),dtype='d'),3),
          'seconds',round(time.monotonic()-then,2),flush=True)
    for obj in [low,*src]:
        bpy.data.objects.remove(obj,do_unlink=True)
    bpy.data.orphans_purge(do_recursive=True)

if __name__=='__main__':
    args = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    bpy.ops.wm.read_factory_settings(use_empty=True)
    select_device('cpu' in args)
    opts = [name for name in args if name!='cpu']
    for name in opts or FINISH:
        bake(name)
