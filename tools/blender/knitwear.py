"""M07: fitted 3-D collar, lining, knot, blade, front bands and welt pockets.

Each piece is independently editable in Knitwear.blend. Rest-space offsets
from the reference garment are transferred to the dress form in the client.
All vertices keep a material coordinate, including the underside of a fold.
"""
import sys, math, struct, json
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent))
import bpy
import numpy as np
from mathutils.bvhtree import BVHTree
from paths import EDIT, RAW, read
import paths
from meshkit import read_attr, to_blender, from_blender, vecs, view_at
from surface import mesh_object

def sat(t):
    return max(0.,min(1.,t))

def smooth(a,b,t):
    f=sat((t-a)/(b-a))
    return f*f*(3.-2.*f)

def mix(x,y,t):
    return x+(y-x)*t

def bow(t):
    return math.sin(math.pi*t)

def bell(t):
    return math.exp(-t*t)

def rest():
    src=read('top_campus')
    shape=(RAW/'shape_top_campus.bin').read_bytes()
    start=4+struct.unpack_from('<I',shape)[0]
    header=json.loads(shape[4:start])
    delta=np.frombuffer(shape,offset=start+header['count']*6,dtype='<i2').reshape(-1,3)/header['units']
    person=read('person_M')
    return read_attr(src)+delta,np.asarray(src['indices']).reshape(-1,3),person

def projector(pts,faces):
    bvh=BVHTree.FromPolygons(pts.tolist(),faces.tolist(),all_triangles=True)
    def depth(x,y):
        # Follow the actual opening instead of stretching the V up to the
        # centre of the throat. At the turn, rest on the nearest collar seam.
        for drop in range(0,84,3):
            p,_,_,_=bvh.ray_cast((x,y-drop,310),(0,0,-1),311)
            if p is not None:
                if drop:
                    # Resolve the actual edge between two probe rows.
                    # Otherwise the stand inherits a 3 mm sawtooth.
                    lo,hi=drop-3,drop
                    for _ in range(7):
                        mid=(lo+hi)*.5
                        hit,_,_,_=bvh.ray_cast((x,y-mid,310),(0,0,-1),311)
                        if hit is not None:
                            p,hi=hit,mid
                        else:
                            lo=mid
                return p.z
        raise ValueError(f'Pattern fell off the shirt at {x},{y}')
    return depth

