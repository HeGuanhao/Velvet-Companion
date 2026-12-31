"""Reimport selected, trusted artist edits in the isolated Blender build.

Each supported name maps to a fixed exporter. No scripts are taken from
artwork. The generated base records supply the layout and unedited UV data.
"""
import json
from pathlib import Path
import runpy
from shutil import copyfile
import struct
import sys

import bpy
import numpy as np

HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
import paths
from paths import BASE, EDIT, RAW, WORK, load
from meshkit import vecs,from_blender


def open_work(path):
    bpy.ops.wm.open_mainfile(filepath=str(path),load_ui=False,use_scripts=False)
    if bpy.data.texts or any(bpy.utils.blend_paths(absolute=True,packed=False)):
        raise ValueError(path.name+' must be self-contained without embedded scripts')
    bpy.context.view_layer.update()


def hardware():
    # Preserve the generated thread coordinates, highlights and dye zones.
    data=bytearray((RAW/'waist.bin').read_bytes())
    length=struct.unpack_from('<I',data)[0]
    table=json.loads(data[4:length+4])
    blob=memoryview(data)[4+length:]
    for name,(offset,u,v) in table.items():
        mesh=bpy.data.objects[name].data
        pos=from_blender(vecs(mesh.vertices))
        points=np.ndarray(((u+1)*(v+1),7),'<f4',buffer=blob,offset=offset)
        if len(pos)!=len(points) or not np.isfinite(pos).all():
            raise ValueError(name+': keep the original grid')
        points[:,:3]=pos
    paths.record('waist',table,blob)


def fabrics():
    # Keep the same warp / weft order and seeds as the original loom.
    from weave import bake,cloth,routes,spool
    for slot,(name,spec) in enumerate(cloth.items()):
        # A previously edited Loom.blend may predate the velvet swatch.
        if name=='velvet' and all(name+' • '+key not in bpy.data.objects for key in ('warp','weft')):
            bake(name,spec,spool(name,spec,slot),slot)
            continue
        n,rows,pattern,r=spec
        rng=np.random.default_rng(420+slot)
        spools=[iter(bpy.data.objects[name+' • '+axis].data.splines) for axis in ('warp','weft')]
        yarn=[]
        for original,j in routes(spec):
            direction=j%2 if pattern=='knit' else int(j>=n)
            spline=next(spools[direction])
            count=len(spline.points)
            if spline.type!='POLY' or count!=len(original):
                raise ValueError(name+': keep the thread topology')
            points=np.empty((count,4),'f')
            spline.points.foreach_get('co',points.ravel())
            line=points[:,(0,2,1)]*[1000/90,1000/90,-n*1000/90]
            if not np.isfinite(line).all() or np.abs(line).max()>4 or np.max(abs(np.diff(line[:,:2],axis=0)))>.28:
                raise ValueError(name+': check yarn spacing')
            width=1.+rng.uniform(-.046,.046)
            radius=np.empty(count,'f')
            spline.points.foreach_get('radius',radius)
            if np.any(radius!=np.float32(width)):width=float(np.mean(radius))
            if not .22<width<1.65:raise ValueError(name+': check yarn radius')
            yarn.append((line,r*width,direction))
        if any(next(s,None) is not None for s in spools):raise ValueError(name+': surplus threads')
        bake(name,spec,yarn,slot)


def suiting():
    # The same panel evaluator as the procedural cut. Disable pose transforms
    # because the live skeleton is applied after grading in the game.
    from panel_io import write_panels
    from friday import pack
    src=load(WORK/'look.json')
    parts=[bpy.data.objects[part['name']] for part in src['parts']]
    for part in parts:
        for mod in part.modifiers:
            if mod.type=='ARMATURE':mod.show_viewport=False
    write_panels(WORK,parts,src['bones'],src['materials'])
    pack()


def textures():
    from relief import SIZE,OX,OY,SCALE
    for tag in 'MF':
        im=bpy.data.images['Relief · '+tag]
        if tuple(im.size)!=(SIZE,SIZE) or im.colorspace_settings.name!='Non-Color':
            raise ValueError('Keep the relief image size and Non-Color mode')
        pixels=np.empty((SIZE,SIZE,4),'f')
        im.pixels.foreach_get(pixels.ravel())
        if not np.isfinite(pixels).all():raise ValueError('Invalid relief samples')
        data=np.clip(np.rint(pixels[::-1]*255),0,255).astype('u1')
        paths.record('relief_'+tag,dict(size=SIZE,offset=[OX,OY],scale=SCALE),data.tobytes())


def script(module,*args):
    old=sys.argv
    try:
        sys.argv=[module,'--',*args,'export']
        runpy.run_path(str(HERE/(module+'.py')),run_name='__main__')
    finally:sys.argv=old


def run():
    forms='forms' in sys.argv
    cpu=['cpu'] if 'cpu' in sys.argv else []
    bank={p.stem for p in RAW.glob('*.bin')}
    sources={
        'Anatomy':('anatomy',{'anatomy_F','anatomy_M'}),
        'Figures':('figure',{'avatar_M','avatar_F'}),
        'FacialHair':('groom_face',{'lash_M','lash_F','whiskers'}),
        'Brows':('brows',{k for k in bank if k.startswith('arch_')}),
        'Loom':(fabrics,{k for k in bank if k.startswith('weave_')}),
        'Relief':(textures,{'relief_M','relief_F'}),
        'Lasts':('lasts',{k for k in bank if k.startswith('shoes')}),
        'Hardware':(hardware,{'waist'}),
        'Hosiery':('hosiery',{'knit'}),
        'Jewels':('goldsmith',{'jewels'}),
        'Friday':(suiting,{'panel_shirt'}),
        'Knitwear':('knitwear',{'layers_campus'}),
        'Satin':('gores',{'gores_satin'}),
        'Stage':('stage',{'stage'}),
        'Atelier':('showroom',set())
    }
    for i,sex in enumerate('FM'):
        sources['Hair-'+sex]=('hair',{k for k in bank if k.startswith('hair_'+str(i)+'_')})
        if forms:continue
        for part in ('top','bottom'):
            keys={'shape_'+p.stem for p in BASE.glob(part+'_*.json') if load(p)['spec']['gender']==i}
            sources['Wardrobe-'+sex+'-'+part]=('wardrobe',keys)
    # Knitwear projects onto the currently fitted Wardrobe, including
    # any tailoring overrides from this same export.
    for path in sorted((WORK/'overrides').glob('*.blend'),key=lambda p:(p.stem=='Knitwear',p.name)):
        name=path.stem
        if forms!=(name=='Figures'):continue
        if name not in sources:raise ValueError('Unknown scene '+path.name)
        export,keys=sources[name]
        print('Loading edits from',path.name,flush=True)
        open_work(path)
        written=set()
        def check(key,header,data):
            if key not in keys or key in written or not data:
                raise ValueError('Unexpected, duplicate or empty record '+key)
            written.add(key)
            save(key,header,data)
        save=paths.record
        paths.record=check
        try:
            if export=='showroom':script(export,'atelier','2880','192',*cpu)
            elif callable(export):export()
            else:script(export)
        finally:paths.record=save
        if keys!=written:raise ValueError(path.name+' missing '+str(sorted(keys-written)))
        copyfile(path,EDIT/path.name)
        print(path.name,len(written),'records',flush=True)


if __name__=='__main__':
    run()
