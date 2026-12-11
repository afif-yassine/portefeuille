# Plans 1-2 of the intro: universe -> Earth -> dive over France to Paris (Blender Cycles).
import bpy, math, sys
from mathutils import Vector
RAW = "C:/repo/portfolio-3d/raw/"
OUT = "C:/repo/portfolio-3d/blender/out/"
argv = sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
mode = argv[0] if argv else "stills"          # stills | anim
frames = [int(x) for x in argv[1].split(",")] if len(argv) > 1 else [1, 90, 170, 240, 300]
FPS, END = 30, 300
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
pr = bpy.context.preferences.addons['cycles'].preferences
pr.compute_device_type = 'OPTIX'; pr.get_devices()
for d in pr.devices: d.use = True
sc.cycles.device = 'GPU'; sc.cycles.samples = 48; sc.cycles.use_denoising = True
sc.cycles.denoiser = 'OPTIX'
sc.render.resolution_x, sc.render.resolution_y = 1920, 1080
sc.render.resolution_percentage = 50
if mode == "anim": sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = 1280, 720, 100
if mode == "anim4k": sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = 3840, 2160, 100; sc.cycles.samples = 96
if mode == "anim1080": sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = 1920, 1080, 100; sc.cycles.samples = 64
sc.render.fps = FPS; sc.frame_start = 1; sc.frame_end = END
sc.render.use_motion_blur = True; sc.render.motion_blur_shutter = 0.4
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Punchy'
def img(name, cs='sRGB'):
    i = bpy.data.images.load(RAW + name); i.colorspace_settings.name = cs; return i
sun_dir = Vector((0.9, 0.3, 0.4)).normalized()
def sphere(r, seg=256, ring=128):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=ring, radius=r)
    o = bpy.context.object; bpy.ops.object.shade_smooth(); return o
# --- Earth
earth = sphere(1.0)
m = bpy.data.materials.new("Earth"); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links
b = N['Principled BSDF']; b.inputs['Roughness'].default_value = 0.75
day = N.new('ShaderNodeTexImage'); day.image = img('8k_earth_daymap.jpg'); L.new(day.outputs['Color'], b.inputs['Base Color'])
night = N.new('ShaderNodeTexImage'); night.image = img('8k_earth_nightmap.jpg')
geo = N.new('ShaderNodeNewGeometry')
dot = N.new('ShaderNodeVectorMath'); dot.operation = 'DOT_PRODUCT'; dot.inputs[1].default_value = sun_dir
L.new(geo.outputs['Normal'], dot.inputs[0])
mr = N.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = 0.05; mr.inputs['From Max'].default_value = -0.25
L.new(dot.outputs['Value'], mr.inputs['Value'])
mul = N.new('ShaderNodeMath'); mul.operation = 'MULTIPLY'; mul.inputs[1].default_value = 6.0; L.new(mr.outputs['Result'], mul.inputs[0])
tint = N.new('ShaderNodeMix'); tint.data_type = 'RGBA'; tint.blend_type = 'MULTIPLY'; tint.inputs['Factor'].default_value = 1.0
tint.inputs[7].default_value = (1.0, 0.72, 0.42, 1); L.new(night.outputs['Color'], tint.inputs[6])
L.new(tint.outputs[2], b.inputs['Emission Color']); L.new(mul.outputs['Value'], b.inputs['Emission Strength'])
earth.data.materials.append(m)
# Paris point from UVs (u = (lon+180)/360, v = (lat+90)/180)
LAT, LON = 48.8566, 2.3522
tu, tv = (LON + 180) / 360, (LAT + 90) / 180
uvl = earth.data.uv_layers.active.data; best = (9, None)
for poly in earth.data.polygons:
    for li in poly.loop_indices:
        u, v = uvl[li].uv; dd = (u - tu) ** 2 + (v - tv) ** 2
        if dd < best[0]: best = (dd, earth.data.loops[li].vertex_index)
