"""Kuilun peto (loppupomo boss7): muotoilee susi-siivottu.glb:stä Ryömijän (makeCrawler) ison sukulaisen:
kalpea ja laiha, hyvin pitkät jalat, pitkä musta kita, silmäkuopat ja selkäpiikit.
Ei Meshy-kutsuja. Luusto, painot ja klipit säilyvät; verkkoa ja luiden paikkoja muutetaan samalla funktiolla,
ja suuhun lisätään kita, kieli ja hampaat omina materiaaleinaan (suu, hampaat).

  Blender -b --factory-startup --python-exit-code 1 -P tools/putki/muotoile-kuilunpeto.py -- <susi-siivottu.glb> <ulos.glb>
"""
import bpy, bmesh, sys, math, random
from mathutils import Vector, Matrix
sis, ulos = sys.argv[sys.argv.index('--') + 1:][:2]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=sis)
for o in list(bpy.data.objects):
    if o.name.startswith('Icosphere'): bpy.data.objects.remove(o)
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
ob = next(o for o in bpy.data.objects if o.type == 'MESH')
me = ob.data
B = arm.data.bones
def puu(n): return {n} | {c.name for c in B[n].children_recursive}
PAA, LEUKA, HANTA = puu('head'), puu('head_06'), puu('tail1')
KORVA = puu('ear.L_01') | puu('ear.R_01')
RAAJA = {n: (1 if any(k in n for k in ('Lwr', 'Horselink', 'Leg', 'Foot', 'Toe')) else .45) for n in B.keys() if n.startswith(('front', 'rear'))}
KASI = {n for n in B.keys() if 'Foot' in n or 'Toe' in n}
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(min(1, max(0, (x - a) / (b - a))))
H0 = Vector((0, -.77, 1.17))            # pään kierto- ja skaalauspiste
SARANA = Vector((0, -.80, 1.075))       # leuan sarana (head_06)
def raajan_keski(p):                    # jalan keskilinja korkeuden mukaan (luiden päistä)
    et = p.y < .2
    pts = [(.07, -.37), (.16, -.27), (.53, -.17), (.83, -.37)] if et else [(.07, .70), (.36, .79), (.59, .54), (.97, .57)]
    z = p.z
    if z <= pts[0][0]: return pts[0][1]
    for (a, b), (c, d) in zip(pts, pts[1:]):
        if z <= c: return b + (d - b) * (z - a) / (c - a)
    return pts[-1][1]
def runko(p):
    t = ss(.45, .8, p.z)
    q = Vector((p.x * (1 - .06 * t), p.y, p.z))
    q.z += .10 * math.exp(-((p.y + .30) / .30) ** 2) * ss(.8, 1.2, p.z)     # hartiakyhmy
    q.z += .05 * math.exp(-((p.y - .55) / .28) ** 2) * ss(.8, 1.1, p.z)      # takapuoli
    q.z += .10 * ss(.95, .65, p.z) * math.exp(-((p.y - .25) / .3) ** 2)   # kuopalla oleva vatsa
    m = ss(-.25, -.5, p.y) * .22                                            # harja litteämmäksi kaulan ympäriltä
    q.x *= 1 - m; q.z = 1.08 + (q.z - 1.08) * (1 - m)
    return q
def raaja(p):
    s = 1 if p.x > 0 else -1; c = raajan_keski(p); j = ss(.2, .03, p.z); k = .88 + .75 * j
    return Vector((s * (.20 + (abs(p.x) - .19) * k), c + (p.y - c) * (.80 + .75 * j) - .03 * j, p.z))
def paa(p, leuka):
    q = p.copy()
    # kuono: alkaa silmien edestä (y -0.92), venyy 2,1-kertaiseksi ja pysyy leveänä
    e = min(0, q.y + .92)
    q.y = min(q.y, -.92) if e else q.y
    q.y = -.92 + e * 2.5 if e else q.y
    k = ss(0, -.23, e)
    q.x *= 1 + .25 * k
    if not leuka: q.z -= .02 * k
    q = H0 + (q - H0) * 1.22
    q.x *= 1.08
    return q + Vector((0, -.04, -.03))
