"""Pohjolan polku: aseiden ja kilpien siivous Blenderissä (erätyökalu, uudelleenajettava).

Käyttö (repon juuresta):
  /Applications/Blender.app/Contents/MacOS/Blender -b --python-exit-code 1 -P tools/putki/aseet.py -- \\
      --kaikki [--lahde /polku/assets/source] [--kuvat /polku/kansio]
  ... -- --id ase-kirves-6 [--id ase-miekka-7 ...]

Lukee  <lahde>/<id>/meshy-malli.glb      (Meshy T2.5, noin 3000 kolmiota, PBR 2k)
Kirjoittaa assets/source/<id>/<id>-siivottu.glb  (repon juuressa, gitignoroitu; optimoi.mjs --id <id> jatkaa siitä)
Asetukset: tools/putki/aseet.json (tyyppi, pituus, ote, hehku, kolmiot).

Sopimus (glTF, Y ylös, pelin yksiköt: viikinki 2,0 korkea kuten src/rigs.js):
  kirves, miekka, vasara: origo = tarttumakohta (nyrkin keskikohta kahvassa). Varsi +Y-akselilla, kärki/terä
      ylöspäin (+Y). Kirveen terän leikkaava reuna ja miekan terän toinen särmä osoittavat +Z. Vasaran lyöntipinta +Z.
  kilpi: origo takapinnassa keskellä (käsivarren kohdalla), etupinta (kupu) osoittaa +Z, kilven "ylös" +Y.
  jousi: origo kahvassa, raajat ±Y, selkä (poispäin ampujasta) +Z. Raajojen kärkien jänteen kiinnityspisteet
      ovat scenen extrasissa (ase.karjet).
Scenen extras "ase" (JSON-merkkijono): tyyppi, pituus, ote_sade (kahvan säde otteen kohdalla), karjet, hehku.

Vaiheet jokaiselle mallille:
  1. Tuo GLB, yhdistää verkot ja leipoo muunnokset verkkoon.
  2. Suoristaa asennon pääkomponenttianalyysillä (PCA): pisin akseli +Y:ksi. Kirveellä ja vasaralla akseli
     sovitetaan pelkkään varteen (pää ei vino sitä), miekalla terään, jousella kärjestä kärkeen.
     Pää (kirves, vasara) = leveämpi pää ylös; miekan väistin (levein kohta) alas.
     Terän suunta: kirveen pään kauimmainen puoli varresta (+Z); miekalla terän leveyssuunta.
     Kilpi: ohuin akseli on normaali; kupu (keskikohta pullottaa) eteen +Z.
  3. Skaalaa pituuteen ja siirtää origon tarttumakohtaan (kilvellä takapintaan).
  4. Karsii kolmiot budjettiin (Decimate/Collapse) ja pehmentää normaalit kulman mukaan.
  5. Tekstuurit: perusväri <= 1024, normal ja metallic-roughness 512. Hehkuville tasoille (tähti, huurre,
     suo, tuli, kide) tehdään emissiveTexture kynnystämällä perusvärikartan kirkkaat ja värikylläiset osat
     (riimut, tähtipilkut, laavahalkeamat, kristallit); emissiveFactor = 1 (peli säätää voimakkuuden).
  6. Vie GLB:n (kuvat PNG/JPEG laatu 100; optimoi.mjs pakkaa JPEG:ksi).
  7. --kuvat: renderöi jokaisesta esikatselukuvan (sivulta ja 3/4-kulmasta, punainen piste = origo).

Lopuksi rivi "[aseet] RAPORTTI {...}" per malli.
"""

import json
import math
import os
import sys

try:
    import bpy
    import numpy as np
    from mathutils import Matrix, Vector
except ImportError:  # ajetaan ilman Blenderiä (py_compile)
    bpy = None

SKRIPTI = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(SKRIPTI, "..", ".."))

# glTF (Y ylös, +Z eteen) -> Blender (Z ylös, -Y eteen): b = C g
C = None if bpy is None else np.array([[1.0, 0, 0], [0, 0, -1.0], [0, 1.0, 0]])


def viesti(t):
    print("[aseet] " + t, flush=True)


