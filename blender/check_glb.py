import bpy, sys
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath='C:/repo/portfolio-3d/public/assets/yassine.glb')
sc = bpy.context.scene
arm = next(o for o in sc.objects if o.type == 'ARMATURE')
print('ACTIONS', [a.name for a in bpy.data.actions], 'NLA', [t.name for t in arm.animation_data.nla_tracks] if arm.animation_data else None)
sc.render.engine = 'BLENDER_EEVEE' if 'BLENDER_EEVEE' in [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items] else 'BLENDER_EEVEE_NEXT'
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs['Strength'].default_value = 1.0
sc.render.resolution_x, sc.render.resolution_y = 900, 600; sc.render.image_settings.file_format = 'JPEG'
cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam
cam.location = (2.2, -3.6, 1.2); cam.rotation_euler = (Vector((0, 0, 0.95)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
for i, a in enumerate(['idle', 'walk']):
    act = next(x for x in bpy.data.actions if x.name.startswith(a))
    if arm.animation_data:
        for t in arm.animation_data.nla_tracks: t.mute = True
    arm.animation_data.action = act
    try: arm.animation_data.action_slot = act.slots[0]
    except Exception: pass
    sc.frame_set(8); sc.render.filepath = f'C:/repo/portfolio-3d/blender/out/chk_{a}.jpg'; bpy.ops.render.render(write_still=True)
for o in sc.objects:
    if o.type == 'MESH': print('MAT', o.name, [(m.name, m.blend_method if hasattr(m,'blend_method') else '', m.surface_render_method if hasattr(m,'surface_render_method') else '') for m in o.data.materials])
