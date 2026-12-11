import bpy, math, sys
from mathutils import Vector
RAW = "C:/repo/portfolio-3d/raw/"
argv = sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
rotz = float(argv[0]) if argv else 0.0
res = int(argv[1]) if len(argv) > 1 else 50
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
prefs = bpy.context.preferences.addons['cycles'].preferences
prefs.compute_device_type = 'OPTIX'; prefs.get_devices()
for d in prefs.devices: d.use = True
sc.cycles.device = 'GPU'; sc.cycles.samples = 96; sc.cycles.use_denoising = True
sc.render.resolution_x, sc.render.resolution_y = 1600, 900
sc.render.resolution_percentage = res
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Punchy'
def img(name, colorspace='sRGB'):
    i = bpy.data.images.load(RAW + name); i.colorspace_settings.name = colorspace; return i
sun_dir = Vector((0.9, 0.3, 0.4)).normalized()
# Earth
bpy.ops.mesh.primitive_uv_sphere_add(segments=256, ring_count=128, radius=1.0)
earth = bpy.context.object; bpy.ops.object.shade_smooth()
earth.rotation_euler[2] = math.radians(rotz)
m = bpy.data.materials.new("Earth"); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; L = nt.links
bsdf = N['Principled BSDF']
day = N.new('ShaderNodeTexImage'); day.image = img('8k_earth_daymap.jpg')
night = N.new('ShaderNodeTexImage'); night.image = img('8k_earth_nightmap.jpg')
L.new(day.outputs['Color'], bsdf.inputs['Base Color'])
bsdf.inputs['Roughness'].default_value = 0.75
geo = N.new('ShaderNodeNewGeometry')
dot = N.new('ShaderNodeVectorMath'); dot.operation = 'DOT_PRODUCT'; dot.inputs[1].default_value = sun_dir
L.new(geo.outputs['Normal'], dot.inputs[0])
mr = N.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = 0.05; mr.inputs['From Max'].default_value = -0.25
L.new(dot.outputs['Value'], mr.inputs['Value'])
mul = N.new('ShaderNodeMath'); mul.operation = 'MULTIPLY'; mul.inputs[1].default_value = 6.0
L.new(mr.outputs['Result'], mul.inputs[0])
tint = N.new('ShaderNodeMix'); tint.data_type = 'RGBA'; tint.blend_type = 'MULTIPLY'; tint.inputs['Factor'].default_value = 1.0
tint.inputs[7].default_value = (1.0, 0.72, 0.42, 1)
L.new(night.outputs['Color'], tint.inputs[6])
L.new(tint.outputs[2], bsdf.inputs['Emission Color'])
L.new(mul.outputs['Value'], bsdf.inputs['Emission Strength'])
earth.data.materials.append(m)
# Clouds
bpy.ops.mesh.primitive_uv_sphere_add(segments=256, ring_count=128, radius=1.006)
cl = bpy.context.object; bpy.ops.object.shade_smooth(); cl.rotation_euler[2] = math.radians(rotz + 8)
cm = bpy.data.materials.new("Clouds"); cm.use_nodes = True; cn = cm.node_tree.nodes; cL = cm.node_tree.links
out = cn['Material Output']; cb = cn['Principled BSDF']; cb.inputs['Base Color'].default_value = (1, 1, 1, 1); cb.inputs['Roughness'].default_value = 0.9
ct = cn.new('ShaderNodeTexImage'); ct.image = img('8k_earth_clouds.jpg', 'Non-Color')
tr = cn.new('ShaderNodeBsdfTransparent'); mx = cn.new('ShaderNodeMixShader')
cL.new(ct.outputs['Color'], mx.inputs['Fac']); cL.new(tr.outputs[0], mx.inputs[1]); cL.new(cb.outputs[0], mx.inputs[2]); cL.new(mx.outputs[0], out.inputs['Surface'])
cl.data.materials.append(cm)
# Atmosphere shell (volume)
bpy.ops.mesh.primitive_uv_sphere_add(segments=128, ring_count=64, radius=1.035)
at = bpy.context.object; bpy.ops.object.shade_smooth()
am = bpy.data.materials.new("Atmo"); am.use_nodes = True; an = am.node_tree.nodes; aL = am.node_tree.links
an.remove(an['Principled BSDF'])
vs = an.new('ShaderNodeVolumeScatter'); vs.inputs['Color'].default_value = (0.25, 0.5, 1.0, 1); vs.inputs['Density'].default_value = 9.0
aL.new(vs.outputs[0], an['Material Output'].inputs['Volume'])
at.data.materials.append(am)
# Sun
bpy.ops.object.light_add(type='SUN'); sun = bpy.context.object; sun.data.energy = 4.5; sun.data.angle = math.radians(0.6)
sun.rotation_euler = (-sun_dir).to_track_quat('-Z', 'Y').to_euler()
# World: milky way
w = bpy.data.worlds.new("W"); sc.world = w; w.use_nodes = True; wn = w.node_tree.nodes; wL = w.node_tree.links
env = wn.new('ShaderNodeTexEnvironment'); env.image = img('8k_stars_milky_way.jpg')
bg = wn['Background']; bg.inputs["Strength"].default_value = 1.0; wL.new(env.outputs['Color'], bg.inputs['Color'])
# Camera
bpy.ops.object.camera_add(location=(0, 0, 0)); cam = bpy.context.object; sc.camera = cam; cam.data.lens = 50
pos = Vector((0.2, -3.1, 1.15)); cam.location = pos
target = Vector((0.15, 0.0, 0.25))
cam.rotation_euler = (target - pos).to_track_quat('-Z', 'Y').to_euler()
sc.render.image_settings.file_format = 'JPEG'; sc.render.image_settings.quality = 88
sc.render.filepath = f"C:/repo/portfolio-3d/blender/out/earth_{int(rotz)}_{res}.jpg"
bpy.ops.render.render(write_still=True)
print("DONE", sc.render.filepath)
