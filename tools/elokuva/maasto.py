"""Maailma: vuono, metsäterassi, polku, vuoret, vesi, taivas ja sumu.

Korkeusfunktio korkeus(x, y) on puhdas Python-funktio, jotta hahmot voidaan asettaa maahan tarkasti
(ei jalkoja maan läpi). Maastoverkko on vääristetty ruudukko: tiheä (~0,3 m) keskellä, jossa
lähikuvat ovat, ja harva (~50 m) reunoilla, jossa vuoret ovat.

Sijoittelu (metrit, Z ylös): polku kulkee pohjois-etelä-suunnassa x ≈ 0 kohdalla noin 14 m
vedenpinnan yläpuolella. Vuono on lännessä (x ≈ -230), aurinko nousee pohjoisesta (+Y) vuonon päästä.
"""

import math

import bpy
import numpy as np
from mathutils import Vector, noise

import yhteiset as Y

N_RUUTU = 820            # ruudukon pisteitä per akseli
LAAJUUS = 4200.0         # reunan etäisyys keskeltä (m)
KESKI_VALI = 0.30        # pisteväli keskellä (m)


def vuonon_keski(y):
    return -235.0 + 75.0 * math.sin(y / 520.0 + 0.4) + 40.0 * math.sin(y / 230.0)


def vuonon_leveys(y):
    return 150.0 + 25.0 * math.sin(y / 400.0 + 1.3)


def rannan_x(y):
    return vuonon_keski(y) + vuonon_leveys(y)


def polun_x(y):
    """Polku kulkee terassilla noin 33 m rannasta, kevyesti mutkitellen."""
    return rannan_x(y) + 33.0 + 3.2 * math.sin(y / 23.0) + 1.8 * math.sin(y / 9.7 + 1.0)


def _fbm(x, y, s, okt=5, siemen=0.0):
    return noise.fractal(Vector((x / s + siemen, y / s - siemen * 0.7, siemen * 0.31)), 0.9, 2.0, okt,
                         noise_basis="PERLIN_NEW")


def _harjanne(x, y, s, okt=6, siemen=0.0):
    return noise.ridged_multi_fractal(Vector((x / s + siemen, y / s + 3.1, 0.5)), 0.95, 2.1, okt, 0.9, 2.2,
                                      noise_basis="PERLIN_NEW")


def _perus(x, y):
    """Korkeus ilman pientä kohinaa ja polun tasoitusta, sekä apuarvot."""
    xc = vuonon_keski(y)
    e = x - xc
    # vuonon leveys vaihtelee hieman
    lev = vuonon_leveys(y)
    if e >= 0:
        s = e - lev
        if s < 0:
            h = max(-30.0, s * 0.35)
        else:
            h = 14.0 * Y.smoothstep(-4.0, 45.0, s)
        h += 0.035 * max(0.0, s - 60.0)
        h += 45.0 * Y.smoothstep(260.0, 700.0, s)
        h += 520.0 * Y.smoothstep(650.0, 2000.0, s) ** 1.3
        vuori = Y.smoothstep(500.0, 1100.0, s)
    else:
        s = -e - lev
        if s < 0:
            h = max(-40.0, s * 0.5)
        else:
            h = 25.0 * Y.smoothstep(-3.0, 30.0, s)
            h += 760.0 * Y.smoothstep(10.0, 700.0, s) ** 0.85
        vuori = Y.smoothstep(15.0, 300.0, s)
    # pohjoisessa vuonon pää: vuoret sulkevat näkymän kaukana
    pohjoinen = Y.smoothstep(2600.0, 3800.0, y)
    h += pohjoinen * 500.0 * Y.smoothstep(-200, 200, abs(e) - 120)
    vuori = max(vuori, pohjoinen * 0.8)
    return h, e, s, vuori


