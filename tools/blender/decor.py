"""The atelier set dressing. All proportions here are in metres."""
from interior import *

def spow(x,p):
    return (1 if x>0 else -1)*abs(x)**p
def seat(m):
    group('05 · Curved settee')
    root=empty('Cipria',(-1.956,1.15,0),.417)
    velvet=m['rose']
    linen=m['pillow']
    copper=m['copper']
    braid=m['lining']
    def ring(p,w,d,r,mat,power=.44):
        x,y,z=p
        rod('Piping',[(x+w*spow(cos(t*pi/92),power),y+d*spow(sin(t*pi/92),power),z)
           for t in range(184)],r,mat,root,closed=True,res=2)
    for x in [-.649,.649]:
        for y in [-.279,.279]:
            join('Brass feet',(x*1.06,y*1.07,.012),(x,y,.231),.027,m['gold'],root)
            disc('Foot cap',(x*1.06,y*1.07,.013),.034,.026,copper,root)
    ball('Plinth',(0,0,.19),(.82,.411,.077),copper,root,.369,84)
    ball('Apron',(0,0,.246),(.892,.465,.133),velvet,root,.373,112)
    ring((0,0,.185),.856,.454,.0036,braid)
    ball('Seat cushion',(0,-.098,.368),(.755,.401,.097),velvet,root,.367,128)
    for z in [.32,.413]:ring((0,-.098,z),.743,.396,.00456,braid,.355)
    # A continuous channel-tufted shell returns into both arms. The seam
    # spacing is measured around the curved back, not across its projection.
    def shell(t,v,pad=0):
        a=(t-.5)*4.19
        x=.786*sin(a)
        y=-.045+.43*cos(a)
        h=.517+.445*ss((cos(a)+.594)/1.57)
        angle=TAU*v
        profile=spow(cos(angle),.52)
        z=.179+(h-.179)*(.5+.5*spow(sin(angle),.48))
        grooves=(.5+.5*cos(t*TAU*17))**7
        width=(.122+.023*ss((z-.45)/.4)-.024*grooves+pad)
        out=width*profile+.052*(z-.41)
        z-=.012*grooves*ss((z-.54)/.32)
        return (x+sin(a)*out,y+cos(a)*out,z)
    panel('Fluted shell',None,382,64,shell,velvet,root)
    for i in range(1,17):
        t=i/17
        rod('Welt',[shell(t,k/79,.001) for k in range(80)],.0028,braid,root)
    for s in [-1,1]:
        a=2.095*s
        at=(.786*sin(a),-.045+.43*cos(a),.36)
        cap=ball('Rolled arm',at,(.137,.128,.184),velvet,root,.622,64)
        cap.rotation_euler.z=-a
    for k,(x,y,z,size,tone,phi) in enumerate([(-.51,.02,.602,.238,linen,.18),(.439,.036,.611,.264,linen,-.32),(.232,-.061,.549,.171,m['blush'],.18)]):
        ob=empty('Feather cushion',(x,y,z),phi)
        ob.parent=root
        ob.rotation_euler.x=-.298
        ob.rotation_euler.y=phi*.64
        def pillow(u,v):
            a=TAU*u
            t=(v-.5)*pi
            reach=spow(cos(t),.44)
            dx=spow(cos(a),.57)
            dz=spow(sin(a),.57)
            corner=(abs(dx*dz)**3)
            h=1.+.26*corner
            fold=.14*sin(a*35+.55*t)*exp(-((abs(t)-.45)**2)/.022)
            return ((dx*reach*h)*size,size*.427*spow(sin(t),.76)*(1.+fold),(dz*reach*h)*size*.94)
        panel('Velvet pillow',None,116,48,pillow,tone,ob,True,True)
        rod('Knife edge',[pillow(i/146,.5) for i in range(146)],.0034,braid,ob,True,2)
    # A low occasional table and a stack of linen-bound albums.
    x,y=-1.641,.092
    p=empty('Pouf side table',(x,y,0))
    lathe('Fluted column',None,[(0,0),(.239,0),(.237,.05),(.166,.268),(.167,.34),(0,.34)],m['oak'],p,142,lambda u,v:.0036*cos(TAU*48*u))
    disc('Basement',(0,0,.017),.244,.021,m['gold'],p)
    disc('Marble top',(0,0,.349),.416,.041,m['marble'],p,.008,96)
    disc('Brass lip',(0,0,.324),.409,.018,m['gold'],p,.002,96)
    for i,tone in enumerate([m['dark'],m['blush']]):
        a=.064+i*.25
        for z in [.374,.409]:cube('Cover',(.06,.049,z+.038*i),(.275,.215,.005),tone,.003,p,a)
        cube('Hand-torn paper',(.06,.05,.391+.038*i),(.268,.206,.031),m['ivory'],.003,p,a)
    cup(m,p,(-.202,-.061,.37))

