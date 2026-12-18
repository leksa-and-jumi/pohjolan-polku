"""Koostaa valmiit PNG-sarjat, otsikon ja äänet videoksi (Blenderin VSE + FFmpeg, H.264 + AAC).

blender -b --python-exit-code 1 -P tools/elokuva/koosta.py -- [--ruudut kansio] [--ulos video.mp4] [--pros 100]

Lukee assets/source/elokuva/tapahtumat.json (rakenna.py kirjoittaa sen): kuvien järjestys ja pituudet sekä
tapahtumien ruudut (askeleet, korppi, murinat, karjaisu, isku) äänten ajoitukseen.
Kuva 1920x804 (2.39:1) keskitetään 1920x1080-ruutuun, jolloin ylä- ja alareunaan jää musta letterbox.
Äänet luetaan pelin gitignoroidusta äänikansiosta (Y.aanikansio()); video ei kuulu repoon.
"""

import argparse
import glob
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bpy  # noqa: E402

import yhteiset as Y  # noqa: E402


MASTER = 0.78   # kokonaistaso: huiput (karjaisu + taistelumusiikki) jäävät alle 0 dBFS


def strips(se):
    return se.strips if hasattr(se, "strips") else se.sequences


def kuvasarja(sc, nimi, kansio, kanava, alku, pituus):
    """Kuvasarja VSE:hen; puuttuvat ruudut korvataan viimeisellä olemassa olevalla (esikatselukoosteet)."""
    tiedostot = sorted(glob.glob(os.path.join(kansio, "*.png")))
    if not tiedostot:
        st = strips(sc.sequence_editor).new_effect(nimi, "COLOR", kanava, alku, length=pituus)
        st.color = (0.02, 0.02, 0.02)
        print("PUUTTUU", nimi)
        return st
    olemassa = {int(os.path.basename(t)[:4]): t for t in tiedostot if os.path.basename(t)[:4].isdigit()}
    lista = []
    viimeinen = tiedostot[0]
    for f in range(1, pituus + 1):
        viimeinen = olemassa.get(f, viimeinen)
        lista.append(viimeinen)
    if len(olemassa) < pituus:
        print("VAJAA %s: %d/%d ruutua" % (nimi, len(olemassa), pituus))
    st = strips(sc.sequence_editor).new_image(nimi, lista[0], kanava, alku)
    for t in lista[1:]:
        st.elements.append(os.path.basename(t))
    # elements.append olettaa saman kansion
    st.directory = os.path.dirname(lista[0]) + os.sep
    for el, t in zip(st.elements, lista):
        el.filename = os.path.basename(t)
    st.frame_final_duration = pituus
    return st


def avain(st, ominaisuus, pisteet):
    for f, v in pisteet:
        setattr(st, ominaisuus, v)
        st.keyframe_insert(ominaisuus, frame=f)


