"""Garment rack. Press a metric master in Blender, grade it at runtime.
All dimensions below in mm, Y up, Z towards the camera. Keys are relative:
the fit, tension lines and finishing can each be adjusted on their own.
"""
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).parent))
import bpy
import numpy as np
from math import pi
from meshkit import (new_scene,group,geometry,material,view_at,vecs,
    shape,from_blender,read_attr,sm,bell,xyz)
from paths import EDIT,BASE,record,load

def band(a,b,c,d,x):
    return sm(a,b,x)*sm(d,c,x)

def crease(t,r):
    """Asymmetric raised roll bordered by a narrow compressed valley."""
    return bell(t/r)-.68*bell((t-1.54*r)/(.91*r))

def shortest(a):
    return np.linalg.norm(a,axis=-1)

def unit(a):
    return a/np.maximum(.00001,shortest(a)[:,None])

class Press:
    """Weld coincident pattern vertices for the press, leaving UV islands intact.
    Pin free boundaries to avoid shrinking a neckline or translating a facing.
    """
    def __init__(self,p,f):
        self.p=p
        _,orig,idx=np.unique(np.round(p,2),axis=0,return_index=True,return_inverse=True)
        self.orig,self.idx=orig,idx.ravel()
        q=p[orig]
        a=self.idx[f]
        edges=np.vstack([a[:,(0,1)],a[:,(1,2)],a[:,(2,0)]])
        ed,n=np.unique(np.sort(edges,axis=1),axis=0,return_counts=True)
        edge=np.zeros(len(q),bool)
        edge[ed[n==1].ravel()]=True
        self.edge=edge
        self.i,self.j=np.vstack([ed,ed[:,::-1]]).T
        self.coef=1./np.maximum(3.,shortest(q[self.i]-q[self.j]))
        self.div=np.bincount(self.i,self.coef,minlength=len(q))
        self.coef/=self.div[self.i]
        self.live=self.div>0.
    def smooth(self,p,weight,n):
        v=np.atleast_2d(p[self.orig]).copy()
        w=weight[self.orig].copy()
        w[self.edge|~self.live]=0.
        i,j=self.i,self.j
        for _ in range(n):
            for k in range(v.shape[1]):
                h=v[:,k]
                h+=w*(np.bincount(i,h[j]*self.coef,minlength=len(w))-h)
        return v[self.idx]

