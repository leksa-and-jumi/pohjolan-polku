"""Rakentaa elokuvan kohtauksen: blender -b --python-exit-code 1 -P tools/elokuva/rakenna.py [-- k1_ilma k3_kavely]

Tekee assets/source/elokuva/elokuva.blend: yhteinen maailma (maasto, vesi, mallikirjasto) ja yksi
scene per kuva (kuvat.py). Ilman argumentteja rakennetaan kaikki kuvat. Kirjoittaa myös
tapahtumat.json (askelten ja iskujen ruudut äänitystä varten).
"""

import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bpy  # noqa: E402

import kuvat as K  # noqa: E402
import maasto as M  # noqa: E402
import sironta as S  # noqa: E402
import yhteiset as Y  # noqa: E402


def main():
    valitut = Y.argumentit() or [n for n, _ in K.KUVAT]
    t0 = time.time()
    Y.tyhjenna()
    tyo = bpy.context.scene
    tyo.name = "_tyo"
    maailma = bpy.data.collections.new("Maailma")
    maasto = M.rakenna_maasto(maailma)
    M.rakenna_vesi(maailma)
    mallit, ryhmat = S.lataa_mallit(tyo.collection)
    # mallikirjasto ei kuulu mihinkään renderöitävään sceneen
    tyo.collection.children.unlink(mallit)
    mallit.use_fake_user = True
    print("maailma valmis %.1f s" % (time.time() - t0))
    for nimi, pituus in K.KUVAT:
        if nimi not in valitut:
            continue
        t1 = time.time()
        k = K.Kuva(nimi, pituus, maailma, maasto, ryhmat)
        K.RAKENTAJAT[nimi](k)
        print("kuva %s valmis %.1f s %s" % (nimi, time.time() - t1, K.TAPAHTUMAT.get(nimi, "")))
    # työscene pois (tuonnit tehtiin siihen)
    for o in list(tyo.collection.objects):
        tyo.collection.objects.unlink(o)
    if bpy.context.window_manager.windows:
        bpy.context.window_manager.windows[0].scene = bpy.data.scenes[valitut[0]]
    K.tallenna_tapahtumat()
    os.makedirs(Y.ULOS, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=Y.BLEND, compress=False)
    print("tallennettu %s (%.1f s)" % (Y.BLEND, time.time() - t0))


main()
