"""Kasvillisuuden ja kivien sironta geometry nodesilla.

Pelin mallit (kuuset, koivut, kivet, kannot, marjapuskat) ovat instansseja. Ruoho on proseduraalisia
tuppaita (tehdään tässä). Jokaisella kuvalla on oma sirontaobjektinsa, joka karsii pisteet kameran
näkökartion ja etäisyyden mukaan (staattinen karsinta, ei laskentaa joka ruudussa).
Painot (metsa, koivikko, kivikko, ruoho ...) ovat maastoverkon pisteattribuutteja (maasto.py).
"""

import math
import random

import bpy
from mathutils import Vector

import yhteiset as Y

MALLIRYHMAT = {
    "kuuset": ["kuusi-a", "kuusi-b", "kuusi-c", "kuusi-b"],
    "kuuset_lod": ["kuusi-a-lod1", "kuusi-b-lod1", "kuusi-c-lod1", "kuusi-b-lod1"],
    "koivut": ["koivu-a", "koivu-b"],
    "koivut_lod": ["koivu-a-lod1", "koivu-b-lod1"],
    "kivet": ["kivi-a", "kivi-b", "kivi-c"],
    "kannot": ["kanto-a", "kanto-b"],
    "pensaat": ["marjapuska-a", "marjapuska-b"],
}


def lataa_mallit(juuri):
    """Tuo staattiset mallit piilotettuihin kokoelmiin. Palauttaa {ryhmä: kokoelma}."""
    mallit = Y.kokoelma("_mallit", juuri)
    tuodut = {}
    ryhmat = {}
    for ryhma, nimet in MALLIRYHMAT.items():
        k = Y.kokoelma("_" + ryhma, mallit)
        for n in nimet:
            if n in tuodut:
                ob = tuodut[n]
                # sama malli voi olla ryhmässä kahdesti (painotus): linkitetään kopio samasta datasta
                kopio = ob.copy()
                k.objects.link(kopio)
                continue
            _, uudet, _ = Y.tuo_glb(n, k)
            verkot = [o for o in uudet if o.type == "MESH"]
            ob = verkot[0]
            ob.name = n
            ob.location = (0, 0, 0)
            tuodut[n] = ob
            for m in ob.data.materials:
                if m:
                    _saada_kasvimateriaali(m, n)
        ryhmat[ryhma] = k
    ryhmat["ruoho"] = ruohotupsut(Y.kokoelma("_ruoho", mallit))
    return mallit, ryhmat


