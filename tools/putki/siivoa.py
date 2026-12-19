"""Pohjolan polku: yhden mallin siivous Blenderissä komentoriviltä.

Käyttö (repon juuresta; macOS:llä blender = /Applications/Blender.app/Contents/MacOS/Blender):
  blender -b --python-exit-code 1 -P tools/putki/siivoa.py -- \\
      --sisaan assets/source/viikinki/meshy-animaatiot-era1.glb \\
      --ulos assets/source/viikinki/viikinki-siivottu.glb \\
      --id viikinki --korkeus 1.8 --kolmiot 15000

Mitä skripti tekee:
  1. Tuo GLB/GLTF/FBX-tiedoston (ja --lisaklipit-tiedostojen animaatiot).
  2. Poistaa turhat objektit (kamerat, valot, tyhjät verkot, irralliset tyhjät).
     Tyhjät objektit, joiden nimi alkaa "socket_", säilyvät (aseiden kiinnityspisteet).
  3. Tarkistaa katsesuunnan. Pelissä hahmo katsoo +Z-suuntaan (glTF), eli
     Blenderissä -Y-suuntaan. --kaanna auto kääntää, jos varpaat osoittavat muualle.
     Nelijalkaisilta (ei varpaita) suunta arvioidaan hännästä päähän (luiden nimet tail ja head).
  3b. --leikkaa-pohja: poistaa mallin alle tulleen jalustan (laatta, kiekko) tasoleikkauksella.
  4. Skaalaa mallin pituuteen --korkeus tai vaakapituuteen --pituus (lepoasennossa mitattuna).
  5. Siirtää origon jalkoihin: alin kohta y=0, keskellä x=0, z=0.
     Kääntö, skaala ja siirto leivotaan luihin, verkkoihin ja animaatioiden
     sijainteihin, joten GLB:n Armature-juuren muunnos on identiteetti.
     Lopuksi mitataan uudelleen: jos korkeus tai alin kohta heittää, skripti pysähtyy virheeseen.
  6. Karsii kolmiot budjettiin (Decimate/Collapse). Luupainot säilyvät.
  7. Säilyttää luut ja animaatiot. Nimeää klipit pelin nimille (klipit.json).
     --paikallaan poistaa vaakasuuntaisen liikkeen lantioluusta (root motion).
  8. Vie GLB:ksi (Y ylös, ei pakkausta; optimoi.mjs pakkaa myöhemmin).

Liput:
  --sisaan polku          Lähtötiedosto (.glb, .gltf tai .fbx). Pakollinen.
  --ulos polku            Tulos-GLB. Pakollinen.
  --id nimi               Mallin id (klipit.json-hakuun ja raporttiin).
  --korkeus M             Kokonaiskorkeus metreinä (alin kohta → ylin kohta, esim. sudella korvien
                          kärjet, ei säkä). 0 = älä skaalaa. Oletus 1.8 (jos --pituus puuttuu).
  --pituus M              Skaalaa niin, että vaakasuuntainen pisin mitta (bounding boxin pisin
                          vaakamitta: sudella kuonosta hännänpäähän) on M metriä. Ei yhdessä --korkeus-lipun kanssa.
  --leikkaa-pohja M|auto  Poistaa kaiken alimman kohdan + M metrin alapuolelta (bisect + poisto) ja
                          täyttää leikkauksen reiän. M on lopullisen mittakaavan metrejä. "auto" etsii
                          alimmasta ~8 %:sta vaakasuoran levyn, joka on selvästi leveämpi kuin sen yläpuolella
                          oleva runko, ja leikkaa levyn yläpinnan kohdalta. Jos levyä ei ole, ei leikata.
  --kolmiot N             Kolmiobudjetti. 0 = älä karsi. Oletus 0.
  --kaanna ASTEET|auto    Kääntö pystyakselin ympäri (0, 90, 180, 270 tai auto). Oletus 0.
  --lisaklipit a.glb,b.glb  Tuo näiden tiedostojen animaatiot samaan luurankoon.
  --klipit polku          klipit.json (oletus: tämän skriptin vieressä).
  --paikallaan            Poista vaakasuuntainen root motion lantioluusta.
  --paikallaan-klipit a,b Kuten --paikallaan, mutta vain näille klipeille (pelin nimet) ja lantio litistetään
                          lepoasentoon (vaakasijainti 0), ei ensimmäisen avaimen arvoon.
  --alku-lepoon           Siirtää muiden klippien lantion vaakasijaintia niin, että klippi alkaa lepoasennon
                          kohdalta (Meshyn klipeissä lantio on välillä alussa jopa 1,7 m sivussa tai takana).
                          Klipin oma liike (esim. kaatuminen taaksepäin) säilyy.
  --tallenna-blend polku  Tallenna myös .blend (Leolle katsottavaksi). Vain assets/source/-kansioon!

Testattu Blender 5.2.6 LTS:llä: tools/putki/testi/aja-testit.mjs ajaa tämän skriptin, jos Blender löytyy.
Mittaus: vain vietävät verkot (ei glTF-tuojan luunmuotoja), evaluoituna lepoasennossa
maailmakoordinaateissa. Sama mitta, jonka three.js piirtää.
Kirjoitettu Blender 5.2 LTS:lle (toimii myös 4.2+:ssa, myös uusilla "slotted actions" -animaatioilla).
"""

import json
import math
import os
import re
import sys

try:
    import bpy
    from mathutils import Matrix, Vector
except ImportError:  # Ajetaan ilman Blenderiä (esim. py_compile tai --help).
    bpy = None

SKRIPTIN_KANSIO = os.path.dirname(os.path.abspath(__file__))


def viesti(teksti):
    print("[siivoa] " + teksti, flush=True)


def varoitus(teksti):
    print("[siivoa] ! " + teksti, flush=True)


# ---------------------------------------------------------------- liput

