"""Renderöi kuvat PNG-sarjoiksi (jatkettavissa: valmiit ruudut ohitetaan).

blender -b assets/source/elokuva/elokuva.blend --python-exit-code 1 -P tools/elokuva/renderoi.py -- \\
    [--laatu esikatselu|lopullinen] [--kuvat k1_ilma,k3_kavely] [--ruudut 1,40,80] [--ulos kansio]

esikatselu: 480 px leveä, vähän näytteitä, ruudut annetaan --ruudut-listalla (oletus: alku, keski, loppu).
lopullinen: 1920x804, kaikki ruudut kansioon assets/source/elokuva/ruudut/<kuva>/####.png.
"""

import argparse
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bpy  # noqa: E402

import yhteiset as Y  # noqa: E402

LAADUT = {
    # prosentti 1920x804:stä, TAA-näytteet, tilavuustiilen koko, tilavuusnäytteet
    "esikatselu": dict(pros=25, naytteet=12, tiili="8", tilnayt=48),
    "keski": dict(pros=50, naytteet=24, tiili="8", tilnayt=64),
    "lopullinen": dict(pros=100, naytteet=40, tiili="4", tilnayt=96),
    "nopea": dict(pros=100, naytteet=20, tiili="8", tilnayt=64),
}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--laatu", default="esikatselu")
    ap.add_argument("--kuvat", default="")
    ap.add_argument("--ruudut", default="")
    ap.add_argument("--ulos", default="")
    ap.add_argument("--animaatio", action="store_true", help="renderöi sarjana (nopein, lopulliseen)")
    a = ap.parse_args(Y.argumentit())
    L = LAADUT[a.laatu]
    kuvat = [s for s in bpy.data.scenes if s.name.startswith("k") and s.camera]
    if a.kuvat:
        kuvat = [s for s in kuvat if s.name in a.kuvat.split(",")]
    wm = bpy.context.window_manager
    for sc in kuvat:
        # frame_set arvioi animaation vain ikkunan aktiivisessa scenessä
        if wm.windows:
            wm.windows[0].scene = sc
        r = sc.render
        r.resolution_percentage = L["pros"]
        sc.eevee.taa_render_samples = L["naytteet"]
        sc.eevee.volumetric_tile_size = L["tiili"]
        sc.eevee.volumetric_samples = L["tilnayt"]
        if a.animaatio:
            # yksi animaatiorenderöinti pitää depsgraphin elossa ruutujen välillä (paljon nopeampi kuin
            # render() ruutu kerrallaan); valmiit ruudut ohitetaan (use_overwrite=False)
            kansio = os.path.join(a.ulos or Y.RUUDUT, sc.name)
            os.makedirs(kansio, exist_ok=True)
            alku, loppu = sc.frame_start, sc.frame_end
            if a.ruudut:
                rr = [int(x) for x in a.ruudut.split(",")]
                sc.frame_start, sc.frame_end = min(rr), max(rr)
            r.filepath = os.path.join(kansio, "####")
            r.use_file_extension = True
            r.use_overwrite = False
            r.use_placeholder = False
            t0 = time.time()
            bpy.ops.render.render(animation=True, scene=sc.name)
            print("KUVA %s: ruudut %d-%d %.1f s" % (sc.name, sc.frame_start, sc.frame_end, time.time() - t0),
                  flush=True)
            sc.frame_start, sc.frame_end = alku, loppu
            continue
        if a.laatu == "lopullinen" and not a.ruudut:
            kansio = os.path.join(a.ulos or Y.RUUDUT, sc.name)
            os.makedirs(kansio, exist_ok=True)
            ruudut = list(range(sc.frame_start, sc.frame_end + 1))
            nimi = lambda f: os.path.join(kansio, "%04d.png" % f)
        else:
            kansio = a.ulos or os.path.join(Y.ESIKATSELU, a.laatu)
            os.makedirs(kansio, exist_ok=True)
            if a.ruudut:
                ruudut = [int(x) for x in a.ruudut.split(",")]
            else:
                ruudut = [sc.frame_start, (sc.frame_start + sc.frame_end) // 2, sc.frame_end]
            nimi = lambda f, sc=sc: os.path.join(kansio, "%s_%04d.png" % (sc.name, f))
        t0 = time.time()
        n = 0
        for f in ruudut:
            polku = nimi(f)
            if a.laatu == "lopullinen" and os.path.isfile(polku) and os.path.getsize(polku) > 0:
                continue
            sc.frame_set(f)
            r.filepath = polku
            t1 = time.time()
            bpy.ops.render.render(write_still=True, scene=sc.name)
            n += 1
            print("RUUTU %s %d %.1f s" % (sc.name, f, time.time() - t1), flush=True)
        print("KUVA %s: %d ruutua %.1f s" % (sc.name, n, time.time() - t0), flush=True)


main()
