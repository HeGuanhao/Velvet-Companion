from cut import *
# Each row is a real series of stitches, bent into the same pattern as the panel.
class Cord:
    def __init__(self,name,group=stitches,material=sew):
        self.name=name;self.group=group;self.material=material
        self.p=[];self.f=[];self.w=[];self.uv=[]
    def line(self,points,r=.4,n=6,dash=0,ratio=.64):
        ps=[p for p,w in points]
        total=[0]
        for p,q in zip(ps,ps[1:]):total.append(total[-1]+max(.00001,np.linalg.norm(q-p)))
        if dash:
            cnt=max(1,round(total[-1]/dash))
            def value(t):
                i=min(len(total)-2,max(0,int(np.searchsorted(total,t))-1))
                a=(t-total[i])/(total[i+1]-total[i])
                return lerp(ps[i],ps[i+1],a),mixweights(points[i][1],points[i+1][1],a)
            for k in range(cnt):
                self.line([value((k+s)*total[-1]/cnt) for s in [.03,.03+ratio]],r,n)
            return
        ax=None
        for j,(p,w) in enumerate(points):
            d=unit(ps[min(len(points)-1,j+1)]-ps[max(0,j-1)])
            if ax is None:ax=unit(np.cross(d,[0,0,1] if abs(d[2])<.89 else [1,0,0]))
            ax=unit(ax-d*np.dot(ax,d));ay=np.cross(d,ax)
            start=len(self.p)
            for i in range(n):
                a=2*pi*i/n
                self.p.append(p+r*(cos(a)*ax+sin(a)*ay))
                self.uv.append((i/n,total[j]/10))
                self.w.append(flatweights(w))
                if j:
                    k=start+i;l=start+(i+1)%n
                    self.f.append([k-n,l-n,l,k])
            if not j:self.f.append(list(range(start,start+n))[::-1])
        self.f.append(list(range(start,start+n)))
    def add(self,func,count,r=.39,n=5,dash=0,ratio=.63):
        self.line([func(k/count) for k in range(count+1)],r,n,dash,ratio)
    def build(self):
        if self.p:return piece(self.name,self.group,self.material,self.p,self.f,self.uv,self.w)
def lathe(name,group,material,profile,pos,x,y,z,w,n=24):
    p=[];uv=[];f=[]
    for j,(r,h) in enumerate(profile):
        for i in range(n):
            a=2*pi*i/n
            p.append(pos+r*(x*cos(a)+y*sin(a))+h*z)
            uv.append((r*cos(a)/9.,r*sin(a)/9.))
            k=j*n+i;l=j*n+(i+1)%n
            if j:f.append([k-n,l-n,l,k])
    # caps
    f.append(list(range(n))[::-1]);f.append(list(range(len(p)-n,len(p))))
    return piece(name,group,material,p,f,uv,[flatweights(w)]*len(p))
def button(name,group,point,normal,weights,scale=1):
    z=unit(normal);x=unit(np.cross([0,1,0],z));y=np.cross(z,x)
    x=x*scale;y=y*scale;z=z*scale
    lathe(name+'  ·  镶边',group,pearl,[(4.25,.0),(4.94,.68),(4.99,1.82),(4.72,2.21),(4.14,2.32),(3.62,2.13),(3.23,1.43),(2.8,1.35)],point,x,y,z,weights,32)
    lathe(name+'  ·  压痕',group,shade,[(5.16,-.76),(5.45,-.29),(5.45,.0),(4.5,.31)],point,x,y,z,weights,24)
    thread=Cord(name+'  ·  棉线',stitches,lace)
    for a in [-1,1]:
        for b in [-1,1]:
            p=point+x*1.27*a+y*1.27*b
            lathe(name+str(a)+str(b)+'  扣孔',group,bore,[(.78,1.18),(.72,1.44)],p,x,y,z,weights,9)
        thread.add(lambda u:(point+(x*1.27*a+y*1.27)*(u*2-1)+z*(1.45+.91*sin(u*pi)+.14*a),weights),6,.32*scale,5)
    thread.build()
