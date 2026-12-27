from atelier import *
def fabrics():
    mat('01  |  Cotton · Sky','a4c0e1',.74,pattern='stripe',thread='3f659f')
    mat('02  |  Cotton · Bias','abc7e6',.72,pattern='stripe',thread='496e9d')
    mat('03  |  Edge binding','94b1d4',.79,pattern='plain')
    mat('04  |  Button thread','e3edff',.64,pattern='plain')
    mat('05  |  Seam shade','516883',.88)
    mat('06  |  Silk · Midnight','222331',.48,.03,pattern='silk')
    mat('07  |  Brushed platinum','d5dce6',.25,.77)
    mat('08  |  Mother of pearl','ecf4fd',.25,.11)
    mat('09  |  Button bore','303948',.7)
    mat('10  |  Night piping','10111e',.53)
    mat('11  |  Blue topstitch','c2d7ed',.73)
    mat('12  |  Deep sea','4e74a1',.63)
fabrics()
cotton,bias,binding,lace,shade,silk,silver,pearl,bore,jet,sew,indigo=list(mats.keys())[:12]
# A half pattern follows the waist, opens at the underarm and runs to a cut-on shoulder.
# All positions, including tie & button stand, use the same fitted surface.
lower=[(900,171,147,-143,9),(935,170,148,-136,11),(980,165,150,-118,14),(1045,157,152,-101,17),(1100,154,151,-91,20),(1150,161,154,-90,21),(1200,180,160,-96,19),(1238,193,163,-101,14)]
upper=[(1238,193,163,-101,14,0),(1270,198,166,-105,15,65),(1320,198,160,-107,13,90),(1360,198,145,-105,11,92),(1400,200,116,-92,10,82),(1435,205,96,-82,10,54),(1456,214,85,-73,11,0),(1498,222,78,-54,11,0)]
frontTop=[(0,1395,119),(10,1416,103),(27,1452,83),(39,1466,77),(58,1477,63),(72,1486,42),(78,1490,16)]
backTop=[(0,1498,-37),(26,1498,-37),(50,1497,-31),(69,1494,-15),(78,1490,16)]
def top(x,f=1):
    x=abs(x)
    if x<=78:return interp(frontTop if f>0 else backTop,x)
    u=(x-78)/136
    return np.array([1490-22*u-12*u**1.3,16-5*u-5*sin(pi*u)])
def waist(p):
    x,y,z=p;ax=abs(x)
    low=ss(995,1178,y);high=ss(1090,1260,y);mid=ss(1260,1372,y)
    a={'Hips':1-low,'Spine':low*(1-high),'Spine1':low*high*(1-mid),'Spine2':low*high*mid}
    side='Left' if x>0 else 'Right'
    arm=ss(118,259,ax)*ss(1170,1390,y)
    arm*=.42+.58*ss(1280,1436,y)
    shoulder=.52*ss(39,193,ax)*ss(1175,1424,y)
    collar=.31*ss(1415,1510,y)*(1-ss(48,99,ax))
    a=mixweights(a,{'Neck':1},collar)
    a=mixweights(a,{side+'Shoulder':1},shoulder)
    return mixweights(a,{side+'Arm':1},arm*.76)
def lowhem(u,f=1):
    return (919 if f>0 else 912)+22*abs(u)**3.6+(3.3 if f>0 else -1.8)*sin(u*2.14)*sin(pi*u)**2+(0 if f>0 else 7*abs(u)**3.6)
