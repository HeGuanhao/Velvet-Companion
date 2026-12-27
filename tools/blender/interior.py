"""Blender helpers for a physical set, in metres. All finishes are procedural.
No image assets or font files are needed to re-render the room.
"""
import bpy
from mathutils import Vector,Matrix,Euler
from math import cos,sin,pi,exp,sqrt,atan2
from random import Random

TAU=2*pi
rnd=Random(430)
mix=lambda a,b,t:a+t*(b-a)
ss=lambda t:max(0,min(1,t))**2*(3-2*max(0,min(1,t)))
def rgba(code):
    return tuple((v/3294.6 if v<11 else ((v/255.+.055)/1.055)**2.4) for v in bytes.fromhex(code))+(1.,)

def group(name):
    global current
    current=bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(current)
    return current

def link(name,block,location=None,parent=None):
    obj=bpy.data.objects.new(name,block)
    current.objects.link(obj)
    if location is not None:obj.location=location
    if parent:obj.parent=parent
    return obj
def empty(name,center,yaw=0):
    ob=link(name,None,center)
    ob.empty_display_size=.14
    ob.rotation_euler.z=yaw
    return ob

def shader(name,color,rough=.65,metal=.0,sheen=.0,noise=None,bump=.0,clear=.0,light=.0):
    mat=bpy.data.materials.new(name)
    mat.use_nodes=True
    nt=mat.node_tree
    nt.nodes.clear()
    def node(tag,x,y):
        obj=nt.nodes.new('ShaderNode'+tag)
        obj.location=(x,y)
        return obj
    bs=node('BsdfPrincipled',40,200)
    ink=rgba(color)
    mat.diffuse_color=ink
    bs.inputs['Base Color'].default_value=ink
    bs.inputs['Roughness'].default_value=rough
    bs.inputs['Metallic'].default_value=metal
    if sheen>0:bs.inputs['Sheen Weight'].default_value=sheen
    if light>0:
        bs.inputs['Emission Color'].default_value=ink
        bs.inputs['Emission Strength'].default_value=light
    if noise:
        hue,scale,frequency=noise
        texture=node('TexCoord',-980,40)
        axis=node('VectorMath',-780,40)
        axis.operation='MULTIPLY'
        axis.inputs[1].default_value=scale
        nt.links.new(texture.outputs['Object'],axis.inputs[0])
        grain=node('TexNoise',-580,40)
        nt.links.new(axis.outputs[0],grain.inputs['Vector'])
        grain.inputs['Scale'].default_value=frequency
        grain.inputs['Detail'].default_value=4.6
        grain.inputs['Roughness'].default_value=.67
        grain.inputs['Distortion'].default_value=.21
        tint=node('ValToRGB',-315,220)
        for i,tone in enumerate([ink,rgba(hue)]):
            tint.color_ramp.elements[i].position=.26+.49*i
            tint.color_ramp.elements[i].color=tone
        nt.links.new(grain.outputs['Fac'],tint.inputs['Fac'])
        nt.links.new(tint.outputs[0],bs.inputs['Base Color'])
        if bump:
            height=node('Bump',-280,-98)
            nt.links.new(grain.outputs['Fac'],height.inputs['Height'])
            height.inputs['Strength'].default_value=.26
            height.inputs['Distance'].default_value=bump
            nt.links.new(height.outputs[0],bs.inputs['Normal'])
    output=bs
    if clear:
        diffuse=node('BsdfTranslucent',10,-460)
        diffuse.inputs[0].default_value=ink
        fabric=node('MixShader',300,140)
        fabric.inputs[0].default_value=.64
        nt.links.new(bs.outputs[0],fabric.inputs[1])
        nt.links.new(diffuse.outputs[0],fabric.inputs[2])
        glass=node('BsdfTransparent',313,-140)
        blend=node('MixShader',540,98)
        blend.inputs[0].default_value=clear
        nt.links.new(fabric.outputs[0],blend.inputs[1])
        nt.links.new(glass.outputs[0],blend.inputs[2])
        output=blend
    nt.links.new(output.outputs[0],node('OutputMaterial',780,80).inputs[0])
    return mat

def surf(name,verts,faces,mat,center=None,parent=None,smooth=True):
    geo=bpy.data.meshes.new(name)
    geo.from_pydata(verts,[],faces)
    geo.update()
    if mat:geo.materials.append(mat)
    if smooth:geo.polygons.foreach_set('use_smooth',[True]*len(geo.polygons))
    return link(name,geo,center,parent)

def bevel(obj,width,n=3):
    if width>0:
        mod=obj.modifiers.new('Soft edges','BEVEL')
        mod.width=width
        mod.segments=n
        mod.harden_normals=True
        mod.limit_method='ANGLE'
        obj.modifiers.new('Face normals','WEIGHTED_NORMAL')
    return obj