p_local = earth.data.vertices[best[1]].co.copy().normalized()
# --- Clouds + atmosphere
cl = sphere(1.006)
cm = bpy.data.materials.new("Clouds"); cm.use_nodes = True; cn = cm.node_tree.nodes; cL = cm.node_tree.links
cb = cn['Principled BSDF']; cb.inputs['Base Color'].default_value = (1, 1, 1, 1); cb.inputs['Roughness'].default_value = 0.9
ct = cn.new('ShaderNodeTexImage'); ct.image = img('8k_earth_clouds.jpg', 'Non-Color')
tr = cn.new('ShaderNodeBsdfTransparent'); mx = cn.new('ShaderNodeMixShader')
cL.new(ct.outputs['Color'], mx.inputs['Fac']); cL.new(tr.outputs[0], mx.inputs[1]); cL.new(cb.outputs[0], mx.inputs[2]); cL.new(mx.outputs[0], cn['Material Output'].inputs['Surface'])
cl.data.materials.append(cm)
at = sphere(1.035, 128, 64)
am = bpy.data.materials.new("Atmo"); am.use_nodes = True; an = am.node_tree.nodes; an.remove(an['Principled BSDF'])
vs = an.new('ShaderNodeVolumeScatter'); vs.inputs['Color'].default_value = (0.25, 0.5, 1.0, 1); vs.inputs['Density'].default_value = 9.0
am.node_tree.links.new(vs.outputs[0], an['Material Output'].inputs['Volume']); at.data.materials.append(am)
# Earth rotation: turns during plan 1, settles for plan 2
ROT_A, ROT_B = -128.0, -112.0
for o in (earth, cl):
    o.rotation_euler[2] = math.radians(ROT_A + (8 if o is cl else 0)); o.keyframe_insert('rotation_euler', index=2, frame=1)
    o.rotation_euler[2] = math.radians(ROT_B + (8 if o is cl else 0)); o.keyframe_insert('rotation_euler', index=2, frame=170)
    o.rotation_euler[2] = math.radians(ROT_B + (8.6 if o is cl else 0)); o.keyframe_insert('rotation_euler', index=2, frame=END)
from mathutils import Matrix
p = (Matrix.Rotation(math.radians(ROT_B), 3, 'Z') @ p_local).normalized()   # Paris in world space once settled
south = (Vector((0, 0, -1)) - p * p.dot(Vector((0, 0, -1)))).normalized()
east = south.cross(p).normalized()
# --- Sun + stars
bpy.ops.object.light_add(type='SUN'); sun = bpy.context.object; sun.data.energy = 4.5; sun.data.angle = math.radians(0.6)
sun.rotation_euler = (-sun_dir).to_track_quat('-Z', 'Y').to_euler()
w = bpy.data.worlds.new("W"); sc.world = w; w.use_nodes = True; wn = w.node_tree.nodes
env = wn.new('ShaderNodeTexEnvironment'); env.image = img('8k_stars_milky_way.jpg')
wn['Background'].inputs['Strength'].default_value = 1.0; w.node_tree.links.new(env.outputs['Color'], wn['Background'].inputs['Color'])
# --- Camera path (distance shrinks smoothly, ends south of Paris looking north over France)
bpy.ops.object.camera_add(); cam = bpy.context.object; sc.camera = cam; cam.data.lens = 40
cam.data.clip_start = 0.001
bpy.ops.object.empty_add(); look = bpy.context.object
tc = cam.constraints.new('TRACK_TO'); tc.target = look; tc.track_axis = 'TRACK_NEGATIVE_Z'; tc.up_axis = 'UP_Y'
keys = [  # frame, direction blend, distance, look point
    (1,   (p * 0.35 + south * 0.55 - east * 0.75), 11.0, Vector((0, 0, 0)) - east * 1.6),
    (90,  (p * 0.55 + south * 0.55 - east * 0.45), 5.2,  Vector((0, 0, 0)) - east * 0.4),
    (170, (p * 0.85 + south * 0.45 - east * 0.15), 2.55, p * 0.55),
    (240, (p * 0.95 + south * 0.32), 1.62, p * 0.95),
    (END, (p * 1.0 + south * 0.26), 1.36, p),
]
for f, d, dist, lp in keys:
    cam.location = d.normalized() * dist; cam.keyframe_insert('location', frame=f)
    look.location = lp; look.keyframe_insert('location', frame=f)
for o in (cam, look):
    for fc in o.animation_data.action.layers[0].strips[0].channelbag(o.animation_data.action.slots[0]).fcurves if hasattr(o.animation_data.action, 'layers') else o.animation_data.action.fcurves:
        for k in fc.keyframe_points: k.interpolation = 'BEZIER'; k.handle_left_type = k.handle_right_type = 'AUTO_CLAMPED'
sc.render.image_settings.file_format = 'JPEG' if mode == 'stills' else 'PNG'
if mode == 'stills':
    sc.render.image_settings.quality = 85
    for f in frames:
        sc.frame_set(f); sc.render.filepath = OUT + f"p12_f{f:03d}.jpg"; bpy.ops.render.render(write_still=True); print("DONE", f)
else:
    sub = {"anim1080": "p12_frames_1080/", "anim4k": "p12_frames_4k/"}.get(mode, "p12_frames/")
    sc.render.use_overwrite = False; sc.render.use_placeholder = True
    sc.render.filepath = OUT + sub + "f_"; bpy.ops.render.render(animation=True); print("ANIM DONE")
