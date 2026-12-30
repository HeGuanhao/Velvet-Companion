"""Bags in millimetres. The two carried styles pivot at the hand, the
crossbody pivots at the centre of the case, with a fitted strap in-game."""
from math import pi, cos, sin, exp
import numpy as np
from carry import power, rod

tau=pi*2
finishes={
    'midnight':('293347',.47,.055),'selvedge':('495268',.52,.04),
    'chestnut':('673c33',.48,.068),'edgepaint':('381b21',.43,.045),
    'ink':('28212c',.36,.08),'silkcord':('65525b',.46,.08),
    'cacao':('583533',.36,.04),'boxcalf':('1e1c20',.28,.09),
    'nappa':('25252b',.49,.037),'binding':('494448',.51,.07)
}

def shell(o,body,trim,w,h,d,cy,scoop=0.,soft=0.):
    """Gusset, recessed lid, bound edges and inset side pleats."""
    def wall(u,t,add=0.):
        a=power(cos(tau*u),.4)
        b=power(sin(tau*u),.43)
        taper=1.-.038*t+.03*sin(t*pi)
        pinch=soft*t*t*(1.-abs(b))**1.6*abs(a)**7
        x=a*(w*taper+add-pinch)
        y=cy+h*(2*t-1)-scoop*(1.-a*a)*t*t+soft*.08*t*sin(a*5.16)
        z=b*(d*(1.+.08*sin(t*pi)-.087*t)+add)
        z-=b*soft*.184*exp(-((abs(a)-.874)/.047)**2)*(.75+.25*sin(t*4.))
        return x,y,z
    o.grid(body,136,28,wall,True,True)
    for end in (0,1):
        def lid(u,v):
            x,y,z=wall(u,end)
            return x*(1-v),y+(.92-3.63*end)*v,z*(1-v)
        o.grid(body,136,6,lid,end==1,True)
        rod(o,trim,lambda u:wall(u,end,.28),1.27,136,guide=(0,1,0))
    for sign in (-1,1):
        for face in (-1,1):
            angle=(0. if sign>0 else .5)+sign*face*.108
            rod(o,trim,lambda t:wall(angle,t,.53),1.07,26)
    return wall

def flap(o,body,trim,hw,y,z,drop,point):
    """Actual roll over the mouth and a second, stitched edge at the tip."""
    def panel(t,v):
        u=t*2-1
        w=hw-3.52*v**6
        x=u*w
        turn=min(1,v*4.24)
        hang=max(0,(v-1/4.24)/(1-1/4.24))
        dy=drop+point*(1.-abs(u)**1.48)-5.26*abs(u)**15
        return x,y-7.3*(1.-cos(pi*.5*turn))-hang*dy,z-9.*(1.-sin(pi*.5*turn))+2.3*hang-3.61*u**10
    o.grid(body,86,26,panel,True)
    for t in (0,1):
        rod(o,trim,lambda v:panel(t,v),1.46,36,8,(1,0,0))
    rod(o,trim,lambda t:panel(t,1),1.56,86)
    # A fine line along the inset makes the folded lip visible from below.
    rod(o,trim,lambda t:np.array(panel(.018+.964*t,.94))+(0,0,.44),.46,78,6)
    for a in range(38):
        rod(o,trim,lambda t:np.array(panel(.031+.938*(a+.65*t)/38,.905))+(0,0,.39),.32,2,5)

def crossbody(dst,piece):
    o=piece('courier','02 / Courier · indigo calfskin')
    shell(o,'midnight','selvedge',99.,65.,26.,0.)
    flap(o,'midnight','selvedge',94.,66.2,29.6,59.,7.8)
    for sign in (-1,1):
        # Aligned to the two end pivots in sling.js, not to the hips.
        x=sign*86.
        o.pin('midnight',(x,62.,-7.),8.2,12.,3.)
        o.torus('platinum',(x,74.,-7.),9.8,7.5,1.65,44,9)
        o.bead('platinum',(x,69.,-3.9),1.99)
        o.pin('midnight',(x,50.,-21.9),7.4,12.9,2.)
        o.bead('platinum',(x,44.,-24.),1.7)
    o.pin('midnight',(0,-12.,29.),11.7,22.,2.0)
    o.pin('platinum',(0,-14.4,32.),14.,11.4,2.16)
    o.pin('carbon',(0,-13.,34.39),10.98,6.7,1.31)
    o.pin('platinum',(0,-12.,35.8),7.6,3.6,1.53)
    o.pin('selvedge',(0,6.,33.21),8.54,2.1,.71)
    rod(o,'selvedge',lambda t:(148.*(t-.5),14.8,-27.6),.87,32)
    o.put(dst,(157.,-395.,0.))

