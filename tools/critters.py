# Vymodeluje velkou krysu a havrana pro HD verzi.
# Blender -b --python tools/critters.py -- krysa|havran          (náhled: PREVIEW=soubor.png)
# Zvíře se dívá směrem -Y, po exportu do glTF tedy směrem +Z. Díly, které se hýbou, jsou zvlášť.
import bpy, os, math, sys
from mathutils import Vector, noise
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WHAT = sys.argv[-1] if sys.argv[-1] in ('krysa', 'havran') else 'krysa'
OUT = os.path.join(ROOT, 'hd', 'models', WHAT + '.glb')
def lin(h):
    o = []
    for i in (16, 8, 0):
        c = ((h >> i) & 255) / 255
        o.append(c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4)
    return Vector(o)
bpy.ops.wm.read_factory_settings(use_empty=True)
def smooth(a, b, x):
    t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t)
def material(name, color, rough=.6, vertex=False, metal=0):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if vertex:
        n = m.node_tree.nodes.new('ShaderNodeVertexColor'); n.layer_name = 'Color'; m.node_tree.links.new(n.outputs['Color'], b.inputs['Base Color'])
    return m
def ball(loc, r, sc=(1, 1, 1), rot=(0, 0, 0), seg=24):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, radius=r, location=loc, rotation=rot, scale=sc); o = bpy.context.active_object
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); return o
def limb(a, b, ra, rb, n=9, sc=(1, 1, 1)):
    a, b = Vector(a), Vector(b); return [(tuple(a.lerp(b, i / (n - 1))), ra + (rb - ra) * i / (n - 1), sc) for i in range(n)]
def join(obs):
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in obs]; bpy.context.view_layer.objects.active = obs[0]
    if len(obs) > 1: bpy.ops.object.join()
    return bpy.context.active_object
def paint(o, color, mat):
    at = o.data.color_attributes.get('Color') or o.data.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
    for v in o.data.vertices:
        n = noise.noise(v.co * 5); c = color(v.co, n) * (1 + n * .1); at.data[v.index].color = (*c, 1)
    o.data.color_attributes.active_color = at; o.data.materials.clear(); o.data.materials.append(mat)
def pivot(o, pv, parent=None, ppv=(0, 0, 0)):
    for v in o.data.vertices: v.co -= Vector(pv)
    if parent: o.parent = parent
    o.location = Vector(pv) - Vector(ppv) if parent else Vector(pv); return o
def blend(name, blobs, voxel, ratio, color, pv, mat, it=8, parent=None, ppv=(0, 0, 0)):
    o = join([ball(b[0], b[1], b[2], b[3] if len(b) > 3 else (0, 0, 0)) for b in blobs]); o.name = name
    r = o.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = voxel; r.use_smooth_shade = True; bpy.ops.object.modifier_apply(modifier='r')
    s = o.modifiers.new('s', 'SMOOTH'); s.factor = .8; s.iterations = it; bpy.ops.object.modifier_apply(modifier='s')
    d = o.modifiers.new('d', 'DECIMATE'); d.ratio = ratio; bpy.ops.object.modifier_apply(modifier='d'); bpy.ops.object.shade_smooth()
    paint(o, color, mat); return pivot(o, pv, parent, ppv)
def simple(o, mat, parent, ppv):   # drobný díl jedné barvy, pevně spojený s rodičem
    for p in o.data.polygons: p.use_smooth = True
    o.data.materials.append(mat); return pivot(o, (0, 0, 0), None) if not parent else pivot(o, ppv, parent, ppv)

