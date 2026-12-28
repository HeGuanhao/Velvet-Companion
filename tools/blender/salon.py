"""Art-directed sections for Blender. Head-local, +Y up, dimensions in millimetres."""
from math import sin, cos, pi, sqrt
import numpy as np

def ramp(a,b,x):
    x=np.clip((x-a)/(b-a),0,1)
    return x*x*(3-2*x)

def path(bank,u,s=1):
    """Catmull-Rom interpolation between section silhouettes."""
    p=np.asarray(bank,float)
    count=len(p)-1
    t=max(0.,min(1.,u))*count
    k=min(count-1,int(t))
    f=t-k
    a,b,c,d=p[max(0,k-1)],p[k],p[k+1],p[min(count,k+2)]
    q=b+(c-b)*f*f*(3-2*f)+.5*f*(1-f)*((1-f)*(c-a)-f*(d-b))
    q[:,0]*=s
    return q

def sample(n,j,trim=.23):
    for k in range(n):
        yield (k+.5+j(trim))/n

def normalize(v):
    return v/np.maximum(.0001,np.linalg.norm(v,axis=-1,keepdims=True))

def comb_surface(section, q, t, finish, tone):
    """Shape a few connected ridges in each visible section, before splitting
    it into fibres. Use the same phase along a lock, including through curls.
    The hairline, temples, parting height and tied ends stay constrained.
    """
    if finish in ('lining','baby','temple','loose','neck') or len(q)<5:
        return q,tone
    if section.startswith(('Nape','Drape','Hairline','Tie · band','Tie · scrunchie','Chignon')):
        return q,tone
    x,y,z=q.T
    u=t[:,0]
    # Read the section across the comb, not down its length. Nearby locks
    # share broad changes in direction, with finer ridges nested inside.
    k=round(.45*(len(q)-1))
    if section.startswith(('Pompadour','Occipital','Train','Tie · fall')):
        across=x[k]+.21*z[k]
    elif section.startswith(('Gather','Roll','Fade','Tie · sweep')):
        across=y[k]+.17*x[k]+.23*z[k]
    else:
        across=x[k]-.63*np.sign(x[k])*z[k]
    phase=.29*across+.71*sin(.134*across)+.42*cos(.069*across)
    weight=sin(phase)+.48*cos(1.87*phase+.38)
    roll=np.sin(phase+2.9*u)+.39*np.sin(phase*1.87+3.62*u)
    # Relax the flowing outer layer, preserving the packed underlayer.
    free=np.sin(pi*u)**1.25
    free*=1.-ramp(60.,103.,y)*ramp(69.,33.,abs(x))
    small=section.startswith(('Fringe','Curl','Crop','Layer','Front'))
    free*=1.-ramp(9.,-40.,y)*ramp(-87.,-145.,z)*ramp(-142.,-84.,y)
    free*=1.16 if small else 2.48
    outward=normalize(np.column_stack((x,np.clip(y-21.,-5.,92.),z+87.)))
    transverse=normalize(np.cross(outward,np.gradient(q,axis=0)))
    lift=free*(.64*weight+.78*roll+.26)
    comb=free*(.9*np.cos(phase+3.37*u)+.41*cos(phase*.61))
    q=q+outward*lift[:,None]+transverse*comb[:,None]
    return q,tone*(1.+.158*weight)

