# Převede postavy z knihovny Microsoft Rocketbox (licence MIT) na malé soubory pro HD verzi.
# Blender -b --python tools/people.py -- <raw fbx> <tex png> <out> person|anim soubor...
import bpy, sys, os, json, struct, math
from mathutils import Matrix, Vector, Quaternion
raw, texd, out, mode, *names = sys.argv[sys.argv.index('--') + 1:]
BONES = ['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head'] + [s + ' ' + b for s in 'LR' for b in ('Clavicle', 'UpperArm', 'Forearm', 'Hand', 'Finger1', 'Finger11', 'Thigh', 'Calf', 'Foot', 'Toe0')]
YUP = Matrix.Rotation(-math.pi / 2, 4, 'X')
short = lambda n: n.split(' ', 1)[1] if ' ' in n else n
TRIS = int(os.environ.get('TRIS', '2800'))

def load(path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=path)
    return next(o for o in bpy.data.objects if o.type == 'ARMATURE')

def facing(ms):
    v = ms['L Toe0'].translation - ms['L Foot'].translation + ms['R Toe0'].translation - ms['R Foot'].translation
    return Matrix.Rotation(-math.atan2(v.x, v.z), 4, 'Y')

def person(name):
    arm = load(f'{raw}/{name}.fbx')
    ob = next(o for o in bpy.data.objects if o.type == 'MESH')
    n0 = len(ob.data.polygons)
    arm.data.pose_position = 'REST'
    M0 = YUP @ arm.matrix_world
    rest = {short(b.name): M0 @ b.matrix_local for b in arm.data.bones}
    F = facing(rest)
    # kosti obličeje a prstů se sloučí do nejbližší ponechané kosti
    keep = {}
    for b in arm.data.bones:
        p = b
        while p and short(p.name) not in BONES: p = p.parent
        keep[b.name] = BONES.index(short(p.name)) if p else 0
        if short(b.name).split(' ')[-1].startswith('Finger') and keep[b.name] is not None and short(b.name) not in BONES:
            s = short(b.name); side, f = s.split(' ')
            if f[6] != '0': keep[b.name] = BONES.index(side + (' Finger1' if len(f) == 7 else ' Finger11'))
    for m in list(ob.modifiers): ob.modifiers.remove(m)
    tri = ob.modifiers.new('t', 'TRIANGULATE')
    d = ob.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, TRIS / n0); d.use_collapse_triangulate = True
    dg = bpy.context.evaluated_depsgraph_get(); me = ob.evaluated_get(dg).data
    MW = F @ YUP @ ob.matrix_world; NM = MW.to_3x3().inverted().transposed()
    uv = me.uv_layers[0].data
    mats = [m.name for m in ob.data.materials]
    # atlas: tělo vlevo 1024, vpravo nahoře hlava, vpravo dole vlasy a brýle
    def tile(k):
        n = mats[k]
        if 'opacity' in n: return (2 / 3, 0, 1 / 3, .5)
        if 'head' in n: return (2 / 3, .5, 1 / 3, .5)
        return (0, 0, 2 / 3, 1)
    gname = [g.name for g in ob.vertex_groups]
    vs, idx, look, hair = [], [[], []], {}, 0
    for p in me.polygons:
        if 'glasses' in mats[p.material_index]: continue
        ox, oy, w, h = tile(p.material_index); op = 'opacity' in mats[p.material_index]
        cu = sum(uv[l].uv.x for l in p.loop_indices) / 3; cv = sum(uv[l].uv.y for l in p.loop_indices) / 3
        for l in p.loop_indices:
            vi = me.loops[l].vertex_index
            u = min(.998, max(.002, uv[l].uv.x - math.floor(cu))); v = min(.998, max(.002, uv[l].uv.y - math.floor(cv)))
            key = (vi, round(ox + u * w, 4), round(oy + v * h, 4))
            if key not in look:
                V = me.vertices[vi]; co = MW @ V.co; no = (NM @ V.normal).normalized(); ws = {}
                for g in V.groups:
                    b = gname[g.group]
                    if b in keep: ws[keep[b]] = ws.get(keep[b], 0) + g.weight
                top = sorted(ws.items(), key=lambda x: -x[1])[:4] or [(0, 1)]; s = sum(x[1] for x in top) or 1
                look[key] = len(vs)
                vs.append((co, no, key[1], key[2], [(i, w_ / s) for i, w_ in top]))
            idx[1 if op else 0].append(look[key])
    foot = min(v[0].y for v in vs); H = max(v[0].y for v in vs) - foot
    # poloha v jednotkách výšky postavy, chodidla na nule
    def pos(c): return ((c.x) / H, (c.y - foot) / H, (c.z) / H)
    cx = (rest['L Foot'].translation + rest['R Foot'].translation) / 2; c0 = F @ cx
    bones = []
    for i, b in enumerate(BONES):
        m = F @ rest[b]; q = m.to_quaternion(); t = pos(m.translation - Vector((c0.x, 0, c0.z)))
        par = b0 = next(x for x in arm.data.bones if short(x.name) == b).parent
        while par and short(par.name) not in BONES: par = par.parent
        bones.append([b, BONES.index(short(par.name)) if par else -1, [round(x, 5) for x in t], [round(x, 5) for x in (q.x, q.y, q.z, q.w)]])
    buf = b''
    for v in vs:
        p = pos(v[0] - Vector((c0.x, 0, c0.z)))
        buf += struct.pack('<3h', *[max(-32767, min(32767, round(x * 24000))) for x in p]) + struct.pack('<2H', round(v[2] * 65535), round((1 - v[3]) * 65535))
        buf += struct.pack('<4b', *[round(x * 127) for x in v[1]], 0)
        w = [round(x[1] * 255) for x in v[4]] + [0] * (4 - len(v[4])); w[0] += 255 - sum(w)
        buf += bytes([x[0] for x in v[4]] + [0] * (4 - len(v[4]))) + bytes(w)
    all_i = idx[0] + idx[1]; buf += struct.pack(f'<{len(all_i)}H', *all_i)
    open(f'{out}/{name}.bin', 'wb').write(buf)
    json.dump({'n': len(vs), 'i': len(idx[0]), 'j': len(idx[1]), 'h': round(H, 3), 'bones': bones, 'mats': mats}, open(f'{out}/{name}.json', 'w'))
    print('PERSON', name, 'tris', n0, '->', len(all_i) // 3, 'verts', len(vs), 'hair', len(idx[1]) // 3, 'h', round(H, 2), mats)

def anim(name):
    arm = load(f'{raw}/{name}.max.fbx'); sc = bpy.context.scene
    act = next(a for a in bpy.data.actions if a.name.startswith('Bip01|'))
    f0, f1 = map(int, act.frame_range); L = f1 - f0
    step = 2 if L <= 60 else 3; long = L > 150
    if long: f1 = min(f1, f0 + 240)
    fr, F = [], None
    helper = bpy.data.objects.get('MotionExtractionHelper')
    for f in range(f0, f1 + 1, step):
        sc.frame_set(f); ms = {}
        for pb in arm.pose.bones:
            s = short(pb.name)
            if s in BONES: ms[s] = YUP @ arm.matrix_world @ pb.matrix
        if F is None: F = facing(ms) if 'walk' in name or 'run' in name else facing(ms)
        fr.append({b: F @ ms[b] for b in BONES})
    leg = lambda m: (m['L Thigh'].translation - m['L Calf'].translation).length + (m['L Calf'].translation - m['L Foot'].translation).length
    if 'walk' in name or 'run' in name:                      # směr pohybu srovnat přesně na +z
        d = fr[-1]['Pelvis'].translation - fr[0]['Pelvis'].translation
        fix = Matrix.Rotation(-math.atan2(d.x, d.z), 4, 'Y'); fr = [{b: fix @ m for b, m in x.items()} for x in fr]
    lg = leg(fr[0]); floor = min(min(m['L Toe0'].translation.y, m['R Toe0'].translation.y) for m in fr)
    px = [m['Pelvis'].translation for m in fr]; drift = (px[-1] - px[0]) / max(1, len(fr) - 1)
    Q, P = [], []
    for k, m in enumerate(fr):
        row = []
        for b in BONES:
            q = m[b].to_quaternion(); row += [round(x * 10000) for x in (q.x, q.y, q.z, q.w)]
        Q.append(row); t = m['Pelvis'].translation - px[0] - drift * k
        P.append([round(t.x / lg, 4), round((m['Pelvis'].translation.y - floor) / lg, 4), round(t.z / lg, 4)])
    # rychlost: jak rychle jde stojící noha dozadu proti pánvi (v délkách nohy za sekundu)
    sp = []
    for a, b in zip(fr, fr[1:]):
        for s in 'LR':
            pa, pb_ = a[s + ' Toe0'].translation, b[s + ' Toe0'].translation
            if min(pa.y, pb_.y) - floor < .02 * lg: sp.append(-((pb_ - b['Pelvis'].translation) - (pa - a['Pelvis'].translation)).z / lg * 30 / step)
    v = (drift * (len(fr) - 1)).z / lg / ((len(fr) - 1) * step / 30) if 'walk' in name or 'run' in name else 0
    print('ANIM', name, 'frames', L, 'kept', len(fr), 'fps', 30 / step, 'speed', round(v, 3), 'drift', [round(x / lg, 3) for x in drift * (len(fr) - 1)], 'leg', round(lg, 3))
    return {'fps': 30 / step, 'v': round(v, 3), 'q': Q, 'p': P}

if mode == 'person':
    for n in names: person(n)
else:
    json.dump({n: anim(n) for n in names}, open(f'{out}/{mode}.json', 'w'), separators=(',', ':'))
