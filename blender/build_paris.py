import bpy, glob, os, sys, math
from mathutils import Vector
A = sys.argv[sys.argv.index('--') + 1:]; D = A[0]; OUTB = A[1] if len(A) > 1 else 'C:/repo/portfolio-3d/blender/paris.blend'
bpy.ops.wm.read_factory_settings(use_empty=True)
files = sorted(glob.glob(os.path.join(D, '*.glb')))
for i, f in enumerate(files):
    bpy.ops.import_scene.gltf(filepath=f, loglevel=50)
    if i % 200 == 0: print('imported', i, flush=True)
for o in list(bpy.data.objects):
    if o.type != 'MESH': bpy.data.objects.remove(o)
for m in bpy.data.materials:
    if not m.use_nodes: continue
    nt = m.node_tree; b = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if not b or not b.inputs['Base Color'].links: continue
    tex = b.inputs['Base Color'].links[0].from_node
    out = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL')
    for n in list(nt.nodes):
        if n not in (tex, out) and n.type != 'UV_MAP' and n.type != 'TEX_COORD': nt.nodes.remove(n)
    # Group input so one global grade controls every tile
    g = nt.nodes.new('ShaderNodeGroup'); g.node_tree = bpy.data.node_groups.get('TileGrade') or None
    if g.node_tree is None:
        ng = bpy.data.node_groups.new('TileGrade', 'ShaderNodeTree')
        ng.interface.new_socket('Color', in_out='INPUT', socket_type='NodeSocketColor')
        ng.interface.new_socket('Shader', in_out='OUTPUT', socket_type='NodeSocketShader')
        gi = ng.nodes.new('NodeGroupInput'); go = ng.nodes.new('NodeGroupOutput')
        mul = ng.nodes.new('ShaderNodeMix'); mul.name = 'Tint'; mul.data_type = 'RGBA'; mul.blend_type = 'MULTIPLY'; mul.inputs['Factor'].default_value = 1.0
        mul.inputs[7].default_value = (1, 1, 1, 1)
        ng.links.new(gi.outputs[0], mul.inputs[6])
        em = ng.nodes.new('ShaderNodeEmission'); em.name = 'Em'; em.inputs['Strength'].default_value = 1.0
        ng.links.new(mul.outputs[2], em.inputs['Color'])
        ng.links.new(em.outputs[0], go.inputs[0])
        g.node_tree = ng
    nt.links.new(tex.outputs['Color'], g.inputs[0]); nt.links.new(g.outputs[0], out.inputs['Surface'])
objs = [o for o in bpy.data.objects if o.type == 'MESH']
bpy.ops.object.select_all(action='DESELECT')
for o in objs: o.select_set(True)
bpy.context.view_layer.objects.active = objs[0]
bpy.ops.object.join(); city = bpy.context.object; city.name = 'Paris'
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
print('VERTS', len(city.data.vertices), 'MATS', len(city.data.materials))
bpy.ops.wm.save_as_mainfile(filepath=OUTB, compress=True)
print('SAVED')