class Salon:
    """A section follows the comb direction. Its smaller locks share a slow twist
    about the centre line but have independent weight, taper and terminal length.
    Seeded jitter keeps the partition stable while changing view or expression.
    """
    def __init__(self,seed):
        self.seed=seed
        self.rng=np.random.default_rng(seed)
        self.g=[]
        self.area='Scalp'

    def j(self,s):
        return self.rng.uniform(-s,s)

    def part(self,area):
        self.area=area

    def add(self,p,r,n,finish='silk',tone=.96,spread=1,trim=3.,halo=0,**flags):
        q=np.asarray(p,float)
        if not np.isfinite(q).all() or len(q)<3:
            raise ValueError(self.area)
        t=np.linspace(0,1,len(q))[:,None]
        if not flags.get('tie'):
            q,tone=comb_surface(self.area,q,t,finish,tone)
        tangent=normalize(np.gradient(q,axis=0))
        # Parallel transport. Preserve the pitch where a curl makes a tight turn.
        axis=np.eye(3)[np.argmin(np.abs(tangent[0]))]
        a=np.zeros_like(q)
        for k,v in enumerate(tangent):
            axis=axis-v.dot(axis)*v
            axis=axis/max(.0001,sqrt(axis.dot(axis)))
            a[k]=axis
        b=np.cross(tangent,a)
        j=self.j
        phase=j(pi)
        turn=j(1.45)
        ripple=np.sin(t*pi)
        for i in range(n+halo):
            angle=phase+2.399963*i+t*(turn+j(.65))
            fine=i>=n
            radial=a*np.cos(angle)+b*np.sin(angle)
            d=(.64+.33*ripple-.32*ramp(.71,1.,t))*r*spread
            p=q+radial*d*(sqrt((i+.5)/max(n,1)) if not fine else 1.18+j(.36))
            p+=tangent*ramp(.51,1,t)*j(trim)
            if fine:
                p+=np.sin(t*pi*.86)*radial*(2.5+j(1.65))
            if n==1 and not fine:p=q
            self.g.append(dict(points=p.tolist(),radius=.26+j(.095) if fine else
                               r*(.82+j(.16)) if n>1 else r,
                               tone=tone*(1+j(.107))*(1.1 if fine else 1),
                               finish='loose' if fine else finish,area=self.area,**flags))

    def fill(self,bank,s,count,r,n,finish='silk',tone=.96,scale=1.,trim=3.,halo=0,
             phase=0.,groove=1.,edit=None,**flags):
        """Place a continuous bed of locks with fine variation in sheen and height."""
        j=self.j
        for i,u in enumerate(sample(count,j)):
            p=path(bank,u,s)
            t=np.linspace(0,1,len(p))
            a=2*pi*5*u+phase+.47*s
            loft=(np.cos(a+t*1.39)+.47*np.cos(1.85*a-2.35*t))
            roll=np.column_stack((s*np.sin(a-2.3*t),loft,np.cos(1.65*a+2.3*t)))
            p+=roll*np.sin(t*pi)[:,None]*groove
            if edit is not None: edit(p,u,s,i)
            self.add(p,r*(1+j(.125)),n,finish,tone*(1+j(.116)),scale,trim,
                     int(halo>0 and i%halo==0),**flags)

    def divide(self):
        blocks={}
        for g in self.g: blocks.setdefault(g.pop('area'),[]).append(g)
        return blocks

