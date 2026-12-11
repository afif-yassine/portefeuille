import bpy, math, sys
from mathutils import Vector
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
mode = argv[0] if argv else 'stills'
OUT = 'C:/repo/portfolio-3d/blender/out/'
sc = bpy.context.scene; sc.render.engine = 'CYCLES'
pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'OPTIX'; pr.get_devices()
for d in pr.devices: d.use = True
sc.cycles.device = 'GPU'; sc.cycles.samples = 24; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 2
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Punchy'
sc.render.fps = 30; sc.frame_start, sc.frame_end = 1, 240
sc.render.use_motion_blur = True; sc.render.motion_blur_shutter = 0.4
# ciel heure bleue
w = bpy.data.worlds.new('W'); sc.world = w; w.use_nodes = True; nt = w.node_tree
sky = nt.nodes.new('ShaderNodeTexSky'); bg = nt.nodes['Background']; nt.links.new(sky.outputs[0], bg.inputs[0])
sky.sun_elevation = math.radians(1.5); sky.sun_rotation = math.radians(250); bg.inputs['Strength'].default_value = 0.35
# étalonnage des tuiles (photos de jour → heure bleue) + tour Eiffel illuminée
TOWER = Vector((-410, 343, 79))
ng = bpy.data.node_groups.new('Grade', 'ShaderNodeTree')
ng.interface.new_socket('Color', in_out='INPUT', socket_type='NodeSocketColor'); ng.interface.new_socket('Color', in_out='OUTPUT', socket_type='NodeSocketColor')
N, L = ng.nodes, ng.links
gi = N.new('NodeGroupInput'); go = N.new('NodeGroupOutput')
tint = N.new('ShaderNodeMix'); tint.data_type = 'RGBA'; tint.blend_type = 'MULTIPLY'; tint.inputs['Factor'].default_value = 1
tint.inputs[7].default_value = (0.37, 0.41, 0.60, 1); L.new(gi.outputs[0], tint.inputs[6])
geo = N.new('ShaderNodeNewGeometry'); sep = N.new('ShaderNodeSeparateXYZ'); L.new(geo.outputs['Position'], sep.inputs[0])
comb = N.new('ShaderNodeCombineXYZ'); L.new(sep.outputs['X'], comb.inputs['X']); L.new(sep.outputs['Y'], comb.inputs['Y'])
dist = N.new('ShaderNodeVectorMath'); dist.operation = 'DISTANCE'; L.new(comb.outputs[0], dist.inputs[0]); dist.inputs[1].default_value = (TOWER.x, TOWER.y, 0)
near = N.new('ShaderNodeMapRange'); near.inputs['From Min'].default_value = 70; near.inputs['From Max'].default_value = 45; L.new(dist.outputs['Value'], near.inputs['Value'])
high = N.new('ShaderNodeMapRange'); high.inputs['From Min'].default_value = 88; high.inputs['From Max'].default_value = 100; L.new(sep.outputs['Z'], high.inputs['Value'])
m1 = N.new('ShaderNodeMath'); m1.operation = 'MULTIPLY'; L.new(near.outputs['Result'], m1.inputs[0]); L.new(high.outputs['Result'], m1.inputs[1])
warm = N.new('ShaderNodeMix'); warm.data_type = 'RGBA'; warm.blend_type = 'MULTIPLY'; warm.inputs['Factor'].default_value = 1
L.new(gi.outputs[0], warm.inputs[6]); warm.inputs[7].default_value = (5.0, 3.0, 1.1, 1)
mix = N.new('ShaderNodeMix'); mix.data_type = 'RGBA'; L.new(m1.outputs[0], mix.inputs['Factor']); L.new(tint.outputs[2], mix.inputs[6]); L.new(warm.outputs[2], mix.inputs[7])
L.new(mix.outputs[2], go.inputs[0])
for m in bpy.data.materials:
    if not m.use_nodes: continue
    e = next((n for n in m.node_tree.nodes if n.type == 'EMISSION'), None)
    if not e or not e.inputs['Color'].links: continue
    src = e.inputs['Color'].links[0].from_socket; g = m.node_tree.nodes.new('ShaderNodeGroup'); g.node_tree = ng
    m.node_tree.links.new(src, g.inputs[0]); m.node_tree.links.new(g.outputs[0], e.inputs['Color'])
# brume atmosphérique (profondeur)
vol = bpy.data.materials.new('Haze'); vol.use_nodes = True; vn = vol.node_tree.nodes
vn.remove(vn['Principled BSDF']); pv = vn.new('ShaderNodeVolumePrincipled'); pv.inputs['Density'].default_value = 0.00008
pv.inputs['Color'].default_value = (0.45, 0.55, 0.85, 1); vol.node_tree.links.new(pv.outputs[0], vn['Material Output'].inputs['Volume'])
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 2000)); hz = bpy.context.object; hz.scale = (40000, 40000, 4000); hz.data.materials.append(vol)
# caméra : descente depuis 3,5 km jusqu'au toit, regard final sur la tour Eiffel
cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); sc.collection.objects.link(cam); sc.camera = cam
cam.data.lens = 28; cam.data.clip_start = 0.5; cam.data.clip_end = 60000
tgt = bpy.data.objects.new('Tgt', None); sc.collection.objects.link(tgt)
c = cam.constraints.new('TRACK_TO'); c.target = tgt; c.track_axis = 'TRACK_NEGATIVE_Z'; c.up_axis = 'UP_Y'
keys = [(1, (1800, -2600, 3500), (-300, 300, 80)), (80, (1150, -1700, 2100), (-350, 320, 100)), (150, (560, -860, 820), (-400, 340, 150)),
        (205, (140, -150, 240), (-410, 343, 190)), (240, (-60, 60, 104), (-410, 343, 215))]
for f, p, t in keys:
    cam.location = p; cam.keyframe_insert('location', frame=f); tgt.location = t; tgt.keyframe_insert('location', frame=f)
for ob in (cam, tgt):
    for fc in ob.animation_data.action.fcurves if hasattr(ob.animation_data.action, 'fcurves') else []:
        for kp in fc.keyframe_points: kp.interpolation = 'BEZIER'
if mode == 'stills':
    sc.render.resolution_x, sc.render.resolution_y = 960, 540; sc.render.image_settings.file_format = 'JPEG'
    for f in (1, 100, 170, 215, 240):
        sc.frame_set(f); sc.render.filepath = OUT + f'pd_{f:03d}.jpg'; bpy.ops.render.render(write_still=True)
else:
    sc.render.resolution_x, sc.render.resolution_y = 1920, 1080; sc.cycles.samples = 16; sc.cycles.volume_step_rate = 4.0; sc.cycles.volume_max_steps = 64; sc.render.use_persistent_data = True
    sc.render.image_settings.file_format = 'PNG'; sc.render.use_overwrite = False; sc.render.use_placeholder = True
    sc.render.filepath = OUT + 'pd_frames/f_'; bpy.ops.render.render(animation=True)
print('DONE')