def bodice(u,t,f=1):
    s=1 if u>=0 else -1;q=abs(u)
    h=lowhem(u,f);ax=214*q
    high,zlim=top(ax,f)
    y=lerp(h,1238,t/.57) if t<=.57 else lerp(1238,high,(t-.57)/.43)
    r=ss(1238,1456,y) # shoulder roll
    theta=q*pi*.5
    wide=ss(1205,1475,y)
    cap=ss(.57,1,t)
    if y<=1238:
        width,front,back,side=interp(lower,y);depth=0
    else:
        width,front,back,side,depth=interp(upper,y)
    span=lerp(q*(1+.25*(1-q**4)),q,wide)
    x=lerp(span*width,ax,ss(.85,1,t))
    ratio=clamp(x/width)
    height=(front-side if f>0 else side-back)
    power=2.2+.37*ss(1163,1290,y)
    curve=clamp((y-1238)/218)
    limb=pow(max(0,sin(pi*curve)),.51)*(87+5*sin(pi*curve+.5))*(1.04 if f>0 else .95)
    z=side+f*sqrt(max(0,height**2*(1-ratio**power)+limb**2*ratio**power))
    z+=f*ss(1180,1300,y)*(1-ss(1300,1430,y))*bell((q-.48)/.28)*4.
    z+=f*ss(1350,1430,y)*ss(.94,.56,q)*ss(.035,.26,q)*(11 if f>0 else 13)
    dt=high-y
    roll=sqrt(max(0,1-clamp(1-dt/32.)**2))
    z=lerp(zlim,z,roll)
    # Ease at back yoke, diagonals at side seam and hem. Folds fade before the placket.
    avoid=ss(.022,.22,q)*(1-ss(.89,1,q))*(1-ss(.861,1,t))
    fold=0.
    if f>0:
        for q0,y0,slope,wid,span0,val in [(.76,1176,170,15,.188,4.7),(.63,1110,135,12,.204,3.4),(.81,1061,-107,12,.18,2.8),(.48,1003,95,10,.16,3.3),(.74,960,84,11,.21,4.8),(.82,1286,180,9,.12,5.3)]:
            d=(y-y0-slope*(q-q0)-s*11-35*(q-q0)**2)/wid
            fold+=val*bell((q-q0)/span0)*(bell(d)-.65*bell(d-1.38))*.78
        d=(x-(76+10*s+12*ss(945,1185,y)))/14
        fold+=3.25*(bell(d)-.7*bell(d+1.38))*bell((y-1038)/138)
        fold+=4.4*(bell((x-142+12*ss(1180,1310,y))/12)-.80*bell((x-126)/15))*bell((y-1216)/161)
        fold+=2.6*bell((x-45+.014*(y-1018))/11)*bell((y-1061)/114)
    else:
        crease=(x-55-.059*(y-1130))/12
        fold+=5.5*(bell(crease)-.6*bell(crease+1.44))*bell((y-1130)/196)
        fold+=5.2*(bell((x-115+.041*(y-1205))/19)-.46*bell((x-86)/12))*bell((y-1150)/225)
        for q0,y0,slope,wid,span0,val in [(.68,1250,77,14,.25,4.5),(.66,1068,160,15,.28,4.2),(.81,976,99,14,.23,5.5)]:
            d=(y-y0-slope*(q-q0)-s*14)/wid
            fold+=val*bell((q-q0)/span0)*(bell(d)-.79*bell(d+1.44))
    fold+=3.15*bell((x-134+.081*(y-1224))/16)*bell((y-1345)/146)
    fold*=avoid
    # A stitched armhole compresses fabric only immediately around its join.
    armseam=ss(.555,.63,t)*bell((q-.977)/.021)
    hemseam=bell((y-h-8)/2.65)
    pocket=0.
    if f>0:
        if s>0:
            pocket=ss(48,55,x)*(1-ss(136,144,x))*ss(1221+14*abs((x-95)/44),1233+14*abs((x-95)/44),y)*(1-ss(1328,1334,y))
        press=.58*bell((x-15.)/2.8)
        fold-=press
    fold-=1.2*armseam+.58*hemseam
    z+=f*fold
    p=v(s*x,y,z)
    # Pattern space in mm. Preserve the warp all the way to the shoulder.
    grain=s*(q*227.85+(1-ss(.38,1,q))*(x-q*227.85)*.60+.265*fold)
    ao=1-.14*armseam-.10*hemseam-.16*pocket-.085*max(0,-fold/4)
    ao-=.14*ss(.82,1,q)*bell((y-1230)/115)
    if f>0:
        ao-=.14*bell((x-14)/6)-.002
        ao-=.28*ss(1060,1105,y)*ss(1478,1423,y)*bell((s*x+9)/26)
        ao-=.20*ss(1380,1454,y)*ss(115,68,x)
        ao-=.14*bell((y-(1395+1.58*(x-66)))/12.)*ss(55,68,x)*ss(117,77,x)
        ao-=.12*bell((x-138)/4)*ss(1220,1246,y)*ss(1335,1322,y)
    return p,(grain/10.85,(y-918)/10.85),waist(p),clamp(ao,.38,1.03)
def front(x,y,f=1):
    s=math.copysign(1,x);q=abs(x)
    w=interp(lower if y<=1238 else upper,y)[0]
    u=lerp(2/pi*asin(min(q/w,.999)),q/w,ss(1205,1456,y))
    for k in range(4):
        h=lowhem(s*u,f);high=top(214*u,f)[0]
        t=.57*(y-h)/(1238-h) if y<=1238 else .57+.43*(y-1238)/(high-1238)
        t=clamp(t)
        p,uv,we,ao=bodice(s*u,t,f)
        if abs(abs(p[0])-q)<.015:break
        u=clamp(u+(q-abs(p[0]))/max(55,w*lerp(1.57*cos(pi*.5*u),1.,ss(1205,1456,y))))
    return p,uv,we,ao
def chest(x,y,d=0,f=1):
    p,uv,w,ao=front(x,y,f)
    return v(x,y,p[2]+d*f),uv,w
def bodies():
    for f in [1,-1]:
        name='前片  ·  Body front' if f>0 else '后片  ·  Body back'
        panel(name,panels,cotton,84,100,lambda i,j:bodice(i*2-1,j,f),flip=f<0,sub=1)
A0=rest('LeftArm');A1=rest('LeftForeArm');A2=rest('LeftHand')
d0=unit(A1-A0);d1=unit(A2-A1)
y0=unit(np.cross([0,0,1],d0));y1=unit(np.cross([0,0,1],d1));z0=np.cross(d0,y0);z1=np.cross(d1,y1)
L0=np.linalg.norm(A1-A0);L1=np.linalg.norm(A2-A1);wrist=L0+L1-3
def hole(a,s):
    f=1 if sin(a)>=0 else -1
    t=.5+.5*cos(a)
    p,uv,w,ao=bodice(s,.57+.43*t,f)
    return p,w
