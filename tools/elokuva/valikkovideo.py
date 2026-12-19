"""Päävalikon taustavideo ja juliste trailerista (Blenderin VSE + FFmpeg, ei ffmpegiä tarvita).

blender -b --factory-startup --python-exit-code 1 -P tools/elokuva/valikkovideo.py -- \
    [--demo assets/source/elokuva/pohjolan-polku-demo.mp4] [--video assets/video/valikko.mp4] \
    [--juliste assets/kuvat/valikko-juliste.jpg] [--vain-juliste]

Leikkaa trailerista (koosta.py, 24 fps, 1920x1080 letterboxilla) saumattomasti silmukoivan, äänettömän leikkeen:
vuono (k1) → polku metsässä (k2) → viikinki metsässä (k3) → sudet sumussa (k4) → takaisin vuonoon.
Kuvien välillä ja silmukan saumassa on lyhyt ristihäivytys (ei mustaa). Sauma: k1:n ensimmäiset X ruutua
häivytetään k4:n loppuun, ja video alkaa k1:n ruudusta X+1, joten viimeinen ruutu jatkuu suoraan ensimmäiseen.
Letterbox rajataan pois (2.39:1), video 1280x536 H.264 ilman ääntä (~3 Mt).

Juliste = videon ensimmäinen ruutu 1920x804 JPEG:nä (näytetään latausruudussa, mobiilissa, Nopea-grafiikalla
ja kunnes video on ladattu). Video on gitignoroitu (traileri sisältää lisensoituja ääniä; tämä leike ei, mutta
pidetään videot erillään repossa). Juliste on omaa renderöintiämme ja kuuluu repoon.
"""

import argparse
import os
import sys

import bpy

TAMA = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(TAMA, "..", ".."))

FPS = 24
# Trailerin kuvat (koosta.py / kuvat.py KUVAT): ensimmäinen ja viimeinen täysin näkyvä ruutu (1-pohjainen).
# k1 nousee mustasta ruutuun 30, k3 laskee mustaan ruudusta 280 ja k4 nousee ruutuun 299 asti.
LEIKKEET = [
    ("k1_vuono", 31, 120),
    ("k2_polku", 121, 192),
    ("k3_metsa", 193, 280),
    ("k4_sumu", 299, 372),
]
X = 8   # ristihäivytys ruutuina (1/3 s)


def demo_polku(annettu):
    ehdokkaat = [annettu] if annettu else []
    ehdokkaat.append(os.path.join(REPO, "assets", "source", "elokuva", "pohjolan-polku-demo.mp4"))
    osat = REPO.split(os.sep)
    if ".claude" in osat:   # worktree → päächeckout
        i = osat.index(".claude")
        ehdokkaat.append(os.sep.join(osat[:i] + ["assets", "source", "elokuva", "pohjolan-polku-demo.mp4"]))
    for p in ehdokkaat:
        if p and os.path.isfile(p):
            return os.path.abspath(p)
    raise RuntimeError("Traileria ei löytynyt: " + ", ".join(ehdokkaat))


def strips(se):
    return se.strips if hasattr(se, "strips") else se.sequences


