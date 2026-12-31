"""Local self-shadow for detachable trim, including the seam underneath.

Run after art re-import so exported edits from Knitwear.blend take the same
path as the generated panels. Store separately to allow a fair comparison
without leaving a pocket-shaped shadow on an untrimmed front.
"""
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).parent))
import bpy
import numpy as np
from surface import select_device
from skin_maps import stream
from paths import record
from meshkit import to_blender
from knitwear import rest,projector
from contact import prep,occlusion,smooth_ao

def bake_campus():
    pts,faces,person=rest()
    depth=projector(pts,faces)
    neck=next(b['world'][13] for b in person['bones'] if b['name']=='Neck')*1000
    _,n,shell,tri,used,remap=prep('top_campus')
    desc,raw=stream('layers_campus')
    count=desc['count']
    p=np.frombuffer(raw,count=count*7,dtype='<f4').reshape(count,7)[:,:3].astype('d')
    p[:,1]=neck-p[:,1]
    p[:,2]+=[depth(x,y) for x,y,z in p]
    ix=np.frombuffer(raw,offset=count*28,dtype='<u2').reshape(-1,3).astype('i')
    detail=to_blender(p)
    # The solver pins the opening and breast. The pocket and waistband
    # move with the shell, so use the panel-space reference for both.
    ao=occlusion(np.concatenate([shell,detail]),np.concatenate([tri,ix+len(shell)]))
    if not np.isfinite(ao).all() or np.mean(ao)<.33 or np.std(ao)<.02:
        raise ValueError('Check AO orientation on front panels')
    under=np.ones(n,dtype='f')
    under[used]=smooth_ao(ao[:len(shell)],tri)[remap]
    over=smooth_ao(ao[len(shell):],ix)
    output=np.concatenate([under,over])
    record('sewing_campus',dict(shell=n,parts=count,distanceMM=17,source='Cycles'),
           np.rint(np.clip(output,0.,1.)*255).astype('u1').tobytes())
    print('STITCH AO •',n,'shell +',count,'panel samples. Medians',float(np.median(under)),float(np.median(over)))
    for r in desc['parts']:
        values=over[r['start']:r['start']+r['count']]
        print(r['label'],np.round(np.percentile(values,[5,50,90]),2))

def bake_satin():
    desc,raw=stream('gores_satin')
    n=desc['sides']
    points=np.frombuffer(raw,dtype='<f4').reshape(-1,3)
    # Same winding as the assembled shell, including the closing seam.
    i=np.arange(n*desc['rows'])
    k=i+1-n*(i%n==n-1)
    faces=np.stack((i,i+n,k,k,i+n,k+n),axis=-1).reshape(-1,3).astype('i')
    val=smooth_ao(occlusion(to_blender(points),faces),faces)
    if not np.isfinite(val).all() or np.mean(val)<.58 or np.std(val)<.003:
        raise ValueError('Check satin seam normals')
    print('SATIN AO',len(points),np.round(np.percentile(val,[0,5,50,100]),3))
    record('sewing_satin',dict(count=len(points),distanceMM=17,source='Cycles'),
           np.rint(np.clip(val,.22,1.)*255).astype('u1').tobytes())

if __name__=='__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True)
    select_device('cpu' in sys.argv)
    bake_campus()
    bake_satin()
