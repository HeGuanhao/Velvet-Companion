"""Mesh and shape key utilities. The authoring frame is right handed, Y-up, in millimetres."""
import bpy
import numpy as np

def vecs(data, name='co'):
    q=np.empty((len(data),3),np.float32)
    data.foreach_get(name,q.ravel())
    return q

def to_blender(p):
    q=np.ascontiguousarray(np.asarray(p)[:,(0,2,1)],np.float32)
    q*=np.array([.001,-.001,.001],np.float32)
    return q

def from_blender(p):
    return p[:,(0,2,1)]*np.array([1000,1000,-1000],np.float32)

def read_attr(src,name='position'):
    at=src['attrs'][name]
    return np.array(at['values'],np.float64).reshape(-1,at['size'])

def new_scene(name):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version=0
    sc=bpy.context.scene
    sc.unit_settings.system='METRIC'
    sc.unit_settings.length_unit='MILLIMETERS'
    sc.name=name
    return sc

def group(name,parent=None):
    coll=bpy.data.collections.new(name)
    (parent or bpy.context.scene.collection).children.link(coll)
    return coll

def material(name,hexcolor,rough=.58,metal=0.):
    col=bytes.fromhex(hexcolor.strip('#'))
    color=tuple(v/3294.6 if v<11 else ((v/255.+.055)/1.055)**2.4 for v in col)+(1.,)
    mat=bpy.data.materials.new(name)
    mat.diffuse_color=color
    mat.roughness=rough
    mat.metallic=metal
    # Keep viewport swatches and Cycles in agreement on small parts,
    # hardware and trim. Surface bakes replace the garment shell later.
    if not mat.use_nodes:
        mat.use_nodes=True
    bs=next(n for n in mat.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    bs.inputs['Base Color'].default_value=color
    bs.inputs['Roughness'].default_value=rough
    bs.inputs['Metallic'].default_value=metal
    return mat

def geometry(name,collection,points,faces,mat,uv=None):
    geo=bpy.data.meshes.new(name)
    geo.from_pydata(to_blender(points).tolist(),[],np.asarray(faces).reshape(-1,3).tolist())
    geo.update()
    geo.polygons.foreach_set('use_smooth',np.ones(len(geo.polygons),np.bool_))
    obj=bpy.data.objects.new(name,geo)
    collection.objects.link(obj)
    if mat:
        geo.materials.append(mat)
    if uv is not None:
        layer=geo.uv_layers.new(name='UV')
        layer.data.foreach_set('uv',np.ascontiguousarray(uv,np.float32).ravel())
    return obj

def shape(obj,name,points):
    if not obj.data.shape_keys:
        obj.shape_key_add(name='Basis',from_mix=False)
    key=obj.shape_key_add(name=name,from_mix=False)
    key.data.foreach_set('co',to_blender(points).ravel())
    key.value=1
    return key

def view_at(center,distance):
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            view=area.spaces.active
            view.overlay.show_overlays=False
            view.shading.color_type='MATERIAL'
            view.region_3d.view_perspective='ORTHO'
            view.region_3d.view_rotation=(.70710678,.70710678,0,0)
            view.region_3d.view_location=center
            view.region_3d.view_distance=distance

def sm(a,b,x):
    t=np.clip((x-a)/(b-a),0,1)
    return t*t*(3.-2.*t)

def bell(t):
    return np.exp(-t*t)

def xyz(x,y,z):
    return np.stack(np.broadcast_arrays(x,y,z),axis=-1)
