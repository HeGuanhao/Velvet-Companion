"""Reopen generated .blends offline, count scene data and flag external files."""
import json
from collections import Counter
from pathlib import Path
import sys
import bpy
sys.path.insert(0, str(Path(__file__).parent))
from paths import EDIT, WORK

def examine(path):
    bpy.ops.wm.open_mainfile(filepath=str(path),load_ui=False,use_scripts=False)
    scene=bpy.context.scene
    result={'name':path.name,'objects':len(scene.objects)}
    result['types']=dict(Counter(ob.type for ob in scene.objects))
    result['vertices']=sum(len(m.vertices) for m in bpy.data.meshes)
    result['guides']=sum(len(c.curves) for c in bpy.data.hair_curves)
    result['polygons']=sum(len(m.polygons) for m in bpy.data.meshes)
    result['keys']=sum(len(k.key_blocks) for k in bpy.data.shape_keys)
    result['actions']=len(bpy.data.actions)
    result['images']=len([i for i in bpy.data.images if i.packed_file])
    result['scripts']=len(bpy.data.texts)
    # Only the basenames are useful outside the authoring machine.
    result['external']=sorted(set(Path(p).name for p in bpy.utils.blend_paths(absolute=True,packed=False) if p))
    print(path.name,result['objects'],result['guides'],result['vertices'],result['actions'],result['external'],flush=True)
    return result

rows=[examine(p) for p in sorted(EDIT.glob('*.blend'))]
(WORK/'scenes.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
if not rows or any(not q['objects'] or q['scripts'] or q['external'] for q in rows):
    raise RuntimeError('Inspect the scene manifest in .work/blender/scenes.json')
print('Reopened',len(rows),'independent Blender files')