def aani(sc, aanet, nimi, kanava, alku, voima=1.0, lahto_s=0.0, kesto=None, nousu=0, lasku=0, avaimet=None):
    """Ääniklippi kohtaan `alku` (ruutu). lahto_s: mistä kohtaa tiedostoa aloitetaan (s).
    nousu/lasku: lineaarinen häivytys ruutuina alussa/lopussa."""
    polku = os.path.join(aanet, nimi + ".m4a")
    voima *= MASTER
    siirto = int(round(lahto_s * Y.FPS))
    st = strips(sc.sequence_editor).new_sound(nimi + "@%d" % alku, polku, kanava, alku - siirto)
    if siirto:
        st.frame_final_start = alku
    if kesto:
        st.frame_final_end = alku + kesto
    loppu = st.frame_final_end
    st.volume = voima
    if avaimet:
        avain(st, "volume", [(alku + f, v * voima) for f, v in avaimet])
    elif nousu or lasku:
        pts = []
        if nousu:
            pts += [(alku, 0.0), (alku + nousu, voima)]
        if lasku:
            pts += [(loppu - lasku, voima), (loppu, 0.0)]
        avain(st, "volume", pts)
    return st


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--ruudut", default=Y.RUUDUT)
    ap.add_argument("--ulos", default=os.path.join(Y.ULOS, "pohjolan-polku-demo.mp4"))
    ap.add_argument("--otsikko", default=os.path.join(Y.ULOS, "otsikko.png"))
    ap.add_argument("--pros", type=int, default=100)
    ap.add_argument("--ilman-aania", action="store_true")
    a = ap.parse_args(Y.argumentit())

    with open(os.path.join(Y.ULOS, "tapahtumat.json")) as f:
        tiedot = json.load(f)
    kuvat = tiedot["kuvat"]
    tap = tiedot["tapahtumat"]
    musta = tiedot["musta_tauko"]

    Y.tyhjenna()
    sc = bpy.context.scene
    sc.name = "koosta"
    sc.render.fps = Y.FPS
    sc.render.resolution_x, sc.render.resolution_y = Y.LEVEYS, Y.VIDEO_KORKEUS
    sc.render.resolution_percentage = a.pros
    sc.view_settings.view_transform = "Standard"
    sc.sequence_editor_create()
    # 1920x804-kuvat 1:1 keskelle 1920x1080-ruutua (letterbox)
    sc.tool_settings.sequencer_tool_settings.fit_method = "ORIGINAL"

    # --- kuvat aikajanalle
    alut = {}
    f = 1
    for nimi, pituus in kuvat:
        if nimi == "k8_loppu":
            f += musta
        alut[nimi] = f
        kuvasarja(sc, nimi, os.path.join(a.ruudut, nimi), 2, f, pituus)
        f += pituus
    loppu = f - 1
    sc.frame_start, sc.frame_end = 1, loppu
    S = {n: strips(sc.sequence_editor)[n] for n, _ in kuvat}

    # häivytykset: alku mustasta, k3→k4 lyhyt dippi mustaan, loppu mustaan
    avain(S["k1_ilma"], "blend_alpha", [(1, 0.0), (30, 1.0)])
    k3 = S["k3_kavely"]
    avain(k3, "blend_alpha", [(k3.frame_final_end - 8, 1.0), (k3.frame_final_end, 0.0)])
    k4 = S["k4_sudet"]
    avain(k4, "blend_alpha", [(k4.frame_final_start, 0.0), (k4.frame_final_start + 10, 1.0)])
    k8 = S["k8_loppu"]
    avain(k8, "blend_alpha", [(k8.frame_final_start, 0.0), (k8.frame_final_start + 6, 1.0),
                              (loppu - 26, 1.0), (loppu, 0.0)])

    # otsikko loppukuvan päälle
    k8a = alut["k8_loppu"]
    ots_alku = k8a + 40
    if os.path.isfile(a.otsikko):
        ot = strips(sc.sequence_editor).new_image("otsikko", a.otsikko, 3, ots_alku)
        ot.frame_final_duration = loppu - ots_alku + 1
        ot.blend_type = "ALPHA_OVER"
        avain(ot, "blend_alpha", [(ots_alku, 0.0), (ots_alku + 22, 1.0), (loppu - 26, 1.0), (loppu, 0.0)])
    else:
        print("OTSIKKO PUUTTUU", a.otsikko)

    # --- äänet
    if not a.ilman_aania:
        A = Y.aanikansio()
        k = 5
        t = lambda kuva, f: alut[kuva] + f - 1
        k2a, k3a, k4a = alut["k2_saappaat"], alut["k3_kavely"], alut["k4_sudet"]
        k5a, k6a, k7a = alut["k5_kasvot"], alut["k6_karjaisu"], alut["k7_isku"]
        mustan_alku = alut["k7_isku"] + dict(kuvat)["k7_isku"]

        # musiikki 1: rauha alusta k3:n loppuun
        aani(sc, A, "mus_rauha-1", k, 1, 0.75, kesto=k4a + 6 - 1,
             avaimet=[(0, 0.0), (20, 1.0), (k4a - 40, 1.0), (k4a + 4, 0.0)])
        # tunnelmat
        aani(sc, A, "amb_tuuli-1", k + 1, 1, 0.45, kesto=k4a - 1, nousu=30, lasku=20)
        aani(sc, A, "amb_metsa-1", k + 2, k2a - 10, 0.35, kesto=k4a - k2a + 14, nousu=12, lasku=14)
        aani(sc, A, "amb_mustametsa-1", k + 1, k4a - 4, 0.7, kesto=k6a - k4a + 10, nousu=10, lasku=20)
        # korppi
        aani(sc, A, "korppi-1", k + 3, t("k1_ilma", tap["k1_ilma"]["korppi_ohi"]) + 6, 0.7)
        aani(sc, A, "korppi-3", k + 4, t("k1_ilma", 92), 0.25)
        # askeleet (vuorotellen eri näytteitä)
        for kuva, voima in (("k2_saappaat", 0.75), ("k3_kavely", 0.55)):
            for i, af in enumerate(tap[kuva]["askeleet"]):
                aani(sc, A, "askel_maa-%d" % (i % 6 + 1), k + 3 + i % 2, t(kuva, af), voima)
        # sudet
        mur = tap["k4_sudet"]["murina"]
        aani(sc, A, "susi_murina-1", k + 3, t("k4_sudet", mur[0]), 0.9)
        aani(sc, A, "susi_murina-3", k + 4, t("k4_sudet", mur[1]), 0.8)
        aani(sc, A, "susi_ulvonta-1", k + 5, k4a - 2, 0.25, kesto=60, lasku=30)
        # kasvot: kirves nousee
        aani(sc, A, "heilautus-3", k + 3, t("k5_kasvot", tap["k5_kasvot"]["kirves"]), 0.5)
        # musiikki 2: taistelu nousee k5:n aikana ja katkeaa iskuun
        aani(sc, A, "mus_taistelu-1", k, k5a + 20, 0.75, kesto=mustan_alku - (k5a + 20) + 2,
             avaimet=[(0, 0.0), (k6a - (k5a + 20), 0.55), (k6a - (k5a + 20) + 6, 1.0),
                      (mustan_alku - (k5a + 20) - 2, 1.0), (mustan_alku - (k5a + 20) + 2, 0.0)])
        # peikko
        kj = t("k6_karjaisu", tap["k6_karjaisu"]["karjaisu"])
        aani(sc, A, "pomo_karjunta-1", k + 3, kj, 0.85)
        aani(sc, A, "maa_jysahtaa-1", k + 4, kj, 0.6)
        # isku
        aani(sc, A, "heilautus-1", k + 3, t("k7_isku", tap["k7_isku"]["heilautus"]), 0.9)
        os_ = t("k7_isku", tap["k7_isku"]["osuma"])
        aani(sc, A, "miekka_osuma-1", k + 4, os_, 1.0)
        aani(sc, A, "maa_jysahtaa-2", k + 5, os_, 0.55)
        # loppu: rauha-musiikin loppujakso, tuuli, otsikon jysähdys
        aani(sc, A, "mus_rauha-1", k, k8a, 0.7, lahto_s=104.0, kesto=loppu - k8a + 1,
             avaimet=[(0, 0.0), (10, 1.0), (loppu - k8a - 30, 1.0), (loppu - k8a, 0.0)])
        aani(sc, A, "amb_tuuli-1", k + 1, k8a, 0.4, lahto_s=6.0, kesto=loppu - k8a + 1, nousu=12, lasku=30)
        aani(sc, A, "maa_jysahtaa-1", k + 2, ots_alku, 0.7)

    r = sc.render
    Y.ffmpeg_h264(r)
    r.ffmpeg.audio_codec = "AAC"
    r.ffmpeg.audio_bitrate = 192
    r.ffmpeg.audio_channels = "STEREO"
    r.ffmpeg.audio_mixrate = 48000
    r.use_sequencer = True
    r.use_compositing = False
    r.filepath = os.path.abspath(a.ulos)
    print("KOOSTE: %d ruutua (%.1f s) -> %s" % (loppu, loppu / Y.FPS, r.filepath), flush=True)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(Y.ULOS, "koosta.blend"))
    bpy.ops.render.render(animation=True)
    print("VALMIS", r.filepath, flush=True)


main()
