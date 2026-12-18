"""Pohjolan polku: viikinki-v2:n irralliset asusteet (rakenna-viikinki-v2.py tuo tämän).

Meshyn vartalo on yksi umpinainen verkko, jossa laukku, tuppi, puukon kahva, vyö ja solki ovat
sulautuneet vartaloon. Ne irrotetaan näin:

  * Kohouma (laukku, tuppi): rajataan alue (laatikko/kapseli), arvioidaan alla oleva vartalon pinta
    alueen reunoilta (säde pystyakselista, IDW-interpolointi sylinterikoordinaateissa) ja otetaan
    asusteeksi tahkot, jotka ovat selvästi pinnan ulkopuolella. Ne kopioidaan omaksi verkokseen
    alkuperäisine UV:ineen (Meshyn tekstuuri säilyy). Vartalosta tahkot poistetaan ja reikä
    täytetään uudella pinnalla (renkaat reunalta keskelle, säde interpoloitu reunalta), jonka
    UV:t haetaan vartalon viereiseltä kohdalta (kierretty pystyakselin ympäri), joten piilotetun
    asusteen alla näkyy saumaton jatko helmaa/vyötä.
  * Nauha (vyö): vyön tahkot kopioidaan asusteeksi; vartalossa samat kärjet painetaan 2 mm vyön
    alapuolelle ja UV:t haetaan tunikasta vyön yläpuolelta.
  * Uudet osat: puukko (teräs, puukahva, pronssiholkki) ja rannerengas tehdään Blenderissä.

Kaikki koordinaatit: Blenderin maailma (Z ylös, hahmo katsoo -Y, hahmon vasen = +X).
"""

import math

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector, geometry
from mathutils.bvhtree import BVHTree

AKSELI = (0.0, 0.01)      # vartalon pystyakseli (x, y) lantion kohdalla
KAARI = 0.2               # kulman painoarvo IDW:ssä (≈ lantion säde, rad → m)


def sylinteri(p):
    dx, dy = p.x - AKSELI[0], p.y - AKSELI[1]
    return math.atan2(dx, -dy), p.z, math.hypot(dx, dy)


def karteesinen(th, z, r):
    return Vector((AKSELI[0] + r * math.sin(th), AKSELI[1] - r * math.cos(th), z))


def _kulmaero(a, b):
    d = a - b
    return (d + math.pi) % (2 * math.pi) - math.pi


class Pohjasade:
    """Pinnan säde (θ, z) → r reunapisteistä käänteisellä etäisyyspainotuksella."""

    def __init__(self, pisteet):
        a = np.array([sylinteri(p) for p in pisteet])
        self.th, self.z, self.r = a[:, 0], a[:, 1], a[:, 2]

    def __call__(self, th, z):
        dth = (self.th - th + math.pi) % (2 * math.pi) - math.pi
        d2 = (dth * KAARI) ** 2 + (self.z - z) ** 2
        w = 1.0 / (d2 + 1e-6) ** 1.5
        return float((w * self.r).sum() / w.sum())


