"""Liittää uuden ääniraidan valmiiseen traileriin (kuva sellaisenaan, ääni vaihtuu): Blenderin VSE + FFmpeg.

blender -b --python-exit-code 1 -P tools/elokuva/liita_aani.py -- [--video demo.mp4] [--aani aaniraita.wav] [--ulos v2.mp4]

Oletukset: assets/source/elokuva/pohjolan-polku-demo.mp4 + aaniraita-v2.wav -> pohjolan-polku-traileri-v2.mp4.
Kuva koodataan uudelleen korkealla laadulla (ffmpeg ei ole koneella, joten pelkkä äänen vaihto ei onnistu).
Ääni AAC 320 kbps, 48 kHz stereo. Video ei kuulu repoon (assets/source/ on gitignoroitu).
"""

import argparse
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bpy  # noqa: E402

from aaniraita import ELOKUVA  # noqa: E402


def strips(se):
    return se.strips if hasattr(se, "strips") else se.sequences


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser()
    ap.add_argument("--video", default=os.path.join(ELOKUVA, "pohjolan-polku-demo.mp4"))
    ap.add_argument("--aani", default=os.path.join(ELOKUVA, "aaniraita-v2.wav"))
    ap.add_argument("--ulos", default=os.path.join(ELOKUVA, "pohjolan-polku-traileri-v2.mp4"))
    a = ap.parse_args(argv)
    if os.path.abspath(a.ulos) == os.path.abspath(a.video):
        raise SystemExit("Ulostulo ei saa korvata lähdevideota")

    sc = bpy.context.scene
    sc.sequence_editor_create()
    se = sc.sequence_editor
    v = strips(se).new_movie("kuva", a.video, 1, 1)
    sc.render.fps, sc.render.fps_base = 24, 1.0
    sc.render.resolution_x, sc.render.resolution_y = v.elements[0].orig_width, v.elements[0].orig_height
    sc.render.resolution_percentage = 100
    sc.view_settings.view_transform = "Standard"
    s = strips(se).new_sound("aani", a.aani, 2, 1)
    sc.frame_start, sc.frame_end = 1, v.frame_final_end - 1
    print("KUVA %d ruutua, ÄÄNI %.2f s" % (v.frame_final_duration, s.frame_final_duration / 24.0), flush=True)

    r = sc.render
    if hasattr(r.image_settings, "media_type"):
        r.image_settings.media_type = "VIDEO"
    r.image_settings.file_format = "FFMPEG"
    r.ffmpeg.format = "MPEG4"
    r.ffmpeg.codec = "H264"
    r.ffmpeg.constant_rate_factor = "PERC_LOSSLESS"
    r.ffmpeg.ffmpeg_preset = "GOOD"
    r.ffmpeg.gopsize = 12
    r.ffmpeg.audio_codec = "AAC"
    r.ffmpeg.audio_bitrate = 320
    r.ffmpeg.audio_channels = "STEREO"
    r.ffmpeg.audio_mixrate = 48000
    r.use_sequencer = True
    r.use_compositing = False
    r.filepath = os.path.abspath(a.ulos)
    bpy.ops.render.render(animation=True)
    print("VALMIS", r.filepath, flush=True)


main()