def korkeus(x, y, palauta_apu=False):
    h, e, s, vuori = _perus(x, y)
    # isot muodot ja vuorten harjanteet
    h += vuori * (_harjanne(x, y, 700.0) - 0.8) * 260.0
    h += (1 - vuori) * _fbm(x, y, 160.0, 4, 2.0) * 6.0 * Y.smoothstep(0, 30, s)
    # keskikokoiset kumpareet ja kivikkoisuus
    h += _fbm(x, y, 22.0, 4, 7.0) * 1.3 * Y.smoothstep(-2, 10, s)
    h += _fbm(x, y, 4.0, 3, 11.0) * 0.22
    # polku: tasoitetaan kapealta kaistalta
    px = polun_x(y)
    d = abs(x - px)
    polku = 0.0
    if d < 6.0 and abs(y) < 400:
        tas = _perus(px, y)[0] + _fbm(px, y, 160.0, 4, 2.0) * 6.0 + _fbm(px, y, 22.0, 4, 7.0) * 1.3
        w = 1.0 - Y.smoothstep(1.2, 4.5, d)
        h = h + (tas - 0.06 - h) * w
        polku = 1.0 - Y.smoothstep(0.55, 1.5, d + _fbm(x, y, 1.5, 2, 3.0) * 0.4)
    if palauta_apu:
        return h, dict(e=e, s=s, vuori=vuori, polku=polku)
    return h


def maan_korkeus(x, y):
    """Korkeus verkon lineaarisella interpoloinnilla on lähes sama kuin funktio keskialueella."""
    return korkeus(x, y)


def _vaaristys(u):
    A = KESKI_VALI / (2.0 / (N_RUUTU - 1))
    B = LAAJUUS - A
    return A * u + B * u ** 5


def rakenna_maasto(kok):
    n = N_RUUTU
    u = np.linspace(-1.0, 1.0, n)
    xs = _vaaristys(u)
    ys = _vaaristys(u)
    # pohjoiseen pidemmälle: venytetään positiivinen y-puoli
    ys = np.where(ys > 0, ys * 1.0, ys * 0.55)
    N = n * n
    co = np.zeros((N, 3), dtype=np.float32)
    attr = {k: np.zeros(N, dtype=np.float32) for k in ("polku", "vuori", "ranta", "metsa", "koivikko",
                                                        "kivikko", "ruoho", "lumi")}
    i = 0
    for yv in ys:
        for xv in xs:
            h, a = korkeus(float(xv), float(yv), True)
            co[i] = (xv, yv, h)
            attr["polku"][i] = a["polku"]
            attr["vuori"][i] = a["vuori"]
            s = a["s"]
            attr["ranta"][i] = 1.0 - Y.smoothstep(0.0, 25.0, abs(s))
            # kasvillisuuden painot
            mk = _fbm(xv, yv, 90.0, 3, 21.0)
            mk2 = _fbm(xv, yv, 25.0, 3, 23.0)
            metsa = Y.smoothstep(2.0, 12.0, h) * (1.0 - Y.smoothstep(380.0, 520.0, h))
            metsa *= Y.smoothstep(-0.35, 0.15, mk + 0.25)
            metsa *= 1.0 - a["polku"]
            # polun reunoilla väljempää (ei puita keskellä polkua)
            dp = abs(xv - polun_x(yv)) if abs(yv) < 400 else 99.0
            metsa *= Y.smoothstep(5.0, 9.5, dp)
            attr["metsa"][i] = metsa
            attr["koivikko"][i] = Y.smoothstep(2.0, 6.0, h) * (1.0 - Y.smoothstep(40.0, 90.0, h)) * \
                Y.smoothstep(0.05, 0.4, mk2) * (1.0 - a["polku"])
            attr["kivikko"][i] = Y.smoothstep(-0.1, 0.4, _fbm(xv, yv, 12.0, 3, 31.0)) * (1.0 - a["polku"]) * \
                Y.smoothstep(-1.0, 1.0, h)
            attr["ruoho"][i] = Y.smoothstep(0.5, 3.0, h) * (1.0 - a["polku"]) * \
                (1.0 - Y.smoothstep(150.0, 300.0, h))
            attr["lumi"][i] = Y.smoothstep(-0.2, 0.5, _fbm(xv, yv, 7.0, 3, 41.0)) * 0.6
            i += 1
    me = bpy.data.meshes.new("maasto")
    me.vertices.add(N)
    me.vertices.foreach_set("co", co.ravel())
    # nelikulmiot
    ii = np.arange(n - 1)
    a = (ii[None, :] + ii[:, None] * n).ravel()
    quads = np.stack([a, a + 1, a + n + 1, a + n], axis=1)
    me.loops.add(quads.size)
    me.polygons.add(len(quads))
    me.loops.foreach_set("vertex_index", quads.ravel().astype(np.int32))
    me.polygons.foreach_set("loop_start", (np.arange(len(quads)) * 4).astype(np.int32))
    me.update(calc_edges=True)
    me.validate()
    for k, v in attr.items():
        at = me.attributes.new(k, "FLOAT", "POINT")
        at.data.foreach_set("value", v)
    for p in me.polygons:
        p.use_smooth = True
    ob = bpy.data.objects.new("maasto", me)
    kok.objects.link(ob)
    ob.data.materials.append(maastomateriaali())
    return ob