NOSTO = .80
def D(p, w):
    """p = lepoasennon piste, w = {luu: paino}"""
    g = lambda S: sum(v for k, v in w.items() if k in S)
    h, l, t, k = g(PAA), g(LEUKA), g(HANTA), g(KORVA)
    r = sum(v * RAAJA[n] for n, v in w.items() if n in RAAJA) * ss(1.0, .7, p.z)
    q = runko(p)
    if r: q = q.lerp(raaja(p), min(1, r * 1.15))
    if t: c = Vector((0, .84, .96)); q = q.lerp(runko(c) + (p - c) * .16 + Vector((0, -.02, 0)), t)
    if h:
        a = p.copy()
        if k:                              # pyöreät, pienet korvat
            s = 1 if p.x > 0 else -1; c = Vector((s * .125, -.775, 1.365)); d = p - c
            d.z *= .15; d.x *= .6; d.y *= .6; d.z -= .03; a = p.lerp(c + d, min(1, k * 1.2))
        q = q.lerp(paa(a, l > .5), min(1, h))
    q.z += NOSTO + (min(NOSTO, p.z * NOSTO / .70) - NOSTO) * min(1, r * 1.3)      # pitkät jalat: vain raajat venyvät
    return q
AVAUS = math.radians(33)                 # leuan perusavaus lepoasennossa
def avaa(p, osuus):
    d = p - SARANA2; R = Matrix.Rotation(AVAUS * osuus, 3, 'X'); return SARANA2 + R @ d
SARANA2 = paa(SARANA, True) + Vector((0, 0, NOSTO))

vg = {g.index: g.name for g in ob.vertex_groups}
W = [{vg[g.group]: g.weight for g in v.groups if g.weight > .001} for v in me.vertices]
for w in W:
    s = sum(w.values()) or 1
    for k in w: w[k] /= s
lw = [sum(x for k, x in w.items() if k in LEUKA) for w in W]
P0 = [v.co.copy() for v in me.vertices]
# Suun väli: tahkot, jotka yhdistävät ylä- ja alaleuan saranan etupuolella, poistetaan (tilalle kita ja hampaat)
P1 = [D(p, w) for p, w in zip(P0, W)]
P1 = [avaa(q, l) if l > .02 else q for q, l in zip(P1, lw)]
bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table()
pois = [f for f in bm.faces if min(P0[v.index].y for v in f.verts) < -.90 and max(P0[v.index].y for v in f.verts) < -.86
        and max(lw[v.index] for v in f.verts) > .6 and min(lw[v.index] for v in f.verts) < .4]
