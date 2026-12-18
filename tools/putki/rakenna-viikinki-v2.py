"""Pohjolan polku: viikinki-v2:n kokoaminen Blenderissä (vaatteet, jousiluut, kasvot, atlas).

Käyttö (repon juuresta; macOS:llä blender = /Applications/Blender.app/Contents/MacOS/Blender):
  1) siivoa.py vartalolle (molemmat klippitiedostot, ei karsintaa, .blend talteen):
     blender -b --python-exit-code 1 -P tools/putki/siivoa.py -- \\
        --sisaan assets/source/viikinki-v2/meshy-animaatiot-era1-1.glb \\
        --lisaklipit assets/source/viikinki-v2/meshy-animaatiot-era1-2.glb \\
        --ulos assets/source/viikinki-v2/vartalo-siivottu.glb --id viikinki-v2 \\
        --korkeus 1.8 --kolmiot 0 --kaanna auto --tallenna-blend assets/source/viikinki-v2/vartalo-siivottu.blend
  2) tämä skripti:
     blender -b --python-exit-code 1 -P tools/putki/rakenna-viikinki-v2.py -- \\
        --lahde assets/source/viikinki-v2 --olkain assets/source/viikinki-v2-olkain/meshy-malli.glb \\
        --ulos assets/source/viikinki-v2/viikinki-v2-siivottu.glb \\
        --jousi tools/putki/jousiluut/viikinki-v2.json
  3) cd tools && node putki/optimoi.mjs --id viikinki-v2 --sisaan ../assets/source/viikinki-v2/viikinki-v2-siivottu.glb \\
        --kuvamuoto jpeg --harva --karsi-kanavat
  4) node putki/tarkista.mjs --id viikinki-v2

Mitä skripti tekee (Blender-koordinaatit: Z ylös, hahmo katsoo -Y, hahmon vasen = +X):
  0. Siivoaa sormipainot ja vartalon painot, rajaa klippien sormikulmat (viikinki_v2_siivous.py) ja
     irrottaa laukun, tupen, vyön ja soljen vartalosta omiksi asusteikseen; alle jäävä pinta
     täytetään (viikinki_v2_asusteet.py). Tekee puukon ja rannerenkaan.
  1. Karsii vartalon kolmiot (pää ja kädet suojattu, kasvot ja sormet säilyvät).
  2. Tekee viitan (ohut kangasverkko, kaksipuolinen materiaali, rispaantunut helma, laskokset),
     pronssisoljen oikeaan olkapäähän ja sovittaa susiturkkiolkaimen olkapäille.
     Vaatteet työnnetään vartalon ulkopuolelle (ei puhkaisuja lepoasennossa).
  3. Lisää jousiluuketjut (viitta, helma, olkain, palmikko, parta) ja silmäluut,
     painottaa verkot niihin ja kirjoittaa ratkaisijan parametrit JSONiin ja glTF-extrasiin.
  4. Kasvot: silmäaukot + erilliset silmämunat (katse luilla), muotoavaimet
     "silmat_kiinni" ja "suu_auki".
  5. Uusi 2048-atlas: kaikki osat yhteen materiaaliin. Pään UV-saaret saavat suhteessa
     enemmän tilaa. Leivotaan 4096:een ja pienennetään (väri 2048, normaali 2048, MR 1024).
  6. Erottaa asusteet omiksi verkoikseen (asuste_*; sama materiaali), kiinnittää jäykät luihin ja
     puukon kiinnityspisteeseen kiinnitys_puukko_tuppi (käteen: kiinnitys_puukko_kasi).
  7. Vie GLB:n (klipit NLA-raidoilta kuten siivoa.py).
"""

import json
import math
import os
import random
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector, kdtree
from mathutils.bvhtree import BVHTree

SKRIPTI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, SKRIPTI)
import viikinki_v2_asusteet as ASU   # noqa: E402  (asusteiden irrotus, puukko, rannerengas)
import viikinki_v2_siivous as SII    # noqa: E402  (painojen ja sormikulmien siivous)


def viesti(t):
    print("[viikinki-v2] " + t, flush=True)


def liput():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    l = {"lahde": "assets/source/viikinki-v2", "olkain": "assets/source/viikinki-v2-olkain/meshy-malli.glb",
         "ulos": None, "jousi": os.path.join(SKRIPTI, "jousiluut", "viikinki-v2.json"),
         "kolmiot": "21500", "atlas": "4096", "vaihe": "kaikki", "blend": None}
    i = 0
    while i < len(argv):
        k = argv[i][2:]
        if k not in l:
            raise SystemExit("Tuntematon lippu " + argv[i])
        l[k] = argv[i + 1]
        i += 2
    if not l["ulos"]:
        l["ulos"] = os.path.join(l["lahde"], "viikinki-v2-siivottu.glb")
    return l


L = liput()
random.seed(7)

# ---------------------------------------------------------------- perusapurit

def ohita(obj, **lisat):
    t = {"object": obj, "active_object": obj, "selected_objects": [obj], "selected_editable_objects": [obj]}
    t.update(lisat)
    return bpy.context.temp_override(**t)


def smooth(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a))) if b != a else (1.0 if x >= a else 0.0)
    return t * t * (3 - 2 * t)


def lerp(a, b, t):
    return a + (b - a) * t


def kolmioita(o):
    o.data.calc_loop_triangles()
    return len(o.data.loop_triangles)


def lepoon(arm):
    if arm.animation_data:
        for t in arm.animation_data.nla_tracks:
            t.mute = True
        arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.matrix_basis.identity()
    bpy.context.view_layer.update()


def bvh_objekti(o, maailma=True):
    dg = bpy.context.evaluated_depsgraph_get()
    e = o.evaluated_get(dg)
    me = e.to_mesh()
    bm = bmesh.new()
    bm.from_mesh(me)
    if maailma:
        bm.transform(o.matrix_world)
    bm.normal_update()
    bvh = BVHTree.FromBMesh(bm)
    e.to_mesh_clear()
    return bvh, bm


def tyonna_ulos(p, bvh, vali, suunta_vihje=None):
    """Palauttaa pisteen, joka on vähintään `vali` pinnan ulkopuolella (pinnan normaalin suuntaan)."""
    loc, nor, idx, d = bvh.find_nearest(p)
    if loc is None:
        return p, False
    if suunta_vihje is not None and nor.dot(suunta_vihje) < -0.2:
        nor = -nor
    s = (p - loc).dot(nor)
    if s < vali:
        return loc + nor * vali, True
    return p, False


# ---------------------------------------------------------------- vaihe 0: avaa vartalo

LAHDE = os.path.abspath(L["lahde"])
bpy.ops.wm.open_mainfile(filepath=os.path.join(LAHDE, "vartalo-siivottu.blend"))
ARM = max([o for o in bpy.data.objects if o.type == "ARMATURE"], key=lambda a: len(a.data.bones))
VARTALO = [o for o in bpy.data.objects if o.type == "MESH" and o.find_armature() == ARM][0]
VARTALO.name = "vartalo"
lepoon(ARM)
for o in list(bpy.data.objects):
    if o.type == "MESH" and o not in (VARTALO,):
        bpy.data.objects.remove(o)
viesti("Vartalo %s: %d kolmiota, %d luuta, %d klippiä" % (VARTALO.name, kolmioita(VARTALO), len(ARM.data.bones), len(bpy.data.actions)))


def luu_m(nimi):
    """Luun pää ja häntä maailmassa (lepoasento)."""
    b = ARM.data.bones[nimi]
    return ARM.matrix_world @ b.head_local, ARM.matrix_world @ b.tail_local


MX = "mixamorig:"

# ---------------------------------------------------------------- vaihe 1: karsinta (pää suojattu)

def karsi_vartalo(tavoite):
    alku = kolmioita(VARTALO)
    if alku <= tavoite:
        return alku, alku
    vg = VARTALO.vertex_groups.new(name="_suojaa")
    kadet = {g.index for g in VARTALO.vertex_groups if "Hand" in g.name}
    for v in VARTALO.data.vertices:
        z = (VARTALO.matrix_world @ v.co).z
        # pää ja kädet suojattu: sormissa on valmiiksi vain ~6 kärkeä kehällä, ja karsinta repisi
        # sormien välit (Leon kuvakaappauksen reiät ja piikit)
        kasi = min(1.0, 3.0 * sum(g.weight for g in v.groups if g.group in kadet))
        vg.add([v.index], max(smooth(1.44, 1.50, z), kasi), "REPLACE")
    mod = VARTALO.modifiers.new("_karsi", "DECIMATE")
    mod.decimate_type = "COLLAPSE"
    mod.vertex_group = vg.name
    mod.invert_vertex_group = True
    mod.vertex_group_factor = 10.0
    with ohita(VARTALO):
        bpy.ops.object.modifier_move_to_index(modifier=mod.name, index=0)
    # haetaan suhde, joka antaa tavoitteen (suojaus muuttaa suhdetta)
    lo, hi = 0.5, 1.0
    for _ in range(12):
        mod.ratio = (lo + hi) / 2
        dg = bpy.context.evaluated_depsgraph_get()
        e = VARTALO.evaluated_get(dg)
        me = e.to_mesh()
        me.calc_loop_triangles()
        n = len(me.loop_triangles)
        e.to_mesh_clear()
        if n > tavoite:
            hi = mod.ratio
        else:
            lo = mod.ratio
    mod.ratio = lo
    with ohita(VARTALO):
        bpy.ops.object.modifier_apply(modifier=mod.name)
    VARTALO.vertex_groups.remove(VARTALO.vertex_groups["_suojaa"])
    return alku, kolmioita(VARTALO)


def hitsaa_saumat(o):
    """glTF-tuonti jättää UV-saumoihin kahdennetut kärjet. Yhdistetään ne (UV:t säilyvät silmukoissa),
    jotta karsinta ei avaa saumoja ja kasvojen alueet ovat yhtenäisiä."""
    bm = bmesh.new()
    bm.from_mesh(o.data)
    n = len(bm.verts)
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-6)
    bm.to_mesh(o.data)
    bm.free()
    o.data.update()
    return n - len(o.data.vertices)


viesti("Saumat hitsattu: %d kahdennettua kärkeä" % hitsaa_saumat(VARTALO))

# ---------------------------------------------------------------- vaihe 0b: painot ja sormikulmat
#
# Meshyn sormipainot: yksi kärki saattoi painottua 2–3 sormelle (≈ 200 kärkeä / käsi). Jokainen
# kärki saa enintään kaksi sormea ja sormen sisällä kaksi vierekkäistä luuta, sitten kevyt tasoitus.
# Vartalon painot tasoitetaan kevyesti (Meshyn painot ovat kohinaisia: kainalot, lantio, selkä).
# Klippien sormikierrot rajataan (kierto luun akselin ympäri ja sivuttaistaivutus pieniksi,
# taivutus enintään 80/95/75°) ja tasoitetaan. Mittari (kaikki 12 klippiä, särmien venymä yli
# 1,3×): kädet 0,96 → 0,68 m, ylävartalo 16,5 → 12,4 m, lantio 9,6 → 6,3 m, pää 6,4 → 5,5 m.

def siivoa_painot():
    W, nimet = SII.lue_painot(VARTALO, ARM)
    r1 = SII.siivoa_sormipainot_kevyt(VARTALO, ARM, W, nimet, kierrokset=1)
    P = SII._paikat(VARTALO)
    suoj = SII.kasimaski(W, nimet) | (P[:, 2] > 1.50)
    r2 = SII.tasoita_painot(VARTALO, W, suoj, kierrokset=3)
    SII.kirjoita_painot(VARTALO, W, nimet)
    r3 = SII.rajaa_sormikulmat(ARM)
    lepoon(ARM)
    return r1, r2, max(r3.values()) if r3 else 0


viesti("Painot ja sormikulmat siivottu: %s" % (siivoa_painot(),))

# ---------------------------------------------------------------- vaihe 0c: asusteet irti vartalosta
#
# Laukku ja tuppi (+ Meshyn puukonkahva) kopioidaan omiksi verkoikseen ja poistetaan vartalosta;
# reikä täytetään ja täytteen UV:t haetaan helmasta/vyöstä viereltä (kierretty pystyakselin ympäri).
# Vyö kopioidaan; vartalossa sen alle jäävä pinta painuu 3 mm ja saa tunikan tekstuurin.
# Vyön solki erotetaan vyöstä metallisuuden (MR-kartta) perusteella.

LAHDEPINTA = ASU.Lahdepinta(VARTALO)
TUPPI_A = Vector((0.152, -0.137, 1.145))      # Meshyn puukon kahvan pää
TUPPI_B = Vector((0.229, -0.085, 0.755))      # tupen kärki
TUPPI_SUU_Z = 1.0                             # tupen suu (metallihela), kahva alkaa tästä


def _laukku(p):
    return -0.285 < p.x < -0.095 and -0.23 < p.y < 0.01 and 0.85 < p.z < 1.045


def _tuppi(p):
    ab = TUPPI_B - TUPPI_A
    t = max(0.0, min(1.0, (p - TUPPI_A).dot(ab) / ab.length_squared))
    return (p - (TUPPI_A + ab * t)).length < 0.05


def _vyo(p):
    if math.hypot(p.x - ASU.AKSELI[0], p.y - ASU.AKSELI[1]) > 0.30:
        return False                              # kädet ja kyynärvarret pois
    if 0.985 < p.z < 1.085:
        return True
    return -0.085 < p.x < -0.015 and 0.80 < p.z <= 0.99 and p.y < -0.12   # roikkuva hihnanpää


