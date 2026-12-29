"""Author the relief of the eyelid folds, lip furrows and cutaneous microrelief.
One UV field per head, shared by the Blender preview and both rendering levels.
UV positions are in pixels at 2048. Heights are in millimetres, not shades of skin.
"""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent))
from meshkit import *
from paths import EDIT,record,read
from figure import facial_form

SIZE=1280
OX,OY=898.4,1610.
SCALE=4.
def noise(x,y,step,seed):
    rng=np.random.default_rng(seed)
    # Deterministic lattice. The table wraps far outside the visible patch.
    rand=rng.uniform(-1,1,(512,512)).astype('f')
    u=x/step
    v=y/step
    a,b=np.floor(u).astype(int),np.floor(v).astype(int)
    f=sm(0,1,u-a)
    g=sm(0,1,v-b)
    def at(i,j):
        return rand[(b+j)%512,(a+i)%512]
    return (1-g)*((1-f)*at(0,0)+f*at(1,0))+g*((1-f)*at(0,1)+f*at(1,1))

def follicles(x,y,seed):
    """Uneven, shallow pits measured in the face atlas. A sheared grid
    follows the cheek and warps gently at the nostril. Evaluate the nearest
    cell only, with compact kernels fading to zero before any boundary.
    The same coordinates are used across tile boundaries and UV splits.
    """
    a=np.abs(x)
    inner=bell((a-35.)/29.)*bell((y-1769.)/35.)
    u=(x+.48*noise(x,y,5.7,seed)+.086*(y-1760.))/1.46
    v=(y+.51*noise(x,y,4.5,seed+1)-.19*a)/1.59
    i,j=np.floor(u).astype(int),np.floor(v).astype(int)
    rng=np.random.default_rng(seed+2)
    table=rng.uniform(-1,1,(3,256,256)).astype('f')
    dx,dy,amount=table[:,j%256,i%256]
    du=(u-i-.5-.173*dx)/(.137+.032*amount+.019*inner)
    dv=(v-j-.5-.174*dy)/(.151+.028*dy+.023*inner)
    d=np.sqrt(du*du+dv*dv)
    relief=(.21*bell((d-1.21)/.37)-.88*bell(d/.71))*sm(1.65,1.24,d)
    return relief*sm(-.75,.68,amount)*(.58+.42*inner)

def tile(start,stop,m):
    x,y=np.meshgrid((np.arange(SIZE,dtype='f')+.5)/SCALE+OX-1058.4,
                    (np.arange(start,stop,dtype='f')+.5)/SCALE+OY)
    a=np.abs(x)
    seed=514 if m else 3780
    def n(r,i):return noise(x,y,r,seed+i)
    fade=sm(158,145,a)*sm(1610,1620,y)*sm(1930,1920,y)
    # The skin just below the supratarsal crease sits forward. The fold rolls
    # back a fraction at the corners, rather than applying a uniform eye line.
    t=np.clip((a-69)/22,-1.45,1.45)
    if m:
        # One continuous crease, tapered near both corners. Keep skin grain
        # in the green channel so it can't bend the edge of the fold.
        dy=y-(1698.65+8.31*t*t-2.62*t)
        top=sm(46,60,a)*sm(99,82,a)
        fold=(-.218*bell(dy/1.82)+.226*bell((dy-3.08)/2.87)+.069*bell((dy+3.36)/3.58))*top
    else:
        dy=y-(1699.8+7.9*t*t-2.4*t)
        top=sm(45,57,a)*sm(99,82,a)
        fold=(-.286*bell(dy/2.01)+.357*bell((dy-3.41)/2.96)+.145*bell((dy+3.71)/3.60))*top
    lower=1730.8-7.61*t*t-1.42*t
    dy2=y-lower
    pad=sm(48,60,a)*sm(93,78,a)
    if m:
        # The pretarsal roll rises just below the lower lid. Blend its lower
        # flank gently into the cheek, without engraving a second crease.
        fold+=pad*(.240*bell((dy2-1.48)/4.02)+.148*bell((dy2-5.35)/9.60))
    else:
        fold+=pad*(.317*bell((dy2-1.28)/4.24)+.091*bell((dy2-5.73)/8.76))
    # Two interleaved sets of lines radiate outwards from the seam into the
    # vermilion. They split and fade into the boundary of each lip.
    ay=abs(y-1859)
    h=np.minimum(a/41.,1.)
    lips=sm(1830+12*h*h,1837+13*h*h,y)*sm(1893-20*h*h,1884-18*h*h,y)*sm(42,34,a)
    shift=x*(1+.004*ay)+.66*n(4.9,16)+.28*n(1.84,17)+.62*np.sin(.15*x+.21*y)
    groove=np.power(.5+.5*np.cos(3.15*shift+1.68*np.sin(.93*shift)+1.08*n(4.,22)),6)
    secondary=np.power(.5+.5*np.cos(4.7*shift+.46*ay+1.83*n(8,20)),8)
    crack=(groove*sm(-.68,.26,n(6.7,42))*(.49+.49*n(4.2,18))+.46*secondary*(.52+.46*n(2.4,19)))
    crack=np.clip(crack+lips*.06*n(.58,23),0,1)*lips*(.11+.36*sm(1871.,1885.,y))
    lip=sm(39,15,a)*(.295*bell((y-1836)/4.)+.36*bell((y-1883)/5.4))
    lip-=.026*crack
    # Low-frequency ridges, tiny pores with a soft raised rim and pigment
    # variation are separate channels. Avoid regular stipple near the eye.
    coarse=n(12.9,5)*.21+.3*n(4.76,3)+.19*n(1.29,4)
    dots=n(.78,7)*.72+n(.38,6)*.4
    pores=(.29*dots+.12*n(1.4,8)-.84*sm(.47,.82,-dots)+.23*bell((dots+.395)/.114))
    # Small pores around the nose, softer at the temples and over the
    # eyelids. Encode warm flecks as pigment, never as surface cavities.
    tzone=bell(a/29.)*bell((y-1756)/59.)+.4*bell(a/70.)*bell((y-1661)/33.)
    malar=bell((a-75.)/46.)*bell((y-1768.)/26.)
    # Preserve gaps between pores, with softer skin on mobile lids.
    lid=sm(1680,1705,y)*sm(1747,1726,y)*top
    pores*=.69+.22*tzone+.15*malar
    pores+=follicles(x,y,seed+60)*(.62+.39*tzone+.34*malar)
    pores*=1.-.73*lips-.71*lid
    # Fine compression at the outer canthus, glabella and nasolabial plane.
    weather=np.zeros_like(x)
    for i,slope in enumerate([-.36,.04,.49]):
        d=y-(1718.+slope*(a-91.)+2.14*np.sin(.147*a+i*2.2)+i*2.47+.53*n(5,33))
        weather+=bell(d/(.78+i*.14))*sm(91,101,a)*sm(122-i*4,104,a)
    for i in range(3):
        d=y-(1624.+i*11.+.00126*a*a+1.29*np.sin(.095*x+i*1.51)+.77*n(10,13))
        weather+=bell(d/(.97+i*.28))*sm(94.,47.,a)*(.277+.26*n(15,21))
    d=a-23.-.465*(y-1794.)+.00193*(y-1794.)**2
    weather+=.37*bell(d/2.6)*sm(1798.,1809.,y)*sm(1868.,1841.,y)
    weather+=(.045 if m else .46)*bell((dy2-6.8-.29*n(4.2,25))/1.26)*pad
    field=(fold+lip)*fade
    grain=(pores+.078*n(.29,15))*fade
    # Broad islands of pigment contain a few much smaller flecks.
    flecks=sm(.49,.87,.78*n(1.91,35)+.25*n(3.69,23)+.21*n(9.2,7))
    flecks*=.87+.41*n(19.0,57)
    warm=sm(1728.,1750.,y)*sm(1817.,1771.,y)*sm(136.,95.,a)
    worn=(.255+.19*coarse+.46*weather+flecks*warm*(.43+.23*malar))*fade
    return np.rint(np.clip(np.stack((.5+field*.75,.5+grain*.48,crack,worn),axis=2),0,1)*255).astype('u1')

