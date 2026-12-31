"""Ten flat satin gores with sewn side edges and a fitted upper stay.

The flat key sets actual cloth rest lengths. Stitches are loose cloth sewing
edges, never long rendered triangles. Save the pressed result on the draft so
a sculpted correction round-trips without replaying the simulation.
"""
from pathlib import Path
import sys,time
sys.path.insert(0,str(Path(__file__).parent))
import numpy as np
import bpy
from meshkit import new_scene,shape,sm,to_blender,from_blender,vecs,view_at
from drape_solve import group,form
from knitwear import preview_material,add_uv
import paths

GORES=10
ACROSS=20
DOWN=38
TOP=939.
HEM=374.
COUNT=GORES*ACROSS
STEPS=32
STRIDE=ACROSS+1
NAME='Champagne • ten satin gores'
def draft():
    # Circumferences measured on the form. A continuous front field sits
    # on the straight grain, the two back panels carry a little extra ease.
    g,j,i=np.indices((GORES,DOWN+1,STRIDE))
    t=j/DOWN
    u=i/ACROSS-.5
    a=(g+u)*np.pi*2./GORES
    c=np.cos(a)
    s=np.sin(a)
    y=TOP-(TOP-HEM)*t
    gain=sm(0.,.65,t)*.49+sm(.28,1.,t)*.51
    xwidth=174.+35.*sm(0.,.42,t)+t**1.45*87.
    zwidth=111.+23.*sm(0.,.25,t)+t**1.5*79.
    # Slight stagger of the darts avoids a set of identical parallel waves.
    phase=(10.*a+.64*np.sin(3.*a+.84)+.82*np.sin(2.*a-1.64)*t
           +.42*t+.32*np.sin(a-.8))
    flutes=1.-.45*np.cos(a+.16)**4*(1.-.46*t)
    ridge=(.47+.49*np.cos(phase)-.094*np.cos(phase*2.-.28))
    relief=(4.+gain*(28.+14.*t)*flutes)*ridge*sm(0.,.24,t)
    y=y+(1.6-5.1*ridge-3.6*sm(.35,1.,-c))*t**3.
    shell=np.stack((s*(xwidth+relief),y,24.+c*(zwidth+relief)-8.*(1.-t)),axis=-1)
    # Measure widths on each level of each draft. Unroll the weft lengths
    # into a trapezoid with a concave top edge and a very shallow curved hem.
    width=np.linalg.norm(np.diff(shell,axis=2),axis=-1).sum(axis=2)[:,:,None]
    width*=1.002+.007*sm(0.,.42,t[:,:,0:1])
    flare=(width[:,-1:,0:1]-width[:,0:1,0:1])/(TOP-HEM)
    curve=.5*width*flare*u*u
    fabric=np.stack((width*u+253.*(g-4.5),TOP-t*589.+curve,0.*a),axis=-1)
    uv=np.stack((width*u,fabric[:,:,:,1]),axis=-1)/46.
    links=[]
    quads=[]
    for p in range(GORES):
        left=p*(DOWN+1)*STRIDE
        right=((p+1)%GORES)*(DOWN+1)*STRIDE
        for j in range(DOWN+1):
            first=left+j*STRIDE
            links.append([first+ACROSS,right+j*STRIDE])
            if j<DOWN:
                for k in range(first,first+ACROSS):
                    quads.append((k,k+STRIDE,k+STRIDE+1,k+1))
    geo=bpy.data.meshes.new('Ten bias-cut panels • sewn after grading')
    geo.from_pydata(to_blender(shell.reshape(-1,3)).tolist(),links,quads)
    geo.update()
    geo.polygons.foreach_set('use_smooth',np.ones(len(quads),np.bool_))
    obj=bpy.data.objects.new(NAME,geo)
    bpy.context.scene.collection.objects.link(obj)
    bpy.context.view_layer.objects.active=obj
    obj.select_set(True)
    flat=shape(obj,'01 • Pattern table (rest lengths)',fabric.reshape(-1,3))
    flat.value=0.
    add_uv(obj,uv.reshape(-1,2))
    m=preview_material('Silk • warp satin','silk',(.64,.51,.34),.45)
    bs=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    for key in ('Anisotropic','Anisotropic IOR Level'):
        if key in bs.inputs:
            bs.inputs[key].default_value=.36
            break
    obj.data.materials.append(m)
    for p in range(GORES):
        section=obj.vertex_groups.new(name='Gore %02d'%(p+1))
        size=(DOWN+1)*STRIDE
        section.add(list(range(p*size,(p+1)*size)),1.,'REPLACE')
    stay=group(obj,'Support • waist to upper hip',(1.-sm(.105,.343,t)).ravel())
    obj['construction']='Ten tapered panels. The flat key is the cloth rest shape. Sculpt on 02 with 01 set to zero.'
    obj['dart_count']=GORES
    obj['stitches']=len(links)
    return obj,flat,stay,shell