def lue_liput():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    liput = {
        "sisaan": None, "ulos": None, "id": None, "korkeus": None, "pituus": "0", "kolmiot": "0",
        "kaanna": "0", "lisaklipit": "", "klipit": os.path.join(SKRIPTIN_KANSIO, "klipit.json"),
        "paikallaan": False, "tallenna-blend": None, "leikkaa-pohja": None,
        "paikallaan-klipit": "", "alku-lepoon": False,
    }
    i = 0
    while i < len(argv):
        a = argv[i]
        if not a.startswith("--"):
            raise SystemExit("Tuntematon argumentti: " + a)
        avain = a[2:]
        if avain not in liput and avain != "help":
            raise SystemExit("Tuntematon lippu: " + a)
        if avain in ("paikallaan", "alku-lepoon", "help"):
            liput[avain] = True
            i += 1
            continue
        if i + 1 >= len(argv):
            raise SystemExit("Lipulta puuttuu arvo: " + a)
        liput[avain] = argv[i + 1]
        i += 2
    if liput.get("help"):
        print(__doc__)
        raise SystemExit(0)
    if not liput["sisaan"] or not liput["ulos"]:
        raise SystemExit("Anna --sisaan ja --ulos. Ohje: blender -b -P tools/putki/siivoa.py -- --help")
    pituus = float(liput["pituus"])
    if pituus < 0:
        raise SystemExit("--pituus ei voi olla negatiivinen.")
    if pituus > 0 and liput["korkeus"] is not None and float(liput["korkeus"]) > 0:
        raise SystemExit("Anna joko --korkeus tai --pituus, ei molempia.")
    if liput["korkeus"] is None:
        liput["korkeus"] = "0" if pituus > 0 else "1.8"
    lp = liput["leikkaa-pohja"]
    if lp is not None and str(lp).lower() != "auto":
        try:
            if float(lp) < 0:
                raise ValueError
        except ValueError:
            raise SystemExit("--leikkaa-pohja pitää olla metrimäärä (>= 0) tai auto.")
    return liput


# ---------------------------------------------------------------- apurit

def normalisoi(nimi):
    return re.sub(r"[^a-z0-9]", "", str(nimi).lower())


def ohita(obj, **lisat):
    """Kontekstin ohitus operaattoreille (Blender 3.2+)."""
    tiedot = {"object": obj, "active_object": obj, "selected_objects": [obj], "selected_editable_objects": [obj]}
    tiedot.update(lisat)
    return bpy.context.temp_override(**tiedot)


def tuo(polku):
    paate = os.path.splitext(polku)[1].lower()
    if paate in (".glb", ".gltf"):
        asetukset = {"filepath": polku}
        # Blender 4.x+ -tuoja tekee luille näyttömuodon (Icosphere, säde 1 m) piilokokoelmaan
        # "glTF_not_exported". Se ei ole osa mallia, mutta sotkisi mittauksen (1.8 m + 1 m = 2.8 m).
        if "disable_bone_shape" in bpy.ops.import_scene.gltf.get_rna_type().properties.keys():
            asetukset["disable_bone_shape"] = True
        bpy.ops.import_scene.gltf(**asetukset)
    elif paate == ".fbx":
        bpy.ops.import_scene.fbx(filepath=polku)
    else:
        raise SystemExit("Tuntematon tiedostotyyppi: " + polku)


def jalkelaiset(obj):
    tulos = []
    for c in obj.children:
        tulos.append(c)
        tulos.extend(jalkelaiset(c))
    return tulos


def action_fcurves(action):
    """Palauttaa actionin F-käyrät. Toimii vanhalla ja uudella (slotted, Blender 4.4+/5.x) API:lla."""
    kayrat = []
    for layer in getattr(action, "layers", []) or []:
        for strip in layer.strips:
            for cb in getattr(strip, "channelbags", []) or []:
                kayrat.extend(cb.fcurves)
    if not kayrat and hasattr(action, "fcurves"):
        kayrat = list(action.fcurves)
    return kayrat


def on_luuanimaatio(action):
    return any(fc.data_path.startswith("pose.bones") for fc in action_fcurves(action))


def kolmiot(obj):
    me = obj.data
    me.calc_loop_triangles()
    return len(me.loop_triangles)


EI_VIETAVA = "glTF_not_exported"  # glTF-tuojan/viejän piilokokoelma (luunmuodot ym.)


def luunmuodot():
    return {pb.custom_shape for a in bpy.data.objects if a.type == "ARMATURE"
            for pb in a.pose.bones if pb.custom_shape is not None}


def on_vietava(obj):
    """Vietäväksi lasketaan kaikki paitsi glTF:n piilokokoelman objektit ja luiden näyttömuodot."""
    if any(c.name.startswith(EI_VIETAVA) for c in obj.users_collection):
        return False
    return obj not in luunmuodot()


def verkot():
    return [o for o in bpy.context.scene.objects if o.type == "MESH" and on_vietava(o)]


def armaturet():
    return [o for o in bpy.context.scene.objects if o.type == "ARMATURE"]


def mittaa_lepoasennossa():
    """Palauttaa (min, max) Vectorit kaikista vietävistä verkoista maailmakoordinaateissa lepoasennossa.

    Evaluoitu verkko (Armature-modifier ym. mukana) on objektin omassa koordinaatistossa, joten
    maailmakoordinaatit saadaan kertomalla kerran objektin matrix_worldilla. Vanhemman (armature)
    muunnos sisältyy matrix_worldiin, eikä sitä lisätä toista kertaa.
    """
    vanhat = {}
    for a in armaturet():
        vanhat[a.name] = a.data.pose_position
        a.data.pose_position = "REST"
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    pien = Vector((math.inf, math.inf, math.inf))
    suur = Vector((-math.inf, -math.inf, -math.inf))
    for obj in verkot():
        ev = obj.evaluated_get(dg)
        me = ev.to_mesh()
        mw = ev.matrix_world
        for v in me.vertices:
            p = mw @ v.co
            for i in range(3):
                pien[i] = min(pien[i], p[i])
                suur[i] = max(suur[i], p[i])
        ev.to_mesh_clear()
    for a in armaturet():
        a.data.pose_position = vanhat.get(a.name, "POSE")
    bpy.context.view_layer.update()
    if pien.x == math.inf:
        raise SystemExit("Mallissa ei ole yhtään verkkoa.")
    return pien, suur


def juuret():
    return [o for o in bpy.context.scene.objects if o.parent is None]