def hairline(g,s,lower=0,front=0,fan=0,sex='M',soft=False):
    """Two shallow arcs meeting in a small central peak. Ends leave the temple
    in a shallow S. Roots are staggered in depth to avoid a solid cutout edge.
    """
    j=g.j
    g.part('Hairline')
    root=[(0,46,5),(14,49,4.8),(29,50,1.),(43,47,-6),(52,42,-14),
          (59,35,-22),(61,29,-27),(65,25,-34),(68,20,-41),(71,10,-46),(73,0,-50)]
    bank=[
        [(0,45,3),(0,55,6),(1,68,1),(3,80,-6),(6,89,-16),(8,95,-33)],
        [(15,48,3),(16,59,4),(18,70,-1),(19,79,-10),(20,86,-20),(23,92,-36)],
        [(29,48,-2),(30,57,0),(31,69,-5),(32,78,-14),(33,87,-25),(35,92,-40)],
        [(43,45,-8),(44,54,-7),(46,66,-12),(46,76,-21),(47,82,-34),(48,89,-48)],
        [(51,41,-16),(54,53,-15),(56,61,-18),(57,70,-27),(58,77,-38),(56,84,-55)],
        [(58,34,-24),(61,45,-22),(63,54,-26),(65,63,-35),(66,70,-50),(65,77,-69)],
        [(60,28,-29),(64,37,-26),(66,45,-30),(69,54,-39),(71,61,-54),(70,68,-74)],
        [(64,24,-36),(68,30,-34),(70,39,-38),(73,46,-48),(74,54,-63),(72,61,-82)],
        [(67,18,-43),(71,26,-41),(73,33,-46),(75,39,-56),(76,46,-71),(75,51,-93)],
        [(70,8,-48),(73,15,-47),(75,24,-51),(76,32,-64),(77,39,-79),(75,43,-103)],
        [(72,-2,-53),(74,6,-53),(75,18,-59),(76,25,-70),(77,31,-87),(75,34,-104)]]
    for i,u in enumerate(sample(65,j)):
        p=path(bank,u,s)
        q=path(np.asarray(root)[:,None,:],u,s)[0]
        p[0]=q
        t=np.linspace(0,1,len(p))
        face=1-ramp(.24,.88,u)
        p[:,1]-=lower*(1-t)**1.8*(.4+.6*face)
        p[:,2]+=front*face*(1-t)+2.*ramp(0,6,lower)*face*(1-t)
        p[:,0]+=s*fan*t*(1-u)
        if sex=='F':
            p[:,2]+=1+8*(1-face)
            p[:,0]*=.982
        # Grow from the centre of the forehead to the chosen part. Roll the
        # under-fringe over the ridge so that no vertical brush remains visible.
        central=ramp(.48,0,u)
        if sex=='M':
            p[:,1]+=np.array([.1,1,2.,3.,2.,1.])*central
            p[:2,1]-=4.*ramp(.14,.001,u)
            p[1:,0]+=s*np.array([2.,5.,5.,3.,2.])*central
            p[2:,2]+=np.array([1.,3.,1.,0.])*central
        else:
            p[1:,0]+=s*np.array([1.7,4.,4.6,3.,2.])*central
            p[2:,2]+=np.array([1.2,2.,1.,0.])*central
        p[:2,1]+=j(1.25)
        p[:,2]+=j(.61)
        g.add(p,(1.65 if soft else 2.26)+j(.33),3,'lining',.7+j(.076),.73,1.6)
        if i%2 or soft:
            # Small, temple-side vellus hairs lay against the skin.
            r=p[:4].copy()
            r[0,1]-=j(2.2)+1.4
            r[1:3,0]-=s*.52
            r[:,2]+=.4
            g.add(r,.34+j(.17),2,'baby',.86,.65,1.3)
    # The frontal line dissolves into short hairs at different depths. Use
    # an independent seed so adjusting these does not change a later lock.
    fine=Salon(g.seed+43631+s)
    fine.part('Hairline · transition')
    for i,u in enumerate(sample(259,fine.j,.42)):
        u*=.466
        a=path(np.asarray(root)[:,None,:],u,s)[0]
        y=a[1]-lower
        a[2]+=front+2.*ramp(0,6,lower)
        if sex=='M':
            y+=.1-3.*ramp(.14,.001,u)
        else:
            y+=.94-.65*ramp(.135,.0,u)
            a[0]*=.982
            a[2]+=1.
        y-=.31+fine.j(1.193)+.54*cos(49*u+s)+.28*sin(89*u)
        y-=fine.rng.random()**4*2.18
        x=a[0]+fine.j(.24)
        slope=s*(1.54+2.42*ramp(.025,.482,u)+fine.j(1.94))
        curl=s*(.16+.66*cos(33*u)+fine.j(.82))
        t=np.linspace(0,1,6)
        height=14.3+fine.j(5.3)
        strand=np.column_stack((
          x+slope*t+curl*np.sin(pi*t),y+height*t,
          a[2]+1.51*np.sin(pi*t)-1.8*t*t))
        fine.add(strand,.278+fine.j(.117),1,'baby',1.13+fine.j(.26))
    # Alternate directions through the narrow peak. Two perfectly mirrored
    # fans would otherwise leave a vertical slit at the centre of the brow.
    fine.part('Hairline · peak')
    t=np.linspace(0,1,7)
    for i,u in enumerate(sample(39,fine.j)):
        rise=46.-lower+(-2.6 if sex=='M' else .48)
        x=(u-.26)*s*9.6+fine.j(.39)
        y=rise+abs(x)*.308+fine.j(.95)
        p=np.column_stack((
            x+s*(.73+3.1*u+fine.j(1.93))*t-s*.97*np.sin(t*pi),
            y+(21.+fine.j(5.2))*t,
            6.9+front+1.64*np.sin(pi*t)+fine.j(.55)*t))
        fine.add(p,.52+fine.j(.19),2,'ribbon' if i%3==1 else 'baby',.81+fine.j(.12),.77,1.38)
    g.g.extend(fine.g)