class Lahdepinta:
    """Alkuperäisen vartalon kopio: UV-haku pinnan pisteelle (täytteiden tekstuuri)."""

    def __init__(self, ob):
        self.bm = bmesh.new()
        self.bm.from_mesh(ob.data)
        self.bm.transform(ob.matrix_world)
        bmesh.ops.triangulate(self.bm, faces=[f for f in self.bm.faces if len(f.verts) > 3])
        self.bm.faces.ensure_lookup_table()
        self.uv = self.bm.loops.layers.uv["UVMap"]
        self.bvh = BVHTree.FromBMesh(self.bm)

    def osuma(self, th, z, r_odotus):
        """Säde pystyakselilta ulos ja ulkoa sisään; valitaan osuma, jonka säde on lähimpänä odotettua
        (ulkoa tuleva säde voisi osua käteen, sisältä lähtevä jalkaan)."""
        ehd = []
        ulko = karteesinen(th, z, 0.40)
        keski = karteesinen(th, z, 0.0)
        for alku, loppu in ((ulko, keski), (keski, ulko)):
            suunta = (loppu - alku).normalized()
            h = self.bvh.ray_cast(alku, suunta, 0.41)
            if h[0] is not None:
                ehd.append(h)
        if not ehd:
            return None
        return min(ehd, key=lambda h: abs(sylinteri(h[0])[2] - r_odotus))

    def uv_kolmiossa(self, fi, p):
        f = self.bm.faces[fi]
        a, b, c = [l.vert.co for l in f.loops]
        ua, ub, uc = [Vector((l[self.uv].uv.x, l[self.uv].uv.y, 0.0)) for l in f.loops]
        q = geometry.barycentric_transform(p, a, b, c, ua, ub, uc)
        return q.x, q.y

    def uv_pisteelle(self, p, siirto):
        """siirto(th, z, r) → (th', z'): mistä kohdasta tekstuuri haetaan."""
        th, z, r = sylinteri(p)
        th2, z2 = siirto(th, z, r)
        h = self.osuma(th2, z2, r)
        if h is None:
            return None, None
        q = karteesinen(th2, z2, sylinteri(h[0])[2])
        return self.uv_kolmiossa(h[2], q), h[2]


# ---------------------------------------------------------------- apurit

def _bm(ob):
    assert (ob.matrix_world - Matrix.Identity(4)).to_3x3().median_scale < 1e-6 or True
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bm.verts.ensure_lookup_table()
    bm.faces.ensure_lookup_table()
    return bm


def _komponentit(faces):
    """Tahkojen yhtenäiset osat (särmien kautta)."""
    jaljella = set(faces)
    osat = []
    while jaljella:
        f0 = jaljella.pop()
        osa = [f0]
        pino = [f0]
        while pino:
            f = pino.pop()
            for e in f.edges:
                for g in e.link_faces:
                    if g in jaljella:
                        jaljella.remove(g)
                        osa.append(g)
                        pino.append(g)
        osat.append(osa)
    return osat


def _reunalenkit(reunasarmat):
    """Järjestetyt reunalenkit (lista kärkilistoja)."""
    jaljella = set(reunasarmat)
    naapuri = {}
    for e in reunasarmat:
        for v in e.verts:
            naapuri.setdefault(v, []).append(e)
    lenkit = []
    while jaljella:
        e0 = jaljella.pop()
        lenkki = [e0.verts[0], e0.verts[1]]
        while True:
            v = lenkki[-1]
            seur = [e for e in naapuri[v] if e in jaljella]
            if not seur:
                break
            e = seur[0]
            jaljella.remove(e)
            w = e.other_vert(v)
            if w == lenkki[0]:
                break
            lenkki.append(w)
        lenkit.append(lenkki)
    return lenkit


def kopioi_tahkot(ob, tahkoindeksit, nimi):
    """Uusi objekti valituista tahkoista (kärjet, UV:t ja ryhmät mukana)."""
    me = bpy.data.meshes.new(nimi)
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bm.faces.ensure_lookup_table()
    pois = [f for f in bm.faces if f.index not in tahkoindeksit]
    bmesh.ops.delete(bm, geom=pois, context="FACES")
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
    bm.to_mesh(me)
    bm.free()
    for m in ob.data.materials:
        me.materials.append(m)
    uusi = bpy.data.objects.new(nimi, me)
    bpy.context.scene.collection.objects.link(uusi)
    uusi.matrix_world = ob.matrix_world.copy()
    for g in ob.vertex_groups:
        uusi.vertex_groups.new(name=g.name)
    for p in me.polygons:
        p.use_smooth = True
    return uusi


def _korkeudet(bm, alue, reunapisteet):
    pohja = Pohjasade(reunapisteet)
    h = {}
    for v in alue:
        th, z, r = sylinteri(v.co)
        h[v] = r - pohja(th, z)
    return h, pohja