def muunna_juuret(matriisi):
    for o in juuret():
        o.matrix_world = matriisi @ o.matrix_world
    bpy.context.view_layer.update()


# ---------------------------------------------------------------- vaiheet

def poista_turhat():
    poistettavat = []
    muodot = luunmuodot()
    for a in armaturet():
        for pb in a.pose.bones:
            pb.custom_shape = None
    for o in list(bpy.context.scene.objects):
        if o in muodot or any(c.name.startswith(EI_VIETAVA) for c in o.users_collection):
            poistettavat.append(o)
        elif o.type in ("CAMERA", "LIGHT", "LIGHT_PROBE", "SPEAKER"):
            poistettavat.append(o)
        elif o.type == "MESH" and len(o.data.polygons) == 0:
            poistettavat.append(o)
        elif o.type == "EMPTY" and not o.name.lower().startswith("socket_"):
            sisalto = [c for c in jalkelaiset(o) if c.type in ("MESH", "ARMATURE") or c.name.lower().startswith("socket_")]
            if not sisalto:
                poistettavat.append(o)
    for o in poistettavat:
        viesti("Poistetaan turha objekti: %s (%s)" % (o.name, o.type))
        bpy.data.objects.remove(o, do_unlink=True)
    for c in list(bpy.data.collections):
        if c.name.startswith(EI_VIETAVA) and not c.objects and not c.children:
            bpy.data.collections.remove(c)
    return len(poistettavat)


def tuo_lisaklipit(polut, paa_armature):
    for polku in polut:
        ennen = set(bpy.data.objects)
        actions_ennen = set(bpy.data.actions)
        tuo(polku)
        uudet = [o for o in bpy.data.objects if o not in ennen]
        uudet_actions = [a for a in bpy.data.actions if a not in actions_ennen]
        for a in uudet_actions:
            a.use_fake_user = True
        for o in uudet:
            bpy.data.objects.remove(o, do_unlink=True)
        viesti("Lisäklipit tiedostosta %s: %s" % (os.path.basename(polku), ", ".join(a.name for a in uudet_actions) or "-"))
    if polut and paa_armature is None:
        varoitus("Lisäklipit tuotiin, mutta päämallissa ei ole luurankoa.")


def _kulma_miinus_y(x, y):
    """Kulma vektorista (0,-1) vektoriin (x,y), vastapäivään Z:n ympäri, välillä -180..180."""
    kulma = math.degrees(math.atan2(y, x)) + 90.0
    return (kulma + 180.0) % 360.0 - 180.0


def _luu_nimella(luut, sana, kiellot=("end", "top", "tip", "front", "nub")):
    """Palauttaa luut, joiden nimessä on sana, ilman kärki- ja apuluita (HeadTop_End, headfront…)."""
    tulos = []
    for b in luut:
        n = normalisoi(b.name)
        if sana in n and not any(k in n for k in kiellot):
            tulos.append(b)
    return tulos


def katsesuunta(armature):
    """Arvioi hahmon katsesuunnan. Palauttaa (kulma -Y-akselista asteina, peruste) tai (None, syy).

    1. Häntä ja pää (nelijalkaiset): vektori hännän tyvestä päähän.
    2. Varpaat (ihmishahmot): varvasluu - jalkaterä.
    3. Pää ja juuriluu (lantio): vain, jos ero on selvästi vaakasuora (nelijalkainen ilman häntää).
    """
    if armature is None:
        return None, "ei luurankoa"
    luut = armature.data.bones
    R = armature.matrix_world.to_3x3()

    def vaakasuora(v, raja=0.3):
        v = R @ v
        if v.length < 1e-6 or Vector((v.x, v.y)).length < raja * v.length:
            return None
        return v

    paat = _luu_nimella(luut, "head")
    hannat = _luu_nimella(luut, "tail")
    paa = None
    if paat:
        # Ensisijaisesti luu, jonka nimi päättyy "head" (Head, mixamorig:Head), muuten syvin head-luu.
        paa = sorted(paat, key=lambda b: (not normalisoi(b.name).endswith("head"), -len(b.parent_recursive)))[0]
    if paa is not None and hannat:
        tyvi = min(hannat, key=lambda b: len(b.parent_recursive))
        v = vaakasuora(paa.head_local - tyvi.head_local)
        if v is not None:
            return _kulma_miinus_y(v.x, v.y), "häntä → pää (%s → %s)" % (tyvi.name, paa.name)

    erot = []
    for b in luut:
        n = b.name.lower()
        if "toe" in n and "end" not in n and b.parent is not None:
            jalka = b.parent
            ero = R @ (b.head_local - jalka.head_local)
            erot.append(Vector((ero.x, ero.y)))
    if erot:
        s = Vector((0.0, 0.0))
        for e in erot:
            s += e
        if s.length > 1e-6:
            return _kulma_miinus_y(s.x, s.y), "varpaat"

    if paa is not None:
        juuri = paa
        while juuri.parent is not None:
            juuri = juuri.parent
        v = vaakasuora(paa.head_local - juuri.head_local, 0.6)
        if v is not None:
            return _kulma_miinus_y(v.x, v.y), "juuri → pää (%s → %s)" % (juuri.name, paa.name)
    return None, "ei varvas-, häntä- eikä vaakasuoraa pääluuta"


def kaanna(liput, armature):
    arvo = str(liput["kaanna"]).lower()
    kulma, peruste = katsesuunta(armature)
    if kulma is not None:
        viesti("Luiden mukaan (%s) hahmo katsoo %.0f° sivuun pelin suunnasta (+Z glTF / -Y Blender)." % (peruste, kulma))
    if arvo == "auto":
        if kulma is None:
            varoitus("--kaanna auto: suuntaa ei voi arvioida (%s). Ei käännetty." % peruste)
            return 0
        aste = -round(kulma / 90.0) * 90 % 360
    else:
        aste = int(float(arvo)) % 360
        if kulma is not None and abs(((kulma + aste) + 180) % 360 - 180) > 45:
            varoitus("Hahmo ei näytä katsovan pelin suuntaan. Kokeile --kaanna auto tai tarkista Mallistudiossa.")
    if aste:
        viesti("Käännetään %d° pystyakselin ympäri." % aste)
        muunna_juuret(Matrix.Rotation(math.radians(aste), 4, "Z"))
    return aste


