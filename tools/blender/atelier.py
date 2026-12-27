"""Velvet — local Blender atelier. Model measurements in mm, right-handed X right / Y up / Z to camera."""
import bpy, bmesh, numpy as np, json, math, sys, os, time, struct, random
from math import exp, sin, cos, pi, tanh, sqrt, atan2, atan, acos, asin, floor, hypot
from mathutils import Vector,Matrix,Quaternion
from pathlib import Path
from patt import scene,rest,read,mesh,vec,base
def clamp(t,a=0.,b=1.):return max(a,min(b,t))
def ss(a,b,t):
    v=clamp((t-a)/(b-a));return v*v*(3-2*v)
def bell(v):return exp(-v*v)
def lerp(a,b,t):return a+(b-a)*t
def unit(v):return v/max(np.linalg.norm(v),1e-12)
def v(x,y,z):return np.array([x,y,z],dtype=float)
def C(p):return (float(p[0])*.001,-float(p[2])*.001,float(p[1])*.001)
def G(p):return (p[0]*1000,p[2]*1000,-p[1]*1000)
def ig(x):return x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4
def color(c):return tuple(ig(int(c[i:i+2],16)/255.) for i in (0,2,4))
def interp(rows,t):
    if t<=rows[0][0]:return np.array(rows[0][1:],float)
    if t>=rows[-1][0]:return np.array(rows[-1][1:],float)
    for i in range(len(rows)-1):
        if rows[i+1][0]>=t:break
    a,b,c,d=[rows[j] for j in (max(i-1,0),i,i+1,min(len(rows)-1,i+2))]
    r=c[0]-b[0];f=(t-b[0])/r
    return np.array([lerp(y,z,f*f*(3-2*f))+r*f*(1-f)*((z-x)*(1-f)/(c[0]-a[0])-(w-y)*f/(d[0]-b[0])) for x,y,z,w in zip(a[1:],b[1:],c[1:],d[1:])])
def mixweights(a,b,t):
    if t<=.0001:return a
    if t>=.9999:return b
    return {k:lerp(a.get(k,0),b.get(k,0),t) for k in a.keys()|b.keys()}
def flatweights(d):
    w=sorted(((u,k) for k,u in d.items() if u>.00001),reverse=True)[:4]
    t=sum(u for u,k in w)
    return {k:u/t for u,k in w} if t else {'Hips':1.}
def skindata(at,k):
    return {names[i]:w for i,w in zip(at['skinIndex'][k],at['skinWeight'][k]) if w>.00001}
def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version=0
    bpy.context.scene.unit_settings.system='METRIC'
    bpy.context.scene.unit_settings.length_unit='MILLIMETERS'
    bpy.context.scene.render.fps=30
    bpy.context.scene.name='Velvet  •  Friday fitting'
clear()
names=[r['name'] for r in scene['bones']]
c3=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
def bm(ar):return c3@Matrix(vec(ar))
def collect(name,parent=None):
    grp=bpy.data.collections.new(name)
    (parent or bpy.context.scene.collection).children.link(grp)
    return grp
from collections import OrderedDict
clothes=collect('01   |   FRIDAY     ·     05  周五松领衬衫')
panels=collect('A    ·    衣身与袖身    /    Paper patterns',clothes)
collars=collect('B    ·    领座与翻领    /    Collar',clothes)
details=collect('C    ·    胸袋与门襟    /    Placket & pocket',clothes)
cuffs=collect('D    ·    袖口与袖衩    /    Cuffs',clothes)
tie=collect('E    ·    领带与领带夹    /    Tie',clothes)
stitches=collect('F    ·    车线与扣眼    /    Stitching',clothes)
rigc=collect('02   |   ARMATURE     ·     角色骨架')
mats={}
spec={}
def mat(name,col='fffdf8',rough=.6,metal=0.,tex=None,pattern=None,thread=None):
    m=bpy.data.materials.new(name)
    mats[name]=m;spec[name]=dict(color=col,roughness=rough,metalness=metal,pattern=pattern,thread=thread)
    m.diffuse_color=(*color(col),1)
    m.roughness=rough;m.metallic=metal
    m.use_nodes=True
    nt=m.node_tree
    ps=nt.nodes.get('Principled BSDF')
    ps.inputs['Base Color'].default_value=m.diffuse_color
    ps.inputs['Roughness'].default_value=rough
    ps.inputs['Metallic'].default_value=metal
    if tex:
        im=nt.nodes.new('ShaderNodeTexImage')
        im.location=(-400,360)
        im.image=bpy.data.images.load(str(base/"base"/tex),check_existing=True)
        im.image.pack()
        nt.nodes.active=im
        if col!='ffffff':
            mix=nt.nodes.new('ShaderNodeMixRGB');mix.blend_type='MULTIPLY';mix.inputs[0].default_value=1.
            mix.location=(-165,390);mix.inputs[2].default_value=m.diffuse_color
            nt.links.new(im.outputs[0],mix.inputs[1]);nt.links.new(mix.outputs[0],ps.inputs[0])
        else:nt.links.new(im.outputs[0],ps.inputs[0])
        if 'eyebrow' in tex or 'eyelash' in tex:nt.links.new(im.outputs[1],ps.inputs['Alpha'])
    return m
