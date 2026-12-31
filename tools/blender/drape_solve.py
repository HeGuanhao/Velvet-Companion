"""Drape actual rest patterns with Blender cloth, then retain local, bounded
detail for the interactive fitting engine. Pins keep trim and arm holes
aligned. Pose-specific clearance and shaping stay live in the game.
"""
import sys,time
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent))
import bpy
import numpy as np
from contact import prep
from paths import read,record,BASE
from surface import mesh_object
from skin_maps import stream
from meshkit import to_blender,from_blender,vecs,read_attr

# pattern -> added ease on the cut, fabric bending resistance, maximum
# normal travel (mm), strength. Positive Z in Blender is garment height.
CUTS={
    'top_campus':(.103,.034,13.,1.08),
    'top_cloud':(.045,.085,6.,.84),
    'top_cocoa':(.049,.08,5.5,.83),
    'top_petal':(.063,.098,8.,1.)
}
# Fabric-specific ease, bending resistance, travel limit in millimetres,
# local strength and particle mass. Leather and canvas use distinct backing
# even on styles that historically shared a single shader swatch.
MATERIALS={
    'wool':(.043,.14,6.,.89,.245),
    'cotton':(.051,.074,6.4,.92,.181),
    'denim':(.037,.224,6.1,.92,.322),
    'jersey':(.051,.064,5.8,.83,.186),
    'cable':(.069,.112,7.3,.91,.289),
    'rib':(.054,.062,5.7,.85,.205),
    'velvet':(.043,.148,5.4,.77,.298),
    'silk':(.044,.039,5.5,.86,.123),
    'hide':(.026,.32,4.8,.86,.41),
    'coating':(.039,.209,5.8,.80,.33),
    'poplin':(.038,.052,4.8,.82,.149)
}

def fabric(name,spec):
    cut=spec['cut']
    mat=spec['yarn']
    if name in ('top_rider','top_chestnut','top_shadow','top_relay'):
        mat='hide'
    if cut in ('blazer','longcoat','jacket') or name in ('top_tweed','top_duster','top_boucle'):
        mat='coating'
    if name in ('top_friday','top_cherry'):
        mat='poplin'
    ease,bend,limit,gain,mass=MATERIALS[mat]
    if name in CUTS:
        return mat,*CUTS[name],.21
    if cut=='trousers' and name=='bottom_dinner':
        bend=.162
        ease*=.72
        gain*=.7
    if name in ('bottom_tailored','bottom_prefect','bottom_cigarette'):
        gain*=.65
        ease*=.79
    if cut in ('suit','tux','blazer'):
        bend*=1.27
        gain*=.83
    if cut in ('stretch','tank'):
        gain*=.58
        limit*=.63
    if spec.get('pleat'):
        gain*=.77
    return mat,ease,bend,limit,gain,mass

def soft(v,a,b):
    t=np.clip((v-a)/(b-a),0.,1.)
    return t*t*(3.-2.*t)

def form(person,sex,lower):
    cage=np.array(person['cage'],dtype='d').reshape(-1,3)
    header,raw=stream('avatar_'+sex)
    at=0
    for key,n in header['keys']:
        data=np.frombuffer(raw,offset=at,count=n*4,dtype='<i2').reshape(n,4)
        if lower or key not in ('Arms','Legs'):
            cage[data[:,0]]+=data[:,1:]/1024.
        at+=n*8
    faces=np.asarray(person['aliases'])[np.asarray(person['parts']['body']['full']).reshape(-1,3)]
    y=cage[faces,1]
    if lower:
        # In the rest pose, hands at hip level must not dent the trousers.
        faces=faces[(y.min(axis=1)<1115)&(np.abs(cage[faces,0]).min(axis=1)<305)]
    else:
        faces=faces[(y.max(axis=1)>(795 if sex=='F' else 825))&(y.min(axis=1)<(1460 if sex=='F' else 1550))]
    ids,f=np.unique(faces,return_inverse=True)
    obj=mesh_object('Fitted mannequin',to_blender(cage[ids]),f.reshape(-1,3))
    obj.modifiers.new('Dress form','COLLISION')
    obj.collision.thickness_outer=.0026
    obj.collision.thickness_inner=.0018
    obj.collision.cloth_friction=5.
    return obj