def _vyon_solki(p):
    return -0.11 < p.x < 0.0 and 0.97 < p.z < 1.09 and p.y < -0.08


def tuppi_akseli():
    """Tupen suu (piste) ja akselin suunta (kahvasta kärkeen)."""
    d = (TUPPI_B - TUPPI_A).normalized()
    t = (TUPPI_SUU_Z - TUPPI_A.z) / (TUPPI_B.z - TUPPI_A.z)
    return TUPPI_A.lerp(TUPPI_B, t), d


def irrota_asusteet():
    tulos = {}
    D = ASU.valitse_kohouma(VARTALO, _laukku, 0.012, laajenna=1)
    laukku = ASU.kopioi_tahkot(VARTALO, D, "asuste_laukku")
    tulos["laukku"] = (len(D), ASU.poista_ja_tayta(VARTALO, D, LAHDEPINTA, lambda th, z, r: (th - 0.75, z), tunnus=1))
    D = ASU.valitse_kohouma(VARTALO, _tuppi, 0.006, laajenna=2)
    tuppi = ASU.kopioi_tahkot(VARTALO, D, "asuste_tuppi")
    tulos["tuppi"] = (len(D), ASU.poista_ja_tayta(VARTALO, D, LAHDEPINTA, lambda th, z, r: (th + 0.8, z), tunnus=2))
    # Meshyn puukonkahva pois tupesta (uusi puukko tulee tilalle)
    suu, d = tuppi_akseli()
    kahva = {p.index for p in tuppi.data.polygons if (p.center - suu).dot(d) < -0.006}
    ASU.poista_tahkot_ja_paikkaa(tuppi, kahva)
    tulos["kahva_pois"] = len(kahva)
    D = ASU.nauha_valinta(VARTALO, _vyo)
    vyo = ASU.kopioi_tahkot(VARTALO, D, "asuste_vyo")
    tulos["vyo"] = (len(D), ASU.painu_ja_uv(VARTALO, D, LAHDEPINTA,
                                            lambda th, z, r: (th, z + 0.11) if z > 0.985 else (th + 0.35, z)))
    mr = [im for im in bpy.data.images if "metallic" in im.name.lower() or "rough" in im.name.lower()][0]
    S = ASU.erota_metalli(vyo, mr, _vyon_solki)
    solki = ASU.kopioi_tahkot(vyo, S, "asuste_solki")
    tulos["solki"] = (len(S), ASU.poista_tahkot_ja_paikkaa(vyo, S))
    # kopiot kevyemmiksi (laukku, tuppi, vyö)
    for ob, suhde in ((laukku, 0.65), (tuppi, 0.7), (vyo, 0.55)):
        m = ob.modifiers.new("_karsi", "DECIMATE")
        m.decimate_type = "COLLAPSE"
        m.ratio = suhde
        with ohita(ob):
            bpy.ops.object.modifier_apply(modifier=m.name)
    return laukku, tuppi, vyo, solki, tulos


LAUKKU, TUPPI, VYO, VYON_SOLKI, _r = irrota_asusteet()
viesti("Asusteet irrotettu: %s; kolmiot laukku %d, tuppi %d, vyö %d, solki %d" % (
    _r, kolmioita(LAUKKU), kolmioita(TUPPI), kolmioita(VYO), kolmioita(VYON_SOLKI)))

a, b = karsi_vartalo(int(L["kolmiot"]))
viesti("Vartalo karsittu %d → %d kolmiota (pää z>1.50 ja kädet suojattu)" % (a, b))


def kehys(origo, y, z_vihje):
    """4×4-matriisi: Y-akseli y, Z mahdollisimman lähellä z_vihjettä, X = Y × Z."""
    y = y.normalized()
    z = (z_vihje - y * z_vihje.dot(y)).normalized()
    x = y.cross(z)
    m = Matrix((x, y, z)).transposed().to_4x4()
    m.translation = origo
    return m


# Puukko: Blenderissä tehty low-poly (Meshyn kahva oli sulanut tuppeen). Tupen kiinnityspiste on
# puukon origo (kahvan keskikohta), +Y kohti kärkeä tupen akselia pitkin, terän lape vartaloa vasten.
PUUKKO = ASU.tee_puukko("asuste_puukko", skaala=1.3)
_suu, _d = tuppi_akseli()
_ulos = Vector((_suu.x - ASU.AKSELI[0], _suu.y - ASU.AKSELI[1], 0.0))
PUUKKO_TUPPI_M = kehys(_suu - _d * 0.058 * 1.3, _d, _ulos)
PUUKKO.matrix_world = PUUKKO_TUPPI_M

# Rannerengas: vasen kyynärvarsi 5 cm ranteesta, jäykästi LeftForeArm-luuhun.
_kasi = ARM.matrix_world @ ARM.data.bones[MX + "LeftHand"].head_local
_kv = ARM.data.bones[MX + "LeftForeArm"]
_akseli = (ARM.matrix_world.to_3x3() @ (_kv.tail_local - _kv.head_local)).normalized()
_keski = _kasi - _akseli * 0.05
RANNERENGAS = ASU.tee_rannerengas(_keski, _akseli, ASU.ranteen_sade(VARTALO, _keski, _akseli) + 0.0035)
viesti("Puukko %d ja rannerengas %d kolmiota" % (kolmioita(PUUKKO), kolmioita(RANNERENGAS)))

BVH_V, BM_V = bvh_objekti(VARTALO)

# ---------------------------------------------------------------- vaihe 2a: viitta

VIITTA_SARAKKEET = 17      # pystyrivejä (u)
VIITTA_RIVIT = 15          # vaakarivejä (v)
VIITTA_HELMA_Z = 0.50      # polvitaso
VIITTA_YLA_Z = 1.40


def viitta_piste(u, v):
    """Viitan muoto ennen työntöä: yläreuna kiertää olkapäiden yli, alaosa riippuu selän takana."""
    th = u * 1.62
    T = Vector((0.175 * math.sin(th), 0.02 + 0.125 * math.cos(th), 1.468 - 0.035 * math.sin(th) ** 2))
    z = VIITTA_YLA_Z - v * (VIITTA_YLA_Z - VIITTA_HELMA_Z)
    leveys = 0.19 + 0.19 * v
    H = Vector((u * leveys, 0.205 + 0.07 * v - 0.075 * u * u, z))
    # laskokset: syvenevät alaspäin
    H.y += (0.006 + 0.016 * v) * math.sin(u * 8.6 + 0.7)
    return T.lerp(H, smooth(0.0, 0.2, v))


def tee_viitta():
    me = bpy.data.meshes.new("viitta")
    bm = bmesh.new()
    uv_l = bm.loops.layers.uv.new("UVMap")
    fu = bm.verts.layers.float.new("u")
    fv = bm.verts.layers.float.new("v")
    rivit = []
    for j in range(VIITTA_RIVIT):
        v = j / (VIITTA_RIVIT - 1)
        rivi = []
        for i in range(VIITTA_SARAKKEET):
            u = -1 + 2 * i / (VIITTA_SARAKKEET - 1)
            p = viitta_piste(u, v)
            if j == VIITTA_RIVIT - 1:
                p.z += random.uniform(-0.035, 0.02)       # rispaantunut helma
            elif j == VIITTA_RIVIT - 2:
                p.z += random.uniform(-0.01, 0.008)
            vert = bm.verts.new(p)
            vert[fu] = u
            vert[fv] = v
            rivi.append(vert)
        rivit.append(rivi)
    for j in range(VIITTA_RIVIT - 1):
        for i in range(VIITTA_SARAKKEET - 1):
            # normaali ulospäin (pois vartalosta)
            f = bm.faces.new((rivit[j][i], rivit[j + 1][i], rivit[j + 1][i + 1], rivit[j][i + 1]))
            for lp in f.loops:
                lu = lp.vert[fu]
                lv = lp.vert[fv]
                lp[uv_l].uv = ((lu + 1) / 2, 1 - lv)
    bm.normal_update()
    # normaalit ulospäin: tarkista keskipisteestä
    keski = rivit[VIITTA_RIVIT // 2][VIITTA_SARAKKEET // 2]
    if keski.normal.y < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
    # työnnä ulos vartalosta ja silota (yläreuna jää olkapäille)
    naapurit = {vt: [e.other_vert(vt) for e in vt.link_edges] for vt in bm.verts}
    for kierros in range(8):
        for vt in bm.verts:
            vali = 0.012 + 0.02 * vt[fv]
            p, _ = tyonna_ulos(vt.co.copy(), BVH_V, vali)
            vt.co = p
        if kierros < 7:
            uudet = {}
            for vt in bm.verts:
                if vt[fv] < 0.01:
                    continue
                ka = sum((n.co for n in naapurit[vt]), Vector()) / len(naapurit[vt])
                uudet[vt] = vt.co.lerp(ka, 0.35 if vt[fv] < 0.95 else 0.15)
            for vt, p in uudet.items():
                # helman rosoisuus säilyy pystysuunnassa
                vt.co = Vector((p.x, p.y, vt.co.z if vt[fv] > 0.9 else p.z))
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new("viitta", me)
    bpy.context.scene.collection.objects.link(ob)
    for p in me.polygons:
        p.use_smooth = True
    return ob


VIITTA = tee_viitta()
viesti("Viitta: %d kolmiota" % kolmioita(VIITTA))


def viitta_ruutu(u, v):
    """Viitan nykyinen (työnnetty) pinta parametreista: bilineaarinen haku ruudukosta."""
    me = VIITTA.data
    fi = (u + 1) / 2 * (VIITTA_SARAKKEET - 1)
    fj = v * (VIITTA_RIVIT - 1)
    i0 = max(0, min(VIITTA_SARAKKEET - 2, int(fi)))
    j0 = max(0, min(VIITTA_RIVIT - 2, int(fj)))
    tu, tv = fi - i0, fj - j0

    def P(i, j):
        return VIITTA.matrix_world @ me.vertices[j * VIITTA_SARAKKEET + i].co
    a = P(i0, j0).lerp(P(i0 + 1, j0), tu)
    b = P(i0, j0 + 1).lerp(P(i0 + 1, j0 + 1), tu)
    return a.lerp(b, tv)


# ---------------------------------------------------------------- vaihe 2b: olkain

OLKAIN_SKAALA = 0.41
OLKAIN_AUKKO = Vector((-0.06, -0.21))   # kaula-aukon keskipiste Meshyn mallissa


def tee_olkain():
    ennen = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.abspath(L["olkain"]))
    uudet = [o for o in bpy.data.objects if o not in ennen]
    ob = [o for o in uudet if o.type == "MESH" and not o.name.startswith("Icosphere")][0]
    for o in uudet:
        if o != ob:
            bpy.data.objects.remove(o)
    ob.name = "olkain"
    ob.parent = None
    # karsi ensin (alkuperäisessä mittakaavassa)
    mod = ob.modifiers.new("_karsi", "DECIMATE")
    mod.decimate_type = "COLLAPSE"
    mod.ratio = 2600 / max(1, kolmioita(ob))
    with ohita(ob):
        bpy.ops.object.modifier_apply(modifier=mod.name)
    kaula_h, kaula_t = luu_m(MX + "Neck")
    s = OLKAIN_SKAALA
    t = Vector((kaula_h.x - OLKAIN_AUKKO.x * s, 0.012 - OLKAIN_AUKKO.y * s, 1.445 - 0.62 * s))
    ob.matrix_world = Matrix.Translation(t) @ Matrix.Scale(s, 4)
    with ohita(ob):
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return ob


OLKAIN = tee_olkain()
viesti("Olkain: %d kolmiota" % kolmioita(OLKAIN))

BVH_VIITTA, BM_VIITTA = bvh_objekti(VIITTA)


def sovita_olkain():
    me = OLKAIN.data
    siirretty = 0
    for kierros in range(3):
        for v in me.vertices:
            p = v.co.copy()
            p2, s1 = tyonna_ulos(p, BVH_V, 0.018)
            if p2.z < 1.42 and p2.y > 0.03:
                # selän puolella turkki on viitan päällä
                q, s2 = tyonna_ulos(p2, BVH_VIITTA, 0.012, suunta_vihje=Vector((0, 1, 0)))
                p2 = q
            if (p2 - p).length > 1e-6:
                siirretty += 1
            v.co = p2
    me.update()
    return siirretty


viesti("Olkain sovitettu (siirtoja %d)" % sovita_olkain())



def tee_solki():
    """Pyöreä pronssisolki oikean olkapään eteen (hahmon oikea = -X), turkin päälle."""
    bvh_o, _ = bvh_objekti(OLKAIN)
    paras = None
    for bvh in (bvh_o, BVH_V):
        hit = bvh.ray_cast(Vector((-0.115, -1.0, 1.415)), Vector((0, 1, 0)))
        if hit[0] is not None and (paras is None or hit[0].y < paras[0].y):
            paras = hit
    loc, nor = paras[0], paras[1]
    if nor.y > 0:
        nor = -nor
    bpy.ops.mesh.primitive_torus_add(major_radius=0.017, minor_radius=0.0042, major_segments=14, minor_segments=5)
    ob = bpy.context.active_object
    ob.name = "solki"
    # tappi renkaan poikki
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    tappi = bmesh.ops.create_cone(bm, cap_ends=True, segments=5, radius1=0.0022, radius2=0.0012, depth=0.046)
    rot = Matrix.Rotation(math.radians(80), 4, "Y")
    bmesh.ops.transform(bm, matrix=rot, verts=tappi["verts"])
    bm.to_mesh(ob.data)
    bm.free()
    # renkaan taso pinnan suuntaiseksi
    q = Vector((0, 0, 1)).rotation_difference(nor)
    ob.matrix_world = Matrix.Translation(loc + nor * 0.006) @ q.to_matrix().to_4x4()
    with ohita(ob):
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    for p in ob.data.polygons:
        p.use_smooth = True
    for uvl in list(ob.data.uv_layers):
        ob.data.uv_layers.remove(uvl)
    ob.data.uv_layers.new(name="UVMap")
    return ob


