"""Elokuvan kuvat. Jokainen kuva on oma Blender-scenensä, joka jakaa Maailma-kokoelman (maasto, vesi).

Kuvaluettelo (24 fps, ruudut kuvan omassa ajassa 1..pituus):
  k1_ilma     120  Ilmakuva sumuisen vuonon yllä, korppi lentää kameran ohi.
  k2_saappaat  72  Matala kuva polulta: saappaat astuvat kuvaan, viitta heiluu, kohti valoa.
  k3_kavely    96  Viikinki kävelee kohti kameraa vastavalossa, valokeilat puiden välistä.
  k4_sudet     84  Pimeä metsä: susien silmät hehkuvat sumussa, lauma lähestyy.
  k5_kasvot    72  Lähikuva: räpäytys, katse ylös, kirves esiin.
  k6_karjaisu  48  Vuoripeikko karjaisee, kamera tärisee.
  k7_isku      36  Viikinki iskee kohti kameraa → leikkaus mustaan.
  k8_loppu    144  Viikinki kalliolla vuonon yllä auringonnousussa, otsikko.
Kuvan k7 jälkeen on 12 ruudun musta tauko (koosta.py).
"""

import json
import math
import os

import bpy
from mathutils import Euler, Matrix, Quaternion, Vector

import esineet as E
import hahmot as H
import jalki
import maasto as M
import sironta as S
import yhteiset as Y

KUVAT = [("k1_ilma", 120), ("k2_saappaat", 72), ("k3_kavely", 96), ("k4_sudet", 84), ("k5_kasvot", 72),
         ("k6_karjaisu", 48), ("k7_isku", 36), ("k8_loppu", 144)]
MUSTA_TAUKO = 12   # ruutua k7:n jälkeen

TAPAHTUMAT = {}    # kuva -> {"askeleet": [ruutu,...], ...} äänien ajoitukseen


def maa(x, y):
    return M.korkeus(x, y)


def _kohina(t, siemen, taajuus=1.0):
    from mathutils import noise
    return noise.noise(Vector((t * taajuus, siemen * 7.13, siemen * 1.7)))


class Kuva:
    def __init__(self, nimi, pituus, maailma, maasto, ryhmat):
        self.nimi, self.pituus = nimi, pituus
        sc = bpy.data.scenes.new(nimi)
        self.scene = sc
        sc.frame_start, sc.frame_end = 1, pituus
        sc.render.fps = Y.FPS
        sc.collection.children.link(maailma)
        self.kok = bpy.data.collections.new(nimi + "_osat")
        sc.collection.children.link(self.kok)
        self.maasto, self.ryhmat = maasto, ryhmat
        cd = bpy.data.cameras.new(nimi + "_kamera")
        cd.sensor_width = 36.0
        cd.sensor_fit = "HORIZONTAL"
        cd.clip_start = 0.05
        cd.clip_end = 12000.0
        self.kamera = bpy.data.objects.new(nimi + "_kamera", cd)
        self.kok.objects.link(self.kamera)
        sc.camera = self.kamera
        self.hahmot = []
        self.asetukset()

    # ---------------------------------------------------------------- render
    def asetukset(self, naytteet=48):
        sc = self.scene
        r = sc.render
        r.engine = "BLENDER_EEVEE"
        r.resolution_x, r.resolution_y = Y.LEVEYS, Y.KORKEUS
        r.resolution_percentage = 100
        r.film_transparent = False
        r.use_motion_blur = False
        r.motion_blur_shutter = 0.5
        e = sc.eevee
        e.taa_render_samples = naytteet
        e.use_raytracing = True
        e.ray_tracing_method = "SCREEN"
        e.use_shadows = True
        e.shadow_ray_count = 2
        e.shadow_step_count = 8
        e.use_volumetric_shadows = True
        e.volumetric_shadow_samples = 24
        e.volumetric_samples = 96
        e.volumetric_tile_size = "4"
        e.volumetric_end = 3000.0
        e.volumetric_light_clamp = 0.0
        e.volumetric_ray_depth = 8
        e.use_fast_gi = True
        e.fast_gi_method = "GLOBAL_ILLUMINATION"
        e.fast_gi_resolution = "2"
        e.fast_gi_distance = 6.0
        e.motion_blur_steps = 1
        vs = sc.view_settings
        vs.view_transform = "AgX"
        vs.look = "AgX - Medium High Contrast"
        vs.exposure = 0.0
        vs.gamma = 1.0
        sc.display_settings.display_device = "sRGB"
        r.image_settings.file_format = "PNG"
        r.image_settings.color_mode = "RGB"
        r.image_settings.color_depth = "8"
        r.use_compositing = True
        r.use_sequencer = False

    def jalkikasittely(self, **kw):
        jalki.compositor(self.scene, self.nimi + "_jalki", **kw)

    # ---------------------------------------------------------------- kamera
    def kamera_ajo(self, fn, lens=35.0, fstop=2.8, dof=True):
        """fn(f) -> dict(pos, kohde, rulla=0, lens=None, fokus=None)"""
        cam = self.kamera
        cam.rotation_mode = "XYZ"
        cd = cam.data
        cd.lens = lens
        cd.dof.use_dof = dof
        cd.dof.aperture_fstop = fstop
        cd.dof.aperture_blades = 7
        ed = None
        for f in range(1, self.pituus + 1):
            d = fn(f)
            m = Y.katse_matriisi(d["pos"], d["kohde"], d.get("rulla", 0.0))
            cam.location = m.to_translation()
            e = m.to_euler("XYZ", ed) if ed else m.to_euler("XYZ")
            cam.rotation_euler = e
            ed = e
            cam.keyframe_insert("location", frame=f)
            cam.keyframe_insert("rotation_euler", frame=f)
            if d.get("lens"):
                cd.lens = d["lens"]
                cd.keyframe_insert("lens", frame=f)
            if dof:
                fok = d.get("fokus")
                if fok is None:
                    fok = (Vector(d["kohde"]) - Vector(d["pos"])).length
                cd.dof.focus_distance = fok
                cd.dof.keyframe_insert("focus_distance", frame=f)
        self._kamera_fn = fn

    # ---------------------------------------------------------------- ympäristö
    def ymparisto(self, aurinko_k, aurinko_a, taivas=1.0, aurinko=5.0, aurinko_vari=(1.0, 0.7, 0.42),
                  pilvet=0.6, sumu=None, auringon_kirkkaus=1.0, tilavuus=1.0, kulma=1.0, taivas_vari=None):
        self.scene.world = M.maailma(self.nimi + "_taivas", aurinko_k, aurinko_a, voimakkuus=taivas,
                                     pilvet=pilvet, auringon_kirkkaus=auringon_kirkkaus,
                                     taivas_vari=taivas_vari)
        self.aurinko = M.aurinko(self.kok, self.nimi + "_aurinko", aurinko_k, aurinko_a, voima=aurinko,
                                 vari=aurinko_vari, tilavuus=tilavuus, kulma=kulma)
        if sumu is not None:
            self.sumu, self.sumumat = M.sumu(self.kok, self.nimi + "_sumu", **sumu)

    def sironta(self, kamera_pos, kohde, **kw):
        S.sirottele(self.kok, self.maasto, self.ryhmat, kamera_pos, Vector(kohde) - Vector(kamera_pos),
                    nimi=self.nimi + "_s", **kw)

    def valo(self, nimi, tyyppi, sijainti, kohde, voima, vari=(1, 1, 1), koko=1.0, varjo=True, tilavuus=0.0,
             kulma=None):
        d = bpy.data.lights.new(self.nimi + "_" + nimi, tyyppi)
        d.energy = voima
        d.color = vari
        d.use_shadow = varjo
        d.volume_factor = tilavuus
        if tyyppi == "AREA":
            d.size = koko
        elif tyyppi in ("POINT", "SPOT"):
            d.shadow_soft_size = koko
        if tyyppi == "SPOT" and kulma:
            d.spot_size = math.radians(kulma)
            d.spot_blend = 0.6
        ob = bpy.data.objects.new(d.name, d)
        self.kok.objects.link(ob)
        ob.matrix_world = Y.katse_matriisi(sijainti, kohde)
        return ob

    def hiutaleet(self, keski, koko, **kw):
        return E.hiutaleet(self.kok, self.nimi + "_hiutaleet", keski, koko, **kw)

    def planaarinen_heijastus(self, keski=(0, 0, 0), koko=3000.0):
        lp = bpy.data.lightprobes.new(self.nimi + "_heijastus", "PLANE")
        ob = bpy.data.objects.new(lp.name, lp)
        ob.location = keski
        ob.scale = (koko, koko, 1.0)
        self.kok.objects.link(ob)
        return ob


