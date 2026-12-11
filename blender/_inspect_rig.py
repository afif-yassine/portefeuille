import bpy
for o in bpy.data.objects: print('OBJ', o.type, o.name, o.parent.name if o.parent else '', [m.type for m in o.modifiers][:4], tuple(round(v,3) for v in o.scale))
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
print('BONES', len(arm.data.bones), [b.name for b in arm.data.bones][:70])