# ---------------------------------------------------------------- jalustan poisto

AUTO_VYOHYKE = 0.08   # jalustaa etsitään mallin alimmasta 8 %:sta
AUTO_SUHDE = 1.5      # levyn pitää olla vähintään näin monta kertaa leveämpi kuin sen yläpuolella


def _reunat_maailmassa():
    """Kaikkien vietävien verkkojen särmät lepoasennossa maailmakoordinaateissa: (A, B) numpy-taulukot (n×3)."""
    import numpy as np
    vanhat = {}
    for a in armaturet():
        vanhat[a.name] = a.data.pose_position
        a.data.pose_position = "REST"
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    alut, loput = [], []
    for obj in verkot():
        ev = obj.evaluated_get(dg)
        me = ev.to_mesh()
        co = np.empty(len(me.vertices) * 3, dtype=np.float64)
        me.vertices.foreach_get("co", co)
        co = co.reshape(-1, 3)
        M = np.array(ev.matrix_world, dtype=np.float64)
        co = co @ M[:3, :3].T + M[:3, 3]
        e = np.empty(len(me.edges) * 2, dtype=np.int64)
        me.edges.foreach_get("vertices", e)
        e = e.reshape(-1, 2)
        alut.append(co[e[:, 0]])
        loput.append(co[e[:, 1]])
        ev.to_mesh_clear()
    for a in armaturet():
        a.data.pose_position = vanhat.get(a.name, "POSE")
    bpy.context.view_layer.update()
    if not alut:
        return np.zeros((0, 3)), np.zeros((0, 3))
    return np.concatenate(alut), np.concatenate(loput)


def _leikkausleveys(A, B, z):
    """Vaakaleikkauksen leveys korkeudella z: leikkauspisteiden x- tai y-suuntainen ulottuma (suurempi)."""
    import numpy as np
    za, zb = A[:, 2] - z, B[:, 2] - z
    m = (za * zb) < 0
    if not m.any():
        return 0.0
    t = (za[m] / (za[m] - zb[m]))[:, None]
    P = A[m] + t * (B[m] - A[m])
    return float(max(np.ptp(P[:, 0]), np.ptp(P[:, 1])))


def etsi_jalusta():
    """Etsii vaakasuoran levyn mallin alimmasta ~8 %:sta. Palauttaa sanakirjan (loytyi, z, syy, …)."""
    import numpy as np
    A, B = _reunat_maailmassa()
    if not len(A):
        return {"loytyi": False, "syy": "mallissa ei ole särmiä"}
    zmin = float(min(A[:, 2].min(), B[:, 2].min()))
    zmax = float(max(A[:, 2].max(), B[:, 2].max()))
    H = zmax - zmin
    if H <= 1e-9:
        return {"loytyi": False, "syy": "mallin korkeus on nolla"}
    # Vain alaosan särmät (nopeus).
    m = np.minimum(A[:, 2], B[:, 2]) <= zmin + 0.2 * H
    A, B = A[m], B[m]
    # Näytteet: tiheästi pohjan lähellä (ohuetkin levyt) ja 0,2 %:n välein 12 %:iin asti.
    korkeudet = [zmin + H * f for f in (0.0002, 0.0005, 0.001)]
    korkeudet += [zmin + H * (i + 0.5) * 0.002 for i in range(60)]
    w = [_leikkausleveys(A, B, z) for z in korkeudet]
    vyohyke = [i for i, z in enumerate(korkeudet) if z <= zmin + AUTO_VYOHYKE * H and i + 1 < len(korkeudet)]
    W = max([w[i] for i in vyohyke] or [0.0])
    for i in reversed(vyohyke):
        ylla = max(w[i + 1:i + 4])
        if w[i] > 0 and w[i] >= 0.5 * W and w[i] >= AUTO_SUHDE * ylla:
            # Tarkka levyn yläpinta puolitushaulla näytteiden i ja i+1 väliltä.
            raja = (w[i] + ylla) / 2.0
            ala, yla = korkeudet[i], korkeudet[i + 1]
            for _ in range(40):
                keski = (ala + yla) / 2.0
                if _leikkausleveys(A, B, keski) > raja:
                    ala = keski
                else:
                    yla = keski
            return {
                "loytyi": True, "z": yla + 0.0005 * H, "zmin": zmin, "korkeus": H,
                "levyn_leveys": round(w[i], 4), "ylla_leveys": round(ylla, 4),
                "levyn_paksuus_osuus": round((yla - zmin) / H, 4),
                "syy": "levy %.3f leveä, yläpuolella %.3f (suhde %.1f), yläpinta %.1f %% korkeudesta"
                       % (w[i], ylla, w[i] / max(ylla, 1e-9), 100.0 * (yla - zmin) / H),
            }
    alin = w[0] if w else 0.0
    return {"loytyi": False, "zmin": zmin, "korkeus": H,
            "syy": "alimmasta %d %%:sta ei löytynyt levyä, joka olisi %.1f× leveämpi kuin yläpuolinen osa "
                   "(alimman leikkauksen leveys %.3f)" % (round(AUTO_VYOHYKE * 100), AUTO_SUHDE, alin)}


def leikkaa_verkot(z):
    """Poistaa kaiken maailman korkeuden z alapuolelta (bisect + poisto) ja täyttää leikkauksen reiät."""
    import bmesh
    poistettu = 0
    for obj in verkot():
        if obj.data.shape_keys:
            varoitus("%s: verkossa on muotoavaimia (shape keys), joten sitä ei leikata." % obj.name)
            continue
        mw = obj.matrix_world
        co = mw.inverted() @ Vector((0.0, 0.0, z))
        no = (mw.to_3x3().transposed() @ Vector((0.0, 0.0, 1.0))).normalized()
        bm = bmesh.new()
        bm.from_mesh(obj.data)
        ennen = len(bm.verts)
        tulos = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-7,
                                       plane_co=co, plane_no=no, clear_inner=True)
        reunat = [e for e in tulos["geom_cut"] if isinstance(e, bmesh.types.BMEdge) and e.is_valid and e.is_boundary]
        if reunat:
            try:
                bmesh.ops.holes_fill(bm, edges=reunat, sides=0)
            except Exception as e:  # epäsiisti AI-verkko: jätetään reikä auki
                varoitus("%s: leikkauksen reikää ei voitu täyttää (%s)." % (obj.name, e))
        poistettu += max(0, ennen - len(bm.verts))
        bm.to_mesh(obj.data)
        bm.free()
        obj.data.update()
    bpy.context.view_layer.update()
    return poistettu