def armw(p,d,s):
    side='Left' if s>0 else 'Right'
    ft=ss(174,312,d+.23*(p[2]-29)*bell((d-L0)/90))
    hand=.21*ss(wrist-31,wrist+6,d)
    return {side+'Arm':1-ft,side+'ForeArm':ft-hand,side+'Hand':hand}
def armPoint(a,d,s,cuff=False):
    # normal to the arm, with a parallel transported frame across the elbow
    k=ss(147,338,d)
    basept=lerp(A0+d*d0,A1+(d-L0)*d1,k)
    cross=unit(lerp(y0,y1,k));tangent=unit(lerp(d0,d1,k))
    dep=unit(np.cross(tangent,cross))
    rx,rz,shift,fw=interp([(0,70,80,0,0),(72,56,68,1,0),(126,54,62,-1,1),(155,53,60,-1,3),(203,52,61,-1,8),(243,51,58,-1,10),(280,50,55,-1,8),(314,48,53,-3,4),(349,46,48,-3,1),(398,42,44,-3,0),(435,40,42,-3,-1),(449,39,40,-3,-1),(463,35.5,38,-3,-1),(510,32,35,-2,-1)],d)
    u=cos(a);h=sin(a)
    fold=0.
    for center,amp,slope,bend,phase,width,aw in [(190,3.8,25,22,1.98,11,1.36),(218,5.9,-33,18,1.24,11,1.52),(249,5.3,44,8,1.58,12,1.74),(275,3.7,33,-12,1.79,12,1.62),(299,3.0,11,18,2.46,10,1.36),(398,2.8,32,-10,1.37,11,1.16),(429,5.5,-21,3,1.71,11,1.45),(442,3.7,18,1,-.52,9,1.96),(173,3.3,18,-16,-1.64,10,1.6)]:
        off=a-phase-.08*s
        r=(d-center-slope*sin(off)-bend*(1-cos(off))-s*3)/width
        fold+=amp*bell(2*sin(.5*off)/(.71*aw))*(bell(r)-.64*bell(r-1.39))*.73
    for x0 in [-2.68,-1.39,.43,1.93,2.71]:
        z=(2*sin((a-x0+.0039*(d-415))*.5))/.16
        fold+=3.6*(bell(z)-.9*bell(z-1.34))*bell((d-424)/57)
    seam=bell(2*sin((a-pi)/2)/.077)
    fold*=ss(wrist-43,wrist-61,d)
    if cuff:
        rx=33+2.8*ss(wrist,wrist-49,d)
        rz=35.3+2.6*ss(wrist,wrist-49,d)
        fold=0;seam=0
    p=basept+cross*(shift+(rx+fold)*u)+dep*(fw+(rz+fold)*h)
    p[0]*=s
    return p,armw(p,d,s),clamp(.995-.075*max(0,-fold/5)-.14*seam,.56,1)
def sleeve(s,a,t):
    # from the actual matching armhole out to a set-in, eased sleeve
    merge=.362
    d=151+(wrist-43-151)*(t-merge)/(1-merge)
    if t>=merge:
        p,w,ao=armPoint(a,d,s)
    else:
        q=t/merge
        h,wh=hole(a,s)
        k=ss(0,1,q)
        shift=np.dot(h*v(s,1,1)-A0,d0)
        dist=lerp(shift,151,q)
        d=dist
        p,w,ao=armPoint(a,d,s)
        b=ss(-.92,.7,cos(a))
        f=lerp(ss(-.1,1,q),ss(-.15,.683,q),b)
        nh=h+d0*v(s,1,1)*(dist-shift)
        p=lerp(nh,p,f*ss(-.02,.13,q))
        amp=sin(pi*q)*(.53+.47*b)*ss(-.85,.02,cos(a))
        p+=v(s*2.4,6.9+4.8*cos(a),3.5*sin(a))*amp
        w=mixweights(wh,w,ss(.08,.91,q))
        ao*=1-.095*bell((q-.047)/.046)-.17*ss(-.25,-1,cos(a))*ss(.51,0,q)
    return p,(a/(2*pi)*32,d/10.85),w,ao
def sleeves():
    for s,name in [(1,'L'),(-1,'R')]:
        panel(name+'    袖片  ·  Set-in sleeve',panels,cotton,52,86,lambda u,t:sleeve(s,(2*u-1)*pi,t),flip=s<0,sub=1)
        def band(u,t):
            a=(2*u-1)*pi
            d=lerp(wrist-50,wrist+1,t)
            p,w,ao=armPoint(a,d,s,True)
            return p,((d-wrist)/10.85,a*3.34),w,.965-.10*bell((t-.08)/.04)-.11*bell((t-.91)/.04)
        panel(name+'    袖口  ·  Barrel cuff',cuffs,bias,50,14,band,flip=s<0,sub=1,solid=1.32,bevel=.36)
def make():
    bodies();sleeves()
    from notions import trim
    trim()
    from finishing import finish
    finish()
