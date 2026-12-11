import bpy, math, sys
from mathutils import Vector
OUT = 'C:/repo/portfolio-3d/blender/out/paris_'
sc = bpy.context.scene; sc.render.engine = 'CYCLES'
pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'OPTIX'; pr.get_devices()
for d in pr.devices: d.use = True
sc.cycles.device = 'GPU'; sc.cycles.samples = 32; sc.cycles.use_denoising = True
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Punchy'
sc.render.resolution_x, sc.render.resolution_y = 1280, 720; sc.render.image_settings.file_format = 'JPEG'
w = bpy.data.worlds.new('W'); sc.world = w; w.use_nodes = True; nt = w.node_tree
sky = nt.nodes.new('ShaderNodeTexSky'); bg = nt.nodes['Background']; nt.links.new(sky.outputs[0], bg.inputs[0])
print('SKY TYPES', [i.identifier for i in sky.bl_rna.properties['sky_type'].enum_items])
mist = None
ng = bpy.data.node_groups.new('Grade', 'ShaderNodeTree')
ng.interface.new_socket('Color', in_out='INPUT', socket_type='NodeSocketColor'); ng.interface.new_socket('Color', in_out='OUTPUT', socket_type='NodeSocketColor')
gi = ng.nodes.new('NodeGroupInput'); go = ng.nodes.new('NodeGroupOutput')
tint = ng.nodes.new('ShaderNodeMix'); tint.data_type = 'RGBA'; tint.blend_type = 'MULTIPLY'; tint.inputs['Factor'].default_value = 1
ng.links.new(gi.outputs[0], tint.inputs[6]); ng.links.new(tint.outputs[2], go.inputs[0])
for m in bpy.data.materials:
    if not m.use_nodes: continue
    e = next((n for n in m.node_tree.nodes if n.type == 'EMISSION'), None)
    if not e or not e.inputs['Color'].links: continue
    src = e.inputs['Color'].links[0].from_socket; g = m.node_tree.nodes.new('ShaderNodeGroup'); g.node_tree = ng
    m.node_tree.links.new(src, g.inputs[0]); m.node_tree.links.new(g.outputs[0], e.inputs['Color'])
class _E: pass
em = _E(); em.inputs = {'Strength': type('S', (), {'default_value': 1.0})()}
T = Vector((-410, 343, 79))
def cam(name, loc, tgt, lens):
    c = bpy.data.objects.new(name, bpy.data.cameras.new(name)); sc.collection.objects.link(c)
    c.data.lens = lens; c.data.clip_end = 30000; c.location = loc
    c.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); return c
shots = {'roof': cam('roof', (-70, 70, 93.5), T + Vector((0, 0, 140)), 26),
         'aerial': cam('aerial', (420, -520, 520), (-150, 150, 90), 30)}
looks = {'day': ((1, 1, 1, 1), 1.0, 12.0, 1.0), 'dusk': ((0.55, 0.62, 0.95, 1), 0.55, 1.5, 0.35)}
for lk, (col, strength, sun_el, sky_str) in looks.items():
    tint.inputs[7].default_value = tuple(c * strength for c in col[:3]) + (1,)
    sky.sun_elevation = math.radians(sun_el); sky.sun_rotation = math.radians(250); bg.inputs['Strength'].default_value = sky_str
    for sn, c in shots.items():
        sc.camera = c; sc.render.filepath = OUT + f'{sn}_{lk}.jpg'; bpy.ops.render.render(write_still=True)
print('DONE')
