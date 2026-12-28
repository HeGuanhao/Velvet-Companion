"""Facial hair groom. All roots use live source triangle/barycentric attachments.
The eyelids use stable anatomical landmarks along the two movable margins.
"""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent))
from meshkit import *
from paths import read,record,EDIT
from figure import facial_form
from comb import curves, attribute, to_avatar

UPPER=(6844,6841,6838,6785,6784,6790,6793,6796,6799,6802)
LOWER=(6837,6834,6831,6828,6825,6820,6817,6814,6811)

def unit(v):
    return v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1.e-9)

def base(tag,*,lid_support=True):
    sc=read('person_'+tag)
    p=np.array(sc['cage']).reshape(-1,3)
    aliases=np.asarray(sc['aliases'])
    rest=p-sc['origin']
    q=rest+sum(facial_form(p,sc,tag=='M',lid_support=lid_support).values())
    return sc,rest,q[aliases],aliases

def emit(key,title,col,mat,tri,weights,r,width,blade,style,colour,blink):
    # Each curve stores its original offsets in the rest frame, and separate
    # root attributes for pose/shape transfer. The same data is editable.
    count,steps,_=r.shape
    radii=width[:,None]*(1.-np.linspace(0,1,steps)**1.35*.982)[None,:]
    ob=curves(title,col,np.full(count,steps),r.reshape(-1,3),radii.reshape(-1),mat)
    geo=ob.data
    attribute(geo,'blade',blade,kind='FLOAT_VECTOR')
    attribute(geo,'root_indices',tri,kind='FLOAT_VECTOR')
    attribute(geo,'barycentric',weights,kind='FLOAT_VECTOR')
    attribute(geo,'region',style,kind='INT')
    attribute(geo,'pigment',colour)
    attribute(geo,'curl',blink)
    ob['key']=key
    ob['steps']=steps
    ob['width_mm']=float(np.mean(width))
    export(ob)
    return ob

def export(ob):
    geo=ob.data
    def pull(key,n=1,kind='value'):
        a=geo.attributes[key]
        t=np.empty((len(a.data),n),np.int32 if a.data_type=='INT' else np.float32)
        a.data.foreach_get(kind,t.ravel())
        return t
    steps=ob['steps']
    root=pull('root_indices',3,'vector')
    p=to_avatar(pull('position',3,'vector')).reshape(-1,steps,3)
    offsets=p[:,1:]-p[:,:1]
    rows=np.column_stack((root,pull('barycentric',3,'vector'),pull('blade',3,'vector'),
                          pull('region'),pull('pigment'),pull('curl'),
                          pull('radius').reshape(-1,steps)[:,0]*1000,offsets.reshape(len(p),-1)))
    assert len(p)==len(root) and np.isfinite(rows).all()
    record(ob['key'],dict(steps=steps,count=len(rows),stride=rows.shape[1]),rows.astype('<f4').tobytes())
    print(ob['key'],len(p),'fibres,',steps,'control points per fibre',flush=True)