# ------------------------------------------------------------------ materiaalit

def _solmut(mat):
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    return nt, nt.nodes, nt.links


def _attr(nodes, nimi, x, y):
    a = nodes.new("ShaderNodeAttribute")
    a.attribute_name = nimi
    a.location = (x, y)
    return a.outputs["Fac"]


def _noise(nodes, links, koord, skaala, yks=2.0, x=0, y=0, w=None):
    n = nodes.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value = skaala
    n.inputs["Detail"].default_value = yks * 3
    n.inputs["Roughness"].default_value = 0.6
    n.location = (x, y)
    if koord is not None:
        links.new(koord, n.inputs["Vector"])
    return n


def _mix(nodes, links, fac, a, b, x=0, y=0, tyyppi="RGBA"):
    m = nodes.new("ShaderNodeMix")
    m.data_type = tyyppi
    m.location = (x, y)
    if isinstance(fac, float):
        m.inputs["Factor"].default_value = fac
    else:
        links.new(fac, m.inputs["Factor"])
    ia, ib = (m.inputs[6], m.inputs[7]) if tyyppi == "RGBA" else (m.inputs[2], m.inputs[3])
    for s, v in ((ia, a), (ib, b)):
        if isinstance(v, (tuple, list)):
            s.default_value = v if len(v) == 4 else (*v, 1.0)
        elif isinstance(v, float):
            s.default_value = v
        else:
            links.new(v, s)
    out = m.outputs[2] if tyyppi == "RGBA" else m.outputs[0]
    return out


def _math(nodes, links, op, a, b=None, x=0, y=0, clamp=False):
    m = nodes.new("ShaderNodeMath")
    m.operation = op
    m.use_clamp = clamp
    m.location = (x, y)
    for i, v in enumerate((a, b)):
        if v is None:
            continue
        if isinstance(v, (int, float)):
            m.inputs[i].default_value = v
        else:
            links.new(v, m.inputs[i])
    return m.outputs[0]


def _ramppi(nodes, links, fac, a, b, x=0, y=0):
    """map range a..b → 0..1 (smoothstep)"""
    m = nodes.new("ShaderNodeMapRange")
    m.interpolation_type = "SMOOTHSTEP"
    m.location = (x, y)
    links.new(fac, m.inputs["Value"])
    m.inputs["From Min"].default_value = a
    m.inputs["From Max"].default_value = b
    return m.outputs["Result"]