def settle(obj,flat,stay,folded):
    start=time.perf_counter()
    sc=bpy.context.scene
    sc.frame_start=1
    sc.frame_end=STEPS
    sc.frame_set(1)
    body=form(paths.read('person_F'),'F',True)
    sim=obj.modifiers.new('Bias drape • sewn seams','CLOTH')
    sim.point_cache.frame_start=1
    sim.point_cache.frame_end=STEPS
    r=sim.settings
    r.quality=8
    r.time_scale=.31
    r.mass=.13
    r.air_damping=3.6
    r.bending_stiffness=.14
    r.tension_stiffness=116.
    r.compression_stiffness=109.
    r.shear_stiffness=24.
    r.vertex_group_mass=stay
    r.pin_stiffness=18.
    r.rest_shape_key=flat
    r.use_sewing_springs=True
    r.sewing_force_max=3.2
    c=sim.collision_settings
    c.use_collision=True
    c.collision_quality=3
    c.distance_min=.0025
    c.use_self_collision=False
    frames=[]
    for f in range(1,STEPS+1):
        sc.frame_set(f)
        mesh=obj.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
        pts=from_blender(vecs(mesh.vertices)).reshape(folded.shape)
        if f in (1,5,15,24,STEPS):
            print('Gores',f,'travel (mm)',np.round(np.percentile(
                np.linalg.norm(pts-folded,axis=-1),[50,90,99,100]),2),'time',round(time.perf_counter()-start,1),flush=True)
        if f>STEPS-4:frames.append(pts)
    obj.modifiers.remove(sim)
    bpy.data.objects.remove(body,do_unlink=True)
    sc.frame_set(1)
    fall=np.mean(frames,axis=0)
    if not np.isfinite(fall).all() or np.max(np.abs(fall-folded))>206.:
        raise ValueError('Unstable silk solve')
    # Final pressing: flat seam allowance, retained bias folds, blind hem.
    t=np.arange(DOWN+1)[None,:,None,None]/DOWN
    press=folded+(fall-folded)*(.27+.37*sm(.03,.5,t))
    dart=.5*(press[:,:,-1]+np.roll(press[:,:,0],-1,axis=0))
    press[:,:,-1]=dart
    press[:,:,0]=np.roll(dart,1,axis=0)
    key=shape(obj,'02 • Sewn and pressed',press.reshape(-1,3))
    obj.active_shape_key_index=key.id_data.key_blocks.find(key.name)
    obj.show_only_shape_key=False
    sc.frame_set(1)
    bpy.context.view_layer.update()

def export():
    obj=bpy.data.objects.get(NAME)
    if obj is None or len(obj.data.vertices)!=GORES*STRIDE*(DOWN+1):
        raise ValueError('Preserve panel point order and seam pairs')
    geom=obj.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
    if len(geom.vertices)!=len(obj.data.vertices):
        raise ValueError('Remove topology-changing modifiers before export')
    data=from_blender(vecs(geom.vertices)).reshape(GORES,DOWN+1,STRIDE,3)
    if not np.isfinite(data).all():raise ValueError('Non-finite panel')
    join=np.roll(data[:,:,-1],1,axis=0)-data[:,:,0]
    if np.max(np.linalg.norm(join,axis=-1))>5.:
        raise ValueError('Sew the panel edges before export')
    data[:,:,0]+=.5*join
    ring=data[:,:,:-1].transpose(1,0,2,3).reshape(DOWN+1,COUNT,3)
    ring=np.roll(ring,-ACROSS//2,axis=1)
    # Carry an actual fabric coordinate on either side of each seam.
    # Runtime UV welding and skinning depend only on this new shell.
    x,y,z=ring.transpose(2,0,1)
    angle=np.unwrap(np.arctan2(x,z-24.),axis=1)
    step=np.diff(np.column_stack((angle,angle[:,0]+2*np.pi)),axis=1)
    print('Silk • angular spacing',np.round(np.percentile(step,[0,1,50,99,100]),5),
          'drop',np.round(np.percentile(-np.diff(y,axis=0),[0,50,100]),2))
    if step.min()<.001 or step.max()>.135 or np.max(np.diff(y,axis=0))>-.05:
        raise ValueError('Crossed grain or non-monotonic skirt')
    if np.any(y[0]<922) or np.any(y[-1]>432) or np.any(y[-1]<323):
        raise ValueError('Check length of outer skirt')
    raw=ring.astype('<f4')
    paths.record('gores_satin',dict(count=COUNT*(DOWN+1),panels=GORES,sides=COUNT,rows=DOWN,
        units='mm',stitches=GORES*(DOWN+1),frames=STEPS,rest='flat',fabric='silk',
        source='Blender Cloth',top=TOP,hem=HEM),raw.tobytes())
    print('DRAFT',GORES,'panels,',raw.size//3,'joined points. Length',TOP-HEM,'mm',flush=True)

if __name__=='__main__':
    if 'export' not in sys.argv:
        sc=new_scene('Eve • champagne satin')
        sc.render.engine='CYCLES'
        settle(*draft())
        view_at((0.,0.,.66),1.11)
        bpy.ops.wm.save_as_mainfile(filepath=str(paths.EDIT/'Satin.blend'),compress=True)
    export()