def weights(points,person,sex,name,spec):
    # Work with joint locations from the exported fitted skeleton. Limit
    # the solve to compressible areas. Never shrink or translate the collar,
    # armhole, button stand, finished wrist and lower edge.
    def joint(n):
        loc=next(b['world'][12:15] for b in person['bones'] if b['name']==n)
        return to_blender(np.array([loc])*1000)[0]
    hips,neck=joint('Hips'),joint('Neck')
    wrist,elbow,cap=joint('LeftHand'),joint('LeftForeArm'),joint('LeftArm')
    q=points.copy()
    q[:,0]=np.abs(q[:,0])
    x,y,z=q.T
    cut=spec['cut']
    if spec['layer']=='lower':
        # Preserve the waist, fly and hem. Let the outside leg, knee and
        # the break above the shoe settle. Do not wrinkle the entire leg.
        h=z.max()-z
        depth=z-z.min()
        if cut=='skirt':
            return soft(h,.044,.119)*soft(depth,.021,.053)*(.78+.22*soft(x,.06,.174))
        knee=joint('LeftLeg')[2]
        belt=soft(h,.064,.149)
        outside=soft(x,.039,.134)
        leg=soft(hips[2]-z,.048,.194)
        edge=soft(depth,.015,.055)
        if cut=='shorts':
            return soft(h,.047,.095)*edge*(.44+.56*outside)
        calf=.52+.48*np.maximum(np.exp(-((z-knee)/.117)**2),np.exp(-((depth-.104)/.088)**2))
        side=.65*outside+.35*soft(x,.061,.123)
        return edge*belt*((1.-leg)*side+leg*calf)
    arm=soft(x,.208 if sex=='M' else .173,.310 if sex=='M' else .252)
    across=1.-arm
    wrist_dist=np.linalg.norm(q-wrist,axis=1)
    cap_dist=np.linalg.norm(q-cap,axis=1)
    sleeve=arm*soft(wrist_dist,.065,.114)*soft(cap_dist,.086,.147)
    dist=neck[2]-z
    body=across*soft(dist,.117,.214)*soft(z-hips[2],.033,.096)
    # End the knit earlier on gathered sleeves. Hold pocket attachment
    # points and a narrow area on either side of a placket.
    if name=='top_campus':
        stand=soft(-y,.026,.074)*(1.-soft(x,.023,.059))
        pocket=np.exp(-((x-.124)/.020)**2-((dist-.405)/.10)**4)*soft(-y,.035,.086)
        body*=(1.-stand)*(1.-.71*pocket)
        sleeve*=soft(wrist_dist,.087,.125)
    elif cut in ('suit','tux','blazer','longcoat','jacket') or spec.get('lapel'):
        # The canvas and breast pocket support the front, let the elbows
        # and the back move without creasing a pressed lapel.
        front=soft(-y,.013,.079)
        body*=(1.-.93*front*(1.-soft(x,.119,.169)))*soft(dist,.13,.231)
        sleeve*=soft(wrist_dist,.084,.129)
    elif name=='top_petal':
        body*=1.-soft(-y,.018,.047)*(1.-soft(x,.026,.054))
    elif cut in ('crop','tank') or spec.get('shortSleeve'):
        body=across*soft(dist,.085,.182)*soft(z-z.min(),.012,.039)
        body*=.44+.56*soft(x,.081,.14)
        sleeve=arm*soft(cap_dist,.03,.081)*soft(z-z.min(),.02,.06)
    elif cut=='shirt' or name in ('top_champagne','top_cherry'):
        body*=soft(dist,.144,.205)
        # Keep the front placket in its original position.
        body*=1.-soft(-y,.018,.047)*(1.-soft(x,.026,.054))
    else:
        body*=soft(dist,.21,.292)
    return np.clip(body+sleeve,0,1)

