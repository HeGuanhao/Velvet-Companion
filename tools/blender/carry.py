"""Wearables and work props. Coordinates in millimetres, +Z is the front.
The lens uses the eye plane, the watch the forearm axis, the bag its grip.
"""
import math
from math import sin, cos, pi
import numpy as np

tau=2*pi
finishes={
    'marine':('065c82',.09,.75), 'carbon':('1c2633',.28,.41),
    'porcelain':('f9f7f1',.31,.11), 'ivory':('f4eee3',.59,.04),
    'piping':('c8b79c',.53,.1), 'strap':('392721',.58,.06),
    'dial':('f6eedf',.31,.05), 'espresso':('7c412d',.25,.04),
    'crema':('bd734a',.39,.1), 'cypress':('1c4943',.61,.06)
}

def power(value,k):
    return math.copysign(abs(value)**k,value)

def rod(o,mat,f,r,n=36,m=8,guide=(0,0,1)):
    """Swept tube with an independent guide to keep strap seams aligned."""
    def section(u,t):
        normal=np.array(f(u+.0001))-f(u-.0001)
        normal=normal/np.linalg.norm(normal)
        a=np.cross(normal,guide)
        a/=np.linalg.norm(a)
        b=np.cross(normal,a)
        radius=r(u) if callable(r) else r
        return np.array(f(u))+radius*(cos(tau*t)*a+sin(tau*t)*b)
    o.grid(mat,n,m,section,True,turn=True)

def glasses(dst,piece):
    o=piece('surf','A03 · Tidal / polarised lenses')
    for side in (-1,1):
        def rim(phi,s):
            u=power(cos(phi),.71)*s
            t=power(sin(phi),.72)*s
            x=36.+29.2*u+2.11*t
            y=18.55*t+2.1*u-1.16*t*u
            return [side*x,y,15.9-.006*x*x-.0062*y*y]
        o.grid('marine',64,10,lambda u,t:rim(u*tau,.001+.999*t),side==1,True)
        def frame(u,t):
            phi=tau*u
            x,y,z=rim(phi,1+(.062+.024*sin(phi))*cos(tau*t))
            return (x,y,z+2.61*sin(tau*t))
        o.grid('carbon',64,10,frame,side<0,True,True)
        o.bead('carbon',(side*9,-2,10),(3.8,7.,2.4))
        o.pin('porcelain',(side*65.6,8.5,-12.1),4.1,4.4,3.7)
        o.pin('carbon',(side*67.,8.6,-15.3),3.3,4.2,.84)
        # Swept temples with a drop behind the ear, unbranded silver hinge.
        def temple(u,t):
            b=tau*t
            return (side*(67.3+8.7*sin(pi*.86*u)+1.72*cos(b)),
                    8.6+2.86*sin(4*u)-15*max(0,(u-.76)/.24)**1.55+(4.3-2.32*u)*power(sin(b),.49),
                    -15.7-104*u)
        # The thin rubber ear sock starts before the sideburn. A pale
        # rigid temple all the way to the tip was visible through hair.
        o.grid('porcelain',14,12,lambda u,t:temple(.355*u,t),side<0,turn=True)
        o.grid('carbon',23,12,lambda u,t:temple(.355+.645*u,t),side<0,turn=True)
        o.bead('platinum',(side*70.88,9.5,-24),(1.1,1.32,2.54))
        o.bead('carbon',(side*71.,-8.4,-119.7),(1.8,2.04,2.1))
    # End the bridge inside the rims, not on the optical surfaces.
    rod(o,'carbon',lambda t:(8.65*(2*t-1),4.8+2.9*sin(pi*t),15.2),2.,22)
    rod(o,'carbon',lambda t:(14.42*(2*t-1),13.08+2.4*sin(pi*t),13.45),1.36,24)
    o.put(dst,(-274.,86.,0))