def cup(m,p,where):
    ob=empty('Porcelain',where)
    ob.parent=p
    disc('Saucer',(0,0,.004),.092,.008,m['ivory'],ob)
    ellipse('Gilt edge',(0,0,.009),.086,.086,.00122,m['gold'],ob)
    lathe('Café',None,[(0,.008),(.028,.009),(.034,.015),(.043,.039),(.047,.071),(.045,.076),
          (.043,.075),(.041,.071),(.033,.019),(0,.017)],m['ivory'],ob)
    disc('Coffee',(0,0,.068),.042,.002,m['dark'],ob)
    rod('Handle',[(.051+.021*cos(t*pi/24),0,.042+.019*sin(t*pi/24)) for t in range(48)],.004,m['ivory'],ob,True)

def vase(m,p,z):
    lathe('Celadon', (0,0,z),[(0,0),(.086,0),(.093,.017),(.128,.13),(.121,.23),(.069,.27),
       (.043,.315),(.048,.34),(.039,.34),(.035,.306),(.055,.244),(.038,.21),(0,.2)],m['ivory'],p,120,lambda u,v:.00206*cos(TAU*30*u))
    ellipse('Glaze',(0,0,z+.314),.044,.044,.002,m['gold'],p)
    petals=[m['blush'],m['pillow'],m['ivory'],m['rose']]
    for k in range(17):
        r=.32*rnd.random()**.55
        a=k*2.4
        h=rnd.uniform(.716,.983)-r*.817
        def stem(t):return (r*cos(a)*t**1.39,r*sin(a)*t**1.47,z+.28+(h-.28)*t)
        rod('Spring stem',[stem(t/18) for t in range(19)],.0036,m['sage'],p,res=1)
        for i in range(4):
            t=.24+.177*i
            direction=a+2.4*i
            base=Vector(stem(t))
            forward=Vector((cos(direction),sin(direction),rnd.uniform(.19,.86)))*rnd.uniform(.112,.19)
            across=Vector((-sin(direction),cos(direction),.11))*.041
            def leaf(u,v):
                dy=u*2.-1.
                return tuple(base+forward*v+across*(dy*sin(v*pi)**.84)+Vector((0,0,.044*sin(pi*v)+.013*abs(dy))))
            panel('Magnolia leaf',None,4,13,leaf,m['sage'] if i%3 else m['olive'],p)
        if k%5:
            flower=empty('Ranunculus',stem(1),a)
            flower.parent=p
            flower.rotation_euler.y=r*3.3
            shade=petals[k%4]
            for j in range(15):
                beta=2.39*j
                radius=(.022+.028*j/15)*rnd.uniform(.891,1.096)
                def petal(u,v):
                    theta=beta+(u-.5)*1.95
                    reach=radius*(.12+sin(v*2.03))
                    return (reach*cos(theta),reach*sin(theta),.049*v-.019*abs(u-.5)**2-.019*j/15)
                panel('Petal',None,8,7,petal,shade,flower)

