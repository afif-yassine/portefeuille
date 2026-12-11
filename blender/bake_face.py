# Projects the front photo onto the MPFB head and bakes a new skin texture.
import bpy, bmesh, numpy as np, math
from mathutils import Vector
PHOTO = "C:/repo/portfolio-3d/raw/yassine_front.png"
T = "C:/repo/portfolio-3d/blender/tex/"
PW, PH = 2048, 2048
P_EYE_R, P_EYE_L, P_MOUTH = (873.0, 820.0), (1220.0, 820.0), (1047.0, 1200.0)
bm = bpy.data.objects['Yassine']; eyes = bpy.data.objects['Yassine.high-poly']
dg = bpy.context.evaluated_depsgraph_get()
saved = [(m, m.show_viewport, m.show_render) for m in bm.modifiers]
for m in bm.modifiers: m.show_viewport = m.show_render = False
dg.update()
ev = bm.evaluated_get(dg); me = ev.to_mesh()
assert len(me.vertices) == len(bm.data.vertices), (len(me.vertices), len(bm.data.vertices))
mw = bm.matrix_world
co = np.array([tuple(mw @ v.co) for v in me.vertices]); nrm = np.array([tuple((mw.to_3x3() @ v.normal).normalized()) for v in me.vertices])
ev.to_mesh_clear()
for m, a, b in saved: m.show_viewport, m.show_render = a, b
eme = eyes.evaluated_get(dg).to_mesh(); ec = np.array([tuple(eyes.matrix_world @ v.co) for v in eme.vertices]); eyes.evaluated_get(dg).to_mesh_clear()
eyeR = ec[ec[:, 0] < 0].mean(0); eyeL = ec[ec[:, 0] > 0].mean(0)
lip_idx = [i for i, s in enumerate(bm.material_slots) if s.material and 'lips' in s.material.name]
lv = set()
for p in bm.data.polygons:
    if p.material_index in lip_idx: lv.update(p.vertices)