def lue_liput():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    l = {"id": [], "kaikki": False, "lahde": os.path.join(REPO, "assets", "source"), "ulos": os.path.join(REPO, "assets", "source"),
         "asetukset": os.path.join(SKRIPTI, "aseet.json"), "kuvat": "", "ei-vientia": False}
    i = 0
    while i < len(argv):
        a = argv[i]
        if a == "--id":
            l["id"].append(argv[i + 1]); i += 2
        elif a in ("--kaikki", "--ei-vientia"):
            l[a[2:]] = True; i += 1
        elif a in ("--lahde", "--ulos", "--asetukset", "--kuvat"):
            l[a[2:]] = os.path.abspath(argv[i + 1]); i += 2
        else:
            raise SystemExit("Tuntematon lippu: " + a)
    return l


# ---------------------------------------------------------------- geometria

def pca(P, w=None):
    w = np.ones(len(P)) if w is None else w
    w = w / w.sum()
    c = (P * w[:, None]).sum(0)
    D = P - c
    val, vec = np.linalg.eigh((D * w[:, None]).T @ D)
    j = np.argsort(val)[::-1]
    return c, vec[:, j].T, val[j]


def yks(v):
    n = np.linalg.norm(v)
    return v / n if n > 1e-12 else v


def kohtisuora(v, akseli):
    return yks(v - (v @ akseli) * akseli)


def profiili(t, a, b, nb=40):
    """Leveys pituusakselin viipaleittain: max(a:n ja b:n vaihteluväli) viipaleessa."""
    u = (t - t.min()) / max(t.max() - t.min(), 1e-9)
    lev = np.zeros(nb)
    for i in range(nb):
        m = (u >= i / nb) & (u <= (i + 1) / nb)
        if m.sum() > 2:
            lev[i] = max(np.ptp(a[m]), np.ptp(b[m]))
    return lev


def kehys_pitka(V, F, W, tyyppi, aset):
    """Palauttaa (piste varren linjalla, X, Y, Z) glTF-koordinaateissa."""
    c, ax, _ = pca(F, W)
    Y = ax[0]
    t = (V - c) @ Y
    lev = profiili(t, (V - c) @ ax[1], (V - c) @ ax[2])
    nb = len(lev)
    if tyyppi in ("kirves", "vasara"):
        if lev[: int(.35 * nb)].max() > lev[int(.65 * nb):].max():
            Y = -Y
    elif tyyppi == "miekka":
        if np.argmax(lev) > nb / 2:
            Y = -Y
    elif tyyppi == "jousi":
        if Y[1] < 0:
            Y = -Y

    def u_arvot(P, c0, Y0):
        tt = (P - c0) @ Y0
        tv = (V - c0) @ Y0
        return (tt - tv.min()) / max(np.ptp(tv), 1e-9)

    if tyyppi in ("kirves", "vasara"):
        uF = u_arvot(F, c, Y)
        m = (uF > .04) & (uF < (.5 if tyyppi == "vasara" else .55))
        c2, ax2, _ = pca(F[m], W[m])
        Y2 = ax2[0] if ax2[0] @ Y > 0 else -ax2[0]
    elif tyyppi == "miekka":
        tv = (V - c) @ Y
        lev = profiili(tv, (V - c) @ ax[1], (V - c) @ ax[2])
        g = (np.argmax(lev) + .5) / len(lev)
        uF = u_arvot(F, c, Y)
        m = (uF > g + .08) & (uF < .95)
        c2, ax2, _ = pca(F[m], W[m])
        Y2 = ax2[0] if ax2[0] @ Y > 0 else -ax2[0]
    else:  # jousi: kärjestä kärkeen
        tv = (V - c) @ Y
        a, b = V[np.argmin(tv)], V[np.argmax(tv)]
        Y2 = yks(b - a)
        c2 = (a + b) / 2

    D = V - c2
    D = D - np.outer(D @ Y2, Y2)
    tv = (V - c2) @ Y2
    u = (tv - tv.min()) / max(np.ptp(tv), 1e-9)
    if tyyppi in ("kirves", "vasara"):
        m = u > .62
        _, axd, _ = pca(D[m])
        u1 = kohtisuora(axd[0], Y2)
        s = D[m] @ u1
        Z = u1 if (tyyppi == "vasara" or s.max() >= -s.min()) else -u1
        if tyyppi == "vasara" and Z[2] < 0:
            Z = -Z
    elif tyyppi == "miekka":
        m = (u > .35) & (u < .9)
        _, axd, _ = pca(D[m])
        Z = kohtisuora(axd[0], Y2)
        if Z[2] < 0:
            Z = -Z
    else:  # jousi: raajojen keskikohdat pullistuvat selän puolelle
        th = np.abs(u - .5)
        m = (th > .12) & (th < .38)
        Z = kohtisuora(D[m].mean(0), Y2)
    if aset.get("kaanna_y"):
        Y2 = -Y2
    if aset.get("kaanna_z"):
        Z = -Z
    X = yks(np.cross(Y2, Z))
    Z = yks(np.cross(X, Y2))
    return c2, X, Y2, Z