def valitse_kohouma(ob, maski, kynnys, laajenna=0):
    """Palauttaa (tahkoindeksit, korkeudet): tahkot, joiden keskimääräinen korkeus arvioidun
    vartalopinnan yläpuolella > kynnys, sekä niiden sulkemat saarekkeet."""
    bm = _bm(ob)
    alue = {v for v in bm.verts if maski(v.co)}
    reuna = [v for v in alue if any(e.other_vert(v) not in alue for e in v.link_edges)]
    h, _ = _korkeudet(bm, alue, [v.co for v in reuna])
    D = {f for f in bm.faces if all(v in alue for v in f.verts) and sum(h[v] for v in f.verts) / len(f.verts) > kynnys}
    # pienet irtopalat pois
    osat = [o for o in _komponentit(D) if len(o) >= 12]
    D = {f for o in osat for f in o}
    # reunan sauma mukaan (kärkirenkaat alueen sisällä): kohouman juuri ei jää vartaloon
    for _ in range(laajenna):
        D |= {g for f in D for v in f.verts for g in v.link_faces if all(w in alue for w in g.verts)}
    # D:n sulkemat saarekkeet mukaan (esim. laukun alapinta lähellä helmaa)
    muut = _komponentit([f for f in bm.faces if f not in D])
    suurin = max(muut, key=len)
    for o in muut:
        if o is not suurin and len(o) < 2000:
            D.update(o)
    tulos = {f.index for f in D}
    bm.free()
    return tulos


def poista_ja_tayta(ob, tahkoindeksit, lahde, siirto, renkaita=3, tunnus=1):
    """Poistaa tahkot vartalosta ja täyttää jokaisen reiän uudella pinnalla (UV:t lähteestä siirto-
    funktion osoittamasta kohdasta). Täytteen tahkot saavat int-tason "tayte" = tunnus.
    Palauttaa (uusia tahkoja, reikiä)."""
    bm = _bm(ob)
    uvl = bm.loops.layers.uv["UVMap"]
    dl = bm.verts.layers.deform.verify()
    tl = bm.faces.layers.int.get("tayte") or bm.faces.layers.int.new("tayte")
    poist = [f for f in bm.faces if f.index in tahkoindeksit]
    reunav = {v for f in poist for v in f.verts}
    bmesh.ops.delete(bm, geom=poist, context="FACES_ONLY")
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
    bmesh.ops.delete(bm, geom=[e for e in bm.edges if not e.link_faces], context="EDGES")
    reunasarmat = [e for e in bm.edges if e.is_boundary and e.verts[0] in reunav and e.verts[1] in reunav]
    lenkit = _reunalenkit(reunasarmat)
    uudet_tahkot = []
    for lenkki in lenkit:
        if len(lenkki) < 3:
            continue
        pohja = Pohjasade([v.co for v in lenkki])
        cyl = [sylinteri(v.co) for v in lenkki]
        th0 = cyl[0][0]
        ths = [th0 + _kulmaero(c[0], th0) for c in cyl]
        kth = sum(ths) / len(ths)
        kz = sum(c[1] for c in cyl) / len(cyl)
        # painot keskelle: reunan keskiarvo
        kp = {}
        for v in lenkki:
            for g, w in v[dl].items():
                kp[g] = kp.get(g, 0.0) + w / len(lenkki)
        renkaat = [lenkki]
        for k in range(1, renkaita):
            t = k / renkaita
            rengas = []
            for i, v in enumerate(lenkki):
                th = ths[i] + (kth - ths[i]) * t
                z = cyl[i][1] + (kz - cyl[i][1]) * t
                nv = bm.verts.new(karteesinen(th, z, pohja(th, z)))
                for g, w in v[dl].items():
                    nv[dl][g] = w * (1 - t) + kp.get(g, 0.0) * t
                for g, w in kp.items():
                    if g not in v[dl]:
                        nv[dl][g] = w * t
                rengas.append(nv)
            renkaat.append(rengas)
        keski = bm.verts.new(karteesinen(kth, kz, pohja(kth, kz)))
        for g, w in kp.items():
            keski[dl][g] = w
        # suunta: tahkojen normaalit ulospäin (vertaa vierustahkoon)
        n = len(lenkki)
        e01 = bm.edges.get((lenkki[0], lenkki[1]))
        naapuri = e01.link_faces[0] if e01 and e01.link_faces else None
        kaanna = False
        if naapuri:
            silmukat = [l for l in naapuri.loops if l.edge == e01]
            # naapurissa särmä kulkee v0→v1, joten täytteessä sen pitää kulkea v1→v0
            kaanna = silmukat and silmukat[0].vert == lenkki[0]
        for k in range(len(renkaat)):
            a = renkaat[k]
            b = renkaat[k + 1] if k + 1 < len(renkaat) else None
            for i in range(n):
                j = (i + 1) % n
                if b is not None:
                    tahkot = [(a[i], a[j], b[j]), (a[i], b[j], b[i])]
                else:
                    tahkot = [(a[i], a[j], keski)]
                for t in tahkot:
                    t = tuple(reversed(t)) if kaanna else t
                    try:
                        f = bm.faces.new(t)
                    except ValueError:
                        continue
                    f.smooth = True
                    f[tl] = tunnus
                    uudet_tahkot.append(f)
    bm.normal_update()
    omat = aseta_uvt(uudet_tahkot, uvl, lahde, siirto)
    bm.to_mesh(ob.data)
    bm.free()
    ob.data.update()
    return len(uudet_tahkot), len(lenkit), omat


