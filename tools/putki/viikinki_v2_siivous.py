"""Pohjolan polku: viikinki-v2:n painojen ja klippien siivous (rakenna-viikinki-v2.py tuo tämän).

Miksi: Meshyn automaattinen riggaus (include_fingers) jättää sormiin ristipainoja (yhden kärjen
painot jakautuvat 2–3 eri sormelle, ~200 kärkeä kädessä), ja vartalon painot ovat kohinaisia
(kainalot, lantio, selkä). Klippien sormiluissa on kiertoa luun pituusakselin ympäri (jopa 47°),
sivuttaistaivutusta keski- ja kärkinivelissä (joita oikea sormi ei tee) ja yli 100° taivutuksia.
Nämä repivät nyrkin kolmioita.

Kokeiltu ja hylätty (venymämittari, kaikki 12 klippiä): sormen valinta lähimmän luun tai pinnan
geodeettisen etäisyyden mukaan (Meshyn sormiluut ovat 1–1,5 cm sivussa sormien keskilinjasta ja
vierekkäiset sormet on paikoin yhdistetty samaan verkkoon, joten kova jako repi enemmän),
vasemman/oikean puolen luiden karsinta keskilinjalla (lantio ja haarus repesivät) ja olkavarren
painon siirto selästä (kainalo venyi enemmän).

Kaikki funktiot toimivat Blenderin maailmakoordinaateissa (Z ylös, hahmo katsoo -Y, vasen = +X).
"""

import math

import numpy as np
from mathutils import Quaternion, Vector

MX = "mixamorig:"
SORMET = ("Thumb", "Index", "Middle", "Ring", "Pinky")


def _smooth(a, b, x):
    """Vektoroitu smoothstep (a > b sallittu: laskeva)."""
    t = np.clip((x - a) / (b - a), 0.0, 1.0)
    return t * t * (3 - 2 * t)


# ---------------------------------------------------------------- painomatriisi

def lue_painot(ob, arm):
    """Palauttaa (W, luut): W[v, b] = kärjen v paino luulle b. Vain luiden nimiset ryhmät."""
    luut = [b.name for b in arm.data.bones]
    sarake = {n: i for i, n in enumerate(luut)}
    ryhma = {g.index: sarake.get(g.name) for g in ob.vertex_groups}
    W = np.zeros((len(ob.data.vertices), len(luut)))
    for v in ob.data.vertices:
        for g in v.groups:
            c = ryhma.get(g.group)
            if c is not None and g.weight > 0:
                W[v.index, c] = g.weight
    return W, luut


def kirjoita_painot(ob, W, luut, maks=4, raja=1e-3):
    """Kirjoittaa painot takaisin: enintään `maks` suurinta per kärki, normalisoitu."""
    W = W.copy()
    W[W < raja] = 0.0
    if W.shape[1] > maks:
        kynnys = -np.sort(-W, axis=1)[:, maks - 1:maks]
        # tasapelit: säilytä vain `maks` ensimmäistä
        W[W < kynnys] = 0.0
    summa = W.sum(1, keepdims=True)
    summa[summa == 0] = 1.0
    W /= summa
    for n in luut:
        if n not in ob.vertex_groups:
            ob.vertex_groups.new(name=n)
    ryhmat = [ob.vertex_groups[n] for n in luut]
    luunimet = set(luut)
    for v in ob.data.vertices:
        for gi in [g.group for g in v.groups if ob.vertex_groups[g.group].name in luunimet]:
            ob.vertex_groups[gi].remove([v.index])
    for vi, rivi in enumerate(W):
        nz = np.nonzero(rivi)[0]
        if len(nz) > maks:
            nz = nz[np.argsort(-rivi[nz])[:maks]]
            rivi = rivi.copy()
            s = rivi[nz].sum()
            for c in nz:
                ryhmat[c].add([vi], float(rivi[c] / s), "REPLACE")
            continue
        for c in nz:
            ryhmat[c].add([vi], float(rivi[c]), "REPLACE")
    return W


def _sarmat(ob):
    e = np.zeros(len(ob.data.edges) * 2, dtype=np.int64)
    ob.data.edges.foreach_get("vertices", e)
    return e.reshape(-1, 2)


def _paikat(ob):
    co = np.zeros(len(ob.data.vertices) * 3)
    ob.data.vertices.foreach_get("co", co)
    co = co.reshape(-1, 3)
    M = np.array(ob.matrix_world)
    return co @ M[:3, :3].T + M[:3, 3]


