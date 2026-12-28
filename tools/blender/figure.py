"""Original character sculpts, in the neutral cage before wardrobe fitting and expressions.

Every channel is an ordinary Blender relative shape key; order and vertex identifiers
are shared with the parametric body. Do not remesh the driver. UV splits, head
subdivision, expression deltas and proxy binding are handled after this stage.
"""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent))
from meshkit import *
from paths import read, record, EDIT

def facial_form(p,person,m,*,lid_support=True):
    """A new rest form, registered to the original eye plane, skull cap and ears."""
    origin=np.array(person['origin'])
    target=np.asarray(person['study']).reshape(-1,3)-person['studyOrigin']+origin
    x,y,z=(p-origin).T
    a=np.abs(x)
    # The study has deliberately different proportions and height. Do not move
    # the spinal helpers or borrow its absolute scale when registering the head.
    cap=sm(91,29,y)*sm(-167,-115,y)
    sides=sm(-131,-53,z)*(1.-sm(51,68,a)*sm(-33,-65,z)*sm(-83,-33,y))
    w=cap*sides
    block=(target-p)*w[:,None]
    keys={'00 Foundation | 面部基型':block}
    q=p+block
    x,y,z=(q-origin).T
    a=np.abs(x)
    side=np.tanh(x/7.)
    isolate=sm(-147,-115,y)*sm(63,33,y)*sm(-133,-84,z)
    front=sm(-45,-5,z)
    def patch(u,h,dx,dy):
        return bell((a-u)/dx)*bell((y-h)/dy)
    def add(name,dx,dy,dz):
        keys[name]=xyz(dx,dy,dz)*isolate[:,None]
    # Rebuild the mandibular arc as a broad chin and a continuous ramus.
    # Avoid a separate angular bulge where the vertical neck meets the jaw.
    chin=patch(0,-100 if m else -89,24,16)*sm(-27,-1,z)
    slope=sm(9,34,a)*sm(75,58,a)*sm(-40,-78,y)*sm(-116,-98,y)*sm(-106,-68,z)
    angle=patch(49 if m else 44,-85 if m else -78,18,14)*sm(-94,-57,z)
    cut=sm(5,29,a)*sm(-122,-74,z)*sm(-12,-31,z)*sm(-56,-91,y)*sm(-133,-104,y)
    chin_fold=patch(0,-84 if m else -76,16,5.3)*front
    submental=bell((y+105-.13*z)/11)*sm(-94,-55,z)*sm(0,-19,z)
    add('01 Mandible | 下颌',
        side*((.78 if m else -.03)*chin-(.6 if m else 2.05)*slope
              -(.22 if m else 1.05)*angle-.52*cut),
        (2.28 if m else 1.78)*angle-.33*chin+2.7*submental+1.02*cut,
        (.58 if m else -.08)*chin-.71*cut-1.67*submental+.74*chin_fold)
    arch=patch(45,-23,23,15)
    cheek=patch(28,-26,18,14)
    hollow=patch(52,-49,21,17)
    temple=patch(61,6,14,21)
    # Keep the cheekbone high. The transition into the lower cheek is much
    # wider than a dimple, particularly in profile.
    mask=sm(-96,-47,z)*sm(79,60,a)*sm(18,48,a)
    add('02 Zygoma | 颧弓',
        side*mask*((-.04 if m else -1.19)*arch-(1.13 if m else .32)*hollow+.77*temple),
        front*((.51 if m else .82)*arch+(.25 if m else 1.19)*cheek),
        front*((1.27 if m else 1.21)*arch+(.46 if m else .24)*cheek
               -(1.38 if m else .12)*hollow))
    orbit=patch(31,0,22,10.4)
    lateral=patch(43,1,14,10.8)
    shelf=patch(22,13,22,8.1)+.50*patch(44,16,12,9.1)
    root=patch(8,11,9,10)
    under=patch(32,-12,17,5.)
    add('03 Orbit | 眉弓和眼窝',
        front*side*(.78*lateral+.09*orbit-.28*root),
        front*((.34 if m else .24)*lateral+(-.55 if m else .44)*shelf+.58*root-.28*orbit),
        front*((.63 if m else .51)*shelf+.28*root-(1.13 if m else .68)*orbit+.72*under))
    # Sculpt the bridge, two alae and the columella independently. The tip no
    # longer gets a spherical, painted-on shine.
    span=-42 if m else -35
    ridge=patch(0,-18,6.9,21)
    groove=patch(11,-22,7.2,16)
    wing=patch(14,span-3,6.1,6.4)
    tip=patch(0,span,9.7,9.4)
    underside=patch(0,span-6,5.6,6.4)
    nose=sm(-6,10,z)*sm(27,14,a)
    notch=patch(7.8,span-6,4.5,3.2)
    add('04 Profile | 鼻梁与鼻尖',
        nose*side*((.94 if m else .56)*wing-.4*tip+.16*ridge-.26*groove),
        nose*((.57 if m else -.31)*tip+.26*wing+(.57 if m else .21)*underside+.49*notch),
        nose*((.41 if m else -.39)*ridge-.49*groove+.61*wing
              -(3.53 if m else 2.71)*tip-.51*underside-.68*notch))
    # A gently bowed seam and a full lower roll, with a separate central
    # tubercle. Taper both ends and leave the outer smile planes movable.
    line=-70 if m else -62
    bow=patch(7,line+6,8.3,4.8)
    lower=patch(0,line-5,18,5.6)
    corner=patch(21,line,8.2,8.2)
    lip=patch(0,line,28,13)
    middle=patch(0,line+.4,5.8,3.6)
    philtrum=patch(0,line+10,3.3,6)
    axis=sm(-17,3,z)*sm(38,26,a)
    add('05 Vermilion | 唇形',
        side*axis*(.39*corner+.05*lip),
        axis*((.14 if m else .085)*bow-(.12 if m else .28)*lower
              +(.48 if m else .55)*corner-.15*middle+(.85 if m else -.09)*lip),
        axis*(.32*bow+(.55 if m else .78)*lower-.25*corner
              +.49*middle-(2.47 if m else 2.91)*lip-.79*philtrum))
    uv=np.array(person['parts']['body']['attrs']['uv']['values']).reshape(-1,2)*2048.
    u,v=uv.T
    w=np.abs(v-1058.4)
    ids=np.asarray(person['aliases'])
    if m and lid_support:
        # Support the cheek below the lower tarsal plate. Use a gradual
        # falloff into the malar plane. The lash anchors stay on the same rim
        # when the eyelids close or when their height is personalised.
        t=np.clip((w-69.)/22.,-1.4,1.4)
        distance=u-(1728.2-7.76*t*t-1.65*t)
        bridge=sm(0.,16.5,distance)*bell(np.maximum(0.,distance-16.)/21.)
        lift=.779*bridge*sm(46.,62.,w)*sm(99.,80.,w)
        active=lift>1.e-5
        keys['03 Orbit | 眉弓和眼窝'][ids[active],2]+=lift[active]
    # Roll the inner lip margins into contact. The UV coordinate along the oral
    # fissure distinguishes the upper and lower rim even when their heights
    # coincide. Taper the correction before the cut at the commissures.
    end=sm(12,31,w)*sm(43,35,w)
    upper=bell((u-1851.)/8.4)*sm(1862.,1856.,u)
    bottom=bell((u-1873.)/7.7)*sm(1861.,1867.,u)
    seam=(.27+.7*end)*sm(46.,35.,w)
    close=(.82*bottom-.56*upper)*seam
    # Close the last millimetres at both lip corners without flattening
    # the cupid's bow or outlining the oral cleft in the skin texture.
    contact=sm(23,34,w)*sm(41,36,w)
    close+=contact*(.47 if m else .65)*(.62*bell((u-1867.)/4.9)-.46*bell((u-1857.)/4.4))
    soften=sm(1830.,1840.,u)*sm(1892.,1881.,u)*sm(39.,24.,w)
    roll=bell((u-1846.)/6.9)*sm(36.,16.,w)
    lip_key=keys['05 Vermilion | 唇形']
    valid=(np.abs(close)+soften+roll)>1.e-5
    lip_key[ids[valid],1]+=close[valid]-.43*roll[valid]
    lip_key[ids[valid],2]+=(.61 if m else .87)*roll[valid]+.34*soften[valid]
    # Fair the lateral silhouette on welded surface vertices. The mandible,
    # mental fold and throat share the same neighbourhood across UV seams.
    v=p+sum(keys.values())
    ix=np.array(person['aliases'])[person['parts']['body']['full']].reshape(-1,3)
    edges=np.vstack([ix[:,[0,1]],ix[:,[1,2]],ix[:,[2,0]]])
    edges=np.unique(np.vstack([edges,edges[:,::-1]]),axis=0)
    strength=sm(-25,-58,y)*sm(-137,-110,y)*sm(-121,-74,z)
    strength*=np.maximum(sm(21,39,a),sm(-73,-89,y))
    strength*=1.-sm(64,77,a)
    lo,hi=edges.T
    useful=strength[lo]>1.e-5
    lo,hi=lo[useful],hi[useful]
    length=np.linalg.norm(v[lo]-v[hi],axis=1)
    w=sm(16,7,length)/np.maximum(1.,length)
    total=np.bincount(lo,weights=w,minlength=len(v))
    w=w/np.maximum(total[lo],1.e-6)
    smoothed=v.copy()
    for _ in range(7):
        shift=np.zeros_like(v)
        np.add.at(shift,lo,(smoothed[hi]-smoothed[lo])*w[:,None])
        smoothed+=.46*shift*strength[:,None]
    d=smoothed-v
    keys['01 Mandible | 下颌']+=d*(2.6/np.sqrt(2.6**2+(d*d).sum(1)))[:,None]
    return keys