def make(tag):
    m=tag=='M'
    # Limit peak memory, retaining the exact same surface across tile edges.
    pixels=np.vstack([tile(i,i+80,m) for i in range(0,SIZE,80)])
    # Create a fully editable relief material and dense face patch for sculpting.
    image=bpy.data.images.new('Relief · '+tag,width=SIZE,height=SIZE,alpha=True)
    image.colorspace_settings.name='Non-Color'
    image.alpha_mode='CHANNEL_PACKED'
    image.pixels.foreach_set((pixels[::-1].astype('f')/255).ravel())
    image.pack()
    image.use_fake_user=True
    mat=material('Clay · '+tag,'bfa69a')
    mat.use_nodes=True
    tree=mat.node_tree
    tex=tree.nodes.new('ShaderNodeTexImage')
    tex.image=image
    tex.location=(-770,0)
    channels=tree.nodes.new('ShaderNodeSeparateColor')
    channels.location=(-460,0)
    tree.links.new(tex.outputs[0],channels.inputs[0])
    bump=tree.nodes.new('ShaderNodeBump')
    bump.location=(-270,0)
    bump.inputs['Distance'].default_value=.00133
    tree.links.new(channels.outputs[0],bump.inputs['Height'])
    tree.links.new(bump.outputs['Normal'],tree.nodes.get('Principled BSDF').inputs['Normal'])
    person=read('person_'+tag)
    p=np.array(person['cage']).reshape(-1,3)
    p=p+sum(facial_form(p,person,m).values())-person['origin']
    body=person['parts']['body']
    uv=read_attr(body,'uv')[:,::-1]*2048.
    uv=(uv-[OX,OY])*SCALE/SIZE
    uv[:,1]=1-uv[:,1]
    index=np.asarray(body['full']).reshape(-1,3)
    index=index[((uv[index]>=0)&(uv[index]<=1)).all(axis=(1,2))]
    idx=np.asarray(person['aliases'])[index]
    ids,remap=np.unique(idx,return_inverse=True)
    obj=geometry('Porcelain · '+tag,group('Study · '+tag),p[ids],remap.reshape(-1,3),mat,uv[index])
    obj.location.x=.089 if m else -.089
    mod=obj.modifiers.new('Surface','SUBSURF')
    mod.levels=mod.render_levels=2
    record('relief_'+tag,dict(size=SIZE,offset=[OX,OY],scale=SCALE),pixels.tobytes())
    print(tag,len(index),'polygons',len(pixels),'relief field',flush=True)

if __name__=='__main__':
    new_scene('Velvet · Skin atelier')
    make('M')
    make('F')
    view_at((0,0,-.03),.336)
    bpy.ops.wm.save_as_mainfile(filepath=str(EDIT/'Relief.blend'),compress=True)