SOLKI = tee_solki()
viesti("Solki: %d kolmiota" % kolmioita(SOLKI))

if L["vaihe"] == "geometria":
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(L["blend"]))
    viesti("Tallennettu " + L["blend"])
    raise SystemExit(0)

# ---------------------------------------------------------------- vaihe 3: kasvot

# Silmäaukot mitattu ortokuvasta (lepoasento, Blenderin koordinaatit): keskipiste x, z,
# puoliväli leveys a ja korkeus b. "O" = hahmon oikea (-X), "V" = vasen (+X).
SILMAT = {
    "O": {"x": -0.0372, "z": 1.6523, "a": 0.0114, "b": 0.0049},
    "V": {"x": 0.0389, "z": 1.6521, "a": 0.0109, "b": 0.0052},
}
SILMA_R = 0.0125            # silmämunan säde
SILMA_UPOTUS = 0.0015       # silmämunan etupinta alkuperäisen pinnan takana
SUU_Z = 1.5785              # suun rako (ortokuvasta)
SUU_LEVEYS = 0.0185

import mathutils.interpolate as interp


class Pintahaku:
    """Alkuperäisen pinnan UV-haku edestä (x, z) → UV, jotta siirretyt kärjet osuvat samaan tekstuuriin."""

    def __init__(self, bm):
        self.bm = bm.copy()
        self.bm.faces.ensure_lookup_table()
        self.uv = self.bm.loops.layers.uv.active
        self.bvh = BVHTree.FromBMesh(self.bm)

    def uv_kohdassa(self, x, z, y_vihje):
        hit = self.bvh.ray_cast(Vector((x, y_vihje - 0.05, z)), Vector((0, 1, 0)), 0.1)
        if hit[0] is None:
            return None, None
        f = self.bm.faces[hit[2]]
        w = interp.poly_3d_calc([l.vert.co for l in f.loops], hit[0])
        uv = Vector((0, 0))
        for wi, l in zip(w, f.loops):
            uv += l[self.uv].uv * wi
        return uv, hit[0]


def ellipsietaisyys(p, s, kerroin=1.0):
    return math.hypot((p.x - s["x"]) / (s["a"] * kerroin), (p.z - s["z"]) / (s["b"] * kerroin))


def kasvot():
    me = VARTALO.data
    assert (VARTALO.matrix_world - Matrix.Identity(4)).to_3x3().median_scale < 1e-6 or True
    bm = bmesh.new()
    bm.from_mesh(me)
    uvl = bm.loops.layers.uv.active
    haku = Pintahaku(bm)
    bm.verts.ensure_lookup_table()
    tiedot = {}

    # --- silmät: tihennä, leikkaa aukko, sovita reuna silmämunaan
    for puoli, s in SILMAT.items():
        hit = haku.bvh.ray_cast(Vector((s["x"], -1.0, s["z"])), Vector((0, 1, 0)))
        y_pinta = hit[0].y
        keski = Vector((s["x"], y_pinta + SILMA_UPOTUS + SILMA_R, s["z"]))
        s["keski"] = keski
        alue = [f for f in bm.faces if f.calc_center_median().y < -0.05 and f.normal.y < 0.2
                and math.hypot(f.calc_center_median().x - s["x"], f.calc_center_median().z - s["z"]) < 2.1 * s["a"]]
        reunat = list({e for f in alue for e in f.edges})
        bmesh.ops.subdivide_edges(bm, edges=reunat, cuts=2, use_grid_fill=True)
        bm.faces.ensure_lookup_table()
        # pääpinta = silmän kohdalta edestä osuvan tahkon yhtenäinen alue; Meshyn irtopalat
        # (ripset ym. pikkukuoret) silmäaukon kohdalla poistetaan kokonaan
        lahella = [f for f in bm.faces if f.calc_center_median().y < -0.05
                   and ellipsietaisyys(f.calc_center_median(), s, 2.2 * s["a"] / s["b"]) < 1.0]
        bvh_l = BVHTree.FromBMesh(bm)
        osuma = bvh_l.ray_cast(Vector((s["x"], -1.0, s["z"] + s["b"] * 1.6)), Vector((0, 1, 0)))
        bm.faces.ensure_lookup_table()
        lahella_set = set(lahella)
        paa = set()
        pino = [bm.faces[osuma[2]]]
        while pino:
            f = pino.pop()
            if f in paa or f not in lahella_set:
                continue
            paa.add(f)
            for e in f.edges:
                pino.extend(e.link_faces)
        irto = [f for f in lahella if f not in paa and ellipsietaisyys(f.calc_center_median(), s, 1.6) < 1.0]
        bmesh.ops.delete(bm, geom=irto, context="FACES")
        poistettavat = [f for f in paa if f.is_valid and ellipsietaisyys(f.calc_center_median(), s) < 1.0]
        poistetut_v = {v for f in poistettavat for v in f.verts}
        bmesh.ops.delete(bm, geom=poistettavat, context="FACES_ONLY")
        # aukon reuna = poistettujen tahkojen kärjet, joihin jäi tahkoja; irralliset pois
        reuna = [v for v in poistetut_v if v.is_valid and v.link_faces]
        bmesh.ops.delete(bm, geom=[v for v in poistetut_v if v.is_valid and not v.link_faces], context="VERTS")
        uudet = {}
        for v in reuna:
            phi = math.atan2((v.co.z - s["z"]) / s["b"], (v.co.x - s["x"]) / s["a"])
            x = s["x"] + s["a"] * math.cos(phi)
            z = s["z"] + s["b"] * math.sin(phi)
            d2 = (x - keski.x) ** 2 + (z - keski.z) ** 2
            y = keski.y - math.sqrt(max(SILMA_R ** 2 - d2, 0)) - 0.0006
            uusi = Vector((x, y, z))
            # UV jokaiselle silmukalle oman tahkon kuvauksesta (toimii myös UV-saumoissa):
            # siirto tahkon tasossa → UV-muutos (Jacobian), lasketaan vanhoista paikoista.
            d = Vector((x, v.co.y, z)) - v.co
            uv_b, _ = haku.uv_kohdassa(x, z, y_pinta)
            luvut = []
            for l in v.link_loops:
                p0, p1, p2 = v.co, l.link_loop_next.vert.co, l.link_loop_prev.vert.co
                t0, t1, t2 = l[uvl].uv.copy(), l.link_loop_next[uvl].uv, l.link_loop_prev[uvl].uv
                e1, e2 = p1 - p0, p2 - p0
                a11, a12, a22 = e1.dot(e1), e1.dot(e2), e2.dot(e2)
                det = a11 * a22 - a12 * a12
                if abs(det) < 1e-14:
                    continue
                b1, b2 = e1.dot(d), e2.dot(d)
                ka = (b1 * a22 - b2 * a12) / det
                kb = (a11 * b2 - a12 * b1) / det
                ehdokkaat = [t0 + (t1 - t0) * ka + (t2 - t0) * kb]
                if uv_b is not None:
                    ehdokkaat.append(uv_b)
                # siirto on 1–2 mm, joten oikea UV on lähellä vanhaa: valitse lähin, hylkää karkurit
                paras = min(ehdokkaat, key=lambda c: (c - t0).length)
                if (paras - t0).length > 0.004:
                    paras = t0
                luvut.append((l, paras))
            uudet[v] = (uusi, luvut)
        for v, (uusi, luvut) in uudet.items():
            v.co = uusi
            for l, uv in luvut:
                l[uvl].uv = uv
        # seuraava kärkirengas puoliväliin (pehmeä kuoppa)
        reunajoukko = set(reuna)
        for v in list(reunajoukko):
            for e in v.link_edges:
                n = e.other_vert(v)
                if n in reunajoukko or n.is_boundary:
                    continue
                d = ellipsietaisyys(n.co, s)
                if d < 1.6:
                    d2 = (n.co.x - keski.x) ** 2 + (n.co.z - keski.z) ** 2
                    yy = keski.y - math.sqrt(max((SILMA_R + 0.0015) ** 2 - d2, 0))
                    if d2 < (SILMA_R + 0.0015) ** 2 and n.co.y > yy:
                        n.co.y = yy
        s["reuna_p"] = [v.co.copy() for v in reuna]
        tiedot[puoli] = {"reunakarkia": len(reuna), "silman_keski": tuple(round(c, 4) for c in keski)}

    # --- suu: leikkaa rako suun linjaan (vaakataso), erota ylähuuli ja alahuuli
    alue = [f for f in bm.faces if f.calc_center_median().y < -0.08 and abs(f.calc_center_median().x) < SUU_LEVEYS + 0.006
            and abs(f.calc_center_median().z - SUU_Z) < 0.012]
    geom = list({v for f in alue for v in f.verts}) + list({e for f in alue for e in f.edges}) + alue
    r = bmesh.ops.bisect_plane(bm, geom=geom, plane_co=(0, 0, SUU_Z), plane_no=(0, 0, 1))
    leikatut = [e for e in r["geom_cut"] if isinstance(e, bmesh.types.BMEdge)
                and abs((e.verts[0].co.x + e.verts[1].co.x) / 2) < SUU_LEVEYS and len(e.link_faces) == 2]
    bmesh.ops.split_edges(bm, edges=leikatut)
    bm.verts.ensure_lookup_table()
    bm.verts.index_update()
    for s in SILMAT.values():
        kd = kdtree.KDTree(len(bm.verts))
        for v in bm.verts:
            kd.insert(v.co, v.index)
        kd.balance()
        s["reuna"] = []
        for p in s.pop("reuna_p"):
            s["reuna"] += [i for (_, i, d) in kd.find_range(p, 1e-6)]
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    me.update()
    tiedot["suu_rako_reunoja"] = len(leikatut)
    return tiedot


KASVOT = kasvot()
viesti("Kasvot: %s" % KASVOT)
BVH_V, BM_V = bvh_objekti(VARTALO)


def tee_silmamuna(puoli, s):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=SILMA_R)
    ob = bpy.context.active_object
    ob.name = "silma_" + puoli
    for uvl in list(ob.data.uv_layers):
        ob.data.uv_layers.remove(uvl)
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    # navat eteen (-Y): iiris navan ympärille
    bmesh.ops.rotate(bm, verts=bm.verts[:], cent=(0, 0, 0), matrix=Matrix.Rotation(math.radians(-90), 3, "X"))
    # takaosa ei näy koskaan
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_center_median().y > SILMA_R * 0.35], context="FACES")
    uvl = bm.loops.layers.uv.new("UVMap")
    for f in bm.faces:
        for l in f.loops:
            c = l.vert.co
            l[uvl].uv = (0.5 + 0.5 * c.x / SILMA_R, 0.5 + 0.5 * c.z / SILMA_R)
    bm.to_mesh(ob.data)
    bm.free()
    for p in ob.data.polygons:
        p.use_smooth = True
    ob.location = s["keski"]
    with ohita(ob):
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return ob


SILMAMUNAT = {p: tee_silmamuna(p, s) for p, s in SILMAT.items()}