# ==================================================================== apufunktiot hahmoille

def polku_kavely(y0, suunta, nopeus, x_siirto=0.0, alku=1, y_min=None):
    """Hahmo kulkee polkua pitkin. suunta = -1 (etelään, kohti -Y) tai +1 (pohjoiseen)."""
    def fn(f):
        y = y0 + suunta * nopeus * max(0.0, f - alku)
        x = M.polun_x(y) + x_siirto
        dy = 0.05
        dx = (M.polun_x(y + dy) - M.polun_x(y - dy)) / (2 * dy)
        # liikkeen suunta (dx·suunta, suunta); malli katsoo -Y:hyn kulmalla 0
        vx, vy = dx * suunta, suunta
        kulma = math.atan2(vx, -vy)
        return Vector((x, y, maa(x, y))), kulma
    return fn


def paikallaan(x, y, kulma, z_lisa=0.0):
    z = maa(x, y) + z_lisa
    return lambda f: (Vector((x, y, z)), kulma)


def askeleet(h, f0, f1, jalat=("mixamorig:LeftToeBase", "mixamorig:RightToeBase")):
    """Ruudut, joilla jalka laskeutuu maahan (äänien ajoitus)."""
    out = []
    for jalka in jalat:
        ed = None
        alas = False
        for f in range(f0 - 1, f1 + 1):
            z = (h.maailma(f) @ h.fk(h.poosi(f))[jalka]).translation.z - h.maailma(f).translation.z
            if ed is not None:
                if z < ed - 0.004:
                    alas = True
                elif alas and z >= ed - 0.001 and z < 0.12:
                    if f >= f0:
                        out.append(f)
                    alas = False
            ed = z
    return sorted(out)


def jalkojen_tarkistus(h, f0, f1):
    """Pienin jalan korkeus maan yläpuolella (negatiivinen = jalka maan sisällä)."""
    pienin = 9.0
    for f in range(f0, f1 + 1, 2):
        W = h.maailma(f)
        Mp = h.fk(h.poosi(f))
        for j in ("mixamorig:LeftToeBase", "mixamorig:RightToeBase", "mixamorig:LeftFoot", "mixamorig:RightFoot"):
            if j in Mp:
                p = W @ Mp[j].translation
                pienin = min(pienin, p.z - maa(p.x, p.y))
    return pienin


