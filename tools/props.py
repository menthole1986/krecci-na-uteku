# Vymodeluje v Blenderu pavouky, botu a brusli a uloží je jako .glb pro hru.
#
#   /Applications/Blender.app/Contents/MacOS/Blender -b --python tools/props.py
#
# S proměnnou PROPS_PREVIEW=/nejaka/slozka vykreslí ke každému modelu i náhled.
# Zvířata se dívají směrem -Y (po exportu +Z), boty mají špičku směrem +X.
import bpy, bmesh, os, math
from mathutils import Vector

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets', 'models')
PREVIEW = os.environ.get('PROPS_PREVIEW')


def lin(hexcol):
    out = []
    for i in (16, 8, 0):
        c = ((hexcol >> i) & 255) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return tuple(out)


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def material(name, color, rough=0.6, metal=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    return m


def only(o):
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o


def sphere(loc, r, scale=(1, 1, 1), mat=None, seg=24, name='s'):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, radius=r, location=loc)
    o = bpy.context.active_object
    o.name = name
    o.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    bpy.ops.object.shade_smooth()
    if mat:
        o.data.materials.append(mat)
    return o


def box(lo, hi, mat=None, bevel=0.0, name='b'):
    lo, hi = Vector(lo), Vector(hi)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(lo + hi) / 2)
    o = bpy.context.active_object
    o.name = name
    o.scale = hi - lo
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel:
        m = o.modifiers.new('bevel', 'BEVEL')
        m.width = bevel
        m.segments = 4
        bpy.ops.object.modifier_apply(modifier=m.name)
        bpy.ops.object.shade_smooth()
    if mat:
        o.data.materials.append(mat)
    return o


def capsule(p1, p2, r, mat=None, name='c'):
    """Válec mezi dvěma body se zakulacenými konci."""
    p1, p2 = Vector(p1), Vector(p2)
    d = p2 - p1
    bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=r, depth=d.length, location=(p1 + p2) / 2)
    c = bpy.context.active_object
    c.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    bpy.ops.object.shade_smooth()
    if mat:
        c.data.materials.append(mat)
    ends = [sphere(p, r, mat=mat, seg=12) for p in (p1, p2)]
    return join([c] + ends, name)


def join(objs, name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    o = bpy.context.active_object
    o.name = name
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return o


def blob(blobs, mat, voxel=0.02, iterations=12, ratio=0.3, cut_z=None, name='blob'):
    """Několik koulí slitých do jednoho hladkého tvaru."""
    o = join([sphere(loc, r, sc, seg=32) for loc, r, sc in blobs], name)
    rem = o.modifiers.new('remesh', 'REMESH')
    rem.mode = 'VOXEL'
    rem.voxel_size = voxel
    bpy.ops.object.modifier_apply(modifier=rem.name)
    sm = o.modifiers.new('smooth', 'SMOOTH')
    sm.factor = 0.8
    sm.iterations = iterations
    bpy.ops.object.modifier_apply(modifier=sm.name)
    if cut_z is not None:
        bm = bmesh.new()
        bm.from_mesh(o.data)
        geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
        bmesh.ops.bisect_plane(bm, geom=geom, plane_co=(0, 0, cut_z), plane_no=(0, 0, 1), clear_inner=True)
        bm.to_mesh(o.data)
        bm.free()
    dec = o.modifiers.new('dec', 'DECIMATE')
    dec.ratio = ratio
    bpy.ops.object.modifier_apply(modifier=dec.name)
    bpy.ops.object.shade_smooth()
    o.data.materials.append(mat)
    return o


def set_origin(o, point):
    bpy.context.scene.cursor.location = point
    only(o)
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR')


def export(name, objs, cam=((1.6, -2.6, 1.5), (0, 0, 0.3))):
    if PREVIEW:
        render(name, cam)
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, name + '.glb'), export_format='GLB',
                              use_selection=True, export_apply=True, export_yup=True)
    print('HOTOVO', name)