def bodice(src,p,press):
    spec=src['spec']
    ident=spec['id']
    x,y,z=p.T
    u=np.abs(x)
    s=np.sign(x)
    male=spec['gender']==1
    center=1287 if male else 1193
    hip=979 if male else 909
    neck=1490 if male else 1392
    height=y-hip
    short=spec.get('shortSleeve',False)
    tailored=bool(spec.get('lapel')) or spec.get('structured')
    knit=spec['yarn'] in ('rib','jersey','cable','crochet','knit')
    outer=spec['layer']=='outer'
    cut=spec['cut']
    if 'sleevePanel' in src['attrs']:
        level,span,depth,arm=read_attr(src,'sleevePanel').T
    else:
        arm=np.zeros_like(x)
    core=(1-sm(.08,.70,arm))*sm(232 if male else 184,177 if male else 135,u)
    front=sm(48,131,z)*core
    facing=1-sm(27 if male else 15,70 if male else 40,u)
    lapel=(sm(90,248,height)*facing if tailored else facing*.12)
    raw=read_attr(src,'clothFrame')*1000
    up,side,deep,_=raw.T
    main=sm(78 if male else 89,147,z)*core*sm(neck-24,neck-120,y)
    panel=main*bell((y-center)/(119. if male else 113.))*(1-lapel)
    flank=band(81,129,157,198,u)*sm(hip+36,hip+136,y)*sm(neck-46,neck-124,y)*core
    underarm=sm(4,61,z)*flank
    sleeve=sm(.22,.96,arm)
    # Ease the projected shoulder and remove the small shelves in a generic fitting.
    soft=panel*(.52 if male else .89)+.52*underarm+.25*flank
    soft+=sleeve*band(-222,-143,92,171,up)*.3
    q=press.smooth(p,np.minimum(.92,soft),9 if male else 15)
    delta=q-p
    # Keep the warp straight, apply most of the smoothing in the normal direction.
    d=delta*xyz(.38,.28,.91)
    if not male:
        # Fuller upper chest rolls into a rounded dart. At a fitted centre placket
        # keep the bridge; unstructured jersey may follow the form more closely.
        peak=bell((u-73.)/54.)
        knitted=ident in ('top_crop','top_tee','top_marina','top_polo','top_cami','top_riviera')
        firm=ident in ('top_tweed','top_blouse','top_boucle','top_circuit','top_sprint','top_marine','top_petal')
        head=bell((y-center-52.)/41.)
        level=bell((y-center+6.)/48.)
        lift=14. if knitted else 9.2 if not firm else 7.
        curve=(head*lift-level*(5.4 if knitted else 2.6))
        curve+=bell((y-center+40.)/49.)*(.7 if knitted else 3.9)
        curve*=.54+.46*peak
        curve+=bell(x/49.)*bell((y-center)/85.)*(3.7 if knitted else 5.7)
        if ident in ('top_champagne','top_cherry','top_eclipse'):
            curve-=bell((y-center+13.)/78.)*3.9
        d[:,2]+=curve*front*(1.-.71*lapel)
        d[:,1]-=2.6*level*peak*front
        # Let a cropped rib-knit hem follow the rib cage rather than spreading.
        if knitted:
            settle=bell((y-1132)/41.)*core if cut=='crop' and not spec.get('extend') else np.zeros_like(x)
            d[:,0]-=s*settle*sm(50,143,u)*4.8
            d[:,2]-=front*settle*5.4
            if cut=='crop':
                # The back of a short knit descends in one shallow arc
                # into the front binding. Keep the dart above the hem.
                rim=(1077.-.046*(z-45.) if spec.get('extend') else 1158.-.188*(z-17.))
                weight=band(-51,-16,20,89,y-rim)*sm(211,167,u)
                compensation=(3.3 if spec.get('extend') else 9.8)-(.027 if spec.get('extend') else .105)*(z-15.)
                d[:,1]-=compensation*weight
            if spec.get('sleeveless'):
                armhole=band(1128,1198,1234,1291,y)*sm(86,151,u)
                d[:,1]-=6.2*armhole
                d[:,0]-=s*armhole*3.1
                d[:,2]+=armhole*sm(13,82,z)*3.4
        # Keep a slim strip of shirt visible above the turned-back collar.
        if ident=='top_blazer':
            seam=sm(1398.,1468.,y)*sm(82.,48.,u)
            d[:,1]-=seam*22.
            d[:,2]+=seam*sm(45.,78.,z)*2.2
        if ident in ('top_blazer','top_longcoat'):
            back_seam=bell(x/21.)*sm(-11.,-62.,z)
            clean=press.smooth(p+d,.74*sm(41.,23.,u)*sm(-19.,-56.,z),7)
            d[:,2]+=(clean[:,2]-p[:,2]-d[:,2])*back_seam
        if ident=='top_tweed':
            d[:,1]+=2.9*bell((y-1374.)/34.)*sm(128.,79.,u)
        if spec.get('sleeveless'):
            shoulder=sm(1286.,1330.,y)*sm(66.,92.,u)
            d[:,1]+=3.3*shoulder
            d[:,2]+=2.2*shoulder*np.tanh((z-24.)/25.)
        waist=bell((height-139.)/82.)*core
        waist_fit=1.7 if outer else .7 if firm else 2.2
        d[:,0]-=s*waist*sm(66,126,u)*waist_fit
        d[:,2]-=waist*front*1.42
    else:
        supported=ident in ('top_jacket','top_suit','top_tux','top_cardigan')
        shirt=ident in ('top_shirt','top_friday')
        # Light crown above the chest and a little extra space across the blades.
        d[:,2]+=front*(1.-lapel)*bell((y-center-42.)/60.)*(3.9 if supported else 3.)
        d[:,2]-=sm(0,-72,z)*bell((y-center-42.)/111.)*core*2.5
        waist=bell((height-136.)/98.)*core
        tuck=3.4 if supported else 4.6 if shirt or ident=='top_crochet' else 2.2
        d[:,0]-=s*waist*tuck*sm(50,152,u)
        d[:,2]-=(z-18.)/171.*waist*2.4
        if shirt:
            d[:,0]-=s*sm(151,16,height)*core*sm(62,150,u)*5.
        # Break the uniform cylindrical sleeve contour: shallow convex biceps,
        # a narrow elbow channel and a small return over the wrist.
        fall=band(-264,-198,123,220,up)*sleeve
        depth=2.*bell((up-104)/105.)-4.4*bell((up+38)/133.)-4.7*bell((up+183)/82.)
        d+=unit(xyz(s*(u-336+.61*up),y-(1194.+.74*up),deep))*(depth*fall*(1.21 if shirt else .77))[:,None]
    # Grade the new shoulders, the narrow knit waist and the curved
    # returns of the two leather jackets separately from the parent block.
    edit=spec.get('edition')
    if edit in ('M01','M04','M05','M07'):
        back=sm(34,-52,z)
        taper=sm(175,32,height)*sm(21,70,height)*core
        room=sm(38,179,height)*sm(392,261,height)*core
        d[:,0]+=s*(room*(4.5 if edit=='M05' else 2.8)-taper*5.6)*sm(45,132,u)
        d[:,2]+=(1.-2.*back)*(room*2.7-taper*2.4)
        # A jacket builds around the deltoid with ease at the sleeve head.
        shoulder=bell((u-221.)/67.)*bell((y-neck+103.)/85.)
        d[:,1]+=shoulder*(4.6 if edit=='M04' else 2.7)
        d[:,0]+=s*shoulder*3.1
        if edit=='M07':
            d[:,2]+=4.8*bell((height-96.)/38.)*(1.-2.*back)*core
    elif edit in ('F04','F05'):
        folded=bell((y-neck+163.+(.10*x if edit=='F05' else 0.))/56.)*core
        d[:,2]+=np.tanh((z-11.)/33.)*folded*3.6
        d[:,0]+=s*sm(39,136,u)*(3.1*folded-1.6*waist)
    elif edit in ('F01','F12'):
        d[:,2]+=front*(3.5*bell((height-244.)/139.)+1.4*bell(u/71.))
        d[:,0]-=s*sm(59,131,u)*waist*(.6 if edit=='F01' else 2.2)
    # Keep darts continuous if two sides of a seam use different sleeve UVs.
    d=press.smooth(p+d,.18*np.minimum(1.,soft),2)-p
    return d

