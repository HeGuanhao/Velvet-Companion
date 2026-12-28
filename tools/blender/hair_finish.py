"""Finishing combs. Keep each pass independent of the main section seeds."""
from math import pi, sin, cos, exp
import numpy as np
from salon import Salon, path, ramp, sample


def edge_hairs(banks, key, g):
    """Fade the root bed into curved vellus hairs at the edge of the forehead.
    These start in the dynamic fringeRoots region. Higher control points turn
    back into the part, with the longer strands resting on the forehead.
    """
    male = key[0]=='M'
    j = g.j
    if not male:
        # The small peak is shared by the two banks. Stagger its supports
        # laterally before thinning the tip so the hairline has no hard teeth.
        for section in ('Hairline · peak','Hairline','Part · roots','Part · transition'):
            for guide in banks.get(section,()):
                p = np.asarray(guide['points'])
                x,y,z = p[0]
                if abs(x)>48. or z<-16 or y>54.: continue
                w = ramp(48.,20.,abs(x))
                spread = (j(1.2) + .49*sin(1.2*x))*w
                lift = w*(j(.69) + (1.3 if section=='Hairline · peak' else .54))
                f = ramp(19.,0.,p[:,1]-y)
                p[:,0] += f*spread
                p[:,1] += f*lift
                guide['points'] = p.tolist()
                if section=='Hairline · peak':
                    guide['finish']='baby'
                    guide['radius']*=.67
    g.part('Hairline · brushed edge')
    for side in (-1,1):
        for u in sample(85,j,.44):
            x = 47.*u
            y = (46.6 if male else 47.2)-.011*max(0.,x-24.)**2
            y -= (5.8 if male else 3.6)*exp(-(x/9.4)**2)
            y -= 3.8 + j(2.3) + .95*sin(.64*x+side) + .58*sin(.31*x)
            if key=='M07': y-=1.8
            arc = side*(6.8 + 2.4*sin(x*.68)+j(2.6))
            if x<12:
                arc *= .59
            bend = 1.83*cos(x*.34)+j(1.2)
            t = np.linspace(0.,1.,7)
            q = np.column_stack((x*side+arc*t+side*bend*np.sin(pi*t),
                y+(15.8+j(4.3))*t, 8.2+3.8*t-1.9*t*t))
            q[:,2] -= .0074*q[:,0]**2
            g.add(q,.26+j(.13),1,'baby',1.26+j(.19))
        if not male:
            for u in sample(44,j):
                x=side*u*41.
                y=45.7-1.9*exp(-(x/8.)**2)-.006*max(0.,abs(x)-20.)**2+j(1.09)
                t=np.linspace(0.,1.,8)
                base=x+np.tanh(x/11.)*t*(8.+j(3.))+np.sin(t*pi)*j(1.5)
                p=np.column_stack((base, y+19.*t, 8.+6.7*np.sin(t*pi*.78)-.0069*base*base))
                g.add(p,1.18,3,'lining',.75,.86,2.7)
    if not male:
        for u in sample(18,j):
            x=16.*u-8.
            t=np.linspace(0.,1.,7)
            p=np.column_stack((x+np.sin(t*2.4)*(j(1.6)+.32*x),
               44.+abs(x)*.13+j(1.05)+t*20.,8.3+4.6*np.sin(pi*t)))
            g.add(p,.91,3,'fringe',.87,.93,2.4)


def break_part(key, g):
    # A few fine C-shaped escape hairs follow the bank, clear of the iris.
    offset = {'M02':1.4,'M04':1.,'M09':23.,'F05':-10.,'F07':5.,'F08':-16.,'F09':-15.}[key]
    j = g.j
    g.part('Front · parting wisps')
    for s in (-1,1):
        for i,u in enumerate(sample(11,j,.3)):
            t = np.linspace(0.,1.,9)
            width = 4.2 + 18.6*u
            if key=='M02':
                # Keep the centre translucent right down to the brow.
                width = 2.4+11.5*u
                end = 15.-10.*u + j(5.4)
            else:
                # Sweep stray hairs out onto the temple instead of letting
                # them hang vertically in the open part.
                x = (s*6.5 if key=='M04' else offset*.39) + s*(1.8+18.*u)
                reach = s*(14.6+3.*sin(13*u)+j(2.45))
                drop = 10.9 + 5.6*u + j(3.4)
                q = np.column_stack((x+reach*(.16*t+.84*t*t) - s*1.41*np.sin(2*pi*t),
                    54.+j(1.9)-drop*t+1.54*np.sin(2*pi*t),
                    9.+3.*np.sin(t*pi)))
                q[:,2] -= .0065*q[:,0]**2
                g.add(q,.21+j(.072),1,'baby',1.14)
                continue
            sweep = sin(u*12.+s)
            q=np.column_stack((
                offset+s*((width+1.2*sweep)*np.sin(t*pi*.65)+1.08*np.sin(4.42*t)+j(.98)),
                69.+7.*np.sin(pi*t)-(69.-end)*t**1.47,
                3.+16.3*np.sin(pi*t*.78)))
            q[:,2]-=.0068*q[:,0]**2
            q[:,2]+=j(1.47)
            g.add(q,.26+j(.088),2,'loose',1.23,.84,2.3)