print('SUUN VALI', len(pois), 'tahkoa; leukapisteita', sum(l > .5 for l in lw))
for v in bm.verts: v.co = P1[v.index]
bmesh.ops.delete(bm, geom=pois, context='FACES_ONLY')
bm.to_mesh(me); bm.free()
ob.data.materials[0].name = 'turkki'
# Tekstuuri: kalpea nahka suden turkin valööreistä; silmäkuopat, suupielet ja käpälät nokimustiksi (lepoasennon paikan mukaan)
import numpy as np
kuva = next(n.image for n in ob.data.materials[0].node_tree.nodes if n.type == 'TEX_IMAGE' and any(l.to_socket.name == 'Base Color' for l in n.outputs[0].links))
KW, KH = kuva.size; px = np.empty(KW * KH * 4, np.float32); kuva.pixels.foreach_get(px); px = px.reshape(KH, KW, 4)
lum = px[..., :3] @ np.array([.3, .59, .11], np.float32); tumma = np.ones((KH, KW), np.float32)
uv = me.uv_layers[0].data; me.calc_loop_triangles()
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
for t in me.loop_triangles:
    A = np.array([uv[i].uv for i in t.loops]) * (KW, KH); Q = np.array([P0[i] for i in t.vertices])
    x0, y0 = np.floor(A.min(0)).astype(int) - 2; x1, y1 = np.ceil(A.max(0)).astype(int) + 2
    d = (A[1, 0] - A[0, 0]) * (A[2, 1] - A[0, 1]) - (A[2, 0] - A[0, 0]) * (A[1, 1] - A[0, 1])
    if abs(d) < 1e-6: continue
    X, Y = np.meshgrid(np.arange(max(0, x0), min(KW, x1)), np.arange(max(0, y0), min(KH, y1)))
    if not X.size: continue
    u = ((X - A[0, 0]) * (A[2, 1] - A[0, 1]) - (A[2, 0] - A[0, 0]) * (Y - A[0, 1])) / d
    v = ((A[1, 0] - A[0, 0]) * (Y - A[0, 1]) - (X - A[0, 0]) * (A[1, 1] - A[0, 1])) / d
    ok = (u > -.12) & (v > -.12) & (u + v < 1.12)
    R = Q[0] + u[..., None] * (Q[1] - Q[0]) + v[..., None] * (Q[2] - Q[0])
    k = sm(.035, .085, np.sqrt((np.abs(R[..., 0]) - .085) ** 2 + (R[..., 1] + .925) ** 2 + (R[..., 2] - 1.2) ** 2))    # silmäkuopat
    if Q[:, 1].max() < -.80: k = k * (.08 + .92 * sm(.012, .05, np.abs(R[..., 2] - (1.045 + (R[..., 1] + .87) * .12))))   # suupielet
    k = k * (.12 + .88 * sm(.10, .50, R[..., 2]))                                                                    # käpälät
    tumma[Y[ok], X[ok]] = np.minimum(tumma[Y[ok], X[ok]], k[ok])
v = np.clip(.30 + 1.25 * lum, 0, .92) * tumma
px[..., 0], px[..., 1], px[..., 2] = v * .90 + .015, v * .83 + .012, v * .75 + .012
kuva.pixels.foreach_set(px.ravel()); kuva.update(); kuva.pack()

# Luut samaan muotoon (suunnat säilyvät, joten klippien kierrot toimivat)
bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode='EDIT')
for b in arm.data.edit_bones:
    h = b.head.copy(); q = D(h, {b.name: 1.0})
    if b.name in KORVA: q = paa(h, False) + Vector((0, 0, NOSTO))
    if b.name in LEUKA: q = avaa(q, 1)
    if b.name in ('root', 'hips') or b.name.startswith(('spine', 'chest')): q = Vector((h.x, h.y, h.z + NOSTO))
    d = q - h; b.head += d; b.tail += d
bpy.ops.object.mode_set(mode='OBJECT')

# Kita, kieli ja hampaat
def aine(n, vari, rough):
    m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*vari, 1); b.inputs['Roughness'].default_value = rough; return m
MS, MH = aine('suu', (.035, .003, .005), .35), aine('hampaat', (.62, .52, .36), .4)
random.seed(7)
osat = []
def lisaa(nimi, verts, faces, mat, luu):
    m = bpy.data.meshes.new(nimi); m.from_pydata(verts, [], faces); m.materials.append(mat); o = bpy.data.objects.new(nimi, m)
    bpy.context.scene.collection.objects.link(o); g = o.vertex_groups.new(name=luu); g.add(range(len(verts)), 1, 'REPLACE'); osat.append(o); return o
# Leuan reunat mitataan verkosta: jokaiselle y:lle uloin |x| ja suun reunan korkeus
def reuna(leuka):
    r = {}
    for p0, q, l in zip(P0, P1, lw):
        if (l > .6) != leuka or (not leuka and l > .4): continue
        if p0.y > -.86 or p0.y < -1.16: continue
        if not leuka and p0.z > 1.13: continue
        k = round(q.y / .06); r.setdefault(k, []).append(q)
    out = []
    for k in sorted(r):
        L = r[k]; x = max(abs(q.x) for q in L)
        z = max(q.z for q in L) if leuka else min(q.z for q in L)
        out.append((k * .06, x, z))
    return out