def kehys_kilpi(V, F, W, aset):
    c, ax, _ = pca(F, W)
    n = ax[2]
    a1, a2 = ax[0], ax[1]
    p1, p2 = (V - c) @ a1, (V - c) @ a2
    c0 = c + a1 * (p1.min() + p1.max()) / 2 + a2 * (p2.min() + p2.max()) / 2
    D = V - c0
    h = D @ n
    r = np.linalg.norm(D - np.outer(h, n), axis=1)
    R = r.max()
    kes, reuna = r < .22 * R, r > .85 * R
    hr = h[reuna].mean()
    Z = n if (h[kes].max() - hr) >= (hr - h[kes].min()) else -n
    if aset.get("kaanna_z"):
        Z = -Z
    ylos = np.array([0, 1.0, 0]) - (np.array([0, 1.0, 0]) @ Z) * Z
    Y = yks(ylos) if np.linalg.norm(ylos) > .3 else a1
    X = yks(np.cross(Y, Z))
    Y = yks(np.cross(Z, X))
    return c0, X, Y, Z, R


# ---------------------------------------------------------------- Blender-apurit

def tyhjenna():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def tuo(polku):
    a = {"filepath": polku}
    if "disable_bone_shape" in bpy.ops.import_scene.gltf.get_rna_type().properties.keys():
        a["disable_bone_shape"] = True
    bpy.ops.import_scene.gltf(**a)
    verkot = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    if not verkot:
        raise RuntimeError("Mallissa ei ole verkkoa")
    for o in verkot:
        mw = o.matrix_world.copy()
        o.parent = None
        o.data.transform(mw)
        o.matrix_world = Matrix.Identity(4)
    for o in list(bpy.context.scene.objects):
        if o.type != "MESH":
            bpy.data.objects.remove(o, do_unlink=True)
    if len(verkot) > 1:
        bpy.ops.object.select_all(action="DESELECT")
        for o in verkot:
            o.select_set(True)
        bpy.context.view_layer.objects.active = verkot[0]
        bpy.ops.object.join()
    obj = verkot[0]
    obj.name = "ase"
    return obj


def kolmiot(obj):
    obj.data.calc_loop_triangles()
    return len(obj.data.loop_triangles)


def pisteet(obj):
    me = obj.data
    V = np.zeros(len(me.vertices) * 3)
    me.vertices.foreach_get("co", V)
    V = V.reshape(-1, 3) @ C   # Blender -> glTF (rivivektorit: g = b C)
    F = np.zeros(len(me.polygons) * 3)
    me.polygons.foreach_get("center", F)
    W = np.zeros(len(me.polygons))
    me.polygons.foreach_get("area", W)
    return V, F.reshape(-1, 3) @ C, np.maximum(W, 1e-12)


def muunna(obj, R, s, keski, origo):
    """q = s R (p - keski) - origo glTF-koordinaateissa, leivotaan verkkoon Blender-koordinaateissa."""
    A = C @ (s * R) @ C.T
    t = C @ (-(s * R) @ keski - origo)
    M = Matrix(((A[0, 0], A[0, 1], A[0, 2], t[0]), (A[1, 0], A[1, 1], A[1, 2], t[1]),
                (A[2, 0], A[2, 1], A[2, 2], t[2]), (0, 0, 0, 1)))
    obj.data.transform(M)
    obj.data.update()


def karsi(obj, tavoite):
    alku = kolmiot(obj)
    for _ in range(3):
        nyt = kolmiot(obj)
        if nyt <= tavoite:
            break
        mod = obj.modifiers.new("Karsinta", "DECIMATE")
        mod.decimate_type = "COLLAPSE"
        mod.ratio = max(.05, min(1.0, tavoite / nyt * .97))
        mod.use_collapse_triangulate = True
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.modifier_apply(modifier=mod.name)
    # Normaalit: Meshyn omat (custom split) normaalit eivät säily karsinnassa siististi -> kulmapehmennys
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    try:
        bpy.ops.mesh.customdata_custom_splitnormals_clear()
    except Exception:
        pass
    try:
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(38))
    except Exception:
        bpy.ops.object.shade_smooth()
    return alku, kolmiot(obj)


# ---------------------------------------------------------------- materiaali ja tekstuurit

