# Transfère idle / walk / run du mannequin Xbot (Mixamo) sur l'avatar Yassine (rig mixamo MPFB) puis exporte un glTF embarqué.
import bpy, math
from mathutils import Matrix, Quaternion, Vector
OUT = 'C:/repo/portfolio-3d/public/assets/yassine.glb'
tgt = bpy.data.objects['Yassine.rig']
# vêtements, cheveux, yeux : poids de peau copiés du corps + modificateur Armature
body = bpy.data.objects['Yassine']
masks = [m for m in body.modifiers if m.type in ('MASK', 'ARMATURE')]
for m in masks: m.show_viewport = False
bpy.context.view_layer.update()
for o in [c for c in bpy.data.objects if c.type == 'MESH' and c.parent == body]:
    if any(m.type == 'ARMATURE' for m in o.modifiers): continue
    for g in body.vertex_groups:
        if g.name not in o.vertex_groups: o.vertex_groups.new(name=g.name)
    dt = o.modifiers.new('wt', 'DATA_TRANSFER'); dt.object = body; dt.use_vert_data = True; dt.data_types_verts = {'VGROUP_WEIGHTS'}
    dt.vert_mapping = 'POLYINTERP_NEAREST'; dt.layers_vgroup_select_src = 'ALL'; dt.layers_vgroup_select_dst = 'NAME'
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.modifier_move_to_index(modifier='wt', index=0); bpy.ops.object.modifier_apply(modifier='wt')
    am = o.modifiers.new('rig', 'ARMATURE'); am.object = tgt
    print('SKINNED', o.name)
for m in masks: m.show_viewport = True
before = set(bpy.data.objects)
bpy.ops.import_scene.gltf(filepath='C:/repo/portfolio-3d/public/assets/Xbot.glb')
new = [o for o in bpy.data.objects if o not in before]
src = next(o for o in new if o.type == 'ARMATURE')
bpy.context.view_layer.update()
Ws, Wt = src.matrix_world.copy(), tgt.matrix_world.copy()
Wsq, Wtq = Ws.to_quaternion(), Wt.to_quaternion()
names = [b.name for b in tgt.data.bones if b.name in src.data.bones]
def depth(b): d = 0; 
def lvl(b):
    d = 0
    while b.parent: b = b.parent; d += 1
    return d
levels = {}
for n in names: levels.setdefault(lvl(tgt.data.bones[n]), []).append(n)
# alignement des poses de repos (T-pose du mannequin vs pose de l'avatar), direction = vers l'enfant principal
MAIN = {'Hips': 'Spine', 'Spine': 'Spine1', 'Spine1': 'Spine2', 'Spine2': 'Neck', 'Neck': 'Head', 'Shoulder': 'Arm', 'Arm': 'ForeArm', 'ForeArm': 'Hand',
        'Hand': 'HandMiddle1', 'UpLeg': 'Leg', 'Leg': 'Foot', 'Foot': 'ToeBase'}
def main_child(n):
    short = n.replace('mixamorig:', ''); side = 'Left' if short.startswith('Left') else 'Right' if short.startswith('Right') else ''
    core = short[len(side):]
    if core in MAIN: return 'mixamorig:' + side + MAIN[core]
    if core[-1:] in '12' and core[:-1]: return 'mixamorig:' + side + core[:-1] + str(int(core[-1]) + 1)
    return None
def rdir(arm, W, n):
    b = arm.data.bones[n]; c = main_child(n)
    if c and c in arm.data.bones: return (W @ arm.data.bones[c].head_local) - (W @ b.head_local)
    return None
A, Rs0, Rt0 = {}, {}, {}
for n in names:
    bs, bt = src.data.bones[n], tgt.data.bones[n]
    Rs0[n] = Wsq @ bs.matrix_local.to_quaternion(); Rt0[n] = Wtq @ bt.matrix_local.to_quaternion()
for n in names:  # parents d'abord
    pass
for n in sorted(names, key=lambda k: lvl(tgt.data.bones[k])):
    ds, dt_ = rdir(src, Ws, n), rdir(tgt, Wt, n)
    if ds is not None and dt_ is not None and ds.length > 1e-5 and dt_.length > 1e-5: A[n] = dt_.normalized().rotation_difference(ds.normalized())
    else:
        p = tgt.data.bones[n].parent; A[n] = A.get(p.name, Quaternion()) if p else Quaternion()