def kirves_kateen(kuva, h, koko=1.12):
    k = E.kirves(kuva.kok, kuva.nimi + "_kirves")
    L = E.ote_matriisi(h, h.poosi_klipista("chop", 100, False))
    E.kiinnita_otteeseen(k, h.arm, "mixamorig:RightHand", L @ Matrix.Scale(koko, 4))
    return k


def suden_silmat(kuva, h, kirkkaus=40.0):
    mat = bpy.data.materials.new(kuva.nimi + "_silmat")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (1.0, 0.55, 0.12, 1)
    em.inputs["Strength"].default_value = kirkkaus
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    nt.links.new(em.outputs[0], out.inputs["Surface"])
    p = h.poosi_klipista("idle", 1, True)
    Mh = h.fk(p)["head"]
    for i, x in enumerate((-0.088, 0.093)):
        import bmesh
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=6, radius=0.016)
        me = bpy.data.meshes.new("silma")
        bm.to_mesh(me)
        bm.free()
        me.materials.append(mat)
        ob = bpy.data.objects.new(kuva.nimi + "_silma%d" % i, me)
        kuva.kok.objects.link(ob)
        ob.scale = (1.0, 0.6, 0.75)
        L = Mh.inverted() @ Matrix.Translation(Vector((x, -1.428, 0.924)))
        ob.parent = h.arm
        ob.parent_type = "BONE"
        ob.parent_bone = "head"
        ob.matrix_parent_inverse = Matrix.Identity(4)
        pituus = h.arm.data.bones["head"].length
        ob.matrix_basis = Matrix.Translation((0, -pituus, 0)) @ L @ Matrix.Diagonal((1.0, 0.6, 0.75, 1.0))
    return mat


def hengitys(f, p):
    """Hidas hengitys selkärankaan (pysähtyneisiin asentoihin)."""
    a = math.radians(1.6) * math.sin(f / Y.FPS * 2 * math.pi * 0.28)
    H.lisaa_kierto(p, "mixamorig:Spine1", Quaternion((1, 0, 0), a))
    H.lisaa_kierto(p, "mixamorig:Neck", Quaternion((1, 0, 0), -a * 0.6))


def hahmo_kuvaan(kuva, malli, nimi, viikinki=False, tuuli=None):
    if viikinki:
        h = H.viikinki(kuva.kok, nimi, tuulikerroin=tuuli)
    else:
        h = H.Hahmo(malli, kuva.kok, nimi)
    for o in h.objektit:
        o.name = kuva.nimi + "_" + o.name.split(".")[0]
    kuva.hahmot.append(h)
    return h


def tuuli_fn(voima, suunta=(0.6, -1.0, 0.0), puuska=0.6, siemen=1.0):
    d = Vector(suunta).normalized()

    def fn(t):
        from mathutils import noise
        g = 1.0 + puuska * noise.noise(Vector((t * 0.7, siemen, 0.3)))
        g += 0.35 * puuska * noise.noise(Vector((t * 2.3, siemen + 5, 0.1)))
        return d * (voima * max(0.0, g))
    return fn


# ==================================================================== kuvat

