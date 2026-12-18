"""Hahmot elokuvaan: GLB-tuonti, klippien sekoitus, juuriliike, jousiluut ja paisto avainkehyksiksi.

Hahmon esitys kuvataan "esityksenä" (lista jaksoja). Jokaiselle ruudulle lasketaan asento suoraan
klippien F-käyristä (ei NLA:ta), sekoitetaan edelliseen jaksoon pehmeästi ja paistetaan yhdeksi
actioniksi. Viikingin jousiluut (viitta, helma, olkaimen sudenpää, palmikko, parta) simuloidaan
samalla 60 Hz:n askeleella kuin pelissä (src/jousiluut.js) ja paistetaan samaan actioniin.

Koordinaatit: Blender (Z ylös). Jousiluiden asetukset ovat glTF-koordinaateissa (Y ylös, +Z eteen):
glTF (x, y, z) → Blender (x, -z, y).
"""

import json
import math

import bpy
from mathutils import Euler, Matrix, Quaternion, Vector

import yhteiset as Y

YKSI = Quaternion((1, 0, 0, 0))


def gltf(p):
    return Vector((p[0], -p[2], p[1]))


class Jakso:
    """Yksi esityksen jakso.

    klippi: klipin nimi; alku: kuvan ruutu, josta jakso alkaa; k0: klipin ruutu jakson alussa;
    nopeus: klipin ruutuja per kuvan ruutu; silmukka: toistetaanko; siirtyma: sekoitus edellisestä (ruutuja);
    k1: klipin viimeinen käytettävä ruutu (oletus klipin loppu), jonka jälkeen asento pysähtyy.
    """

    def __init__(self, klippi, alku, k0=0.0, nopeus=1.0, silmukka=False, siirtyma=6, k1=None):
        self.klippi, self.alku, self.k0, self.nopeus = klippi, alku, k0, nopeus
        self.silmukka, self.siirtyma, self.k1 = silmukka, siirtyma, k1