if WHAT == 'krysa':
    BACK, SIDE, BELLY, PINK = lin(0x4A3D33), lin(0x7A6654), lin(0xB3A491), lin(0xC98F84)
    FUR = material('Fur', (.3, .25, .2), .95, True); SKIN = material('Skin', tuple(PINK), .6, True); EYE = material('Eye', (.01, .004, .003), .05); TOOTH = material('Tooth', tuple(lin(0xD9B45A)), .4); WH = material('Whisk', (.5, .47, .42), .5)
    def cfur(p, n):
        c = SIDE.lerp(BACK, smooth(.55, .95, p.z + n * .12)); return c.lerp(BELLY, smooth(.36, .16, p.z + n * .06) * .8)
    blend('Body', [((0, .62, .54), .47, (.92, 1.05, .98)), ((0, .25, .58), .47, (.9, 1.1, 1)), ((0, -.12, .55), .42, (.88, 1.1, .98)), ((0, -.45, .5), .35, (.92, 1, 1)), ((0, -.72, .55), .28, (.95, 1, 1)), ((.24, .62, .42), .33, (.8, 1.1, 1)), ((-.24, .62, .42), .33, (.8, 1.1, 1)), ((0, 1.0, .46), .24, (1, 1, .9)), ((.2, -.42, .4), .22, (.8, 1, 1.1)), ((-.2, -.42, .4), .22, (.8, 1, 1.1))], .035, .3, cfur, (0, 0, .5), FUR)
    PH = (0, -.8, .6)
    head = blend('Head', [((0, -.86, .62), .26, (1, 1.05, .95)), ((0, -1.05, .62), .235, (1, 1.1, .95))] + limb((0, -1.12, .6), (0, -1.5, .5), .19, .085, 9) + [((.09, -1.38, .47), .075, (1, 1.2, .8)), ((-.09, -1.38, .47), .075, (1, 1.2, .8)), ((0, -1.3, .42), .1, (.8, 1.5, .6))], .022, .3, lambda p, n: SIDE.lerp(BACK, smooth(.62, .85, p.z + n * .08)).lerp(BELLY, smooth(.5, .4, p.z)), PH, FUR, 6)
    for s in (-1, 1):
        e = blend('Ear', [((s * .2, -.9, .86), .16, (1, .22, 1.12), (math.radians(-12), math.radians(s * 24), math.radians(s * 28))), ((s * .155, -.92, .77), .08, (1, .5, 1))], .013, .3, lambda p, n: PINK.lerp(BACK, .35 + n * .2), PH, SKIN, 3, head, PH)
        ey = ball((s * .15, -1.17, .7), .052, (.85, 1, 1)); simple(ey, EYE, head, PH)
        t = ball((s * .022, -1.47, .405), .024, (.8, .6, 2.2), seg=10); simple(t, TOOTH, head, PH)
        for k in range(6):
            a = -.35 + k * .15; bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=.005, radius2=.0012, depth=.42, location=(s * .29, -1.36 + (k % 3) * .05 + .08, .5 + a * .35), rotation=(a * .5, s * (math.pi / 2 - a * .5), s * .45)); o = bpy.context.active_object
            bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); simple(o, WH, head, PH)
    no = ball((0, -1.575, .515), .045, (1.15, .8, .85)); simple(no, material('Nose', tuple(lin(0xB86F68)), .35), head, PH)
    pinkfoot = lambda p, n: SIDE.lerp(PINK, smooth(.2, .13, p.z + n * .03))
    for n, x, y in (('LegFL', .23, -.46), ('LegFR', -.23, -.46), ('LegBL', .33, .56), ('LegBR', -.33, .56)):
        f = n[3] == 'F'
        b = limb((x, y, .4), (x * 1.05, y - .02, .1), .13 if f else .2, .05 if f else .06, 7) + limb((x * 1.05, y + (0 if f else .1), .05), (x * 1.08, y - (.13 if f else .17), .035), .045, .04, 6)
        for t in (-1, 0, 1): b += limb((x * 1.08 + t * .03, y - (.12 if f else .16), .035), (x * 1.08 + t * .065, y - (.22 if f else .27), .02), .024, .014, 5)
        blend(n, b, .013, .3, pinkfoot, (x, y, .42), SKIN, 4)
    # ocas: šest článků za sebou, ať se umí vlnit
    pts = [Vector((0, 1.08 + i * .34, .42 - .3 * smooth(0, 3, i))) for i in range(8)]; par = None; pp = (0, 0, 0)
    for i in range(7):
        r0, r1 = .085 * (1 - i / 7.4), .085 * (1 - (i + 1) / 7.4); L = (pts[i + 1] - pts[i]).length
        bpy.ops.mesh.primitive_cone_add(vertices=12, radius1=r0, radius2=r1, depth=L * 1.02, end_fill_type='NOTHING'); o = bpy.context.active_object
        o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(pts[i + 1] - pts[i]); o.location = (pts[i] + pts[i + 1]) / 2; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        if i == 6: o = join([o, ball(pts[7], r1, seg=8)])
        o.name = 'Tail%d' % (i + 1); paint(o, lambda p, n: PINK.lerp(BACK, .3 + n * .3), SKIN); [setattr(p, 'use_smooth', True) for p in o.data.polygons]
        pivot(o, pts[i], par, pp); par, pp = o, pts[i]