def lashes(tag,col):
    sc,rest,p,aliases=base(tag)
    m=tag=='M'
    mat=material('Mink '+tag,'261d21' if m else '1a1217')
    rng=np.random.default_rng(607 if m else 928)
    tri=[];we=[];width=[];blades=[];curves=[];styles=[];pigment=[];curl=[]
    steps=7
    t=np.linspace(0,1,steps)
    for side in [-1,1]:
        for lower,keys in enumerate([UPPER,LOWER]):
            path=[]
            for k in keys:
                if side<0:k=np.argmin(np.linalg.norm(rest-rest[k]*[-1,1,1],axis=1))
                path.append(np.where(aliases==k)[0][0])
            path=np.array(path)
            a=p[path]
            d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(a,axis=0),axis=1))]
            d/=d[-1]
            count=(37 if m else 56) if lower else (91 if m else 152)
            for i in range(count):
                f=(i+rng.uniform(.05,.95))/count
                u=(.063+.898*f) if not lower else (.072+.902*f)
                # Gently cluster adjacent roots without crossing neighbours.
                # Use the original random stream for the unchanged upper lid.
                if m and lower:
                    group_phase=f*2.*np.pi*11.+side*.29
                    u=.066+.85*(f-.0107*np.sin(group_phase))
                idx=min(len(d)-2,np.searchsorted(d,u)-1)
                w=(u-d[idx])/(d[idx+1]-d[idx])
                root=a[idx]*(1-w)+a[idx+1]*w
                taper=(.43+.57*sm(.0,.47,u))*(.64+.36*sm(1.,.77,u))
                group=np.sin(f*31*np.pi)*.5+np.sin(f*49*np.pi)*.5
                h=rng.uniform(.79,1.095)*taper*(1+.176*group)
                length=h*((3.67 if m else 4.54) if lower else (6.59 if m else 9.16))
                fan=side*((1.12 if lower else 1.03)*(u-.295)+rng.normal(0,.116 if lower else .084)+.077*group)
                lift=(-1 if lower else 1)*rng.uniform(.84,1.04)
                if lower and m:
                    # Short inner hairs, then small tapered fans curving
                    # away from the cheek towards the outer canthus.
                    tail=sm(.19,.63,u)
                    length=h*(3.05+1.18*tail)*(.99+.124*np.cos(group_phase))
                    fan=.615*fan+side*(.126*np.sin(group_phase)+.081*tail)
                    dy=lift*(.284*t+.54*t*t)
                    dz=1.22*t-.456*t*t
                elif lower:
                    dy=lift*(.476*t+.221*t*t)
                    dz=.918*t-.351*t*t
                else:
                    dy=lift*((.069 if m else .112)*t+(.484 if m else .545)*t**1.7)
                    dz=.94*t-.28*t**2.8
                # Shorter, slightly bowed underlashes. Stagger separate
                # follicles while keeping the original moving lid anchors.
                bow=.066*np.sin(i*2.41+side)*t*(1.-t)*4.
                if lower and m:
                    bow+=side*.033*t*(1.-t)*4.
                delta=np.stack([fan*t**1.2+bow,dy+bow*.28,dz],axis=1)*length
                points=root+delta
                blade=unit(np.array([1.,fan*(-.76 if not lower else .9),-.28*side*u]))
                tri.append([path[idx],path[idx+1],path[idx]])
                we.append([1-w,w,0.])
                width.append(rng.uniform(.76,1.24)*((.05 if m else .044) if lower else (.062 if m else .068)))
                blades.append(blade)
                styles.append(1 if lower else 0)
                curves.append(points)
                pigment.append(((1.63 if m else 2.14) if lower else 1.)*rng.uniform(.78,1.32))
                curl.append((-.09 if lower else 1.)*rng.uniform(.87,1.02))
                if m and lower and .16<u<.83 and i%5 in (1,3):
                    # Fine companions break up the regular spacing at the
                    # roots. Keep each hair attached to its own point.
                    v=w+(.36 if i%5==1 else -.28)/np.linalg.norm(a[idx+1]-a[idx])
                    v=np.clip(v,.02,.98)
                    root=a[idx]*(1-v)+a[idx+1]*v
                    tiny=delta*(.46+.15*np.cos(i*1.45+side))
                    tiny[:,0]+=side*.33*t*np.sin(i*2.93+1.5)
                    tri.append(tri[-1])
                    we.append([1-v,v,0.])
                    width.append(.73*width[-1])
                    blades.append(blade)
                    styles.append(1)
                    curves.append(root+tiny)
                    pigment.append(2.31)
                    curl.append(curl[-1])
    ob=emit('lash_'+tag,'Eyelash · '+tag,col,mat,np.array(tri),np.array(we),np.array(curves),
            np.array(width),np.array(blades),np.array(styles),np.array(pigment),np.array(curl))
    ob.location.x=.106 if m else -.106

def coverage(x,y):
    """Two authored outlines, independent of jaw, age, face width and tone.
    The upper boundary follows the outside of the nose and bends under
    the corners of the mouth. Negative space below the lip stays clear.
    """
    u=np.clip(x/42,0,1)
    top=1807.+16.*u*u+3.12*bell(x/4.35)
    bottom=1831.+3.81*bell(x/4.)+16.33*u**2.32+5.1*sm(32.,45.,x)
    upper=sm(top,top+5.,y)*sm(bottom+1.,bottom-4.,y)*sm(47.,34.,x)*(.72+.28*sm(0.,5.,x))
    side=sm(164.,218.,x)
    line=1859.-.209*x-48.*side+3.6*np.sin(.055*x)
    limit=1976.-.26*x-.29*sm(139,213,x)*(x-139.)
    cheek=sm(line-6.,line+15.,y)*sm(26.,65.,x)*sm(244.,197.,x)*sm(limit,limit-19.,y)
    chin=sm(1904.-.0038*x*x,1921.-.004*x*x,y)*sm(1977.,1953.,y)*sm(118.,75.,x)
    tuft=sm(1889.,1898.,y)*sm(12.+.27*(y-1898.),3.,x)*sm(1935.,1912.,y)
    anchor=sm(1835.,1854.,y)*sm(57.,39.,x)*sm(33.,46.,x)*sm(1915.,1886.,y)*.79
    trim=sm(65.,34.,x)*sm(1970.-.009*x*x,1945.-.011*x*x,y)
    chin=np.maximum(chin,tuft)
    all_hair=np.maximum(np.maximum(cheek,chin),np.maximum(upper,anchor))
    cut=np.maximum(upper,np.maximum(anchor,sm(17.,41.,x)*sm(1872.,1913.,y)*trim))
    cut=np.maximum(cut,trim*chin)
    return np.stack((all_hair,cut,upper,tuft),axis=-1)

