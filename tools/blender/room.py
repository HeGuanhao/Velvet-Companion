"""French doors, radiating muntins, full-length curtains and real parquet."""
from interior import *

WALL=4.82
L=3.85
WINDOWS=[-1.145,.754]
R=.814
SPRING=2.108

def parquet(m):
    group('01 · Chevron oak')
    tones=['c89669','a27454','c7996e','d4a378','997358','c99262','c99774','bb845a','d29d69']
    oak=[shader('Honey '+str(i),h,.437,noise=('dfb88a',(1.16,15.9,4.4),6.96),bump=.00162) for i,h in enumerate(tones)]
    cube('Shadow gap',(0,1,-.032),(8.45,10,.04),m['dark'])
    pitch=.572
    dy=.166
    for k in range(-7,8):
        tilt=-1 if k%2 else 1
        size=pitch-.0016
        rot=pi/4*tilt
        transform=Matrix.Rotation(-rot,3,'Z')
        pts=[tuple(transform @ Vector((x*size,y*(dy-.0015)+tilt*x*size,z)))
             for z in (-.014,.0) for x,y in [(-.5,-.5),(.5,-.5),(.5,.5),(-.5,.5)]]
        for j in range(-17,32):
            x=(k+.5)*pitch
            y=j*dy
            if abs(x)>(5.8+y)*.39+.55:continue
            ob=surf('V-cut',pts,[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],
                    rnd.choice(oak),(x,y,.001*rnd.uniform(-.39,.1)),smooth=False)
            ob.rotation_euler.z=rot
            bevel(ob,.00054,1)
def door(name,cx,m):
    y=WALL
    r=R
    h=SPRING
    bottom=.125
    def arch(x,y,r,h,tag,tone,thickness):
        pts=[(x+r*cos(pi*i/72),y,h+r*sin(pi*i/72)) for i in range(73)]
        rod(tag,pts,thickness,tone)
    # The inside reveal and arched spandrel completely surround the opening.
    def wrap(u,v):
        t=pi*(1.-u)
        return (cx+r*cos(t),y-.004,h+mix(r*sin(t),3.67-h,v))
    panel(name+' · spandrel',None,72,1,wrap,m['cream'])
    panel('Arched reveal',None,72,1,lambda u,v:(cx+r*cos(pi*u),y+.22*v,h+r*sin(pi*u)),m['cream'])
    for s in [-1,1]:
        cube('Casing',(cx+s*(r+.045),y-.043,1.082),(.106,.107,2.164),m['lip'],.008)
        cube('Jamb',(cx+s*(r-.051),y+.087,1.11),(.092,.224,2.066),m['rail'],.006)
        cube('Impost',(cx+s*(r+.04),y-.105,h),(.154,.119,.068),m['lip'],.007)
        for off,b in [(.087,.012),(.041,.021),(-.012,.009)]:
            join('Profile',(cx+s*(r+off),y-.102,.027),(cx+s*(r+off),y-.102,h),b,m['lip'])
    for off,b,d in [(.099,.015,.087),(.052,.058,.039),(.045,.025,.098),(-.008,.017,.077),(-.043,.05,-.09)]:
        arch(cx,y-d,r+off,h,'Fanlight',m['lip'],b)
    for i in range(1,6):
        a=i*pi/6
        join('Sunray',(cx+.225*cos(a),y+.125,h+.225*sin(a)),
             (cx+.74*cos(a),y+.125,h+.74*sin(a)),.013,m['rail'])
    for a in [.225,.245,.689]:
        arch(cx,y+.125,a,h,'Arc',m['rail'],.012)
    # Inward opening casement, latch and sill.
    for i in range(-1,2):
        cube('Meeting rail' if not i else 'Glazing bar',(cx+i*(r-.086)*.5,y+.114,(bottom+h)*.5),
             (.031 if i else .059,.053,h-bottom),m['rail'],.006)
    for i in range(5):
        z=mix(bottom,h,i/4)
        cube('Transom',(cx,y+.113,z),(1.54,.084,.027 if i%4 else .084),m['rail'],.005)
    for s in [-1,1]:
        join('Handle',(cx+s*.031,y+.021,.863),(cx+s*.031,y+.021,1.063),.008,m['gold'])
    cube('Plinth',(cx,y+.065,.053),(1.64,.22,.119),m['lip'],.004)
    cube('Sill',(cx,y-.01,.106),(1.886,.328,.056),m['marble'],.005)
    for z in [.895,.923]:
        cube('Paris balcony',(cx,y+.57,z),(1.82,.039,.025),m['dark'],.004)
    for j in range(13):
        x=cx+(j-6)*.142
        join('Iron',(x,y+.57,.06),(x,y+.57,.91),.006,m['dark'])
        if j%2==0:rod('Iron oval',[(x+.093*cos(a*pi/24),y+.57,.61+.237*sin(a*pi/24)) for a in range(48)],.004,m['dark'],closed=True,res=1)