# Collar leaf: a folded roll with a continuous band around the back neck.
# seam control points, grain and upper edge unfold as separate cut pieces.
leaf=[
(0,   30,1474,87,   48,1444,108,    66,1393,133),
(.09, 45,1485,83,   64,1456,105,    88,1422,119),
(.18, 58,1493,71,   77,1469,93,    106,1449,101),
(.27, 67,1500,52,   83,1480,77,    113,1467,88),
(.37, 71,1508,28,   85,1490,46,    110,1480,61),
(.46, 70,1512,7,    85,1496,15,    104,1486,20),
(.57, 63,1515,-15,  81,1494,-24,    98,1480,-37),
(.68, 51,1517,-30,  67,1496,-51,    78,1473,-73),
(.81, 32,1519,-36,  39,1497,-60,    46,1465,-84),
(1.,   0,1519,-37,   0,1497,-59,     0,1464,-78)]
def neckleaf(u,t,s):
    a,b,c=interp(leaf,u).reshape(3,3)
    q=(1-cos(.5*pi*t))*.198+.802*t
    p=lerp(a,c,q)+4*q*(1-q)*(b-.5*(a+c))
    outside=v(sin(u*pi),.18,cos(u*pi))
    p+=outside*(1.2*sin(q*pi)+1.48*sin(pi*min(1,q*5)))
    p[0]*=s
    p[1]+=s*1.6*ss(.4,.0,u)*(1-t*.5)
    mark=min(t*54,(1-t)*46,u*147)
    ao=1-.105*bell((mark-3.4)/1.7)-.065*ss(7,0,mark)
    # bias direction, turns softly towards the nape
    return p,((u*178-t*(28-12*u))/10.85,(q*61+u*44)/10.85),waist(p),ao
def collar():
    seam=Cord('翻领    ·    压线');shadow=Cord('领边    ·    贴边',stitches,binding)
    for s,name in [(1,'L'),(-1,'R')]:
        def inner(u,t):
            a,b,c=interp(leaf,u).reshape(3,3)
            # Lower edge follows both shoulders under the roll.
            foot=interp([(0,22,1431,92),(.18,60,1467,65),(.34,75,1480,45),(.46,78,1485,9),(.60,71,1488,-5),(.77,46,1490,-28),(1,0,1492,-37)],u)
            p=lerp(a,foot,t)
            p[0]*=s
            return p,(u*16,t*2.65),waist(p),.82-.1*t
        panel(name+'    领座  ·  Stand',collars,cotton,39,5,inner,flip=s>0,sub=1,solid=1.15)
        panel(name+'    翻领  ·  Roll',collars,bias,40,16,lambda u,t:neckleaf(u,t,s),flip=s>0,sub=1,solid=1.42,bevel=.38)
        def edge(u,t,delta):
            p,uv,w,ao=neckleaf(u,t,s)
            n=unit(np.cross(neckleaf(u+.0003,t,s)[0]-p,neckleaf(u,t+.0003,s)[0]-p))*(-s)
            return p+n*delta,w
        for side in [False,True]:
            def border(a,d=.0):
                if side:return edge(.019,.043+.9*a,d)
                return edge(.019+.98*a,.953,d)
            seam.add(lambda a:border(a,.17),56,.29,5,2.85,.74)
            shadow.add(lambda a:border(a,-.19),56,.41,5)
    seam.build();shadow.build()
def shirtfront():
    seam=Cord('门襟    ·    双边压线');sh=Cord('门襟    ·    接缝',stitches,binding)
    def placket(u,t):
        x=(u*2-1)*15
        y=lerp(919.5,1399,t)
        d=2.8+.86*sin(pi*u)-.7*bell((abs(x)-10.8)/1.6)
        p,uv,w=chest(x,y,d)
        return p,(x/10.85+.43,y/10.85),w,.99-.19*bell((abs(x)-11.4)/1.75)
    panel('门襟  ·  Folded placket',details,bias,14,74,placket,solid=1.9,bevel=.32)
    for u in [.128,.872]:
        def row(t):
            p,uv,w,ao=placket(u,t)
            return p+v(0,0,.29),w
        seam.add(row,80,.31,5,3.21,.68)
    for u in [0,1]:
        def row(t):
            p,uv,w,ao=placket(u,t)
            return p+v(0,0,-.75),w
        sh.add(row,74,.71)
    seam.build();sh.build()
    for i,y in enumerate([955,1034,1113,1192,1271,1350]):
        p,uv,w=chest(0,y,3.94)
        button('F'+str(i+1),details,p,v(0,0,1),w,.95)
        slot=Cord('F'+str(i+1)+'    ·    扣眼',stitches,shade)
        slot.add(lambda u:(p+v(.4,13.6*(u-.5),.06),w),5,.48)
        slot.build()
