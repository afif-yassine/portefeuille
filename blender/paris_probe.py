import bpy, math, sys
from mathutils import Vector
import numpy as np
lat0, lon0 = 48.8553, 2.3001
def enu(la, lo):
    return Vector(((lo - lon0) * 111320 * math.cos(math.radians(lat0)), (la - lat0) * 110574, 0))
T = enu(48.8584, 2.2945)
city = bpy.data.objects['Paris']; dg = bpy.context.evaluated_depsgraph_get()
def hit(x, y):
    r = bpy.context.scene.ray_cast(dg, Vector((x, y, 2000)), Vector((0, 0, -1)))
    return r[1].z if r[0] else None
g = [hit(0, 0)]
print('TOWER enu', tuple(round(v) for v in T), 'tower top z', hit(T.x, T.y), 'ground near tower', hit(T.x + 60, T.y + 60))
rows = []
for dx in range(-80, 81, 8):
    rows.append(' '.join(f"{(hit(dx, dy) or 0):5.0f}" for dy in range(80, -81, -8)))
print('GRID x=-80..80 cols, y=80..-80 rows (transposed)'); print('\n'.join(rows))