def tee_suuontelo():
    """Tumma suuontelo raon taakse (näkyy vain, kun suu aukeaa)."""
    hit = BVH_V.ray_cast(Vector((0, -1, SUU_Z)), Vector((0, 1, 0)))
    y0 = hit[0].y + 0.004
    me = bpy.data.meshes.new("suu")
    bm = bmesh.new()
    vs = []
    for i in range(7):
        t = -1 + 2 * i / 6
        x = t * (SUU_LEVEYS + 0.004)
        y = y0 + 0.006 * t * t
        vs.append((bm.verts.new((x, y, SUU_Z + 0.006)), bm.verts.new((x, y + 0.004, SUU_Z - 0.016))))
    for i in range(6):
        bm.faces.new((vs[i][0], vs[i + 1][0], vs[i + 1][1], vs[i][1]))
    uvl = bm.loops.layers.uv.new("UVMap")
    for f in bm.faces:
        for l in f.loops:
            l[uvl].uv = (0.5 + l.vert.co.x * 10, 0.5 + (l.vert.co.z - SUU_Z) * 10)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new("suuontelo", me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


SUUONTELO = tee_suuontelo()


def muotoavaimet():
    me = VARTALO.data
    VARTALO.shape_key_add(name="Basis", from_mix=False)
    kiinni = VARTALO.shape_key_add(name="silmat_kiinni", from_mix=False)
    auki = VARTALO.shape_key_add(name="suu_auki", from_mix=False)
    kiinni.value = 0.0
    auki.value = 0.0
    perus = [v.co.copy() for v in me.vertices]

    # --- räpäytys: yläluomi alas, alaluomi hieman ylös; luomen iho seuraa
    for puoli, s in SILMAT.items():
        keski = s["keski"]
        reuna = set(s["reuna"])

        def sulku_z(x):
            t = max(0.0, 1 - ((x - s["x"]) / s["a"]) ** 2)
            return s["z"] - 0.3 * s["b"] * math.sqrt(t)

        def pinnalle(x, z, lisa):
            d2 = (x - keski.x) ** 2 + (z - keski.z) ** 2
            return keski.y - math.sqrt(max((SILMA_R + lisa) ** 2 - d2, 0))

        for i, p in enumerate(perus):
            if p.y > -0.05:
                continue
            d = ellipsietaisyys(p, s)
            if d > 2.4 or abs(p.x - s["x"]) > 1.35 * s["a"]:
                continue
            ylempi = p.z >= s["z"] - 0.3 * s["b"] * 0.999
            if i in reuna:
                uz = sulku_z(p.x)
                kiinni.data[i].co = Vector((p.x, min(p.y, pinnalle(p.x, uz, 0.0006)), uz))
                continue
            # luomen iho: siirtyy reunan mukana, vaimenee etäisyyden mukaan
            if ylempi:
                reuna_z = s["z"] + s["b"] * math.sqrt(max(0.0, 1 - ((p.x - s["x"]) / s["a"]) ** 2))
                siirto = sulku_z(p.x) - reuna_z
                k = 1.0 - smooth(1.0, 2.3, d)
            else:
                reuna_z = s["z"] - s["b"] * math.sqrt(max(0.0, 1 - ((p.x - s["x"]) / s["a"]) ** 2))
                siirto = sulku_z(p.x) - reuna_z
                k = 0.5 * (1.0 - smooth(1.0, 1.8, d))
            if k <= 0:
                continue
            uz = p.z + siirto * k
            uy = p.y
            # pysy silmämunan ulkopuolella
            raja = pinnalle(p.x, uz, 0.0009)
            if (p.x - keski.x) ** 2 + (uz - keski.z) ** 2 < (SILMA_R + 0.0009) ** 2:
                uy = min(uy, raja)
            kiinni.data[i].co = Vector((p.x, uy, uz))

    # --- suu auki: leuka kiertyy saranan ympäri, parta venyy
    sarana = Vector((0, 0.0, 1.622))
    kulma = math.radians(11)
    rot = Matrix.Rotation(kulma, 3, "X")   # leuka alas ja hieman taakse
    for i, p in enumerate(perus):
        if p.y > 0.0 or abs(p.x) > 0.085 or p.z > SUU_Z + 0.004 or p.z < 1.38:
            continue
        v = me.vertices[i]
        # raon alapuoliset kärjet: tahkojen keskipisteet linjan alla
        w = 1.0 - smooth(SUU_Z - 0.002, SUU_Z + 0.004, p.z)
        w *= 1.0 - smooth(0.05, 0.085, abs(p.x))
        w *= 1.0 - smooth(-0.04, 0.0, p.y)
        w *= 1.0 - 0.75 * smooth(1.53, 1.42, p.z)     # pitkä parta liikkuu vähemmän
        if w <= 0:
            continue
        uusi = sarana + rot @ (p - sarana)
        auki.data[i].co = p.lerp(uusi, w)
    # raon yläreunan kärjet eivät liiku: korjaa ne, joiden kaikki tahkot ovat linjan yläpuolella
    for pol in me.polygons:
        if pol.center.z > SUU_Z + 0.0003 and abs(pol.center.x) < SUU_LEVEYS + 0.003 and pol.center.y < -0.08:
            for vi in pol.vertices:
                if abs(perus[vi].z - SUU_Z) < 0.0004:
                    auki.data[vi].co = perus[vi]
    return ["silmat_kiinni", "suu_auki"]


viesti("Muotoavaimet: %s" % muotoavaimet())

if L["vaihe"] == "kasvot":
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(L["blend"]))
    viesti("Tallennettu " + L["blend"])
    raise SystemExit(0)

# ---------------------------------------------------------------- vaihe 4: luut ja painot

BL = lambda p: [round(p.x, 5), round(p.z, 5), round(-p.y, 5)]   # Blender → glTF (Y ylös, +Z eteen)


def lisaa_luut(maaritykset):
    """maaritykset: [(nimi, vanhempi, pää, häntä)] maailmakoordinaateissa (Armature-juuri = identiteetti)."""
    bpy.context.view_layer.objects.active = ARM
    for o in bpy.context.selected_objects:
        o.select_set(False)
    ARM.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    eb = ARM.data.edit_bones
    inv = ARM.matrix_world.inverted()
    for nimi, vanhempi, paa, hanta in maaritykset:
        b = eb.new(nimi)
        b.head = inv @ paa
        b.tail = inv @ hanta
        b.roll = 0.0
        b.parent = eb[vanhempi]
        b.use_connect = False
        b.use_deform = True
    bpy.ops.object.mode_set(mode="OBJECT")


KETJUT = []          # jousiluuketjut JSONiin
LUUT = []            # lisättävät luut


def ketju(nimi, vanhempi, pisteet, asetukset, tormaajat):
    luut = []
    for k in range(len(pisteet) - 1):
        ln = "jousi_%s_%d" % (nimi, k + 1)
        LUUT.append((ln, vanhempi if k == 0 else luut[-1], pisteet[k], pisteet[k + 1]))
        luut.append(ln)
    # hanta = viimeisen luun kärki (glTF-mallikoordinaatit): lehtiluulla ei ole lasta, josta pituus selviäisi
    d = {"nimi": nimi, "luut": luut, "hanta": BL(pisteet[-1]), "tormaajat": tormaajat, "_pisteet": [BL(p) for p in pisteet]}
    d.update(asetukset)
    KETJUT.append(d)
    return luut


# --- viitta: 5 pystyketjua × 4 luuta, juuri Spine2
VIITTA_U = [-0.85, -0.42, 0.0, 0.42, 0.85]
VIITTA_V = [0.14, 0.36, 0.57, 0.78, 1.0]
VIITTA_ASET = {"jaykkyys": 0.55, "painovoima": 0.6, "vaimennus": 0.4, "sade": 0.035, "maksimikulma": 100, "seuranta": 0.6}
# helma_taka_*: takahelman jousiluiden kapselit, jotta jalan mukana taaksepäin heilahtava helma ei puhkaise viittaa
VIITTA_TORM = ["selka_ala", "selka_yla", "lantio", "reisi_V", "reisi_O", "saari_V", "saari_O",
               "helma_taka_V_1", "helma_taka_V_2", "helma_taka_O_1", "helma_taka_O_2"]
VIITTA_LUUT = []
for s_i, u in enumerate(VIITTA_U):
    pist = [viitta_ruutu(u, v) for v in VIITTA_V]
    # luut hieman kankaan sisäpuolelle (keskilinjaan), jotta törmäyspallot pitävät kankaan ulkona
    VIITTA_LUUT.append(ketju("viitta_%d" % (s_i + 1), MX + "Spine2", pist, VIITTA_ASET, VIITTA_TORM))

# --- helma: 6 ketjua × 2 luuta, juuri Hips
HELMA_KULMAT = {"etu_V": 35, "etu_O": -35, "sivu_V": 95, "sivu_O": -95, "taka_V": 150, "taka_O": -150}
HELMA_Z = [0.90, 0.78, 0.665]
HELMA_ASET = {"jaykkyys": 1.3, "painovoima": 0.12, "vaimennus": 0.5, "sade": 0.035, "maksimikulma": 70, "seuranta": 0.8}
HELMA_TORM = ["reisi_V", "reisi_O"]
HELMA_KESKI = Vector((0.0, 0.012))


def helma_pinta(kulma_ast, z):
    """Hameen ulkopinta kulmassa (0 = edessä -Y, + = hahmon vasen +X)."""
    a = math.radians(kulma_ast)
    suunta = Vector((math.sin(a), -math.cos(a), 0))
    alku = Vector((HELMA_KESKI.x, HELMA_KESKI.y, z)) + suunta * 0.6
    hit = BVH_V.ray_cast(alku, -suunta, 0.6)
    return hit[0] if hit[0] is not None else Vector((HELMA_KESKI.x, HELMA_KESKI.y, z)) + suunta * 0.25


HELMA_LUUT = {}
HELMA_PISTEET = {}
for nimi, kulma in HELMA_KULMAT.items():
    pist = [helma_pinta(kulma, z) - Vector((math.sin(math.radians(kulma)), -math.cos(math.radians(kulma)), 0)) * 0.02 for z in HELMA_Z]
    HELMA_PISTEET[nimi] = pist
    HELMA_LUUT[nimi] = ketju("helma_" + nimi, MX + "Hips", pist, HELMA_ASET, HELMA_TORM)

# --- palmikko (3 luuta) ja parta (2 luuta), juuri Head
PALMIKKO_P = [Vector((0, 0.125, 1.645)), Vector((0, 0.14, 1.585)), Vector((0, 0.155, 1.525)), Vector((0, 0.172, 1.465))]
PALMIKKO_LUUT = ketju("palmikko", MX + "Head", PALMIKKO_P,
                      {"jaykkyys": 0.8, "painovoima": 0.3, "vaimennus": 0.45, "sade": 0.02, "maksimikulma": 110, "seuranta": 0.6}, ["paa", "niska", "selka_yla"])
PARTA_P = [Vector((0, -0.115, 1.545)), Vector((0, -0.14, 1.45)), Vector((0, -0.163, 1.35))]
PARTA_LUUT = ketju("parta", MX + "Head", PARTA_P,
                   {"jaykkyys": 3.0, "painovoima": 0.1, "vaimennus": 0.6, "sade": 0.025, "maksimikulma": 12, "seuranta": 0.9}, ["rinta"])

# --- olkaimen etummainen sudenpää (hahmon vasen olka): 2 luuta, juuri Spine2
_olk = [OLKAIN.matrix_world @ v.co for v in OLKAIN.data.vertices]
_paa = [p for p in _olk if p.x > 0.02 and p.y < -0.06 and p.z < 1.42]
_ylin = max(p.z for p in _paa)
_alin = min(p.z for p in _paa)


def _keski(z0, z1):
    q = [p for p in _paa if z0 <= p.z <= z1] or _paa
    k = sum(q, Vector()) / len(q)
    return k


SUSI_Z = [_ylin - 0.01, lerp(_ylin, _alin, 0.5), _alin + 0.01]
SUSI_P = [_keski(z - 0.03, z + 0.03) for z in SUSI_Z]
SUSI_P = [Vector((p.x, p.y + 0.01, p.z)) for p in SUSI_P]
SUSI_LUUT = ketju("olkain_susi", MX + "Spine2", SUSI_P,
                  {"jaykkyys": 1.1, "painovoima": 0.35, "vaimennus": 0.5, "sade": 0.045, "maksimikulma": 70, "seuranta": 0.8}, ["rinta"])
viesti("Sudenpää z %.3f…%.3f (%d kärkeä)" % (_alin, _ylin, len(_paa)))

# --- silmäluut
SILMA_LUUT = {}
for puoli, s in SILMAT.items():
    k = s["keski"]
    LUUT.append(("silma_" + puoli, MX + "Head", k, k + Vector((0, -0.02, 0))))
    SILMA_LUUT[puoli] = "silma_" + puoli

lisaa_luut(LUUT)
viesti("Luita lisätty %d (jousiluita %d, ketjuja %d)" % (len(LUUT), sum(len(k["luut"]) for k in KETJUT), len(KETJUT)))

# --- törmääjät (mallin koordinaatit, glTF Y ylös); ratkaisija muuttaa ne luun omiin koordinaatteihin
def _lp(n):
    return luu_m(MX + n)


TORMAAJAT = [
    {"nimi": "lantio", "luu": MX + "Hips", "tyyppi": "pallo", "keski": BL(Vector((0, 0.03, 0.90))), "sade": 0.19},
    {"nimi": "selka_ala", "luu": MX + "Spine1", "tyyppi": "pallo", "keski": BL(Vector((0, 0.03, 1.20))), "sade": 0.17},
    {"nimi": "selka_yla", "luu": MX + "Spine2", "tyyppi": "pallo", "keski": BL(Vector((0, 0.03, 1.36))), "sade": 0.17},
    {"nimi": "rinta", "luu": MX + "Spine2", "tyyppi": "pallo", "keski": BL(Vector((0, 0.01, 1.36))), "sade": 0.135},
    {"nimi": "niska", "luu": MX + "Neck", "tyyppi": "pallo", "keski": BL(Vector((0, 0.01, 1.50))), "sade": 0.075},
    {"nimi": "paa", "luu": MX + "Head", "tyyppi": "pallo", "keski": BL(Vector((0, 0.0, 1.66))), "sade": 0.105},
]
for puoli, luu in (("V", "Left"), ("O", "Right")):
    h1, _ = _lp(luu + "UpLeg")
    h2, _ = _lp(luu + "Leg")
    h3, _ = _lp(luu + "Foot")
    TORMAAJAT.append({"nimi": "reisi_" + puoli, "luu": MX + luu + "UpLeg", "tyyppi": "kapseli",
                      "keski": BL(h1 + Vector((0, 0, -0.04))), "loppu": BL(h2), "sade": 0.095})
    TORMAAJAT.append({"nimi": "saari_" + puoli, "luu": MX + luu + "Leg", "tyyppi": "kapseli",
                      "keski": BL(h2), "loppu": BL(h3), "sade": 0.07})
# takahelma: kapseli kummankin jousiluun matkalle; luut ovat 2 cm pinnan sisällä, säde 2 cm → pinta = helman pinta
for puoli in ("V", "O"):
    pist = HELMA_PISTEET["taka_" + puoli]
    for i in range(2):
        TORMAAJAT.append({"nimi": "helma_taka_%s_%d" % (puoli, i + 1), "luu": "jousi_helma_taka_%s_%d" % (puoli, i + 1),
                          "tyyppi": "kapseli", "keski": BL(pist[i]), "loppu": BL(pist[i + 1]), "sade": 0.02})