def leikkaa_pohja(liput, korkeus, pituus):
    """--leikkaa-pohja M|auto. Palauttaa raportin (dict) tai None."""
    arvo = liput["leikkaa-pohja"]
    if arvo is None:
        return None
    if str(arvo).lower() == "auto":
        j = etsi_jalusta()
        if not j["loytyi"]:
            viesti("Jalusta (auto): ei leikata. " + j["syy"] + ".")
            return {"tila": "auto", "leikattu": False, "syy": j["syy"]}
        z, H, zmin = j["z"], j["korkeus"], j["zmin"]
        viesti("Jalusta (auto): löytyi, " + j["syy"] + ". Leikataan levyn yläpinnan kohdalta.")
        raportti = {"tila": "auto", "leikattu": True, "syy": j["syy"], "levyn_leveys": j["levyn_leveys"],
                    "ylla_leveys": j["ylla_leveys"]}
    else:
        M = float(arvo)
        if M <= 0:
            return {"tila": "m", "leikattu": False, "syy": "M = 0"}
        pien, suur = mittaa_lepoasennossa()
        H, zmin = suur.z - pien.z, pien.z
        # M on lopullisen mittakaavan metrejä. Skaala lasketaan vasta leikkauksen jälkeen:
        #   korkeus K: s = K / (H - c) ja c * s = M  =>  c = M * H / (K + M)  (tarkka)
        #   pituus L:  s ≈ L / vaakapituus ennen leikkausta (likimääräinen, jos jalusta on runkoa leveämpi)
        if korkeus > 0:
            c = M * H / (korkeus + M)
        elif pituus > 0:
            c = M * max(suur.x - pien.x, suur.y - pien.y) / pituus
        else:
            c = M
        if c >= 0.5 * H:
            raise SystemExit("--leikkaa-pohja %.3f poistaisi yli puolet mallista." % M)
        z = zmin + c
        raportti = {"tila": "m", "leikattu": True, "syy": "annettu %.4f m" % M}
    poistettu = leikkaa_verkot(z)
    raportti["leikkaus_osuus"] = round((z - zmin) / H, 4)
    raportti["poistettuja_karkia"] = poistettu
    viesti("Leikattu %.1f %% mallin korkeudesta (z < %.4f), poistettu %d kärkeä." % (100.0 * (z - zmin) / H, z, poistettu))
    return raportti


def vaakapituus(pien, suur):
    return max(suur.x - pien.x, suur.y - pien.y)


def skaalaa_ja_keskita(korkeus, pituus=0.0):
    """Skaalaa korkeuteen (tai --pituus: pisimpään vaakamittaan) ja siirtää origon pohjan keskelle."""
    pien, suur = mittaa_lepoasennossa()
    alku = suur.z - pien.z
    alku_p = vaakapituus(pien, suur)
    s = 1.0
    if pituus > 0:
        if alku_p < 1e-6:
            raise SystemExit("Mallin vaakapituus on nolla, ei voi skaalata.")
        s = pituus / alku_p
    elif korkeus > 0:
        if alku < 1e-6:
            raise SystemExit("Mallin korkeus on nolla, ei voi skaalata.")
        s = korkeus / alku
    cx, cy = (pien.x + suur.x) / 2.0, (pien.y + suur.y) / 2.0
    siirto = Vector((-cx * s, -cy * s, -pien.z * s))
    muunna_juuret(Matrix.Translation(siirto) @ Matrix.Scale(s, 4))
    pien2, suur2 = mittaa_lepoasennossa()
    viesti("Korkeus %.3f m → %.3f m, vaakapituus %.3f m → %.3f m (kerroin %.4f). Alin kohta z=%.4f."
           % (alku, suur2.z - pien2.z, alku_p, vaakapituus(pien2, suur2), s, pien2.z))
    return alku, suur2.z - pien2.z, s


def on_identiteetti(m, tol=1e-6):
    return all(abs(m[i][j] - (1.0 if i == j else 0.0)) <= tol for i in range(4) for j in range(4))


def skaala_kertoimeksi(m):
    """Palauttaa matriisin tasaisen skaalan. Varoittaa, jos skaala on epätasainen."""
    sk = m.to_scale()
    keski = (abs(sk.x) + abs(sk.y) + abs(sk.z)) / 3.0
    if max(abs(abs(x) - keski) for x in sk) > 1e-4 * max(keski, 1e-9):
        varoitus("Luurangon skaala on epätasainen (%.4f, %.4f, %.4f). Animaatioiden sijainnit skaalataan keskiarvolla."
                 % tuple(sk))
    return keski