hs0 = Ws @ src.data.bones['mixamorig:Hips'].head_local; ht0 = Wt @ tgt.data.bones['mixamorig:Hips'].head_local
ratio = ht0.z / hs0.z
print('hips ratio', ratio)
for pb in tgt.pose.bones: pb.rotation_mode = 'QUATERNION'
acts = {a.name.lower(): a for a in bpy.data.actions}
print('SRC ACTIONS', list(acts))
if not src.animation_data: src.animation_data_create()
for t in src.animation_data.nla_tracks: t.mute = True
tgt.animation_data_create()
made = []
for clip in ('idle', 'walk', 'run'):
    a = next(v for k, v in acts.items() if k == clip or k.startswith(clip))
    src.animation_data.action = a
    try: src.animation_data.action_slot = a.slots[0]
    except Exception: pass
    f0, f1 = int(a.frame_range[0]), int(a.frame_range[1])
    bpy.context.scene.frame_set(f0); q0 = src.pose.bones['mixamorig:LeftArm'].matrix.to_quaternion(); bpy.context.scene.frame_set(f0 + 6); q1 = src.pose.bones['mixamorig:LeftArm'].matrix.to_quaternion(); print('SRC ANIM CHECK', clip, round(q0.rotation_difference(q1).angle, 3))
    out = bpy.data.actions.new(clip); out.use_fake_user = True; tgt.animation_data.action = out
    for f in range(f0, f1 + 1):
        bpy.context.scene.frame_set(f)
        for pb in tgt.pose.bones: pb.rotation_quaternion = Quaternion(); pb.location = Vector(); pb.scale = Vector((1, 1, 1))
        bpy.context.view_layer.update()
        for L in sorted(levels):
            for n in levels[L]:
                ps, pt = src.pose.bones[n], tgt.pose.bones[n]
                Rs = Wsq @ ps.matrix.to_quaternion()
                Rt = Rs @ Rs0[n].inverted() @ A[n] @ Rt0[n]
                rot_arm = (Wtq.inverted() @ Rt).to_matrix().to_4x4()
                if n == 'mixamorig:Hips':
                    hs = Ws @ ps.head
                    pos_w = ht0 + (hs - hs0) * ratio
                    head = Wt.inverted() @ pos_w
                else:
                    head = pt.matrix.translation.copy()
                pt.matrix = Matrix.Translation(head) @ rot_arm
                pt.scale = Vector((1, 1, 1))
                if n != 'mixamorig:Hips': pt.location = Vector()
            bpy.context.view_layer.update()
        for n in names:
            pt = tgt.pose.bones[n]
            pt.keyframe_insert('rotation_quaternion', frame=f - f0 + 1)
            if n == 'mixamorig:Hips': pt.keyframe_insert('location', frame=f - f0 + 1)
    made.append(out); print('CLIP', clip, f1 - f0 + 1)
tgt.animation_data.action = None
for o in new: bpy.data.objects.remove(o, do_unlink=True)
for a in made:
    tr = tgt.animation_data.nla_tracks.new(); tr.name = a.name; st = tr.strips.new(a.name, 1, a)
    try: st.action_slot = a.slots[0]
    except Exception: pass
# allègement : pas de subdivision, textures 1024
for o in bpy.data.objects:
    for m in o.modifiers:
        if m.type == 'SUBSURF': m.levels = 0; m.render_levels = 0
for img in bpy.data.images:
    if img.size[0] > 1024: img.scale(1024, int(1024 * img.size[1] / img.size[0]))
for pb in tgt.pose.bones: pb.rotation_quaternion = Quaternion(); pb.location = Vector(); pb.scale = Vector((1, 1, 1))
# fige la morphologie (shape keys MPFB) dans les maillages, puis applique tout sauf l'armature
for o in [o for o in bpy.data.objects if o.type == 'MESH' and o.name.startswith('Yassine')]:
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    if o.data.shape_keys: bpy.ops.object.shape_key_remove(all=True, apply_mix=True)
    for m in list(o.modifiers):
        if m.type != 'ARMATURE':
            try: bpy.ops.object.modifier_apply(modifier=m.name)
            except RuntimeError: print('drop', o.name, m.name, m.type); o.modifiers.remove(m)
    for mat in o.data.materials:
        if mat and hasattr(mat, 'surface_render_method'):
            mat.surface_render_method = 'DITHERED'
    print('MESH', o.name, len(o.data.vertices))
bpy.ops.object.select_all(action='DESELECT')
for o in bpy.data.objects:
    if o.name.startswith('Yassine'): o.select_set(True)
import sys
if 'dbg' in sys.argv:
    sc = bpy.context.scene; ww = bpy.data.worlds.new('ww'); sc.world = ww; ww.use_nodes = True; ww.node_tree.nodes['Background'].inputs['Strength'].default_value = 1.5; sc.render.engine = 'BLENDER_EEVEE'; sc.render.resolution_x, sc.render.resolution_y = 600, 600; sc.render.image_settings.file_format = 'JPEG'
    for t in tgt.animation_data.nla_tracks: t.mute = t.name != 'walk'
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam
    cam.location = (2.2, -3.6, 1.2); cam.rotation_euler = (Vector((0, 0, 0.95)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    sc.frame_set(8); sc.render.filepath = 'C:/repo/portfolio-3d/blender/out/chk_src.jpg'; bpy.ops.render.render(write_still=True)
    for o in bpy.data.objects:
        if o.type == 'MESH': print('OB', o.name, o.parent.name if o.parent else None, o.parent_type, tuple(round(x,3) for x in o.matrix_world.to_scale()), [m.type for m in o.modifiers], o.data.shape_keys is not None)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_animation_mode='NLA_TRACKS',
                          export_image_format='JPEG', export_jpeg_quality=85, export_apply=False, export_yup=True)
print('SAVED')
