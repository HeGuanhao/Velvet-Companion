"""Velvet · render the dressing room locally, in Cycles. Set and lighting
are editable in Atelier.blend. Only the baked plate is loaded by WebGL.
"""
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).parent))
from interior import *
from room import parquet,architecture,curtains,skyline
from meshkit import new_scene
from paths import ROOT,EDIT,WORK

def lighting(scene):
    group('10 · Window light')
    world=scene.world=bpy.data.worlds.new('Milan sky')
    world.use_nodes=True
    nt=world.node_tree
    sky=nt.nodes.get('Background')
    sky.inputs['Color'].default_value=rgba('dceafe')
    sky.inputs['Strength'].default_value=1.72
    def source(name,kind,p,look,energy,color,size=1.,height=None):
        tag=bpy.data.lights.new(name,kind)
        tag.energy=energy
        tag.color=rgba(color)[:3]
        ob=link(name,tag,p)
        ob.rotation_euler=(Vector(look)-ob.location).to_track_quat('-Z','Y').to_euler()
        if kind=='SUN':tag.angle=size
        if kind=='AREA':
            tag.shape='RECTANGLE'
            tag.size=size
            tag.size_y=height or size
        return ob
    source('Apricot sun','SUN',(-2.98,7.15,3.39),(0,0,0),18.91,'ffe2bb',.017)
    source('Window fill','AREA',(-.3,5.43,2.46),(0,0,1.21),317,'eaefff',3.55,2.45)
    source('North reflector','AREA',(-3.21,.13,2.6),(.6,3.8,1.17),101,'d3e5ff',3.76,2.18)
    source('East bounce','AREA',(3.1,1.75,3.13),(.8,3.74,.97),119,'ffddb3',2.73,2.13)
    data=bpy.data.cameras.new('Velvet 54')
    camera=link('Atelier portrait',data,(0,-5.8,1.21))
    data.lens=54.
    data.dof.use_dof=True
    data.dof.focus_distance=7.08
    data.dof.aperture_fstop=2.15
    data.dof.aperture_blades=9
    point=Vector((0,0,1.024))
    camera.rotation_euler=(point-camera.location).to_track_quat('-Z','Y').to_euler()
    scene.camera=camera
    return camera

def engine(scene,width,samples):
    scene.render.engine='CYCLES'
    cycles=scene.cycles
    cycles.samples=samples
    cycles.preview_samples=12
    cycles.max_bounces=8
    cycles.diffuse_bounces=4
    cycles.glossy_bounces=3
    cycles.transparent_max_bounces=12
    cycles.use_adaptive_sampling=True
    cycles.adaptive_threshold=.012 if width>1700 else .046
    cycles.use_denoising=True
    cycles.sample_clamp_indirect=5.4
    cycles.caustics_reflective=False
    cycles.caustics_refractive=False
    scene.render.resolution_x=width
    scene.render.resolution_y=int(width*.625)
    scene.render.resolution_percentage=100
    scene.render.image_settings.file_format='PNG'
    scene.render.image_settings.color_mode='RGB'
    scene.render.image_settings.color_depth='8'
    scene.render.image_settings.compression=64
    scene.view_settings.view_transform='AgX'
    scene.view_settings.look='AgX - Medium High Contrast'
    scene.view_settings.exposure=.061
    if 'cpu' not in sys.argv:
        pref=bpy.context.preferences.addons['cycles'].preferences
        for kind in ['OPTIX','CUDA','HIP','METAL','ONEAPI']:
            try:
                pref.compute_device_type=kind
                pref.refresh_devices()
                devices=[d for d in pref.devices if d.type==kind]
                if devices:
                    for d in pref.devices:d.use=(d.type==kind)
                    cycles.device='GPU'
                    print('Cycles',kind,devices[0].name)
                    break
            except (TypeError,ValueError):pass

def room_set(decorate=True):
    scene=new_scene('Velvet · Afternoon')
    scene.unit_settings.length_unit='METERS'
    m=finish()
    parquet(m)
    architecture(m)
    curtains(m)
    skyline()
    if decorate:
        from decor import furniture
        furniture(m)
    lighting(scene)
    return scene

def main():
    args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    name=args[0] if args else 'atelier'
    width=int(args[1]) if len(args)>1 else 2720
    count=int(args[2]) if len(args)>2 else 160
    assert name.replace('-','').isalnum()
    if 'export' in args:
        scene=bpy.context.scene
    else:
        scene=room_set('shell' not in args)
        for area in bpy.context.screen.areas:
            if area.type=='VIEW_3D':
                view=area.spaces.active
                view.overlay.show_overlays=False
                view.shading.color_type='MATERIAL'
                view.region_3d.view_perspective='CAMERA'
    engine(scene,width,count)
    out=ROOT/'public'/'atelier.png' if name=='atelier' else WORK/(name+'.png')
    scene.render.filepath='//Atelier.png'
    if name=='atelier':bpy.ops.wm.save_as_mainfile(filepath=str(EDIT/'Atelier.blend'),compress=True)
    scene.render.filepath=str(out)
    bpy.ops.render.render(write_still=True)
    print(name,width,count,'finished')

if __name__=='__main__':main()
