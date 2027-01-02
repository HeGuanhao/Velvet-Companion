"""Register the Blender skin to the wardrobe's *bind pose*, not to an outfit.

All calculations here are in mm. The garment rig is a transfer cage. Its
anatomical ids, UV cuts, triangle order and clothing attachments are stable.
No production layer depends on a posed or dressed screenshot.
"""
import json
import numpy as np
from scipy.sparse import csr_matrix, diags, eye
from scipy.sparse.linalg import spsolve
from scipy.spatial import cKDTree


def sm(a,b,x):
    t = np.clip((x-a)/(b-a),0,1)
    return t*t*(3-2*t)


def graph(t,n):
    pairs = np.vstack((t[:,[0,1]],t[:,[1,2]],t[:,[2,0]]))
    a = csr_matrix((np.ones(len(pairs)),pairs.T),shape=(n,n))
    a = a+a.T
    a.data[:] = 1.
    return a


def avg(g):
    return diags(1./np.maximum(1,np.asarray(g.sum(1)).ravel())) @ g


def normals(p,t):
    n = np.zeros_like(p)
    a,b,c = p[t].transpose(1,0,2)
    w = np.cross(b-a,c-a)
    for k in t.T:np.add.at(n,k,w)
    return n/np.maximum(1.e-9,np.linalg.norm(n,axis=1,keepdims=True))


def rotations(g,x,y):
    # Local Procrustes estimate. Use a neighbourhood, not a single
    # underdetermined tangent triangle at a knuckle or the elbow crease.
    a = avg(g)
    cross = (y[:,:,None]*x[:,None,:]).reshape(-1,9)
    xx,yy = x.copy(),y.copy()
    for _ in range(5):
        xx,yy,cross = a@xx,a@yy,a@cross
    cov = cross.reshape(-1,3,3)-yy[:,:,None]*xx[:,None,:]
    u,_,v = np.linalg.svd(cov)
    u[:,:,2] *= np.linalg.det(u@v)[:,None]
    return u@v


def rotate(r,x):
    return np.einsum('nij,nj->ni',r,x)


def bind_body(a,old):
    x,t,src = a['body_p'].astype(float),a['body_t'],a['source']
    # -2 denotes a new sculpt sample on an edge or at a quad centre.
    # -1 denotes four new loops joining this body to the portrait.
    coarse,extra,join = src>=0,src==-2,src==-1
    g = graph(t,len(x))
    ref = np.zeros_like(x)
    ref[coarse] = old[src[coarse]]
    ref[extra] = avg(g[extra][:,coarse])@ref[coarse]
    assert np.min(np.asarray(g[extra][:,coarse].sum(1)))>=2
    # The neck band has no original ids. Pin its inner boundary to the
    # portrait and propagate the shoulder displacement through the band.
    anchor = np.flatnonzero(~join)
    lock = np.union1d(anchor,a['body_rim'])
    free = np.setdiff1d(np.arange(len(x)),lock)
    ref[a['body_rim']] = x[a['body_rim']]
    lap = eye(len(x),format='csr')-avg(g)
    ref[free] = x[free]+spsolve(lap[free][:,free],-lap[free][:,lock]@(ref[lock]-x[lock]))
    r = rotations(g,x,ref)
    # Transfer differential detail in the local frame. A soft positional
    # constraint retains the runtime joint centres (old hands are raised,
    # palms rotated and elbows flexed relative to Blender's relaxed rest).
    i,j = g.nonzero()
    edges = x[i]-x[j]
    diff = .5*(rotate(r[i],edges)+rotate(r[j],edges))
    b = np.zeros_like(x)
    np.add.at(b,i,diff)
    reg = .094+.40*sm(385,532,abs(ref[:,0]))+.26*sm(-1370,-1570,ref[:,1])
    m = diags(reg+np.asarray(g.sum(1)).ravel())-g
    q = spsolve(m.tocsr(),b+reg[:,None]*ref)
    delta = q-ref
    # Attenuate large changes close to the rigid joints and footwear.
    # Do not let a newly sculpted deltoid move the sleeve attachment line.
    limit = 13.-9.*sm(357,539,abs(ref[:,0]))-10.*sm(-1300,-1470,ref[:,1])
    length = np.maximum(.0001,np.linalg.norm(delta,axis=1))
    delta *= (np.tanh(length/limit)*limit/length)[:,None]
    lim = sm(-155,-226,ref[:,1])+sm(119,233,abs(ref[:,0]))
    q = ref + delta * np.minimum(lim,1.)[:,None]
    cage = old.copy()
    cage[src[coarse]] = q[coarse]
    shifts = {}
    for key in a['frame']:
        d = np.zeros_like(old)
        d[src[coarse]] = rotate(r,a['body@'+key])[coarse]
        shifts[str(key)] = d
    return q,cage,shifts