def k1_ilma(k):
    """Ilmakuva: kamera liukuu vuonon yllä kohti nousevaa aurinkoa, korppi ohittaa kameran."""
    AK, AA = 3.2, 6.0
    k.ymparisto(AK, AA, taivas=0.9, aurinko=6.0, aurinko_vari=(1.0, 0.62, 0.36), pilvet=0.75,
                auringon_kirkkaus=1.0,
                sumu=dict(tiheys=0.0011, korkeus=140.0, matala=0.012, matala_korkeus=10.0, vari=(0.82, 0.84, 0.9),
                          anisotropia=0.7, kohina=0.7, kohina_skaala=0.006))
    alku, loppu = Vector((-222.0, -900.0, 88.0)), Vector((-212.0, -836.0, 74.0))
    kohde0, kohde1 = Vector((-190.0, 600.0, 55.0)), Vector((-185.0, 600.0, 40.0))

    def kam(f):
        t = (f - 1) / (k.pituus - 1)
        s = Y.smoothstep(0, 1, t) * 0.4 + t * 0.6
        p = alku.lerp(loppu, s)
        p.x += 1.5 * _kohina(f / 24, 1, 0.4)
        p.z += 0.8 * _kohina(f / 24, 2, 0.4)
        return dict(pos=p, kohde=kohde0.lerp(kohde1, s), rulla=math.radians(-2.0 + 3.0 * t))
    k.kamera_ajo(kam, lens=32.0, fstop=8.0, dof=False)
    k.sironta(alku, kohde0, kulma_aste=50, kerrokset=["kuuset_kauko", "koivut_kauko", "kivet"], lod_raja=0.0,
              lahi_sade=0.0)
    k.planaarinen_heijastus(keski=(-220, -500, 0.02), koko=1500)
    # korppi: lentää vasemmalta takaa kameran ohi ja kaartaa kohti aurinkoa
    juuret, osat, _ = Y.tuo_glb("korppi-lento", k.kok)
    runko = next(o for o in osat if o.name.startswith("runko"))
    siivet = [o for o in osat if o.name.startswith("siipi")]
    for o in siivet:
        o.parent = runko
        o.matrix_parent_inverse = runko.matrix_world.inverted()
    runko.rotation_mode = "XYZ"
    runko.scale = (0.75, 0.75, 0.75)
    for o in osat:
        o.name = k.nimi + "_" + o.name.split(".")[0]
    for f in range(1, k.pituus + 1):
        kd = kam(f)
        C = Y.katse_matriisi(kd["pos"], kd["kohde"], kd.get("rulla", 0))
        t = (f - 1) / 24.0
        # kameran koordinaateissa (x oikea, y ylös, -z eteen)
        def paikka(t):
            u = t / 5.0
            return Vector((-2.6 + 3.4 * u + 0.25 * math.sin(t * 1.3), 0.7 - 1.6 * u + 0.12 * math.sin(t * 2.1),
                           2.2 - 26.0 * u ** 1.5))
        lx, ly, lz = paikka(t)
        p = C @ Vector((lx, ly, lz))
        # suunta: seuraavan ruudun paikka
        t2 = t + 1 / 24.0
        kd2 = kam(min(k.pituus, f + 1))
        C2 = Y.katse_matriisi(kd2["pos"], kd2["kohde"], kd2.get("rulla", 0))
        p2 = C2 @ paikka(t2)
        if f == k.pituus:
            p2 = p + (p - p_ed)
        v = (p2 - p)
        q = (-v).to_track_quat("Y", "Z")       # malli katsoo -Y:hyn: -Y = lentosuunta
        kallistus = math.radians(-18.0 * math.sin(t * 1.1))
        e = (q @ Quaternion((0, 1, 0), kallistus)).to_euler("XYZ")
        runko.location = p
        runko.rotation_euler = e
        runko.keyframe_insert("location", frame=f)
        runko.keyframe_insert("rotation_euler", frame=f)
        # siivet: räpyttely ja liito
        vaihe = t * 2 * math.pi * 3.2
        liito = Y.smoothstep(1.8, 2.4, t) * (1 - Y.smoothstep(3.3, 3.8, t))
        kulma = (1 - liito) * math.radians(38) * math.sin(vaihe) + math.radians(6)
        for o in siivet:
            merkki = 1 if o.name.endswith("V") or "siipi_V" in o.name else -1
            o.rotation_mode = "XYZ"
            o.rotation_euler = (0, merkki * kulma, 0)
            o.keyframe_insert("rotation_euler", frame=f)
        p_ed = p
    TAPAHTUMAT[k.nimi] = {"korppi_ohi": 30}
    k.jalkikasittely(hehku=0.45, vinjetti=0.38)


def k2_saappaat(k):
    """Matala kuva polun pinnasta: saappaat astuvat kuvaan, viikinki kävelee kohti valoa."""
    AK, AA = 4.0, 8.0
    k.ymparisto(AK, AA, taivas=0.7, aurinko=7.0, aurinko_vari=(1.0, 0.64, 0.36), pilvet=0.6,
                sumu=dict(tiheys=0.004, korkeus=30.0, matala=0.006, matala_korkeus=1.5, vari=(0.8, 0.82, 0.88),
                          anisotropia=0.8, kohina=0.6, kohina_skaala=0.08))
    yc = -22.0
    xc = M.polun_x(yc) + 0.22
    zc = maa(xc, yc) + 0.13
    kohde = Vector((M.polun_x(yc + 14) - 0.2, yc + 14, maa(M.polun_x(yc + 14), yc + 14) + 1.0))

    def kam(f):
        t = (f - 1) / (k.pituus - 1)
        p = Vector((xc, yc - 0.15 * t, zc + 0.02 * t))
        return dict(pos=p, kohde=kohde + Vector((0, 0, 0.25 * t)), fokus=1.2 + 1.6 * Y.smoothstep(0.1, 0.9, t))
    k.kamera_ajo(kam, lens=20.0, fstop=2.0)
    h = hahmo_kuvaan(k, "viikinki-v2", "viikinki", viikinki=True)
    v = h.askelnopeus("walk")
    hidastus = 0.8
    h.esitys([H.Jakso("walk", -40, silmukka=True, nopeus=hidastus, siirtyma=0)])
    h.polku = polku_kavely(yc - 1.05, +1, v * hidastus, x_siirto=-0.55, alku=1)
    h.tuuli = tuuli_fn(0.35, suunta=(0.3, -1.0, 0.1))
    h.paista(1, k.pituus)
    kirves_kateen(k, h)
    k.sironta(Vector(kam(1)["pos"]), kohde, kulma_aste=60, lahi_sade=12.0, ruoho_sade=22.0,
              kerroin={"ruoho": 1.6, "kivet": 1.0})
    # pölyhiukkaset valossa
    k.hiutaleet((xc, yc + 3.0, zc + 1.0), (5.0, 7.0, 2.5), maara=1600, koko_hiutale=0.004,
                nopeus=(0.05, -0.02, -0.04), vari=(1.0, 0.85, 0.65), kirkkaus=1.5, pyorre=0.08)
    # heikko kylmä täyttö kameran takaa, ettei saapas ole täysin musta
    k.valo("tayte", "AREA", (xc + 0.5, yc - 2.0, zc + 1.0), (xc - 0.5, yc + 1.5, zc + 0.3), 25.0,
           vari=(0.6, 0.75, 1.0), koko=2.0, varjo=False)
    TAPAHTUMAT[k.nimi] = {"askeleet": askeleet(h, 1, k.pituus), "jalat": jalkojen_tarkistus(h, 1, k.pituus)}
    k.jalkikasittely(hehku=0.55, vinjetti=0.45)