def mod(obj,label,kind,**kwargs):
    m=obj.modifiers.new(label,kind)
    for k,u in kwargs.items():setattr(m,k,u)
    return m
def place(obj,group):
    group.objects.link(obj);return obj
def active(obj):
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active=obj
    obj.select_set(True)
def armature():
    data=bpy.data.armatures.new('Velvet  •  HumanForge')
    obj=place(bpy.data.objects.new('Qichuan   |   skeleton',data),rigc)
    active(obj)
    bpy.ops.object.mode_set(mode='EDIT')
    for b in scene['bones']:
        bone=data.edit_bones.new(b['name'])
        if b['parent']>=0:bone.parent=data.edit_bones[names[b['parent']]]
        matx=bm(b['rest'])
        bone.head=matx.translation;bone.tail=bone.head+Vector((0,.06,0));bone.matrix=matx
        child=next((c for c in scene['bones'] if c['parent']>=0 and names[c['parent']]==b['name']),None)
        if child:bone.length=max(.007,(bm(child['rest']).translation-bone.head).length)
        else:bone.length=.07 if b['name']=='Head' else .015
    bpy.ops.object.mode_set(mode='OBJECT')
    data.display_type='STICK'
    obj.show_in_front=False
    obj.hide_render=True
    obj.hide_set(True)
    return obj
rig=armature()
def pose_rig():
    for b in scene['bones']:
        pb=rig.pose.bones[b['name']]
        pm=bm(b['world'])
        if b['parent']>=0:
            parent=scene['bones'][b['parent']]
            pm=rig.data.bones[parent['name']].matrix_local@bm(parent['world']).inverted()@pm
        pb.matrix_basis=pb.bone.matrix_local.inverted()@pm
    bpy.context.view_layer.update()
    print('RIG error max m',max((rig.pose.bones[b['name']].matrix.translation-bm(b['world']).translation).length for b in scene['bones']))
objs=[]
def piece(name,group,material,positions,faces,uvs=None,weights=None,occlusion=None,sub=0,solid=0.,bevel=0.,prototype=True,shade=True):
    me=bpy.data.meshes.new(name)
    me.from_pydata([C(p) for p in positions],[],faces)
    me.update()
    if shade:me.polygons.foreach_set('use_smooth',np.ones(len(me.polygons),dtype=np.bool_))
    obj=place(bpy.data.objects.new(name,me),group)
    me.materials.append(mats[material])
    if uvs is not None:
        uv=me.uv_layers.new(name='Grain / UV')
        ids=np.empty(len(me.loops),np.int32);me.loops.foreach_get('vertex_index',ids)
        uv.data.foreach_set('uv',np.array(uvs,np.float32)[ids].reshape(-1))
    if occlusion is not None:
        val=me.attributes.new(name='wash',type='FLOAT',domain='POINT')
        val.data.foreach_set('value',np.asarray(occlusion,dtype=np.float32))
    if weights is not None:
        used={k for x in weights for k in x}
        groups={k:obj.vertex_groups.new(name=k).index for k in names if k in used}
        bmsh=bmesh.new();bmsh.from_mesh(me);dl=bmsh.verts.layers.deform.verify()
        for vert,w in zip(bmsh.verts,weights):
            vw=vert[dl]
            for k,t in w.items():
                if t>.00001:vw[groups[k]]=float(t)
        bmsh.to_mesh(me);bmsh.free()
    if sub:
        mod(obj,'丝滑曲面  /  Catmull–Clark','SUBSURF',levels=sub,render_levels=sub,show_only_control_edges=True)
    if solid:
        mod(obj,'包边厚度  /  Facing','SOLIDIFY',thickness=solid*.001,offset=-1.,use_rim=True,use_even_offset=True)
    if bevel:
        mod(obj,'压边  /  Edge roll','BEVEL',width=bevel*.001,segments=2,angle_limit=.67,use_clamp_overlap=True)
    if prototype:objs.append(obj)
    elif weights is not None:attach(obj)
    return obj
def attach(obj):
    mod(obj,'祁川  /  Armature','ARMATURE',object=rig,use_deform_preserve_volume=False)
def panel(name,group,material,nu,nt,func,flip=False,**kwargs):
    pts=[];uv=[];w=[];ao=[];faces=[]
    for j in range(nt+1):
        for i in range(nu+1):
            p,s,weights,dim=func(i/nu,j/nt)
            pts.append(p);uv.append(s);w.append(flatweights(weights));ao.append(dim)
            if i and j:
                k=j*(nu+1)+i
                f=[k-nu-2,k-nu-1,k,k-1]
                faces.append(f[::-1] if flip else f)
    return piece(name,group,material,pts,faces,uv,w,ao,**kwargs)
def export(file='look'):
    from panel_io import write_panels
    write_panels(base,objs,names,spec,file)
    for obj in objs:attach(obj)