def short_handle(dst,piece):
    o=piece('baguette','05 / Croissant · rolled handle')
    shell(o,'chestnut','edgepaint',132.,53.,34.,-163.,9.1,13.6)
    for face in (-1,1):
        # Broad rounded shoulders share one low grip across the fingertips.
        for s in (-1,1):
            def handle(t):
                v=1-t
                x=92.*v**3+3.*92*v*v*t+3.*86.*v*t*t+42.*t**3
                y=-116.*v**3-3.*34.*v*v*t-3.*.86*v*t*t
                z=face*(32.*v*v*(1+1.7*t)+1.21*t)
                return s*x,y,z
            rod(o,'chestnut',handle,4.02,46,12)
            rod(o,'edgepaint',lambda t:np.array(handle(t))+(s*3.09,1.2,face*2.34),.68,46)
            o.torus('gold',(s*92.,-118.,face*32.1),6.2,8.4,1.8,36,8)
            o.pin('chestnut',(s*92.,-137.,face*33.1),8.67,16.35,2.79,s*.073,.56)
            o.bead('gold',(s*92.5,-141.,face*36.61),2.25)
            o.pin('edgepaint',(s*103.,-207.,face*30.1),7.68,6.17,1.45,s*.11)
        rod(o,'chestnut',lambda t:((2*t-1)*42.,0.,face*1.21),3.11,20,12)
        o.pin('edgepaint',(0.,-159.,face*36.1),27.,10.21,1.34,bevel=.44)
        o.pin('chestnut',(0.,-159.,face*37.65),25.99,9.18,1.33,bevel=.44)
        o.torus('gold',(0.,-159.,face*39.12),10.,5.55,1.28,36,10)
        o.pin('gold',(0.,-159.,face*39.82),2.91,4.21,1.4)
    rod(o,'gold',lambda t:(217.*(t-.5),-118.+7.0*(2*t-1)**2,0),1.39,48)
    o.pin('gold',(93.,-110.,.6),8.9,3.2,3.4)
    o.torus('gold',(100.,-109.,.4),5.,4.,1.05,28)
    o.pin('chestnut',(114.,-108.,.5),11.8,3.04,1.54)
    o.put(dst,(457.,-395.,0.))

def clutch(dst,piece):
    o=piece('folio','08 / Folio · envelope clutch')
    shell(o,'ink','silkcord',124.,57.,15.,-67.)
    flap(o,'ink','silkcord',118.,-8.12,18.12,19.5,35.8)
    # The slightly raised folded spine sits between the palm and fingers.
    rod(o,'ink',lambda t:((t-.5)*143.,-9.5+9.2*(1.-(2*t-1)**8),0.),4.08,52,10)
    o.pin('ink',(0,-7.,0.),69.,5.1,2.38)
    o.pin('gold',(0,-66.5,21.1),15.3,6.76,1.63,bevel=.58)
    o.pin('burnish',(0,-66.5,22.81),12.04,3.94,1.11,bevel=.62)
    o.pin('gold',(0,-66.5,24.2),7.18,2.46,1.32,.12)
    for s in (-1,1):
        o.bead('gold',(s*12.,-66.5,22.94),1.0)
        o.pin('gold',(s*109.2,-119.,11.68),7.6,3.,1.22)
    o.put(dst,(466.,-687.,0.))

def crescent(dst,piece):
    """Soft crescent in section with a sunken mouth and two rolled lips."""
    o=piece('crescent','P01 / Crescent · cacao shoulder bag')
    def loop(u,t,add=0.):
        a=power(cos(tau*u),.78)
        b=power(sin(tau*u),.73)
        # The bottom seam follows a deeper arc than the zipper.
        bottom=-70.+49.*a*a+15.*a**8
        top=37.+30.*a*a
        infold=2.4*exp(-((abs(a)-.803)/.076)**2)*sin(t*pi)
        x=a*(117.+5.*sin(pi*t)-4.*t+add)
        z=b*(19.+7.*sin(pi*t)-5.*t+add-infold)
        return x,bottom+(top-bottom)*t,z
    o.grid('cacao',144,38,loop,True,True)
    for end in (0,1):
        def cap(u,t):
            x,y,z=loop(u,end)
            return x*(1-t),y+(37.*end-70.*(1-end)-y)*(1-(1-t)**2),z*(1-t)
        o.grid('cacao',144,12,cap,end==1,True)
        rod(o,'edgepaint',lambda u:loop(u,end,.3),1.39,144,guide=(0,1,0))
    for sign in (-1,1):
        def seam(u):
            return .25*sign+.248*(.86*sin((u-.5)*pi)+.28*(u-.5))
        rod(o,'edgepaint',lambda t:loop(seam(t),.048,1.2),1.,78,guide=(0,1,0))
        rod(o,'cacao',lambda t:loop(seam(t),.071,1.01),.5,78,guide=(0,1,0))
        x=sign*86.
        # The lug centres are also the strap pivots in sling.js.
        o.pin('cacao',(x,57.,-7.),6.47,16.5,3.46,-sign*.087)
        o.pin('edgepaint',(x,68.,-7.),7.,5.5,3.19)
        o.torus('gold',(x,74.,-7.),8.1,7.2,1.36,38,8)
        o.bead('gold',(x,59.,-2.97),1.92)
        rod(o,'cacao',lambda t:((t-.5)*199.,38.+24.*(2*t-1)**2,sign*3.1),1.88,73)
    rod(o,'gold',lambda t:((t-.5)*193.,38.8+23.*(2*t-1)**2,0.),1.09,68)
    o.pin('gold',(-79.,54.,1.),8.8,3.04,2.55,-.49)
    o.torus('gold',(-85.,51.,4.),5.8,3.02,1.17,27,8)
    o.pin('gold',(0.,11.,22.75),9.85,1.42,1.24,bevel=.41)
    o.put(dst,(156.,-845.,0.))

