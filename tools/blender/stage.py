"""Author 2 retargetable Blender rigs, looping posture Actions and performance
controls. Export bones as changes from the bind axes and controls as local cubic
samples. Re-open Stage.blend to edit the curves, then run this file with -- export.
"""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent))
import bpy
import numpy as np
from math import pi,radians
from mathutils import Quaternion,Vector
from meshkit import group,material,geometry,new_scene,read_attr,view_at
from paths import EDIT,record,read
from postures import STANCE,OFFSETS,score
from beats import DURATIONS,CHANNELS,take

FPS=24
LAST=288
C=Quaternion((1,0,0),pi/2)
Ci=C.inverted()

def delta(x,y,z):
    return Quaternion((0,1,0),radians(y)) @ Quaternion((1,0,0),radians(x)) @ Quaternion((0,0,1),radians(z))

def body(dst,raw,rig):
    """A dressed, solid-colour rehearsal model. Use the same bind joints as
    the runtime. Its visual ease and contact correctives are applied in-game."""
    sk=raw['parts']
    top,lower=raw['config']['clothes'][:2]
    for name,mesh,tone in [('Form',sk['body'],'c89678'),('Eyes',sk['eyes-high-poly'],'4c3835'),
                           ('Top',read(top),'65677e'),('Trousers',read(lower),'2f3548')]:
        tri=np.array(mesh['indices']).reshape(-1,3)
        used,idx=np.unique(tri,return_inverse=True)
        pos=read_attr(mesh)[used]
        ob=geometry(name,dst,pos,idx.reshape(-1,3),material(name,tone))
        joint=read_attr(mesh,'skinIndex')[used].astype(int)
        weights=read_attr(mesh,'skinWeight')[used]
        groups=[ob.vertex_groups.new(name=j['name']) for j in raw['bones']]
        for row,k in zip(*np.nonzero(weights>0)):
            groups[joint[row,k]].add([int(row)],float(weights[row,k]),'REPLACE')
        ob.parent=rig
        ob.modifiers.new('Rehearsal','ARMATURE').object=rig

def skeleton(code,dst,raw):
    data=bpy.data.armatures.new('Velvet.'+code)
    rig=bpy.data.objects.new('Choreography.'+code,data)
    rig['role']=code
    dst.objects.link(rig)
    bpy.context.view_layer.objects.active=rig
    rig.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    joints=raw['bones']
    point=[C @ Vector(j['rest'][12:15]) for j in joints]
    for i,j in enumerate(joints):
        b=data.edit_bones.new(j['name'])
        b.head=point[i]
        primary='Middle1' if j['name'].endswith('Hand') else 'Neck' if j['name']=='Spine2' else 'Spine' if j['name']=='Hips' else ''
        children=[k for k,child in enumerate(joints) if child['parent']==i]
        end=next((k for k in children if joints[k]['name'].endswith(primary)),None)
        if end is not None:
            b.tail=point[end]
        elif j['name']=='Head':
            b.tail=point[i]+Vector((0,0,.19))
        else:
            d=point[i]-point[j['parent']]
            b.tail=point[i]+d.normalized()*(.068 if 'Toe' in j['name'] else .019)
        if j['parent']>=0:b.parent=data.edit_bones[joints[j['parent']]['name']]
        if (b.tail-b.head).length<.001:b.tail=b.head+Vector((0,0,.023))
        b.align_roll(Vector((0,-1,0)))
    bpy.ops.object.mode_set(mode='OBJECT')
    rig.select_set(False)
    rig.data.display_type='STICK'
    for b in rig.pose.bones:b.rotation_mode='QUATERNION'
    rig.location.x=.47 if code=='M' else -.47
    body(dst,raw,rig)
    return rig

def action(owner,name,kind,key):
    act=bpy.data.actions.new(name)
    act.use_fake_user=True
    act['role']=owner['role']
    act['type']=kind
    act['take']=key
    slot=act.slots.new('OBJECT',owner.name)
    layer=act.layers.new('Velvet')
    strip=layer.strips.new(type='KEYFRAME')
    bag=strip.channelbag(slot,ensure=True)
    return act,bag
def activate(owner,act):
    an=owner.animation_data_create()
    an.action=act
    an.action_slot=act.slots[0]

def curve(bag,path,i,times,values):
    fc=bag.fcurves.new(path,index=i)
    keys=fc.keyframe_points
    keys.add(len(times))
    keys.foreach_set('co',np.asarray(list(zip(times,values)),np.float32).ravel())
    for k in keys:
        k.interpolation='BEZIER'
        k.handle_left_type='AUTO_CLAMPED'
        k.handle_right_type='AUTO_CLAMPED'
    fc.update()
    return fc

