import bpy, math
from mathutils import Vector
sc = bpy.context.scene; sc.render.engine = 'CYCLES'
pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'OPTIX'; pr.get_devices()
for d in pr.devices: d.use = True
sc.cycles.device = 'GPU'; sc.cycles.samples = 64; sc.cycles.use_denoising = True
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Punchy'
sc.render.resolution_x, sc.render.resolution_y = 1280, 720
w = bpy.data.worlds.new("W"); sc.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.004, 0.008, 0.015, 1)
m = bpy.data.materials.new("Holo"); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links
for n in list(N):
    if n.type != 'OUTPUT_MATERIAL': N.remove(n)
out = N['Material Output']
lw = N.new('ShaderNodeLayerWeight'); lw.inputs['Blend'].default_value = 0.35
wire = N.new('ShaderNodeWireframe'); wire.use_pixel_size = True; wire.inputs['Size'].default_value = 0.7
tc = N.new('ShaderNodeTexCoord'); sep = N.new('ShaderNodeSeparateXYZ'); L.new(tc.outputs['Object'], sep.inputs[0])
wave = N.new('ShaderNodeMath'); wave.operation = 'MULTIPLY'; wave.inputs[1].default_value = 260; L.new(sep.outputs['Z'], wave.inputs[0])
sn = N.new('ShaderNodeMath'); sn.operation = 'SINE'; L.new(wave.outputs[0], sn.inputs[0])
lines = N.new('ShaderNodeMapRange'); lines.inputs['From Min'].default_value = 0.6; lines.inputs['From Max'].default_value = 1.0; L.new(sn.outputs[0], lines.inputs['Value'])
add1 = N.new('ShaderNodeMath'); add1.operation = 'ADD'; L.new(lw.outputs['Fresnel'], add1.inputs[0]); L.new(wire.outputs['Fac'], add1.inputs[1])
add2 = N.new('ShaderNodeMath'); add2.operation = 'MULTIPLY_ADD'; L.new(lines.outputs['Result'], add2.inputs[0]); add2.inputs[1].default_value = 0.35; L.new(add1.outputs[0], add2.inputs[2])
base = N.new('ShaderNodeMath'); base.operation = 'ADD'; base.inputs[1].default_value = 0.06; L.new(add2.outputs[0], base.inputs[0])
em = N.new('ShaderNodeEmission'); em.inputs['Color'].default_value = (0.05, 0.55, 1.0, 1)
st = N.new('ShaderNodeMath'); st.operation = 'MULTIPLY'; st.inputs[1].default_value = 1.6; L.new(base.outputs[0], st.inputs[0]); L.new(st.outputs[0], em.inputs['Strength'])
tr = N.new('ShaderNodeBsdfTransparent'); mix = N.new('ShaderNodeMixShader')
cl = N.new('ShaderNodeMath'); cl.operation = 'MINIMUM'; cl.inputs[1].default_value = 1.0; L.new(base.outputs[0], cl.inputs[0])
L.new(cl.outputs[0], mix.inputs['Fac']); L.new(tr.outputs[0], mix.inputs[1]); L.new(em.outputs[0], mix.inputs[2]); L.new(mix.outputs[0], out.inputs['Surface'])
for o in bpy.data.objects:
    if o.type == 'MESH':
        for s in o.material_slots: s.material = m
# floor ring
bpy.ops.mesh.primitive_circle_add(vertices=96, radius=0.55, fill_type='NGON', location=(0, 0, 0.001))
ring = bpy.context.object; rm = bpy.data.materials.new("Ring"); rm.use_nodes = True
rn = rm.node_tree.nodes; rn.remove(rn['Principled BSDF']); e = rn.new('ShaderNodeEmission'); e.inputs['Color'].default_value = (0.2, 0.7, 1.0, 1); e.inputs['Strength'].default_value = 2.5
rm.node_tree.links.new(e.outputs[0], rn['Material Output'].inputs['Surface']); ring.data.materials.append(rm)
# pose the arms down a bit via rig if present
rig = bpy.data.objects.get('Yassine.rig')
if False:
    for side, sgn in (('Left', 1), ('Right', -1)):
        b = rig.pose.bones.get(f'mixamorig:{side}Arm') or rig.pose.bones.get(f'{side}Arm')
        if b: b.rotation_mode = 'XYZ'; b.rotation_euler = (0, 0, math.radians(58 * sgn))
bpy.ops.object.camera_add(); cam = bpy.context.object; sc.camera = cam; cam.data.lens = 40
cam.location = (1.3, -4.6, 1.2); cam.rotation_euler = (Vector((0, 0, 0.92)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
sc.use_nodes = True if hasattr(sc, 'use_nodes') else None
sc.render.filepath = "C:/repo/portfolio-3d/blender/out/holo_v1.jpg"; sc.render.image_settings.file_format = 'JPEG'
bpy.ops.render.render(write_still=True); print("DONE")