def k3_kavely(k):
    """Viikinki kävelee kohti kameraa vastavalossa, kamera peruuttaa hitaasti."""
    AK, AA = 5.0, 12.0
    k.ymparisto(AK, AA, taivas=0.6, aurinko=8.0, aurinko_vari=(1.0, 0.66, 0.38), pilvet=0.6,
                sumu=dict(tiheys=0.0055, korkeus=35.0, matala=0.004, matala_korkeus=4.0, vari=(0.8, 0.82, 0.88),
                          anisotropia=0.8, kohina=0.55, kohina_skaala=0.05))
    h = hahmo_kuvaan(k, "viikinki-v2", "viikinki", viikinki=True)
    v = h.askelnopeus("walk")
    y0 = 6.0
    h.esitys([H.Jakso("walk", -40, silmukka=True, siirtyma=0)])
    h.polku = polku_kavely(y0, -1, v)
    h.tuuli = tuuli_fn(0.3, suunta=(0.2, -1.0, 0.0))
    h.paista(1, k.pituus)
    kirves_kateen(k, h)

    def kam(f):
        t = (f - 1) / (k.pituus - 1)
        pos, _ = h.polku(f)
        yk = pos.y - (6.2 - 1.6 * t)
        xk = M.polun_x(yk) + 0.5
        p = Vector((xk, yk, maa(xk, yk) + 1.35))
        kohde = pos + Vector((0, 0, 1.25))
        return dict(pos=p, kohde=kohde, fokus=(kohde - p).length, rulla=math.radians(0.6 * _kohina(f / 24, 3, 0.5)))
    k.kamera_ajo(kam, lens=55.0, fstop=1.8)
    k.sironta(Vector(kam(1)["pos"]), Vector(kam(1)["kohde"]), kulma_aste=50, lahi_sade=15.0, ruoho_sade=28.0)
    k.hiutaleet(tuple(h.polku(48)[0] + Vector((0, -1.0, 1.5))), (8.0, 10.0, 4.0), maara=2500,
                koko_hiutale=0.006, nopeus=(0.1, -0.05, -0.12), vari=(1.0, 0.9, 0.8), kirkkaus=0.8, pyorre=0.15)
    p0 = h.polku(48)[0]
    k.valo("tayte", "AREA", p0 + Vector((1.5, -4.0, 2.0)), p0 + Vector((0, 0, 1.2)), 80.0,
           vari=(0.55, 0.7, 1.0), koko=3.0, varjo=False)
    TAPAHTUMAT[k.nimi] = {"askeleet": askeleet(h, 1, k.pituus), "jalat": jalkojen_tarkistus(h, 1, k.pituus)}
    k.jalkikasittely(hehku=0.5, vinjetti=0.42)


def k4_sudet(k):
    """Pimeä metsä: hehkuvat silmät sumussa, kolme sutta astuu esiin."""
    AK, AA = 2.0, 20.0
    k.ymparisto(AK, AA, taivas=0.18, aurinko=1.2, aurinko_vari=(0.75, 0.8, 1.0), pilvet=0.9,
                sumu=dict(tiheys=0.014, korkeus=25.0, matala=0.02, matala_korkeus=2.0, vari=(0.55, 0.65, 0.8),
                          anisotropia=0.6, kohina=0.75, kohina_skaala=0.09),
                taivas_vari=(0.05, 0.08, 0.14, 0.6))
    cx, cy = 22.0, -34.0
    cz = maa(cx, cy) + 0.55
    kohde = Vector((24.0, -14.0, maa(24.0, -14.0) + 0.8))

    def kam(f):
        t = (f - 1) / (k.pituus - 1)
        p = Vector((cx, cy + 1.2 * t, cz + 0.05 * t))
        return dict(pos=p, kohde=kohde, fokus=(Vector((23.5, -22.0, 0)) - Vector((cx, cy, 0))).length - 1.3 * t)
    k.kamera_ajo(kam, lens=75.0, fstop=2.2)
    sudet = []
    for i, (x, y, viive, nop) in enumerate([(23.6, -18.0, 0, 0.62), (21.2, -14.5, 10, 0.58), (26.2, -15.0, 22, 0.6)]):
        h = hahmo_kuvaan(k, "susi", "susi%d" % i)
        vs = h.askelnopeus("walk", jalat=("frontFoot.L", "rearFoot.R"))
        h.esitys([H.Jakso("combat_idle", -40, silmukka=True, siirtyma=0),
                  H.Jakso("walk", 1 + viive, silmukka=True, nopeus=nop, siirtyma=8)])
        suunta = Vector((cx - x, cy - y, 0)).normalized()
        kulma = math.atan2(suunta.x, -suunta.y)

        def pf(f, x=x, y=y, viive=viive, nop=nop, vs=vs, suunta=suunta, kulma=kulma):
            d = vs * nop * max(0.0, f - 1 - viive - 4)
            px, py = x + suunta.x * d, y + suunta.y * d
            return Vector((px, py, maa(px, py) + 0.05)), kulma
        h.polku = pf
        h.paista(1, k.pituus)
        suden_silmat(k, h, kirkkaus=60.0)
        sudet.append(h)
    k.sironta(Vector((cx, cy, cz)), kohde, kulma_aste=40, lahi_sade=10.0, ruoho_sade=25.0,
              kerroin={"kuuset": 2.2, "ruoho": 0.6})
    # takaa siivilöityvä kylmä valo sumussa + heikko kuunvalo
    k.valo("takavalo", "SPOT", (24.0, 6.0, maa(24, 6) + 9.0), (23.5, -16.0, maa(23.5, -16) + 0.5), 60000.0,
           vari=(0.6, 0.72, 1.0), koko=0.5, tilavuus=1.0, kulma=40)
    k.scene.view_settings.exposure = 0.8
    TAPAHTUMAT[k.nimi] = {"murina": [8, 46]}
    k.jalkikasittely(hehku=0.6, vinjetti=0.5, kylma=1.6, lammin=0.0)