# --- painot
def painot_sanakirjaksi(o, i):
    return {o.vertex_groups[g.group].name: g.weight for g in o.data.vertices[i].groups if g.weight > 0}


def aseta_painot(o, i, painot):
    # säilytä 4 suurinta ja normalisoi
    parhaat = sorted(painot.items(), key=lambda kv: -kv[1])[:4]
    summa = sum(w for _, w in parhaat) or 1.0
    # ryhmät ensin listaksi: remove() muuttaa v.groups-kokoelmaa, ja suora iterointi ohittaisi joka toisen
    for gi in [g.group for g in o.data.vertices[i].groups]:
        o.vertex_groups[gi].remove([i])
    for n, w in parhaat:
        if w / summa < 1e-4:
            continue
        vg = o.vertex_groups.get(n) or o.vertex_groups.new(name=n)
        vg.add([i], w / summa, "REPLACE")


def ketjupainot(luut, s, juuri):
    """Pituussuuntainen paino: s = 0 ketjun alussa, 1 lopussa. Palauttaa {luu: paino}."""
    n = len(luut)
    f = s * n - 0.5                      # luun keskikohdat ovat 0..n-1
    if f <= 0:
        t = max(0.0, f + 0.5) * 2        # alku: juuresta ensimmäiseen luuhun
        return {juuri: 1 - min(1, t), luut[0]: min(1, t)} if t < 1 else {luut[0]: 1.0}
    i0 = min(n - 1, int(f))
    t = f - i0
    if i0 >= n - 1:
        return {luut[-1]: 1.0}
    return {luut[i0]: 1 - t, luut[i0 + 1]: t}


def lisaa(d, n, w):
    if w > 0:
        d[n] = d.get(n, 0.0) + w


def viitta_painot_uv(u, v):
    """Viitan kärjen painot parametreista (u, v)."""
    d = {}
    yla = 1.0 - smooth(VIITTA_V[0] - 0.08, VIITTA_V[0] + 0.02, v)      # yläosa jäykästi vartaloon
    if yla > 0:
        olka = smooth(0.5, 0.95, abs(u))
        lisaa(d, MX + "Spine2", yla * (1 - 0.5 * olka))
        lisaa(d, MX + ("LeftShoulder" if u > 0 else "RightShoulder"), yla * 0.5 * olka)
    if yla < 1:
        # sarakkeiden välinen sekoitus
        j = 0
        while j < len(VIITTA_U) - 2 and u > VIITTA_U[j + 1]:
            j += 1
        tu = max(0.0, min(1.0, (u - VIITTA_U[j]) / (VIITTA_U[j + 1] - VIITTA_U[j])))
        sv = max(0.0, (v - VIITTA_V[0]) / (VIITTA_V[-1] - VIITTA_V[0]))
        for sarake, wu in ((j, 1 - tu), (j + 1, tu)):
            for n, w in ketjupainot(VIITTA_LUUT[sarake], sv, MX + "Spine2").items():
                lisaa(d, n, (1 - yla) * wu * w)
    return d


def painota():
    # viitta
    VIITTA.parent = ARM
    am = VIITTA.modifiers.new("Armature", "ARMATURE")
    am.object = ARM
    for i in range(len(VIITTA.data.vertices)):
        jj, ii = divmod(i, VIITTA_SARAKKEET)
        u = -1 + 2 * ii / (VIITTA_SARAKKEET - 1)
        v = jj / (VIITTA_RIVIT - 1)
        aseta_painot(VIITTA, i, viitta_painot_uv(u, v))

    # olkain: lähimmän vartalokärjen painot (vain ylävartalon luut), selkäosa seuraa viittaa, sudenpää omaan ketjuun
    sallitut = {MX + n for n in ("Spine1", "Spine2", "Neck", "LeftShoulder", "RightShoulder", "LeftArm", "RightArm")}
    kd = kdtree.KDTree(len(VARTALO.data.vertices))
    for v in VARTALO.data.vertices:
        kd.insert(VARTALO.matrix_world @ v.co, v.index)
    kd.balance()
    kd_v = kdtree.KDTree(len(VIITTA.data.vertices))
    for v in VIITTA.data.vertices:
        kd_v.insert(VIITTA.matrix_world @ v.co, v.index)
    kd_v.balance()
    OLKAIN.parent = ARM
    am = OLKAIN.modifiers.new("Armature", "ARMATURE")
    am.object = ARM
    for v in OLKAIN.data.vertices:
        p = OLKAIN.matrix_world @ v.co
        d = {}
        for (_, idx, dist) in kd.find_n(p, 6):
            for n, w in painot_sanakirjaksi(VARTALO, idx).items():
                if n in sallitut:
                    lisaa(d, n, w * (0.5 if n.endswith("Arm") else 1.0) / (dist + 0.01))
        if not d:
            d = {MX + "Spine2": 1.0}
        summa = sum(d.values())
        d = {n: w / summa for n, w in d.items()}
        # selän riippuva osa viitan mukana
        selka = smooth(1.36, 1.20, p.z) * smooth(0.02, 0.10, p.y)
        if selka > 0:
            _, vi, _ = kd_v.find(p)
            jj, ii = divmod(vi, VIITTA_SARAKKEET)
            dv = viitta_painot_uv(-1 + 2 * ii / (VIITTA_SARAKKEET - 1), jj / (VIITTA_RIVIT - 1))
            d = {n: w * (1 - selka) for n, w in d.items()}
            for n, w in dv.items():
                lisaa(d, n, w * selka)
        # etummainen sudenpää
        if p.x > 0.0 and p.y < -0.04 and p.z < _ylin + 0.02:
            ws = smooth(_ylin + 0.02, _ylin - 0.04, p.z) * smooth(0.0, 0.03, p.x) * smooth(-0.04, -0.07, p.y)
            if ws > 0:
                s = (SUSI_P[0].z - p.z) / max(1e-3, SUSI_P[0].z - SUSI_P[-1].z)
                d = {n: w * (1 - ws) for n, w in d.items()}
                for n, w in ketjupainot(SUSI_LUUT, max(0.0, min(1.0, s)), MX + "Spine2").items():
                    lisaa(d, n, w * ws)
        aseta_painot(OLKAIN, v.index, d)

    # solki
    SOLKI.parent = ARM
    am = SOLKI.modifiers.new("Armature", "ARMATURE")
    am.object = ARM
    for v in SOLKI.data.vertices:
        aseta_painot(SOLKI, v.index, {MX + "Spine2": 0.6, MX + "RightShoulder": 0.4})
    # silmät ja suuontelo
    for puoli, ob in SILMAMUNAT.items():
        ob.parent = ARM
        am = ob.modifiers.new("Armature", "ARMATURE")
        am.object = ARM
        for v in ob.data.vertices:
            aseta_painot(ob, v.index, {SILMA_LUUT[puoli]: 1.0})
    SUUONTELO.parent = ARM
    am = SUUONTELO.modifiers.new("Armature", "ARMATURE")
    am.object = ARM
    for v in SUUONTELO.data.vertices:
        aseta_painot(SUUONTELO, v.index, {MX + "Head": 1.0})

    # vartalo: helma, palmikko, parta
    laskuri = {"helma": 0, "palmikko": 0, "parta": 0, "kasvot": 0}
    # jäykät asusteet (laukku, tuppi) eivät heilu helman mukana: helma niiden alla jäykempi
    jaykat = [VARTALO.matrix_world @ v.co for o in (LAUKKU, TUPPI) for v in o.data.vertices]
    kd_j = kdtree.KDTree(len(jaykat))
    for i, q in enumerate(jaykat):
        kd_j.insert(q, i)
    kd_j.balance()
    helma_kulmat = sorted(HELMA_KULMAT.items(), key=lambda kv: kv[1])
    for v in VARTALO.data.vertices:
        p = VARTALO.matrix_world @ v.co
        d0 = painot_sanakirjaksi(VARTALO, v.index)
        # Kasvot jäykästi päähän: Meshyn painot vuotavat huuliin ja silmäkuoppiin kaulasta ja olasta
        # (Neck ≤ 0,19, Spine2 ≤ 0,12), jolloin suuontelo ja silmämunat (100 % pää) pilkistävät läpi.
        if p.y < -0.02 and p.z > 1.50:
            f = smooth(1.50, 1.56, p.z)
            if f > 0 and any(n != MX + "Head" for n in d0):
                d0 = {n: w * (1 - f) for n, w in d0.items()}
                lisaa(d0, MX + "Head", f)
                aseta_painot(VARTALO, v.index, d0)
                laskuri["kasvot"] += 1
        lisat = None
        jousi = 0.0
        # helma: hameen kuori vyön alla. Roikkuvat kädet ja sormet (x ≈ ±0,6, z 0,84–0,93) ovat
        # samalla korkeudella: ilman tätä ehtoa sormenpäät saivat ~20 % helman jousiluista ja niiden
        # oma sormipaino putosi neljän suurimman ulkopuolelle → nyrkissä pitkät piikit kohti lantiota.
        kasivarsi = sum(w for n, w in d0.items() if "Arm" in n or "Hand" in n)
        if 0.62 < p.z < 0.93 and kasivarsi < 0.01 and math.hypot(p.x, p.y) < 0.40:
            r = math.hypot(p.x - HELMA_KESKI.x, p.y - HELMA_KESKI.y)
            kulma = math.degrees(math.atan2(p.x - HELMA_KESKI.x, -(p.y - HELMA_KESKI.y)))
            ulko = (helma_pinta(kulma, max(0.67, min(0.92, p.z))) - Vector((HELMA_KESKI.x, HELMA_KESKI.y, p.z))).length
            if r > ulko * 0.78:
                # pehmeä raja sisäänpäin: kova raja repisi pinnan, kun helma heilahtaa
                jousi = 0.85 * smooth(0.90, 0.72, p.z) * smooth(0.78, 0.88, r / ulko)
                jousi *= 0.25 + 0.75 * smooth(0.015, 0.08, kd_j.find(p)[2])
                if jousi > 0:
                    # kaksi lähintä ketjua kulman mukaan
                    ks = helma_kulmat + [(helma_kulmat[0][0], helma_kulmat[0][1] + 360)]
                    kk = kulma if kulma >= ks[0][1] else kulma + 360
                    for a in range(len(ks) - 1):
                        if ks[a][1] <= kk <= ks[a + 1][1]:
                            t = (kk - ks[a][1]) / (ks[a + 1][1] - ks[a][1])
                            break
                    else:
                        a, t = 0, 0.0
                    sz = (HELMA_Z[0] - p.z) / (HELMA_Z[0] - HELMA_Z[-1])
                    lisat = {}
                    for nimi, wk in ((ks[a][0], 1 - t), (ks[a + 1][0], t)):
                        for n, w in ketjupainot(HELMA_LUUT[nimi], max(0.0, min(1.0, sz)), MX + "Hips").items():
                            lisaa(lisat, n, wk * w)
                    laskuri["helma"] += 1
        # palmikko: pään takana, irti niskasta
        elif 1.45 < p.z < 1.67 and p.y > 0.095 and abs(p.x) < 0.05 and (p.z > 1.47 or abs(p.x) < 0.02):
            jousi = 0.95 * smooth(1.655, 1.60, p.z) * smooth(0.095, 0.115, p.y) * (1 - smooth(0.03, 0.05, abs(p.x)))
            s = (PALMIKKO_P[0].z - p.z) / (PALMIKKO_P[0].z - PALMIKKO_P[-1].z)
            lisat = ketjupainot(PALMIKKO_LUUT, max(0.0, min(1.0, s)), MX + "Head")
            laskuri["palmikko"] += 1
        # parta: rinnan edessä
        elif 1.32 < p.z < 1.535 and abs(p.x) < 0.07 and p.y < -0.045 - (1.52 - p.z) * 0.55:
            # pehmeä raja rintaa kohti (syvyys) ja sivuille: parta ja rinta jakavat reunan
            raja = -0.045 - (1.52 - p.z) * 0.55
            jousi = (0.6 * smooth(1.53, 1.44, p.z) * (1 - smooth(0.04, 0.07, abs(p.x)))
                     * smooth(raja, raja - 0.03, p.y))
            s = (PARTA_P[0].z - p.z) / (PARTA_P[0].z - PARTA_P[-1].z)
            lisat = ketjupainot(PARTA_LUUT, max(0.0, min(1.0, s)), MX + "Head")
            laskuri["parta"] += 1
        if lisat and jousi > 0:
            d = {n: w * (1 - jousi) for n, w in d0.items()}
            for n, w in lisat.items():
                lisaa(d, n, w * jousi)
            aseta_painot(VARTALO, v.index, d)
    return laskuri


viesti("Painotettu: %s" % painota())


def painot_lahimmasta(ob):
    """Vyö ja solki seuraavat vartaloa täsmälleen: kärki saa alla olevan vartalokärjen painot
    (myös helman jousiluut roikkuvaan hihnanpäähän)."""
    kd = kdtree.KDTree(len(VARTALO.data.vertices))
    for v in VARTALO.data.vertices:
        kd.insert(VARTALO.matrix_world @ v.co, v.index)
    kd.balance()
    ob.vertex_groups.clear()
    for v in ob.data.vertices:
        d = {}
        for (_, idx, dist) in kd.find_n(ob.matrix_world @ v.co, 3):
            for n, w in painot_sanakirjaksi(VARTALO, idx).items():
                lisaa(d, n, w / (dist + 0.002))
        aseta_painot(ob, v.index, d)
    ob.parent = ARM
    am = ob.modifiers.new("Armature", "ARMATURE")
    am.object = ARM


