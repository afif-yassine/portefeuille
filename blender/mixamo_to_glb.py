# Mixamo : 1 FBX avec peau (idle) + FBX d'animations sans peau → un seul GLB avec clips idle / walk / run
import bpy, glob, os, sys
D = 'C:/repo/portfolio-3d/raw/mixamo/'; OUT = 'C:/repo/portfolio-3d/public/assets/character.glb'
bpy.ops.wm.read_factory_settings(use_empty=True)
files = sorted(glob.glob(D + '*.fbx'))
def kind(f):
    n = os.path.basename(f).lower()
    return 'run' if 'run' in n else 'walk' if 'walk' in n else 'idle'
skin = None
for f in files:
    before = set(bpy.data.objects); bpy.ops.import_scene.fbx(filepath=f, automatic_bone_orientation=False)
    new = [o for o in bpy.data.objects if o not in before]
    arm = next(o for o in new if o.type == 'ARMATURE'); meshes = [o for o in new if o.type == 'MESH']
    act = arm.animation_data.action if arm.animation_data else None
    if act: act.name = kind(f); act.use_fake_user = True
    if meshes and skin is None: skin = arm; print('SKIN', f, len(meshes))
    else:
        for o in new: bpy.data.objects.remove(o)
for a in bpy.data.actions:
    tr = skin.animation_data.nla_tracks.new(); tr.name = a.name; tr.strips.new(a.name, 1, a)
skin.animation_data.action = None
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_animation_mode='NLA_TRACKS', export_image_format='JPEG', export_jpeg_quality=85, export_apply=False)
print('ACTIONS', [a.name for a in bpy.data.actions]); print('SAVED', OUT)
