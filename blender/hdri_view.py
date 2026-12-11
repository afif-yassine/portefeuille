import bpy, math
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 4
sc.render.resolution_x, sc.render.resolution_y = 1600, 900
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Punchy'
w = bpy.data.worlds.new("W"); sc.world = w; w.use_nodes = True; n = w.node_tree.nodes
env = n.new('ShaderNodeTexEnvironment'); env.image = bpy.data.images.load("C:/repo/portfolio-3d/raw/rooftop_night_4k.hdr")
n['Background'].inputs['Strength'].default_value = 1.6; w.node_tree.links.new(env.outputs['Color'], n['Background'].inputs['Color'])
bpy.ops.object.camera_add(location=(0,0,0), rotation=(math.radians(92), 0, math.radians(200)))
sc.camera = bpy.context.object; sc.camera.data.lens = 22
sc.render.image_settings.file_format = 'JPEG'; sc.render.image_settings.quality = 88
sc.render.filepath = "C:/repo/portfolio-3d/blender/out/rooftop.jpg"; bpy.ops.render.render(write_still=True); print("DONE")