def maastomateriaali():
    mat = bpy.data.materials.new("maasto")
    nt, N, L = _solmut(mat)
    out = N.new("ShaderNodeOutputMaterial"); out.location = (1400, 0)
    bs = N.new("ShaderNodeBsdfPrincipled"); bs.location = (1100, 0)
    L.new(bs.outputs[0], out.inputs[0])
    tc = N.new("ShaderNodeTexCoord"); tc.location = (-1400, 0)
    pos = tc.outputs["Object"]
    geo = N.new("ShaderNodeNewGeometry"); geo.location = (-1400, -300)
    sep = N.new("ShaderNodeSeparateXYZ"); sep.location = (-1200, -300)
    L.new(geo.outputs["Normal"], sep.inputs[0])
    nz = sep.outputs["Z"]
    sepp = N.new("ShaderNodeSeparateXYZ"); sepp.location = (-1200, -500)
    L.new(geo.outputs["Position"], sepp.inputs[0])
    z = sepp.outputs["Z"]
    # pohjavärit
    n1 = _noise(N, L, pos, 0.35, x=-1000, y=300)
    n2 = _noise(N, L, pos, 2.2, x=-1000, y=100)
    n3 = _noise(N, L, pos, 9.0, x=-1000, y=-100)
    sammal = _mix(N, L, n1.outputs["Fac"], (0.045, 0.06, 0.025), (0.09, 0.085, 0.04), -700, 300)
    sammal = _mix(N, L, _ramppi(N, L, n2.outputs["Fac"], 0.4, 0.65, -850, 150), sammal, (0.06, 0.042, 0.025), -550, 250)
    # neulasmaa ja varvut
    sammal = _mix(N, L, _ramppi(N, L, n3.outputs["Fac"], 0.45, 0.7, -850, -50), sammal, (0.11, 0.075, 0.045), -400, 200)
    # lähiyksityiskohdat: neulaskarike ja pikkukivet (Voronoi), näkyvät matalissa kuvissa
    vor = N.new("ShaderNodeTexVoronoi"); vor.location = (-1000, 500)
    vor.inputs["Scale"].default_value = 28.0
    vor.feature = "DISTANCE_TO_EDGE"
    L.new(pos, vor.inputs["Vector"])
    mpn = N.new("ShaderNodeMapping"); mpn.location = (-1150, 650)
    mpn.inputs["Scale"].default_value = (60.0, 6.0, 60.0)
    mpn.inputs["Rotation"].default_value = (0, 0, 0.7)
    L.new(pos, mpn.inputs[0])
    neul = N.new("ShaderNodeTexNoise"); neul.location = (-1000, 700)
    neul.inputs["Scale"].default_value = 1.0
    neul.inputs["Detail"].default_value = 4.0
    L.new(mpn.outputs[0], neul.inputs["Vector"])
    neulK = _ramppi(N, L, neul.outputs["Fac"], 0.55, 0.7, -850, 700)
    sammal = _mix(N, L, neulK, sammal, (0.16, 0.085, 0.04), -300, 450)
    kiviK = _ramppi(N, L, vor.outputs["Distance"], 0.06, 0.0, -850, 500)
    kallio = _mix(N, L, n2.outputs["Fac"], (0.11, 0.115, 0.115), (0.2, 0.2, 0.19), -700, -200)
    kallio = _mix(N, L, _ramppi(N, L, n1.outputs["Fac"], 0.5, 0.62, -850, -250), kallio, (0.07, 0.08, 0.05), -550, -200)
    polkuvari = _mix(N, L, n3.outputs["Fac"], (0.04, 0.028, 0.02), (0.085, 0.06, 0.04), -700, -400)
    polkuvari = _mix(N, L, kiviK, polkuvari, (0.012, 0.01, 0.008), -550, -450)
    polkuvari = _mix(N, L, neulK, polkuvari, (0.12, 0.06, 0.03), -450, -450)
    lumi = (0.75, 0.8, 0.86)
    # kaltevuus → kallio
    jyrkka = _ramppi(N, L, nz, 0.82, 0.62, -900, -600)
    vari = _mix(N, L, jyrkka, sammal, kallio, -250, 100)
    polku = _attr(N, "polku", -900, -800)
    vari = _mix(N, L, polku, vari, polkuvari, -100, 0)
    # lumi: korkealla ja tasaisilla kohdilla + laikkuina metsässä
    vuorilumi = _math(N, L, "MULTIPLY", _ramppi(N, L, z, 230.0, 420.0, -900, -1000),
                      _ramppi(N, L, nz, 0.45, 0.75, -900, -1150), -700, -1000)
    laikku = _attr(N, "lumi", -900, -1300)
    n4 = _noise(N, L, pos, 0.8, x=-1000, y=-1400)
    laikku = _math(N, L, "MULTIPLY", laikku, _ramppi(N, L, n4.outputs["Fac"], 0.48, 0.62, -800, -1400), -650, -1300)
    laikku = _math(N, L, "MULTIPLY", laikku, _ramppi(N, L, nz, 0.8, 0.95, -800, -1550), -500, -1300)
    laikku = _math(N, L, "MULTIPLY", laikku, _math(N, L, "SUBTRACT", 1.0, polku, -650, -1500), -350, -1300)
    lumiK = _math(N, L, "MAXIMUM", vuorilumi, laikku, -200, -1100, clamp=True)
    vari = _mix(N, L, lumiK, vari, lumi, 100, -100)
    L.new(vari, bs.inputs["Base Color"])
    karheus = _mix(N, L, polku, 0.92, 0.42, 200, -300, tyyppi="FLOAT")
    karheus = _mix(N, L, lumiK, karheus, 0.6, 300, -300, tyyppi="FLOAT")
    L.new(karheus, bs.inputs["Roughness"])
    bs.inputs["Specular IOR Level"].default_value = 0.3
    # kohoumat
    bump = N.new("ShaderNodeBump"); bump.location = (800, -400)
    bump.inputs["Strength"].default_value = 0.35
    bump.inputs["Distance"].default_value = 0.08
    hm = _math(N, L, "ADD", n3.outputs["Fac"], _math(N, L, "MULTIPLY", n2.outputs["Fac"], 0.5, 400, -600), 600, -500)
    hm = _math(N, L, "ADD", hm, _math(N, L, "MULTIPLY", vor.outputs["Distance"], 1.5, 450, -700), 650, -600)
    hm = _math(N, L, "ADD", hm, _math(N, L, "MULTIPLY", neul.outputs["Fac"], 0.4, 450, -800), 700, -650)
    L.new(hm, bump.inputs["Height"])
    L.new(bump.outputs[0], bs.inputs["Normal"])
    return mat


