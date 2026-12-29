from notions import *
def finishSleeve():
    for s,letter in [(1,'L'),(-1,'R')]:
        def normal(a,d):
            f=ss(150,335,d)
            A=unit(lerp(y0,y1,f));B=unit(lerp(z0,z1,f))
            return (cos(a)*A+sin(a)*B)*v(s,1,1)
        def on(a,d,dz=0,band=False):
            p,w,ao=armPoint(a,d,s,band)
            return p+normal(a,d)*dz,w
        def slip(u,t):
            a=lerp(.29,.83,u)
            d=lerp(wrist-146+12*abs(2*u-1),wrist-48,t)
            p,w=on(a,d,2.18+.81*sin(pi*u))
            return p,(a*5.093,(d-wrist)/10.85),w,.86+.1*sin(pi*u)
        panel(letter+'    袖衩  ·  Tower placket',cuffs,cotton,8,26,slip,flip=s<0,sub=1,solid=1.54)
        stitch=Cord(letter+'    袖衩  ·  面线')
        for u in [.13,.87]:
            def edge(t):
                # Measure the direction on the curved placket itself. Give the
                # thread radius and 1/16 mm rounding room through deep flexion.
                p,uv,w,ao=slip(u,t)
                du=slip(u+.001,t)[0]-slip(u-.001,t)[0]
                dt=slip(u,t+.001)[0]-slip(u,t-.001)[0]
                n=unit(np.cross(du,dt))
                if np.dot(n,normal(.29+.54*u,wrist-120))<0:n=-n
                return p+.41*n,w
            stitch.add(edge,52,.235,6,3.03)
        for d in [wrist-45,wrist-4.2]:
            stitch.add(lambda t:on(2*pi*t-pi,d,.26,True),84,.32,5,2.84,.72)
        stitch.build()
        def tab(u,t):
            a=.147+.657*u+.069*(1-t)
            d=wrist-48.7+48.1*t
            p,w=on(a,d,1.05+sin(pi*t)*.25,True)
            return p,((d-wrist)/10.85,a*3.34),w,.96
        panel(letter+'    袖袢  ·  Overlap',cuffs,bias,10,7,tab,flip=s<0,sub=1,solid=1.)
        for k,(a,d,scale,band) in enumerate([(.526,wrist-24.,.94,True),(.55,wrist-98.,.78,False)]):
            p,w=on(a,d,1.62 if band else 3.2,band)
            button(letter+' · '+str(k),cuffs,p,normal(a,d),w,scale)
def bodylines():
    sh=Cord('缝头  ·  Sleeve head & yoke',stitches,binding)
    st=Cord('双线  ·  Sleeve head & yoke')
    hem=Cord('卷边  ·  Tail turn',stitches,binding)
    for s in [-1,1]:
        def cap(u):
            a=(u*2-1)*pi
            p,w=hole(a,s)
            return p+.02*v(s,cos(a),sin(a)),w
        sh.add(cap,144,1.35,8)
        def capstitch(u):
            a=(u*2-1)*pi
            p,uv,w,ao=sleeve(s,a,.012)
            return p+.11*v(s,cos(a),sin(a)),w
        st.add(capstitch,140,.31,5,3.6)
        def shoulder(u):
            x=lerp(86,214,u)
            y,z=top(x)
            p=v(s*x,y-.28,z);return p,waist(p)
        sh.add(shoulder,36,1.12)
        st.add(lambda u:(shoulder(u)[0]+v(0,.78,0),shoulder(u)[1]),45,.40,6,3.25)
        def side(u):
            p,uv,w,ao=bodice(s,u*.57,1)
            return p,w
        sh.add(side,62,1.17)
    for f in [1,-1]:
        def roll(u,t=0):
            p,uv,w,ao=bodice(u*2-1,t,f)
            return p,w
        hem.add(lambda u:roll(u,.0007),114,1.03)
        def edg(u):
            p,w=roll(u,.013)
            return p+v(.18*sin(u*pi*2-pi),0,.24*f),w
        st.add(edg,114,.32,5,3.48)
    def yoke(u):
        p,uv,w,ao=bodice(2*u-1,.832,-1)
        return p+v(0,0,-.52),w
    sh.add(yoke,112,.95)
    for t in [.82,.844]:
        def stitch(u):
            p,uv,w,ao=bodice(2*u-1,t,-1)
            return p+v(0,0,-.21),w
        st.add(stitch,108,.30,5,3.4)
    hem.build();sh.build();st.build()
def finish():
    finishSleeve()
    bodylines()
