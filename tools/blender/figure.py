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

def portrait_planes(p, origin, keys, m):
    """Balance the sculpted cage in mm. Only shape keys move, never the player's controls."""
    x,y,z=(p-origin).T
    a=np.abs(x)
    side=np.tanh(x/9.)
    def brush(x0,y0,w,h):
        return bell((a-x0)/w)*bell((y-y0)/h)
    def sculpt(key, mask, dx, dy, dz):
        keys[key]+=xyz(dx,dy,dz)*mask[:,None]

    # The gonial corner and the chin sit on the same oblique plane. Carry
    # the width forward along the ramus and ease it out under the chin.
    jaw=brush(51,-74,23,29)*sm(-22,-46,y)
    plane=brush(36,-84,23,21)
    chin=brush(15,-99 if m else -88,17,14)*sm(-25,3,z)
    mental=brush(0,-97 if m else -88,26,18)*sm(-32,3,z)
    jawline=brush(38,-91 if m else -82,26,18)*sm(-83,-21,z)
    # The underside of the chin is seen in low-angle desktop poses.
    # Fade out above the collar and round the corner behind the masseter.
    throat=bell((z+25.)/24.)*brush(16,-105 if m else -95,35,15)
    corner=bell((z+56.)/22.)*brush(53,-83 if m else -72,17,16)
    cheek=brush(42,-23,22,15)
    flank=brush(53,-48,20,22)
    hollow=brush(39,-49,23,17)*sm(-52,0,z)
    # Keep the anterior cheek supported below the eye. Bring the lateral
    # mass higher and carry it diagonally towards the temple. The lower
    # plane fades into the corner of the jaw without a trench at the mouth.
    malar=brush(31,-31,17,17)*sm(-28,-2,z)
    ridge=bell((a-54)/16)*bell((y+23.-.42*(a-48))/13)
    masseter=brush(53,-65,19,19)
    # Follow the diagonal below the cheekbone down to the chin. Blend
    # across the masseter without cutting into lip or ear attachments.
    sweep=bell((a-45.-.55*(y+70.))/18.)*bell((y+67.)/24.)*sm(-70,-26,z)
    rim=sm(-108,-59,z)*sm(-141,-106,y)*sm(76,57,a)
    sculpt('01 Mandible | 下颌',rim,
           side*((-1.07 if m else 1.04)*jaw+(.62 if m else 3.54)*plane+
                 (3.82 if m else 3.47)*chin-.78*corner),
           (-.61 if m else .79)*jaw+(.31 if m else .06)*chin+
           (.26 if m else 1.03)*jawline+(1.64 if m else .55)*mental+
           (2.89 if m else 1.51)*throat+(2.37 if m else .82)*corner,
           (1.36 if m else .98)*chin+.37*plane+
           (1.60 if m else 5.44)*mental+(.93 if m else .85)*jawline-(1.38 if m else 1.21)*throat)
    sculpt('02 Zygoma | 颧弓',rim*sm(9,-13,y)*sm(8,22,a),
           side*((.48 if m else .27)*cheek+(-.58 if m else -.66)*flank+
                 (.92 if m else .53)*ridge+(-.49 if m else .88)*masseter+
                 (-1.07 if m else .92)*sweep),
           (1.07 if m else 1.82)*cheek+(.55 if m else 1.15)*malar,
           sm(-48,-8,z)*((1.17 if m else 1.95)*cheek+.74*ridge-.31*flank)+
           (-.19 if m else .26)*hollow+(1.02 if m else 1.32)*malar+.42*sweep)

    # Add brow support above the mobile lid. Leave the eye aperture and
    # the eyelid rim alone so the blink and separate eye mesh still meet.
    shelf=brush(30,14,20,9.7)
    tail=brush(44,15,12,10)
    root=brush(11,9,7.8,13)
    medial=brush(17,14,12,10.)
    sculpt('03 Orbit | 眉弓和眼窝',sm(-41,-7,z)*sm(4,11,y),
           side*(.74*tail+.34*shelf),
           (-.82 if m else .04)*shelf+(.05 if m else .63)*tail+(-.43 if m else .07)*medial,
           (1.02 if m else .73)*shelf+.65*tail+(.46 if m else .43)*root-
           (.81 if m else .05)*medial)
    # Carry both lid rims together at the outer canthus. A constant
    # translation here also leaves room for the closed lids to touch.
    lateral=brush(43,1,13,11)
    support=brush(25,-11,18,7.1)*sm(-4,-10,y)
    sculpt('03 Orbit | 眉弓和眼窝',sm(-35,-7,z),
           side*(.96 if m else 1.57)*lateral,
           (.23 if m else .83)*lateral+.22*support,
           (.87 if m else .91)*support-.21*lateral)
    # A longer dorsal plane and fuller alar base on the square face.
    # The second profile has a finer bridge and a softer tip transition.
    tip=brush(0,-39 if m else -34,9.7,8.5)
    wing=brush(14,-43 if m else -36,7.2,6.9)
    dorsum=brush(0,-15,8.7,19)
    bridge=brush(0,-27 if m else -22,9.5,11)
    base=brush(6,-45 if m else -37,9,5.2)
    # Break the long continuous slope above the tip. Keep the alar edges
    # separate from the bridge so the nostrils retain a curved outer wall.
    radix=brush(0,-3,9.6,11.5)
    lobule=brush(4,-40 if m else -35,6.8,5.8)
    # Keep the glabella separate from the lateral brow. Fair the short
    # transition to the bridge without dragging the tear ducts forwards.
    glabella=brush(0,16,16.7,12.8)
    sellion=brush(0,2,10.2,9.2)
    turn=brush(0,-33 if m else -26,7.2,7.5)
    tip_base=brush(1.8,-44 if m else -36,7.6,5.2)
    # Work along the nose's long axis. The brow ridge and bridge need
    # separate falloffs or the brow overhangs the eye in profile. Carry
    # the tip into the columella without pulling the alar sulci forwards.
    crest=brush(0,-24 if m else -19,8.1,17.5 if m else 14.8)
    dome=brush(0,-40.6 if m else -30.7,9.6,8.7)
    septum=brush(0,-44 if m else -36,4.9,5.6)
    sculpt('04 Profile | 鼻梁与鼻尖',sm(-2,9,z)*sm(25,16,a),
           side*((.07 if m else -.60)*wing+(.55 if m else -.48)*dorsum+
                 (.52 if m else .71)*lobule),
           (2.18 if m else .70)*tip-.15*wing+(.31 if m else .08)*base+
           (.91 if m else .62)*tip_base,
           (.58 if m else -.83)*dorsum+(-1.73 if m else -.19)*tip+
           (-2.39 if m else -2.03)*bridge+.11*base+.92*wing+
           (1.22 if m else .45)*radix+.51*lobule+
           (1.39 if m else -1.15)*sellion-(.94 if m else .21)*glabella-
           (1.56 if m else 1.17)*turn-(.43 if m else .61)*tip_base+
           (2.29 if m else 1.51)*crest+(2.00 if m else 1.31)*dome+.59*septum)
    # Expand along the mouth seam as a single ribbon, preserving contact.
    seam=-69.1 if m else -61.3
    mouth=brush(16,seam,18,11)
    corners=brush(21,seam,7.4,5.7)
    roll=brush(0,seam-2.,17,7.6)
    bow=brush(6.6,seam+5.8,4.9,4.1)
    mid=brush(0,seam+6.,4.9,4.)
    # Keep both sides of the aperture together. A low, wide tubercle
    # leads into two much smaller peaks and fades before the corners.
    arc=brush(8.3,seam,5.4,4.6)-.74*brush(0,seam,4.2,4.3)
    outline=brush(10,seam+6.,10.,6.8)
    vermilion=brush(12,seam-5.,11.,5.3)
    upper=brush(0,seam+6.,19.,9.)
    lower=brush(0,seam-5.,18.,5.4)
    # Cushion the short return from the lower vermilion into the chin.
    cushion=brush(0,seam-(13.5 if m else 13.9),16.,4.2)
    low_edge=brush(0,seam-10.,15.,3.45)
    sculpt('05 Vermilion | 唇形',sm(-21,-1,z)*sm(38,26,a),
           side*((1.53 if m else 1.15)*mouth+.21*corners),
           (.68 if m else .11)*corners+(.07 if m else .32)*bow-
           .15*mid+(-.175 if m else -.082)*mouth*(y-seam)+
           (.48 if m else .36)*arc+(-.18 if m else .68)*outline,
           (-.93 if m else -.94)*roll+(.09 if m else .17)*bow-.23*corners+
           (.18 if m else .47)*vermilion-(1.18 if m else 1.78)*upper+
           (.12 if m else -.70)*lower+.29*outline+
           (.86 if m else 1.38)*cushion-(.04 if m else .74)*low_edge)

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
    # Follow the *upper* tarsal ring, easing out through the fold. Pulling
    # the whole socket apart would also move the lower rim and eyeball.
    # eyelids.js solves full closure against these same personalised rings.
    t=np.clip((w-69.)/20.,-1.45,1.45)
    arch=u-(1709.+5.2*t*t-1.8*t)
    lift=(1.52 if m else 1.04)*bell((t+.045)/.86)*sm(45,57,w)*sm(90,80,w)
    lift*=sm(-17.,-5.,arch)*sm(10.,3.,arch)
    rim=lift>1.e-5
    keys['03 Orbit | 眉弓和眼窝'][ids[rim],1]+=lift[rim]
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
    portrait_planes(p+sum(keys.values()),origin,keys,m)
    # A soft muzzle behind the lips supports the philtrum as well as
    # the closed seam. Roll the lower lip forward above its inferior
    # border, then tuck that edge back into the labiomental fold.
    column=bell(w/30.)*sm(45.,28.,w)
    support=sm(1807.,1835.,u)*sm(1914.,1882.,u)
    bow=bell((u-1840.)/6.7)
    seam=bell((u-1861.)/17.)
    pad=bell((u-1882.)/8.6)
    rim=bell((u-1893.)/4.8)
    depth=column*((2.04 if m else 1.11)*support+(.74 if m else .91)*bow+
                  (1.08 if m else 1.48)*seam+(.08 if m else .43)*pad-
                  (.41 if m else 2.34)*rim+(.41 if m else .64)*bell((u-1899.)/4.3))
    # Carry soft tissue to the sides of the philtrum and the inside of
    # the lip margin so the profile doesn't read as a separate muzzle.
    depth+=bell(w/34.)*(.84*bell((u-1822.)/8.5)+.41*bell((u-1841.)/3.7))
    depth+=bell((w-22.)/12.)*bell((u-1861.)/36.)*(.77 if m else .59)
    rise=column*((.21 if m else .98)*rim+(.45 if m else .71)*pad)
    # Round the underside, leaving space between the lower roll and chin.
    # The midline apex of the chin must not concentrate on one cage ring.
    if not m:
        depth+=column*(.45*bell((u-1831.)/5.8)-.40*bell((u-1887.)/6.1))
        rise+=column*(.44*bell((u-1877.)/6.8)-.22*bell((u-1845.)/5.7))
    # Broaden the chin turn rather than giving the centre vertex an
    # isolated peak. Keep this correction in the mandibular shape key.
    jaw_key=keys['01 Mandible | 下颌']
    jaw_width=bell(w/(48. if m else 42.))*sm(92.,58.,w)
    bend=jaw_width*((1.94 if m else 1.64)*bell((u-1917.)/11.8)+
                     (1.27 if m else 1.01)*bell((u-1937.)/14.8)+
                     (.73 if m else .32)*bell((u-1948.)/8.))
    length=jaw_width*bell((u-1928.)/14.5)*(.14 if m else .33)
    active=bend+length>1.e-5
    jaw_key[ids[active],2]+=bend[active]
    jaw_key[ids[active],1]-=length[active]
    mid=(np.abs(depth)+np.abs(rise))>1.e-5
    lip_key[ids[mid],2]+=depth[mid]
    lip_key[ids[mid],1]+=rise[mid]
    # Fair the lateral silhouette on welded surface vertices. The mandible,
    # mental fold and throat share the same neighbourhood across UV seams.
    v=p+sum(keys.values())
    ix=np.array(person['aliases'])[person['parts']['body']['full']].reshape(-1,3)
    edges=np.vstack([ix[:,[0,1]],ix[:,[1,2]],ix[:,[2,0]]])
    edges=np.unique(np.vstack([edges,edges[:,::-1]]),axis=0)
    strength=sm(-25,-58,y)*sm(-137,-110,y)*sm(-121,-74,z)
    strength*=np.maximum(sm(21,39,a),sm(-73 if m else -70,-89 if m else -80,y))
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