# UVs are in repeats of actual thread, never a stretched image of the outfit.
# x is across the chest, d descends from the neck, lift faces the viewer.
def panels():
    yield ('01 • Poplin bib',60,31,43,4.1,
           lambda u,t: ((2*u-1)*(69-60*t),36.+212*t,
              2.3+.59*bow(u)+bow(t)*(.68*math.sin(18*u+3*t)+1.57*bell((u-.28)/.105)),
              .94+.06*bow(u),u*5.9,-t*10.))
    for side,label in ((1,'R'),(-1,'L')):
        def tape(u,t,side=side):
            x=mix(34+6*u,6.+5*u,t)
            return side*x,32+22*t+u*11,5.6+1.9*bow(u),.89+.11*bow(u),u*.78,-t*2.5
        yield (label+' • Tie band',62,9,16,4.,tape)
    def blade(u,t):
        x=(2*u-1)*(14.24+t*13.83)*(1.-.73*smooth(.805,.954,t))+1.3*bow(t)
        d=67+t*188
        roll=bow(u)**.58
        pinch=bell((u-.467)/.093)*bell((t-.018)/.147)
        lift=(7.2+6.7*roll+1.4*bow(t)-5.3*pinch)
        lift=mix(lift,3.65+.57*roll,smooth(.36,.715,t))
        return x,d,lift,.86+.136*roll-.16*pinch,u*1.62,-t*7.24
    yield ('02 • Silk blade',62,28,49,3.4,blade)
    def knot(u,t):
        roll=bow(u)**.49
        x=(2*u-1)*(19.65-6.9*t+2.4*bow(t))
        d=27.7+46.5*t-1.2*bow(t)+roll*(1.3+.6*t)
        lift=12.4+7.9*roll+2.7*bow(t)-.81*bell((u-.18)/.13)+.67*(1.-t)
        return x,d,lift,.77+.225*roll-.084*(t**10),u*1.31,-t*1.74
    yield ('03 • Folded knot',63,25,19,11.,knot)
    for side,label in ((1,'R'),(-1,'L')):
        def collar(u,t,side=side):
            # The broad wing folds over the tie band; the point stays clear
            # of the button stand when the character turns.
            x=mix(12.7+54.8*u,48.4+.68*u,t)+3.85*bow(t)-5.04*bow(t)*(1-u)
            x+=.48*bow(u)*bow(t)
            d=mix(27.5-22.4*u+2.64*bow(u),94.85-.31*u,t)-5.32*u*bow(t)
            height=mix(22.4-14.4*u,15.7,t)+4.65*bow(u)*(1.-t)+7.32*bow(t)-.65*bell(t/.084)
            height+=.62*bow(u)*bow(t)-1.18*bell((u-.581)/.136)*bow(t)
            height-=.34*bell((min(u,1-u)-.06)/.032)*(1.-smooth(.62,.94,t))
            light=.954+.041*bow(u)-.016*t-.026*bell((u-.925)/.018)
            return side*x,d,height,light,side*u*2.2,-t*3.
        yield (label+' • Cutaway collar',61,26,34,2.2,collar)

        def front(u,t,side=side):
            end=542. if side==1 else 298.
            d=mix(4.,end,t)
            # The two bands turn into a single overlapping button stand.
            centre=max(0.,84.7-.296*d)
            if d>251:
                centre=10.404*(1.-smooth(250.,301.,d))
            half=18.5+.65*bell((d-201.)/86.)
            x=side*(centre+(2*u-1)*half-4.5*(1.-smooth(6.,72.,d)))
            turn=smooth(163.,236.,d)
            lower=smooth(272.,332.,d)
            shoulder=1.-smooth(4.,62.,d)
            edge=min(u,1.-u)
            line=bell((edge-.084)/.032)
            # A half-round cast-on edge and a purl either side of it.
            flute=.58*math.cos((u*9.-.12)*2.*math.pi)
            rise=7.2+1.75*bow(u)+5.2*turn-4.8*lower+flute-.75*line
            rise-=3.15*(1.-smooth(0.,.071,edge))
            if side<0:
                rise-=smooth(211.,275.,d)*5.45
            rise*=1.-.77*shoulder
            rise-=4.5*(1.-smooth(4.,24.,d))
            light=.93+.07*bow(u)-.07*line-.105*(1.-smooth(0.,.062,edge))
            return x,d+(8.5*u+4.8*bow(u))*shoulder,rise,light,u,-d/38.
        yield (label+' • Overlap and ribbing',64,36,101 if side==1 else 58,8.1,front)

        def opening(u,t,side=side):
            return side*(109+16*t+29*u),331+113*t-4*u,2.2+.9*bow(u),.32+.17*bow(t),u,-3*t
        yield (label+' • Pocket opening',65,5,29,3.,opening)
        def welt(u,t,side=side):
            cusp=min(u,1.-u,t,1.-t)
            lift=4.45+2.25*bow(u)+1.8*bow(t)+1.13*u-.49*math.cos(u*36.)
            return side*(109+16*t+23*u),329+118*t-4*u,lift-2.4*bell(cusp/.058),.88+.105*bow(u),u*5/9,-3.16*t
        yield (label+' • Turned pocket welt',66,24,32,6.8,welt)

def tile_data(name):
    raw=(RAW/('surface_'+name+'.bin')).read_bytes()
    start=struct.unpack_from('<I',raw)[0]+4
    n=json.loads(raw[4:start])['size']
    return np.frombuffer(raw,offset=start,dtype='u1').reshape(n,n,4).astype('f')/255.