painot_lahimmasta(VYO)
painot_lahimmasta(VYON_SOLKI)

def sovita_sateet():
    """Lepoasennossa yksikään nivel ei saa olla törmääjän sisällä, muuten jousi on jatkuvasti
    työnnettynä (vino lepoasento, nykiminen). Pienennetään ketjun sädettä; jos se ei riitä
    (vähintään 5 mm), törmääjä jätetään ketjulta pois."""
    tt = {t["nimi"]: t for t in TORMAAJAT}

    def etaisyys(p, t):
        a = Vector(t["keski"])
        if t["tyyppi"] == "kapseli":
            b = Vector(t["loppu"])
            ab = b - a
            k = max(0.0, min(1.0, (Vector(p) - a).dot(ab) / max(ab.length_squared, 1e-12)))
            a = a + ab * k
        return (Vector(p) - a).length - t["sade"]

    muutokset = []
    for k in KETJUT:
        pisteet = k.pop("_pisteet")[1:]           # nivelten kärjet (ensimmäinen piste on kiinni vanhemmassa)
        pidetyt = []
        for n in k["tormaajat"]:
            vali = min(etaisyys(p, tt[n]) for p in pisteet) - 0.004
            if vali < 0.005:
                muutokset.append("%s: pois %s (väli %.3f)" % (k["nimi"], n, vali + 0.004))
                continue
            if vali < k["sade"]:
                muutokset.append("%s: säde %.3f→%.3f (%s)" % (k["nimi"], k["sade"], vali, n))
                k["sade"] = round(vali, 4)
            pidetyt.append(n)
        k["tormaajat"] = pidetyt
    viesti("Törmäyssäteet sovitettu: " + ("; ".join(muutokset) or "ei muutoksia"))


sovita_sateet()

JOUSIASETUS = {
    "versio": 1,
    "malli": "viikinki-v2",
    "selite": "Jousiluut (VRM-springbone-tyyli). Koordinaatit mallin lepoasennossa (glTF, Y ylös, +Z eteen, metrit). "
              "jaykkyys = paluu lepoasentoon, painovoima = veto alas (VRM-yksiköt suhteutettuna 25 cm luuhun), "
              "vaimennus 0..1 (drag), sade = nivelen törmäyssäde (m), maksimikulma = suurin kulma lepoasennosta (°), "
              "seuranta 0..1 = osuus juuriluun siirtymästä, joka kulkee kärkien mukana (pienempi = liehuu enemmän).",
    "askel": 1 / 60,
    "ketjut": KETJUT,
    "tormaajat": TORMAAJAT,
    "silmat": {"V": "silma_V", "O": "silma_O"},
    "muotoavaimet": ["silmat_kiinni", "suu_auki"],
}

if L["vaihe"] == "luut":
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(L["blend"]))
    viesti("Tallennettu " + L["blend"])
    raise SystemExit(0)

# ---------------------------------------------------------------- vaihe 5: atlas ja leivonta

OSAT = [VARTALO, OLKAIN, VIITTA, SOLKI, SILMAMUNAT["O"], SILMAMUNAT["V"], SUUONTELO,
        LAUKKU, TUPPI, VYO, VYON_SOLKI, PUUKKO, RANNERENGAS]
# Leivonnan jälkeen nämä erotetaan omiksi verkoikseen (sama materiaali ja atlas).
ASUSTEET = {
    "asuste_olkain": {"osa": OLKAIN, "tyyppi": "skinnattu", "luu": MX + "Spine2"},
    "asuste_viittasolki": {"osa": SOLKI, "tyyppi": "skinnattu", "luu": MX + "Spine2"},
    "asuste_vyo": {"osa": VYO, "tyyppi": "skinnattu", "luu": MX + "Hips"},
    "asuste_solki": {"osa": VYON_SOLKI, "tyyppi": "skinnattu", "luu": MX + "Hips"},
    "asuste_laukku": {"osa": LAUKKU, "tyyppi": "jaykka", "luu": MX + "Hips"},
    "asuste_tuppi": {"osa": TUPPI, "tyyppi": "jaykka", "luu": MX + "Hips"},
    "asuste_puukko": {"osa": PUUKKO, "tyyppi": "jaykka", "luu": MX + "Hips", "kiinnitys": "kiinnitys_puukko_tuppi"},
    "asuste_rannerengas": {"osa": RANNERENGAS, "tyyppi": "jaykka", "luu": MX + "LeftForeArm"},
}
for _t in ASUSTEET.values():      # indeksi talteen nyt: liitoksen jälkeen objektiviitteet ovat kuolleita
    _t["indeksi"] = OSAT.index(_t.pop("osa"))
ATLAS = "atlas"


def valitse(objektit, aktiivinen):
    if bpy.context.object and bpy.context.object.mode != "OBJECT":
        bpy.ops.object.mode_set(mode="OBJECT")
    for o in bpy.context.view_layer.objects:
        o.select_set(o in objektit)
    bpy.context.view_layer.objects.active = aktiivinen


def saaret(bm, uvl):
    """UV-saaret: tahkot, jotka jakavat särmän ja samat UV:t."""
    vanhempi = {f.index: f.index for f in bm.faces}

    def etsi(a):
        while vanhempi[a] != a:
            vanhempi[a] = vanhempi[vanhempi[a]]
            a = vanhempi[a]
        return a
    for e in bm.edges:
        if len(e.link_faces) != 2:
            continue
        f1, f2 = e.link_faces
        l1 = [l for l in f1.loops if l.edge == e][0]
        l2 = [l for l in f2.loops if l.edge == e][0]
        # vastakkaiset silmukat: l1.vert == l2.link_loop_next.vert
        if (l1[uvl].uv - l2.link_loop_next[uvl].uv).length < 1e-6 and (l1.link_loop_next[uvl].uv - l2[uvl].uv).length < 1e-6:
            vanhempi[etsi(f1.index)] = etsi(f2.index)
    ryhmat = {}
    for f in bm.faces:
        ryhmat.setdefault(etsi(f.index), []).append(f)
    return list(ryhmat.values())


def tiheys(o, uvnimi):
    me = o.data
    uv = me.uv_layers[uvnimi].data
    a3 = auv = 0.0
    for p in me.polygons:
        a3 += p.area
        pts = [uv[li].uv for li in p.loop_indices]
        auv += abs(sum(pts[i].x * pts[(i + 1) % len(pts)].y - pts[(i + 1) % len(pts)].x * pts[i].y for i in range(len(pts)))) / 2
    return auv / max(a3, 1e-12), a3, auv


def valmistele_uv():
    # soljelle, puukolle ja rannerenkaalle oma purku (puukon ja renkaan värit tulevat kulmaväreistä)
    for o in (SOLKI, PUUKKO, RANNERENGAS):
        if "UVMap" not in o.data.uv_layers:
            o.data.uv_layers.new(name="UVMap")
        valitse([o], o)
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.02)
        bpy.ops.object.mode_set(mode="OBJECT")
    d_vartalo = tiheys(VARTALO, "UVMap")[0]
    kertoimet = {OLKAIN.name: 0.6, VIITTA.name: 0.45, SOLKI.name: 1.5, "silma_O": 5.0, "silma_V": 5.0, SUUONTELO.name: 0.4,
                 PUUKKO.name: 0.25, RANNERENGAS.name: 0.25}
    raportti = {}
    for o in OSAT:
        me = o.data
        if ATLAS not in me.uv_layers:
            uusi = me.uv_layers.new(name=ATLAS)
            for i, l in enumerate(me.uv_layers["UVMap"].data):
                uusi.data[i].uv = l.uv
        bm = bmesh.new()
        bm.from_mesh(me)
        uvl = bm.loops.layers.uv[ATLAS]
        if o == VARTALO:
            yleis = 1.0
        else:
            d = tiheys(o, "UVMap")[0]
            yleis = math.sqrt(d_vartalo * kertoimet.get(o.name, 1.0) / max(d, 1e-12))
        n_saaret = 0
        for saari in saaret(bm, uvl):
            k = yleis
            if o == VARTALO:
                c = sum((f.calc_center_median() for f in saari), Vector()) / len(saari)
                if c.z > 1.50 and c.y < 0.03 and abs(c.x) < 0.075:
                    k = 3.2          # kasvot
                elif c.z > 1.47:
                    k = 1.6          # muu pää, palmikko, korvat
                elif c.z < 0.25:
                    k = 0.7          # saappaat
            uvs = {l: l[uvl].uv.copy() for f in saari for l in f.loops}
            kp = sum(uvs.values(), Vector((0, 0))) / len(uvs)
            for l, uv in uvs.items():
                l[uvl].uv = kp + (uv - kp) * k
            n_saaret += 1
        bm.to_mesh(me)
        bm.free()
        me.uv_layers.active = me.uv_layers[ATLAS]
        raportti[o.name] = n_saaret
    # pakkaus yhdessä
    valitse(OSAT, VARTALO)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.select_all(action="SELECT")
    # ADD-marginaali + CONCAVE pakkaa Meshyn rikkonaiset saaret selvästi tiiviimmin kuin FRACTION
    # (täyttö ~58 % vs ~41 %); väli on silti 4096-leivonnassa useita pikseleitä.
    asetukset = {"rotate": True, "margin": 0.001, "scale": True}
    props = bpy.ops.uv.pack_islands.get_rna_type().properties.keys()
    if "margin_method" in props:
        asetukset["margin_method"] = "ADD"
    if "rotate_method" in props:
        asetukset["rotate_method"] = "ANY"
    if "shape_method" in props:
        asetukset["shape_method"] = "CONCAVE"
    bpy.ops.uv.pack_islands(**asetukset)
    bpy.ops.object.mode_set(mode="OBJECT")
    # kasvojen osuus atlasista
    me = VARTALO.data
    uv = me.uv_layers[ATLAS].data
    kasv = 0.0
    for p in me.polygons:
        c = p.center
        if c.z > 1.50 and c.y < 0.03 and abs(c.x) < 0.075:
            pts = [uv[li].uv for li in p.loop_indices]
            kasv += abs(sum(pts[i].x * pts[(i + 1) % len(pts)].y - pts[(i + 1) % len(pts)].x * pts[i].y for i in range(len(pts)))) / 2
    raportti["kasvojen_osuus_atlasista"] = round(kasv, 4)
    for o in OSAT:
        raportti["osuus_" + o.name] = round(tiheys(o, ATLAS)[2], 4)
    return raportti


viesti("UV-atlas: %s" % valmistele_uv())
if L["vaihe"] == "uv":
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(L["blend"]))
    raise SystemExit(0)


def silmakuva(koko=256):
    img = bpy.data.images.new("silma_lahde", koko, koko, alpha=False)
    px = [0.0] * (koko * koko * 4)

    def sm(a, b, x):
        t = max(0.0, min(1.0, (x - a) / (b - a)))
        return t * t * (3 - 2 * t)
    for j in range(koko):
        for i in range(koko):
            u = (i + 0.5) / koko - 0.5
            v = (j + 0.5) / koko - 0.5
            r = math.hypot(u, v) / 0.95     # iiris hieman pienemmäksi (ei "nukkemaista" tuijotusta)
            a = math.atan2(v, u)
            sk = 1 - 0.5 * sm(0.25, 0.5, r)
            col = [0.62 * sk, 0.57 * sk, 0.53 * sk]   # kellertävä, himmeä valkuainen
            # iiris: harmaansininen, tumma reunarengas, lämmin sisäkehä, säteittäiset juovat
            juova = 0.82 + 0.18 * math.sin(a * 37 + 3 * math.sin(a * 7)) * math.sin(a * 13 + 1.3)
            iris = [0.36, 0.45, 0.50]
            sis = sm(0.16, 0.09, r)
            iris = [iris[k] * (1 - 0.5 * sis) + [0.50, 0.42, 0.28][k] * 0.5 * sis for k in range(3)]
            ren = sm(0.17, 0.225, r)
            iris = [c * juova * (1 - 0.6 * ren) for c in iris]
            ti = 1 - sm(0.222, 0.24, r)
            col = [col[k] * (1 - ti) + iris[k] * ti for k in range(3)]
            pu = 1 - sm(0.082, 0.095, r)
            col = [col[k] * (1 - pu) + 0.02 * pu for k in range(3)]
            o = (j * koko + i) * 4
            px[o:o + 4] = [col[0], col[1], col[2], 1.0]
    img.pixels = px
    return img


SILMAKUVA = silmakuva()


def solmut(mat):
    mat.use_nodes = True
    nt = mat.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    return nt


def lahdekuvat(o):
    """Alkuperäisen materiaalin kuvat (väri, normaali, MR)."""
    kuvat = {}
    for slot in o.material_slots:
        if not slot.material or not slot.material.use_nodes:
            continue
        for n in slot.material.node_tree.nodes:
            if n.type == "TEX_IMAGE" and n.image:
                nimi = n.image.name.lower()
                if "normal" in nimi:
                    kuvat["normal"] = n.image
                elif "metal" in nimi or "rough" in nimi or nimi.endswith("_1"):
                    kuvat.setdefault("mr", n.image)
                else:
                    kuvat.setdefault("vari", n.image)
    return kuvat