def _saada_kasvimateriaali(m, nimi):
    """Pelin tekstuurit sellaisenaan, mutta karheus korkeaksi ja hieman läpikuultavuutta havuihin."""
    if not m.use_nodes:
        return
    bs = next((n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
    if not bs:
        return
    if not bs.inputs["Roughness"].is_linked:
        bs.inputs["Roughness"].default_value = 0.85
    bs.inputs["Specular IOR Level"].default_value = 0.25
    if nimi.startswith(("kuusi", "koivu", "marjapuska")):
        # kevyt läpikuultavuus vastavaloon (lehdet, havut)
        try:
            bs.inputs["Subsurface Weight"].default_value = 0.0
            bs.inputs["Transmission Weight"].default_value = 0.0
        except KeyError:
            pass
    if hasattr(m, "surface_render_method"):
        m.surface_render_method = "DITHERED"


def ruohotupsut(k, maara=4, siemen=3):
    """Proseduraaliset ruohotupsut: kapeita kaarevia lehtiä, väri tyvestä kärkeen."""
    rnd = random.Random(siemen)
    mat = ruohomateriaali()
    for t in range(maara):
        verts, faces = [], []
        lehtia = 26 + t * 6
        for b in range(lehtia):
            a = rnd.uniform(0, 2 * math.pi)
            r = rnd.uniform(0.0, 0.14)
            x0, y0 = r * math.cos(a), r * math.sin(a)
            kor = rnd.uniform(0.18, 0.5) * (1.0 + 0.3 * t / maara)
            lev = rnd.uniform(0.006, 0.012)
            kaari = rnd.uniform(0.05, 0.25) * kor
            suunta = rnd.uniform(0, 2 * math.pi)
            dx, dy = math.cos(suunta), math.sin(suunta)
            px, py = -dy, dx
            seg = 4
            i0 = len(verts)
            for s in range(seg + 1):
                u = s / seg
                w = lev * (1 - u) ** 0.8
                cx = x0 + dx * kaari * u * u
                cy = y0 + dy * kaari * u * u
                cz = kor * u - kaari * 0.4 * u * u
                verts.append((cx + px * w, cy + py * w, cz))
                verts.append((cx - px * w, cy - py * w, cz))
            for s in range(seg):
                a0 = i0 + 2 * s
                faces.append((a0, a0 + 1, a0 + 3, a0 + 2))
        me = bpy.data.meshes.new("ruoho_%d" % t)
        me.from_pydata(verts, [], faces)
        me.materials.append(mat)
        ob = bpy.data.objects.new("ruoho_%d" % t, me)
        k.objects.link(ob)
    return k


def ruohomateriaali():
    mat = bpy.data.materials.new("ruoho")
    mat.use_nodes = True
    nt = mat.node_tree
    N, L = nt.nodes, nt.links
    N.clear()
    out = N.new("ShaderNodeOutputMaterial"); out.location = (900, 0)
    bs = N.new("ShaderNodeBsdfPrincipled"); bs.location = (500, 0)
    tl = N.new("ShaderNodeBsdfTranslucent"); tl.location = (500, -350)
    mx = N.new("ShaderNodeMixShader"); mx.location = (750, 0)
    mx.inputs[0].default_value = 0.3
    L.new(bs.outputs[0], mx.inputs[1]); L.new(tl.outputs[0], mx.inputs[2])
    L.new(mx.outputs[0], out.inputs[0])
    tc = N.new("ShaderNodeTexCoord"); tc.location = (-600, 0)
    sep = N.new("ShaderNodeSeparateXYZ"); sep.location = (-400, 0)
    L.new(tc.outputs["Object"], sep.inputs[0])
    mr = N.new("ShaderNodeMapRange"); mr.location = (-200, 0)
    mr.inputs["From Max"].default_value = 0.45
    L.new(sep.outputs["Z"], mr.inputs["Value"])
    cr = N.new("ShaderNodeValToRGB"); cr.location = (0, 0)
    e = cr.color_ramp.elements
    e[0].color = (0.02, 0.025, 0.01, 1)
    e[1].color = (0.32, 0.27, 0.12, 1)
    el = e.new(0.45); el.color = (0.09, 0.1, 0.035, 1)
    L.new(mr.outputs[0], cr.inputs[0])
    # yksilöllinen sävy instanssin satunnaisarvosta
    oi = N.new("ShaderNodeObjectInfo"); oi.location = (-200, -300)
    hs = N.new("ShaderNodeHueSaturation"); hs.location = (250, 0)
    L.new(cr.outputs[0], hs.inputs["Color"])
    mr2 = N.new("ShaderNodeMapRange"); mr2.location = (0, -300)
    mr2.inputs["To Min"].default_value = 0.46
    mr2.inputs["To Max"].default_value = 0.54
    L.new(oi.outputs["Random"], mr2.inputs["Value"])
    L.new(mr2.outputs[0], hs.inputs["Hue"])
    L.new(hs.outputs[0], bs.inputs["Base Color"])
    L.new(hs.outputs[0], tl.inputs["Color"])
    bs.inputs["Roughness"].default_value = 0.6
    bs.inputs["Specular IOR Level"].default_value = 0.4
    if hasattr(mat, "surface_render_method"):
        mat.surface_render_method = "DITHERED"
    mat.use_backface_culling = False
    return mat


# ------------------------------------------------------------------ geometry nodes

def _gn_ryhma():
    ng = bpy.data.node_groups.get("sironta")
    if ng:
        return ng
    ng = bpy.data.node_groups.new("sironta", "GeometryNodeTree")
    I = ng.interface
    I.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
    I.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
    for nimi, tyyppi in [("Maasto", "NodeSocketObject"), ("Kokoelma", "NodeSocketCollection"),
                         ("Paino", "NodeSocketString"), ("Tiheys", "NodeSocketFloat"),
                         ("Siemen", "NodeSocketInt"), ("SkaalaMin", "NodeSocketFloat"),
                         ("SkaalaMax", "NodeSocketFloat"), ("Kallistus", "NodeSocketFloat"),
                         ("KameraPos", "NodeSocketVector"), ("KameraSuunta", "NodeSocketVector"),
                         ("KartioCos", "NodeSocketFloat"), ("LahiSade", "NodeSocketFloat"),
                         ("MinEtaisyys", "NodeSocketFloat"), ("MaxEtaisyys", "NodeSocketFloat"),
                         ("Upotus", "NodeSocketFloat"), ("Vali", "NodeSocketFloat"),
                         ("Vapaa", "NodeSocketFloat"), ("KaistaLeveys", "NodeSocketFloat"),
                         ("KaistaPituus", "NodeSocketFloat"), ("KaistaSuunta", "NodeSocketVector")]:
        I.new_socket(nimi, in_out="INPUT", socket_type=tyyppi)
    N, L = ng.nodes, ng.links
    gi = N.new("NodeGroupInput"); gi.location = (-1600, 0)
    go = N.new("NodeGroupOutput"); go.location = (1200, 0)
    oi = N.new("GeometryNodeObjectInfo"); oi.location = (-1300, 200)
    oi.transform_space = "RELATIVE"
    L.new(gi.outputs["Maasto"], oi.inputs["Object"])
    # karsinta: etäisyys ja kartio
    pos = N.new("GeometryNodeInputPosition"); pos.location = (-1400, -300)
    sub = N.new("ShaderNodeVectorMath"); sub.operation = "SUBTRACT"; sub.location = (-1200, -300)
    L.new(pos.outputs[0], sub.inputs[0]); L.new(gi.outputs["KameraPos"], sub.inputs[1])
    ln = N.new("ShaderNodeVectorMath"); ln.operation = "LENGTH"; ln.location = (-1000, -250)
    L.new(sub.outputs[0], ln.inputs[0])
    nrm = N.new("ShaderNodeVectorMath"); nrm.operation = "NORMALIZE"; nrm.location = (-1000, -400)
    L.new(sub.outputs[0], nrm.inputs[0])
    dot = N.new("ShaderNodeVectorMath"); dot.operation = "DOT_PRODUCT"; dot.location = (-800, -400)
    L.new(nrm.outputs[0], dot.inputs[0]); L.new(gi.outputs["KameraSuunta"], dot.inputs[1])

    def cmp(a, b, op, x, y):
        c = N.new("FunctionNodeCompare"); c.data_type = "FLOAT"; c.operation = op; c.location = (x, y)
        L.new(a, c.inputs["A"]); L.new(b, c.inputs["B"])
        return c.outputs[0]

    def bool_op(a, b, op, x, y):
        c = N.new("FunctionNodeBooleanMath"); c.operation = op; c.location = (x, y)
        L.new(a, c.inputs[0]); L.new(b, c.inputs[1])
        return c.outputs[0]

    kartiossa = cmp(dot.outputs["Value"], gi.outputs["KartioCos"], "GREATER_THAN", -600, -400)
    lahella = cmp(ln.outputs["Value"], gi.outputs["LahiSade"], "LESS_THAN", -600, -250)
    nakyy = bool_op(kartiossa, lahella, "OR", -400, -300)
    yli_min = cmp(ln.outputs["Value"], gi.outputs["MinEtaisyys"], "GREATER_EQUAL", -600, -100)
    alle_max = cmp(ln.outputs["Value"], gi.outputs["MaxEtaisyys"], "LESS_THAN", -600, -550)
    valissa = bool_op(yli_min, alle_max, "AND", -400, -150)
    ok = bool_op(nakyy, valissa, "AND", -250, -200)
    # vapaa alue kameran ympärillä (ei puuta linssin edessä)
    vapaa = cmp(ln.outputs["Value"], gi.outputs["Vapaa"], "GREATER_THAN", -600, -700)
    ok = bool_op(ok, vapaa, "AND", -150, -250)
    # näkökäytävä: ei puita kameran ja kohteen välissä (etäisyys säteestä < leveys, 0 < t < pituus)
    kt = N.new("ShaderNodeVectorMath"); kt.operation = "DOT_PRODUCT"; kt.location = (-800, -900)
    L.new(sub.outputs[0], kt.inputs[0]); L.new(gi.outputs["KaistaSuunta"], kt.inputs[1])
    ks = N.new("ShaderNodeVectorMath"); ks.operation = "SCALE"; ks.location = (-650, -950)
    L.new(gi.outputs["KaistaSuunta"], ks.inputs[0]); L.new(kt.outputs["Value"], ks.inputs["Scale"])
    kp = N.new("ShaderNodeVectorMath"); kp.operation = "DISTANCE"; kp.location = (-500, -950)
    L.new(sub.outputs[0], kp.inputs[0]); L.new(ks.outputs[0], kp.inputs[1])
    sivulla = cmp(kp.outputs["Value"], gi.outputs["KaistaLeveys"], "LESS_THAN", -350, -900)
    edessa = cmp(kt.outputs["Value"], gi.outputs["KaistaPituus"], "LESS_THAN", -350, -1000)
    nolla = N.new("ShaderNodeValue"); nolla.outputs[0].default_value = 0.0; nolla.location = (-500, -1100)
    takana = cmp(kt.outputs["Value"], nolla.outputs[0], "GREATER_THAN", -350, -1100)
    kaistalla = bool_op(bool_op(sivulla, edessa, "AND", -200, -950), takana, "AND", -100, -1000)
    ei_kaistalla = N.new("FunctionNodeBooleanMath"); ei_kaistalla.operation = "NOT"; ei_kaistalla.location = (0, -1000)
    L.new(kaistalla, ei_kaistalla.inputs[0])
    ok = bool_op(ok, ei_kaistalla.outputs[0], "AND", -50, -300)
    na = N.new("GeometryNodeInputNamedAttribute"); na.data_type = "FLOAT"; na.location = (-600, 100)
    L.new(gi.outputs["Paino"], na.inputs["Name"])
    dist = N.new("GeometryNodeDistributePointsOnFaces"); dist.location = (-50, 100)
    # RANDOM: Poisson-tilan karsinta on yksisäikeinen ja hyvin hidas näin isolla maastolla
    dist.distribute_method = "RANDOM"
    L.new(oi.outputs["Geometry"], dist.inputs["Mesh"])
    L.new(ok, dist.inputs["Selection"])
    tf = N.new("ShaderNodeMath"); tf.operation = "MULTIPLY"; tf.location = (-250, 150)
    L.new(gi.outputs["Tiheys"], tf.inputs[0]); L.new(na.outputs["Attribute"], tf.inputs[1])
    L.new(tf.outputs[0], dist.inputs["Density"])
    L.new(gi.outputs["Siemen"], dist.inputs["Seed"])
    # upotus maahan (kivet, kannot)
    sp = N.new("GeometryNodeSetPosition"); sp.location = (150, 100)
    L.new(dist.outputs["Points"], sp.inputs["Geometry"])
    cx = N.new("ShaderNodeCombineXYZ"); cx.location = (0, -100)
    neg = N.new("ShaderNodeMath"); neg.operation = "MULTIPLY"; neg.inputs[1].default_value = -1.0; neg.location = (-150, -100)
    L.new(gi.outputs["Upotus"], neg.inputs[0]); L.new(neg.outputs[0], cx.inputs["Z"])
    L.new(cx.outputs[0], sp.inputs["Offset"])
    ci = N.new("GeometryNodeCollectionInfo"); ci.location = (150, 350)
    ci.transform_space = "ORIGINAL"
    L.new(gi.outputs["Kokoelma"], ci.inputs["Collection"])
    ci.inputs["Separate Children"].default_value = True
    ci.inputs["Reset Children"].default_value = True
    # satunnaisarvot
    ri = N.new("FunctionNodeRandomValue"); ri.data_type = "INT"; ri.location = (150, -250)
    ri.inputs["Min"].default_value = 0
    ri.inputs["Max"].default_value = 99
    L.new(gi.outputs["Siemen"], ri.inputs["Seed"])
    rz = N.new("FunctionNodeRandomValue"); rz.data_type = "FLOAT"; rz.location = (150, -450)
    rz.inputs["Seed"].default_value = 5
    rz.inputs["Max"].default_value = 6.2832
    rk = N.new("FunctionNodeRandomValue"); rk.data_type = "FLOAT_VECTOR"; rk.location = (150, -650)
    L.new(gi.outputs["Siemen"], rk.inputs["Seed"])
    kmin = N.new("ShaderNodeMath"); kmin.operation = "MULTIPLY"; kmin.inputs[1].default_value = -1.0; kmin.location = (0, -700)
    L.new(gi.outputs["Kallistus"], kmin.inputs[0])
    cmin = N.new("ShaderNodeCombineXYZ"); cmin.location = (50, -800)
    L.new(kmin.outputs[0], cmin.inputs[0]); L.new(kmin.outputs[0], cmin.inputs[1])
    cmax = N.new("ShaderNodeCombineXYZ"); cmax.location = (50, -900)
    L.new(gi.outputs["Kallistus"], cmax.inputs[0]); L.new(gi.outputs["Kallistus"], cmax.inputs[1])
    L.new(cmin.outputs[0], rk.inputs["Min"]); L.new(cmax.outputs[0], rk.inputs["Max"])
    eu = N.new("ShaderNodeCombineXYZ"); eu.location = (400, -500)
    sepk = N.new("ShaderNodeSeparateXYZ"); sepk.location = (300, -650)
    L.new(rk.outputs[0], sepk.inputs[0])
    L.new(sepk.outputs[0], eu.inputs[0]); L.new(sepk.outputs[1], eu.inputs[1]); L.new(rz.outputs[0], eu.inputs[2])
    e2r = N.new("FunctionNodeEulerToRotation"); e2r.location = (550, -500)
    L.new(eu.outputs[0], e2r.inputs[0])
    rs = N.new("FunctionNodeRandomValue"); rs.data_type = "FLOAT"; rs.location = (400, -300)
    L.new(gi.outputs["SkaalaMin"], rs.inputs["Min"]); L.new(gi.outputs["SkaalaMax"], rs.inputs["Max"])
    rs.inputs["Seed"].default_value = 17
    iop = N.new("GeometryNodeInstanceOnPoints"); iop.location = (800, 100)
    L.new(sp.outputs[0], iop.inputs["Points"])
    L.new(ci.outputs[0], iop.inputs["Instance"])
    iop.inputs["Pick Instance"].default_value = True
    L.new(ri.outputs[0], iop.inputs["Instance Index"])
    L.new(e2r.outputs[0], iop.inputs["Rotation"])
    L.new(rs.outputs[0], iop.inputs["Scale"])
    L.new(iop.outputs[0], go.inputs[0])
    return ng


def _aseta(mod, nimi, arvo):
    ng = mod.node_group
    for it in ng.interface.items_tree:
        if getattr(it, "in_out", None) == "INPUT" and it.name == nimi:
            if isinstance(arvo, Vector):
                arvo = tuple(arvo)
            # Blender 5.2: modifierin syötteet ovat mod.properties.inputs.<Socket_N>.value
            getattr(mod.properties.inputs, it.identifier).value = arvo
            return
    raise KeyError(nimi)


KERROKSET = {
    # nimi: (ryhmä, paino, tiheys/m², skaala, kallistus, upotus, min väli, max etäisyys)
    "kuuset": ("kuuset", "metsa", 0.03, (1.5, 2.7), 0.04, 0.3, 3.2, 220.0),
    "kuuset_kauko": ("kuuset_lod", "metsa", 0.022, (1.5, 2.8), 0.03, 0.3, 4.0, 3200.0),
    "koivut": ("koivut", "koivikko", 0.006, (1.3, 2.0), 0.06, 0.2, 3.0, 220.0),
    "koivut_kauko": ("koivut_lod", "koivikko", 0.004, (1.3, 2.0), 0.06, 0.2, 3.0, 1500.0),
    "kivet": ("kivet", "kivikko", 0.025, (0.4, 1.8), 0.25, 0.25, 0.8, 300.0),
    "kannot": ("kannot", "metsa", 0.006, (0.8, 1.3), 0.08, 0.05, 1.0, 120.0),
    "pensaat": ("pensaat", "ruoho", 0.05, (0.6, 1.2), 0.1, 0.05, 0.6, 90.0),
    "ruoho": ("ruoho", "ruoho", 9.0, (0.6, 1.4), 0.25, 0.0, 0.0, 30.0),
    "sora": ("kivet", "polku", 5.0, (0.025, 0.09), 0.6, 0.0, 0.0, 14.0),
}


def sirottele(kok, maasto, ryhmat, kamera_pos, kamera_suunta, kulma_aste=50.0, kerrokset=None,
              lod_raja=140.0, lahi_sade=25.0, kerroin=None, ruoho_sade=30.0, nimi="sironta", vapaa=None,
              kaista=None):
    """kaista = (kohde, leveys, kerrokset): ei näitä kerroksia kameran ja kohteen välisellä käytävällä."""
    """Luo kuvalle sirontaobjektit. kamera_suunta = katseen suunta (normalisoidaan)."""
    ng = _gn_ryhma()
    kerroin = kerroin or {}
    kerrokset = kerrokset or [k for k in KERROKSET if k != "sora"]
    obs = []
    for k in kerrokset:
        ryhma, paino, tiheys, (smin, smax), kall, upotus, vali, maxd = KERROKSET[k]
        mind = 0.0
        if k in ("kuuset", "koivut"):
            maxd = lod_raja
        if k.endswith("_kauko"):
            mind = lod_raja
        if k == "ruoho":
            maxd = ruoho_sade
        if k == "sora":
            maxd = min(maxd, ruoho_sade * 0.6)
        me = bpy.data.meshes.new(nimi + "_" + k)
        ob = bpy.data.objects.new(nimi + "_" + k, me)
        kok.objects.link(ob)
        mod = ob.modifiers.new("sironta", "NODES")
        mod.node_group = ng
        _aseta(mod, "Maasto", maasto)
        _aseta(mod, "Kokoelma", ryhmat[ryhma])
        _aseta(mod, "Paino", paino)
        _aseta(mod, "Tiheys", tiheys * kerroin.get(k, 1.0))
        _aseta(mod, "Siemen", sum(ord(c) * (i + 1) for i, c in enumerate(k)) % 1000)
        _aseta(mod, "SkaalaMin", smin)
        _aseta(mod, "SkaalaMax", smax)
        _aseta(mod, "Kallistus", kall)
        _aseta(mod, "KameraPos", Vector(kamera_pos))
        _aseta(mod, "KameraSuunta", Vector(kamera_suunta).normalized())
        _aseta(mod, "KartioCos", math.cos(math.radians(kulma_aste)))
        _aseta(mod, "LahiSade", lahi_sade)
        _aseta(mod, "MinEtaisyys", mind)
        _aseta(mod, "MaxEtaisyys", maxd)
        _aseta(mod, "Upotus", upotus)
        _aseta(mod, "Vali", vali)
        oletus_vapaa = {"kuuset": 4.0, "koivut": 3.0, "kannot": 1.0, "pensaat": 0.8, "kivet": 0.8,
                        "ruoho": 0.25, "sora": 0.15}
        _aseta(mod, "Vapaa", (vapaa or {}).get(k, oletus_vapaa.get(k, 0.0)))
        if kaista and k in kaista[2]:
            v = Vector(kaista[0]) - Vector(kamera_pos)
            _aseta(mod, "KaistaSuunta", v.normalized())
            _aseta(mod, "KaistaPituus", v.length)
            _aseta(mod, "KaistaLeveys", kaista[1])
        obs.append(ob)
    return obs