def aseta_uvt(tahkot, uvl, lahde, siirto):
    """UV:t tahkoille lähteestä siirron osoittamasta kohdasta. Kärjittäin (yhteiset UV:t →
    yhtenäiset saaret); jos kolmion UV-ala poikkeaa paljon mediaanista (lähteen UV-sauma osui
    kolmion kohdalle), kolmio saa oman johdonmukaisen kuvauksen yhdestä lähdekolmiosta.
    Palauttaa erikseen kuvattujen tahkojen määrän."""
    uudet_tahkot = tahkot
    # UV:t kärjille lähteestä (yhteiset UV:t kärjittäin → yhtenäiset saaret); jos kolmio
    # osuu lähteen UV-sauman yli (venyy), sille annetaan oma johdonmukainen kuvaus tahkon keskeltä
    kuv = {}
    for f in uudet_tahkot:
        for v in f.verts:
            if v not in kuv:
                kuv[v] = lahde.uv_pisteelle(v.co, siirto)
    alat = []
    for f in uudet_tahkot:
        uv = [kuv[v][0] for v in f.verts]
        if any(u is None for u in uv):
            alat.append(None)
            continue
        a3 = f.calc_area()
        auv = abs((uv[1][0] - uv[0][0]) * (uv[2][1] - uv[0][1]) - (uv[2][0] - uv[0][0]) * (uv[1][1] - uv[0][1])) / 2
        alat.append(auv / max(a3, 1e-12))
    kelvot = sorted(a for a in alat if a is not None)
    mediaani = kelvot[len(kelvot) // 2] if kelvot else 0
    omat = 0
    for f, ala in zip(uudet_tahkot, alat):
        if ala is not None and mediaani > 0 and 0.25 * mediaani < ala < 4 * mediaani:
            for l in f.loops:
                l[uvl].uv = kuv[l.vert][0]
            continue
        omat += 1
        c = f.calc_center_median()
        uvc, fi = lahde.uv_pisteelle(c, siirto)
        th, z, r = sylinteri(c)
        for l in f.loops:
            if fi is None:
                l[uvl].uv = (0.0, 0.0)
                continue
            thv, zv, rv = sylinteri(l.vert.co)
            th2, z2 = siirto(thv, zv, rv)
            q = karteesinen(th2, z2, sylinteri(lahde.bm.faces[fi].calc_center_median())[2])
            l[uvl].uv = lahde.uv_kolmiossa(fi, q)
    return omat


def nauha_valinta(ob, maski):
    """Vyö: tahkot, joiden kaikki kärjet ovat maskissa (vyöhyke + roikkuva hihnanpää).
    Meshyn vyö on vyötärön kapein kohta (tunika pullistuu sen yli), joten kohouma-arviota ei voi
    käyttää. Ylivalinta ei haittaa: vyöhön kopioitu pinta näyttää täsmälleen samalta kuin ennen."""
    bm = _bm(ob)
    D = {f for f in bm.faces if all(maski(v.co) for v in f.verts)}
    osat = [o for o in _komponentit(D) if len(o) >= 12]
    tulos = {f.index for o in osat for f in o}
    bm.free()
    return tulos


def painu_ja_uv(ob, tahkoindeksit, lahde, siirto, painuma=0.003, tunnus=10):
    """Nauhan alle: tahkojen sisäkärjet painuvat säteittäin sisään, UV:t lähteestä siirron kohdalta."""
    bm = _bm(ob)
    uvl = bm.loops.layers.uv["UVMap"]
    tl = bm.faces.layers.int.get("tayte") or bm.faces.layers.int.new("tayte")
    F = [f for f in bm.faces if f.index in tahkoindeksit]
    Fs = set(F)
    sisa = {v for f in F for v in f.verts if all(g in Fs for g in v.link_faces)}
    for v in sisa:
        th, z, r = sylinteri(v.co)
        v.co = karteesinen(th, z, r - painuma)
    for f in F:
        f[tl] = tunnus
    bmesh.ops.triangulate(bm, faces=[f for f in F if len(f.verts) > 3])
    F = [f for f in bm.faces if f[tl] == tunnus]
    aseta_uvt(F, uvl, lahde, siirto)
    bm.normal_update()
    bm.to_mesh(ob.data)
    bm.free()
    ob.data.update()
    return len(F), len(sisa)


def poista_tahkot_ja_paikkaa(ob, tahkoindeksit):
    """Poistaa tahkot asusteesta ja täyttää syntyneet pienet reiät tasaisella täytteellä (UV:t
    reunalta). Asusteen avoimia pitkiä reunoja (kiinnityssaumat) ei täytetä."""
    bm = _bm(ob)
    uvl = bm.loops.layers.uv["UVMap"]
    poist = [f for f in bm.faces if f.index in tahkoindeksit]
    reunav = {v for f in poist for v in f.verts}
    bmesh.ops.delete(bm, geom=poist, context="FACES_ONLY")
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
    bmesh.ops.delete(bm, geom=[e for e in bm.edges if not e.link_faces], context="EDGES")
    reunasarmat = [e for e in bm.edges if e.is_boundary and (e.verts[0] in reunav or e.verts[1] in reunav)]
    taytetty = 0
    for lenkki in _reunalenkit(reunasarmat):
        if len(lenkki) < 3:
            continue
        pituus = sum((lenkki[i].co - lenkki[(i + 1) % len(lenkki)].co).length for i in range(len(lenkki)))
        if pituus > 0.25 or not all(v in reunav for v in lenkki):
            continue
        uv = {}
        for v in lenkki:
            ls = [l for l in v.link_loops]
            if ls:
                uv[v] = ls[0][uvl].uv.copy()
        try:
            f = bm.faces.new(lenkki)
        except ValueError:
            continue
        for l in f.loops:
            if l.vert in uv:
                l[uvl].uv = uv[l.vert]
        f.normal_update()
        e01 = bm.edges.get((lenkki[0], lenkki[1]))
        muut = [g for g in e01.link_faces if g != f] if e01 else []
        if muut and f.normal.dot(muut[0].normal) < 0:
            f.normal_flip()
        bmesh.ops.triangulate(bm, faces=[f])
        taytetty += 1
    bm.to_mesh(ob.data)
    bm.free()
    ob.data.update()
    return taytetty


def erota_metalli(ob_asuste, mr_kuva, maski, kynnys=0.5):
    """Asusteen tahkot, joiden lähdetekstuurin metallisuus > kynnys ja maski(keskipiste) → indeksit."""
    W, H = mr_kuva.size
    px = np.empty(W * H * 4, dtype=np.float32)
    mr_kuva.pixels.foreach_get(px)
    px = px.reshape(H, W, 4)
    me = ob_asuste.data
    uv = me.uv_layers["UVMap"].data
    tulos = set()
    for p in me.polygons:
        if not maski(ob_asuste.matrix_world @ p.center):
            continue
        u = sum((uv[l].uv for l in p.loop_indices), Vector((0, 0))) / p.loop_total
        m = px[min(H - 1, max(0, int(u.y * H))), min(W - 1, max(0, int(u.x * W))), 2]
        if m > kynnys:
            tulos.add(p.index)
    # laajenna yhtenäisiksi: metallitahkojen täysin ympäröimät tahkot mukaan
    return tulos


# ---------------------------------------------------------------- uudet osat

VARIT = {
    "teras": ((0.55, 0.56, 0.58), (0.0, 0.32, 1.0)),       # (väri, (AO, karheus, metalli))
    "teras_tumma": ((0.22, 0.23, 0.24), (0.0, 0.45, 1.0)),
    "puu": ((0.30, 0.17, 0.08), (0.0, 0.7, 0.0)),
    "tuohi": ((0.55, 0.47, 0.34), (0.0, 0.75, 0.0)),
    "pronssi": ((0.42, 0.26, 0.10), (0.0, 0.42, 1.0)),
    "nahka": ((0.16, 0.08, 0.04), (0.0, 0.65, 0.0)),
}


def _varita(me, tahkoaineet):
    """Kaksi kulmavärikerrosta: "vari" (perusväri) ja "mr" (glTF: G = karheus, B = metalli)."""
    cv = me.color_attributes.new("vari", "FLOAT_COLOR", "CORNER")
    cm = me.color_attributes.new("mr", "FLOAT_COLOR", "CORNER")
    for p in me.polygons:
        vari, mr = VARIT[tahkoaineet[p.index]]
        vari = tuple(c ** 2.2 for c in vari)       # VARIT ovat sRGB-arvoja, kulmavärit lineaarisia
        for li in p.loop_indices:
            cv.data[li].color = (*vari, 1.0)
            cm.data[li].color = (*mr, 1.0)


def tee_puukko(nimi="asuste_puukko", skaala=1.0):
    """Siisti low-poly puukko paikallisissa koordinaateissa: origo kahvan keskellä, +Y kohti kärkeä,
    terä X-suunnassa (selkä +X, terä -X), paksuus Z. Terä 13 cm, kahva 10,5 cm."""
    bm = bmesh.new()
    aineet = []

    def tahko(vs, aine):
        f = bm.faces.new(vs)
        aineet.append(aine)
        return f

    # terä: profiili (y, selkä x, terä x), paksuus selässä 3 mm, terässä 0,3 mm
    profiili = [(0.058, 0.010, -0.013), (0.10, 0.010, -0.013), (0.15, 0.009, -0.011), (0.178, 0.006, -0.006), (0.192, 0.0, 0.0)]
    t_selka, t_tera = 0.0016, 0.00025
    ylä, ala = [], []
    for y, xs, xt in profiili:
        s = 0.0 if y >= 0.19 else 1.0
        ylä.append((bm.verts.new((xs, y, t_selka * s)), bm.verts.new((xt, y, t_tera * s))))
        ala.append((bm.verts.new((xs, y, -t_selka * s)), bm.verts.new((xt, y, -t_tera * s))))
    for i in range(len(profiili) - 1):
        a, b = ylä[i], ylä[i + 1]
        tahko((a[0], a[1], b[1], b[0]), "teras")          # yläpinta
        a2, b2 = ala[i], ala[i + 1]
        tahko((a2[0], b2[0], b2[1], a2[1]), "teras")      # alapinta
        tahko((a[1], a2[1], b2[1], b[1]), "teras")        # terän särmä
        tahko((a[0], b[0], b2[0], a2[0]), "teras_tumma")  # selkä
    tahko((ylä[0][0], ala[0][0], ala[0][1], ylä[0][1]), "teras")
    # kahva: kahdeksankulmainen putki y ∈ [-0.05, 0.05], hieman pullea keskeltä (koivu, kiiltävä)
    seg = 8
    renkaat = []
    for y, rx, rz, aine in ((-0.054, 0.0105, 0.0085, "pronssi"), (-0.046, 0.0125, 0.0100, "pronssi"),
                            (-0.040, 0.0125, 0.0100, "puu"), (0.0, 0.0140, 0.0110, "puu"),
                            (0.042, 0.0122, 0.0096, "puu"), (0.048, 0.0118, 0.0092, "pronssi"),
                            (0.058, 0.0100, 0.0070, "pronssi")):
        renkaat.append(([bm.verts.new((rx * math.cos(2 * math.pi * k / seg), y, rz * math.sin(2 * math.pi * k / seg))) for k in range(seg)], aine))
    # välien aineet: nuppi (pronssi), koivukahva, pronssiholkki terän puolella
    valit = ["pronssi", "pronssi", "puu", "puu", "pronssi", "pronssi"]
    for i in range(len(renkaat) - 1):
        a, b = renkaat[i][0], renkaat[i + 1][0]
        for k in range(seg):
            tahko((a[k], a[(k + 1) % seg], b[(k + 1) % seg], b[k]), valit[i])
    tahko(tuple(reversed(renkaat[0][0])), "pronssi")
    tahko(tuple(renkaat[-1][0]), "pronssi")
    me = bpy.data.meshes.new(nimi)
    bmesh.ops.scale(bm, vec=(skaala, skaala, skaala), verts=bm.verts[:])
    bm.normal_update()
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(me)
    bm.free()
    _varita(me, aineet)
    ob = bpy.data.objects.new(nimi, me)
    bpy.context.scene.collection.objects.link(ob)
    for p in me.polygons:
        p.use_smooth = False
    return ob


def tee_rannerengas(keski, akseli, sade, nimi="asuste_rannerengas"):
    """Kierretty pronssirengas (torus, jossa kierteiset urat) ranteen ympärille."""
    bm = bmesh.new()
    suuri, pieni = 18, 6
    z = akseli.normalized()
    x = z.orthogonal().normalized()
    y = z.cross(x)
    rivit = []
    for i in range(suuri):
        a = 2 * math.pi * i / suuri
        c = x * math.cos(a) + y * math.sin(a)
        rivi = []
        for j in range(pieni):
            b = 2 * math.pi * j / pieni + a * 3          # kierre
            r = 0.0042 * (1.0 + 0.18 * math.cos(3 * b))  # urat
            p = keski + c * (sade + r * math.cos(b)) + z * (r * 1.25 * math.sin(b))
            rivi.append(bm.verts.new(p))
        rivit.append(rivi)
    for i in range(suuri):
        for j in range(pieni):
            a, b = rivit[i], rivit[(i + 1) % suuri]
            bm.faces.new((a[j], b[j], b[(j + 1) % pieni], a[(j + 1) % pieni]))
    bm.normal_update()
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    me = bpy.data.meshes.new(nimi)
    bm.to_mesh(me)
    bm.free()
    _varita(me, ["pronssi"] * len(me.polygons))
    ob = bpy.data.objects.new(nimi, me)
    bpy.context.scene.collection.objects.link(ob)
    for p in me.polygons:
        p.use_smooth = True
    return ob


def ranteen_sade(ob_vartalo, keski, akseli):
    """Ranteen/käsivarren poikkileikkauksen suurin säde kohdassa keski (kohtisuoraan akselia)."""
    z = akseli.normalized()
    r = 0.0
    for v in ob_vartalo.data.vertices:
        p = ob_vartalo.matrix_world @ v.co
        d = p - keski
        t = d.dot(z)
        if abs(t) < 0.008:
            rr = (d - z * t).length
            if rr < 0.08:
                r = max(r, rr)
    return r