def k5_kasvot(k):
    """Lähikuva: viikinki pysähtyy, räpäyttää, katse ylös, kirves nousee kuvaan."""
    AK, AA = 4.5, 40.0
    k.ymparisto(AK, AA, taivas=0.5, aurinko=7.0, aurinko_vari=(1.0, 0.66, 0.4), pilvet=0.6,
                sumu=dict(tiheys=0.006, korkeus=30.0, matala=0.004, matala_korkeus=3.0, vari=(0.8, 0.83, 0.9),
                          anisotropia=0.75, kohina=0.5, kohina_skaala=0.06))
    y = -8.0
    x = M.polun_x(y)
    h = hahmo_kuvaan(k, "viikinki-v2", "viikinki", viikinki=True)
    # katsoo hieman kameran oikealle (itään, susien suuntaan)
    kulma = math.radians(-12)
    h.polku = paikallaan(x, y, kulma)
    # idle-klipin alussa pää kääntyy hitaasti hahmon vasemmalle (ääntä kohti), sitten taisteluasento
    h.esitys([H.Jakso("idle", -10, k0=88.0, nopeus=0.45, silmukka=True, siirtyma=0),
              H.Jakso("slash", 42, k0=0.0, nopeus=0.0, siirtyma=18)])
    # katse: ensin alas, ruudusta 24 ylös ja vasemmalle
    h.katse = lambda f: (math.radians(4 + 14 * Y.smoothstep(22, 30, f)),
                         math.radians(-10 + 18 * Y.smoothstep(22, 30, f)))
    h.lisat.append(hengitys)
    h.muodot = {"silmat_kiinni": [(1, 0), (17, 0), (19, 1), (22, 1), (24, 0)],
                "suu_auki": [(1, 0.05), (40, 0.05), (48, 0.35), (60, 0.2), (72, 0.25)]}
    h.tuuli = tuuli_fn(0.4, suunta=(0.5, -1.0, 0.0))
    h.paista(1, k.pituus)
    kirves_kateen(k, h)
    W = h.maailma(1)
    Mp = h.fk(h.poosi(1))
    paa_p = W @ Mp["mixamorig:Head"].translation + Vector((0, 0, 0.06))
    eteen = (W.to_3x3() @ Vector((0, -1, 0))).normalized()

    def kam(f):
        t = (f - 1) / (k.pituus - 1)
        d = 1.55 - 0.35 * Y.smoothstep(0, 1, t)
        sivu = eteen.cross(Vector((0, 0, 1))).normalized()
        p = paa_p + eteen * d + sivu * (0.35 - 0.1 * t) + Vector((0, 0, -0.12))
        kohde = paa_p + Vector((0, 0, -0.08)) + sivu * 0.06
        return dict(pos=p, kohde=kohde, fokus=(paa_p - p).length - 0.05)
    k.kamera_ajo(kam, lens=65.0, fstop=1.6)
    k.sironta(Vector(kam(1)["pos"]), paa_p, kulma_aste=55, lahi_sade=8.0, ruoho_sade=14.0)
    # lämmin reunavalo takaa-sivulta ja kylmä täyttö edestä
    k.valo("reuna", "AREA", paa_p + Vector((-1.6, 2.2, 0.6)), paa_p, 120.0, vari=(1.0, 0.7, 0.45), koko=0.8)
    k.valo("tayte", "AREA", paa_p + eteen * 2.0 + Vector((0.8, 0, 0.4)), paa_p, 22.0, vari=(0.55, 0.7, 1.0),
           koko=2.0, varjo=False)
    k.hiutaleet(tuple(paa_p + eteen * 0.6), (3.0, 3.0, 2.0), maara=700, koko_hiutale=0.004,
                nopeus=(0.08, -0.03, -0.06), vari=(1.0, 0.9, 0.8), kirkkaus=1.0, pyorre=0.06)
    TAPAHTUMAT[k.nimi] = {"kirves": 44}
    k.jalkikasittely(hehku=0.45, vinjetti=0.45)