def _tasoita(X, E, maski, kierrokset, alfa):
    """Laplace-tasoitus riveille, joilla maski on tosi (naapurien keskiarvo kaikista naapureista)."""
    n = len(X)
    aste = np.zeros(n)
    np.add.at(aste, E[:, 0], 1)
    np.add.at(aste, E[:, 1], 1)
    aste[aste == 0] = 1
    for _ in range(kierrokset):
        S = np.zeros_like(X)
        np.add.at(S, E[:, 0], X[E[:, 1]])
        np.add.at(S, E[:, 1], X[E[:, 0]])
        ka = S / aste[:, None] if X.ndim == 2 else S / aste
        X = np.where(maski[:, None] if X.ndim == 2 else maski, X * (1 - alfa) + ka * alfa, X)
    return X


# ---------------------------------------------------------------- vartalo

def tasoita_painot(ob, W, suojaa, kierrokset=3, alfa=0.5):
    """Kevyt Laplace-tasoitus kaikille painoille (Meshyn painot ovat kohinaisia), paitsi suojatuille
    kärjille (kädet, pää). Painot normalisoidaan ja alle 1 %:n painot poistetaan."""
    E = _sarmat(ob)
    W[:] = W / np.maximum(W.sum(1, keepdims=True), 1e-9)
    W[:] = _tasoita(W, E, ~suojaa, kierrokset, alfa)
    W[W < 0.01] = 0.0
    W[:] = W / np.maximum(W.sum(1, keepdims=True), 1e-9)
    return {"tasoitettu": int((~suojaa).sum())}


def kasimaski(W, luut):
    ind = [i for i, n in enumerate(luut) if "Hand" in n]
    return W[:, ind].sum(1) > 1e-3


# ---------------------------------------------------------------- klipit: sormikulmat

RAJAT = {  # (taivutus max °, sivuttais ±°, kierto ±°)
    1: (80, 20, 10),
    2: (95, 8, 6),
    3: (75, 8, 6),
}
RAJAT_PEUKALO = {1: (55, 35, 15), 2: (55, 12, 8), 3: (65, 10, 8)}


def _kanavat(act):
    out = []
    for L in act.layers:
        for st in L.strips:
            for cb in st.channelbags:
                out += list(cb.fcurves)
    return out


def _pehmea_raja(x, raja):
    """Pehmeä rajaus: lineaarinen 70 %:iin asti, sen yli tanh kohti rajaa."""
    a = abs(x)
    p = 0.7 * raja
    if a <= p:
        return x
    y = p + (raja - p) * math.tanh((a - p) / (raja - p))
    return math.copysign(y, x)


def rajaa_sormikulmat(arm):
    """Rajaa sormiluiden kierrot: kierto luun akselin ympäri ja sivuttaistaivutus pieniksi,
    taivutus enintään RAJAT-arvoon, sitten 3 kehyksen tasoitus. Taivutusakseli arvioidaan
    jokaiselle luulle kaikista klipeistä (painotettu keskiarvo kiertoakseleista)."""
    luut = [pb.name for pb in arm.pose.bones if "Hand" in pb.name and pb.name[-1] in "123"
            and any(f in pb.name for f in SORMET)]
    # 1) kerää kvaterniot: {luu: [(fcurves(w,x,y,z), avaimet)]}
    data = {n: [] for n in luut}
    for act in bpy_actions():
        fc = {}
        for c in _kanavat(act):
            if c.data_path.endswith("rotation_quaternion"):
                n = c.data_path.split('"')[1]
                if n in data:
                    fc.setdefault(n, [None] * 4)[c.array_index] = c
        for n, cs in fc.items():
            if None not in cs:
                data[n].append(cs)
    raportti = {}
    for n, lista in data.items():
        if not lista:
            continue
        # taivutusakseli: kiertoakseleiden (XZ-taso) painotettu keskiarvo, etumerkki linjattu
        akselit = []
        for cs in lista:
            for i in range(len(cs[0].keyframe_points)):
                q = Quaternion([cs[k].keyframe_points[i].co[1] for k in range(4)])
                if q.w < 0:
                    q = -q
                a = Vector((q.x, 0.0, q.z))
                if a.length > 1e-4:
                    akselit.append(a)
        if not akselit:
            continue
        ref = max(akselit, key=lambda v: v.length)
        summa = Vector()
        for a in akselit:
            summa += a if a.dot(ref) >= 0 else -a
        taiv = summa.normalized()                 # taivutusakseli luun paikallisessa XZ-tasossa
        sivu = Vector((0, 1, 0)).cross(taiv)      # sivuttaisakseli (kohtisuorassa luuta ja taivutusta)
        nro = int(n[-1])
        rajat = (RAJAT_PEUKALO if "Thumb" in n else RAJAT)[nro]
        muutos = 0.0
        for cs in lista:
            m = len(cs[0].keyframe_points)
            uudet = []
            for i in range(m):
                q = Quaternion([cs[k].keyframe_points[i].co[1] for k in range(4)]).normalized()
                # swing-twist: twist = kierto Y-akselin (luun) ympäri
                tw = Quaternion((q.w, 0.0, q.y, 0.0))
                tw = tw.normalized() if tw.magnitude > 1e-9 else Quaternion()
                sw = q @ tw.inverted()
                tw_k = 2 * math.atan2(tw.y, tw.w)
                if tw_k > math.pi:
                    tw_k -= 2 * math.pi
                swv = sw.to_axis_angle()
                rv = swv[0] * swv[1]                # kiertovektori
                a_t = rv.dot(taiv)
                a_s = rv.dot(sivu)
                # taivutus pääosin yhteen suuntaan: vastasuuntaan (ojennus) enintään 15°
                a_t2 = _pehmea_raja(a_t, math.radians(rajat[0])) if a_t > 0 else -_pehmea_raja(-a_t, math.radians(15))
                a_s2 = _pehmea_raja(a_s, math.radians(rajat[1]))
                tw2 = _pehmea_raja(tw_k, math.radians(rajat[2]))
                rv2 = taiv * a_t2 + sivu * a_s2
                sw2 = Quaternion(rv2.normalized(), rv2.length) if rv2.length > 1e-9 else Quaternion()
                q2 = sw2 @ Quaternion((0, 1, 0), tw2)
                if q2.dot(q) < 0:
                    q2 = -q2
                muutos = max(muutos, math.degrees(q.rotation_difference(q2).angle))
                uudet.append(q2)
            # 3 kehyksen tasoitus (alku ja loppu ennallaan, jotta silmukat pysyvät saumattomina)
            tasoitettu = list(uudet)
            for i in range(1, m - 1):
                a, b, c = uudet[i - 1], uudet[i], uudet[i + 1]
                v = Vector(b) * 0.5 + Vector(a if a.dot(b) >= 0 else -a) * 0.25 + Vector(c if c.dot(b) >= 0 else -c) * 0.25
                tasoitettu[i] = Quaternion(v).normalized()
            for i, q2 in enumerate(tasoitettu):
                for k in range(4):
                    cs[k].keyframe_points[i].co[1] = q2[k]
            for k in range(4):
                cs[k].update()
        raportti[n.replace(MX, "")] = round(muutos, 1)
    return raportti