def beard(col):
    # Keep the sampling surface stable. A different triangle area in the
    # eye sockets would reseed every beard, including the upper lip.
    sc,rest,p,aliases=base('M',lid_support=False)
    body=sc['parts']['body']
    uv=read_attr(body,'uv')*2048.
    uv[:,1]=np.abs(uv[:,1]-1058.4)
    tri=np.asarray(body['full']).reshape(-1,3)
    a=uv[tri]
    tri=tri[(a[:,:,0].max(1)>1730)&(a[:,:,0].min(1)<1982)&(a[:,:,1].min(1)<250)]
    # Interpolate the normals from the actual shaped Blender cage. Discard
    # degenerate UV islands and any back-facing mouth/ear surfaces.
    full=np.asarray(body['full']).reshape(-1,3)
    t=p[full]
    n=np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0])
    normals=np.zeros_like(p)
    for j in range(3):np.add.at(normals,full[:,j],n)
    normals=unit(normals)
    faces=p[tri]
    vectors=np.cross(faces[:,1]-faces[:,0],faces[:,2]-faces[:,0])
    area=np.linalg.norm(vectors,axis=1)*.5
    rng=np.random.default_rng(8017)
    count=int(area.sum()*2.89)
    idx=rng.choice(len(tri),count,p=area/area.sum())
    tri=tri[idx]
    b=rng.uniform(size=(count,2))
    b=np.where((b.sum(1)>1)[:,None],1-b,b)
    weights=np.column_stack([1-b.sum(1),b])
    def sample(v):
        return (v[tri]*weights[:,:,None]).sum(1)
    pos=sample(p)
    y,x=sample(uv).T
    masks=coverage(x,y)
    face=unit(sample(normals))
    keep=(rng.random(count)<masks[:,0]*np.where(masks[:,2]>0.,1.,.652))&(face[:,2]>-.3)&(pos[:,2]>-74)&(pos[:,1]<-12)
    keep&=np.linalg.norm(face,axis=1)>.8
    tri=tri[keep]
    weights=weights[keep]
    r=pos[keep]
    outward=face[keep]
    masks=masks[keep]
    N=len(r)
    mx=masks[:,2]>0.
    style=np.where(mx,2,np.where(masks[:,1]>.11,1,0))
    side=np.tanh(r[:,0]/6.)
    scatter=rng.normal(0,.178,(N,3))
    flow=np.stack((np.where(mx,.682,-.14)*side,-np.ones(N),np.where(mx,.025,-.39)),axis=1)+scatter
    flow=unit(flow-(flow*outward).sum(1)[:,None]*outward)
    blade=unit(np.cross(flow,outward))
    fullness=np.where(mx,1.047,1.)
    widths=rng.uniform(.061,.105,N)*(.81+.19*masks[:,0])
    lengths=rng.uniform(2.45,5.37,N)*fullness*(.49+.51*masks[:,0])
    lean=np.where(mx,.43,.62)*rng.uniform(.72,1.26,N)
    bend=rng.normal(0,.072,N)
    steps=3
    t=np.linspace(0.,1.,steps)[None,:,None]
    points=r[:,None,:]+lengths[:,None,None]*(outward[:,None,:]*(t-.42*t*t)*lean[:,None,None]+
                  flow[:,None,:]*(.72*t+.17*t*t)+blade[:,None,:]*t*t*bend[:,None,None])
    mat=material('Beard · palette','302321',.82)
    ob=emit('whiskers','Beard · 祁川',col,mat,tri,weights,points,widths,blade,
            style,rng.uniform(.68,1.49,N),np.zeros(N))
    ob.location.x=.106
    # Mipmapped follicles, used as the coverage pass at desktop size.
    x,y=np.meshgrid((np.arange(512)+.5)/2.,(np.arange(544)+.5)/2.+1720.)
    matte=np.rint(255*coverage(x,y)).clip(0,255).astype('u1')
    record('whisker_bed',dict(size=[512,544]),matte.tobytes())

if __name__=='__main__':
    if 'export' in sys.argv:
        for ob in bpy.context.scene.objects:
            if ob.get('key'):export(ob)
    else:
        new_scene('Velvet · Facial groom')
        col=group('Lids')
        lashes('M',col)
        lashes('F',col)
        beard(group('Beard'))
        view_at((0,0,-.046),.352)
        bpy.ops.wm.save_as_mainfile(filepath=str(EDIT/'FacialHair.blend'),compress=True)