def k6_karjaisu(k):
    """Vuoripeikko karjaisee polulla vastavalossa, kamera tärisee."""
    AK, AA = 4.0, 10.0
    k.ymparisto(AK, AA, taivas=0.55, aurinko=7.0, aurinko_vari=(1.0, 0.6, 0.35), pilvet=0.7,
                sumu=dict(tiheys=0.007, korkeus=30.0, matala=0.008, matala_korkeus=3.0, vari=(0.8, 0.82, 0.88),
                          anisotropia=0.78, kohina=0.6, kohina_skaala=0.05))
    yt = 32.0
    xt = M.polun_x(yt)
    h = hahmo_kuvaan(k, "vuoripeikko", "vuoripeikko")
    h.polku = paikallaan(xt, yt, math.radians(8))
    h.esitys([H.Jakso("roar", -10, k0=6.0, nopeus=1.0, silmukka=False, siirtyma=0)])
    h.paista(1, k.pituus)
    # peikon jalat maahan: alin piste ruudussa 1
    korjaa_maahan(h, 1)
    yk = yt - 8.5
    xk = M.polun_x(yk) - 0.6
    zk = maa(xk, yk) + 0.7
    kohde = Vector((xt, yt, maa(xt, yt) + 3.6))

    def kam(f):
        t = (f - 1) / (k.pituus - 1)
        tar = Y.smoothstep(10, 16, f) * (1 - Y.smoothstep(36, 48, f))
        ravistus = Vector((_kohina(f / 24, 11, 9.0), _kohina(f / 24, 12, 9.0), _kohina(f / 24, 13, 9.0))) * 0.06 * tar
        p = Vector((xk, yk + 0.5 * t, zk)) + ravistus
        return dict(pos=p, kohde=kohde + ravistus * 4, fokus=(kohde - p).length - 1.0,
                    rulla=math.radians(2.0 * tar * _kohina(f / 24, 14, 7.0)))
    k.kamera_ajo(kam, lens=24.0, fstop=2.8)
    k.sironta(Vector((xk, yk, zk)), kohde, kulma_aste=55, lahi_sade=12.0, ruoho_sade=22.0)
    k.hiutaleet((xt, yt - 3.0, maa(xt, yt) + 3.0), (10.0, 10.0, 6.0), maara=2000, koko_hiutale=0.007,
                nopeus=(0.0, 0.0, -0.4), vari=(0.9, 0.85, 0.8), kirkkaus=0.5, pyorre=0.2)
    k.valo("tayte", "AREA", (xk + 2.0, yk - 2.0, zk + 3.0), kohde, 300.0, vari=(0.55, 0.7, 1.0), koko=4.0,
           varjo=False)
    TAPAHTUMAT[k.nimi] = {"karjaisu": 8}
    k.jalkikasittely(hehku=0.55, vinjetti=0.45)


def korjaa_maahan(h, f):
    """Siirtää hahmoa pystysuunnassa niin, että verkon alin piste on maassa ruudussa f."""
    sc = bpy.context.scene
    dg = bpy.context.evaluated_depsgraph_get()
    # hahmo voi olla toisessa scenessä: lasketaan suoraan FK:lla jalkojen luista
    Mp = h.fk(h.poosi(f))
    W = h.maailma(f)
    jalat = [b for b in Mp if "Toe" in b or "Foot" in b]
    pienin = min((W @ Mp[b].translation).z for b in jalat)
    p = W.translation
    ero = maa(p.x, p.y) + 0.06 - pienin
    act = h.arm.animation_data.action
    for fc in act.layers[0].strips[0].channelbag(act.slots[0]).fcurves:
        if fc.data_path == "location" and fc.array_index == 2:
            for kp in fc.keyframe_points:
                kp.co[1] += ero
            fc.update()
    vanha = h.polku
    h.polku = lambda ff: (vanha(ff)[0] + Vector((0, 0, ero)), vanha(ff)[1])


def k7_isku(k):
    """Viikinki syöksyy ja iskee kirveellä kohti kameraa (peikon näkökulma)."""
    AK, AA = 4.0, 10.0
    k.ymparisto(AK, AA, taivas=0.6, aurinko=8.0, aurinko_vari=(1.0, 0.66, 0.4), pilvet=0.7,
                sumu=dict(tiheys=0.005, korkeus=30.0, matala=0.004, matala_korkeus=3.0, vari=(0.8, 0.82, 0.88),
                          anisotropia=0.75, kohina=0.5, kohina_skaala=0.05))
    k.scene.render.use_motion_blur = True
    yv = 27.2
    xv = M.polun_x(yv)
    h = hahmo_kuvaan(k, "viikinki-v2", "viikinki", viikinki=True)
    kulma = math.pi + math.radians(6)        # katsoo pohjoiseen (+Y), peikkoa kohti

    def pf(f):
        d = 1.4 * Y.smoothstep(2, 20, f)
        return Vector((xv - 0.1 * d, yv + d, maa(xv, yv + d))), kulma
    h.polku = pf
    h.esitys([H.Jakso("slash", -20, k0=0.0, nopeus=0.0, silmukka=False, siirtyma=0),
              H.Jakso("slash", 1, k0=2.0, nopeus=0.62, silmukka=False, siirtyma=4)])
    h.muodot = {"suu_auki": [(1, 0.2), (8, 0.9), (20, 0.8), (30, 0.3)],
                "silmat_kiinni": [(1, 0.0), (36, 0.0)]}
    h.katse = lambda f: (0.0, math.radians(8))
    h.tuuli = tuuli_fn(0.3, suunta=(0.0, -1.0, 0.0))
    h.paista(1, k.pituus)
    kirves_kateen(k, h)
    kp = Vector((xv + 0.3, yv + 3.3, maa(xv, yv + 3.3) + 1.75))

    def kam(f):
        t = (f - 1) / (k.pituus - 1)
        pos, _ = h.polku(f)
        kohde = pos + Vector((0.1, 0, 1.25))
        tar = Y.smoothstep(16, 22, f)
        ravistus = Vector((_kohina(f / 24, 21, 10.0), 0, _kohina(f / 24, 22, 10.0))) * 0.05 * tar
        return dict(pos=kp + Vector((0, 0.3 * t, 0)) + ravistus, kohde=kohde, fokus=(kohde - kp).length,
                    rulla=math.radians(-4.0 * t))
    k.kamera_ajo(kam, lens=28.0, fstop=2.4)
    k.sironta(kp, Vector((xv, yv, kp.z)), kulma_aste=55, lahi_sade=12.0, ruoho_sade=22.0)
    k.valo("tayte", "AREA", kp + Vector((1.5, 0.5, 1.0)), Vector((xv, yv, kp.z - 0.4)), 60.0,
           vari=(0.6, 0.75, 1.0), koko=2.0, varjo=False)
    k.hiutaleet((xv, yv + 1.5, kp.z - 0.5), (5.0, 5.0, 3.0), maara=900, koko_hiutale=0.005,
                nopeus=(0.05, -0.02, -0.1), vari=(1.0, 0.9, 0.8), kirkkaus=1.0, pyorre=0.1)
    TAPAHTUMAT[k.nimi] = {"heilautus": 12, "osuma": 21}
    k.jalkikasittely(hehku=0.5, vinjetti=0.45)