def cube(name,p,scale,mat,r=0,parent=None,yaw=0,n=3):
    x,y,z=[a*.5 for a in scale]
    pts=[(-x,-y,-z),(x,-y,-z),(x,y,-z),(-x,y,-z),(-x,-y,z),(x,-y,z),(x,y,z),(-x,y,z)]
    ob=surf(name,pts,[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],mat,p,parent,False)
    ob.rotation_euler.z=yaw
    return bevel(ob,r,n)

def panel(name,p,n,m,fn,mat,parent=None,loop=False,reverse=False):
    pts=[]
    tris=[]
    for j in range(m+1):
        for i in range(n+int(not loop)):pts.append(fn(i/n,j/m))
    for j in range(m):
        for i in range(n):
            w=n+int(not loop)
            a=j*w+i
            b=j*w+(i+1)%w
            tris.append((a,a+w,b+w,b) if reverse else (a,b,b+w,a+w))
    return surf(name,pts,tris,mat,p,parent)

def lathe(name,p,profile,mat,parent=None,n=48,wave=None):
    def xy(u,v):
        radius,z=profile[round(v*(len(profile)-1))]
        if wave:radius+=wave(u,v)
        return (cos(u*TAU)*radius,sin(u*TAU)*radius,z)
    return panel(name,p,n,len(profile)-1,xy,mat,parent,True)

def disc(name,p,r,h,mat,parent=None,edge=.002,n=48):
    a=min(edge,h*.29,r*.51)
    return lathe(name,p,[(0,-h/2),(r-a,-h/2),(r,-h/2+a),(r,h/2-a),(r-a,h/2),(0,h/2)],mat,parent,n)

def ball(name,p,scale,mat,parent=None,power=1,n=36):
    def sp(a):
        return (1 if a>=0 else -1)*abs(a)**power
    def xy(u,v):
        a,b=u*TAU,(v-.5)*pi
        return (sp(cos(a))*sp(cos(b))*scale[0],sp(sin(a))*sp(cos(b))*scale[1],sp(sin(b))*scale[2])
    return panel(name,p,n,n//2,xy,mat,parent,True)

def rod(name,pts,r,mat,parent=None,closed=False,res=3):
    data=bpy.data.curves.new(name,'CURVE')
    data.dimensions='3D'
    data.bevel_depth=r
    data.bevel_resolution=res
    data.use_fill_caps=True
    spline=data.splines.new('POLY')
    spline.points.add(len(pts)-1)
    for q,pt in zip(spline.points,pts):q.co=(*pt,1.)
    spline.use_cyclic_u=closed
    data.materials.append(mat)
    return link(name,data,None,parent)
def join(name,a,b,r,mat,parent=None):
    return rod(name,[a,b],r,mat,parent,res=2)
def ellipse(name,center,r1,r2,r,mat,parent=None):
    x,y,z=center
    return rod(name,[(x+r1*cos(k*pi/40),y+r2*sin(k*pi/40),z) for k in range(80)],r,mat,parent,True)
def frame(p,width,height,thick,depth,mat,parent=None,name='Moulding'):
    x,y,z=p
    for s in [-1,1]:
        cube(name,(x+s*.5*width,y,z),(thick,depth,height+thick),mat,.27*min(depth,thick),parent)
        cube(name,(x,y,z+s*.5*height),(width,depth,thick),mat,.27*min(depth,thick),parent)

def finish():
    return dict(cream=shader('Parchment','e5d5c1',.72,noise=('faecd9',(2,2,2),4.3),bump=.00023),
      oak=shader('Walnut','5d3521',.31,noise=('b07449',(1,16,4),10),bump=.00045),
      lip=shader('Eggshell','fbeeda',.49),
      gold=shader('Brushed brass','c48c48',.29,.79,noise=('ffe0a5',(2,7,1),15),bump=.00013),
      copper=shader('Burnished rail','80532e',.27,.76),
      dark=shader('Deep brown','372827',.43,.18),
      pillow=shader('Ivory bouclé','e9d2b8',.89,sheen=.35,noise=('ffefe0',(1,1,1),240),bump=.003),
      rose=shader('Blush velvet','a65855',.72,sheen=.59,noise=('d28c7d',(1,1,1),7.1),bump=.00067),
      lining=shader('Rose braid','dda193',.51,sheen=.32),
      blush=shader('Mauve cotton','be7c79',.76,sheen=.25),
      linen=shader('Champagne linen','d2b69a',.78,sheen=.28,noise=('f5ebdd',(2,2,.38),43),bump=.00187),
      gauze=shader('Voile','fff0dc',.88,sheen=.14,clear=.517),
      rail=shader('Mullions','e8d8c2',.46),
      glass=shader('Antique mirror','f1e0c9',.078,.97),
      marble=shader('Travertine','e8d1b7',.36,noise=('fffcf0',(1,7,2.6),7),bump=.00091),
      ivory=shader('Bone china','fcf6e9',.21),
      box=shader('Paperboard','dcc4aa',.68),
      sage=shader('Leaf','46583b',.72,sheen=.15,noise=('91a268',(1,2,4),16),bump=.0005),
      olive=shader('New leaf','86905b',.69),
      pearl=shader('Lampshade','ffeece',.53,light=2.33))