def etsi_kuva(soketti):
    """Kuvasolmu, joka syöttää sokettia (myös Normal Map- ja Separate Color -solmujen läpi)."""
    pino = [soketti]
    while pino:
        s = pino.pop()
        for l in s.links:
            n = l.from_node
            if n.type == "TEX_IMAGE":
                return n
            pino.extend(i for i in n.inputs if i.is_linked)
    return None


def hsv(rgb):
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    mx, mn = rgb.max(-1), rgb.min(-1)
    d = mx - mn
    h = np.zeros_like(mx)
    m = d > 1e-6
    rr = m & (mx == r)
    gg = m & (mx == g) & ~rr
    bb = m & ~rr & ~gg
    h[rr] = ((g - b)[rr] / d[rr]) % 6
    h[gg] = (b - r)[gg] / d[gg] + 2
    h[bb] = (r - g)[bb] / d[bb] + 4
    return h * 60, np.where(mx > 1e-6, d / np.maximum(mx, 1e-6), 0), mx


def pehmea(x, a, b):
    return np.clip((x - a) / max(b - a, 1e-6), 0, 1)


def tee_hehku(kuva, spec, koko):
    """Emissiivinen kartta perusvärikartasta: vain hehkuvat osat, muut mustia. Palauttaa (kuva, peitto %)."""
    w, h = kuva.size
    px = np.array(kuva.pixels[:], dtype=np.float32).reshape(h, w, 4)[..., :3]
    # Blenderin pikselit ovat lineaarisia vain float-kuvilla; 8-bittiset sRGB-kuvat tulevat sRGB-arvoina.
    H, S, Vv = hsv(px)
    kes, lev = spec["savy"]
    ero = np.abs(((H - kes + 180) % 360) - 180)
    ikkuna = pehmea(lev - ero, 0, 8) * pehmea(S, spec["min_s"] - .06, spec["min_s"] + .06)
    vraja = spec["min_v"]
    if spec.get("v_pct") and (ikkuna > .5).sum() > 50:
        # suhteellinen kynnys: vain sävyikkunan kirkkaimmat pikselit (esim. suon vaaleat suonet tummaa sammalta vasten)
        vraja = max(vraja, float(np.percentile(Vv[ikkuna > .5], spec["v_pct"])))
    m = ikkuna * pehmea(Vv, vraja - .06, vraja + .06)
    if spec.get("valkoinen_v"):
        m = np.maximum(m, pehmea(Vv, spec["valkoinen_v"] - .04, spec["valkoinen_v"] + .04))
    e = np.clip(px * m[..., None] * spec.get("vahvistus", 1.0), 0, 1)
    peitto = float((m > .5).mean() * 100)
    uusi = bpy.data.images.new(kuva.name + "_hehku", w, h, alpha=False)
    uusi.colorspace_settings.name = "sRGB"
    out = np.ones((h, w, 4), dtype=np.float32)
    out[..., :3] = e
    uusi.pixels.foreach_set(out.ravel())
    if koko and koko < w:
        uusi.scale(koko, koko)
    uusi.file_format = "PNG"
    uusi.pack()
    return uusi, peitto