def k8_loppu(k):
    """Loppukuva: viikinki kalliolla vuonon yllä, aurinko nousee vuonon päästä. Otsikko päälle (koosta.py)."""
    AK, AA = 2.6, 2.0
    k.ymparisto(AK, AA, taivas=0.85, aurinko=7.0, aurinko_vari=(1.0, 0.6, 0.33), pilvet=0.8,
                sumu=dict(tiheys=0.0016, korkeus=120.0, matala=0.012, matala_korkeus=8.0, vari=(0.84, 0.85, 0.9),
                          anisotropia=0.72, kohina=0.6, kohina_skaala=0.008))
    # kallio rannalla
    kx, ky = -11.5, 24.0
    juuret, osat, _ = Y.tuo_glb("kivi-b", k.kok)
    kallio = next(o for o in osat if o.type == "MESH")
    kallio.name = k.nimi + "_kallio"
    kallio.scale = (3.2, 3.2, 2.6)
    kallio.rotation_euler = (0, 0, math.radians(30))
    kz = maa(kx, ky) - 0.6
    kallio.location = (kx, ky, kz)
    me = kallio.data
    # objekti ei ole arvioidussa scenessä, joten matriisi lasketaan itse
    Mw = Matrix.LocRotScale(kallio.location, kallio.rotation_euler, kallio.scale)
    korkein = max((Mw @ v.co).z for v in me.vertices)
    # lähin piste kallion keskeltä ylhäältä
    huippu_p = max((Mw @ v.co for v in me.vertices if ((Mw @ v.co).xy - Vector((kx, ky))).length < 0.5),
                   key=lambda p: p.z, default=Vector((kx, ky, korkein)))
    h = hahmo_kuvaan(k, "viikinki-v2", "viikinki", viikinki=True,
                     tuuli={"viitta": 1.6, "palmikko": 0.9, "olkain": 0.5, "helma": 0.5, "parta": 0.25})
    kulma = math.pi + math.radians(-35)      # katsoo pohjoisluoteeseen vuonolle
    h.polku = lambda f: (Vector((huippu_p.x, huippu_p.y, huippu_p.z - 0.03)), kulma)
    h.esitys([H.Jakso("idle", -60, k0=92.0, nopeus=0.0, silmukka=False, siirtyma=0)])
    h.lisat.append(hengitys)
    h.tuuli = tuuli_fn(1.3, suunta=(0.7, -0.6, 0.05), puuska=0.8)
    h.paista(1, k.pituus)
    kirves_kateen(k, h)
    vp = huippu_p + Vector((0, 0, 1.5))

    def kam(f):
        t = (f - 1) / (k.pituus - 1)
        s = Y.smoothstep(0, 1, t)
        p = vp + Vector((5.0 - 1.4 * s, -6.5 + 1.6 * s, -1.15 + 1.6 * s))
        kohde = vp + Vector((-30.0, 60.0, -4.0 + 6.0 * s))
        return dict(pos=p, kohde=kohde, fokus=(vp - p).length)
    k.kamera_ajo(kam, lens=30.0, fstop=4.0)
    k.sironta(Vector(kam(1)["pos"]), Vector(kam(1)["kohde"]), kulma_aste=60, lahi_sade=20.0, ruoho_sade=26.0)
    k.planaarinen_heijastus(keski=(-60, 200, 0.02), koko=1200)
    k.hiutaleet(tuple(vp + Vector((0, 2.0, 0))), (14.0, 14.0, 6.0), maara=2500, koko_hiutale=0.008,
                nopeus=(0.6, -0.4, -0.35), vari=(1.0, 1.0, 1.0), kirkkaus=0.3, pyorre=0.25)
    k.valo("tayte", "AREA", vp + Vector((4.0, -5.0, 1.0)), vp, 70.0, vari=(0.55, 0.7, 1.0), koko=3.0, varjo=False)
    TAPAHTUMAT[k.nimi] = {"otsikko": 14}
    k.jalkikasittely(hehku=0.55, vinjetti=0.4)


RAKENTAJAT = {"k1_ilma": k1_ilma, "k2_saappaat": k2_saappaat, "k3_kavely": k3_kavely, "k4_sudet": k4_sudet,
              "k5_kasvot": k5_kasvot, "k6_karjaisu": k6_karjaisu, "k7_isku": k7_isku, "k8_loppu": k8_loppu}


def tallenna_tapahtumat():
    os.makedirs(Y.ULOS, exist_ok=True)
    with open(os.path.join(Y.ULOS, "tapahtumat.json"), "w") as f:
        json.dump({"kuvat": KUVAT, "musta_tauko": MUSTA_TAUKO, "tapahtumat": TAPAHTUMAT}, f, indent=1)
