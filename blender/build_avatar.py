# Builds Yassine's base avatar with MPFB (CC0 MakeHuman assets) and saves avatar.blend.
import bpy, os, math, sys
from mathutils import Vector
from bl_ext.blender_org.mpfb.services.humanservice import HumanService as H
D = "C:/Users/afifa/AppData/Roaming/Blender Foundation/Blender/5.1/extensions/.user/blender_org/mpfb/data/"
OUT = "C:/repo/portfolio-3d/blender/"
bpy.ops.wm.read_factory_settings(use_empty=True)
macro = {'gender': 1.0, 'age': 0.47, 'muscle': 0.52, 'weight': 0.40, 'proportions': 0.62, 'height': 0.55,
         'cupsize': 0.5, 'firmness': 0.5, 'race': {'caucasian': 0.72, 'african': 0.16, 'asian': 0.12}}
bm = H.create_human(macro_detail_dict=macro)
bm.name = "Yassine"
H.set_character_skin(D + "skins/young_caucasian_male/young_caucasian_male.mhmat", bm)
def add(path, typ, **kw):
    try: return H.add_mhclo_asset(D + path, bm, asset_type=typ, **kw)
    except Exception as e: print("ASSET FAIL", path, e)
add("eyes/high-poly/high-poly.mhclo", "Eyes", material_type='PROCEDURAL_EYES')
add("eyebrows/eyebrow002/eyebrow002.mhclo", "Eyebrows")
add("eyelashes/eyelashes02/eyelashes02.mhclo", "Eyelashes")
add("teeth/teeth_base/teeth_base.mhclo", "Teeth")
hair = add("hair/short02/short02.mhclo", "Hair")
cl = add("clothes/male_casualsuit02/male_casualsuit02.mhclo", "Clothes")
sh = add("clothes/shoes01/shoes01.mhclo", "Clothes")
try: H.add_builtin_rig(bm, "mixamo")
except Exception as e: print("RIG FAIL", e)
def _unused(obj, rgb):
    if not obj: return
    for slot in obj.material_slots:
        m = slot.material
        if not m or not m.use_nodes: continue
        nt = m.node_tree
        for n in list(nt.nodes):
            if n.type == 'TEX_IMAGE' and n.image and 'normal' not in n.image.name.lower() and 'ao' not in n.image.name.lower():
                for l in list(n.outputs['Color'].links):
                    mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'
                    mx.inputs['Factor'].default_value = 1.0; mx.inputs[7].default_value = (*rgb, 1)
                    nt.links.new(n.outputs['Color'], mx.inputs[6]); nt.links.new(mx.outputs[2], l.to_socket)
T = "C:/repo/portfolio-3d/blender/tex/"
def swap(matname, needle, newfile):
    m = bpy.data.materials.get(matname); tree = m.node_tree
    trees = [tree] + [n.node_tree for n in tree.nodes if n.type == 'GROUP']
    for t in trees:
        for n in t.nodes:
            if n.type == 'TEX_IMAGE' and n.image and needle in n.image.name:
                n.image = bpy.data.images.load(T + newfile); print("SWAP", matname, newfile)
swap('Yassine.male_casualsuit02', 'diffuse', 'sweater_diffuse.png')
swap('Yassine.body', 'diffuse', 'skin_medium.png')
eye = bpy.data.materials['Yassine.high-poly'].node_tree.nodes['EnhancedEye']
eye.inputs['IrisMajorColor'].default_value = (0.10, 0.045, 0.02, 1)
eye.inputs['IrisMinorColor'].default_value = (0.22, 0.11, 0.04, 1)
_unused(hair, (0.11, 0.085, 0.07))
for o in bpy.data.objects: print("OBJ", o.name, o.type, [m.name for m in getattr(o.data, 'materials', [])][:3] if o.type == 'MESH' else '')
bpy.ops.wm.save_as_mainfile(filepath=OUT + "avatar.blend")
print("SAVED")