def handbag(dst,piece):
    o=piece('ivory','B04 · Atelier / pleated gusset')
    # A continuous tapered shell, folded gussets and a rolled top edge.
    def section(u,t,trim=0.):
        arc=u*tau
        a=power(cos(arc),.36)
        b=power(sin(arc),.39)
        width=136-22*t+3.1*sin(pi*t)
        depth=52-14*t+4.8*sin(pi*t)
        tuck=24.*(.23*t+.77*t*t)*abs(a)**8*(1.-abs(b))**1.56
        # Rolled gusset where the sides fold inward at the mouth.
        depth-=2.9*t*math.exp(-((abs(a)-.88)/.06)**2)
        return (a*(width-tuck+trim),-126+144*t+(a*a*8.-3.)*t,b*(depth+trim))
    o.grid('ivory',124,30,section,True,True)
    for up in (0,1):
        def cap(u,t):
            x,y,z=section(u,up)
            return (x*(1-t),y-t*(6 if up else 0),z*(1-t))
        o.grid('piping' if up else 'ivory',84,6,cap,up==1,True)
        rod(o,'piping',lambda u:section(u,up,.3),1.62,84,guide=(0,1,0))
    rod(o,'gold',lambda u:((u-.5)*221.,10.7,0.),1.9,48)
    o.pin('gold',(86.,13.,4.),10.,2.8,3.25)
    # Four curved leather ends join a single rolled hand grip. Keep the
    # ferrules beyond the fingers, with no crossing tubes inside the palm.
    rod(o,'ivory',lambda t:(-53+106*t,110.,0.),2.82,20,12)
    for hand in (-1,1):
        rod(o,'gold',lambda t:(hand*(50.+4.*t),110.,0.),4.87,6,12)
    for side in (-1,1):
        for hand in (-1,1):
            def handle(u):
                t=1-u
                x=66*t**3+3*78*t*t*u+3*74*t*u*u+52*u**3
                y=13*t**3+3*62*t*t*u+3*110*t*u*u+110*u**3
                return (hand*x,y,side*(39*t*t*(1+1.8*u)+1.1*u))
            rod(o,'ivory',handle,lambda t:4.96-1.37*t,36,12)
            rod(o,'piping',lambda u:np.array(handle(u))+(0,0,side*(4.75-1.37*u)),.59,36)
            o.torus('gold',(66*hand,8.,side*40),7.,8.4,1.94,36,8)
            o.pin('ivory',(66*hand,-12.,side*42),8.2,19.,3.)
            o.bead('gold',(hand*66.,-21.,side*45.2),2.)
            o.bead('gold',(hand*90.,-128.,side*32.),(4.08,3.,4.08))
            phi=math.atan2(side*.58,hand*.81)/tau
            rod(o,'piping',lambda t:section(phi,t,.68),1.27,36)
            # Folded calfskin tab and twin lines of edge paint.
            for line in (-1,1):
                rod(o,'piping',lambda t:(66*hand+line*5.82,-27+30*t,side*45.1),.36,12,5,(0,0,1))
        o.pin('gold',(0,-13.,side*44.),12.,5.,1.8)
        o.pin('burnish',(0,-13.,side*45.5),6.,1.6,1.)
        o.bead('gold',(0,-13.,side*46.3),(2.,1.58,.83))
        # Suspended leather keeper and pivot, attached to one ring.
        o.torus('gold',(-72.,6.,side*42.),3.7,4.88,.88,28,7)
        o.pin('ivory',(-81.,-18.,side*45.),4.61,23.,1.47,-.32)
        o.pin('piping',(-91.,-47.,side*49.),10.2,14.5,1.61,-.32)
        o.pin('ivory',(-91.,-47.,side*50.6),9.22,13.61,1.12,-.32)
        o.bead('gold',(-88.5,-40.,side*52.1),1.71)
    o.put(dst,(464.,-140.,0.))

def watch(dst,piece):
    o=piece('classic','Classic · brushed case and saddle leather')
    def band(u,t):
        a=tau*u
        return (35*sin(a),t*19.-9.5,29.*cos(a))
    o.grid('strap',64,6,band,wrap=True)
    for side in (-1,1):
        rod(o,'strap',lambda u:band(u,(1+side)/2),1.02,64,guide=(0,1,0))
        rod(o,'piping',lambda u:(35.15*sin(tau*u),7.53*side,29.16*cos(tau*u)),.28,72,6,(0,1,0))
        o.pin('platinum',(20*side,0,25),3.,12.7,1.71)
    o.torus('platinum',(0,0,31.5),18.,18.,2.36,64,12)
    o.pin('platinum',(0,0,29.),19.,19.,3.14,0,1.)
    o.pin('dial',(0,0,32.2),16.9,16.9,.62,0,1.)
    for i in range(12):
        h=i*tau/12
        o.pin('carbon',(14.2*sin(h),14.2*cos(h),33.),.49 if i%3 else .88,1.52,.23,-h)
    for h,length in [(-1.12,9.),(.98,12.5)]:
        o.pin('carbon',(length*.42*sin(h),length*.42*cos(h),33.45),.64,length*.56,.24,-h)
    o.bead('gold',(0,0,33.8),1.3)
    o.bead('platinum',(0,20.,30.),(2.15,1.6,2.15))
    o.put(dst,(-262.,-58.,0))

def coffee(dst,piece):
    o=piece('latte','Café · flat white')
    # Conical takeaway cup with a rolled opening and pressed sleeve.
    def cup(mat,profile):
        def at(u,t):
            r,h=profile[round(t*(len(profile)-1))]
            return (r*sin(u*tau),h,r*cos(u*tau))
        o.grid(mat,56,len(profile)-1,at,wrap=True)
    cup('porcelain',[(.1,-47),(30,-47),(32,-46),(41,46),(41.7,48),(39.,49),(38.,41)])
    cup('cypress',[(32.,-27.),(35.,-27.),(39.,12.),(36.,12.)])
    cup('espresso',[(39,41),(38,42),(36,42),(0,42)])
    cup('crema',[(37.5,42.15),(32,42.6),(.01,42.7)])
    for side in (-1,1):
        for i in range(5):
            rod(o,'dial',lambda t:(side*(21-i*3.4)*sin(pi*t),42.5,-14.+i*6.+12*t-6*sin(pi*t)),
                lambda t:1.72*sin(t*pi)+.02,18,6,(0,1,0))
    rod(o,'dial',lambda t:(0,42.54,-17+45*t),1.07,16,6,(0,1,0))
    # Offset rolled edges and emboss a stylised coffee bean on the sleeve.
    cup('cypress',[(35,-26),(35.5,-25),(35.,-24)])
    cup('cypress',[(38.8,8.),(39.3,9.),(39.,10.)])
    o.pin('gold',(0,-7.,37.6),8.2,8.2,.91,0,1.)
    o.pin('cypress',(0,-7.,38.4),7.3,7.3,.63,0,1.)
    o.pin('gold',(0,-7.,39.),3.9,5.45,.56,-.57,1.)
    rod(o,'espresso',lambda t:(-2.5+5*t+.82*sin(tau*t),-11+8*t,39.55),.52,16,6)
    o.put(dst,(-435.,-70.,0))

def make(dst,piece):
    glasses(dst,piece)
    handbag(dst,piece)
    watch(dst,piece)
    coffee(dst,piece)