def figure(p,person,m):
    x,y,z=p.T
    a=np.abs(x)
    side=np.sign(x)
    bones={b['name']:np.array(b['rest'][12:15])*1000 for b in person['bones']}
    hip=bones['Hips'][1]
    neck=bones['Neck'][1]
    trunk=(y-hip)/(neck-hip)
    # The central surface of the torso, with a pin around the neckline and waist.
    full=sm(-.14,.08,trunk)*sm(1.02,.90,trunk)
    front=sm(21,92,z)
    rear=sm(12,-69,z)
    width=sm(27,135,a)*sm(217 if m else 187,166 if m else 143,a)
    waist=bell((trunk-.275)/.155)
    chest=bell((trunk-.60)/.147)
    lat=bell((trunk-.663)/.224)
    scapula=bell((trunk-.694)/.22)*bell((a-96)/76)
    sternum=bell(a/21.)
    pec=bell((a-82)/74.)
    clavicle=bell((trunk-.833-.00051*a)/.025)*sm(5,31,a)*sm(137,93,a)
    key={}
    dx=side*width*((4.29 if m else 1.54)*lat-(3.6 if m else 4.72)*waist)
    dz=front*((4.66 if m else 1.12)*chest*pec-(1.37 if m else .86)*chest*sternum
              -(1.45 if m else 1.34)*waist+1.74*clavicle)-2.14*rear*scapula
    key['06 Silhouette | 腰背与锁骨']=xyz(dx,(1.3 if m else .68)*pec*chest*front,dz)*full[:,None]
    # Round the deltoids, gently articulate upper arm and forearm planes.
    # Work along the real resting axes so the short-sleeve opening is preserved.
    arms=np.zeros_like(p)
    legs=np.zeros_like(p)
    for name,s in [('Left',1),('Right',-1)]:
        for start,end,main,near,far in (
            ('Arm','ForeArm',4.22 if m else -1.5,74,114),
            ('ForeArm','Hand',2.66 if m else -.90,62,88),
            ('UpLeg','Leg',2.16 if m else 1.34,96,137),
            ('Leg','Foot',1.61 if m else -.79,64,96)):
            joint=bones[name+start]
            axis=bones[name+end]-joint
            t=(p-joint)@axis/np.dot(axis,axis)
            d=p-joint-t[:,None]*axis
            r=np.linalg.norm(d,axis=1)
            section=(sm(9,32,r)*sm(far,near,r)*sm(-.36,.15,t)*sm(1.01,.72,t))
            if start=='Arm':
                section*=sm(132 if m else 99,201 if m else 157,x*s)
                power=main*(.66*bell((t-.51)/.26)+1.15*bell((t-.13)/.33))
            elif start=='UpLeg':
                power=main*bell((t-.53)/.32)*sm(12,53,x*s)
            else:
                power=main*bell((t-.32)/.35)
            target=legs if start.endswith('Leg') else arms
            target+=d*(section*power/np.maximum(1.,r))[:,None]
    key['07 Arms | 肩峰与前臂']=arms
    key['08 Legs | 腿部线条']=legs
    return key