def slack(obj,points,person,sex,amount,spec):
    # A rest key gives the physical fabric more length than the bound pose,
    # without scaling the armhole, wrist or collar on the visible garment.
    def joint(n):
        loc=next(b['world'][12:15] for b in person['bones'] if b['name']==n)
        return to_blender(np.array([loc])*1000)[0]
    shape=points.copy()
    x=abs(points[:,0])
    z=points[:,2]
    hips=joint('Hips')[2]
    sleeve=soft(x,.19 if sex=='M' else .169,.306 if sex=='M' else .254)
    drop=np.clip(hips+.275-z,0,.25)
    # Tailoring the two sides with a slight difference in ease avoids a
    # mirrored pair of ridges without adding a periodic noise displacement.
    extra=amount*drop*(.51+.37*soft(x,0.,.118))*(1.+.105*np.tanh(points[:,0]/.106))
    shape[:,2]-=extra*(1.-sleeve)
    lower=spec['layer']=='lower'
    if lower:
        # Cut more length behind the knee than over the front crease.
        shape[:]=points
        below=np.maximum(0.,z.max()-z-.043)
        bias=.82+.33*soft(points[:,1],-.079,.044)
        grain=soft(below,0,.13)*np.minimum(.52,below)
        if spec['cut']!='skirt':
            grain+=.075*soft(joint('LeftLeg')[2]-z,-.067,.094)
        else:
            grain*=.72+.24*soft(x,.044,.178)
        shape[:,2]-=amount*grain*bias*(1.+.055*np.tanh(points[:,0]/.089))
    for side,d in ([] if lower else [('Left',1),('Right',-1)]):
        wrist,elbow,cap=map(joint,(side+'Hand',side+'ForeArm',side+'Arm'))
        axis=(wrist-elbow)/np.linalg.norm(wrist-elbow)
        upper=(elbow-cap)/np.linalg.norm(elbow-cap)
        reach=np.clip((points-elbow)@axis+.06,0.,.312)
        along=np.clip((points-cap)@upper,0.,.226)
        ix=sleeve*(points[:,0]*d>0.)
        shape+=amount*(1.+d*.062)*ix[:,None]*(axis*(reach**1.33*1.48)[:,None]+.36*upper*along[:,None])
    obj.shape_key_add(name='Basis')
    key=obj.shape_key_add(name='Lower panel ease' if lower else 'Sleeve and hem ease')
    key.data.foreach_set('co',np.ascontiguousarray(shape,dtype='f').ravel())
    key.value=1.
    key.keyframe_insert('value',frame=1)
    key.value=0.
    key.keyframe_insert('value',frame=15)
    obj.active_shape_key_index=0
    obj.show_only_shape_key=False
    obj.data.shape_keys.use_relative=True
    obj.data.update()
    return key

def group(obj,name,w):
    target=obj.vertex_groups.new(name=name)
    val=np.rint(np.clip(w,0.,1.)*100).astype(int)
    for n in np.unique(val):
        target.add(np.flatnonzero(val==n).tolist(),float(n)*.01,'REPLACE')
    return target.name

