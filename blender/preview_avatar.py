import bpy, math, sys
from mathutils import Vector
argv = sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
tag = argv[0] if argv else "v1"
sc = bpy.context.scene; sc.render.engine = 'CYCLES'
pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'OPTIX'; pr.get_devices()
for d in pr.devices: d.use = True
sc.cycles.device = 'GPU'; sc.cycles.samples = 64; sc.cycles.use_denoising = True
sc.view_settings.view_transform = 'AgX'
sc.render.resolution_x = sc.render.resolution_y = 700
w = bpy.data.worlds.new("W"); sc.world = w; w.use_nodes = True; n = w.node_tree.nodes
n['Background'].inputs['Color'].default_value = (0.05, 0.05, 0.06, 1); n['Background'].inputs['Strength'].default_value = 1.0
def area(loc, energy, size=2.0):
    bpy.ops.object.light_add(type='AREA', location=loc); l = bpy.context.object; l.data.energy = energy; l.data.size = size
    l.rotation_euler = (Vector((0, 0, 1.55)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
area((1.2, -2.2, 2.2), 70); area((-1.8, -1.6, 1.8), 25); area((0.0, 2.0, 2.4), 60, 1.0)
bm = bpy.data.objects['Yassine']; dg = bpy.context.evaluated_depsgraph_get()
ev = bm.evaluated_get(dg).to_mesh(); zs = [(bm.matrix_world @ v.co).z for v in ev.vertices]; bm.evaluated_get(dg).to_mesh_clear()
top = max(zs); print("HEIGHT", top - min(zs))
eo = bpy.data.objects['Yassine.high-poly']; ee = eo.evaluated_get(dg).to_mesh()
import statistics
head = Vector((0, statistics.mean((eo.matrix_world @ v.co).y for v in ee.vertices) + 0.08, statistics.mean((eo.matrix_world @ v.co).z for v in ee.vertices) - 0.02)); eo.evaluated_get(dg).to_mesh_clear()
bpy.ops.object.camera_add(); cam = bpy.context.object; sc.camera = cam
shots = [("face", Vector((0, -0.9, 0)), 85), ("threeq", Vector((-0.62, -0.66, 0.02)), 85), ("body", None, 50)]
for name, off, lens in shots:
    cam.data.lens = lens
    if off is None:
        cam.location = Vector((0.4, -4.2, top * 0.55)); tgt = Vector((0, 0, top * 0.5))
    else:
        cam.location = head + off; tgt = head
    cam.rotation_euler = (tgt - cam.location).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = f"C:/repo/portfolio-3d/blender/out/avatar_{tag}_{name}.jpg"
    sc.render.image_settings.file_format = 'JPEG'
    bpy.ops.render.render(write_still=True)
print("DONE")
