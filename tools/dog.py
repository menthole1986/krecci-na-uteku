# Vymodeluje čivavu Sheldona pro HD verzi.
# Blender -b --python tools/dog.py          (náhled: DOG_PREVIEW=soubor.png)
# Pes se dívá směrem -Y, po exportu do glTF tedy směrem +Z. Nohy, hlava a ocas jsou zvlášť, ať se dají rozhýbat.
import bpy, os, math
from mathutils import Vector, noise
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'hd', 'models', 'sheldon.glb')
def lin(h):
    o = []
    for i in (16, 8, 0):
        c = ((h >> i) & 255) / 255
        o.append(c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4)
    return Vector(o)
TAN, DARK, WHITE, CREAM = lin(0xC98F55), lin(0x9A6436), lin(0xFBF3E6), lin(0xE8C79A)
bpy.ops.wm.read_factory_settings(use_empty=True)
def smooth(a, b, x):
    t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t)
def material(name, color, rough=.6, vertex=False):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough
    if vertex:
        n = m.node_tree.nodes.new('ShaderNodeVertexColor'); n.layer_name = 'Color'; m.node_tree.links.new(n.outputs['Color'], b.inputs['Base Color'])
    return m
FUR = material('Fur', (.6, .5, .4), .95, True); EYE = material('Eye', (.012, .006, .004), .06); NOSE = material('Nose', (.01, .008, .008), .35); PINK = material('Pink', tuple(lin(0xE0A592)), .8); GL = material('Glint', (1, 1, 1), .2)
def ball(loc, r, sc=(1, 1, 1), rot=(0, 0, 0), seg=28):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, radius=r, location=loc, rotation=rot, scale=sc); o = bpy.context.active_object
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); return o
def limb(a, b, ra, rb, n=9):
    a, b = Vector(a), Vector(b); return [(tuple(a.lerp(b, i / (n - 1))), ra + (rb - ra) * i / (n - 1), (1, 1, 1)) for i in range(n)]
def blend(name, blobs, voxel, ratio, color, pivot, it=10):
    ps = [ball(b[0], b[1], b[2], b[3] if len(b) > 3 else (0, 0, 0)) for b in blobs]
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in ps]; bpy.context.view_layer.objects.active = ps[0]; bpy.ops.object.join(); o = bpy.context.active_object; o.name = name
    r = o.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = voxel; r.use_smooth_shade = True; bpy.ops.object.modifier_apply(modifier='r')
    s = o.modifiers.new('s', 'SMOOTH'); s.factor = .8; s.iterations = it; bpy.ops.object.modifier_apply(modifier='s')
    d = o.modifiers.new('d', 'DECIMATE'); d.ratio = ratio; bpy.ops.object.modifier_apply(modifier='d'); bpy.ops.object.shade_smooth()
    at = o.data.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
    for v in o.data.vertices:
        n = noise.noise(v.co * 5); c = color(v.co, n) * (1 + n * .1); at.data[v.index].color = (*c, 1)
    o.data.color_attributes.active_color = at; o.data.materials.append(FUR)
    for v in o.data.vertices: v.co -= Vector(pivot)
    o.location = pivot; return o
back = lambda p: TAN.lerp(DARK, smooth(1.25, 1.75, p.z) * .55)
def cbody(p, n):
    w = smooth(.95, .72, p.z + n * .1) * .9; w = max(w, smooth(-.62, -.95, p.y + n * .1) * smooth(1.75, 1.35, p.z)); return back(p).lerp(WHITE, min(1, w))
body = blend('Body', [((0, .45, 1.22), .47, (.86, 1.12, .95)), ((0, 0, 1.2), .46, (.86, 1.2, .98)), ((0, -.45, 1.24), .5, (.86, 1, 1.05)), ((0, -.78, 1.22), .33, (.95, .9, 1.25)), ((0, -.72, 1.6), .3, (.9, .95, 1)), ((0, -.86, 1.85), .25, (.95, 1, 1)), ((.24, .56, 1.0), .28, (.8, 1.1, 1.15)), ((-.24, .56, 1.0), .28, (.8, 1.1, 1.15)), ((.24, -.5, 1.0), .22, (.8, 1, 1.2)), ((-.24, -.5, 1.0), .22, (.8, 1, 1.2))], .034, .2, cbody, (0, 0, 0), 14)
def chead(p, n):
    blaze = smooth(.13, .05, abs(p.x) + n * .03) * smooth(-1.0, -1.25, p.y); muzzle = smooth(.36, .24, (Vector((p.x, p.y, p.z)) - Vector((0, -1.62, 2.0))).length); chin = smooth(2.0, 1.9, p.z)
    cheek = smooth(.3, .16, (Vector((abs(p.x), p.y, p.z)) - Vector((.24, -1.3, 1.95))).length) * .7; return TAN.lerp(DARK, smooth(2.35, 2.6, p.z) * .35).lerp(WHITE, min(1, max(blaze, muzzle, chin, cheek)))