def kasittele_materiaali(obj, aset, oletus, hehkut):
    mat = obj.data.materials[0]
    nt = mat.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    bc = etsi_kuva(bsdf.inputs["Base Color"])
    mr = etsi_kuva(bsdf.inputs["Roughness"]) or etsi_kuva(bsdf.inputs["Metallic"])
    nm = etsi_kuva(bsdf.inputs["Normal"])
    tiedot = {}
    hehku = aset.get("hehku")
    if hehku and bc:
        kuva, peitto = tee_hehku(bc.image, hehkut[hehku], aset.get("hehkukoko", oletus["hehkukoko"]))
        n = nt.nodes.new("ShaderNodeTexImage")
        n.image = kuva
        n.location = (bc.location[0], bc.location[1] - 600)
        nt.links.new(n.outputs["Color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = 1.0
        tiedot["hehku_peitto"] = round(peitto, 2)
    for solmu, koko in ((bc, aset.get("tekstuuri", oletus["tekstuuri"])), (nm, aset.get("normaali", oletus["normaali"])),
                        (mr, aset.get("mr", oletus["mr"]))):
        if solmu and solmu.image and solmu.image.size[0] > koko:
            solmu.image.scale(koko, koko)
    tiedot["kuvat"] = {k: (s.image.size[0] if s and s.image else None) for k, s in (("perus", bc), ("normaali", nm), ("mr", mr))}
    mat.name = obj.name
    return tiedot


# ---------------------------------------------------------------- vienti ja renderöinti

def vie(polku):
    os.makedirs(os.path.dirname(polku), exist_ok=True)
    toivotut = {
        "filepath": polku, "export_format": "GLB", "use_selection": False, "export_yup": True, "export_apply": True,
        "export_texcoords": True, "export_normals": True, "export_tangents": False, "export_materials": "EXPORT",
        "export_image_format": "AUTO", "export_image_quality": 100, "export_jpeg_quality": 100,
        "export_cameras": False, "export_lights": False, "export_extras": True, "export_skins": False,
        "export_animations": False, "export_morph": False, "export_draco_mesh_compression_enable": False,
    }
    olemassa = set(bpy.ops.export_scene.gltf.get_rna_type().properties.keys())
    bpy.ops.export_scene.gltf(**{k: v for k, v in toivotut.items() if k in olemassa})


def renderoi(obj, polku, otsikko):
    sc = bpy.context.scene
    for e in ("BLENDER_EEVEE_NEXT", "BLENDER_EEVEE"):
        try:
            sc.render.engine = e
            break
        except TypeError:
            continue
    sc.render.resolution_x = sc.render.resolution_y = 420
    sc.render.film_transparent = False
    if sc.world is None:
        sc.world = bpy.data.worlds.new("maailma")
    sc.world.use_nodes = True
    bg = sc.world.node_tree.nodes.get("Background")
    bg.inputs[0].default_value = (.62, .64, .66, 1)
    bg.inputs[1].default_value = .9
    sc.view_settings.view_transform = "Standard"
    # origomerkki
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.018, location=(0, 0, 0))
    merkki = bpy.context.active_object
    mm = bpy.data.materials.new("merkki")
    mm.use_nodes = True
    mm.node_tree.nodes["Principled BSDF"].inputs["Emission Color"].default_value = (1, 0, 0, 1)
    mm.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 3
    merkki.data.materials.append(mm)
    bpy.ops.object.light_add(type="SUN", rotation=(math.radians(50), math.radians(10), math.radians(-30)))
    bpy.context.active_object.data.energy = 3.0
    cam_d = bpy.data.cameras.new("kamera")
    cam_d.type = "ORTHO"
    cam = bpy.data.objects.new("kamera", cam_d)
    sc.collection.objects.link(cam)
    sc.camera = cam
    bb = np.array([obj.matrix_world @ Vector(v) for v in obj.bound_box])
    keski = Vector(((bb.min(0) + bb.max(0)) / 2).tolist())
    koko = float(np.ptp(bb, axis=0).max())
    cam_d.ortho_scale = koko * 1.15
    kuvat = []
    # sivulta (+X): terän +Z (Blender -Y) näkyy vasemmalla; 3/4 edestä
    for nimi, suunta in (("sivu", Vector((1, 0, 0))), ("kulma", Vector((.6, -.75, .3)).normalized())):
        cam.location = keski + suunta * (koko * 3)
        cam.rotation_euler = (keski - cam.location).to_track_quat("-Z", "Y").to_euler()
        p = polku.replace(".png", "-" + nimi + ".png")
        sc.render.filepath = p
        bpy.ops.render.render(write_still=True)
        kuvat.append(p)
    return kuvat


# ---------------------------------------------------------------- pääohjelma

def kasittele(mid, aset, oletus, hehkut, liput):
    tyhjenna()
    lahde = os.path.join(liput["lahde"], mid, "meshy-malli.glb")
    if not os.path.exists(lahde):
        raise RuntimeError("Lähdettä ei löydy: " + lahde)
    obj = tuo(lahde)
    tyyppi = aset["tyyppi"]
    V, F, W = pisteet(obj)
    raportti = {"id": mid, "tyyppi": tyyppi, "kolmiot_alussa": kolmiot(obj)}
    if tyyppi == "kilpi":
        keski, X, Y, Z, R = kehys_kilpi(V, F, W, aset)
        Rm = np.array([X, Y, Z])
        s = aset["pituus"] / (2 * R)
        Q = (V - keski) @ Rm.T * s
        r = np.linalg.norm(Q[:, :2], axis=1)
        taka = float(np.percentile(Q[r < .3 * aset["pituus"] / 2, 2], 2))
        origo = np.array([0, 0, taka])
        ext = {"tyyppi": "kilpi", "halkaisija": aset["pituus"], "paksuus": round(float(np.ptp(Q[:, 2])), 4)}
    else:
        keski, X, Y, Z = kehys_pitka(V, F, W, tyyppi, aset)
        Rm = np.array([X, Y, Z])
        Q = (V - keski) @ Rm.T
        s = aset["pituus"] / np.ptp(Q[:, 1])
        Q = Q * s
        ymin = Q[:, 1].min()
        if tyyppi in ("kirves", "vasara"):
            yo = ymin + aset.get("ote", .13)
        elif tyyppi == "miekka":
            lev = profiili(Q[:, 1], Q[:, 0], Q[:, 2], 60)
            yv = ymin + (np.argmax(lev[:30]) + .5) / 60 * np.ptp(Q[:, 1])
            yo = ymin + aset.get("ote", .55) * (yv - ymin)
            raportti["vaistin_y"] = round(float(yv - yo), 3)
        else:
            yo = (Q[:, 1].min() + Q[:, 1].max()) / 2
        for leveys in (.015, .025, .04, .06, .1):   # harvassa verkossa (pitkä sylinteri) viipaleeseen ei aina osu kärkiä
            viipale = np.abs(Q[:, 1] - yo) < leveys
            if viipale.sum() >= 8:
                break
        x0 = (Q[viipale, 0].min() + Q[viipale, 0].max()) / 2
        z0 = (Q[viipale, 2].min() + Q[viipale, 2].max()) / 2
        # kahvan säde: mediaani etäisyys keskilinjasta (ei piikkejä eikä kääreen reunoja)
        sade = float(np.median(np.hypot(Q[viipale, 0] - x0, Q[viipale, 2] - z0)))
        origo = np.array([x0, yo, z0])
        ext = {"tyyppi": tyyppi, "pituus": aset["pituus"], "ote_sade": round(float(sade), 4)}
        raportti["ote_alapaasta"] = round(float(yo - ymin), 3)
    muunna(obj, Rm, s, keski, origo)
    if tyyppi == "jousi":
        V2, _, _ = pisteet(obj)
        karjet = []
        for merkki in (1, -1):
            y = V2[:, 1] * merkki
            m = y > y.max() - .03
            karjet.append([round(float(x), 4) for x in V2[m].mean(0)])
        ext["karjet"] = karjet
    alku, loppu = karsi(obj, aset.get("kolmiot", oletus["kolmiot"]))
    tiedot = kasittele_materiaali(obj, aset, oletus, hehkut)
    if aset.get("hehku"):
        ext["hehku"] = aset["hehku"]
    V3, _, _ = pisteet(obj)
    mitat = np.ptp(V3, axis=0)
    ext["sopimus"] = "origo = ote; +Y kärki; +Z terä/etupinta" if tyyppi != "kilpi" else "origo = takapinta keskellä; +Z etupinta"
    bpy.context.scene["ase"] = json.dumps(ext, ensure_ascii=False)
    raportti.update({"kolmiot": loppu, "mitat": [round(float(x), 3) for x in mitat],
                     "min": [round(float(x), 3) for x in V3.min(0)], "max": [round(float(x), 3) for x in V3.max(0)], **tiedot, "extras": ext})
    ulos = os.path.join(liput["ulos"], mid, mid + "-siivottu.glb")
    if not liput["ei-vientia"]:
        vie(ulos)
        raportti["ulos"] = ulos
    if liput["kuvat"]:
        os.makedirs(liput["kuvat"], exist_ok=True)
        raportti["kuvat"] = renderoi(obj, os.path.join(liput["kuvat"], mid + ".png"), mid)
    print("[aseet] RAPORTTI " + json.dumps(raportti, ensure_ascii=False), flush=True)
    return raportti


def main():
    liput = lue_liput()
    with open(liput["asetukset"], encoding="utf-8") as f:
        A = json.load(f)
    idt = list(A["mallit"]) if liput["kaikki"] else liput["id"]
    if not idt:
        raise SystemExit("Anna --id <id> tai --kaikki")
    virheet = []
    for mid in idt:
        if mid not in A["mallit"]:
            raise SystemExit("Mallia ei ole tiedostossa aseet.json: " + mid)
        try:
            kasittele(mid, A["mallit"][mid], A["oletus"], A["hehkut"], liput)
        except Exception as e:  # yksi rikkinäinen malli ei kaada koko erää
            import traceback
            traceback.print_exc()
            virheet.append("%s: %s" % (mid, e))
    if virheet:
        viesti("VIRHEET: " + "; ".join(virheet))
        sys.exit(1)


if bpy is not None and __name__ == "__main__":
    main()