mouth = co[list(lv)].mean(0)
print("EYES", eyeR, eyeL, "MOUTH", mouth)
mid = (eyeR + eyeL) / 2; pmid = ((P_EYE_R[0] + P_EYE_L[0]) / 2, (P_EYE_R[1] + P_EYE_L[1]) / 2)
sx = (P_EYE_L[0] - P_EYE_R[0]) / (eyeL[0] - eyeR[0])
sy = (P_MOUTH[1] - pmid[1]) / (mid[2] - mouth[2])
px = pmid[0] + (co[:, 0] - mid[0]) * sx
py = pmid[1] - (co[:, 2] - mid[2]) * sy
def sstep(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
front = sstep(-0.25, -0.65, nrm[:, 1])
ell = ((px - 1047) / 345) ** 2 + ((py - 960) / 445) ** 2
mask = front * (1 - sstep(0.55, 1.0, ell)) * (1 - sstep(1330, 1400, py)) * (1 - sstep(600, 540, py)) * (co[:, 2] > mouth[2] - 0.2)
print("MASKED verts", int((mask > 0.5).sum()))
# UV map from projection + mask colour attribute
me0 = bm.data
uvp = me0.uv_layers.get("photo") or me0.uv_layers.new(name="photo")
base_uv = me0.uv_layers["UVMap"] if "UVMap" in me0.uv_layers else me0.uv_layers[0]
me0.uv_layers.active = base_uv
for loop in me0.loops:
    i = loop.vertex_index; uvp.data[loop.index].uv = (px[i] / PW, 1 - py[i] / PH)
attr = me0.color_attributes.get("photomask") or me0.color_attributes.new("photomask", 'FLOAT_COLOR', 'POINT')
for i, d in enumerate(attr.data): d.color = (mask[i], mask[i], mask[i], 1)
# Colour-match base skin to the photo's cheeks
photo = bpy.data.images.load(PHOTO)
pa = np.array(photo.pixels[:]).reshape(PH, PW, 4)[::-1]
cheek = np.concatenate([pa[925:975, 725:775, :3].reshape(-1, 3), pa[925:975, 1325:1375, :3].reshape(-1, 3)])
skin = bpy.data.images.load(T + "skin_medium.png"); S = skin.size[0]
sa = np.array(skin.pixels[:]).reshape(S, S, 4)
uvb = np.array([tuple(base_uv.data[l.index].uv) for l in me0.loops]); vid = np.array([l.vertex_index for l in me0.loops])
sel = uvb[mask[vid] > 0.6]
ix = np.clip((sel[:, 0] * S).astype(int), 0, S - 1); iy = np.clip((sel[:, 1] * S).astype(int), 0, S - 1)
smean = sa[iy, ix, :3].mean(0); pmean = cheek.mean(0)
gain = pmean / smean; print("SKIN gain", gain)
sa[..., :3] = np.clip(sa[..., :3] * gain, 0, 1)
base = bpy.data.images.new("skin_base_matched", S, S); base.pixels[:] = sa.ravel(); base.filepath_raw = T + "skin_matched.png"; base.file_format = 'PNG'; base.save()
# Bake material
mat = bpy.data.materials.new("BakeFace"); mat.use_nodes = True; N = mat.node_tree.nodes; L = mat.node_tree.links
for n in list(N):
    if n.type != 'OUTPUT_MATERIAL': N.remove(n)
out = N['Material Output']
t1 = N.new('ShaderNodeTexImage'); t1.image = base
uv2 = N.new('ShaderNodeUVMap'); uv2.uv_map = "photo"
t2 = N.new('ShaderNodeTexImage'); t2.image = photo; t2.extension = 'EXTEND'; L.new(uv2.outputs['UV'], t2.inputs['Vector'])
at = N.new('ShaderNodeAttribute'); at.attribute_name = "photomask"
mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'
L.new(at.outputs['Fac'], mx.inputs['Factor']); L.new(t1.outputs['Color'], mx.inputs[6]); L.new(t2.outputs['Color'], mx.inputs[7])
em = N.new('ShaderNodeEmission'); L.new(mx.outputs[2], em.inputs['Color']); L.new(em.outputs[0], out.inputs['Surface'])
target = bpy.data.images.new("skin_face", S, S); target.filepath_raw = T + "skin_face.png"; target.file_format = 'PNG'
tn = N.new('ShaderNodeTexImage'); tn.image = target; N.active = tn
orig = [s.material for s in bm.material_slots]
for s in bm.material_slots: s.material = mat
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 1; sc.cycles.device = 'CPU'
sc.render.bake.margin = 24; sc.render.bake.use_clear = True
for o in bpy.data.objects: o.select_set(False)
bm.hide_render = False; bm.select_set(True); bpy.context.view_layer.objects.active = bm
saved = [(m, m.show_render) for m in bm.modifiers if m.type in ('MASK',)]
bpy.ops.object.bake(type='EMIT')
target.save()
for s, m in zip(bm.material_slots, orig): s.material = m
# use the baked skin; drop the 3D eyebrows (the photo's own brows are now in the skin)
g = bpy.data.materials['Yassine.body'].node_tree.nodes['Yassine.body'].node_tree
for n in g.nodes:
    if n.type == 'TEX_IMAGE' and n.image and 'diffuse' in n.name.lower(): n.image = target
for m in bpy.data.materials:
    if 'lips' in m.name and m.use_nodes:
        for t in [m.node_tree] + [n.node_tree for n in m.node_tree.nodes if n.type == 'GROUP']:
            for n in t.nodes:
                if n.type == 'TEX_IMAGE' and n.image and 'diffuse' in n.name.lower(): n.image = target; print("LIPS swapped")
eb = bpy.data.objects.get('Yassine.eyebrow002')
if eb: bpy.data.objects.remove(eb)
rig = bpy.data.objects.get('Yassine.rig')
dg.update(); evm = bm.evaluated_get(dg).to_mesh(); zz = [(mw @ v.co).z for v in evm.vertices]; bm.evaluated_get(dg).to_mesh_clear()
h = max(zz) - min(zz); print("VISIBLE H", h)
if rig: rig.scale = [1.77 / h] * 3
bpy.ops.wm.save_as_mainfile(filepath="C:/repo/portfolio-3d/blender/avatar_face.blend")
print("BAKED")