def render(name, cam):
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 16
    scene.render.resolution_x, scene.render.resolution_y = 560, 400
    world = bpy.data.worlds.new('w')
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs[0].default_value = (0.9, 0.88, 0.85, 1)
    scene.world = world
    extra = []
    bpy.ops.object.light_add(type='SUN', rotation=(math.radians(50), 0, math.radians(30)))
    bpy.context.active_object.data.energy = 3
    extra.append(bpy.context.active_object)
    bpy.ops.mesh.primitive_plane_add(size=30)
    bpy.context.active_object.data.materials.append(material('floor', (0.8, 0.75, 0.7), 0.9))
    extra.append(bpy.context.active_object)
    pos, look = Vector(cam[0]), Vector(cam[1])
    bpy.ops.object.camera_add(location=pos)
    c = bpy.context.active_object
    c.rotation_euler = (look - pos).to_track_quat('-Z', 'Y').to_euler()
    scene.camera = c
    extra.append(c)
    scene.render.filepath = os.path.join(PREVIEW, name + '.png')
    bpy.ops.render.render(write_still=True)
    for o in extra:
        bpy.data.objects.remove(o)


# ------------------------------------------------------------------ pavouk
def spider(name, body_hex, leg_hex, knee_hex=None, leg_r=0.035, fuzzy=False):
    reset()
    body_mat = material('Body', lin(body_hex), 0.85)
    leg_mat = material('Legs', lin(leg_hex), 0.8)
    knee_mat = material('Knee', lin(knee_hex), 0.8) if knee_hex else leg_mat
    white = material('EyeWhite', (1, 1, 1), 0.25)
    pupil = material('Pupil', lin(0x8E1021), 0.2)
    body = blob([
        ((0, 0.24, 0.46), 0.36, (1, 1.15, 0.92)),     # zadeček
        ((0, -0.20, 0.40), 0.25, (1.05, 1, 0.9)),     # hlavohruď
    ], body_mat, voxel=0.02, iterations=8, name=name)
    parts = []
    for s in (-1, 1):
        parts.append(sphere((s * 0.11, -0.40, 0.50), 0.085, mat=white))
        parts.append(sphere((s * 0.11, -0.465, 0.50), 0.045, mat=pupil, seg=16))
        parts.append(sphere((s * 0.05, -0.43, 0.63), 0.03, mat=white, seg=12))
        # kusadla
        parts.append(capsule((s * 0.07, -0.42, 0.34), (s * 0.06, -0.47, 0.22), 0.035, leg_mat))
    if fuzzy:
        # pruhy na zadečku
        for i, y in enumerate((0.08, 0.26, 0.44)):
            parts.append(sphere((0, y, 0.50), 0.33 - i * 0.03, (1.02, 0.16, 0.86), mat=knee_mat))
    body = join([body] + parts, name)

    legs = []
    for s in (-1, 1):
        for i in range(4):
            a = Vector((s * 0.20, -0.30 + i * 0.12, 0.40))
            spread = (i - 1.5)
            knee = a + Vector((s * 0.42, spread * 0.16, 0.34))
            foot = a + Vector((s * 0.82, spread * 0.36, -0.40))
            segs = [capsule(a, knee, leg_r, leg_mat), capsule(knee, foot, leg_r * 0.8, leg_mat)]
            if knee_hex:
                segs.append(sphere(knee, leg_r * 1.5, mat=knee_mat, seg=12))
            leg = join(segs, f'Leg{len(legs)}')
            set_origin(leg, a)
            legs.append(leg)
    for leg in legs:
        leg.parent = body
    export(name, [body] + legs, cam=((1.5, -2.3, 1.5), (0, 0, 0.3)))


# ------------------------------------------------------------------ bota a brusle
def laces(xs, z_of, mat, half=0.085):
    return [capsule((x, -half, z_of(x)), (x, half, z_of(x)), 0.013, mat) for x in xs]