PH = (0, -.95, 2.0)
head = blend('Head', [((0, -1.08, 2.24), .4, (1.02, 1, .95)), ((0, -1.25, 2.12), .3, (1.1, 1, .9)), ((.2, -1.25, 2.02), .17, (1, 1, 1)), ((-.2, -1.25, 2.02), .17, (1, 1, 1)), ((0, -1.5, 2.03), .155, (1.05, 1.1, .82)), ((0, -1.64, 2.02), .115, (1.1, 1, .85)), ((0, -1.5, 1.93), .11, (1, 1.2, .6)), ((0, -.92, 2.0), .27, (1, 1, 1))], .026, .2, chead, PH, 9)
def child(o, parent, pv):
    for v in o.data.vertices: v.co -= Vector(pv)
    o.parent = parent; o.location = (0, 0, 0); return o
def cear(p, n): return TAN.lerp(DARK, smooth(2.55, 2.95, p.z) * .5).lerp(CREAM, smooth(.52, .7, abs(p.x) + n * .1) * smooth(2.7, 2.4, p.z))
for s in (-1, 1):
    # ucho: plochý trojúhelník s měkkými třásněmi dole
    ear = []
    for i in range(11):
        t = i / 10; ear.append(((s * (.27 + .27 * t), -1.02 + .02 * t, 2.42 + .5 * t), .17 * (1 - t) ** .75 + .025, (1.15, .32, 1.1)))
    ear += [((s * .4, -.99, 2.32), .12, (1, .45, 1.5)), ((s * .47, -.97, 2.26), .085, (1, .5, 1.9)), ((s * .53, -.96, 2.4), .065, (.9, .5, 1.9))]
    e = blend('Ear', ear, .021, .2, cear, (0, 0, 0), 4); child(e, head, PH)
    inn = ball((s * .385, -1.075, 2.55), .1, (.95, .2, 2.0), (0, math.radians(s * 28), 0)); inn.data.materials.append(PINK); child(inn, head, PH)
    ey = ball((s * .19, -1.45, 2.2), .1, (.95, .8, 1)); ey.data.materials.append(EYE); child(ey, head, PH)
    gl = ball((s * .165, -1.535, 2.245), .021, seg=10); gl.data.materials.append(GL); child(gl, head, PH)
    bpy.context.view_layer.objects.active = ey
no = ball((0, -1.775, 2.065), .066, (1.25, .8, .9)); no.data.materials.append(NOSE); child(no, head, PH)
for o in list(bpy.data.objects):
    if o.parent == head:
        o.select_set(True); bpy.context.view_layer.objects.active = o
        for p in o.data.polygons: p.use_smooth = True
for n, x, y in (('LegFL', .24, -.52), ('LegFR', -.24, -.52), ('LegBL', .25, .62), ('LegBR', -.25, .62)):
    f = n[3] == 'F'; pv = (x, y, .98)
    bl = limb((x, y, .95), (x, y - (0 if f else -.16), .5), .15 if f else .2, .085) + limb((x, y - (0 if f else -.16), .5), (x, y - .03, .1), .085, .075, 7) + [((x, y - .1, .075), .1, (.95, 1.45, .75))]
    blend(n, bl, .024, .2, lambda p, n: TAN.lerp(WHITE, smooth(.62, .4, p.z + n * .06)), pv, 7)
tl = []
for i in range(16):
    t = i / 15; a = t * 3.0; tl.append(((0, .92 + math.sin(a) * .28 + .03, 1.38 + (1 - math.cos(a)) * .3), .075 + math.sin(t * math.pi) * .13, (.75, 1, 1)))
blend('Tail', tl, .028, .2, lambda p, n: TAN.lerp(CREAM, smooth(1.55, 1.9, p.z + n * .1)), (0, .9, 1.38), 5)
print('TROJUHELNIKU', sum(len(o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'))
os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_apply=False, export_yup=True, export_vertex_color='ACTIVE')