def preview_material(name,tile,color,strength):
    # Packed linear normal + AO + roughness inputs to a Principled surface.
    # Use two RGB images because the shader image alpha is not coverage.
    from surface import new_image, material
    m,nt,out=material(name)
    m.diffuse_color=(*color,1.)
    bs=nt.nodes.new('ShaderNodeBsdfPrincipled')
    bs.location=(180,0)
    nt.links.new(bs.outputs[0],out.inputs[0])
    raw=tile_data(tile)
    def setup(kind,rgb,y):
        label=tile+' • '+kind
        im=bpy.data.images.get(label)
        if im is None:
            im=new_image(label,len(raw))
            im.pixels.foreach_set(np.dstack((rgb,np.ones(raw.shape[:2],dtype='f'))).astype('f').ravel())
            im.pack()
        node=nt.nodes.new('ShaderNodeTexImage')
        node.image=im
        node.location=(-910,y)
        return node
    xy=raw[:,:,:2]*2-1
    nz=np.sqrt(np.maximum(0.,1.-(xy*xy).sum(axis=-1)))
    normal=setup('Tangent',np.dstack((raw[:,:,:2],nz*.5+.5)),10)
    maps=setup('Cavity • Roughness',np.dstack((raw[:,:,2:4],nz)),350)
    split=nt.nodes.new('ShaderNodeSeparateColor')
    split.location=(-589,320)
    nt.links.new(maps.outputs[0],split.inputs[0])
    nt.links.new(split.outputs[1],bs.inputs['Roughness'])
    tint=nt.nodes.new('ShaderNodeMixRGB')
    tint.location=(-283,295)
    tint.blend_type='MULTIPLY'
    tint.inputs[0].default_value=.56
    tint.inputs[1].default_value=tuple(c*1.32 for c in color)+(1.,)
    nt.links.new(split.outputs[0],tint.inputs[2])
    nt.links.new(tint.outputs[0],bs.inputs['Base Color'])
    bump=nt.nodes.new('ShaderNodeNormalMap')
    bump.inputs['Strength'].default_value=strength
    bump.location=(-337,-60)
    nt.links.new(normal.outputs[0],bump.inputs['Color'])
    nt.links.new(bump.outputs[0],bs.inputs['Normal'])
    return m

def add_uv(obj,uv):
    data=obj.data
    ids=np.empty(len(data.loops),dtype='i')
    data.loops.foreach_get('vertex_index',ids)
    layer=data.uv_layers.new(name='Yarn')
    layer.data.foreach_set('uv',np.ascontiguousarray(uv[ids],dtype='f').ravel())

def make(ref,faces,neck,depth):
    cotton=preview_material('01 • Poplin','cotton',(.792,.836,.921),.24)
    silk=preview_material('02 • Tie','silk',(.056,.071,.108),.24)
    rib=preview_material('03 • Ribbing','welt',(.012,.021,.046),.54)
    body=preview_material('04 • Merino','merino',(.017,.024,.047),.52)
    shell=mesh_object('Fit reference • M07',to_blender(ref),faces)
    shell.data.materials.append(body)
    shell.hide_select=True
    add_uv(shell,np.column_stack((np.arctan2(ref[:,0],ref[:,2]-26)*25/(2*math.pi),ref[:,1]/44)))
    for name,kind,n,m,wall,shape in panels():
        samples=np.array([shape(i/n,j/m) for j in range(m+1) for i in range(n+1)])
        pos=samples[:,:3].copy()
        pos[:,1]=neck-pos[:,1]
        pos[:,2]+=[depth(x,y) for x,y,z in pos]
        # Sew on a smooth foundation, preserving the small-scale pattern.
        heights=(pos[:,2]-samples[:,2]).reshape(m+1,n+1)
        for _ in range(5):
            y=np.pad(heights,1,mode='edge')
            avg=(y[1:-1,2:]+y[1:-1,:-2]+y[2:,1:-1]+y[:-2,1:-1])*.25
            heights+=np.clip(avg-heights,-.46,.46)
        pos[:,2]=heights.ravel()+samples[:,2]
        indices=np.arange(len(pos),dtype='i').reshape(m+1,n+1)
        q=indices[:-1,:-1].ravel()
        quad=np.stack((q,q+n+1,q+n+2,q+1),axis=1)
        if pos[n,0]<pos[0,0]:
            quad=quad[:,::-1]
        # Separate vertex normals on the folded edge. The inner return
        # reaches behind the supporting face and never opens to the viewer.
        ring=np.r_[indices[0,:-1],indices[:-1,-1],indices[-1,:0:-1],indices[:0:-1,0]]
        if pos[n,0]<pos[0,0]:
            ring=ring[::-1]
        rim=np.arange(len(ring))+len(pos)
        edge=np.stack((rim,rim+len(ring),np.roll(rim,-1)+len(ring),np.roll(rim,-1)),axis=1)
        geo=np.concatenate((pos,pos[ring],pos[ring]-[0.,0.,wall]))
        obj=mesh_object(name,to_blender(geo),np.concatenate((quad,edge)))
        obj['part']=kind
        obj.data.materials.append(cotton if kind<=61 else silk if kind<64 else rib)
        uv=samples[:,4:]
        add_uv(obj,np.concatenate((uv,uv[ring],uv[ring]+[0.,wall/38.])))
        tone=np.r_[samples[:,3],samples[ring,3]*.81,samples[ring,3]*.42]
        obj.data.attributes.new('seam_tone','FLOAT','POINT').data.foreach_set('value',tone.astype('f'))