def sewn(src,p):
    spec=src['spec']
    x,y,z=p.T
    u=np.abs(x)
    s=np.sign(x)
    male=spec['gender']==1
    hip=979 if male else 909
    neck=1490 if male else 1392
    tailored=spec.get('lapel') or spec.get('structured')
    soft=spec['yarn'] in ('silk','jersey','cotton','cable','rib','knit')
    up,side,deep,arm=(read_attr(src,'clothFrame')*1000.).T
    arm=arm/1000.
    if 'sleevePanel' in src['attrs']:arm=read_attr(src,'sleevePanel')[:,3]
    else:arm=np.zeros_like(x)
    high=neck-y
    pole=232. if male else 158.
    center=1.-sm(.04,.56,arm)
    # Seam allowance at the shoulder. The cloth pulls towards the underarm,
    # not across the full chest or through the buttons.
    corner=sm(pole*.48,pole*.8,u)*sm(pole+63.,pole+11.,u)*center
    facing=sm(15,92,z)+.46*sm(0,-51,z)
    tension=corner*facing
    strain=(y-hip)-(.32*u if male else .46*u)-.11*z
    pull=crease(strain-(234 if male else 197)-s*5,13.4)
    pull-=.6*crease(strain-(198 if male else 167)+s*5,11.)
    axilla=tension*pull
    yz=crease(high-.29*u-5.-.176*(z-9),12.3)
    yoke=tension*yz*sm(159,108,high)
    h=y-hip
    t=120+23*s
    # Small drag lines beside pressed waist darts and front pockets.
    pocket=sm(.3,.82,u/(pole*.86))*sm(pole*.86,pole*.66,u)
    wrinkle=crease(h-t-.56*(u-120),11.)-.72*crease(h-t-42.+.29*(u-120),15.)
    waist=wrinkle*center*pocket*(.32+.68*facing)*band(40,71,164,224,h)
    surface=unit(xyz(x*.73,0,z-16.))
    amp=(.92 if tailored else 1.45 if soft else 1.18)*spec.get('fold',1.)
    body=surface*((2.5*axilla+1.7*yoke+1.9*waist)*amp)[:,None]
    # Curve around the elbow bisector. Only the inside gathers; the far
    # side has a long uninterrupted surface with a gently pressed seam.
    radius=np.maximum(14.,np.hypot(side,deep))
    angle=deep/radius
    cuff=263 if male else 221
    end=up+cuff
    direction=unit(xyz(-s*side*.78,-side*.65,deep))
    inner=sm(-.52,.79,angle)
    front=up+.27*side+.18*deep
    bend=crease(front+18.+s*6,11.)-.72*crease(up-.29*side-21.,12.)
    bend+=.63*crease(front+49.,11.)*sm(.26,.92,inner)
    elbow=(.32+.68*inner)*bell(up/83.)*bend
    finish=crease(end-70.+.16*side+s*7,10.)-.67*crease(end-95.-.42*side,11.4)
    wrist=finish*band(29,39,117,140,end)*(.71+.29*inner)
    rolled=sm(.62,1.,arm)*sm(173.,84.,up)
    detail=rolled*(2.75*elbow+1.84*wrist)*amp
    if spec.get('sleeveless') or spec.get('shortSleeve'):detail*=0
    return body+direction*detail[:,None]