def compose(rig,key):
    code=rig['role']
    act,bag=action(rig,code+' · Stance · '+key,'stance',key)
    times=[t[0] for t in OFFSETS]
    frames=[score(code=='M',key,*row[1:]) for row in OFFSETS]
    for bone in rig.data.bones:
        if bone.name=='Hips':continue
        local=bone.matrix_local.to_quaternion()
        left=local.inverted() @ C
        right=left.inverted()
        path=rig.pose.bones[bone.name].path_from_id('rotation_quaternion')
        values=[]
        for beat in frames:
            rotation=left @ delta(*beat[bone.name]) @ right
            if values and rotation.dot(values[-1])<0:rotation.negate()
            values.append(rotation)
        for i,column in enumerate(zip(*values)):
            if max(column)-min(column)<1e-7:curve(bag,path,i,[0,288],[column[0]]*2)
            else:curve(bag,path,i,times,column)
    if key=='idle':activate(rig,act)

def conduct(owner,key,duration):
    code=owner['role']
    act,bag=action(owner,code+' · Gesture · '+key,'gesture',key)
    keys=take(key,code=='M')
    end=round(FPS*duration)
    act['frames']=end
    act['seconds']=duration
    for name,points in keys.items():
        if not points:continue
        if points[0][0]>0:points=[(0,0)]+points
        if points[-1][0]<100:points=points+[(100,0)]
        times,values=zip(*points)
        curve(bag,'["'+name+'"]',0,[t*.01*end for t in times],values)
    if key=='wave':activate(owner,act)

def make():
    scene=new_scene('Velvet · Stage')
    scene.render.fps=FPS
    scene.frame_start=0
    scene.frame_end=LAST
    for code in ['M','F']:
        dst=group('Rehearsal · '+code)
        rig=skeleton(code,dst,read('person_'+code))
        for key in STANCE:compose(rig,key)
        ctl=bpy.data.objects.new('Cues.'+code,None)
        dst.objects.link(ctl)
        ctl['role']=code
        ctl.empty_display_type='CIRCLE'
        ctl.empty_display_size=.08
        ctl.location=(rig.location.x,-.39,1.8)
        for k in CHANNELS:ctl[k]=0.
        for name,duration in DURATIONS.items():conduct(ctl,name,duration)
    scene.frame_set(0)
    view_at((0,0,.9),2.8)
    bpy.ops.wm.save_as_mainfile(filepath=str(EDIT/'Stage.blend'),compress=True)

def export():
    raw=bytearray()
    header={'fps':FPS,'channels':list(CHANNELS),'takes':{},'actors':{}}
    for sex in 'MF':
        rig=bpy.data.objects['Choreography.'+sex]
        bones=[b for b in rig.data.bones if b.name!='Hips']
        actor={'joints':[b.name for b in bones],'poses':{},'cues':{}}
        header['actors'][sex]=actor
        for act in sorted(bpy.data.actions,key=lambda x:x.name):
            if act.get('role')!=sex:continue
            bag=act.layers[0].strips[0].channelbags[0]
            key=act['take']
            if act['type']=='stance':
                tracks={(f.data_path,f.array_index):f for f in bag.fcurves}
                out=np.zeros((LAST+1,len(bones),4),np.float32)
                for j,b in enumerate(bones):
                    path=rig.pose.bones[b.name].path_from_id('rotation_quaternion')
                    fs=[tracks[path,i] for i in range(4)]
                    left=Ci @ b.matrix_local.to_quaternion()
                    right=left.inverted()
                    for t in range(LAST+1):
                        local=Quaternion([f.evaluate(t) for f in fs]).normalized()
                        q=left @ local @ right
                        out[t,j]=(q.x,q.y,q.z,q.w)
                assert np.max(abs(out[0]-out[-1]))<.0001
                # The periodic player expects sign-continuous samples.
                assert np.all(np.sum(out[1:]*out[:-1],axis=2)>0)
                out[-1]=out[0]
                actor['poses'][key]=[len(raw),LAST+1]
                raw.extend(np.rint(out*32767.).astype('<i2').tobytes())
            elif act['type']=='gesture':
                header['takes'][key]=act['seconds']
                end=act['frames']
                out=np.zeros((end+1,len(CHANNELS)),np.float32)
                for f in bag.fcurves:
                    idx=CHANNELS.index(f.data_path[2:-2])
                    out[:,idx]=[f.evaluate(t) for t in range(end+1)]
                assert np.isfinite(out).all()
                actor['cues'][key]=[len(raw),len(out)]
                raw.extend(out.astype('<f4').tobytes())
        assert set(STANCE)==set(actor['poses']) and set(DURATIONS)==set(actor['cues'])
    print('Stances',len(STANCE)*2,'takes',len(DURATIONS)*2,'bytes',len(raw))
    record('stage',header,raw)

if __name__=='__main__':
    if 'export' not in sys.argv:make()
    export()
