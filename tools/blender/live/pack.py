"""Build one variant-independent skin and wardrobe transfer per character.

Run after extract.py. The work folder may be deleted after export. The
shipped files contain no clothing, posed frames, machine paths or UI state.
"""
from pathlib import Path
import argparse, gzip, json, struct
import numpy as np
from scipy.spatial import cKDTree
from register import register, sm


class File:
    def __init__(self, tag):
        self.data = bytearray()
        self.map = {}
        self.meta = dict(character=tag, arrays=self.map)

    def add(self, key, value, dtype, scale=1):
        assert key not in self.map
        a = np.asarray(value)
        if not np.isfinite(a).all():raise ValueError(key)
        if dtype[0]!='f':
            a = np.rint(a*scale)
            lim = np.iinfo(dtype)
            if len(a) and (a.min()<lim.min or a.max()>lim.max):
                raise ValueError((key,a.min(),a.max(),lim))
        offset = len(self.data)
        self.data.extend(a.astype('<'+dtype).tobytes())
        self.data.extend(bytes(-len(self.data)%4))
        self.map[key] = [dtype,offset,int(a.size)]

    def delta(self, key, array):
        # Sparse positions and expression corrections, resolution 1/512 mm.
        d = np.rint(array*512.)
        ids = np.where(np.any(d!=0,axis=1))[0]
        if not len(ids):return
        if len(array)>65535:raise ValueError(key)
        self.add(key,np.column_stack([ids.astype(np.int16),d[ids]]),'i2')

    def write(self,path):
        header = json.dumps(self.meta,separators=(',',':')).encode()
        header += b' '*(-len(header)%4)
        raw = b'VLC1'+struct.pack('<I',len(header))+header+self.data
        path.write_bytes(gzip.compress(raw,compresslevel=7,mtime=0))
        print(path,len(raw),'raw bytes,',path.stat().st_size,'compressed')


def unorm(x):
    return np.clip(x,0.,1.)


def wisps(a,tag):
    # Sparse strands at the edge of the silhouette should not use the
    # thickness of a whole lock. Measure local coverage, not distance to
    # the head, so the same rule works along a long wave behind a shoulder.
    counts = a['hair_guides']
    samples = np.linspace(0,1,13)[1:]
    start = np.cumsum(counts)-counts
    indices = start[:,None]+np.rint((counts[:,None]-1)*samples).astype(int)
    points = a['hair_path'][indices]
    edge = a['hair_edge'].astype(bool)
    long = points[:,-1,1]<-150
    for flag,limit in [(False,5.4),(True,11.4)]:
        ids = np.flatnonzero((long==flag) & ~edge)
        if not len(ids):continue
        field = points[ids].reshape(-1,3)
        distance = cKDTree(field).query(field,k=6)[0][:,-1].reshape(len(ids),-1)
        edge[ids[np.sum(distance>limit,axis=1)>=3]]=True
    # Fine hairs at the temples often loop back over the ears, where
    # their neighbours would turn them into an isolated thick hook.
    x,y,z = points.transpose(2,0,1)
    temple = (np.abs(x)>55.) & (z>-82.) & (z<-36.)
    edge |= np.any(temple & (y<(-15. if tag=='M' else -7.)),axis=1)
    return edge


