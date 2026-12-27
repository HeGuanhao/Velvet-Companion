"""Editable Blender Curves geometry is also the source for the in-game fibre renderer."""
import bpy
import numpy as np
import struct
from paths import record

FINISH = ('silk', 'fringe', 'temple', 'neck', 'nap', 'ribbon', 'lining', 'loose', 'baby', 'fine', 'sheet', 'gather')

def to_blender(p):
    return p[..., (0,2,1)] * np.array([.001,-.001,.001])

def to_avatar(p):
    return p[..., (0,2,1)] * np.array([1000,1000,-1000])

def attribute(data, name, values, domain='CURVE', kind='FLOAT'):
    att = data.attributes.get(name) or data.attributes.new(name, kind, domain)
    arr = np.ascontiguousarray(values, np.int32 if kind=='INT' else np.float32)
    att.data.foreach_set('vector' if kind=='FLOAT_VECTOR' else 'value', arr.ravel())

def curves(name, parent, lengths, points, radii, material):
    geo = bpy.data.hair_curves.new(name)
    geo.add_curves(lengths.tolist())
    attribute(geo, 'position', to_blender(points), 'POINT', 'FLOAT_VECTOR')
    attribute(geo, 'radius', radii * .001, 'POINT')
    geo.materials.append(material)
    geo.update_tag()
    ob = bpy.data.objects.new(name, geo)
    parent.objects.link(ob)
    return ob

def put(name, parent, guides, mat, rim=False):
    if not guides:
        return
    lengths = np.array([len(g['points']) for g in guides])
    points = np.array([p for g in guides for p in g['points']])
    steps = np.arange(len(points)) - np.repeat(lengths.cumsum() - lengths, lengths)
    t = steps / np.repeat(lengths-1, lengths)
    sizes = np.array([g['radius'] for g in guides])
    rad = np.repeat(sizes, lengths)*(.21 + .16*np.sin(np.pi*t))*(1-.92*t**3)
    ob = curves(name, parent, lengths, points, rad, mat)
    data = ob.data
    attribute(data,'width_mm',sizes)
    attribute(data,'tone',[g['tone'] for g in guides])
    attribute(data,'fibre_finish',[FINISH.index(g['finish']) for g in guides],kind='INT')
    for key in ['anchor', 'end', 'shoulder', 'tie']:
        attribute(data,key,[g.get(key,0) for g in guides])
    ob['rim'] = rim
    return ob

def get(data,key,integer=False):
    out = np.empty(len(data.curves), np.int32 if integer else np.float32)
    data.attributes[key].data.foreach_get('value', out)
    return out

def export_groom(group):
    """Round-trip the actual Blender points. Per-curve constraints survive sculpting."""
    raw = bytearray()
    total = core = 0
    for obj in sorted(group.objects, key=lambda o:(o['rim'],o.name)):
        g = obj.data
        p = np.empty((len(g.points),3), np.float32)
        g.attributes['position'].data.foreach_get('vector', p.ravel())
        p = to_avatar(p)
        assert np.isfinite(p).all() and np.abs(p).max() < 1023
        p = np.rint(p*32).astype('<i2')
        starts = np.empty(len(g.curves)+1, np.int32)
        g.curve_offset_data.foreach_get('value',starts)
        radius,tone,anchor,end,shoulder,tie = [get(g,k) for k in ('width_mm','tone','anchor','end','shoulder','tie')]
        flags = get(g,'fibre_finish',True) + 16*(shoulder>.5) + 32*(tie>.5)
        for i,(a,b) in enumerate(zip(starts,starts[1:])):
            assert 2 <= b-a < 256
            raw.extend(struct.pack('<BBHHhh',b-a,int(flags[i]),round(float(radius[i])*4096),
                       round(float(tone[i])*16384),round(float(anchor[i])*1024),round(float(end[i])*1024)))
            raw.extend(p[a:b].tobytes())
        total += len(g.curves)
        if not obj['rim']:
            core += len(g.curves)
    info = {'finish':FINISH, 'cover':[bool(i) for i in group['cover']], 'core':core, 'count':total}
    record(group['sku'],info,raw)
    print(group['sku'],group.name,total,'guides',len(raw),'bytes',flush=True)