def vesimateriaali():
    mat = bpy.data.materials.new("vesi")
    nt, N, L = _solmut(mat)
    out = N.new("ShaderNodeOutputMaterial"); out.location = (900, 0)
    bs = N.new("ShaderNodeBsdfPrincipled"); bs.location = (600, 0)
    L.new(bs.outputs[0], out.inputs[0])
    bs.inputs["Base Color"].default_value = (0.006, 0.014, 0.016, 1)
    bs.inputs["Roughness"].default_value = 0.035
    bs.inputs["IOR"].default_value = 1.333
    bs.inputs["Specular IOR Level"].default_value = 0.6
    tc = N.new("ShaderNodeTexCoord"); tc.location = (-900, 0)
    mp = N.new("ShaderNodeMapping"); mp.location = (-700, 0)
    mp.inputs["Scale"].default_value = (1.0, 2.6, 1.0)
    L.new(tc.outputs["Object"], mp.inputs[0])
    aalto1 = N.new("ShaderNodeTexWave"); aalto1.location = (-450, 150)
    aalto1.wave_type = "BANDS"; aalto1.bands_direction = "Y"
    aalto1.inputs["Scale"].default_value = 0.6
    aalto1.inputs["Distortion"].default_value = 6.0
    aalto1.inputs["Detail"].default_value = 3.0
    L.new(mp.outputs[0], aalto1.inputs["Vector"])
    nn = N.new("ShaderNodeTexNoise"); nn.location = (-450, -150)
    nn.inputs["Scale"].default_value = 1.8
    nn.inputs["Detail"].default_value = 6.0
    L.new(mp.outputs[0], nn.inputs["Vector"])
    hm = _math(N, L, "ADD", _math(N, L, "MULTIPLY", aalto1.outputs["Fac"], 0.4, -200, 150), nn.outputs["Fac"], -50, 0)
    bump = N.new("ShaderNodeBump"); bump.location = (300, -200)
    bump.inputs["Strength"].default_value = 0.07
    bump.inputs["Distance"].default_value = 0.2
    L.new(hm, bump.inputs["Height"])
    L.new(bump.outputs[0], bs.inputs["Normal"])
    return mat


def rakenna_vesi(kok):
    me = bpy.data.meshes.new("vesi")
    s = 9000.0
    me.from_pydata([(-s, -s, 0), (s, -s, 0), (s, s, 0), (-s, s, 0)], [], [(0, 1, 2, 3)])
    ob = bpy.data.objects.new("vesi", me)
    kok.objects.link(ob)
    me.materials.append(vesimateriaali())
    return ob


# ------------------------------------------------------------------ taivas ja valo

def aurinko_suunta(korkeus_aste, atsimuutti_aste):
    """Suunta aurinkoon. Atsimuutti: 0 = +Y (pohjoinen), 90 = +X (itä)."""
    k, a = math.radians(korkeus_aste), math.radians(atsimuutti_aste)
    return Vector((math.sin(a) * math.cos(k), math.cos(a) * math.cos(k), math.sin(k)))