def ear_sweep(key, g):
    """A dense seat above the ear and a fine point just ahead of the tragus.
    The tips share the moving temple pin with the supporting sideburn.
    """
    male = key[0]=='M'
    if not male and key not in ('F03','F05','F07','F09','F10'): return
    j = g.j
    for s in (-1,1):
        if key=='F09' and s>0:continue
        slot = 1 if s<0 else 2
        if key=='F03':
            g.part('Nape · high tail return')
            for u in sample(19,j):
                a=sin(13.*u+s*.57)
                p=np.array([(56,-35,-123),(52,-49,-132),(48,-61,-139),
                       (44,-71,-141),(39,-82,-138),(34,-89,-129)],float)
                p[:,0]+=(u-.5)*17.+1.9*a
                p[:,0]*=s
                p[-2:,2]+=j(2.)
                p[-1,1]+=j(5.4)
                g.add(p,.36+j(.089),2,'baby' if u>.27 else 'loose',1.14,.7,3.6,0,anchor=-1.)
        if male:
            g.part('Temple · tapered fall')
            bank=[
                [(60,54,-18),(72,44,-25),(75,29,-31),(74,16,-41),(73,6,-51),(72,-6,-58),(71,-15,-64)],
                [(65,57,-33),(76,48,-42),(80,30,-48),(78,16,-54),(76,1,-58),(74,-16,-65),(72,-31,-71)],
                [(70,58,-54),(79,44,-61),(82,29,-67),(81,13,-66),(78,0,-68),(76,-14,-70),(73,-31,-71)],
                [(71,61,-72),(81,47,-82),(84,29,-86),(81,16,-84),(79,7,-81),(76,-6,-77),(73,-20,-74)]]
            def taper(p,u,side,i):
                f = np.linspace(0.,1.,len(p))
                p[:,2]+=np.sin(np.pi*f)*(2.4*sin(18*u)+j(.94))
                p[-1,1] += j(2.7)
                if key in ('M05','M06','M07','M10'):
                    p[:,0]-=side*np.array([2.,5.,6.,4.,1.6,1.,.5])
                    p[:3,2]+=np.array([12.,10.,5.])
            g.fill(bank,s,25,1.36,4,'temple',.87,groove=.78,trim=2.4,edit=taper,anchor=slot)
        else:
            # Ear-framing hairs have a different drape from the long cheek
            # pieces. Sweep under the upper curl, with a softer S by the jaw.
            g.part('Temple · loose tuck')
            bank=[
              [(57,49,-15),(70,34,-23),(76,17,-36),(75,1,-46),(73,-12,-53),(72,-27,-54),(69,-40,-48),(65,-47,-41)],
              [(61,48,-21),(72,31,-32),(77,12,-44),(77,-3,-51),(74,-17,-55),(72,-31,-53),(69,-45,-43),(64,-53,-34)],
              [(61,46,-27),(72,28,-39),(76,15,-47),(76,1,-52),(74,-12,-59),(71,-26,-57),(70,-32,-54),(68,-38,-52)]]
            for i,u in enumerate(sample(17,j)):
                p=path(bank,u,s)
                p[3:,2]+=np.array([.3,.7,1.,1.1,1.7])*j(2.6)
                p[4:,1]+=np.array([.2,.5,.81,1.])*j(5.6)
                g.add(p,.51+j(.16),3,'fringe' if i%3==1 else 'loose',1.,.88,3.5,0,anchor=slot)


