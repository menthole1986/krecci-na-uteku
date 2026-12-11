# Vymodeluje křečka v Blenderu a uloží ho jako .glb pro hru.
#
#   /Applications/Blender.app/Contents/MacOS/Blender -b --python tools/hamster.py -- lili
#   /Applications/Blender.app/Contents/MacOS/Blender -b --python tools/hamster.py -- faflik
#
# Křeček se dívá směrem -Y (v Blenderu "zepředu"), po exportu do glTF tedy směrem +Z.
import bpy, bmesh, sys, os, math
from mathutils import Vector, noise

kind = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else 'lili'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets', 'models', kind + '.glb')
PREVIEW = os.environ.get('HAMSTER_PREVIEW')


def lin(hexcol):
    """sRGB hex -> lineární barva, jak ji chce Blender i glTF."""
    out = []
    for i in (16, 8, 0):
        c = ((hexcol >> i) & 255) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return Vector(out)


LOOK = {
    # Roborovského křečík: pískový hřbet, hodně bílé zespodu, bílé skvrnky nad očima
    'lili': dict(fur=lin(0xD9A35F), dark=lin(0xB9803F), belly=lin(0xFFFDF8), stripe=None, brows=True, belly_shift=0.10, scale=0.88),
    # džungarský křečík: šedohnědý, tmavý pruh po hřbetě, světlé bříško
    'faflik': dict(fur=lin(0x8C8075), dark=lin(0x6A5F56), belly=lin(0xF3EEE6), stripe=lin(0x2E2622), brows=False, belly_shift=0.0, scale=1.0),
}[kind]

bpy.ops.wm.read_factory_settings(use_empty=True)


def sphere(name, loc, r, scale=(1, 1, 1), seg=32):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, radius=r, location=loc)
    o = bpy.context.active_object
    o.name = name
    o.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return o


def material(name, color, rough=0.6, vertex=False):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (*color, 1)
    bsdf.inputs['Roughness'].default_value = rough
    if vertex:
        n = m.node_tree.nodes.new('ShaderNodeVertexColor')
        n.layer_name = 'Color'
        m.node_tree.links.new(n.outputs['Color'], bsdf.inputs['Base Color'])
    return m


# ---- tělo: několik koulí slitých do jednoho hladkého tvaru
blobs = [
    ((0, 0.06, 0.42), 0.42, (1.0, 1.22, 0.95)),      # trup
    ((0, -0.34, 0.50), 0.34, (1.0, 1.0, 0.95)),      # hlava
    ((0.20, -0.44, 0.40), 0.17, (1, 1, 1)),          # líčka
    ((-0.20, -0.44, 0.40), 0.17, (1, 1, 1)),
    ((0, -0.60, 0.45), 0.13, (1.1, 1, 0.9)),         # čumáček
    ((0.24, 0.22, 0.26), 0.25, (1, 1.1, 1)),         # zadní stehna
    ((-0.24, 0.22, 0.26), 0.25, (1, 1.1, 1)),
    ((0, 0.50, 0.30), 0.10, (1, 1, 1)),              # ocásek
]
parts = [sphere('blob', loc, r, sc) for loc, r, sc in blobs]
bpy.ops.object.select_all(action='DESELECT')
for o in parts:
    o.select_set(True)
bpy.context.view_layer.objects.active = parts[0]
bpy.ops.object.join()
body = bpy.context.active_object
body.name = 'Body'
# počátek objektu na zem doprostřed, ať souřadnice vrcholů odpovídají těm ve skriptu
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

rem = body.modifiers.new('remesh', 'REMESH')
rem.mode = 'VOXEL'
rem.voxel_size = 0.022
rem.use_smooth_shade = True
bpy.ops.object.modifier_apply(modifier=rem.name)
sm = body.modifiers.new('smooth', 'SMOOTH')
sm.factor = 0.9
sm.iterations = 25
bpy.ops.object.modifier_apply(modifier=sm.name)
dec = body.modifiers.new('dec', 'DECIMATE')
dec.ratio = 0.22
bpy.ops.object.modifier_apply(modifier=dec.name)
bpy.ops.object.shade_smooth()