def leivontamateriaali(o, kohteet):
    """Tekee objektille materiaalin, jossa on kolme lähtöä (väri, MR, normaali) ja kohdekuvasolmu."""
    lah = lahdekuvat(o)
    mat = bpy.data.materials.new("_leivo_" + o.name)
    nt = solmut(mat)
    N, Lk = nt.nodes, nt.links
    out = N.new("ShaderNodeOutputMaterial")
    uvn = N.new("ShaderNodeUVMap")
    uvn.uv_map = "UVMap"
    em_vari = N.new("ShaderNodeEmission")
    em_mr = N.new("ShaderNodeEmission")
    bsdf = N.new("ShaderNodeBsdfPrincipled")
    if "vari" in lah:
        t = N.new("ShaderNodeTexImage")
        t.image = lah["vari"]
        Lk.new(uvn.outputs["UV"], t.inputs["Vector"])
        vari_ulos = t.outputs["Color"]
        if o == VARTALO:
            # Iho tummemmaksi ja ruskettuneemmaksi (konseptit: ulkoilmassa elävä soturi; Meshyn iho
            # oli vaaleanpunertava). Ihon tunnistus HSV:stä: sävy < 0,05, kylläisyys 0,12–0,38,
            # kirkkaus > 0,40 (parta, hiukset, nahka ja kangas jäävät ulkopuolelle).
            hsv = N.new("ShaderNodeSeparateColor")
            hsv.mode = "HSV"
            Lk.new(vari_ulos, hsv.inputs["Color"])

            def kaista(lahto, a, b):
                m = N.new("ShaderNodeMapRange")
                m.inputs["From Min"].default_value = a
                m.inputs["From Max"].default_value = b
                m.clamp = True
                Lk.new(lahto, m.inputs["Value"])
                return m.outputs["Result"]

            def kerro(a, b):
                m = N.new("ShaderNodeMath")
                m.operation = "MULTIPLY"
                Lk.new(a, m.inputs[0])
                Lk.new(b, m.inputs[1])
                return m.outputs["Value"]
            maski = kerro(kerro(kaista(hsv.outputs[0], 0.06, 0.045), kaista(hsv.outputs[1], 0.10, 0.14)),
                          kerro(kaista(hsv.outputs[1], 0.40, 0.34), kaista(hsv.outputs[2], 0.35, 0.45)))
            ihon = N.new("ShaderNodeHueSaturation")
            ihon.inputs["Hue"].default_value = 0.505
            ihon.inputs["Saturation"].default_value = 1.18
            ihon.inputs["Value"].default_value = 0.80
            Lk.new(maski, ihon.inputs["Fac"])
            Lk.new(vari_ulos, ihon.inputs["Color"])
            vari_ulos = ihon.outputs["Color"]
        elif o == OLKAIN:
            # susiturkki hieman tummemmaksi (konsepteissa harmaanruskea, ei vaalea)
            tu = N.new("ShaderNodeHueSaturation")
            tu.inputs["Value"].default_value = 0.86
            tu.inputs["Saturation"].default_value = 1.05
            Lk.new(vari_ulos, tu.inputs["Color"])
            vari_ulos = tu.outputs["Color"]
        Lk.new(vari_ulos, em_vari.inputs["Color"])
        t2 = N.new("ShaderNodeTexImage")
        t2.image = lah.get("mr")
        if t2.image:
            t2.image.colorspace_settings.name = "Non-Color"
            Lk.new(uvn.outputs["UV"], t2.inputs["Vector"])
            Lk.new(t2.outputs["Color"], em_mr.inputs["Color"])
        if "normal" in lah:
            tn = N.new("ShaderNodeTexImage")
            tn.image = lah["normal"]
            tn.image.colorspace_settings.name = "Non-Color"
            Lk.new(uvn.outputs["UV"], tn.inputs["Vector"])
            nm = N.new("ShaderNodeNormalMap")
            nm.uv_map = "UVMap"
            Lk.new(tn.outputs["Color"], nm.inputs["Color"])
            Lk.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
    elif "vari" in o.data.color_attributes:
        # Blenderissä tehdyt asusteet (puukko, rannerengas): värit ja MR kulmaväreistä
        av = N.new("ShaderNodeAttribute")
        av.attribute_name = "vari"
        Lk.new(av.outputs["Color"], em_vari.inputs["Color"])
        am_ = N.new("ShaderNodeAttribute")
        am_.attribute_name = "mr"
        Lk.new(am_.outputs["Color"], em_mr.inputs["Color"])
    elif o == VIITTA:
        # villakangas: tumma vihreä, kirjava, kudos, likainen ja kulunut helma
        tc = N.new("ShaderNodeTexCoord")
        noise = N.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = 9.0
        noise.inputs["Detail"].default_value = 8.0
        Lk.new(uvn.outputs["UV"], noise.inputs["Vector"])
        kudos = N.new("ShaderNodeTexWave")
        kudos.wave_type = "BANDS"
        kudos.inputs["Scale"].default_value = 260.0
        kudos.inputs["Distortion"].default_value = 2.0
        Lk.new(uvn.outputs["UV"], kudos.inputs["Vector"])
        kudos2 = N.new("ShaderNodeTexWave")
        kudos2.wave_type = "BANDS"
        kudos2.bands_direction = "Y"
        kudos2.inputs["Scale"].default_value = 260.0
        kudos2.inputs["Distortion"].default_value = 2.0
        Lk.new(uvn.outputs["UV"], kudos2.inputs["Vector"])
        sep = N.new("ShaderNodeSeparateXYZ")
        Lk.new(uvn.outputs["UV"], sep.inputs["Vector"])
        # v-koordinaatti: 1 = yläreuna, 0 = helma
        helma = N.new("ShaderNodeMapRange")
        helma.inputs["From Min"].default_value = 0.0
        helma.inputs["From Max"].default_value = 0.22
        Lk.new(sep.outputs["Y"], helma.inputs["Value"])
        ramp = N.new("ShaderNodeValToRGB")
        ramp.color_ramp.elements[0].color = (0.016, 0.026, 0.019, 1)
        ramp.color_ramp.elements[1].color = (0.045, 0.068, 0.050, 1)
        Lk.new(noise.outputs["Fac"], ramp.inputs["Fac"])
        lika = N.new("ShaderNodeMix")
        lika.data_type = "RGBA"
        lika.inputs["B"].default_value = (0.028, 0.026, 0.018, 1)
        inv = N.new("ShaderNodeMath")
        inv.operation = "SUBTRACT"
        inv.inputs[0].default_value = 1.0
        Lk.new(helma.outputs["Result"], inv.inputs[1])
        Lk.new(inv.outputs["Value"], lika.inputs["Factor"])
        Lk.new(ramp.outputs["Color"], lika.inputs["A"])
        k1 = N.new("ShaderNodeMath")
        k1.operation = "MULTIPLY"
        Lk.new(kudos.outputs["Fac"], k1.inputs[0])
        Lk.new(kudos2.outputs["Fac"], k1.inputs[1])
        k2 = N.new("ShaderNodeMapRange")
        k2.inputs["To Min"].default_value = 0.82
        k2.inputs["To Max"].default_value = 1.08
        Lk.new(k1.outputs["Value"], k2.inputs["Value"])
        kerro = N.new("ShaderNodeMix")
        kerro.data_type = "RGBA"
        kerro.blend_type = "MULTIPLY"
        kerro.inputs["Factor"].default_value = 1.0
        Lk.new(lika.outputs["Result"], kerro.inputs["A"])
        Lk.new(k2.outputs["Result"], kerro.inputs["B"])
        Lk.new(kerro.outputs["Result"], em_vari.inputs["Color"])
        em_mr.inputs["Color"].default_value = (0, 0.92, 0, 1)
        bump = N.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.35
        bump.inputs["Distance"].default_value = 0.002
        Lk.new(k1.outputs["Value"], bump.inputs["Height"])
        Lk.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    elif o == SOLKI:
        noise = N.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = 60.0
        ramp = N.new("ShaderNodeValToRGB")
        ramp.color_ramp.elements[0].color = (0.10, 0.09, 0.045, 1)     # tummunut pronssi / patina
        ramp.color_ramp.elements[1].color = (0.42, 0.24, 0.09, 1)      # kirkas pronssi
        Lk.new(noise.outputs["Fac"], ramp.inputs["Fac"])
        Lk.new(ramp.outputs["Color"], em_vari.inputs["Color"])
        em_mr.inputs["Color"].default_value = (0, 0.42, 1.0, 1)
        bump = N.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.4
        Lk.new(noise.outputs["Fac"], bump.inputs["Height"])
        Lk.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    elif o.name.startswith("silma_"):
        t = N.new("ShaderNodeTexImage")
        t.image = SILMAKUVA
        Lk.new(uvn.outputs["UV"], t.inputs["Vector"])
        Lk.new(t.outputs["Color"], em_vari.inputs["Color"])
        em_mr.inputs["Color"].default_value = (0, 0.22, 0, 1)
    else:  # suuontelo
        em_vari.inputs["Color"].default_value = (0.012, 0.004, 0.003, 1)
        em_mr.inputs["Color"].default_value = (0, 0.85, 0, 1)
    kohde = N.new("ShaderNodeTexImage")
    N.active = kohde
    mat["_solmut"] = 1
    o.data.materials.clear()
    o.data.materials.append(mat)
    return {"mat": mat, "out": out, "em_vari": em_vari, "em_mr": em_mr, "bsdf": bsdf, "kohde": kohde}


