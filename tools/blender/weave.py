"""Build an editable loom and bake dye-independent yarn relief from its curves.
Pattern space is a periodic square. Depth is in yarn spacings.
"""
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).parent))
import bpy
import numpy as np
from meshkit import group,material,new_scene,view_at,xyz,to_blender
from paths import EDIT,record

# (repeats across the sample, rows, pattern, thread thickness / spacing)
cloth={
    'cotton':(28,28,'plain',.49),
    'wool':(32,32,'twill',.485),
    'silk':(40,40,'satin',.48),
    'denim':(32,32,'denim',.50),
    'tweed':(20,20,'basket',.51),
    'rib':(12,16,'knit',.151),
    'cable':(10,12,'knit',.174),
    'jersey':(18,24,'knit',.167),
    'velvet':(26,26,'pile',.404),
}
def crossing(i,j,pattern):
    if pattern in ('plain','pile'):return (i+j)%2==0
    if pattern=='twill':return (i-j)%4<2
    if pattern=='satin':return (i+3*j)%5!=0
    if pattern=='denim':return (i+j)%4!=0
    return (i//2+j//2)%2==0

def routes(spec):
    count,rows,pattern,thickness=spec
    if pattern=='knit':
        t=np.linspace(.0,count,1+90*count)
        w=2*np.pi*t
        for j in range(rows):
            # Knit and purl loops. Narrow the neck where the next loop
            # emerges from behind and pull the shoulders over each other.
            x=(t+.255*np.sin(w)-.083*np.sin(2*w))/count
            y=(j+.44-.88*np.cos(w))/rows
            z=.215*np.cos(2*w+.2)-.05*np.cos(w)
            yield xyz(x,y,z),j
    else:
        for axis in (0,1):
            t=np.linspace(.0,count,1+10*count)-.5
            q=t-.5
            m=np.floor(q).astype(int)
            w=.5-.5*np.cos(np.pi*(q-m))
            for j in range(count):
                b=(j+.5)/count
                over=lambda k:crossing(j,k,pattern) if axis==0 else ~crossing(k,j,pattern)
                z=(over(m)*(1.-w)+over(m+1)*w-.5)*.641
                yield xyz(b,t/count,z) if axis==0 else xyz(t/count,b,z),j+axis*count
        if pattern=='pile':
            # Cut ends rise above the backing and lean down the length
            # of the panel. Irregular tips break up the plain weave.
            rng=np.random.default_rng(6781)
            t=np.linspace(0,1,6)
            for j in range(rows):
                for i in range(count):
                    for k in range(3):
                        lean=rng.uniform(.19,.59)
                        x=i+(k+.5)/3+rng.uniform(-.141,.141)+rng.uniform(-.24,.24)*t
                        y=j+rng.random()-lean*t*t
                        z=.16+rng.uniform(.6,1.14)*t
                        yield xyz(x/count,y/rows,z),i

def spool(name,spec,slot):
    n,rows,pattern,r=spec
    side=90.
    collection=group(name.title()+' • yarn')
    rng=np.random.default_rng(420+slot)
    sources=[]
    for direction,color in enumerate(['b9a598','e6dcd3']):
        threads=bpy.data.curves.new(name+(' • weft' if direction else ' • warp'),'CURVE')
        threads.dimensions='3D'
        threads.resolution_u=1
        threads.bevel_depth=.001*side*r/n
        threads.bevel_resolution=2
        obj=bpy.data.objects.new(threads.name,threads)
        obj.location=(.111*(slot%4-2),0.,.119*(.5-slot//4))
        collection.objects.link(obj)
        threads.materials.append(material(name+str(direction),color))
        sources.append(threads)
    curves=[]
    for strand,j in routes(spec):
        direction=j%2 if pattern=='knit' else int(j>=n)
        spline=sources[direction].splines.new('POLY')
        path=to_blender(strand*[side,side,side/n])
        count=len(path)
        spline.points.add(count-1)
        spline.points.foreach_set('co',np.column_stack((path,np.ones(count,'f'))).ravel())
        width=1.+rng.uniform(-.046,.046)
        spline.points.foreach_set('radius',np.full(count,width,np.float32))
        points=np.empty((count,4),'f')
        spline.points.foreach_get('co',points.ravel())
        line=points[:,(0,2,1)]*[1000/side,1000/side,-n*1000/side]
        curves.append((line,r*width,direction))
    return curves

def heather(rng,size,nap):
    """Short fibres within neighbouring yarns catch different amounts of dye.
    Filter a wraparound field in thread space. Do not introduce another
    repeating stripe in the height or normal channels.
    """
    freq=np.fft.fftfreq(size)
    def sample(x,y):
        dye=rng.standard_normal((size,size))
        filt=np.exp(-2*np.pi**2*((freq[None,:]*x)**2+(freq[:,None]*y)**2))
        strand=np.fft.ifft2(np.fft.fft2(dye)*filt).real
        return strand/strand.std()
    strands=.84*sample(2.4,8.)+.53*sample(9.,2.7)
    if nap:
        strands=.51*strands+.82*sample(5.,14.5)
    return np.clip(strands,-2.4,2.4)

def bake(name,spec,routes,slot):
    size=384
    n,rows,pattern,thick=spec
    rng=np.random.default_rng(559+slot)
    # Splat the top of each bevel, wrapping the thread around each repeat.
    depth=np.full(size*size,-1.,np.float32)
    tint=np.zeros_like(depth)
    for line,radius,axis in routes:
        p=line*size
        seg=np.maximum(1,np.ceil(np.linalg.norm(np.diff(p[:,:2],axis=0),axis=1)*1.18)).astype(int)
        lengths=seg.cumsum()
        base=np.arange(lengths[-1])
        ids=lengths.searchsorted(base,side='right')
        t=(base-lengths[ids])/seg[ids]+1.
        x,y,z=(p[ids]*(1.-t[:,None])+p[ids+1]*t[:,None]).T
        rad=radius*size/n
        step=int(np.ceil(rad))
        samples=np.arange(-step,step+1)
        v,u=np.meshgrid(samples,samples,indexing='ij')
        i=np.rint(x).astype(int)[:,None]+u.ravel()
        j=np.rint(y).astype(int)[:,None]+v.ravel()
        d=rad**2-(i-x[:,None])**2-(j-y[:,None])**2
        live=d>0
        idx=(i[live]%size)+size*(j[live]%size)
        height=((np.sqrt(np.maximum(d,0.))*n+z[:,None])/size)[live]
        np.maximum.at(depth,idx,height)
        tone=rng.uniform(-.15,.15)+(axis-.5)*(.48 if pattern=='denim' else .18)
        tint[idx[height>=depth[idx]]]=tone
    z=depth.reshape((size,size))
    fill=np.percentile(z,1.5)
    z=np.maximum(fill,z)
    z=(4*z+sum(np.roll(z,t,axis=a) for a in range(2) for t in (-1,1)))/8.
    z=(z-z.mean())/max(.04,z.std())
    z=np.clip(z,-2.3,2.3)
    if pattern=='basket':
        # Bouclé has short loops over a thicker group of warp yarns.
        # Keep their distribution periodic so that arm seams stay closed.
        curls=heather(rng,size,False)
        knots=np.clip(curls-.7,0,1.25)
        z=.79*z+.64*knots
        tint+=.107*curls.ravel()
    if pattern=='pile':
        # Downsample the short tips as clusters. No isolated black holes
        # between yarns and no hard grid when the actor shrinks.
        clusters=rng.standard_normal(z.shape)
        for _ in range(6):
            clusters=(clusters*2+sum(np.roll(clusters,d,a) for a in (0,1) for d in (-1,1)))/6
        # Lay the ends in the warp direction. Preserve a finer secondary
        # tuft so the highlight is broken up at a dressing-room distance.
        nap=.65*clusters+.175*(np.roll(clusters,3,0)+np.roll(clusters,-3,0))
        z=.29*z+.61*nap/nap.std()+.18*heather(rng,size,True)
        tint*=.37
    fiber=rng.normal(0,.065,z.shape)
    z+=fiber
    def gradient(axis):
        return (np.roll(z,1,axis=axis)-np.roll(z,-1,axis=axis))*size/n*.5
    tint=tint.reshape(z.shape)+fiber+rng.normal(0,.033,z.shape)
    if name in ('wool','velvet'):
        pile=name=='velvet'
        tint=.62*tint+(.117 if pile else .133)*heather(rng,size,pile)
    streams=np.stack((.5+z*.185,.5+gradient(1)*.039,.5+gradient(0)*.039,.5+tint),axis=-1)
    raw=np.clip(np.rint(streams*255),0,255).astype('u1')
    record('weave_'+name,{'size':size,'threads':[n,rows],'pattern':pattern},raw.tobytes())
    print(name,pattern,len(routes),raw.shape)
if __name__=='__main__':
    new_scene('Velvet • Material library')
    for k,(name,spec) in enumerate(cloth.items()):
        bake(name,spec,spool(name,spec,k),k)
    view_at((-.01,0,0),.395)
    bpy.ops.wm.save_as_mainfile(filepath=str(EDIT/'Loom.blend'),compress=True)