def rakenna(sc, demo, w, h):
    """Aikajana: leikkeet päällekkäisille kanaville, kukin häivyttyy edellisen päälle X ruudussa."""
    sc.render.resolution_x, sc.render.resolution_y = w, h
    sc.render.resolution_percentage = 100
    sc.render.fps = FPS
    sc.view_settings.view_transform = "Standard"
    # FILL: 1920x1080 skaalataan peittämään 2.39:1-ruutu → letterbox rajautuu pois tarkasti
    sc.tool_settings.sequencer_tool_settings.fit_method = "FILL"
    if sc.sequence_editor:
        sc.sequence_editor_clear()
    sc.sequence_editor_create()
    S = strips(sc.sequence_editor)

    def leike(nimi, kanava, alku, src_a, src_b, haivytys):
        st = S.new_movie(nimi, demo, kanava, alku - (src_a - 1))
        st.frame_final_start = alku
        st.frame_final_end = alku + (src_b - src_a + 1)
        st.blend_type = "ALPHA_OVER"
        if haivytys:
            st.blend_alpha = 0.0
            st.keyframe_insert("blend_alpha", frame=alku - 1)
            st.blend_alpha = 1.0
            st.keyframe_insert("blend_alpha", frame=alku + X - 1)
        return st

    # k1 ilman ensimmäisiä X ruutua (ne tulevat loppuun saumaan)
    nimi, a, b = LEIKKEET[0]
    st = leike(nimi, 1, 1, a + X, b, False)
    loppu = st.frame_final_end   # ensimmäinen ruutu leikkeen jälkeen
    for i, (nimi, a, b) in enumerate(LEIKKEET[1:], start=2):
        st = leike(nimi, i, loppu - X, a, b, True)
        loppu = st.frame_final_end
    # sauma: k1:n alku häivyttyy viimeisen leikkeen loppuun
    nimi, a, _ = LEIKKEET[0]
    leike(nimi + "_sauma", len(LEIKKEET) + 1, loppu - X, a, a + X - 1, True)
    sc.frame_start, sc.frame_end = 1, loppu - 1
    return loppu - 1


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser()
    ap.add_argument("--demo", default="")
    ap.add_argument("--video", default=os.path.join(REPO, "assets", "video", "valikko.mp4"))
    ap.add_argument("--juliste", default=os.path.join(REPO, "assets", "kuvat", "valikko-juliste.jpg"))
    ap.add_argument("--laatu", type=int, default=88, help="julisteen JPEG-laatu")
    ap.add_argument("--bitrate", type=int, default=1700, help="videon bittinopeus kbit/s")
    ap.add_argument("--vain-juliste", action="store_true")
    a = ap.parse_args(argv)
    demo = demo_polku(a.demo)
    sc = bpy.context.scene
    r = sc.render
    r.use_sequencer = True
    r.use_compositing = False

    # Juliste: ensimmäinen ruutu täydellä tarkkuudella
    n = rakenna(sc, demo, 1920, 804)
    os.makedirs(os.path.dirname(os.path.abspath(a.juliste)), exist_ok=True)
    r.image_settings.file_format = "JPEG"
    r.image_settings.quality = a.laatu
    sc.frame_set(1)
    r.filepath = os.path.abspath(a.juliste)
    bpy.ops.render.render(write_still=True)
    print("JULISTE", r.filepath, os.path.getsize(r.filepath) // 1024, "kt", flush=True)
    if a.vain_juliste:
        return

    # Video 1280x536, H.264, ei ääntä
    n = rakenna(sc, demo, 1280, 536)
    os.makedirs(os.path.dirname(os.path.abspath(a.video)), exist_ok=True)
    if hasattr(r.image_settings, "media_type"):
        r.image_settings.media_type = "VIDEO"
    r.image_settings.file_format = "FFMPEG"
    f = r.ffmpeg
    f.format = "MPEG4"
    f.codec = "H264"
    f.constant_rate_factor = "NONE"     # kiinteä bittinopeus: koko ennustettava
    f.video_bitrate = a.bitrate
    f.minrate = 0
    f.maxrate = int(a.bitrate * 1.6)
    f.buffersize = 2 * a.bitrate
    f.ffmpeg_preset = "BEST"
    f.gopsize = FPS * 2
    f.use_max_b_frames = True
    f.max_b_frames = 2
    f.audio_codec = "NONE"
    r.filepath = os.path.abspath(a.video)
    print("VIDEO: %d ruutua (%.2f s) -> %s" % (n, n / FPS, r.filepath), flush=True)
    bpy.ops.render.render(animation=True)
    print("VALMIS", r.filepath, os.path.getsize(r.filepath) // 1024, "kt", flush=True)


main()
