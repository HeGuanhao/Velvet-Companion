"""Bake an HDR reflection probe and the actual Blender display transform.

All data comes from the same editable set as the showroom plate. The probe
contains incident radiance only. Poses, contact, AO and the sun stay dynamic.
"""
import math, sys, tempfile
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent))
import bpy
import numpy as np
from showroom import room_set,engine
from paths import record,WORK

def image_data(path,noncolor=False):
    x=bpy.data.images.load(str(path),check_existing=False)
    if noncolor:
        x.colorspace_settings.name='Non-Color'
    w,h=x.size
    out=np.empty((h,w,4),dtype='f')
    x.pixels.foreach_get(out.ravel())
    bpy.data.images.remove(x)
    return out

def view_lut(scene,temp):
    # Encode scene-linear radiance logarithmically to keep several control
    # points around black. Convert with Blender OCIO, not a generic AgX fit.
    n=64
    span=10.
    linear=(2.**np.linspace(0.,span,n)-1.)/64.
    samples=np.ones((n,n,n,4),dtype='f')
    samples[:,:,:,0]=linear[None,None,:]
    samples[:,:,:,1]=linear[None,:,None]
    samples[:,:,:,2]=linear[:,None,None]
    cube=bpy.data.images.new('Linear swatches',n,n*n,alpha=True,float_buffer=True)
    cube.pixels.foreach_set(samples.ravel())
    cube.update()
    base=scene.render
    base.dither_intensity=0.
    base.image_settings.file_format='PNG'
    base.image_settings.color_mode='RGB'
    base.image_settings.color_depth='16'
    path=temp/'display.png'
    cube.save_render(str(path),scene=scene)
    bpy.data.images.remove(cube)
    output=image_data(path,True).reshape((n,n,n,4))
    axis=np.arange(n)
    neutral=output[axis,axis,axis,:3]
    if not np.all(np.isfinite(output)) or np.min(np.diff(neutral,axis=0))<-.003:
        raise ValueError('Display tone curve must be monotone')
    if neutral[0].max()>.035 or neutral[-1].min()<.95 or np.max(np.ptp(neutral,axis=1))>.025:
        raise ValueError('Neutral axis changed')
    if int(np.argmax(output[0,0,28,:3]))!=0 or int(np.argmax(output[29,0,0,:3]))!=2:
        raise ValueError('Incorrect plane order')
    view=scene.view_settings
    meta=dict(size=n,view=view.view_transform,look=view.look,exposure=view.exposure,
              display=scene.display_settings.display_device,span=span,slope=64.,format='RGBA8-sRGB')
    record('studio_display',meta,np.rint(output*255).clip(0,255).astype('u1').tobytes())
    print('Display',meta,'gray ramp',np.round(neutral[::5,0],3))

def room_probe(scene,temp):
    data=bpy.data.cameras.new('Garment incident light')
    data.type='PANO'
    data.panorama_type='EQUIRECTANGULAR'
    data.dof.use_dof=False
    camera=bpy.data.objects.new('Incident light',data)
    # Standing on the model mark at the original camera focus distance.
    camera.location=(0,1.24,1.335)
    camera.rotation_euler=(math.pi*.5,0,0)
    scene.collection.objects.link(camera)
    scene.camera=camera
    w,h=512,256
    settings=scene.render
    settings.resolution_x=w
    settings.resolution_y=h
    settings.resolution_percentage=100
    settings.film_transparent=False
    settings.use_compositing=False
    settings.image_settings.file_format='OPEN_EXR'
    settings.image_settings.color_mode='RGB'
    settings.image_settings.color_depth='16'
    settings.filepath=str(temp/'room.exr')
    bpy.ops.render.render(write_still=True)
    radiance=image_data(settings.filepath)
    if radiance.shape!=(h,w,4) or not np.isfinite(radiance).all():
        raise ValueError('Expected a finite linear RGB probe')
    # Blender centre +Y maps to the back wall (-Z in Three). Three samples
    # atan(z,x), therefore its u=.25 must look at Blender u=.5.
    radiance=np.roll(radiance,-w//4,axis=1)
    radiance[:,:,:3]=np.clip(radiance[:,:,:3],0.,16.)
    radiance[:,:,3]=1.
    luma=radiance[:,:,:3] @ [.2126,.7152,.0722]
    ring=np.sin((np.arange(h)+.5)/h*math.pi)
    mean=float(np.average(luma.mean(axis=1),weights=ring))
    if not .003<mean<10. or np.std(luma)<.035:
        raise ValueError('Clipped or empty wardrobe probe')
    rgb=np.average(radiance[:,:,:3].mean(axis=1),axis=0,weights=ring)
    record('studio_probe',dict(width=w,height=h,format='RGBA16F',space='linear',source='Cycles',
           point=list(camera.location),luminance=mean,rgb=rgb.tolist()),radiance.astype('<f2').tobytes())
    print('Probe luminance',mean,'RGB',rgb,'percentiles',np.percentile(luma,[5,50,95,99,100]))
    if 'proof' in sys.argv:
        settings.image_settings.file_format='PNG'
        settings.image_settings.color_depth='8'
        bpy.data.images['Render Result'].save_render(str(WORK/'probe.png'),scene=scene)

def main():
    override=WORK/'overrides'/'Atelier.blend'
    if override.is_file():
        bpy.ops.wm.open_mainfile(filepath=str(override),load_ui=False,use_scripts=False)
        scene=bpy.context.scene
    else:
        scene=room_set()
    engine(scene,512,48)
    with tempfile.TemporaryDirectory(prefix='probe-',dir=WORK) as d:
        temp=Path(d)
        view_lut(scene,temp)
        room_probe(scene,temp)

if __name__=='__main__':
    main()
