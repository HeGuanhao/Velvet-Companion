"""Close-up assets from the high-detail masters. Bakes only intrinsic AO,
never the colour or shadow of a preview outfit, hair, or accessories."""
import numpy as np
import bpy
from readers import read, occlusion, attrib


def strands(out,ob,key):
    # Keep every shaft and all 12 authored stations. Project the round
    # section onto a ribbon, not a single brow line. Each pair shares its
    # entire expression and shape vector (including blink correctives).
    sides = 5 if key=='brow' else 4
    p = out[key+'_p'].reshape(-1,12,sides,3)
    centre = p.mean(2)
    r = np.linalg.norm(p[:,:,0]-centre,axis=-1)
    along = np.gradient(centre,axis=1)
    toward = np.tile(np.array([0.,.22 if key=='lash' else .0,1.]),(*r.shape,1))
    across = np.cross(along,toward)
    across /= np.maximum(np.linalg.norm(across,axis=-1,keepdims=True),1.e-7)
    half = across*r[:,:,None]*(1.63 if key=='brow' else 1.30)
    out[key+'_p'] = np.stack([centre-half,centre+half],axis=2).reshape(-1,3)
    tint = 'fibre' if key=='brow' else 'lash'
    out[tint] = np.repeat(out[tint].reshape(-1,sides).mean(1),2)
    for k in list(out):
        if k.startswith(key+'@'):
            out[k] = np.repeat(out[k].reshape(-1,sides,3).mean(1),2,axis=0)
    ids = np.arange(2*r.size).reshape(-1,12,2)
    strip = ids[:,:-1,0].reshape(-1)
    out[key+'_t'] = (strip[:,None]+np.array([0,1,2,2,1,3])).reshape(-1,3)


def detail(out,face):
    mesh=face.data
    q=read(mesh.polygons,'vertices',4,'i')
    m=read(mesh.polygons,'material_index',1,'i')
    q=q[(m==0)&~attrib(mesh,'Bust only')[q].any(1)]
    out['quads']=q
    p=out['head_p']*.001
    t=np.concatenate([out['head_t'],out['eye_t'],out['teeth_t']])
    out['ao']=occlusion(p,t,.023,88,.12)
    print('AO',np.percentile(out['ao'],[0,25,75,100]))
    # Keep all follicles and eyelash roots available to the artist.
    for k in ['brow','lash']:strands(out,None,k)


def groom(out,sc,male,dep):
    # Read the high groom with the rig in rest pose. Use stratified sampling
    # so the nape, temporal hairline, loose tips and main body all survive.
    rng=np.random.default_rng(246)
    fields=[]
    for ob in sc.objects:
        if ob.type!='CURVES' or ob.hide_render or ob.name.startswith('Stubble'):continue
        obj=ob.evaluated_get(dep)
        data=obj.data
        count=len(data.curves)
        if not count:continue
        size=len(data.points)//count
        assert count*size==len(data.points)
        p=read(data.points,'position').reshape(-1,size,3)
        a=np.asarray(obj.matrix_world)
        p=(p@a[:3,:3].T+a[:3,3])[:,:,[0,2,1]]*[1000.,1000.,-1000.]
        p=p[np.linalg.norm(np.ptp(p,axis=1),axis=1)>1.95]
        label=ob.name.lower()
        edge=any(k in label for k in ('downy','fine border','wisp','vellus','baby','flyaway','tendril','glint','loose tip','broken part','loose end','silhouette','individual','halo','taper','downy','root lustre','sunlit','escaped','fine sweep','fine border','thread','irregular','sideburn','baby hair'))
        nape=any(k in label for k in ('nape','temple','sideburn','rear'))
        if len(p):fields.append((ob.name,p,(1.22 if nape else .83 if edge else 1.)*len(p),edge))
    total=sum(f[2] for f in fields)
    groups=[]
    for label,p,w,edge in fields:
        take=min(len(p),max(12,round((7400 if male else 5100)*w/total)))
        rows=rng.choice(len(p),take,replace=False)
        path=p[rows]
        stations=min(path.shape[1],16 if male else 34)
        points=path[:,np.round(np.linspace(0,path.shape[1]-1,stations)).astype(int)]
        print(label,len(p),'->',len(points),stations)
        groups.extend((line,edge) for line in points)
    rng.shuffle(groups)
    out['hair_path']=np.concatenate([p for p,e in groups])
    out['hair_guides']=np.array([len(p) for p,e in groups])
    out['hair_edge']=np.array([int(e) for p,e in groups])