YL, AL = reuna(False), reuna(True)
print('YLA', [tuple(round(a, 3) for a in r) for r in YL]); print('ALA', [tuple(round(a, 3) for a in r) for r in AL])
def arvo(R, y, i):
    if y <= R[0][0]: return R[0][i]
    for a, b in zip(R, R[1:]):
        if y <= b[0]: t = (y - a[0]) / (b[0] - a[0]); return a[i] + (b[i] - a[i]) * t
    return R[-1][i]
def hammas(c, kork, sade, suunta, kallistus, mat, luu):
    n = 6; v = []; f = []
    for j, (h, s) in enumerate(((-.25, 1), (.45, .72), (1, .04))):
        for i in range(n):
            a = i / n * math.tau; v.append(Vector((math.cos(a) * sade * s, math.sin(a) * sade * s + kallistus * h * h * kork, suunta * h * kork)) + c)
    for j in range(2):
        for i in range(n): a, b = j * n + i, j * n + (i + 1) % n; f.append((a, b, b + n, a + n) if suunta > 0 else (a, a + n, b + n, b))
    lisaa('h', v, f, mat, luu)
def rivi(R, luu, suunta, y0, y1, n, iso):
    for i in range(n):
        u = i / (n - 1); y = y0 + (y1 - y0) * u; x = arvo(R, y, 1) * (.92 if suunta < 0 else .80); z = arvo(R, y, 2) - suunta * .005
        k = (iso if i == 1 else .085 + .035 * ((i * 7) % 3) / 2) * (1 - .35 * u)
        for s in (-1, 1): hammas(Vector((s * x, y, z)), k * random.uniform(.9, 1.1), .011 + k * .055, suunta, .12, MH, luu)
if YL and AL:
    rivi(YL, 'head', -1, YL[0][0] + .05, YL[-1][0] - .16, 10, .22)
    rivi(AL, 'head_05', 1, AL[0][0] + .04, AL[-1][0] - .14, 8, .19)
    for R, luu, s in ((YL, 'head', -1), (AL, 'head_05', 1)):       # etuhampaat
        for x in (-.05, -.017, .017, .05): hammas(Vector((x, R[0][0] + .035, arvo(R, R[0][0] + .035, 2) - s * .01)), .055, .014, s, .05, MH, luu)
    # kidan pohja ja katto: tummanpunaiset kaukalot leuan reunojen sisällä, jatkuvat nieluun
    for R, luu, s in ((YL, 'head', 1), (AL, 'head_05', -1)):
        v, f = [], []; ys = [R[0][0] + .02 + (R[-1][0] + .12 - R[0][0]) * i / 9 for i in range(10)]; M = 7
        for y in ys:
            x = arvo(R, y, 1) * .84; z = arvo(R, y, 2) + s * .022
            for j in range(M): a = -1 + 2 * j / (M - 1); v.append((a * x, y, z + s * .055 * (1 - a * a)))
        for i in range(9):
            for j in range(M - 1): a = i * M + j; f.append((a, a + 1, a + M + 1, a + M) if s < 0 else (a, a + M, a + M + 1, a + 1))
        lisaa('kita', v, f, MS, luu)
    v, f = [], []; ys = [AL[0][0] + .10 + (AL[-1][0] + .06 - AL[0][0] - .10) * i / 7 for i in range(8)]     # kieli
    for i, y in enumerate(ys):
        x = .075 * (1 - .45 * (1 - i / 7) ** 2); z = arvo(AL, y, 2) - .004
        for j in range(8): a = j / 8 * math.tau; v.append((math.cos(a) * x, y, z + math.sin(a) * .022))
    for i in range(7):
        for j in range(8): a, b = i * 8 + j, i * 8 + (j + 1) % 8; f.append((a, b, b + 8, a + 8))
    f.append(tuple(range(7, -1, -1))); lisaa('kieli', v, f, MS, 'head_05')
