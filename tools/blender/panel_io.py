"""Evaluate the garment in its rest pose, retaining UVs and skin weights."""
import json
import bpy
import numpy as np

def write_panels(base,objs,names,spec,file='look'):
    bpy.context.view_layer.update()
    graph=bpy.context.evaluated_depsgraph_get()
    records=[];raw=bytearray()
    def add(a,dtype='<f4'):
        off=len(raw)
        raw.extend(np.ascontiguousarray(a,dtype=dtype).tobytes())
        assert len(raw)%4==0
        return [off,(len(raw)-off)//np.dtype(dtype).itemsize]
    for obj in objs:
        ev=obj.evaluated_get(graph);m=ev.to_mesh(preserve_all_data_layers=True,depsgraph=graph)
        n=len(m.vertices);m.calc_loop_triangles()
        def arr(b,k,n,d=np.float32):
            a=np.empty(n,d);b.foreach_get(k,a.reshape(-1));return a
        p=arr(m.vertices,'co',(n,3));p=p[:,(0,2,1)];p[:,2]*=-1
        normal=arr(m.vertices,'normal',(n,3));normal=normal[:,(0,2,1)];normal[:,2]*=-1
        tex=np.zeros((n,2),np.float32)
        if m.uv_layers:
            tex[arr(m.loops,'vertex_index',len(m.loops),np.int32)]=arr(m.uv_layers.active.data,'uv',(len(m.loops),2))
        idx=arr(m.loop_triangles,'vertices',(len(m.loop_triangles),3),np.int32)
        ao=arr(m.attributes['wash'].data,'value',n) if 'wash' in m.attributes else np.ones(n)
        indices=np.zeros((n,4),np.uint16);weights=np.zeros((n,4),np.float32)
        bn=[names.index(k.name) for k in obj.vertex_groups]
        for j,vert in enumerate(m.vertices):
            for k,g in enumerate(sorted(vert.groups,key=lambda x:x.weight,reverse=True)[:4]):
                indices[j,k]=bn[g.group];weights[j,k]=g.weight
        total=weights.sum(axis=1)
        assert total.min()>.01,(obj.name,'weightless')
        weights/=total[:,None]
        assert np.isfinite(p).all()
        records.append(dict(name=obj.name,material=m.materials[0].name,position=add(p),normal=add(normal),uv=add(tex),wash=add(ao),skinIndex=add(indices,'<u2'),skinWeight=add(weights),index=add(idx,'<u4')))
        ev.to_mesh_clear()
    meta={'parts':records,'materials':spec,'bones':names}
    (base/(file+'.dat')).write_bytes(raw)
    (base/(file+'.json')).write_text(json.dumps(meta,ensure_ascii=False),encoding='utf8')
    print('CUT',len(objs),'objects',sum(o['index'][1]//3 for o in records),'tri',len(raw),'bytes',flush=True)