else:
    BLACK, SHEEN = lin(0x0E0E11), lin(0x191C28)
    FE = material('Feather', (.02, .02, .025), .38, True); BK = material('Beak', (.02, .02, .022), .3); EYE = material('Eye', (.02, .01, .006), .05)
    col = lambda p, n: BLACK.lerp(SHEEN, .5 + n)
    def feather(base, ang, length, width, lift=0, droop=.06, tip=.35):   # ang: 0 = dozadu (+Y), kladný = ven (+X)
        nl, nw = 8, 2; vs, fs = [], []; d = Vector((math.sin(ang), math.cos(ang), 0)); q = Vector((d.y, -d.x, 0))
        for i in range(nl + 1):
            t = i / nl; w = width * min(1, .55 + t * 1.6) * (1 if t < 1 - tip else math.sqrt(max(0, 1 - ((t - 1 + tip) / tip) ** 2)) * .97 + .03)
            for j in range(nw + 1):
                k = j / nw * 2 - 1; c = Vector(base) + d * (t * length) + q * (k * w / 2); c.z += lift * t - droop * t * t * length - .1 * abs(k) * w; vs.append(c)
        for i in range(nl):
            for j in range(nw): a = i * (nw + 1) + j; fs.append((a, a + 1, a + nw + 2, a + nw + 1))
        m = bpy.data.meshes.new('f'); m.from_pydata(vs, [], fs); o = bpy.data.objects.new('f', m); bpy.context.scene.collection.objects.link(o)
        bpy.context.view_layer.objects.active = o; o.select_set(True); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .02; bpy.ops.object.modifier_apply(modifier='s'); return o
    def group(name, fl, pv, parent=None, ppv=(0, 0, 0)):
        o = join(fl); o.name = name; paint(o, lambda p, n: BLACK.lerp(SHEEN, max(0, min(1, .4 + n * 1.2 + .35 * math.sin(p.x * 23)))), FE); [setattr(p, 'use_smooth', True) for p in o.data.polygons]; return pivot(o, pv, parent, ppv)
    body = blend('Body', [((0, .15, 0), .42, (.9, 1.5, .85)), ((0, -.3, -.02), .42, (.95, 1.15, .95)), ((0, -.7, .04), .32, (.95, 1.1, 1)), ((0, .75, .03), .26, (1, 1.5, .7)), ((0, -.62, -.14), .24, (.9, 1, 1))], .04, .3, col, (0, 0, 0), FE, 24)
    PH = (0, -.85, .08)
    head = blend('Head', [((0, -.92, .1), .28, (.95, 1, 1)), ((0, -1.17, .15), .27, (.92, 1.08, .95)), ((0, -1.05, -.1), .17, (.9, 1.2, .9))], .026, .3, col, PH, FE, 6)
    b1 = blend('BeakUp', limb((0, -1.34, .15), (0, -1.68, .13), .125, .085, 8, (.72, 1, 1)) + limb((0, -1.68, .13), (0, -1.9, .02), .085, .022, 8, (.6, 1, 1)), .013, .4, col, PH, BK, 3, head, PH)
    jaw = blend('Jaw', limb((0, -1.32, .06), (0, -1.78, .02), .08, .025, 9, (.75, 1, .6)), .012, .4, col, (0, -1.3, .06), BK, 3, head, PH)
    for s in (-1, 1): simple(ball((s * .215, -1.29, .2), .042, (.6, 1, 1)), EYE, head, PH)
    group('Tail', [feather((x * .035, .95, .02 - abs(x) * .012), x * .085, 1.25 - abs(x) * .1, .27, 0, .02) for x in range(-4, 5)], (0, .95, .02))
    for s, N in ((1, 'L'), (-1, 'R')):
        SH, EL = (s * .3, -.4, .14), (s * 1.75, -.62, .16)
        arm = blend('a', limb(SH, (s * 1.0, -.62, .16), .17, .13, 10, (1, 1.5, .55)) + limb((s * 1.0, -.62, .16), EL, .13, .1, 10, (1, 1.6, .5)), .03, .35, col, (0, 0, 0), FE, 5)
        fl = [feather((s * (.42 + i * .15), -.5 - .01 * i, .13), s * (.02 + i * .012), 1.42 - abs(i - 5) * .02, .27) for i in range(10)] + [feather((s * (.45 + i * .15), -.56, .185), s * .03, .72, .25, droop=.1) for i in range(9)]
        w1 = group('Wing' + N, [arm] + fl, SH, body, (0, 0, 0))
        hand = blend('h', limb(EL, (s * 2.35, -.52, .16), .1, .05, 10, (1, 1.5, .5)), .025, .35, col, (0, 0, 0), FE, 4)
        fl = [feather((s * (1.78 + i * .066), -.6 + i * .012, .14 - i * .002), s * (.14 + i * .128), 1.4 + .62 * math.sin(i / 9 * math.pi * .62), .235 - i * .006, .05, .03, .45) for i in range(10)] + [feather((s * (1.78 + i * .07), -.6, .18), s * (.12 + i * .1), .75, .22) for i in range(7)]
        group('Hand' + N, [hand] + fl, EL, w1, SH)
    lg = []
    for s in (-1, 1):
        lg += limb((s * .15, .1, -.3), (s * .17, .02, -.72), .075, .035, 9)
        for a in (-.45, 0, .45, math.pi): lg += limb((s * .17, .02, -.72), (s * .17 + math.sin(a) * .2, .02 - math.cos(a) * .24, -.8), .03, .02, 6) + limb((s * .17 + math.sin(a) * .2, .02 - math.cos(a) * .24, -.8), (s * .17 + math.sin(a) * .24, .02 - math.cos(a) * .29, -.88), .02, .007, 5)
    blend('Legs', lg, .012, .3, col, (0, .1, -.25), BK, 2)
print('TROJUHELNIKU', sum(len(o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'))
os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_apply=False, export_yup=True, export_vertex_color='ACTIVE')
if os.environ.get('PREVIEW'):
    sc = bpy.context.scene; w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.7, .8, .95, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .8
    l = bpy.data.lights.new('l', 'SUN'); l.energy = 4; lo = bpy.data.objects.new('l', l); lo.rotation_euler = (.7, .3, -.5); sc.collection.objects.link(lo)
    c = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', c); sc.collection.objects.link(co); sc.camera = co
    eye, tgt = (Vector((3.6, -4.2, 1.9)), Vector((0, .5, .45))) if WHAT == 'krysa' else (Vector((4.5, -8, 4.5)), Vector((0, .2, 0)))
    co.location = eye; co.rotation_euler = (tgt - eye).to_track_quat('-Z', 'Y').to_euler(); c.lens = 45
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 24; sc.render.resolution_x, sc.render.resolution_y = 900, 560; sc.render.filepath = os.environ['PREVIEW']; bpy.ops.render.render(write_still=True)
