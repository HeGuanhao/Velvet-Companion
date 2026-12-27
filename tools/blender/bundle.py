"""Pack Blender assets as one aligned, deterministic stream for the offline client."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import gzip
import json
import struct
from paths import RAW, OUT

def pack():
    table = {}
    blob = bytearray()
    for file in sorted(RAW.glob('*.bin')):
        data = file.read_bytes()
        table[file.stem] = [len(blob),len(data)]
        blob += data
        blob += b'\0' * ((-len(blob)) % 4)
    if not table:
        raise ValueError('Missing Blender bake')
    index = json.dumps(table, sort_keys=True, separators=(',',':')).encode()
    index += b' ' * ((-len(index)) % 4)
    data = b'VLT1'+struct.pack('<I',len(index))+index+blob
    packed = bytearray(gzip.compress(data, compresslevel=7, mtime=0))
    # Python 3.11–3.12 may return a platform-specific gzip OS byte.
    packed[9] = 255
    (OUT/'wardrobe.vlt').write_bytes(packed)
    print('Blender library:',len(table),'entries,',len(data),'bytes ->',len(packed),'bytes')

if __name__=='__main__':
    pack()