def leivo_luurankoihin():
    """Leipoo luurankojen (ja niiden verkkojen) maailmamuunnoksen dataan.

    Tämän jälkeen armature-objektin muunnos on identiteetti, joten GLB:n Armature-juurisolmussa ei
    ole skaalaa eikä siirtoa. Ulkonäkö ei muutu:
      - luiden lepoasento muunnetaan matriisilla (Armature.transform),
      - skinnattujen verkkojen kärjet muunnetaan niiden omalla maailmamatriisilla (Mesh.transform),
      - luiden sijaintiavaimet (pose.bones[..].location) kerrotaan skaalalla, koska ne ovat luun
        omassa (skaalattomassa) koordinaatistossa,
      - muut lapset (esim. socket_-tyhjät, luuhun kiinnitetyt aseet) pidetään maailmassa paikallaan.
    Palauttaa leivottujen luurankojen määrän.
    """
    leivottu = 0
    kasitellyt_actionit = set()
    for arm in armaturet():
        M = arm.matrix_world.copy()
        if on_identiteetti(M):
            continue
        s = skaala_kertoimeksi(M)
        lapset = jalkelaiset(arm)
        skinnatut = [o for o in bpy.context.scene.objects if o.type == "MESH" and any(
            m.type == "ARMATURE" and m.object == arm for m in o.modifiers)]
        muut = [o for o in lapset if o not in skinnatut]
        maailma = {o.name: o.matrix_world.copy() for o in skinnatut + muut}

        arm.data.transform(M)
        if arm.parent is not None:
            arm.parent = None
        arm.matrix_parent_inverse.identity()
        arm.matrix_basis.identity()

        for pb in arm.pose.bones:
            pb.location = pb.location * s
        luunimet = {b.name for b in arm.data.bones}
        for a in bpy.data.actions:
            if a.name in kasitellyt_actionit:
                continue
            osui = False
            for fc in action_fcurves(a):
                m = re.match(r'pose\.bones\["(.+)"\]\.location$', fc.data_path)
                if not m or m.group(1) not in luunimet:
                    continue
                osui = True
                for kp in fc.keyframe_points:
                    kp.co[1] *= s
                    kp.handle_left[1] *= s
                    kp.handle_right[1] *= s
                fc.update()
            if osui:
                kasitellyt_actionit.add(a.name)
        bpy.context.view_layer.update()

        for o in skinnatut:
            mw = maailma[o.name]
            o.data.transform(mw, shape_keys=True)
            if mw.determinant() < 0:
                o.data.flip_normals()
            o.matrix_parent_inverse.identity()
            o.matrix_basis.identity()
            bpy.context.view_layer.update()
            o.matrix_world = Matrix.Identity(4)
        bpy.context.view_layer.update()
        for o in muut:
            o.matrix_world = maailma[o.name]
            bpy.context.view_layer.update()
        viesti("Muunnos leivottu luurankoon %s (skaala %.4f) ja %d verkkoon. Juuren muunnos = identiteetti."
               % (arm.name, s, len(skinnatut)))
        leivottu += 1
    return leivottu


def tarkista_mitat(korkeus, pituus=0.0):
    """Mittaa uudelleen ja pysähtyy, jos tulos ei ole --korkeus/--pituus (±1 %) ja alin kohta 0 (±1 cm)."""
    pien, suur = mittaa_lepoasennossa()
    k = suur.z - pien.z
    if pituus > 0:
        p = vaakapituus(pien, suur)
        if abs(p - pituus) > 0.01 * pituus:
            raise SystemExit("Vaakapituus on %.4f m, piti olla %.4f m. Siivous meni pieleen." % (p, pituus))
    elif korkeus > 0 and abs(k - korkeus) > 0.01 * korkeus:
        raise SystemExit("Korkeus on %.4f m, piti olla %.4f m. Siivous meni pieleen." % (k, korkeus))
    if abs(pien.z) > 0.01:
        raise SystemExit("Alin kohta on z=%.4f, piti olla 0. Siivous meni pieleen." % pien.z)
    return pien, suur


def sovella_muunnokset_jos_staattinen():
    """Esineille (ei luita) muunnokset leivotaan verkkoon, jolloin GLB:n juuressa ei ole skaalaa."""
    if armaturet() or bpy.data.actions:
        return False
    kaikki = list(bpy.context.scene.objects)
    try:
        with bpy.context.temp_override(selected_objects=kaikki, selected_editable_objects=kaikki,
                                       active_object=kaikki[0], object=kaikki[0]):
            bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    except RuntimeError as e:
        varoitus("Muunnoksia ei voitu leipoa verkkoon (%s). Ne jäävät juurisolmuun, mikä on ok." % e)
        return False
    return True


def karsi_kolmiot(tavoite):
    alku = sum(kolmiot(o) for o in verkot())
    if tavoite <= 0 or alku <= tavoite:
        viesti("Kolmioita %d (budjetti %s): ei karsita." % (alku, tavoite or "-"))
        return alku, alku
    for kierros in range(3):
        nyt = sum(kolmiot(o) for o in verkot())
        if nyt <= tavoite:
            break
        suhde = max(0.01, min(1.0, (tavoite / float(nyt)) * 0.97))
        for obj in verkot():
            if obj.data.shape_keys:
                varoitus("%s: verkossa on muotoavaimia (shape keys), joten sitä ei karsita." % obj.name)
                continue
            mod = obj.modifiers.new(name="Karsinta", type="DECIMATE")
            mod.decimate_type = "COLLAPSE"
            mod.ratio = suhde
            mod.use_collapse_triangulate = True
            # Decimate ensimmäiseksi (ennen Armature-modifieria), jotta tulos on lepoasennossa.
            indeksi = list(obj.modifiers).index(mod)
            if indeksi > 0:
                if hasattr(obj.modifiers, "move"):
                    obj.modifiers.move(indeksi, 0)
                else:
                    with ohita(obj):
                        bpy.ops.object.modifier_move_to_index(modifier=mod.name, index=0)
            with ohita(obj):
                bpy.ops.object.modifier_apply(modifier=mod.name)
        viesti("Karsintakierros %d: suhde %.3f → %d kolmiota." % (kierros + 1, suhde, sum(kolmiot(o) for o in verkot())))
    loppu = sum(kolmiot(o) for o in verkot())
    if loppu > tavoite:
        varoitus("Kolmioita jäi %d, budjetti %d." % (loppu, tavoite))
    return alku, loppu


def lue_klipit(polku, malli_id):
    if not malli_id or not polku or not os.path.exists(polku):
        return []
    with open(polku, "r", encoding="utf-8") as f:
        data = json.load(f)
    return ((data.get("mallit") or {}).get(malli_id) or {}).get("klipit") or []