# Kynnet: jokaiseen käpälään kolme
for n in ('frontToe.L', 'frontToe.R', 'rearToe.L', 'rearToe.R'):
    b = arm.data.bones[n].head_local; reunay = min(q.y for q, w in zip(P1, W) if w.get(n, 0) + w.get(n.replace('Toe', 'Foot'), 0) > .5)
    for i in (-1, 0, 1):
        c = Vector((b.x + i * .062, reunay + .035 + abs(i) * .02, .055)); v = []; f = []
        for j, (h, s) in enumerate(((0, 1), (.55, .7), (1, .05))):
            for a in range(5): t = a / 5 * math.tau; v.append(c + Vector((math.cos(t) * .02 * s, -h * .24, math.sin(t) * .02 * s + .03 * h - h * h * .085)))
        for j in range(2):
            for a in range(5): p, q = j * 5 + a, j * 5 + (a + 1) % 5; f.append((p, p + 5, q + 5, q))
        lisaa('kynsi', v, f, MH, n)
# Selkäpiikit: rivi nikamia niskasta lantioon
ketju = ['hips', 'spine_02', 'spine2', 'spine_05', 'spine_06', 'chest', 'neck_01']
for i in range(11):
    y = -.62 + i * .125; kork = .13 + .13 * math.exp(-((y + .28) / .3) ** 2)
    z = max((q.z for q in P1 if abs(q.x) < .05 and abs(q.y - y) < .05), default=None)
    if z is None: continue
    luu = min(ketju, key=lambda n: abs(arm.data.bones[n].head_local.y - y)); v = []; f = []
    for j, (h, s) in enumerate(((-.35, 1), (.4, .7), (1, .05))):
        for a in range(6): t = a / 6 * math.tau; v.append(Vector((math.cos(t) * .026 * s, y + math.sin(t) * .045 * s + h * h * .09, z + h * kork)))
    for j in range(2):
        for a in range(6): p, q = j * 6 + a, j * 6 + (a + 1) % 6; f.append((p, q, q + 6, p + 6))
    lisaa('piikki', v, f, MH, luu)
for o in osat:
    for p in o.data.polygons: p.use_smooth = True
    if not o.data.uv_layers: o.data.uv_layers.new(name=me.uv_layers[0].name)
bpy.ops.object.select_all(action='DESELECT')
for o in osat: o.select_set(True)
ob.select_set(True); bpy.context.view_layer.objects.active = ob; bpy.ops.object.join()
bm = bmesh.new(); bm.from_mesh(me)
irto = [f for f in bm.faces if f.material_index > 0 and me.materials[f.material_index].name == 'hampaat']
bmesh.ops.recalc_face_normals(bm, faces=irto); bm.to_mesh(me); bm.free()
me.materials[[m.name for m in me.materials].index('suu')].use_backface_culling = False
zs = [v.co.z for v in me.vertices]; ys = [v.co.y for v in me.vertices]; xs = [v.co.x for v in me.vertices]
print('MITAT leveys %.2f pituus %.2f korkeus %.2f..%.2f' % (max(xs) - min(xs), max(ys) - min(ys), min(zs), max(zs)), 'tahkoja', len(me.polygons))
# Pidemmät jalat: lantion liike klipeissä samassa suhteessa (kuolemassa vartalo laskeutuu maahan asti)
for a in bpy.data.actions:
    for L in a.layers:
        for st in L.strips:
            for cb in st.channelbags:
                for fc in cb.fcurves:
                    if fc.data_path.endswith('location') and ('"hips"' in fc.data_path or '"root"' in fc.data_path):
                        k = 1.85 if a.name.startswith('death') else 1.4
                        for kp in fc.keyframe_points: kp.co.y *= k; kp.handle_left.y *= k; kp.handle_right.y *= k
if arm.animation_data: arm.animation_data.action = None
bpy.ops.export_scene.gltf(filepath=ulos, export_format='GLB', export_animations=True, export_animation_mode='NLA_TRACKS' if arm.animation_data and arm.animation_data.nla_tracks else 'ACTIONS',
                          export_skins=True, export_yup=True, export_image_format='AUTO', export_force_sampling=False)
print('OK', ulos)
