"""All paths are relative to this checkout, including Blender's working files."""
from pathlib import Path
import json
ROOT = Path(__file__).resolve().parents[2]
WORK = ROOT / '.work' / 'blender'
BASE = WORK / 'base'
EDIT = WORK / 'edit'
RAW = WORK / 'bake'
OUT = ROOT / 'public' / 'studio'
for p in (EDIT, RAW, OUT):
    p.mkdir(parents=True, exist_ok=True)

def load(path):
    return json.loads(path.read_bytes())

def read(file):
    return load(BASE / (file + '.json'))

def record(key, header, data):
    """One little endian stream per asset. The deployment pack is written by bundle.py."""
    import struct
    header = json.dumps(header, ensure_ascii=False, separators=(',', ':')).encode()
    header += b' ' * ((-len(header)) % 4)
    (RAW / (key + '.bin')).write_bytes(struct.pack('<I', len(header)) + header + data)