def nape_shape(banks, key):
    if key[0]!='M' or key=='M10':return
    for area in ('Occipital · surface','Occipital · shadow','Nape · taper'):
        for a in banks.get(area,()):
            p=np.asarray(a['points'])
            x,y,z=p.T
            weight=ramp(29.,-51.,y)*ramp(-106.,-162.,z)
            # Ease over the occipital bone. The last 40 mm must still
            # cover the round centre of the neck, even at zero volume.
            z+=weight*(2.7-5.6*ramp(-33.,-86.,y))*ramp(58.,30.,abs(x))
            if key=='M08':
                y+=3.7*ramp(17.,4.,abs(x))*ramp(-101.,-111.,y)
            a['points']=p.tolist()


def crown_fall(key,g):
    """Short outer locks combed from the whorl, over the long support layer."""
    if key[0]!='M' or key=='M10':return
    from mens import back
    num=int(key[1:])
    movement={1:.86,2:.46,3:.77,4:.53,5:.32,6:.36,7:.51,8:1.22,9:.62,11:1.3}[num]
    fade=num in (5,6,7)
    g.part('Occipital · turning layers')
    j=g.j
    for s in (-1,1):
        for i,u in enumerate(sample(43,j)):
            a=5.1*pi*u+.51*s+.65*sin(4.*u)
            q=path(back,u,s)[:8]
            if fade:
                q[:,0]*=.92
                q[:,1]-=9.
                q[:,2]+=10.
            t=np.linspace(0.,1.,len(q))
            # A tapered arc follows the skull. Its tip returns against the
            # next section instead of protruding from the silhouette.
            f=np.sin(t*pi)**1.33
            c=np.cos(8.1*t+a+.22*s)
            lift=(6.1+movement*(3.8*cos(2.05*a)+3.6*c)+j(1.2))*f
            sway=(np.sin(9.5*t+a)*8.7+np.sin(5.7*t+.27*a)*5.7)*movement*f
            # Keep the lateral crest on the parietal ridge even at the
            # highest setting for loose curls. Let the rear turn more.
            follow=.84-.67*ramp(.49,.89,u)
            q[:,0]+=s*(u*lift+(.98-.55*u)*sway)*follow
            q[:,2]+=(u-1.)*lift+u*sway
            q[:,1]+=(.67*lift*ramp(17.,99.,q[:,1])+.46*sway)*follow
            q[4:,1]+=np.array([1.,6.,14.,27.])*(.81+.47*cos(a)+j(.42))
            q[-1,2]-=6.+5.9*movement*sin(a)
            q[-1,0]+=s*(1.7+3.6*cos(a))
            g.add(q,1.43+j(.52),4,'fringe',1.13+j(.17),.87,5.7,int(i%3==0))
            if i%3==1:
                q[:,2]-=f*(4.4+1.3*movement)
                q[:,0]+=s*(u*3.1+c*2.6)*f*follow
                g.add(q,.32,3,'loose',1.13,.82,4.4,1)