def nimea_klipit(klipit):
    """Nimeää actionit pelin nimille. Palauttaa listan (vanha, uusi)."""
    ehdokkaat = []
    for k in klipit:
        for e in [k.get("meshy_avain"), k.get("peli")] + list(k.get("vaihtoehdot") or []):
            if e:
                ehdokkaat.append((normalisoi(e), k["peli"]))
    ehdokkaat.sort(key=lambda x: -len(x[0]))  # pisin osuma ensin (Idle_02 ei osu Idleen)
    varatut = set()
    muutokset = []
    for a in sorted(bpy.data.actions, key=lambda x: x.name):
        n = normalisoi(a.name)
        valinta = None
        for e, peli in ehdokkaat:  # 1) täsmälleen sama nimi
            if n == e:
                valinta = peli
                break
        if valinta is None:
            for e, peli in ehdokkaat:  # 2) nimi sisältää avaimen (esim. "Armature|Idle|baselayer")
                if e and e in n:
                    valinta = peli
                    break
        if valinta is None:
            continue
        if valinta in varatut:
            varoitus("Klippi %s osuisi myös nimeen %s, mutta se on jo käytössä. Jätetään nimi ennalleen." % (a.name, valinta))
            continue
        varatut.add(valinta)
        muutokset.append((a.name, valinta))
    # Kaksivaiheinen nimeäminen, ettei Blender lisää .001-päätteitä.
    for vanha, _ in muutokset:
        bpy.data.actions[vanha].name = "__tmp__" + vanha
    for vanha, uusi in muutokset:
        bpy.data.actions["__tmp__" + vanha].name = uusi
    return muutokset


def lantioluut(armature):
    tulos = []
    for b in armature.data.bones:
        nimi = normalisoi(b.name)
        if b.parent is None or nimi.endswith("hips") or nimi.endswith("pelvis"):
            tulos.append(b)
    return tulos


def poista_root_motion(armature):
    """Litistää lantioluun vaakasuuntaiset sijaintiavaimet ensimmäisen avaimen arvoon."""
    luut = lantioluut(armature)
    r_obj = armature.matrix_world.to_3x3().normalized()
    muutettu = 0
    for b in luut:
        r = r_obj @ b.matrix_local.to_3x3()
        vaaka = []
        for i in range(3):
            d = Vector((r[0][i], r[1][i], r[2][i])).normalized()
            if abs(d.z) < 0.5:
                vaaka.append(i)
        polku = 'pose.bones["%s"].location' % b.name
        for a in bpy.data.actions:
            for fc in action_fcurves(a):
                if fc.data_path == polku and fc.array_index in vaaka and len(fc.keyframe_points):
                    v0 = fc.keyframe_points[0].co[1]
                    for kp in fc.keyframe_points:
                        kp.co[1] = v0
                        kp.handle_left[1] = v0
                        kp.handle_right[1] = v0
                    fc.update()
                    muutettu += 1
    viesti("Root motion poistettu (%d käyrää, luut: %s)." % (muutettu, ", ".join(b.name for b in luut) or "-"))


def lantio_lepoon(armature, litistettavat, alku_lepoon):
    """Klippikohtainen lantion vaakasijainti (Blenderin pose-sijainti, lepoasento = 0):
    litistettavat-klipit litistetään nollaan, muut (alku_lepoon) siirretään alkamaan nollasta."""
    luut = lantioluut(armature)
    r_obj = armature.matrix_world.to_3x3().normalized()
    muutokset = []
    for b in luut:
        r = r_obj @ b.matrix_local.to_3x3()
        vaaka = [i for i in range(3) if abs(Vector((r[0][i], r[1][i], r[2][i])).normalized().z) < 0.5]
        polku = 'pose.bones["%s"].location' % b.name
        for a in bpy.data.actions:
            litista = a.name in litistettavat
            if not litista and not alku_lepoon:
                continue
            siirto = 0.0
            for fc in action_fcurves(a):
                if fc.data_path != polku or fc.array_index not in vaaka or not len(fc.keyframe_points):
                    continue
                v0 = fc.keyframe_points[0].co[1]
                for kp in fc.keyframe_points:
                    for k in ("co", "handle_left", "handle_right"):
                        v = getattr(kp, k)
                        v[1] = 0.0 if litista else v[1] - v0
                fc.update()
                siirto = max(siirto, abs(v0))
            muutokset.append("%s %s (alku %.2f m)" % (a.name, "litistetty" if litista else "alku lepoon", siirto))
    viesti("Lantion vaakasijainti: " + ("; ".join(muutokset) or "-"))
    puuttuvat = set(litistettavat) - {a.name for a in bpy.data.actions}
    if puuttuvat:
        varoitus("--paikallaan-klipit: klippejä ei löytynyt: " + ", ".join(sorted(puuttuvat)))


def kokoa_nla(armature):
    """Jokainen luuanimaatio omalle NLA-raidalleen, jotta glTF-vienti tekee niistä erilliset klipit."""
    ad = armature.animation_data_create()
    for t in list(ad.nla_tracks):
        ad.nla_tracks.remove(t)
    ad.action = None
    klipit = [a for a in bpy.data.actions if on_luuanimaatio(a)]
    for a in sorted(klipit, key=lambda x: x.name):
        a.use_fake_user = True
        raita = ad.nla_tracks.new()
        raita.name = a.name
        alku = int(a.frame_range[0])
        strip = raita.strips.new(a.name, alku, a)
        if hasattr(strip, "action_slot") and strip.action_slot is None:
            slotit = [s for s in getattr(a, "slots", []) if getattr(s, "target_id_type", "OBJECT") == "OBJECT"]
            if slotit:
                strip.action_slot = slotit[0]
    return [a.name for a in klipit]


def vie_glb(polku):
    kansio = os.path.dirname(os.path.abspath(polku))
    os.makedirs(kansio, exist_ok=True)
    toivotut = {
        "filepath": os.path.abspath(polku),
        "export_format": "GLB",
        "use_selection": False,
        "export_yup": True,
        "export_apply": False,
        "export_texcoords": True,
        "export_normals": True,
        "export_tangents": False,
        "export_materials": "EXPORT",
        "export_image_format": "AUTO",
        "export_cameras": False,
        "export_lights": False,
        "export_extras": False,
        "export_skins": True,
        "export_all_influences": False,
        "export_def_bones": False,
        "export_rest_position_armature": True,
        "export_animations": True,
        "export_animation_mode": "ACTIONS",
        "export_anim_single_armature": True,
        "export_reset_pose_bones": True,
        "export_force_sampling": True,
        "export_frame_range": False,
        "export_anim_slide_to_zero": True,
        "export_optimize_animation_size": True,
        "export_morph": True,
        "export_draco_mesh_compression_enable": False,
    }
    # Blenderin versiot nimeävät asetuksia välillä uudelleen: annetaan vain olemassa olevat.
    olemassa = set(bpy.ops.export_scene.gltf.get_rna_type().properties.keys())
    asetukset = {k: v for k, v in toivotut.items() if k in olemassa}
    puuttuvat = sorted(set(toivotut) - olemassa)
    if puuttuvat:
        viesti("Tämä Blender ei tunne vientiasetuksia: " + ", ".join(puuttuvat) + " (ohitetaan).")
    bpy.ops.export_scene.gltf(**asetukset)
    viesti("Viety: " + polku)