def project(p,t,x,norm=None):
    """Return the closest triangle and barycentric coordinates. Clamp each
    outside projection to its closest edge, including obtuse triangles."""
    tri = p[t]
    tree = cKDTree(tri.mean(1))
    normal = np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0])
    normal /= np.maximum(1.e-8,np.linalg.norm(normal,axis=1,keepdims=True))
    hits,weights = [],[]
    dot = lambda a,b:np.sum(a*b,axis=-1)
    for start in range(0,len(x),1750):
        s = slice(start,start+1750)
        b = x[s,None]
        ids = tree.query(x[s],k=14)[1]
        a,u,v = tri[ids].transpose(2,0,1,3)
        ab,ac,ap = u-a,v-a,b-a
        d0,d1,d2 = dot(ab,ab),dot(ab,ac),dot(ac,ac)
        d3,d4 = dot(ab,ap),dot(ac,ap)
        den = np.maximum(d0*d2-d1*d1,1.e-11)
        j,k = (d2*d3-d1*d4)/den,(d0*d4-d1*d3)/den
        w = np.stack((1.-j-k,j,k),axis=-1)
        best = np.where(w.min(2)>=0,dot(ap-j[:,:,None]*ab-k[:,:,None]*ac,ap-j[:,:,None]*ab-k[:,:,None]*ac),1.e12)
        for i0,i1,head,d in ((0,1,a,ab),(0,2,a,ac),(1,2,u,v-u)):
            r = np.clip(dot(b-head,d)/np.maximum(1.e-9,dot(d,d)),0,1)
            z = b-head-r[:,:,None]*d
            err = dot(z,z)
            ok = err<best
            w[ok] = 0.
            w[:,:,i0][ok] = 1.-r[ok]
            w[:,:,i1][ok] = r[ok]
            best[ok] = err[ok]
        if norm is not None:
            best += 6.*np.maximum(0.,.45-dot(normal[ids],norm[s,None]))
        row = np.arange(len(b))
        take = best.argmin(1)
        hits.append(ids[row,take])
        weights.append(w[row,take])
    return np.concatenate(hits),np.vstack(weights)


def register(a,source,tag):
    # Align crown and cervical centres, not the nose tip. The new eye
    # plane sits farther forward relative to the neck than the old one.
    origin = np.array(source['origin']) + ([0.,10.,-19.] if tag=='M' else [0.,7.,-8.])
    old = np.asarray(source['positions']).reshape(-1,3)-origin
    aliases = np.asarray(source['aliases'])
    old_t = aliases[np.asarray(source['indices']).reshape(-1,3)]
    q,cage,shifts = bind_body(a,old)
    # The previous cage also has anchors inside the replaced collar.
    # Extend boundary displacements to those anchors, with a smooth fade
    # below the jaw. An isolated shoulder-slider offset causes pinching.
    extend = (old[:,1]<-107.) & ~np.isin(np.arange(len(old)),a['source'])
    g = avg(graph(old_t,len(old)))[extend]
    def spread(delta):
        for _ in range(14):delta[extend] = .96*(g@delta)
        return delta
    cage = old + spread(cage-old)
    for vector in shifts.values():spread(vector)
    head = a['head_p'].astype(float)
    hb,bb = a['head_rim'],a['body_rim']
    dist,index = cKDTree(head[hb]).query(a['body_p'][bb])
    assert dist.max()<.02
    match = hb[index]
    # Join the 110 pairs exactly. One triangle list drives both mask states
    # and the same interpolants drive the skin and all of its normal splits.
    mapping = np.arange(len(q))+len(head)
    mapping[bb] = match
    t = np.vstack((a['head_t'],mapping[a['body_t']]))
    keep,inv = np.unique(t,return_inverse=True)
    t = inv.reshape(-1,3)
    x = np.vstack((head,q))[keep]
    src = np.r_[np.full(len(head),-1),a['source']][keep]
    h = keep<len(head)
    # Attach the new throat and clavicles to the live neck opening. For
    # fitted collars the old surface is the maximum permitted envelope.
    # Keep the jaw, ears and all expressive landmarks exactly as drawn.
    anchor = (src==-1)
    attach = sm(-131.,-184.,x[:,1])
    attach[~anchor] = 1.
    selected = anchor & (attach>0)
    zone = np.flatnonzero((cage[old_t].mean(1)[:,1]<-101.)&(cage[old_t].mean(1)[:,1]>-435.))
    smooth = avg(graph(t,len(x)))
    normal = normals(x,t)
    move = np.zeros_like(x)
    target = x.copy()
    # The relaxed shoulder and the A-pose have a slightly different rake.
    # Fit the four seam loops first; use the surface normal to avoid
    # shrinking the neck along the direction of its length.
    for _ in range(4):
        ids,w = project(cage,old_t[zone],target[selected],normal[selected])
        goal = (cage[old_t[zone[ids]]]*w[:,:,None]).sum(1)
        move[selected] += goal-target[selected]
        for k in range(6):move = .48*move+.52*(smooth@move)
        move[~anchor] = 0
        target = x+attach[:,None]*move
    # A turtleneck needs the fitted envelope at its base, but pulling the
    # middle of the throat into that cage creates a narrow dent, especially
    # in side light. Preserve the approved profile until the collar starts.
    preserve = sm(-190.,-153.,x[:,1])*sm(108.,67.,np.abs(x[:,0]))*anchor
    x = target + (x-target)*preserve[:,None]
    # Every original body point follows exactly, extra samples carry the
    # new high-frequency sculpt residue on top of the interpolated cage.
    ids,w = project(cage,old_t,x,normal)
    refs = old_t[ids]
    direct = src>=0
    refs[direct] = src[direct,None]
    w[direct] = [1.,0.,0.]
    # Feeding through a UV split must not change the source-space ids.
    triRef = np.full(len(t),-1,'i')
    flexible = (attach[t].mean(1)>.48)
    triRef[flexible] = project(cage,old_t,x[t[flexible]].mean(1),normal[t[flexible]].mean(1))[0]
    # Keep the crown and jaw on Head. Neck skinweights are blended from
    # the approved rig to the attachment stencil in the game.
    print(tag,'surface',len(x),len(t),'max displacement mm',
          np.round(np.max(np.abs(cage-old),axis=0),2),'rim error',round(float(dist.max()),4))
    return dict(p=x,t=t,src=src,keep=keep,head=h,cage=cage,origin=origin,refs=refs,
                fraction=w,attach=attach,triRef=triRef,shifts=shifts,base=cage-old,old=old)