def tie_sweep(banks,key,g):
    """Carry loose side hair in an arc over the ear into the half-up ribbon."""
    if key not in ('F03','F05','F07','F10'):return
    half=key=='F10'
    for area,guides in banks.items():
        if not area.startswith(('Train','Lengths','Drape','Part · bed','Temples · smooth')):continue
        for guide in guides:
            p=np.asarray(guide['points'])
            x,y,z=p.T
            # Sink the top of the free layer under the binding. The tips
            # near the shoulders and the patches behind the ear are free.
            back=ramp(-5.,-49.,z)*ramp(-220.,-165.,z)
            blend=ramp(-60. if half else -15.,8. if half else 32.,y)*ramp(81.,56.,y)
            turn=back*blend*ramp(46.,73.,abs(x))
            x*=1.-(.18 if half else .093)*turn
            z-=turn*(13. if half else 6.)
            guide['points']=p.tolist()
    if not half:return
    # A swept section can leave a hole just outside the brow in 3/4 view
    # when the longer cheek layers lift. Run a fine lining beneath both.
    g.part('Temple · half-up foundation')
    inner=[
      [(35,59,-12),(51,51,-10),(57,40,-10),(60,25,-9),(64,7,-12),(62,-15,-17),(59,-27,-21)],
      [(45,55,-15),(56,47,-13),(64,36,-13),(69,22,-15),(71,2,-17),(70,-18,-19),(68,-42,-21)],
      [(53,54,-22),(63,42,-23),(72,28,-27),(75,10,-29),(78,-7,-30),(77,-24,-32),(75,-52,-29)]]
    for side in (-1,1):
        g.fill(inner,side,16,2.56,5,'lining',.79,groove=.87,trim=2.7)
    g.part('Gather · ribbon sweep')
    bank=[
       [(57,47,-18),(68,28,-30),(79,10,-43),(86,0,-66),(89,-5,-94),(87,-4,-121),(76,3,-152),(56,11,-179),(33,16,-201),(9,20,-211)],
       [(47,59,-7),(63,43,-19),(76,25,-39),(86,12,-64),(90,7,-94),(89,9,-124),(78,14,-151),(57,19,-180),(31,22,-202),(6,23,-211)],
       [(37,69,-6),(56,59,-13),(73,45,-31),(84,33,-57),(90,27,-87),(89,24,-121),(80,26,-151),(61,28,-179),(35,28,-203),(9,25,-213)],
       [(23,83,-14),(49,75,-22),(67,65,-40),(79,57,-62),(86,50,-89),(84,47,-120),(75,44,-153),(60,39,-179),(34,33,-202),(7,28,-213)]]
    for s in (-1,1):
        def lift(p,u,side,i):
            a=pi*6.*u+.3*side
            t=np.linspace(0.,1.,len(p))
            p[:,1]+=(3.6*sin(a)+1.81*np.cos(5.4*t+a))*np.sin(pi*t)
            p[:,0]+=side*(1.9*cos(a)+1.2*np.sin(a+7.6*t))*np.sin(pi*t)
            p[:,0]+=side*np.array([0.,1.,4.,9.,10.,10.,10.,9.,4.,0.])
            p[:,2]-=np.array([0.,0.,1.,3.,3.,6.,9.,10.,4.,0.])
            p[:,1]-=(1.-u)**1.62*np.array([0.,1.,4.,6.,7.,6.,3.,1.,0.,0.])
            p[3:8,1]+=np.array([.4,1.,.4,-.4,-.3])*sin(13.*u)*2.
        g.fill(bank,s,38,2.92,6,'gather',.94,groove=1.07,halo=4,edit=lift)
        g.fill(bank,s,23,1.4,4,'ribbon',1.08,groove=2.3,halo=2,edit=lift)


def lifted_tips(g):
    """Draw the last few centimetres of the forward crop in narrow fans."""
    bank=[
      [(0,52,1),(1,60,12),(1,69,23),(1,79,34),(0,91,39),(-5,100,44),(-9,106,47)],
      [(14,54,-3),(18,62,10),(21,70,22),(24,80,33),(26,92,40),(25,102,44),(26,111,45)],
      [(30,50,-7),(32,54,5),(36,64,18),(42,73,27),(47,84,32),(50,93,36),(56,98,38)],
      [(41,43,-17),(50,49,-7),(53,56,3),(58,63,11),(61,70,17),(65,76,20),(70,84,22)],
      [(52,34,-26),(59,39,-16),(66,45,-10),(69,48,-6),(72,49,-1),(74,49,5),(77,47,8)]]
    j=g.j
    g.part('Crop · leading locks')
    for s in (-1,1):
        for i,u in enumerate(sample(32,j,.28)):
            p=path(bank,u,s)
            t=np.linspace(0,1,len(p))
            a=sin(22.2*u+.55*s)
            b=cos(15.5*u+.7*s)
            p[:,0]+=(4.7+4.2*a+j(2.7))*t**1.35
            p[:,1]+=(6.4*b+j(4.2))*t**1.4
            p[:,2]+=(3.4*a+j(1.9))*t
            p[:,2]-=t**1.45*(16.+14.*u)+t**3*(6.5+4.*b)
            p[:,0]-=s*t*t*(2.+11.*u)
            p[:,0]+=t**1.4*(7.*a+3.)
            p[:,1]-=t*(6.+6.*u)+t**3*(10.+5.*a)
            g.add(p,1.74+j(.49),4,'fringe',1.11+j(.12),.99,4.3,1)


def finish_hair(banks, key):
    seed = 50403 + 317*int(key[1:]) + 227*(key[0]=='M')
    g = Salon(seed)
    edge_hairs(banks,key,g)
    if key in ('M02','M04','M09','F05','F07','F08','F09'):
        break_part(key,g)
    banks.update(g.divide())
    temple=Salon(seed+717)
    ear_sweep(key,temple)
    banks.update(temple.divide())
    nape_shape(banks,key)
    top=Salon(seed+1894)
    crown_fall(key,top)
    tie_sweep(banks,key,top)
    if key=='M07':lifted_tips(top)
    banks.update(top.divide())
    return banks