def architecture(m):
    group('02 · Appartement')
    y=WALL
    for s in [-1,1]:
        x=WINDOWS[(s+1)//2]+s*R
        a=(s*L+x)/2
        w=abs(x-s*L)
        cube('Salon wall',(a,y+.086,1.812),(w,.172,3.63),m['cream'])
        cube('Return',(s*(L+.1),.53,1.82),(.2,8.82,3.64),m['cream'])
        # Paint a shallow shadow key between the base and cap. Wall rails
        # are constructed as stepped sections rather than painted borders.
        for z,h,d in [(.072,.144,.08),(.16,.032,.059),(.19,.021,.043),(.771,.035,.052),(.814,.065,.088),(.86,.022,.047)]:
            cube('Apron',(a,y-d*.42,z),(w,d,h),m['lip'],.005)
        size=(w-.22)/2
        for k in [-1,1]:
            x0=a+k*(size+.04)*.5
            for height,zc in [(.428,.469),(2.066,2.018)]:
                frame((x0,y-.025,zc),size-.053,height,.032,.041,m['lip'])
                frame((x0,y-.024,zc),size-.154,height-.10,.012,.028,m['lip'])
    cube('Pier',((WINDOWS[0]+WINDOWS[1])*.5,y+.083,1.829),(WINDOWS[1]-WINDOWS[0]-R*2,.166,3.66),m['cream'])
    cube('Ceiling',(0,1,3.56),(8.12,8.23,.12),m['lip'])
    for z,h,d in [(3.19,.018,.036),(3.23,.043,.08),(3.28,.044,.115),(3.34,.09,.17),(3.416,.08,.23),(3.476,.059,.3)]:
        cube('Cornice',(0,y-d*.5,z),(L*2,d,h),m['lip'],.006)
    for i,x in enumerate(WINDOWS):door('French door '+str(i),x,m)

def curtains(m):
    group('03 · Layered drapery')
    y=WALL-.21
    join('Rail',(-2.454,y,3.128),(2.054,y,3.128),.022,m['gold'])
    for s in [-1,1]:
        ball('Carved finial',(-.2+2.31*s,y,3.128),(.084,.047,.047),m['gold'])
    def drape(x,width,d,turn,sign,loose,tone):
        def cloth(u,v):
            a=u*TAU*turn+.23*sign+.23*sin(v*4.+u*3.7)
            h=1.-v
            amp=.046 if loose else .082
            centre=x+h*h*sign*(.073 if loose else .119)
            w=width*(1.+(.07 if loose else .244)*h+.12*exp(-28*v))
            xx=centre+(u-.5)*w+.009*sin(a+.71)*h+.012*sin(6*u+4*v)*h
            yy=d+amp*(sin(a)+.21*sin(2*a+.54)+.265*sin(.54*a-.84*v))
            yy+=.021*sin(3.7*v+sign*u)-.014*exp(-19*v)+amp*.43*h*sin(3.23*a+.7)
            zz=v*3.07+.016+.009*sin(a*.543)*h**3-.018*sin(pi*u)**2*h**6
            return (xx,yy,zz)
        samples=round(turn*27)
        panel('Silk' if loose else 'Taffeta',None,samples,65,cloth,tone)
        for u in (0,1):
            rod('Selvedge',[cloth(u,i/72) for i in range(73)],.0024,tone,res=1)
        for v in (.004,.018):
            rod('Bound hem',[cloth(i/samples,v) for i in range(samples+1)],.0019,tone,res=1)
        for k in range(int(turn)+1):
            p=cloth(k/int(turn),1)
            if not loose:
                rod('Ring',[(p[0],y+.043*sin(a*pi/16),3.115+.047*cos(a*pi/16)) for a in range(32)],.0037,m['gold'],closed=True,res=2)
    drape(-1.83,.759,y+.043,4.55,-1,True,m['gauze'])
    drape(-.589,1.026,y+.043,5.4,1,True,m['gauze'])
    drape(.32,.625,y+.04,3.17,-1,True,m['gauze'])
    drape(1.25,.769,y+.043,4.,1,True,m['gauze'])
    drape(-2.122,.592,y-.143,4.13,-1,False,m['linen'])
    drape(1.744,.604,y-.124,4.17,1,False,m['linen'])
    drape(-.223,.349,y-.079,2.24,-1,False,m['linen'])

def skyline():
    group('04 · Rooftops')
    stone=shader('Distant limestone','decbb1',.8,light=.6)
    trim=shader('Distant balustrade','fff3d6',.72,light=.44)
    shade=shader('Sky in glass','8094a2',.34,light=.36)
    zinc=shader('Zinc mansard','657683',.62,light=.32)
    brick=shader('Stacks','ac7860',.7,light=.35)
    for n in range(7):
        x=(n-3)*4.97+1.31
        z=rnd.uniform(.618,1.774)
        y=rnd.uniform(19.7,28.9)
        cube('Distant block',(x,y,z-5),(4.9,4,10),stone)
        cube('Distant cornice',(x,y-2,z),(5.11,.27,.162),trim)
        for j in range(3):
            z0=z-1.12-j*1.95
            cube('Floor rail',(x,y-2,z0-.73),(4.89,.32,.109),trim)
            for col in range(4):
                xx=x+(col-1.5)*1.19
                cube('Sash',(xx,y-2.018,z0),(.634,.046,1.27),shade)
                cube('Lintel',(xx,y-2.08,z0+.69),(.87,.21,.094),trim)
                for k in [-.27,0,.27]:
                    cube('Mullion',(xx+k,y-2.058,z0),(.044,.041,1.3),trim)
        roof=cube('Lead roof',(x,y-1.66,z+.563),(4.92,.18,1.53),zinc)
        roof.rotation_euler.x=-.47
        for i in [-1,0,1]:
            xx=x+i*1.52
            cube('Dormer',(xx,y-1.88,z+.58),(.74,.46,.74),trim)
            cube('Glazing',(xx,y-2.12,z+.55),(.54,.03,.62),shade)
            cube('Dormer cap',(xx,y-1.88,z+1),(.86,.62,.094),zinc)
        cube('Roof ridge',(x,y,z+1.198),(4.95,2.84,.09),zinc)
        cube('Chimney',(x+1.9,y-.41,z+1.16),(.47,.47,1.26),stone)
        for offset in range(-8,9):
            join('Zinc seam',(x+offset*.274,y-2.086,z-.067),(x+offset*.274,y-1.42,z+1.24),.011,trim)
        for k in range(3):disc('Pot',(x+1.72+.16*k,y-.41,z+1.89),.069,.263,brick,n=12)

    # Sunlit chestnut canopy beyond the balcony. One mesh per tone keeps
    # the out-of-focus branches inexpensive even at full print resolution.
    seed=Random(72)
    leaf=[shader('Spring foliage '+str(i),h,.86,light=.62) for i,h in enumerate(
      ['84985f','697351','a6b47d','97a46e','bcc381'])]
    stem=shader('Chestnut wood','75725e',.85,light=.49)
    verts=[[] for c in leaf]
    for x,y,z,size in [(-2.76,9.77,-.741,1.279),(-1.41,9.47,-.334,.91),(.36,10.65,-.876,1.49),
                       (1.988,9.36,-.46,1.182),(2.737,10.15,.18,.941)]:
        for i in range(21):
            theta=i*2.4
            a=seed.uniform(.1,1.15)*size
            mid=Vector((x+a*cos(theta),y+a*sin(theta),z+size*1.08-a*.53+seed.random()*.197))
            join('Twig',(x,y,z-1.42),mid,.012,stem)
            for j in range(510):
                code=seed.randrange(len(leaf))
                phi=seed.random()*TAU
                height=seed.uniform(-1.,1.)
                side=sqrt(max(0.,1.-height*height))
                p=mid+Vector((cos(phi)*side,sin(phi)*side,height))*(seed.random()**.404*size*.454)
                r=seed.uniform(.024,.063)
                f=Vector((sin(phi)*r,.55*r,-cos(phi)*r))
                c=Vector((cos(phi)*r*.73,-r*.632,sin(phi)*r*.727))
                verts[code].extend([tuple(p+f),tuple(p+c),tuple(p-f),tuple(p-c)])
    for a,mat in zip(verts,leaf):surf('Chestnut',a,[(i,i+1,i+2,i+3) for i in range(0,len(a),4)],mat,smooth=False)