def bake(obj):
    # Encode sparse point deltas, measured from the untouched reference for each
    # channel. An artist can edit any key in the .blend and export it directly.
    raw=bytearray()
    keys=[]
    shapes=obj.data.shape_keys.key_blocks
    basis=from_blender(vecs(shapes[0].data))
    for k in list(shapes)[1:]:
        delta=from_blender(vecs(k.data))-basis
        ids=np.where(np.max(abs(delta),axis=1)>.006)[0]
        peak=np.linalg.norm(delta,axis=1).max()
        assert np.isfinite(delta).all() and .06<peak<15, (k.name,peak)
        values=np.column_stack((ids,np.rint(delta[ids]*1024))).astype('<i2')
        keys.append([k.name.split(' ')[1],len(ids)])
        raw+=values.tobytes()
    record('avatar_'+obj['actor'],{'count':len(basis),'keys':keys},raw)
    print('Shape library',obj.name,len(shapes)-1,'keys',len(raw),'bytes',flush=True)

def create(actor):
    person=read('person_'+actor)
    p=np.array(person['cage']).reshape(-1,3)
    m=actor=='M'
    title='祁川' if m else '伊芙'
    group_name=title+' · 角色形态'
    col=group(group_name)
    body=person['parts']['body']
    aliases=np.array(person['aliases'])
    index=np.array(body['full'])
    uv=read_attr(body,'uv')[index]
    uv[:,1]=1-uv[:,1]
    # Display the clay head and the fully editable measurements. Keep the body
    # behind an opaque sculpting suit, with no texture baked into the driver.
    mat=material('Porcelain · '+title,'d4b6a5' if m else 'e0c1af')
    obj=geometry(group_name,col,p,aliases[index],mat,uv)
    obj['actor']=actor
    uniform=material('Fitting · '+title,'384559' if m else '513440')
    obj.data.materials.append(uniform)
    center=p[aliases[index].reshape(-1,3)].mean(axis=1)
    suit=((center[:,1]<person['origin'][1]-165) & (center[:,1]>516))
    obj.data.polygons.foreach_set('material_index',suit.astype(np.int32))
    for name,delta in {**facial_form(p,person,m),**figure(p,person,m)}.items():
        shape(obj,name,p+delta)
    obj.location.x=.48 if m else -.48
    obj.active_shape_key_index=1
    bake(obj)

if __name__=='__main__':
    if 'export' in sys.argv:
        for obj in bpy.context.scene.objects:
            if obj.get('actor'):
                bake(obj)
    else:
        new_scene('Velvet · Character forms')
        for tag in ['M','F']:
            create(tag)
        view_at((0,0,1.18),1.73)
        bpy.ops.wm.save_as_mainfile(filepath=str(EDIT/'Figures.blend'),compress=True)