def pocket():
    def pattern(u,t,lip=False):
        x=52+86*u
        bottom=1223.+14*(abs(2*u-1)**1.8)+4*abs(2*u-1)**12
        y=lerp(1331,bottom,t) if not lip else 1331-16*t
        dim=min(u*86,(1-u)*86,t*100,(1-t)*100)
        lift=3.+1.14*sin(u*pi)*sin(t*pi)+.78*sin(pi*u)*ss(1286,1331,y)
        if lip:lift=4.6+1.4*sin(pi*u)+.48*sin(t*pi)
        p,uv,w=chest(x,y,lift)
        return p,(uv[0]-.037,uv[1]),w,.98-.12*bell((dim-3.2)/1.3)
    panel('胸袋  ·  Single patch',details,cotton,22,25,pattern,flip=True,sub=1,solid=2.1)
    panel('袋口  ·  Turn-under',details,bias,23,5,lambda u,t:pattern(u,t,True),flip=True,sub=1,solid=1.7)
    edge=Cord('口袋    ·    辑线');sh=Cord('口袋    ·    折边',stitches,binding)
    for lip,u,vv,du,dt in [(True,.017,.859,.966,0),(True,.017,.174,.966,0),(False,.033,.163,0,.795),(False,.967,.163,0,.795),(False,.033,.958,.934,0)]:
        def row(a,d):
            p,uv,w,ao=pattern(u+du*a,vv+dt*a,lip)
            return p+v(0,0,d),w
        edge.add(lambda t:row(t,.31),25,.32,5,3.22)
        sh.add(lambda t:row(t,-.147),25,.42,5)
    edge.build();sh.build()
def necktie():
    for s,name in [(1,'L'),(-1,'R')]:
        def band(u,t):
            x=s*(lerp(56,9,t)+(u-.5)*18)-5*t
            y=lerp(1479,1398,t)-6*u
            z=lerp(65,130,t)+5*sin(pi*t)+2.1*sin(pi*u)
            p=v(x,y,z);w=waist(p)
            return p,(u*2.,t*7.),w,.79+.19*sin(pi*u)
        panel(name+'    围带  ·  Loop',tie,silk,8,17,band,flip=s>0,sub=1,solid=1.9)
    def centre(t):return -6-7.1*sin(pi*t)+5*t
    def blade(u,t):
        half=lerp(12.1,26.5,t)
        x=centre(t)+(2*u-1)*half
        y=1383-306*t-23*t**7*(1-abs(2*u-1))
        q=(u-.452-.06*t)
        dip=5.7*bell(q/.125)*bell(t/.16)
        roll=2.2*bell(q/.46)+1.85*bell((u-.27)/.12)*bell(t/.139)
        d=13+6*ss(.49,.14,t)+6*ss(.65,.96,t)+roll+1.32*cos(q*4)-dip
        p,uv,w=chest(x,y,d)
        return p,(x/10,y/10),w,.78+.21*sin(u*pi)-.31*bell(q/.135)*bell(t/.18)
    panel('领带  ·  Folded blade',tie,silk,18,41,blade,flip=True,sub=1,solid=2.3,bevel=.46)
    def knot(u,t):
        half=lerp(21.2,11.6,t)+2.1*sin(t*pi)
        x=-5.15-2.3*t+(2*u-1)*half
        y=1414-37*t+2.1*sin(u*pi)+1.27*u
        d=16+10.6*(sin(u*pi)**.67)+3.2*sin(t*pi)-1.5*bell((u-.46)/.108)*ss(.58,1,t)
        p=v(x,y,lerp(106,129,t)+d);w=waist(p)
        return p,((y-x*.55)/10,x/10),w,.71+.31*sin(u*pi)-.13*ss(.84,1,t)
    panel('温莎结  ·  Knot',tie,silk,16,13,knot,flip=True,sub=1,solid=6.3,bevel=1.2)
    def pin(u,t):
        x=centre(.34)+u*34-16
        y=1277-5*t+2.21*u
        p,uv,w=chest(x,y,17.22+2.27*sin(u*pi)+.53*sin(t*pi))
        return p,(u,t),w,.86+.14*sin(pi*t)
    panel('细银夹    ·    34 mm',tie,silver,16,5,pin,flip=True,solid=2.6,bevel=.55)
    ins=Cord('银夹    ·    刻线',tie,jet)
    def inlay(u):
        p,_,w,_=pin(.052+u*.838,.73)
        return p+v(0,0,.082),w
    ins.add(inlay,14,.135,5)
    ins.build()
def trim():
    collar()
    shirtfront()
    pocket()
    necktie()