def sneaker():
    reset()
    main = material('Main', lin(0xE8483F), 0.7)       # tuhle barvu si hra přebarvuje
    sole = material('Sole', lin(0xF4F4F0), 0.6)
    dark = material('Dark', lin(0x2A2A30), 0.9)
    upper = blob([
        ((0.20, 0, 0.19), 0.20, (1, 0.9, 1)),
        ((0.19, 0, 0.28), 0.15, (1, 0.95, 1)),
        ((0.33, 0, 0.19), 0.19, (1, 0.9, 1)),
        ((0.47, 0, 0.17), 0.18, (1, 0.92, 1)),
        ((0.62, 0, 0.14), 0.165, (1, 0.98, 1)),
        ((0.79, 0, 0.11), 0.155, (1.2, 1.08, 0.85)),
    ], main, iterations=30, cut_z=0.04, name='sneaker')
    parts = [
        box((-0.02, -0.185, 0.0), (1.0, 0.185, 0.075), sole, bevel=0.07),
        sphere((0.84, 0, 0.10), 0.145, (1.1, 1.15, 0.78), mat=sole),      # špička
        sphere((0.19, 0, 0.405), 0.11, (1.05, 0.95, 0.28), mat=dark),     # otvor pro nohu
        box((0.0, -0.05, 0.12), (0.03, 0.05, 0.32), sole, bevel=0.01),    # poutko na patě
        capsule((0.30, -0.172, 0.16), (0.66, -0.165, 0.10), 0.016, sole), # proužek z boku
        capsule((0.30, 0.172, 0.16), (0.66, 0.165, 0.10), 0.016, sole),
    ]
    parts += laces((0.40, 0.47, 0.54, 0.61), lambda x: 0.378 - (x - 0.40) * 0.37, sole, half=0.075)
    o = join([upper] + parts, 'sneaker')
    export('sneaker', [o], cam=((1.5, -1.7, 1.0), (0.5, 0, 0.15)))


def skate():
    reset()
    main = material('Main', lin(0xFFFFFF), 0.5)
    pink = material('Laces', lin(0xFF7FB0), 0.6)
    steel = material('Steel', lin(0xC9D2DA), 0.25, metal=0.9)
    dark = material('Dark', lin(0x3A3A44), 0.8)
    boot = blob([
        ((0.20, 0, 0.36), 0.20, (1, 0.95, 1)),
        ((0.18, 0, 0.58), 0.17, (1, 0.95, 1.1)),
        ((0.17, 0, 0.74), 0.15, (1, 0.95, 0.8)),
        ((0.33, 0, 0.34), 0.19, (1, 0.95, 1)),
        ((0.46, 0, 0.31), 0.18, (1.1, 1, 0.95)),
        ((0.61, 0, 0.29), 0.17, (1, 1, 0.95)),
        ((0.76, 0, 0.27), 0.16, (1.25, 1.08, 0.8)),
    ], main, iterations=30, cut_z=0.17, name='skate')
    parts = [
        box((0.0, -0.17, 0.14), (0.98, 0.17, 0.19), dark, bevel=0.02),    # podrážka
        box((-0.06, -0.012, 0.0), (1.08, 0.012, 0.05), steel),            # nůž
        sphere((1.06, 0, 0.045), 0.045, (1, 0.28, 1), mat=steel, seg=16),
        capsule((0.20, 0, 0.05), (0.20, 0, 0.14), 0.04, steel),
        capsule((0.75, 0, 0.05), (0.75, 0, 0.14), 0.04, steel),
        sphere((0.17, 0, 0.845), 0.10, (1.05, 0.95, 0.25), mat=dark),     # otvor pro nohu
    ]
    parts += laces((0.36, 0.43, 0.50, 0.57, 0.64), lambda x: 0.50 - (x - 0.36) * 0.36, pink)
    parts += [capsule((0.335, -0.07, z), (0.335, 0.07, z), 0.013, pink) for z in (0.58, 0.66, 0.74)]
    o = join([boot] + parts, 'skate')
    export('skate', [o], cam=((1.6, -1.9, 1.2), (0.5, 0, 0.4)))


spider('spider', 0x3A3340, 0x2B2630)
spider('tarantula', 0x6B4630, 0x4A2F20, knee_hex=0xE8863A, leg_r=0.05, fuzzy=True)
sneaker()
skate()