def skirt(src,p,press):
    spec=src['spec']
    x,y,z=p.T
    a=np.arctan2(x,z-24.)
    drop=sm(938,573,y)
    outward=unit(xyz(x,0,z-24))
    # Separate the darts from the diagonal pull at the oblique fastening.
    seamed=spec.get('finish')=='nuit'
    flare=spec.get('pleat')
    hang=band(583,661,884,951,y)
    tension=bell((np.abs(a)-.84)/.15)+.69*bell((np.abs(a)-2.46)/.16)
    ease=(1.4+4.3*drop+2.8*tension*hang)
    if not flare:ease+=1.4*bell((y-860.)/83.)
    d=outward*(ease*sm(968,877,y))[:,None]
    q=press.smooth(p,np.minimum(.76,hang*.71),4)
    d+=(q-p)*xyz(.38,.22,.39)
    # A long smooth fall along the side, a rolled hem and small asymmetric folds.
    f=bell((np.abs(a)-1.31)/.41)
    f*=crease(y-810.+np.sign(x)*.4*(z-24.),18.)
    f+=.63*crease(y-865.-.23*x,14.)*bell((a-.21)/.84)
    f*=2.9 if seamed else 1.86
    f+=drop*2.4*np.cos(a*5.+.2*drop)*(.61 if flare else 1.)
    finish=outward*f[:,None]
    return d,finish

