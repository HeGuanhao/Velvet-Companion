"""Root paths for Eve. Coordinates are in mm, relative to the eyes.

Follow one continuous crown from the fringe to the whorl. Sections leave
a narrow part tangentially. Keep the original face, ear and shoulder ends.
"""
from math import sin, cos, exp
import numpy as np
from salon import Salon, ramp


# Crown height, distance of the whorl from the forehead, offset at the whorl,
# crown roll towards the front. The two side parts return towards the whorl.
CUTS = {
    1:  (125., 84., -1.,  .6),
    2:  (127., 83., -3., 1.6),
    3:  (126., 96.,  0., -.5),
    4:  (124., 83.,  0.,  .1),
    5:  (122., 91., -4., -.4),
    6:  (125., 80., -2.,  .4),
    7:  (123., 91.,  1., -.2),
    8:  (128., 88., -6., 2.8),
    9:  (125., 84., -6., 1.4),
    10: (125., 93., -1.,  .8),
}


class EveSalon(Salon):
    def __init__(self, num, offset):
        super().__init__(306733 + 997*num)
        self.num, self.offset = num, offset
        self.height, self.whorl, self.end, self.roll = CUTS[num]

    def seam(self, depth):
        t = ramp(12., self.whorl+17., depth)
        return self.offset*(1.-t) + self.end*t + .76*sin(.093*depth + self.num)

    def surface(self, x, depth):
        # A shallow ellipsoid through the parietal ridge, curving more sharply
        # at the temple. A slight bias towards the longer bank lifts the sweep.
        lateral = x + self.offset*.34
        d = depth - (self.whorl*.55+32.)
        ridge = self.height - .00565*lateral**2 - .00000028*x**4
        front = exp(-((depth-23.)/42.)**2)
        return ridge - .00395*d*d - .00000014*d**4 + self.roll*front

    def dress_roots(self, p, r, finish):
        section = self.area
        if section == 'Part · roots':
            # Under the part this bank runs front to back. Keep it just
            # below both banks so its grain cannot show as a vertical bar.
            x,y,z = p.T
            y -= 7.2*ramp(43.,9.,abs(x))*ramp(52.,103.,y)
            return p
        if section.startswith(('Hairline','Tie','Chignon','Nape')):
            return p
        if p[0,1] < 52. or abs(p[0,0]) > 34. or p[0,2] < -112.:
            return p
        if section in ('Fringe · veil','Bob · soft centre'):
            # The first visible bend of each bang now grows from beneath the
            # forward roll, following the comb direction towards the brow.
            phase = 2.1*p[2,2]+.84*p[0,0]
            p[0,2] -= 16.
            p[0,1] += 21.
            p[1,1] += 7.
            p[1,2] -= 2.
            if self.num in (1,3,4,10):
                veil = ramp(34.,4.,abs(p[3,0]))
                p[3:,0] += np.linspace(.2,1.,len(p)-3)*sin(phase)*2.45*veil
                p[-2:,1] += 2.74*cos(phase*.82)
            return p

        depth = -p[0,2]
        if depth < 8.: return p
        front = ramp(8.,34.,depth)
        start = self.seam(depth)
        direction = 1 if p[2,0] > start else -1
        phase = .31*depth + direction*.73 + self.num
        x0 = start + .8*sin(phase) + .26*sin(5.23*depth + r)
        # The back sections fan out in the direction of the tie or nape.
        # They cease to be a split some distance before the occiput.
        aft = ramp(self.whorl-18., self.whorl+14., depth)
        root = p[0]
        root[0] = x0 - direction*(.67 + 1.4*aft)
        root[2] -= 3.2 + (1.-aft)*1.6*sin(phase*.86)
        depth = -root[2]
        roll = 1. - front
        # Keep the old height variation within each section. Limit only the
        # crown, leaving both the curl around the ear and the ends unchanged.
        layer = {'lining':-4.9, 'neck':-.88, 'gather':-.88}.get(finish,.12)
        if section.startswith('Drape'): layer -= 2.3
        if self.num == 10 and section.startswith(('Lengths','Train','Drape')):
            layer -= 12.
        wave = .49*sin(phase)+.32*cos(.63*phase+direction)
        for q in p[1:6]:
            x,y,z = q
            weight = ramp(71.,36.,abs(x))*ramp(68.,98.,y)*ramp(172.,117.,-z)*(.15+.85*front)
            if weight <= 0: continue
            surface = self.surface(x,-z)
            q[1] += weight*(surface + layer + .34*wave + 2.3*np.tanh((y-surface)/11.) - y)

        # Two internal guides round the first span. These belong to the
        # existing lock, so the root remains intact even at the lowest LOD.
        dest = p[1]
        span = np.linalg.norm((dest-root)[[0,2]])
        if span < 4.: return p
        root[1] = (self.surface(root[0],depth) + layer - 2.85 + wave)*front + (root[1]+3.)*roll
        t = np.array([.23,.54])[:,None]
        mid = root + t*(dest-root)
        for i,(x,y,z) in enumerate(mid):
            h = self.surface(x,-z) + layer + wave
            mid[i,1] = (h - (.42 if i==0 else .03))*front + (mid[i,1]+3.1)*roll
        return np.vstack((root,mid,dest,p[2:]))

    def fringe_bridge(self, side):
        # Taper the last span of the part into the fringe. A few fine locks
        # sit in front of the short root hairs, leaving air between the tips.
        count = {1:10,2:3,3:7,4:7,6:6,10:4}.get(self.num,0)
        if not count: return
        s, j = side, self.j
        for i in range(count):
            f = (i+.5+j(.27))/count
            root = self.seam(23.+15.*f)
            width = 1.7+15.*f
            if self.num in (2,10): width += 3.4
            if self.num == 6: width += 7.*f
            bias = j(1.2)
            tip = j(4.) + (2. if self.num==6 else 6.)
            arc = s*width
            p = np.array([
                [root+arc*.17,94.,-32.-10.*f],
                [root+arc*.31,91.,-15.-6.*f],
                [root+arc*.52,86.+j(1.4),.5-4.*f],
                [root+arc*.77,75.,11.6+j(.7)],
                [root+arc*.93,59.,18.8+j(.7)],
                [root+arc,39.,24.7+bias],
                [root+arc*.98,23.,24.9+bias],
                [root+arc*.85,tip+6.,21.1+bias],
                [root+arc*.7-s*2.+j(1.4),tip,17.+j(2.)]])
            if self.num in (2,4,10): p[-3:,0]+=s*f*np.array([2.,6.,12.])
            p[:,0] += np.sin(np.linspace(.1,3.8,len(p)))*j(2.3)
            super().add(p,.36+j(.145),3,'fringe',1.04+j(.1),.89,3.2,int(i%3==0))

    def part_bridge(self, side):
        if self.num not in (2,5,7,8,9,10): return
        j, s = self.j, side
        sweep = self.num in (5,8,9) and side==1
        start = self.offset*.78
        for i in range(16):
            f = (i+.5+j(.21))/16
            fan = .87+f*.149
            x = start + s*fan*np.array([0., 2., 7., 15., 26., 38., 49., 56., 58.])
            # Carry the longer bank of the side part across the forehead.
            if sweep: x += np.array([0.,0.,0.,0.,2.,5.,8.,12.,14.])
            y = np.array([46.,55.,62.,63.,58.,49.,37.,24.,17.])
            y += f*np.array([22.,19.,16.,16.,13.,11.,9.,8.,8.])
            z = np.array([3.,11.,16.5,18.6,17.4,12.,5.,-4.,-12.])
            if sweep:
                y[2:]-=np.array([1.,3.,6.,8.,9.,8.,7.])*(1.-f*.56)
                z[2:]+=np.array([1.,2.,2.,4.,4.,2.,1.])
            x += j(1.3)
            y += j(1.56)
            z += j(1.29)
            p = np.column_stack((x,y,z))
            super().add(p,.45+f*.52+j(.14),4,'fringe',1.+j(.12),.86,3.4,int(i%4==0))

    def turn_hairline(self):
        # The cut starts at the scalp, then turns out towards the two banks.
        # Keep a soft edge with short, individually placed baby hairs. Pull
        # the heavier lining up behind them so its ends never form a bar.
        for g in self.g:
            if g['area'] not in ('Hairline','Hairline · transition','Hairline · peak','Part · roots'): continue
            p = np.asarray(g['points'])
            x,y,z = p.T
            pos = x[0]
            mask = float(ramp(53.,22.,abs(pos)))
            if not mask: continue
            side = np.tanh((pos-self.offset*.15)/15.)
            phase = sin(.82*pos + .9*y[0] + .39*z[0])
            rise = np.maximum(y-y[0],0.)
            fine = g['finish'] != 'lining'
            height = .69+phase*.86 if fine else 2.86
            y += mask*height*ramp(23.,0.,rise)
            turn = ramp(3.,22.,rise)*ramp(53.,26.,rise)
            x += mask*turn*(10.1*side+1.62*phase)
            z += mask*(3.4*turn-.46*ramp(9.,0.,rise))
            if fine:
                t = ramp(0.,12.,rise)
                if abs(self.offset)>10.:
                    z += 1.38*mask*(1.-t)
                    x -= .85*side*mask*(1.-t)
                x += (2.2*side+1.6*phase)*t*mask
                g['radius'] *= 1.-.16*mask
                g['tone'] *= 1.+.21*mask
            g['points'] = p.tolist()

    def outline(self):
        if self.num not in (5,7,8,9): return
        # The part can be off-centre while the hairline follows the forehead.
        j = self.j
        for i in range(76):
            x = (i-37.5)*.72+j(.23)
            arch = 44.7-2.4*exp(-(x/9.8)**2)+j(.91)
            side = np.tanh((x-self.offset*.22)/8.2)
            slope = 1.62*side+j(.27)
            p = np.array([[0.,0.,5.9],[.85,3.,9.4],[2.4,7.,12.3],
                          [5.,12.,13.5],[9.,17.,12.4],[14.,21.,9.2],[18.,23.,3.7]])
            p[:,0] = x+slope*p[:,0]
            p[:,1] += arch
            p[:,2] -= .0037*p[:,0]**2+j(.63)
            p[:,2]-=np.array([0.,.4,1.2,3.,4.,4.,4.])
            super().add(p,.45+j(.14),3,'baby',1.04+j(.13),.96,2.4)

    def divide(self):
        self.turn_hairline()
        self.part('Part · transition')
        for s in (-1,1):
            self.fringe_bridge(s)
            self.part_bridge(s)
        self.outline()
        return super().divide()

    def add(self, p, r, n, finish='silk', *args, **flags):
        q = self.dress_roots(np.array(p,float,copy=True), r, finish)
        if self.area.startswith(('Gather','Part · bed','Hairline · vellus','Lengths','Train','Drape','Bob','Contour')):
            # Project the upper, pulled-back sections onto one smooth form.
            # This rounds the high corners on ponytails and leaves the tie free.
            x,y,z = q.T
            tied = self.num in (3,5,7,10)
            radius = 87. if tied else 98.
            excess = (x/radius)**2 + ((y-28.)/(self.height-28.))**2 + ((z+91.)/115.)**2 - 1.
            w = ramp(40.,88.,y)*ramp(204.,166.,-z)*ramp(20.,58.,abs(x))
            over = .5*(excess+np.sqrt(excess*excess+.006))
            shrink = w*(1.-1./np.sqrt(1.+over))
            x *= 1. - shrink
            y -= (y-28.)*shrink
            if self.num==3 and self.area.startswith('Gather'):
                u = ramp(95.,158.,-z)*ramp(205.,173.,-z)*ramp(45.,85.,y)
                y -= 7.5*u
                x *= 1.-.12*u
            if self.area=='Hairline · vellus':
                q[:,1] -= 9.*ramp(53.,84.,y)
                q[:,2] -= 5.*ramp(16.,-15.,z)
        super().add(q, r, n, finish, *args, **flags)