class Hahmo:
    def __init__(self, malli, kokoelma, nimi=None):
        juuret, objektit, _ = Y.tuo_glb(malli, kokoelma)
        self.malli = malli
        self.objektit = objektit
        self.arm = next(o for o in objektit if o.type == "ARMATURE")
        if nimi:
            self.arm.name = nimi
        self.verkot = [o for o in objektit if o.type == "MESH"]
        ad = self.arm.animation_data
        self.klipit = {}
        for tr in list(ad.nla_tracks):
            for st in tr.strips:
                self.klipit[tr.name] = st.action
            ad.nla_tracks.remove(tr)
        if ad.action:
            # aktiivinen action on myös NLA-raidalla nimellä ilman päätettä
            nimi0 = ad.action.name.split(".")[0]
            self.klipit.setdefault(nimi0, ad.action)
        ad.action = None
        self.arm.data.pose_position = "POSE"
        luut = self.arm.data.bones
        self.lepo = {b.name: b.matrix_local.copy() for b in luut}
        self.vanhempi = {b.name: (b.parent.name if b.parent else None) for b in luut}
        self.suhde = {}
        for b in luut:
            if b.parent:
                self.suhde[b.name] = self.lepo[b.parent.name].inverted() @ self.lepo[b.name]
            else:
                self.suhde[b.name] = self.lepo[b.name].copy()
        # luut järjestyksessä vanhemmat ensin
        jarj, kayty = [], set()

        def lisaa(n):
            if n in kayty:
                return
            p = self.vanhempi[n]
            if p:
                lisaa(p)
            kayty.add(n)
            jarj.append(n)

        for b in luut:
            lisaa(b.name)
        self.jarjestys = jarj
        self._kayrat = {}
        self.jakso_lista = []
        self.polku = None           # f -> (Vector sijainti, kulma Z:n ympäri)
        self.lisat = []             # f, poosi -> None (muokkaa poosia)
        self.jousi = None
        self.tuuli = None           # t (s) -> Vector (Blender, m/s-tyyppinen voima)
        self.muodot = {}            # muotoavaimen nimi -> [(ruutu, arvo)]
        self.katse = None           # f -> (kaanto, nyokkays) radiaaneina
        self.silmaluut = []

    # ----- klipit
    def kayrat(self, klippi):
        k = self._kayrat.get(klippi)
        if k:
            return k
        act = self.klipit[klippi]
        cb = act.layers[0].strips[0].channelbags[0]
        k = {}
        for fc in cb.fcurves:
            if not fc.data_path.startswith('pose.bones["'):
                continue
            luu = fc.data_path.split('"')[1]
            omin = fc.data_path.rsplit(".", 1)[1]
            k.setdefault(luu, {}).setdefault(omin, {})[fc.array_index] = fc
        k = (k, act.frame_range[0], act.frame_range[1])
        self._kayrat[klippi] = k
        return k

    def klipin_pituus(self, klippi):
        _, a, b = self.kayrat(klippi)
        return b - a

    def poosi_klipista(self, klippi, t, silmukka):
        k, a, b = self.kayrat(klippi)
        L = b - a
        if silmukka and L > 0:
            t = a + ((t - a) % L)
        else:
            t = min(max(t, a), b)
        p = {}
        for luu, om in k.items():
            loc = om.get("location")
            rot = om.get("rotation_quaternion")
            sc = om.get("scale")
            lv = Vector([loc[i].evaluate(t) if loc and i in loc else 0.0 for i in range(3)])
            q = Quaternion([rot[i].evaluate(t) if rot and i in rot else (1.0 if i == 0 else 0.0) for i in range(4)])
            q.normalize()
            sv = Vector([sc[i].evaluate(t) if sc and i in sc else 1.0 for i in range(3)])
            p[luu] = (lv, q, sv)
        return p

    @staticmethod
    def sekoita(p1, p2, w):
        if w <= 0:
            return p1
        if w >= 1:
            return p2
        out = {}
        for luu in set(p1) | set(p2):
            a = p1.get(luu, (Vector(), YKSI, Vector((1, 1, 1))))
            b = p2.get(luu, (Vector(), YKSI, Vector((1, 1, 1))))
            qb = b[1].copy()
            if a[1].dot(qb) < 0:
                qb.negate()
            out[luu] = (a[0].lerp(b[0], w), a[1].slerp(qb, w), a[2].lerp(b[2], w))
        return out

    # ----- esitys
    def esitys(self, jaksot):
        self.jakso_lista = sorted(jaksot, key=lambda j: j.alku)

    def _jakson_poosi(self, j, f):
        _, a, b = self.kayrat(j.klippi)
        t = a + j.k0 + (f - j.alku) * j.nopeus
        if j.k1 is not None and not j.silmukka:
            t = min(t, a + j.k1)
        return self.poosi_klipista(j.klippi, t, j.silmukka)

    def poosi(self, f):
        js = self.jakso_lista
        i = 0
        for n, j in enumerate(js):
            if j.alku <= f:
                i = n
        p = self._jakson_poosi(js[i], f)
        d = f - js[i].alku
        if i > 0 and js[i].siirtyma > 0 and d < js[i].siirtyma:
            w = Y.smoothstep(0, 1, max(0.0, d) / js[i].siirtyma)
            p = self.sekoita(self._jakson_poosi(js[i - 1], f), p, w)
        for fn in self.lisat:
            fn(f, p)
        return p

    # ----- kinematiikka
    def kanta(self, p, luu):
        v = p.get(luu)
        if v is None:
            return Matrix.Identity(4)
        loc, q, sc = v
        m = q.to_matrix().to_4x4()
        m[0][0] *= sc[0]; m[1][0] *= sc[0]; m[2][0] *= sc[0]
        m[0][1] *= sc[1]; m[1][1] *= sc[1]; m[2][1] *= sc[1]
        m[0][2] *= sc[2]; m[1][2] *= sc[2]; m[2][2] *= sc[2]
        m.translation = loc
        return m

    def fk(self, p):
        """Luiden asentomatriisit armatuurin koordinaateissa."""
        M = {}
        for luu in self.jarjestys:
            v = self.vanhempi[luu]
            k = self.kanta(p, luu)
            M[luu] = (M[v] @ self.suhde[luu] @ k) if v else (self.suhde[luu] @ k)
        return M

    def maailma(self, f):
        if self.polku is None:
            return self.arm.matrix_world.copy()
        pos, kulma = self.polku(f)
        return Matrix.Translation(pos) @ Matrix.Rotation(kulma, 4, "Z")

    # ----- askelnopeus
    def askelnopeus(self, klippi, jalat=("mixamorig:LeftToeBase", "mixamorig:RightToeBase")):
        """Kävelyklipin luonnollinen nopeus (m / ruutu): maassa oleva jalka liikkuu taaksepäin."""
        L = self.klipin_pituus(klippi)
        N = int(L * 4)
        nopeudet = []
        for jalka in jalat:
            ps = []
            for i in range(N + 1):
                t = L * i / N
                M = self.fk(self.poosi_klipista(klippi, self.kayrat(klippi)[1] + t, True))
                ps.append(M[jalka].translation.copy())
            zmin = min(q.z for q in ps)
            for i in range(1, N + 1):
                if ps[i].z < zmin + 0.025 and ps[i - 1].z < zmin + 0.025:
                    nopeudet.append(abs(ps[i].y - ps[i - 1].y) / (L / N))
        nopeudet.sort()
        return nopeudet[len(nopeudet) // 2] if nopeudet else 0.0

    def jalkojen_korkeus(self, f, jalat=("mixamorig:LeftToeBase", "mixamorig:RightToeBase",
                                         "mixamorig:LeftFoot", "mixamorig:RightFoot")):
        M = self.fk(self.poosi(f))
        return min(M[j].translation.z for j in jalat if j in M)

    # ----- paisto
    def paista(self, f0, f1, ali=None):
        """Paistaa ruudut f0..f1 (mukaan lukien) actioniksi. Jousiluut simuloidaan 60 Hz:llä."""
        arm = self.arm
        ruudut = list(range(f0, f1 + 1))
        tulos = {}
        jousi = self.jousi
        if jousi:
            jousi.nollaa()
            askel = jousi.askel
            # esilämmitys: puoli sekuntia ennen ensimmäistä ruutua, jotta viitta on jo asettunut
            t = (f0 - (ali if ali is not None else 12)) / Y.FPS
            for fr in ruudut:
                tf = fr / Y.FPS
                while t <= tf + 1e-9:
                    f = t * Y.FPS
                    tuuli = self.tuuli(t) if self.tuuli else None
                    jousi.simuloi(self, self.poosi(f), self.maailma(f), askel, tuuli)
                    t += askel
                p = self.poosi(fr)
                jousi.kirjoita(p)
                tulos[fr] = (p, self.maailma(fr))
        else:
            for fr in ruudut:
                tulos[fr] = (self.poosi(fr), self.maailma(fr))
        self._kirjoita_action(tulos)

    def _kirjoita_action(self, tulos):
        arm = self.arm
        ruudut = sorted(tulos)
        act = bpy.data.actions.new(arm.name + "_esitys")
        slot = act.slots.new(id_type="OBJECT", name=arm.name)
        layer = act.layers.new("esitys")
        strip = layer.strips.new(type="KEYFRAME")
        cb = strip.channelbag(slot, ensure=True)
        luut = set()
        for fr in ruudut:
            luut |= set(tulos[fr][0].keys())
        for pb in arm.pose.bones:
            pb.rotation_mode = "QUATERNION"

        def kayra(polku, ind, arvot, ryhma):
            fc = cb.fcurves.new(polku, index=ind, group_name=ryhma)
            fc.keyframe_points.add(len(ruudut))
            co = []
            for fr, a in zip(ruudut, arvot):
                co += [fr, a]
            fc.keyframe_points.foreach_set("co", co)
            fc.keyframe_points.foreach_set("interpolation", [1] * len(ruudut))  # LINEAR
            fc.update()

        for luu in sorted(luut):
            if luu not in arm.pose.bones:
                continue
            P = 'pose.bones["%s"].' % luu
            locs = [tulos[fr][0].get(luu, (Vector(), YKSI, Vector((1, 1, 1)))) for fr in ruudut]
            # kvaterniot samalle puolelle (ei hyppyjä interpoloinnissa)
            qs = []
            ed = None
            for v in locs:
                q = v[1].copy()
                if ed is not None and ed.dot(q) < 0:
                    q.negate()
                qs.append(q)
                ed = q
            for i in range(3):
                kayra(P + "location", i, [v[0][i] for v in locs], luu)
            for i in range(4):
                kayra(P + "rotation_quaternion", i, [q[i] for q in qs], luu)
            if any(abs(v[2][i] - 1) > 1e-4 for v in locs for i in range(3)):
                for i in range(3):
                    kayra(P + "scale", i, [v[2][i] for v in locs], luu)
        # objektin liike
        arm.rotation_mode = "XYZ"
        sij = [tulos[fr][1].to_translation() for fr in ruudut]
        rot = []
        ed = None
        for fr in ruudut:
            e = tulos[fr][1].to_euler("XYZ", ed) if ed else tulos[fr][1].to_euler("XYZ")
            rot.append(e)
            ed = e
        for i in range(3):
            kayra("location", i, [v[i] for v in sij], "Objekti")
            kayra("rotation_euler", i, [v[i] for v in rot], "Objekti")
        if not arm.animation_data:
            arm.animation_data_create()
        arm.animation_data.action = act
        arm.animation_data.action_slot = slot
        # muotoavaimet
        for o in self.verkot:
            ks = o.data.shape_keys
            if not ks:
                continue
            for nimi, avaimet in self.muodot.items():
                kb = ks.key_blocks.get(nimi)
                if not kb:
                    continue
                for fr, arvo in avaimet:
                    kb.value = arvo
                    kb.keyframe_insert("value", frame=fr)
        return act


class Jousiluut:
    """src/jousiluut.js Pythonina (Blenderin luut, armatuurin koordinaatit + objektin maailmamatriisi)."""

    def __init__(self, h, A, tuulikerroin=None):
        self.h = h
        self.askel = A.get("askel", 1 / 60)
        L = h.lepo
        self.tormaajat = {}
        for t in A.get("tormaajat", []):
            b = t["luu"]
            if b not in L:
                continue
            inv = L[b].inverted()
            self.tormaajat[t["nimi"]] = dict(
                luu=b, kapseli=t["tyyppi"] == "kapseli", sade=t["sade"],
                a=inv @ gltf(t["keski"]), b=(inv @ gltf(t["loppu"])) if t.get("loppu") else None)
        self.ketjut = []
        self.jousiluut = set()
        tk = tuulikerroin or {}
        for k in A["ketjut"]:
            luut = k["luut"]
            if any(b not in L for b in luut):
                continue
            ketju = dict(nimi=k["nimi"], juuri=h.vanhempi[luut[0]], ed=None,
                         seuranta=k.get("seuranta", 0.6), nivelet=[],
                         tuuli=tk.get(k["nimi"].split("_")[0], 0.0))
            maksimi = math.cos(math.radians(k.get("maksimikulma", 150)))
            for i, b in enumerate(luut):
                inv = L[b].inverted()
                if i + 1 < len(luut):
                    karki = inv @ L[luut[i + 1]].translation
                elif k.get("hanta"):
                    karki = inv @ gltf(k["hanta"])
                else:
                    karki = Vector((0, 0.1, 0))
                pituus = karki.length or 1e-4
                ketju["nivelet"].append(dict(
                    luu=b, akseli=karki / pituus, pituus=pituus, maksimi=maksimi,
                    jaykkyys=k.get("jaykkyys", 1.0), painovoima=k.get("painovoima", 0.0),
                    vaimennus=k.get("vaimennus", 0.4), sade=k.get("sade", 0.02),
                    tormaajat=[n for n in k.get("tormaajat", []) if n in self.tormaajat],
                    nyk=None, ed=None, q=YKSI.copy()))
                self.jousiluut.add(b)
            self.ketjut.append(ketju)

    def nollaa(self):
        for k in self.ketjut:
            k["ed"] = None
            for n in k["nivelet"]:
                n["nyk"] = n["ed"] = None
                n["q"] = YKSI.copy()

    def _poosi_jousilla(self, p):
        for k in self.ketjut:
            for n in k["nivelet"]:
                v = p.get(n["luu"])
                loc = v[0] if v else Vector()
                p[n["luu"]] = (loc, n["q"], Vector((1, 1, 1)))

    def kirjoita(self, p):
        self._poosi_jousilla(p)

    def simuloi(self, h, p, W, dt, tuuli):
        p = dict(p)
        # jousiluut lepoon ennen FK:ta, sitten nykyiset kierrot (törmääjät helmoissa)
        self._poosi_jousilla(p)
        M = h.fk(p)
        Mw = {b: W @ m for b, m in M.items()}
        # törmääjät maailmassa
        tw = {}
        for nimi, t in self.tormaajat.items():
            m = Mw[t["luu"]]
            tw[nimi] = (m @ t["a"], (m @ t["b"]) if t["kapseli"] else None, t["sade"])
        alas = Vector((0, 0, -1))
        for k in self.ketjut:
            juuri = Mw[k["juuri"]]
            if k["ed"] is not None:
                dM = juuri @ k["ed"].inverted()
                siirto = (juuri.translation - k["ed"].translation).length
                kulma = dM.to_quaternion().angle
                if siirto > max(0.12, 10 * dt) or kulma > 0.6:
                    for n in k["nivelet"]:
                        if n["nyk"] is not None:
                            n["nyk"] = dM @ n["nyk"]
                            n["ed"] = dM @ n["ed"]
                elif k["seuranta"] > 0:
                    d = (juuri.translation - k["ed"].translation) * k["seuranta"]
                    for n in k["nivelet"]:
                        if n["nyk"] is not None:
                            n["nyk"] = n["nyk"] + d
                            n["ed"] = n["ed"] + d
            k["ed"] = juuri.copy()
            vanh = Mw[h.vanhempi[k["nivelet"][0]["luu"]]]
            for n in k["nivelet"]:
                b = n["luu"]
                lepoM = vanh @ h.suhde[b]                    # nivel lepokierrossa
                pPos = lepoM.translation
                qA = lepoM.to_quaternion()
                skaala = lepoM.to_scale().x
                Lm = n["pituus"] * skaala
                if n["nyk"] is None:
                    n["nyk"] = lepoM @ (n["akseli"] * n["pituus"])
                    n["ed"] = n["nyk"].copy()
                nyk, ed = n["nyk"], n["ed"]
                seur = nyk + (nyk - ed) * (1 - n["vaimennus"])
                apu = qA @ n["akseli"]
                seur = seur + apu * (n["jaykkyys"] * dt * Lm / 0.25)
                seur = seur + alas * (n["painovoima"] * dt * Lm / 0.25)
                if tuuli is not None and k["tuuli"]:
                    seur = seur + tuuli * (k["tuuli"] * dt * Lm / 0.25)
                s = seur - pPos
                seur = pPos + s * (Lm / (s.length or 1))
                suunta = (seur - pPos) / Lm
                c = suunta.dot(apu)
                if c < n["maksimi"]:
                    v = suunta - apu * c
                    l = v.length
                    v = v / l if l > 1e-6 else Vector((1, 0, 0))
                    sn = math.sqrt(max(0.0, 1 - n["maksimi"] ** 2))
                    seur = pPos + apu * (n["maksimi"] * Lm) + v * (sn * Lm)
                for tn in n["tormaajat"]:
                    a, bb, r0 = tw[tn]
                    if bb is not None:
                        ab = bb - a
                        l2 = ab.length_squared
                        sp = (seur - a).dot(ab) / l2 if l2 > 1e-12 else 0.0
                        sp = min(1.0, max(0.0, sp))
                        keski = a + ab * sp
                    else:
                        keski = a
                    d = seur - keski
                    r = r0 * skaala + n["sade"] * skaala
                    if d.length_squared < r * r and d.length_squared > 1e-12:
                        seur = keski + d * (r / d.length)
                s = seur - pPos
                seur = pPos + s * (Lm / (s.length or 1))
                n["ed"] = nyk
                n["nyk"] = seur
                dl = (qA.inverted() @ (seur - pPos)).normalized()
                n["q"] = n["akseli"].rotation_difference(dl)
                vanh = lepoM @ n["q"].to_matrix().to_4x4()


def viikinki(kokoelma, nimi="viikinki", tuulikerroin=None):
    h = Hahmo("viikinki-v2", kokoelma, nimi)
    A = json.loads(bpy.context.scene.get("jousiluut") or "{}")
    if not A:
        # tuonti kirjoittaa scenen extrat aktiiviseen sceneen; luetaan tiedostosta varmuudeksi
        import os
        with open(os.path.join(Y.REPO, "tools", "putki", "jousiluut", "viikinki-v2.json")) as f:
            A = json.load(f)
    h.jousi = Jousiluut(h, A, tuulikerroin or {"viitta": 1.0, "palmikko": 0.5, "olkain": 0.3,
                                               "helma": 0.25, "parta": 0.15})
    h.silmaluut = [A["silmat"][k] for k in ("V", "O") if k in A.get("silmat", {})]
    # kasvot: katse lisätään poosiin
    def katse(f, p):
        if not h.katse:
            return
        kaanto, nyok = h.katse(f)
        R = Matrix.Rotation(kaanto, 3, "Z") @ Matrix.Rotation(-nyok, 3, "X")
        for b in h.silmaluut:
            Rl = h.lepo[b].to_quaternion()
            q = Rl.inverted() @ R.to_quaternion() @ Rl
            v = p.get(b)
            p[b] = (v[0] if v else Vector(), q, Vector((1, 1, 1)))
    h.lisat.append(katse)
    return h


def lisaa_kierto(p, luu, q):
    """Lisää kierron luun nykyiseen asentoon (luun omassa kehyksessä)."""
    v = p.get(luu, (Vector(), YKSI.copy(), Vector((1, 1, 1))))
    p[luu] = (v[0], v[1] @ q, v[2])
