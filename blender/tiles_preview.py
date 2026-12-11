import bpy, glob, sys, math, os
from mathutils import Vector
argv = sys.argv[sys.argv.index('--') + 1:]; D, OUTF = argv[0], argv[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
for f in sorted(glob.glob(os.path.join(D, '*.glb'))):
    bpy.ops.import_scene.gltf(filepath=f, loglevel=50)
objs = [o for o in sc.objects if o.type == 'MESH']
print('MESHES', len(objs))
sc.render.engine = 'CYCLES'; pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'OPTIX'; pr.get_devices()
for d in pr.devices: d.use = True
sc.cycles.device = 'GPU'; sc.cycles.samples = 32; sc.cycles.use_denoising = True
sc.view_settings.view_transform = 'AgX'
w = bpy.data.worlds.new('W'); sc.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.5, 0.65, 0.9, 1); w.node_tree.nodes['Background'].inputs['Strength'].default_value = 1.0
for m in bpy.data.materials:   # tiles carry baked lighting: show base colour as emission
    if not m.use_nodes: continue
    nt = m.node_tree; b = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if not b: continue
    src = b.inputs['Base Color'].links[0].from_socket if b.inputs['Base Color'].links else None
    if src: nt.links.new(src, b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 1.0
    b.inputs['Base Color'].default_value = (0, 0, 0, 1); b.inputs['Specular IOR Level'].default_value = 0
sc.render.resolution_x, sc.render.resolution_y = 1280, 720
for name, loc, tgt in [('aerial', (300, -500, 350), (0, 0, 20)), ('roof', (0, 0, 60), (-770, 267, 120))]:
    cam = bpy.data.objects.new(name, bpy.data.cameras.new(name)); sc.collection.objects.link(cam); cam.data.lens = 28; cam.data.clip_end = 50000
    cam.location = loc; cam.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    sc.camera = cam; sc.render.filepath = OUTF + '_' + name + '.jpg'; sc.render.image_settings.file_format = 'JPEG'
    bpy.ops.render.render(write_still=True)
print('DONE')
