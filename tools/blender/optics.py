"""Optical frame constructions in local eye millimetres, positive Z forward."""
from math import pi, cos, sin, hypot
from carry import power, rod

tau=2*pi
finishes={
    'acetate':('211c21',.25,.14),'smoke':('322f35',.13,.37),
    'clear':('e3edf8',.13,.14),'lensEdge':('b8c8d9',.17,.45),
    'amber':('a16b3d',.28,.2),'jet':('151519',.198,.085),'graphite':('15151b',.195,.27)
}

def make(dst,piece):
    for row,(key,label,rx,ry,shape) in enumerate([
        ('obsidian','01 / Ink · wide acetate',27.6,21.9,.58),
        ('vesper','02 / Vesper · smoked upsweep',27.1,14.9,.69),
        ('browline','03 / Ligne · wire and acetate',26.4,18.9,.72),
        ('glint','04 / Glint · drilled lens',26.7,16.6,.53),
        ('noir','G01 / Loft · square black acetate',28.6,19.8,.47),
        ('feline','G03 / Eclipse · swept soft square',28.7,20.8,.52),
        ('alloy','G05 / Arc · silver and black',27.6,20.5,.65),
        ('sliver','G08 / Silver · low rectangle',26.3,12.69,.435)
    ]):
        o=piece(key,label)
        modern=row>3
        wire=key in ('browline','glint','alloy','sliver')
        dark=key in ('vesper','feline')
        rimless=key in ('glint','sliver')
        plastic='jet' if modern else 'acetate'
        bridge='platinum' if wire else plastic
        cx=(35.55 if not rimless else 35.) if modern else (35.7 if not dark else 35.2)
        for side in (-1,1):
            # The optical surface and all its fittings use the same wrap.
            # The upsweep lifts the temporal corner without tilting the nose pads.
            def surface(x,y):
                return 15.4-.00427*x*x-.0033*y*y
            def outline(phi):
                u=power(cos(phi),shape)
                v=power(sin(phi),shape)
                x=cx+rx*u+v*(2.08 if dark else 1.28)+max(0,u)**2*v*(2.66 if dark else 1.05)
                y=ry*v+u*(5.16 if dark else 1.5)+u*v*(1.29 if dark else .22)-1.73
                if modern:
                    # Separate outer corner lift, taper at the cheek, and bridge
                    # shape. A squared brow need not force a square lower edge.
                    lift={'noir':1.46,'feline':3.44,'alloy':.68,'sliver':.36}[key]
                    tip=max(0.,u)**4*max(v,0.)
                    bottom=max(0.,-v)
                    x=cx+rx*u+lift*(.55*v+tip-.51*bottom*u)
                    y=ry*v+lift*(.6*u+tip)-1.34-(1.55 if key=='alloy' else .0)
                    if key=='noir':y+=.69*(u*u)*bottom
                    if key=='feline':
                        # The outer brow point is higher than the hinge. Angle
                        # the outside wall into a softer lower corner.
                        flare=max(0.,u)**2
                        y+=flare*(1.68+3.3*v)
                        x+=flare*(2.41*v-.96)-2.18*bottom
                    if rimless:y+=.36*u*v
                return x,y
            def lens(t,r):
                x,y=outline(t*tau)
                x=cx+(x-cx)*r
                y=-1.73+(y+1.73)*r
                return side*x,y,surface(x,y)
            o.grid(('graphite' if modern else 'smoke') if dark else 'clear',96,12,lambda t,r:lens(t,.001+.999*r),side>0,True)
            def rim(t,v):
                phi=t*tau
                x,y=outline(phi)
                a,b=outline(phi-.0001)
                c,d=outline(phi+.0001)
                norm=hypot(c-a,d-b)
                k=sin(phi)
                if rimless:
                    width,depth=(.242,.798) if modern else (.33,1.04)
                elif wire:
                    # A weightless wire lower rim, a solid sculpted brow.
                    blend=max(0.,min(1.,(k+.025)*4.85))
                    blend=blend*blend*(3-2*blend)
                    width,depth=(.39+blend*(1.34+.52*k),.67+blend*1.78) if modern else (.54+blend*(1.68+.47*k),.87+blend*1.68)
                else:
                    width=(2.13 if dark else 1.95)+.56*k+.46*max(0.,cos(phi))
                    depth=2.5+.49*k
                    if modern:
                        width=(2.18 if dark else 2.65)+(.42 if dark else .85)*k+.56*max(0.,cos(phi))
                        depth=2.74+.42*k
                offset=width*(.78+power(cos(tau*v),.68))
                x+=offset*(d-b)/norm
                y-=offset*(c-a)/norm
                return side*x,y,surface(x,y)+depth*power(sin(tau*v),.59)
            if key in ('browline','alloy'):
                for half,mat in enumerate([plastic,'platinum']):
                    o.grid(mat,64,12,lambda t,v:rim(.5*(half+t),v),side<0,turn=True)
            else:
                o.grid('lensEdge' if rimless else plastic,112,12,rim,side<0,True,True)

            # Spring hinge, pin heads, slim temples and a rubberised ear curve.
            h={'noir':11.6,'feline':11.74,'sliver':4.3,'alloy':10.5}.get(key,6.0 if rimless else 9.1)
            x0=58.71 if rimless else (63.51 if modern else 62.17)
            y0=h-1.5 if rimless else h
            z0=surface(x0,y0)
            def hinge(t):
                return (side*(x0+(68.57-x0)*t),y0+(h-y0)*t,
                        z0+.56-(z0+7.7)*t**2)
            rod(o,bridge if rimless else plastic,hinge,1.13 if rimless else 2.58,16,10)
            if rimless:
                for x in (12.46,x0):
                    y=2.81 if modern else 4.5
                    o.bead('platinum',(side*x,y,surface(x,y)+.88),(1.48,1.48,1.43))
                    o.bead('carbon',(side*x,y,surface(x,y)+2.16),.64,10,6)
            else:
                for d in (-1,1):
                    t=.34+.145*d
                    x,y,z=hinge(t)
                    o.bead('gold' if dark and not modern else 'platinum',(x,y,z+2.29),(.79,.74,.72),12,8)
            o.pin(bridge,(side*68.34,h,-8.32),1.85,2.41 if wire else 3.73,2.49)
            def temple(t,v):
                angle=tau*v
                a=power(cos(angle),.54)
                b=power(sin(angle),.54)
                drop=max(0.,(t-.685)/.315)
                shank=(1.24 if wire else 3.94)-(.53 if wire else 2.5)*t
                x=68.58+7.62*sin(2.77*t)+(1.01 if wire else 1.59)*a
                y=h+.91*sin(t*4.4)-15.*drop**1.56+shank*b
                return side*x,y,-8.35-110.*t
            o.grid(bridge if rimless else plastic,26,10,lambda t,v:temple(.66*t,v),side<0,turn=True)
            o.grid('carbon',18,10,lambda t,v:temple(.66+.34*t,v),side<0,turn=True)
            x,y,z=temple(1.,0.)
            o.bead('carbon',(x-side*(1.01 if wire else 1.59),y,z),(1.1 if wire else 1.62,1.2 if wire else 1.68,1.72))
            if not wire and modern:
                for arc in (-1,1):
                    rod(o,'gold' if key=='noir' else 'platinum',lambda t:(
                        side*(72.85+.33*arc*t),h-1.6+3.15*t,-23.7+4.93*arc*t),.46,16,7)
            if not wire and not modern:
                o.bead('gold' if dark else 'amber',(side*72.38,h,-19.55),(.89,1.14,3.36))
            if wire:
                rod(o,'platinum',lambda t:(side*(11.-3.*t-1.18*sin(pi*t)),
                    5.55-9.2*t,14.5-6.9*t),.68,16)
                o.bead('lensEdge',(side*8.37,-3.2,7.48),(2.26,4.47,1.69))
            else:
                o.bead(plastic,(side*8.28,-2.2,11.26),(2.96,6.61,3.62))
        start=12.6 if wire else 10.42
        height=2.83 if key=='sliver' else 4.56 if rimless else 6.01
        arch=.53 if key=='sliver' else 1.76 if rimless else 3.37
        rod(o,bridge,lambda t:(start*(2*t-1),height+arch*sin(pi*t),
                            15.14+1.23*sin(pi*t)),1.01 if wire else 2.36,34,12)
        o.put(dst,(-305.,-160.-146*row,0.))