def bpy_actions():
    import bpy
    return list(bpy.data.actions)


def siivoa_sormipainot_kevyt(ob, arm, W, luut, kierrokset=2):
    """Kevyt siivous Meshyn painoista: enintään kaksi sormea per kärki, sormen sisällä enintään
    kaksi vierekkäistä luuta, sitten tasoitus käden alueella (summa käden luille säilyy)."""
    ind = {n: i for i, n in enumerate(luut)}
    E = _sarmat(ob)
    raportti = {}
    for puoli in ("Left", "Right"):
        kasi = ind[MX + puoli + "Hand"]
        sl = {f: [ind[MX + "%sHand%s%d" % (puoli, f, k)] for k in (1, 2, 3, 4)] for f in SORMET}
        kj = np.array([kasi] + [c for f in SORMET for c in sl[f]])
        hp = W[:, kj].sum(1)
        av = np.nonzero(hp > 1e-4)[0]
        muutettu = 0
        for v in av:
            fs = sorted(SORMET, key=lambda f: -W[v, sl[f]].sum())
            ennen = W[v, kj].copy()
            for f in fs[2:]:
                W[v, sl[f]] = 0.0
            for f in fs[:2]:
                r = W[v, sl[f]]
                if (r > 0).sum() > 2:
                    # paras vierekkäinen pari
                    parit = [(r[k] + r[k + 1], k) for k in range(3)]
                    _, k = max(parit)
                    pois = [i for i in range(4) if i not in (k, k + 1)]
                    W[v, [sl[f][i] for i in pois]] = 0.0
            W[v, kj] *= hp[v] / max(W[v, kj].sum(), 1e-9)
            muutettu += np.abs(W[v, kj] - ennen).sum() > 0.01
        maski = np.zeros(len(W), bool)
        maski[av] = True
        Wk = W[:, kj]
        for _ in range(kierrokset):
            S = np.zeros_like(Wk)
            n = np.zeros(len(W))
            Em = E[maski[E[:, 0]] & maski[E[:, 1]]]
            np.add.at(S, Em[:, 0], Wk[Em[:, 1]])
            np.add.at(S, Em[:, 1], Wk[Em[:, 0]])
            np.add.at(n, Em[:, 0], 1)
            np.add.at(n, Em[:, 1], 1)
            ka = S / np.maximum(n, 1)[:, None]
            ka *= (Wk.sum(1) / np.maximum(ka.sum(1), 1e-9))[:, None]
            Wk = np.where((maski & (n > 0))[:, None], 0.5 * Wk + 0.5 * ka, Wk)
        W[:, kj] = Wk
        raportti[puoli] = {"karkia": int(len(av)), "muutettu": int(muutettu)}
    return raportti