def smooth(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


# ---- zbarvení po vrcholech
mesh = body.data
attr = mesh.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
for v in mesh.vertices:
    x, y, z = v.co
    n = noise.noise(Vector((x * 7, y * 7, z * 7)))
    col = LOOK['fur'].lerp(LOOK['dark'], smooth(0.35, 0.9, z + y * 0.25) * 0.55)
    col = col * (1 + n * 0.07)
    # světlé bříško: dole a vepředu, okraj trochu zvlněný
    score = (0.40 - z) * 2.2 + (-y - 0.12) * 0.8 + LOOK['belly_shift'] + n * 0.05
    white = smooth(0.0, 0.22, score)
    # světlý čumák a líčka
    d = (Vector((abs(x), y, z)) - Vector((0.12, -0.55, 0.40))).length
    white = max(white, 1 - smooth(0.13, 0.25, d))
    if LOOK['brows']:
        d = (Vector((abs(x), y, z)) - Vector((0.15, -0.52, 0.74))).length
        white = max(white, 1 - smooth(0.05, 0.10, d))
    col = col.lerp(LOOK['belly'], white)
    if LOOK['stripe'] is not None:
        on_back = smooth(0.50, 0.62, z + max(0.0, y) * 0.55) * smooth(-0.56, -0.40, y)
        s = (1 - smooth(0.028, 0.06, abs(x))) * on_back
        col = col.lerp(LOOK['stripe'], s)
    attr.data[v.index].color = (col.x, col.y, col.z, 1)
mesh.color_attributes.active_color = attr
mesh.materials.append(material('Fur', (0.6, 0.5, 0.4), 0.95, vertex=True))

# ---- drobnosti
fur_mat = material('FurPlain', tuple(LOOK['fur'].lerp(LOOK['dark'], 0.3)), 0.95)
pink = material('Pink', tuple(lin(0xF2A0AE)), 0.7)
skin = material('Skin', tuple(lin(0xF3B9A6)), 0.7)
black = material('Eye', (0.004, 0.004, 0.005), 0.08)
white = material('Glint', (1, 1, 1), 0.2)
extras = []
for s in (-1, 1):
    ear = sphere('Ear', (s * 0.23, -0.30, 0.83), 0.125, (1, 0.42, 1.05))
    ear.rotation_euler = (math.radians(-12), math.radians(s * 14), math.radians(s * -18))
    ear.data.materials.append(fur_mat)
    inner = sphere('EarInner', (s * 0.232, -0.335, 0.83), 0.085, (1, 0.3, 1.05))
    inner.rotation_euler = ear.rotation_euler
    inner.data.materials.append(pink)
    eye = sphere('Eye', (s * 0.175, -0.585, 0.62), 0.058)
    eye.data.materials.append(black)
    glint = sphere('Glint', (s * 0.16, -0.635, 0.645), 0.016, seg=12)
    glint.data.materials.append(white)
    front = sphere('FootFront', (s * 0.17, -0.42, 0.045), 0.075, (0.9, 1.5, 0.6), seg=16)
    front.data.materials.append(skin)
    back = sphere('FootBack', (s * 0.27, 0.16, 0.045), 0.085, (0.9, 1.7, 0.55), seg=16)
    back.data.materials.append(skin)
    extras += [ear, inner, eye, glint, front, back]
nose = sphere('Nose', (0, -0.722, 0.485), 0.036, (1.2, 0.8, 0.85), seg=16)
nose.data.materials.append(pink)
extras.append(nose)
for o in extras:
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.ops.object.shade_smooth()

bpy.ops.object.select_all(action='SELECT')
bpy.context.view_layer.objects.active = body
bpy.ops.object.join()
body = bpy.context.active_object
body.name = kind
body.scale = (LOOK['scale'],) * 3
bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)

if PREVIEW:
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 24
    scene.render.resolution_x, scene.render.resolution_y = 960, 480
    world = bpy.data.worlds.new('w')
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs[0].default_value = (0.9, 0.88, 0.85, 1)
    world.node_tree.nodes['Background'].inputs[1].default_value = 0.9
    scene.world = world
    bpy.ops.object.light_add(type='SUN', location=(2, -3, 5))
    bpy.context.active_object.data.energy = 3
    bpy.context.active_object.rotation_euler = (math.radians(50), 0, math.radians(30))
    # dva pohledy vedle sebe: zepředu a zezadu shora
    second = body.copy()
    second.data = body.data
    scene.collection.objects.link(second)
    body.location.x = -0.75
    body.rotation_euler.z = math.radians(35)
    second.location.x = 0.75
    second.rotation_euler.z = math.radians(200)
    bpy.ops.mesh.primitive_plane_add(size=20)
    bpy.context.active_object.data.materials.append(material('floor', (0.8, 0.75, 0.7), 0.9))
    bpy.ops.object.camera_add(location=(0, -3.6, 1.7), rotation=(math.radians(72), 0, 0))
    cam = bpy.context.active_object
    cam.data.lens = 60
    scene.camera = cam
    scene.render.filepath = PREVIEW
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(second)
    body.location.x = 0
    body.rotation_euler.z = 0

bpy.ops.object.select_all(action='DESELECT')
body.select_set(True)
bpy.context.view_layer.objects.active = body
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_apply=True,
                          export_vertex_color='MATERIAL', export_yup=True)
print('HOTOVO', OUT, len(body.data.vertices), 'vrcholu')