def onyxbag(dst,piece):
    """Long boxed bag with deep side pinches and two rolled handles."""
    o=piece('onyxbag','P05 / Onyx · double rolled handles')
    shell(o,'boxcalf','binding',151.,48.,33.6,-194.,4.78,19.)
    for face in (-1,1):
        for s in (-1,1):
            def bail(u):
                a=1-u
                x=70.*a*a*(1+2*u)+3*72.*u*u*a+36.*u**3
                y=-155.*a**3-3.*31.*u*a*a-3.*1.2*u*u*a
                z=face*(30.8*a*a*(1.+1.68*u)+1.38*u)
                return s*x,y,z
            rod(o,'boxcalf',bail,3.21,56,10)
            rod(o,'binding',lambda t:np.array(bail(t))+(s*2.37,1.,face*1.85),.49,50,7)
            # Diamond tabs, nickel rivets and a softly inset stitch line.
            x=s*70.
            o.pin('binding',(x,-166.,face*33.),12.,12.,2.1,pi*.25,.22)
            o.pin('boxcalf',(x,-166.,face*34.26),10.5,10.5,1.87,pi*.25,.22)
            o.bead('platinum',(x,-156.5,face*36.2),1.53)
        rod(o,'boxcalf',lambda u:((2*u-1)*36.,0.,face*1.38),3.12,24,12)
        rod(o,'binding',lambda u:((u-.5)*255.,-151.+4.6*(2*u-1)**2,face*3.1),1.74,48)
        o.pin('platinum',(face*7.55,-149.,1.1),6.5,2.72,3.54)
        rod(o,'platinum',lambda u:(face*(8.+1.87*u),-148.-8.*u,-.41+29.*u),1.28,24,8,(1,0,0))
        o.pin('boxcalf',(face*9.,-158.8,32.2),6.1,6.1,1.8,pi*.25,.29)
    o.put(dst,(471.,-967.,0.))

def lockbox(dst,piece):
    """A low rolled fold, pebbled flap and a hanging oval turn-lock."""
    o=piece('lockbox','P08 / Nappa · long clutch')
    shell(o,'nappa','binding',139.,55.,13.,-66.,.7,4.7)
    flap(o,'nappa','binding',137.,-8.39,16.6,25.8,2.7)
    # Keep the brass work below the fingertips.
    rod(o,'nappa',lambda t:((t-.5)*156.,-9.6+9.*(1.-(2*t-1)**8),0.),4.08,52,10)
    o.pin('nappa',(0,-7.,0.),69.,5.1,2.38)
    o.pin('binding',(0,-68.,14.2),10.4,23.7,1.61,bevel=.33)
    o.pin('nappa',(0,-68.,15.7),9.18,22.57,1.55,bevel=.34)
    o.pin('gold',(0,-60.,18.09),6.8,8.05,1.63)
    o.torus('gold',(0.,-70.5,21.2),6.55,16.6,2.71,58,12)
    o.pin('gold',(0.,-71.,22.8),2.7,9.72,1.6,bevel=.55)
    for s in (-1,1):
        rod(o,'binding',lambda t:(s*(136.5-7.*t+1.5*sin(t*pi)),-112.+95.*t,8.5-5.*t),1.29,54)
    o.put(dst,(472.,-1290.,0.))

def make(dst,piece):
    crossbody(dst,piece)
    short_handle(dst,piece)
    clutch(dst,piece)
    crescent(dst,piece)
    onyxbag(dst,piece)
    lockbox(dst,piece)
