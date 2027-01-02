"""Extract the approved rig without applying its preview outfit/mask or current pose.

blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/blender/live/extract.py -- --models path/to/Studio/Models
All intermediate arrays are in right-handed game coordinates (Y up), millimetres
relative to the portrait origin. Shape keys are deltas, never evaluated frames.
"""
import argparse
import json
from pathlib import Path
import sys

import bpy
import numpy as np

here = Path(__file__).resolve().parent
sys.path.insert(0,str(here))
from detail import detail, groom
from readers import read, attrib, faces, SMILE, SHAPES, block_weights


def xyz(p):
    return (np.asarray(p, 'f')[:, (0, 2, 1)] * np.array([1000., 1000., -1000.], 'f'))


def extract(tag, name, args):
    bpy.ops.wm.open_mainfile(filepath=str((args.models / (name+'-Body.blend')).resolve()),
                             load_ui=False, use_scripts=False)
    sc = bpy.context.scene
    assert sc['Velvet character'] == tag
    rig = next(o for o in sc.objects if o.type == 'ARMATURE')
    rig.data.pose_position = 'REST'
    sc.frame_set(1)
    bpy.context.view_layer.update()
    bones = list(rig.data.bones)
    idx = {b.name:i for i,b in enumerate(bones)}
    face = bpy.data.objects['01 | '+name+' · Head']
    body = bpy.data.objects['Body | '+name]
    out = {'bones': np.array(list(idx)), 'pivots': xyz([tuple(b.head_local) for b in bones])}
    data = json.loads((args.work/('input-'+tag+'.json')).read_text('utf8'))
    keys = list(data['limits'])
    assert all(k in face.data.shape_keys.key_blocks for k in keys)
    assert all(k in body.data.shape_keys.key_blocks for k in SHAPES)
    out['shapes'] = np.array(keys)
    out['frame'] = np.array(SHAPES)
    expr = {'blinkL': {'eyes_closed_l': 1}, 'blinkR': {'eyes_closed_r': 1},
            'smile': SMILE, 'lift':{}, 'inner':{}, 'cheek':{}, 'squintL':{}, 'squintR':{}}
    for side in ('l','r'):
        expr['squint'+side.upper()]['lid_tightener_'+side] = 1
        expr['cheek']['cheek_raiser_'+side] = .68
        expr['inner']['inner_brow_raiser_'+side] = 1
        expr['lift']['outer_brow_raiser_'+side] = 1
    out['expressions'] = np.array(list(expr))
    print(tag,'EXPR',list(face.data.shape_keys.key_blocks.keys())[44:])
    dep = bpy.context.evaluated_depsgraph_get()
    def save(ob, key):
        mesh = ob.data
        p = read(mesh.vertices,'co')
        if key == 'head':
            p += attrib(mesh,'Torso rest fit')
        if key == 'roots':
            mesh = ob.evaluated_get(dep).data
            p = read(mesh.vertices,'co')
        t = faces(mesh)
        if key == 'head':
            mat = read(mesh.loop_triangles,'material_index',1,'i')
            active = ~attrib(mesh,'Bust only')[t].any(1)
            for slot, label in ((0,'head'),(1,'eye'),(2,'cornea'),(3,'teeth')):
                out[label+'_t'] = t[active & (mat==slot)]
            print(tag,'FACE material',np.unique(mat[active],return_counts=True))
            for a in ('Undertones','Vermilion','Lip margin','Ciliary bed','Palpebral crease',
                      'Upper shadow','Lower shadow','Outer smoke','Wing slope','Beard field',
                      'Roughness field','Skin microstructure','Iris coordinate'):
                out[a] = attrib(mesh,a,np.zeros(len(p),'f'))
        else:
            out[key+'_t'] = t
        if key=='body':
            out['source'] = attrib(mesh,'Body vertex').astype(int)
            out['body_tone'] = attrib(mesh,'Undertones',np.ones_like(p))
        if key in ('head','body'):
            out[key+'_rim'] = np.flatnonzero(attrib(mesh,'Collar weld'))
            out[key+'_j'],out[key+'_w'] = block_weights(ob,idx)
        if key == 'brow':out['fibre'] = attrib(mesh,'Fibre tone')
        if key == 'lash':out['lash'] = attrib(mesh,'Lash pigment')
        out[key+'_p'] = xyz(p)
        if not mesh.shape_keys:return
        def delta(k):
            sk = mesh.shape_keys.key_blocks.get(k)
            if not sk:return np.zeros_like(p)
            return xyz(read(sk.data,'co')-read(sk.relative_key.data,'co'))
        for k in (SHAPES if key=='body' else keys):
            d = delta(k)
            if np.abs(d).max()>1.e-6:
                out[key+'@'+k] = d
        if key!='body':
            for k in mesh.shape_keys.key_blocks.keys():
                if k.startswith('fix.eyes_closed_'):
                    _, blink, prop = k.split('.')
                    out[key+'@blink'+blink[-1].upper()+'!'+prop] = delta(k)
            for keyname, coefficients in expr.items():
                d = sum(gain*delta(k) for k,gain in coefficients.items())
                if np.max(np.abs(d))>1.e-6:out[key+'@'+keyname] = d
    save(face,'head')
    save(body,'body')
    for ob in sc.objects:
        if ob.type!='MESH' or ob.hide_render:continue
        for prefix, key in [('02 |','brow'),('03 |','lash'),('04 |','tear'),('00 | Under','roots')]:
            if ob.name.startswith(prefix):save(ob,key)
    detail(out,face)
    groom(out,sc,tag=='M',dep)
    # Use the pre-fitted limit surface of the low rig for garment contacts.
    # Its collar ring and all of the face control vertices are identical.
    bpy.ops.wm.open_mainfile(filepath=str((args.models/(name+'-Low.blend')).resolve()),
                             load_ui=False,use_scripts=False)
    low = bpy.data.objects['01 | '+name+' · Head'].data
    check = xyz(read(low.vertices,'co')+attrib(low,'Torso rest fit'))
    assert np.max(np.abs(check-out['head_p']))<.0001
    save(bpy.data.objects['Body | '+name],'body')
    print(tag,'MESHES',{k:v.shape for k,v in out.items() if k.endswith('_t')})
    np.savez(args.work/(tag+'.npz'), **out)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--models',type=Path,required=True)
    parser.add_argument('--work',type=Path,default=Path('.work/live'))
    args = parser.parse_args(sys.argv[sys.argv.index('--')+1:])
    args.work.mkdir(exist_ok=True,parents=True)
    for tag, name in [('M','Qichuan'),('F','Eve')]:extract(tag,name,args)