def leivo():
    koko = int(L["atlas"])
    kuvat = {
        "vari": bpy.data.images.new("viikinki_v2_vari", koko, koko, alpha=False),
        "mr": bpy.data.images.new("viikinki_v2_mr", koko, koko, alpha=False),
        "normaali": bpy.data.images.new("viikinki_v2_normaali", koko, koko, alpha=False),
    }
    kuvat["mr"].colorspace_settings.name = "Non-Color"
    kuvat["normaali"].colorspace_settings.name = "Non-Color"
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    try:
        prefs = bpy.context.preferences.addons["cycles"].preferences
        prefs.compute_device_type = "METAL"
        prefs.get_devices()
        for d in prefs.devices:
            d.use = True
        sc.cycles.device = "GPU"
    except Exception as e:
        viesti("GPU ei käytössä (%s), CPU" % e)
    sc.cycles.samples = 4
    sc.render.bake.margin = 16
    sc.render.bake.margin_type = "EXTEND"
    sc.render.bake.use_clear = True
    # Leivontamateriaalit jokaiselle osalle, sitten osat yhdeksi verkoksi ENNEN leivontaa:
    # monen objektin leivonnassa yhden objektin marginaali (EXTEND) kirjoittaisi toisten saarten päälle.
    tiedot = {o.name: leivontamateriaali(o, kuvat) for o in OSAT}
    for i, o in enumerate(OSAT):
        o.data.uv_layers.active = o.data.uv_layers[ATLAS]
        at = o.data.attributes.get("osa") or o.data.attributes.new("osa", "INT", "FACE")
        at.data.foreach_set("value", [i] * len(o.data.polygons))
    valitse(OSAT, VARTALO)
    bpy.ops.object.join()
    for uvl in VARTALO.data.uv_layers:
        uvl.active_render = uvl.name == ATLAS
    VARTALO.data.uv_layers.active = VARTALO.data.uv_layers[ATLAS]
    valitse([VARTALO], VARTALO)
    for passi, tyyppi in (("vari", "EMIT"), ("mr", "EMIT"), ("normaali", "NORMAL")):
        for t in tiedot.values():
            nt = t["mat"].node_tree
            for l in list(t["out"].inputs["Surface"].links):
                nt.links.remove(l)
            lahto = {"vari": t["em_vari"].outputs[0], "mr": t["em_mr"].outputs[0], "normaali": t["bsdf"].outputs[0]}[passi]
            nt.links.new(lahto, t["out"].inputs["Surface"])
            t["kohde"].image = kuvat[passi]
            nt.nodes.active = t["kohde"]
        viesti("Leivotaan %s (%d²)…" % (passi, koko))
        if tyyppi == "NORMAL":
            bpy.ops.object.bake(type="NORMAL", normal_space="TANGENT", margin=16, use_clear=True)
        else:
            bpy.ops.object.bake(type="EMIT", margin=16, use_clear=True)
    # pienennys: väri 2048, normaali 1024, MR 512 (budjetti 3 500 kt; väri kantaa kasvojen yksityiskohdat)
    kohdekoot = {"vari": koko // 2, "normaali": koko // 4, "mr": koko // 8}
    for k, im in kuvat.items():
        im.scale(kohdekoot[k], kohdekoot[k])
        im.file_format = "PNG"
        im.pack()
    return kuvat


KUVAT = leivo()
viesti("Leivottu: " + ", ".join("%s %dx%d" % (k, im.size[0], im.size[1]) for k, im in KUVAT.items()))


def lopullinen_materiaali():
    mat = bpy.data.materials.new("viikinki_v2")
    mat.use_backface_culling = False          # kaksipuolinen (viitta)
    nt = solmut(mat)
    N, Lk = nt.nodes, nt.links
    out = N.new("ShaderNodeOutputMaterial")
    bsdf = N.new("ShaderNodeBsdfPrincipled")
    Lk.new(bsdf.outputs[0], out.inputs["Surface"])
    tv = N.new("ShaderNodeTexImage")
    tv.image = KUVAT["vari"]
    Lk.new(tv.outputs["Color"], bsdf.inputs["Base Color"])
    tm = N.new("ShaderNodeTexImage")
    tm.image = KUVAT["mr"]
    sep = N.new("ShaderNodeSeparateColor")
    Lk.new(tm.outputs["Color"], sep.inputs["Color"])
    Lk.new(sep.outputs["Green"], bsdf.inputs["Roughness"])
    Lk.new(sep.outputs["Blue"], bsdf.inputs["Metallic"])
    tn = N.new("ShaderNodeTexImage")
    tn.image = KUVAT["normaali"]
    nm = N.new("ShaderNodeNormalMap")
    Lk.new(tn.outputs["Color"], nm.inputs["Color"])
    Lk.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


MAT = lopullinen_materiaali()
VARTALO.data.materials.clear()
VARTALO.data.materials.append(MAT)
for uvl in [u for u in VARTALO.data.uv_layers if u.name != ATLAS]:
    VARTALO.data.uv_layers.remove(uvl)
# puukon ja renkaan kulmavärit on leivottu atlakseen: pois, muuten glTF saisi turhan COLOR_0:n
for ca in list(VARTALO.data.color_attributes):
    VARTALO.data.color_attributes.remove(ca)
VARTALO.data.uv_layers[ATLAS].name = "UVMap"
VARTALO.name = "viikinki_v2"
VARTALO.data.name = "viikinki_v2"
viesti("Yhdistetty: %d kolmiota, muotoavaimet %s" % (kolmioita(VARTALO), [k.name for k in VARTALO.data.shape_keys.key_blocks]))

# ---------------------------------------------------------------- vaihe 5b: asusteet omiksi verkoikseen

def otteen_kehys():
    """Puukon ote oikeassa kädessä RightHand-luun koordinaateissa. Lasketaan punch-klipin
    tiukimman nyrkin sormiluista: kahvan keskipiste = sormiluiden (1–4) alkupisteiden keskiarvo,
    kahvan akseli pikkusormesta etusormeen (kärki peukalon puolelta ulos), terä koukistuneiden
    sormien puolelle."""
    act = [a for a in bpy.data.actions if a.name.lower().startswith("punch")][0]
    ad = ARM.animation_data
    for t in ad.nla_tracks:
        t.mute = True
    ad.action = act
    sc = bpy.context.scene
    if hasattr(ad, "action_slot") and ad.action_slot is None and len(act.slots):
        ad.action_slot = act.slots[0]
    sc.frame_set(int(act.frame_range[0]))
    a = ARM.pose.bones[MX + "RightHandMiddle4"].head.copy()
    sc.frame_set(int(act.frame_range[1]) // 2)
    if (ARM.pose.bones[MX + "RightHandMiddle4"].head - a).length < 1e-6 and ARM.pose.bones[MX + "RightHand"].matrix_basis == Matrix.Identity(4):
        raise SystemExit("punch-klippi ei animoi luita (action slot?)")
    sc = bpy.context.scene
    paras = None
    sormet = ("Index", "Middle", "Ring", "Pinky")
    for f in range(int(act.frame_range[0]), int(act.frame_range[1]) + 1):
        sc.frame_set(f)
        pb = ARM.pose.bones
        # koukistus: keskisormen tyven ja kärjen etäisyys kämmenen keskelle
        k = (pb[MX + "RightHandMiddle4"].head - pb[MX + "RightHandMiddle1"].head).length
        if paras is None or k < paras[0]:
            paras = (k, f)
    sc.frame_set(paras[1])
    pb = ARM.pose.bones
    mw = ARM.matrix_world
    pist = [mw @ pb[MX + "RightHand%s%d" % (s, i)].head for s in sormet for i in (1, 2, 3, 4)]
    c = sum(pist, Vector()) / len(pist)
    y = (mw @ pb[MX + "RightHandIndex1"].head) - (mw @ pb[MX + "RightHandPinky1"].head)
    keski2 = sum((mw @ pb[MX + "RightHand%s2" % s].head for s in sormet), Vector()) / 4
    x = -(keski2 - c)                   # terä (-X) koukistuneiden sormien suuntaan
    m = kehys(c, y, y.cross(x).normalized())
    kasi_pose = mw @ pb[MX + "RightHand"].matrix
    paikallinen = kasi_pose.inverted() @ m
    lepoon(ARM)
    sc.frame_set(1)
    kasi_lepo = mw @ ARM.data.bones[MX + "RightHand"].matrix_local
    return kasi_lepo @ paikallinen, paras[1]


def kiinnita_luuhun(ob, luu, maailma):
    ob.parent = ARM
    ob.parent_type = "BONE"
    ob.parent_bone = luu
    ob.matrix_parent_inverse.identity()
    bpy.context.view_layer.update()
    ob.matrix_world = maailma
    bpy.context.view_layer.update()


def erota_asusteet():
    ARM.data.pose_position = "POSE"          # ote lasketaan animoidusta nyrkistä
    lepoon(ARM)
    kasi_m, kehysnro = otteen_kehys()
    ARM.data.pose_position = "REST"
    bpy.context.view_layer.update()
    tyhjat = {}
    for nimi, luu, m in (("kiinnitys_puukko_tuppi", MX + "Hips", PUUKKO_TUPPI_M),
                         ("kiinnitys_puukko_kasi", MX + "RightHand", kasi_m)):
        e = bpy.data.objects.new(nimi, None)
        e.empty_display_type = "ARROWS"
        e.empty_display_size = 0.05
        bpy.context.scene.collection.objects.link(e)
        kiinnita_luuhun(e, luu, m)
        tyhjat[nimi] = e
    tulos = {}
    for nimi, t in ASUSTEET.items():
        i = t["indeksi"]
        valitse([VARTALO], VARTALO)
        bpy.context.tool_settings.mesh_select_mode = (False, False, True)
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="DESELECT")
        bm = bmesh.from_edit_mesh(VARTALO.data)
        kerros = bm.faces.layers.int["osa"]
        n = 0
        for f in bm.faces:
            if f[kerros] == i:
                f.select_set(True)
                n += 1
        bmesh.update_edit_mesh(VARTALO.data)
        if not n:
            raise SystemExit("Asusteen %s tahkoja ei löytynyt (osa %d)" % (nimi, i))
        bpy.ops.mesh.separate(type="SELECTED")
        bpy.ops.object.mode_set(mode="OBJECT")
        uusi = [o for o in bpy.context.selected_objects if o != VARTALO][0]
        vanha = bpy.data.meshes.get(nimi)          # liitetyn osan orpo verkko varaa nimen
        if vanha and vanha.users == 0:
            bpy.data.meshes.remove(vanha)
        uusi.name = nimi
        uusi.data.name = nimi
        with ohita(uusi):
            bpy.ops.object.shape_key_remove(all=True)
        # turhat kärjet pois (separate jättää kaikki kärjet, jos yhteisiä ei ole: varmistus)
        uusi.data.attributes.remove(uusi.data.attributes["osa"])
        if t["tyyppi"] == "jaykka":
            for m in list(uusi.modifiers):
                uusi.modifiers.remove(m)
            uusi.vertex_groups.clear()
            mw = uusi.matrix_world.copy()
            if "kiinnitys" in t:
                e = tyhjat[t["kiinnitys"]]
                # paikallinen origo kiinnityspisteeseen: verkko kiinnityksen koordinaatistoon
                uusi.parent = None
                uusi.matrix_world = Matrix.Identity(4)
                uusi.data.transform(e.matrix_world.inverted() @ mw)
                uusi.parent = e
                uusi.matrix_parent_inverse.identity()
                uusi.matrix_basis.identity()
            else:
                # origo luun kohdalle, jotta Mallistudion lähikuva ja kierrot ovat järkeviä
                luu_mw = ARM.matrix_world @ ARM.data.bones[t["luu"]].matrix_local
                c = sum((v.co for v in uusi.data.vertices), Vector()) / len(uusi.data.vertices)
                mm = luu_mw.copy()
                mm.translation = mw @ c
                uusi.parent = None
                uusi.matrix_world = Matrix.Identity(4)
                uusi.data.transform(mm.inverted() @ mw)
                kiinnita_luuhun(uusi, t["luu"], mm)
        tulos[nimi] = kolmioita(uusi)
    ARM.data.pose_position = "POSE"
    bpy.context.view_layer.update()
    return tulos, tyhjat, kehysnro


_asuste_kolmiot, KIINNITYKSET, _otekehys = erota_asusteet()
VARTALO.data.attributes.remove(VARTALO.data.attributes["osa"])
viesti("Asusteet erotettu: %s (ote punch-kehyksestä %d)" % (_asuste_kolmiot, _otekehys))
ASUSTETIEDOT = {
    "asusteet": [{"nimi": n, "tyyppi": t["tyyppi"], "luu": t["luu"], **({"kiinnitys": t["kiinnitys"]} if "kiinnitys" in t else {})}
                 for n, t in ASUSTEET.items()],
    "kiinnitykset": {
        "kiinnitys_puukko_tuppi": {"luu": MX + "Hips", "kuvaus": "puukko tupessa (oletus)"},
        "kiinnitys_puukko_kasi": {"luu": MX + "RightHand", "kuvaus": "puukko oikeassa kädessä"},
    },
    "ohje": "Puukko käteen: liitä node asuste_puukko kiinnitys_puukko_kasi-noden lapseksi ja nollaa sen paikallinen muunnos (paikka 0, kierto 0, skaala 1). Takaisin tuppeen samoin kiinnitys_puukko_tuppi-nodeen.",
}

if L["vaihe"] == "atlas":
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(L["blend"]))
    viesti("Tallennettu " + L["blend"])
    raise SystemExit(0)

# ---------------------------------------------------------------- vaihe 6: vienti

def siivoa_ominaisuudet():
    for coll in (bpy.data.objects, bpy.data.meshes, bpy.data.materials, bpy.data.armatures, bpy.data.actions):
        for idb in coll:
            for k in list(idb.keys()):
                del idb[k]
    for pb in ARM.pose.bones:
        for k in list(pb.keys()):
            del pb[k]
    for b in ARM.data.bones:
        for k in list(b.keys()):
            del b[k]


def vie(polku):
    siivoa_ominaisuudet()
    bpy.context.scene["jousiluut"] = json.dumps(JOUSIASETUS, ensure_ascii=False)
    bpy.context.scene["asusteet"] = json.dumps(ASUSTETIEDOT, ensure_ascii=False)
    for e in KIINNITYKSET.values():
        e["kiinnitys"] = 1          # extras: pitää tyhjän noden optimoinnissa (prune keepExtras)
    # NLA-raidat takaisin päälle (lepoasento mykisti ne)
    if ARM.animation_data:
        for t in ARM.animation_data.nla_tracks:
            t.mute = False
        ARM.animation_data.action = None
    # Pyöristyskohina pois muotoavaimista: muuten jokainen verteksi "liikkuu" ja harva accessor paisuu.
    kb = VARTALO.data.shape_keys.key_blocks
    perus = kb[0].data
    for k in kb[1:]:
        k.value = 0.0
        liikkuu = 0
        for i, d in enumerate(k.data):
            if (d.co - perus[i].co).length < 3e-5:
                d.co = perus[i].co
            else:
                liikkuu += 1
        viesti("Muotoavain %s: %d liikkuvaa verteksiä" % (k.name, liikkuu))
    toivotut = {
        "filepath": os.path.abspath(polku), "export_format": "GLB", "use_selection": False, "export_yup": True,
        "export_apply": False, "export_texcoords": True, "export_normals": True, "export_tangents": False,
        "export_materials": "EXPORT", "export_image_format": "AUTO", "export_cameras": False, "export_lights": False,
        "export_extras": True, "export_skins": True, "export_all_influences": False, "export_def_bones": False,
        "export_rest_position_armature": True, "export_animations": True, "export_animation_mode": "ACTIONS",
        "export_anim_single_armature": True, "export_reset_pose_bones": True, "export_force_sampling": True,
        "export_frame_range": False, "export_anim_slide_to_zero": True, "export_optimize_animation_size": True,
        "export_morph": True, "export_morph_normal": False, "export_morph_tangent": False,
        "export_draco_mesh_compression_enable": False,
    }
    olemassa = set(bpy.ops.export_scene.gltf.get_rna_type().properties.keys())
    bpy.ops.export_scene.gltf(**{k: v for k, v in toivotut.items() if k in olemassa})
    viesti("Viety: " + polku)


os.makedirs(os.path.dirname(os.path.abspath(L["jousi"])), exist_ok=True)
with open(os.path.abspath(L["jousi"]), "w") as f:
    json.dump(JOUSIASETUS, f, ensure_ascii=False, indent=1)
    f.write("\n")
viesti("Jousiluuasetukset: " + L["jousi"])
_asustepolku = os.path.abspath(L["jousi"]).replace(".json", "-asusteet.json")
with open(_asustepolku, "w") as f:
    json.dump(ASUSTETIEDOT, f, ensure_ascii=False, indent=1)
    f.write("\n")
viesti("Asusteet ja kiinnityspisteet: " + _asustepolku)
vie(L["ulos"])
if L["blend"]:
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(L["blend"]))
raportti = {
    "kolmiot": kolmioita(VARTALO),
    "luut": len(ARM.data.bones),
    "jousiluut": sum(len(k["luut"]) for k in KETJUT),
    "ketjut": len(KETJUT),
    "klipit": sorted(a.name for a in bpy.data.actions),
    "muotoavaimet": [k.name for k in VARTALO.data.shape_keys.key_blocks[1:]],
    "asusteet": _asuste_kolmiot,
    "kolmiot_yhteensa": kolmioita(VARTALO) + sum(_asuste_kolmiot.values()),
}
print("[viikinki-v2] RAPORTTI " + json.dumps(raportti, ensure_ascii=False), flush=True)