def maailma(nimi, aurinko_k, aurinko_a, voimakkuus=1.0, pilvet=0.6, pilvi_vari=(1.0, 0.55, 0.35),
            taivas_vari=None, auringon_kirkkaus=1.0):
    """Taivas (moninkertainen sironta) + proseduraaliset pilvet. Palauttaa World-datan."""
    w = bpy.data.worlds.new(nimi)
    w.use_nodes = True
    nt = w.node_tree
    N, L = nt.nodes, nt.links
    N.clear()
    out = N.new("ShaderNodeOutputWorld"); out.location = (1200, 0)
    bg = N.new("ShaderNodeBackground"); bg.location = (1000, 0)
    L.new(bg.outputs[0], out.inputs["Surface"])
    sky = N.new("ShaderNodeTexSky"); sky.location = (0, 200)
    sky.sky_type = "MULTIPLE_SCATTERING"
    sky.sun_elevation = math.radians(aurinko_k)
    # kalibroitu renderöimällä: sun_rotation 0 → aurinko +Y:ssä, 90° → +X:ssä (= atsimuutti)
    sky.sun_rotation = math.radians(aurinko_a)
    sky.sun_disc = True
    sky.sun_size = math.radians(1.2)
    sky.sun_intensity = auringon_kirkkaus
    sky.altitude = 200.0
    sky.air_density = 1.0
    sky.aerosol_density = 2.5
    sky.ozone_density = 1.0
    taivas = sky.outputs[0]
    if taivas_vari is not None:
        taivas = _mix(N, L, taivas_vari[3], taivas, taivas_vari[:3], 200, 200)
    # pilvet: suunta → taso (x/z, y/z)
    tc = N.new("ShaderNodeTexCoord"); tc.location = (-900, -200)
    sep = N.new("ShaderNodeSeparateXYZ"); sep.location = (-700, -200)
    L.new(tc.outputs["Generated"], sep.inputs[0])
    zz = _math(N, L, "ADD", sep.outputs["Z"], 0.08, -550, -300)
    px = _math(N, L, "DIVIDE", sep.outputs["X"], zz, -400, -150)
    py = _math(N, L, "DIVIDE", sep.outputs["Y"], zz, -400, -250)
    cmb = N.new("ShaderNodeCombineXYZ"); cmb.location = (-250, -200)
    L.new(px, cmb.inputs[0]); L.new(py, cmb.inputs[1])
    nn = N.new("ShaderNodeTexNoise"); nn.location = (-100, -200)
    nn.inputs["Scale"].default_value = 0.9
    nn.inputs["Detail"].default_value = 8.0
    nn.inputs["Roughness"].default_value = 0.62
    nn.inputs["Distortion"].default_value = 0.3
    L.new(cmb.outputs[0], nn.inputs["Vector"])
    peitto = _ramppi(N, L, nn.outputs["Fac"], 0.52 - 0.12 * pilvet, 0.75, 100, -200)
    # horisontin lähellä pilvet ohenevat (ei kohinaa horisontissa)
    hor = _ramppi(N, L, sep.outputs["Z"], 0.02, 0.18, 100, -400)
    peitto = _math(N, L, "MULTIPLY", peitto, hor, 300, -300)
    peitto = _math(N, L, "MULTIPLY", peitto, pilvet, 450, -300)
    # pilven väri: aurinkoa kohti lämmin, muualla sinharmaa
    dot = N.new("ShaderNodeVectorMath"); dot.operation = "DOT_PRODUCT"; dot.location = (-100, -500)
    L.new(tc.outputs["Generated"], dot.inputs[0])
    dot.inputs[1].default_value = aurinko_suunta(aurinko_k, aurinko_a)
    lampo = _ramppi(N, L, dot.outputs["Value"], 0.3, 0.98, 100, -550)
    pv = _mix(N, L, lampo, (0.10, 0.12, 0.16), pilvi_vari, 300, -550)
    pv = _mix(N, L, _ramppi(N, L, nn.outputs["Fac"], 0.6, 0.85, 300, -700), pv,
              (0.05, 0.06, 0.08), 500, -600)
    vari = _mix(N, L, peitto, taivas, pv, 700, 0)
    L.new(vari, bg.inputs["Color"])
    bg.inputs["Strength"].default_value = voimakkuus
    return w