# ---------------------------------------------------------------- pääohjelma

def main():
    liput = lue_liput()
    sisaan = os.path.abspath(liput["sisaan"])
    if not os.path.exists(sisaan):
        raise SystemExit("Tiedostoa ei löydy: " + sisaan)
    if not str(liput["ulos"]).lower().endswith(".glb"):
        raise SystemExit("--ulos pitää olla .glb-tiedosto.")
    korkeus = float(liput["korkeus"])
    pituus = float(liput["pituus"])
    tavoite = int(float(liput["kolmiot"]))

    viesti("Blender %s, malli %s" % (bpy.app.version_string, liput["id"] or "-"))
    bpy.ops.wm.read_factory_settings(use_empty=True)
    tuo(sisaan)

    poistettu = poista_turhat()
    arm = max(armaturet(), key=lambda a: len(a.data.bones), default=None)
    if len(armaturet()) > 1:
        varoitus("Mallissa on %d luurankoa. Pääluuranko: %s." % (len(armaturet()), arm.name))

    lisat = [p for p in str(liput["lisaklipit"]).split(",") if p.strip()]
    tuo_lisaklipit([os.path.abspath(p.strip()) for p in lisat], arm)
    for a in bpy.data.actions:
        a.use_fake_user = True

    kaannetty = kaanna(liput, arm)
    leikkaus = leikkaa_pohja(liput, korkeus, pituus)
    if leikkaus and leikkaus.get("leikattu"):
        poista_turhat()  # kokonaan leikatut verkot (esim. erillinen jalustaobjekti)
    alku_k, loppu_k, kerroin = skaalaa_ja_keskita(korkeus, pituus)
    staattinen = sovella_muunnokset_jos_staattinen()
    leivotut = leivo_luurankoihin()
    if leivotut and poista_turhat():
        viesti("Tyhjät vanhemmat poistettu leipomisen jälkeen.")
    tarkista_mitat(korkeus, pituus)
    alku_t, loppu_t = karsi_kolmiot(tavoite)
    if loppu_t < alku_t:
        # Karsinta voi siirtää alinta kohtaa tai korkeutta hieman (esim. LOD-versiot, ~1–3 cm):
        # mitoitetaan ja asetetaan pohja uudelleen nollaan.
        skaalaa_ja_keskita(korkeus, pituus)
        sovella_muunnokset_jos_staattinen()
        leivo_luurankoihin()
    pien, suur = tarkista_mitat(korkeus, pituus)
    loppu_k = suur.z - pien.z
    viesti("Lopullinen mitta lepoasennossa: korkeus %.4f m, vaakapituus %.4f m, alin kohta z=%.4f."
           % (loppu_k, vaakapituus(pien, suur), pien.z))

    nimetyt = nimea_klipit(lue_klipit(liput["klipit"], liput["id"]))
    for vanha, uusi in nimetyt:
        viesti("Klippi %s → %s" % (vanha, uusi))
    if liput["paikallaan"] and arm is not None:
        poista_root_motion(arm)
    litistettavat = {k.strip() for k in str(liput["paikallaan-klipit"]).split(",") if k.strip()}
    if (litistettavat or liput["alku-lepoon"]) and arm is not None:
        lantio_lepoon(arm, litistettavat, liput["alku-lepoon"])
    klipit = kokoa_nla(arm) if arm is not None else []

    bpy.data.orphans_purge(do_local_ids=True, do_linked_ids=True, do_recursive=True)
    vie_glb(liput["ulos"])
    if liput["tallenna-blend"]:
        bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(liput["tallenna-blend"]))
        viesti("Tallennettu: " + liput["tallenna-blend"])

    raportti = {
        "id": liput["id"],
        "sisaan": sisaan,
        "ulos": os.path.abspath(liput["ulos"]),
        "poistettuja_objekteja": poistettu,
        "kaannetty_astetta": kaannetty,
        "korkeus_ennen": round(alku_k, 4),
        "korkeus_jalkeen": round(loppu_k, 4),
        "skaala": round(kerroin, 6),
        "pituus_jalkeen": round(vaakapituus(pien, suur), 4),
        "leveys_x": round(suur.x - pien.x, 4),
        "syvyys_y": round(suur.y - pien.y, 4),
        "leikkaus": leikkaus,
        "alin_jalkeen": round(pien.z, 4),
        "muunnokset_leivottu": staattinen or leivotut > 0,
        "kolmiot_ennen": alku_t,
        "kolmiot_jalkeen": loppu_t,
        "luita": len(arm.data.bones) if arm else 0,
        "klipit": klipit,
        "nimetyt": [{"vanha": v, "uusi": u} for v, u in nimetyt],
    }
    print("[siivoa] RAPORTTI " + json.dumps(raportti, ensure_ascii=False), flush=True)
    viesti("Valmis. Seuraavaksi: cd tools && node putki/optimoi.mjs --id %s" % (liput["id"] or "<id>"))


if __name__ == "__main__":
    if bpy is None:
        print(__doc__)
        print("Tämä skripti ajetaan Blenderissä: blender -b -P tools/putki/siivoa.py -- --sisaan ... --ulos ...")
        sys.exit(1)
    try:
        main()
    except SystemExit as e:
        if e.code not in (0, None):
            print("[siivoa] VIRHE: %s" % e.code, flush=True)
            sys.exit(1)
        raise