def console(m):
    group('06 · Console')
    p=empty('Left credenza',(-2.84,3.436,0),.068)
    for x in [-.381,.381]:
        for y in [-.226,.226]:
            join('Saber',(x,y,.02),(x*.81,y*.8,.911),.021,m['gold'],p)
    cube('Pale oak',(0,0,.745),(.876,.525,.223),m['oak'],.034,p)
    cube('Inlay',(0,-.264,.739),(.816,.015,.156),m['box'],.003,p)
    for x in [-.191,.191]:ball('Brass pull',(x,-.284,.739),(.019,.015,.017),m['gold'],p)
    cube('Marble',(0,0,.905),(.99,.61,.068),m['marble'],.027,p)
    vase(m,p,.94)
    # Sculptural wall light and a brass framed mirror.
    for x in [-2.749,2.412]:
        join('Bracket',(x,4.679,1.86),(x,4.45,1.86),.012,m['copper'])
        join('Backplate',(x,4.794,1.86),(x,4.681,1.86),.067,m['gold'])
        join('Stem',(x,4.44,1.529),(x,4.44,2.16),.014,m['gold'])
        for s in [-1,1]:
            ball('Light',(x,4.44,1.86+s*.325),(.101,.101,.142),m['pearl'])
    parent=empty('Oval', (3.04,4.04,1.49),-.27)
    mirror=disc('Speculum',(0,0,0),.525,.065,m['glass'],parent)
    mirror.rotation_euler.x=pi/2
    mirror.scale.y=1.864
    for r,depth,x in [(.529,.022,.0),(.569,.014,.0),(.493,.006,-.033)]:
        rod('Frame',[(r*cos(i*pi/56),x,1.864*r*sin(i*pi/56)) for i in range(112)],depth,m['gold'],parent,True)

def rack(m):
    group('07 · Silk rail')
    p=empty('Costumes',(1.948,2.154,0),-.534)
    for s in [-1,1]:
        disc('Foot',(s*.707,0,.034),.192,.064,m['marble'],p)
        disc('Stud',(s*.707,0,.074),.057,.043,m['gold'],p)
        join('Rail',(s*.707,0,.067),(s*.707,0,2.067),.021,m['gold'],p)
        ball('Finial',(s*.707,0,2.086),(.037,.037,.037),m['gold'],p)
    join('Crossbar',(-.729,0,2.04),(.729,0,2.04),.019,m['gold'],p)
    for z,r in [(.328,.015),(.841,.008)]:join('Rail',(-.707,0,z),(.707,0,z),r,m['gold'],p)
    palette=[m['pillow'],m['linen'],m['blush'],m['rose'],m['cream'],m['dark'],m['pillow']]
    for i in range(7):
        tone=palette[i]
        hook=empty('Dress',(-.415+.146*i,0,2.033),1.268+rnd.uniform(-.139,.179))
        hook.parent=p
        rod('Hook',[(.033*cos(k*.14),0,.031*sin(k*.14)-.006) for k in range(32)]+[(0,0,-.087)],.0033,m['gold'],hook)
        rod('Wood hanger',[(-.225,0,-.169),(-.212,0,-.133),(-.056,0,-.086),(0,0,-.08),(.056,0,-.086),(.212,0,-.133),(.225,0,-.169)],.012,m['oak'],hook)
        length=[1.29,.83,1.1,.91,1.24,1.17,.97][i]
        def cut(u,t):
            angle=u*TAU
            breadth=.183+.036*exp(-((t-.128)/.076)**2)-.038*exp(-((t-.348)/.14)**2)+.114*t**2
            wide=.399+.601*ss(t/.084)
            folds=.016*sin(11*angle+.37*t)+.007*cos(19*angle+t*2.7)
            x=cos(angle)*breadth*wide
            y=sin(angle)*(.039+.013*t+folds)+.018*sin(3*angle+5*t)*t
            z=-.089-.066*abs(cos(angle))*wide-t*length+.037*sin(angle*3+1.22)*t**5
            return (x,y,z)
        panel('Dress',None,92,42,cut,tone,hook,True,True)
        rod('Hem',[cut(k/96.,1.) for k in range(96)],.0031,tone,hook,True,2)
        for s in [-1,1]:
            def sleeve(u,t):
                angle=u*TAU
                return (s*(.153+.112*t)+.063*cos(angle),(.054-.026*t)*sin(angle)+.027*s*t,
                        -.154-.521*t+.041*cos(angle)*s)
            panel('Sleeve',None,24,19,sleeve,tone,hook,True,True)
    for k,(x,y,z,r,h,tone) in enumerate([(-.431,-.17,0,.281,.249,m['box']),(-.446,-.15,.247,.249,.224,m['pillow']),(.137,-.189,0,.319,.317,m['blush'])]):
        disc('Hatbox',(x,y,z+h/2),r,h,tone,p)
        disc('Lid',(x,y,z+h-.004),r+.01,.051,tone,p)
        ellipse('Edge',(x,y,z+h-.031),r+.011,r+.011,.002,m['gold'],p)
        cube('Clasp',(x,y-r-.007,z+h-.071),(.09,.003,.047),m['gold'],.001,p)

def furniture(m):
    seat(m)
    console(m)
    rack(m)
