"""21 cuts on two editable Blender racks. Shape the fall, clumps and broken tips in local mm."""
from pathlib import Path
import sys
sys.path.insert(0, str(Path(__file__).parent))
import bpy
from paths import BASE, EDIT, load
from comb import put, export_groom
from hair_finish import finish_hair


def temple_lining(male):
    """Anchor the ends to the four moving temples under the decorative layers.
    Follow the outline over the ear even when a curtain hides both sides.
    All guides converge towards the same point, with no separate side spike.
    """
    from salon import Salon, sample
    import numpy as np
    g=Salon(2017+int(male))
    g.part('Underlayer · temple and mastoid')
    for side in (-1,1):
        for back in (False,True):
            slot=1+int(side>0)+2*int(back)
            for i,u in enumerate(sample(22,g.j)):
                d=u-.5
                tip= -24.+d*8.+g.j(1.4)
                if back:
                    p=np.array([(71,44,-96),(72,24,-104+10*d),(71,5,-113+13*d),
                        (69,-16,-119+11*d),(66,tip-4,-121+7*d)],float)
                else:
                    p=np.array([(65,36,-54),(69,21,-60+13*d),(71,6,-66+14*d),
                        (71,-9,-70+14*d),(70,tip,-73+7*d)],float)
                if not male:
                    p[:,0]-=2.3
                    p[:,2]+=12.
                p[:,0]*=side
                g.add(p,1.21+g.j(.26),3,'temple',.75,.38,1.1,0,anchor=slot)
    return g.g

def comb(key,cut):
    if key.startswith('M'):
        from mens import create
    else:
        from eve import create
    # Only ear rig bindings survive the restyle. Their fractional values index
    # the moving helix and temple landmarks on the live avatar.
    anchors=[a for a in cut['edge'] if a.get('anchor',0)>0]
    anchors.extend(temple_lining(key.startswith('M')))
    return finish_hair(create(int(key[1:])),key),anchors

def rack(male,only):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version=0
    sc=bpy.context.scene
    sc.name='祁川 · 11 款' if male else '伊芙 · 10 款'
    sc.unit_settings.length_unit='MILLIMETERS'
    mat=bpy.data.materials.new('Ink' if male else 'Espresso')
    mat.diffuse_color=(.035,.027,.033,1.) if male else (.085,.041,.027,1.)
    mat.roughness=.36
    prefix='M' if male else 'F'
    inputs=sorted(BASE.glob(f'hair_{int(male)}_*.json'))
    if not inputs:
        raise FileNotFoundError('Missing hair guides. Run node tools/blender/scan.mjs hair first.')
    for path in inputs:
        cut=load(path)
        n=cut['number']
        key=prefix+str(n).zfill(2)
        if only and key not in only and prefix not in only: continue
        group=bpy.data.collections.new(key+' · '+cut['label'])
        sc.collection.children.link(group)
        group['sku']=path.stem
        group['cover']=[1,1] if key=='F10' else list(map(int,cut['cover']))
        banks,edge=comb(key,cut)
        for i,(name,g) in enumerate(banks.items()):
            put(f'{key} {i:02} · {name}',group,g,mat)
        put(key+' Z · Ear fit',group,edge,mat,True)
        for ob in group.objects:
            ob.location=(((n-1)%4-1.5)*.40,0,(1-(n-1)//4)*(.37 if male else .76))
        export_groom(group)
    if only and prefix not in only: return
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            view=area.spaces.active
            view.overlay.show_overlays=False
            view.shading.color_type='MATERIAL'
            view.region_3d.view_perspective='ORTHO'
            view.region_3d.view_rotation=(.70710678,.70710678,0,0)
            view.region_3d.view_distance=1.9 if male else 2.6
    bpy.ops.wm.save_as_mainfile(filepath=str(EDIT/('Hair-'+prefix+'.blend')),compress=True)

if __name__=='__main__':
    if 'export' in sys.argv:
        for group in bpy.context.scene.collection.children:
            if 'sku' in group:
                export_groom(group)
    else:
        only=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
        for m in (False,True):
            if not only or any(k.startswith('M' if m else 'F') for k in only):
                rack(m,only)