def pants(src,p,press):
    spec=src['spec']
    male=spec['gender']==1
    x,y,z=p.T
    u=np.abs(x)
    hip=979 if male else 909
    s=np.sign(x)
    h=y-hip
    k,v,d,_=(read_attr(src,'clothFrame')*1000).T
    denim=spec['yarn']=='denim'
    leg=spec.get('leg')
    wide=spec['id'] in ('bottom_palazzo','bottom_wide','bottom_cargo','bottom_bermuda') or leg in ('deepPleat','ranger','puddle','skater')
    slim=spec['id'] in ('bottom_tailored','bottom_cigarette','bottom_dinner','bottom_stretch') or leg=='pencil'
    flare=spec['id']=='bottom_flare'
    elastic=spec['cut']=='stretch'
    casual=denim or elastic or leg in ('cargo','ranger')
    # Only below the crotch do the legs have independent radial frames.
    sep=sm(-60,-204,h)
    free=sm(20,-61,h)
    cuff=sm(86,153,y)
    core=unit(xyz(x,0,z-24.))
    leg_axis=unit(xyz(s*v,0,d))
    radial=unit(leg_axis*sep[:,None]+core*(1.-sep[:,None]))
    thigh=bell((k-191.)/121.)
    knee=bell(k/97.)
    calf=bell((k+134)/76.)
    ankle=sm(-117,-381,k)*cuff
    side=sm(12,71,v)
    seat=sm(14,-75,z)*bell((h+43.)/81.)
    flank=sm(90,183,u)
    waist=bell((h-16)/57.)
    rise=bell((h+126)/76.)*sm(20,114,z)
    # Keep the waist sewn to its contact band. Cut in at the knee,
    # then widen below it instead of inflating an entire thigh cylinder.
    gain=thigh*(3.9 if male else 1.9)+calf*1.57
    if leg in ('puddle','deepPleat','skater'):
        gain+=ankle*(3.5+2.1*side)+1.9*calf
    if leg in ('highblue','iceblue'):
        gain+=ankle*(1.3 if leg=='highblue' else 2.8)-calf*1.1
    gain-=knee*(2.9 if slim else 1.35 if wide else 2.1)
    if slim:gain-=ankle*1.48
    if wide:gain+=sm(6,-324,k)*6.9+calf*1.87
    if flare:gain+=sm(-116,-370,k)*5.5-knee*1.1
    if elastic:gain*=.55
    gain=gain*cuff*sep+rise*2.0
    q=press.smooth(p,free*band(92,152,hip-65,hip+15,y)*.45,4)
    body=(q-p)*xyz(.50,.15,.51)+radial*gain[:,None]
    body[:,2]-=seat*(3.6 if male else 1.9)*bell((u-87.)/63.)*sm(57,-12,h)
    body[:,0]-=s*waist*flank*1.36*free
    foot=bell((k+302.)/61.)*cuff
    # A pressed trouser has a narrow vertical ridge over the front and back,
    # a relaxed knee on its inner face and a single diagonal break above the shoe.
    pressed=0. if casual or spec.get('aboveKnee') else .9 if wide else 1.2
    front=sm(11,72,d)
    back=sm(18,-58,d)
    line=v+np.sin(k*.009+s*.11)*2.8
    iron=(front+.61*back)*bell(line/(13.2 if wide else 10.9))*band(95,140,hip-148,hip-28,y)
    pressing=(iron*4.8-1.2*bell((np.abs(line)-23.)/14.)*sep)*pressed
    seam=side*crease(d-4.,12.3)*band(90,134,hip-80,hip-20,y)
    cuff_fold=foot*crease(k+301.-.45*v+s*9.,13.)*front
    turn=bell((v-.32*s*d)/55.)
    knee_fold=(1.96*crease(k+19.-.63*v-16.*s,14.)-1.36*crease(k-21.+.4*v,16.))*back
    knee_fold+=1.95*crease(k+11.+.47*v-19.*s,16.)*turn*front
    # The hip pocket and centre seam stress two different parts of the pattern.
    draw=crease(h+102.+.51*v-6*s,15.)*bell((v+20.)/52.)*front
    draw+=crease(h+152.-.47*v,14.)*front*bell((v-27.)/47.)
    tuck=crease(h+105.+.23*z,18.)*seat*bell((u-103.)/87.)
    f=(1.17*seam+2.42*cuff_fold+knee_fold*knee+2.14*draw+2.48*tuck)*(.78 if slim else 1. if not denim else 1.23)
    if spec.get('aboveKnee'):f*=sm(71,145,k)
    detail=radial*((f+pressing)*free)[:,None]
    return body,detail

def bake(obj):
    ident=obj['pattern']
    src=read_master(ident)
    v=read_attr(src)
    graph=bpy.context.evaluated_depsgraph_get()
    points=from_blender(vecs(obj.evaluated_get(graph).data.vertices))
    if len(points)!=len(v):
        raise ValueError(ident+': topology changed; edit the shape keys instead')
    shift=points-v
    move=np.max(np.abs(shift))
    if not np.isfinite(shift).all() or move>127.99:
        raise ValueError(ident+': bad displacement '+str(move))
    units=256
    delta=np.rint(shift*units).astype('<i2')
    ref=np.asarray(src['block']['values'],dtype='<i2')
    assert len(ref)==len(delta)*3
    record('shape_'+ident,dict(id=ident,original=src['block']['base'],
        count=len(points),units=units),ref.tobytes()+delta.tobytes())
    print(ident,len(points),round(float(move),3),'mm',np.count_nonzero(np.any(delta!=0,axis=1)),'moved')