def emit(a,d,out,limits):
    assert set(limits)==set(a['shapes'])
    out.meta.update(origin=d['origin'].tolist(),limits=limits,frames=list(d['shifts']),
                    expression=list(a['expressions']),bones=list(a['bones']),
                    points=len(d['old']),weld=len(a['head_rim']))
    out.meta['attribution'] = ('Derived from Google GNM Head and Body. Modified for Velvet: '
                               'sculpt, topology, blend shapes, rig and bindings. Apache-2.0, see GNM-LICENSE.txt.')
    out.add('cage',d['cage'],'f4')
    out.delta('cage@rest',d['base'])
    for k,v in d['shifts'].items():out.delta('cage@'+k,v)
    # One welded skin. The joint and contour stencils use the same
    # unsplit ids so an open collar cannot separate on a pose change.
    take = d['keep']
    h = len(a['head_p'])
    b = len(a['body_p'])
    out.add('skin.p',d['p'],'f4')
    out.meta['ear'] = np.searchsorted(take,[8959,2831,8524,2396]).tolist()
    quad = np.searchsorted(take,a['quads'])
    assert (take[quad]==a['quads']).all()
    out.add('skin.quads',quad,'u2')
    out.add('skin.ao',unorm(np.r_[a['ao'],np.ones(b)][take]),'u1',255)
    out.add('skin.t',d['t'],'u2')
    out.add('skin.owner',d['triRef']+1,'u2')
    out.add('skin.cage',d['refs'],'u2')
    out.add('skin.bary',d['fraction'],'u2',65535.)
    out.add('skin.attach',d['attach'],'u1',255.)
    out.add('skin.j',np.vstack((a['head_j'],a['body_j']))[take],'u1')
    out.add('skin.w',np.vstack((a['head_w'],a['body_w']))[take],'u1',255.)
    def padded(arr,below=0.):
        return np.concatenate([arr,np.full((b,*arr.shape[1:]),below)])[take]
    face = a['Undertones'].copy()
    body = a['body_tone'].copy()
    tone = np.vstack((face,body))[take]
    # Match the pigment on both sides of the original weld. Retain marks
    # farther down on the arms, palms and individual nail beds.
    bridge = sm(-308,-205,d['p'][:,1])*(~d['head'])
    tone += (np.median(face[a['head_rim']],0)-np.median(body[a['body_rim']],0))*bridge[:,None]
    color = np.column_stack([tone,padded(a['Roughness field'],.61)])
    lip = np.column_stack([padded(a['Vermilion']),padded(sm(-.72,1.1,a['Lip margin']))])
    details = np.column_stack([padded(a[k]) for k in ('Ciliary bed','Palpebral crease','Beard field','Skin microstructure')])
    shadow = np.column_stack([padded(a[k]) for k in ('Upper shadow','Lower shadow','Outer smoke','Wing slope')])
    for name,arr in (('tone',color),('rose',lip),('info',details),('shadow',shadow)):
        out.add('skin.'+name,unorm(arr),'u1',255.)
    for k in a:
        if k.startswith('head@'):out.delta(k.replace('head@','skin@'),padded(a[k]))
    for part in ('eye','cornea','teeth','brow','lash','tear','roots'):
        source = 'head' if part in ('eye','cornea','teeth') else part
        ids,t = np.unique(a[part+'_t'],return_inverse=True)
        out.add(part+'.p',a[source+'_p'][ids],'f4')
        out.add(part+'.t',t,'u2')
        if part in ('eye','cornea'):out.add(part+'.disk',a['Iris coordinate'][ids,:2],'f4')
        if part in ('lash','brow'):
            out.add(part+'.fiber',unorm(a['fibre' if part=='brow' else 'lash'][ids]),'u1',255.)
        for k in a:
            if k.startswith(source+'@'):out.delta(k.replace(source+'@',part+'@'),a[k][ids])
    out.meta['guides'] = len(a['hair_guides'])
    out.add('hair.guides',a['hair_guides'],'u1')
    out.add('hair.edge',wisps(a,out.meta['character']),'u1')
    out.add('hair.path',a['hair_path'],'i2',64.)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--work',type=Path,default=Path('.work/live'))
    parser.add_argument('--output',type=Path,default=Path('public/studio'))
    args = parser.parse_args()
    args.output.mkdir(exist_ok=True,parents=True)
    for tag in ('M','F'):
        with np.load(args.work/(tag+'.npz')) as f:
            data = dict(f)
        source = json.loads((args.work/('input-'+tag+'.json')).read_text('utf8'))
        d = register(data,source,tag)
        out = File(tag)
        emit(data,d,out,source['limits'])
        out.write(args.output/('cast-'+tag+'.vlt'))


if __name__=='__main__':main()