def drape(name,end=27):
    start=time.monotonic()
    sc=bpy.context.scene
    sc.frame_start=1
    sc.frame_end=end
    sc.gravity=(0.,0.,-9.81)
    sc.frame_set(1)
    raw=read(name)
    sex='M' if raw['spec']['gender'] else 'F'
    person=read('person_'+sex)
    spec=raw['spec']
    lower=spec['layer']=='lower'
    mat,ease,bend,limit,gain,mass=fabric(name,spec)
    _,count,points,faces,used,remap=prep(name)
    body=form(person,sex,lower)
    garment=mesh_object(name,points,faces)
    bpy.context.view_layer.objects.active=garment
    garment.select_set(True)
    area=weights(points,person,sex,name,spec)
    pin=group(garment,'Hold seams',1.-area)
    extra=slack(garment,points,person,sex,ease,spec)
    normal=vecs(garment.data.vertices,'normal')
    sc.frame_set(1)
    sim=garment.modifiers.new('Fit in gravity','CLOTH')
    sim.point_cache.frame_start=1
    sim.point_cache.frame_end=end
    rule=sim.settings
    rule.mass=mass
    rule.quality=7
    rule.time_scale=.42
    rule.air_damping=3.1
    rule.tension_stiffness=96.
    rule.compression_stiffness=120.
    rule.shear_stiffness=24.
    rule.bending_stiffness=bend
    rule.tension_damping=7.
    rule.compression_damping=8.
    rule.shear_damping=5.
    rule.bending_damping=.53
    rule.vertex_group_mass=pin
    rule.pin_stiffness=15.
    rule.rest_shape_key=extra
    c=sim.collision_settings
    c.use_collision=True
    c.collision_quality=3
    c.distance_min=.0027
    c.use_self_collision=False
    c.impulse_clamp=1.5
    result=[]
    for frame in range(1,end+1):
        sc.frame_set(frame)
        frame_mesh=garment.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
        if frame>=end-3:
            result.append(vecs(frame_mesh.vertices))
        if frame in [1,4,10,end]:
            travel=np.linalg.norm(vecs(frame_mesh.vertices)-points,axis=1)*1000
            print('SOLVE',name,'frame',frame, 'mm',np.round(np.percentile(travel,[50,85,97,100]),3),
                  'seconds',round(time.monotonic()-start,2),flush=True)
    solved=np.mean(result,axis=0)
    if not np.isfinite(solved).all() or np.max(np.abs(solved-points))>.18:
        raise RuntimeError('Unstable drape simulation '+name)
    # Project only *local* drape onto the rest normal. The fitted figure
    # already supplies the low frequency amount of room around each body.
    i,j=faces.ravel(),np.roll(faces,1,axis=1).ravel()
    degree=np.bincount(i,minlength=len(points))+np.bincount(j,minlength=len(points))
    def diffuse(field,n):
        for _ in range(n):
            avg=(np.bincount(i,field[j],minlength=len(points))+np.bincount(j,field[i],minlength=len(points)))/np.maximum(1,degree)
            field=field*.55+.45*avg
        return field
    travel=np.sum((solved-points)*normal,axis=1)*1000.
    fine=diffuse(travel,1)
    signal=(fine-.89*diffuse(fine,64))*gain
    x=np.abs(points[:,0])
    # Do not project sharp ridges over the bust/darts of a fitted garment.
    arm=soft(x,.167 if sex=='F' else .206,.271 if sex=='F' else .311)
    h=points[:,2]-next(b['world'][13] for b in person['bones'] if b['name']=='Hips')
    toward_front=soft(-points[:,1],.025,.091)
    front=.72-.53*soft(h,.152,.29)*toward_front
    influence=front*(1.-arm)+.94*arm if not lower else np.ones(len(area))
    amount=influence*area*limit*np.tanh(signal/limit)
    interior=1.46 if lower else 2.87
    amount=np.where(amount<0,interior*np.tanh(amount/interior),amount)
    amount=diffuse(amount,1)*soft(area,0.,.24)
    d=from_blender(normal*(amount*.001)[:,None])
    value=np.zeros((count,3),dtype='f')
    value[used]=d[remap]
    print('DRAPE',name,'normal change mm',np.round(np.percentile(amount,[0,2,25,50,75,98,100]),3),
          'rms',np.round(np.sqrt(np.mean(amount**2)),3),'frame',end,flush=True)
    if np.std(amount)<.016 or not np.isfinite(value).all():
        raise ValueError('No cloth detail on '+name)
    data=np.rint(value*128).astype('<i2').tobytes()
    yoke=lower and not spec.get('closed')
    if yoke:
        # A second wear condition for a layer that covers the belt. Keep
        # the yoke in the live clearance solver. Relax the gravity residual
        # back in below the fold of the raised thigh. Store this per anchor
        # so it follows both the original and the inserted grading vertices.
        hip=next(b['world'][13] for b in person['bones'] if b['name']=='Hips')
        fall=hip-read_attr(raw)[:,1]*.001
        gate=soft(fall,.149,.217)
        data+=np.rint(255*gate).astype('u1').tobytes()
    record('drape_'+name,dict(count=count,units=128,source='Blender Cloth',domain='rest',frames=end,maxMM=limit,yoke=yoke,material=mat,
           mass=mass,bend=bend,ease=ease,cut=spec['cut'],contact='body'),data)
    bpy.data.objects.remove(garment,do_unlink=True)
    bpy.data.objects.remove(body,do_unlink=True)
    bpy.data.orphans_purge(do_recursive=True)

if __name__=='__main__':
    opts=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    bpy.ops.wm.read_factory_settings(use_empty=True)
    all_cuts=sorted(p.stem for pat in ('top_*.json','bottom_*.json') for p in BASE.glob(pat))
    for name in opts or all_cuts:
        drape(name)