def read_master(name):
    return load(BASE/(name+'.json'))

def press_one(src,order,top):
    spec=src['spec']
    label=spec['label']
    ident=spec['id']
    n=f'{order+1:02}'
    name=f'{n} · {label}'
    coll=group(name)
    cloth=material(label,spec['color'],.38 if spec['yarn']=='silk' else .73)
    v=read_attr(src)
    faces=np.array(src['indices']).reshape(-1,3)
    uv=read_attr(src,'uv')[faces] if 'uv' in src['attrs'] else None
    obj=geometry(name,coll,v,faces,cloth,uv)
    obj['pattern']=ident
    press=Press(v,faces)
    if top:
        ease=bodice(src,v,press)
        folds=sewn(src,v+ease)
    elif spec.get('closed'):
        ease,folds=skirt(src,v,press)
    else:
        ease,folds=pants(src,v,press)
    if spec.get('sleevePanel')=='band':
        # The rigid insert is cut between two parallel planes. No stress
        # fold may run underneath its two topstitched edges.
        station=read_attr(src,'sleevePanel')[:,0]*1000.
        pinned=band(-161,-126,-61,-34,station)*sm(218,256,np.abs(v[:,0]))
        ease*=(1.-pinned[:,None])
        folds*=(1.-pinned[:,None])
    # No fictitious curves on unused helper vertices.
    used=np.zeros(len(v),bool)
    used[faces]=True
    for d in (ease,folds):
        d[~used]=0.
    shape(obj,'01 · Fit and balance',v+ease)
    shape(obj,'02 · Tension and press',v+folds)
    # A wire point attribute lets the editor see the original pattern after a press.
    original=np.array(src['block']['values'],np.float32).reshape(-1,3)/16.
    from meshkit import to_blender
    obj.data.attributes.new('rest_pattern','FLOAT_VECTOR','POINT').data.foreach_set('vector',to_blender(original).ravel())
    if src.get('trim'):
        import mathutils
        t=src['trim']
        trim=read_attr(t)
        # Trim will be sewn again after live fitting. Here the editable sample
        # follows the nearest triangle so its scale and location are visible.
        tree=mathutils.bvhtree.BVHTree.FromPolygons(v.tolist(),faces.tolist(),all_triangles=True)
        pt=trim.copy()
        disp=ease+folds
        for i,point in enumerate(trim):
            near,_,f,_=tree.find_nearest(point)
            if f is not None:
                a=faces[f]
                distances=np.sum((v[a]-np.array(near))**2,axis=1)
                wt=1./(distances+.04)
                pt[i]+=wt@disp[a]/wt.sum()
        facing=material(n+' · facings',spec['color'],.48)
        geometry(name+' · construction',coll,pt,t['indices'],facing)
    for mesh in coll.objects:
        mesh.location=((order%4-1.5)*(1.3 if top else .686),0,(1.5-order//4)*1.25-(1.25 if top else .72))
    return obj

def rack(gender,top,only):
    prefix='top' if top else 'bottom'
    new_scene(gender+' · '+prefix+' · Atelier 04')
    specs=[]
    for path in sorted(BASE.glob(prefix+'_*.json')):
        src=load(path)
        if int(gender=='M')!=src['spec']['gender']:continue
        if only and gender not in only and path.stem not in only:continue
        specs.append(src)
    if not specs:return
    objects=[press_one(src,i,top) for i,src in enumerate(specs)]
    bpy.context.view_layer.update()
    for obj in objects:bake(obj)
    if not only or gender in only:
        view_at((0,0,.44 if len(objects)<=12 else 0),4.2 if top else 3.4)
        bpy.ops.wm.save_as_mainfile(filepath=str(EDIT/('Wardrobe-'+gender+'-'+prefix+'.blend')),compress=True)

if __name__=='__main__':
    args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    if 'export' in args:
        for ob in bpy.data.objects:
            if 'pattern' in ob:bake(ob)
    else:
        for gender in 'FM':
            for top in (True,False):
                if not args or any(k==gender or k.startswith('top_' if top else 'bottom_') for k in args):
                    rack(gender,top,args)