def export(neck,depth):
    parts,verts,triangles=[],[],[]
    at=0
    for obj in sorted(bpy.context.scene.objects,key=lambda o:o.name):
        if 'part' not in obj:
            continue
        data=obj.data
        data.calc_loop_triangles()
        pos=from_blender(vecs(data.vertices)).astype('d')
        if not np.allclose(np.array(obj.matrix_world),np.eye(4)):
            raise ValueError('Apply transforms before exporting '+obj.name)
        ids=np.empty(len(data.loops),dtype='i')
        data.loops.foreach_get('vertex_index',ids)
        st=np.empty(2*len(ids),dtype='f')
        data.uv_layers['Yarn'].data.foreach_get('uv',st)
        uv=np.zeros((len(pos),2),dtype='f')
        uv[ids]=st.reshape(-1,2)
        if not np.allclose(uv[ids],st.reshape(-1,2)):
            raise ValueError('Split vertex at new UV seam on '+obj.name)
        tone=np.empty(len(pos),dtype='f')
        data.attributes['seam_tone'].data.foreach_get('value',tone)
        pos[:,2]-=[depth(x,y) for x,y,z in pos]
        pos[:,1]=neck-pos[:,1]
        if not np.isfinite(pos).all() or np.max(np.abs(pos[:,2]))>49.:
            raise ValueError('Check front clearance of '+obj.name)
        verts.append(np.column_stack((pos,tone,uv,np.full(len(pos),obj['part']))))
        face=np.empty(3*len(data.loop_triangles),dtype='i')
        data.loop_triangles.foreach_get('vertices',face)
        triangles.append(face+at)
        parts.append(dict(part=obj['part'],start=at,count=len(pos),label=obj.name))
        at+=len(pos)
    if len(parts)!=len(list(panels())) or at>=65536:
        raise ValueError('Incomplete or oversized cardigan')
    raw=np.concatenate(verts).astype('<f4')
    ix=np.concatenate(triangles).astype('<u2')
    paths.record('layers_campus',dict(count=at,indices=len(ix),parts=parts,units='mm'),
                 raw.tobytes()+ix.tobytes())
    print('Knitwear •',len(parts),'sewn panels,',at,'points,',len(ix)//3,'triangles')

if __name__=='__main__':
    pts,faces,person=rest()
    depth=projector(pts,faces)
    neck=next(b['world'][13] for b in person['bones'] if b['name']=='Neck')*1000
    if 'export' not in sys.argv:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.context.preferences.filepaths.save_version=0
        bpy.context.scene.render.engine='CYCLES'
        make(pts,faces,neck,depth)
        view_at((0.,-.13,1.25),.61)
        bpy.ops.wm.save_as_mainfile(filepath=str(EDIT/'Knitwear.blend'),compress=True)
    export(neck,depth)