def aurinko(kok, nimi, korkeus_aste, atsimuutti_aste, voima=4.0, vari=(1.0, 0.72, 0.45), kulma=1.0,
            tilavuus=1.0):
    d = bpy.data.lights.new(nimi, "SUN")
    d.energy = voima
    d.color = vari
    d.angle = math.radians(kulma)
    d.volume_factor = tilavuus
    d.use_shadow = True
    d.shadow_cascade_max_distance = 400.0
    ob = bpy.data.objects.new(nimi, d)
    kok.objects.link(ob)
    suunta = aurinko_suunta(korkeus_aste, atsimuutti_aste)
    ob.rotation_mode = "QUATERNION"
    ob.rotation_quaternion = (-suunta).to_track_quat("-Z", "Y")
    return ob


def sumu(kok, nimi, tiheys=0.004, korkeus=60.0, matala=0.02, matala_korkeus=12.0, vari=(0.75, 0.8, 0.88),
         anisotropia=0.55, koko=(9000, 9000, 1600), keski=(0, 0, 400), kohina=0.5, kohina_skaala=0.012):
    """Korkeussumu kuutiona: tiheys = t·exp(-z/H) + matala·exp(-z/h) (vuonolla usvaa), kohinalla."""
    me = bpy.data.meshes.new(nimi)
    sx, sy, sz = (k / 2 for k in koko)
    v = [(-sx, -sy, -sz), (sx, -sy, -sz), (sx, sy, -sz), (-sx, sy, -sz),
         (-sx, -sy, sz), (sx, -sy, sz), (sx, sy, sz), (-sx, sy, sz)]
    f = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    me.from_pydata(v, [], f)
    ob = bpy.data.objects.new(nimi, me)
    ob.location = keski
    kok.objects.link(ob)
    mat = bpy.data.materials.new(nimi)
    nt, N, L = _solmut(mat)
    out = N.new("ShaderNodeOutputMaterial"); out.location = (900, 0)
    vol = N.new("ShaderNodeVolumePrincipled"); vol.location = (600, 0)
    L.new(vol.outputs[0], out.inputs["Volume"])
    vol.inputs["Color"].default_value = (*vari, 1)
    vol.inputs["Anisotropy"].default_value = anisotropia
    geo = N.new("ShaderNodeNewGeometry"); geo.location = (-900, 0)
    sep = N.new("ShaderNodeSeparateXYZ"); sep.location = (-700, 0)
    L.new(geo.outputs["Position"], sep.inputs[0])
    z = _math(N, L, "MAXIMUM", sep.outputs["Z"], 0.0, -550, 0)
    e1 = _math(N, L, "EXPONENT", _math(N, L, "DIVIDE", _math(N, L, "MULTIPLY", z, -1.0, -450, 100), korkeus, -300, 100), None, -150, 100)
    e2 = _math(N, L, "EXPONENT", _math(N, L, "DIVIDE", _math(N, L, "MULTIPLY", z, -1.0, -450, -100), matala_korkeus, -300, -100), None, -150, -100)
    d = _math(N, L, "ADD", _math(N, L, "MULTIPLY", e1, tiheys, 0, 100), _math(N, L, "MULTIPLY", e2, matala, 0, -100), 150, 0)
    nn = N.new("ShaderNodeTexNoise"); nn.location = (-300, -300)
    nn.inputs["Scale"].default_value = kohina_skaala
    nn.inputs["Detail"].default_value = 3.0
    L.new(geo.outputs["Position"], nn.inputs["Vector"])
    kk = _ramppi(N, L, nn.outputs["Fac"], 0.35, 0.7, -100, -300)
    kk = _mix(N, L, kohina, 1.0, kk, 100, -300, tyyppi="FLOAT")
    d = _math(N, L, "MULTIPLY", d, kk, 300, 0)
    L.new(d, vol.inputs["Density"])
    me.materials.append(mat)
    ob.display_type = "BOUNDS"
    return ob, mat
