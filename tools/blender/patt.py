import numpy as np
from paths import WORK as base, read
scene=read('person_M')

def attributes(ob):
    return {k:np.array(x['values']).reshape(-1,x['size']) for k,x in ob['attrs'].items()}

def mesh(name):
    ob=scene['parts'][name] if name in scene['parts'] else read(name)
    return attributes(ob),np.array(ob['indices']).reshape(-1,3),ob

def vec(r):
    return np.array(r).reshape(4,4).T
def rest(name):
    return vec(next(b for b in scene['bones'] if b['name']==name)['rest'])[:3,3]*1000.
