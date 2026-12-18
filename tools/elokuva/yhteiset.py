"""Pohjolan polku -elokuvademo: yhteiset polut, asetukset ja apufunktiot.

Kaikki tools/elokuva/-skriptit tuovat tämän. Blender-koordinaatit: Z ylös, metrit.
Hahmot katsovat lepoasennossa -Y:n suuntaan (glTF +Z eteen → Blender -Y).
"""

import math
import os
import sys

import bpy
from mathutils import Matrix, Vector

TAMA = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(TAMA, "..", ".."))
MALLIT = os.path.join(REPO, "assets", "models")
ULOS = os.path.join(REPO, "assets", "source", "elokuva")
BLEND = os.path.join(ULOS, "elokuva.blend")
RUUDUT = os.path.join(ULOS, "ruudut")          # PNG-sarjat kuvittain
ESIKATSELU = os.path.join(ULOS, "esikatselu")

# Äänet: worktreessa ei ole gitignoroituja äänitiedostoja, joten etsitään myös päächeckoutista.
def aanikansio():
    ehdokkaat = [os.environ.get("POHJOLA_AANET", ""), os.path.join(REPO, "assets", "aanet")]
    # .claude/worktrees/<nimi> → päächeckout kolme tasoa ylempänä
    osat = REPO.split(os.sep)
    if ".claude" in osat:
        i = osat.index(".claude")
        ehdokkaat.append(os.sep.join(osat[:i] + ["assets", "aanet"]))
    for k in ehdokkaat:
        if k and os.path.isfile(os.path.join(k, "mus_rauha-1.m4a")):
            return k
    raise RuntimeError("Äänikansiota ei löytynyt. Aseta POHJOLA_AANET=/polku/assets/aanet")


FPS = 24
LEVEYS, KORKEUS = 1920, 804          # 2.39:1, video 1920x1080 letterboxilla
VIDEO_KORKEUS = 1080


def argumentit():
    """Blenderin '--' jälkeiset argumentit."""
    return sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def tyhjenna():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.fps = FPS
    s.render.fps_base = 1.0


def tuo_glb(nimi, kokoelma=None, piilota_luut=True):
    """Tuo assets/models/<nimi>.glb. Palauttaa (juuriobjektit, kaikki objektit, uudet actionit).

    Tuonnin jälkeen objektit siirretään annettuun kokoelmaan. Tuojan luomat luiden muoto-objektit
    (Icosphere) poistetaan.
    """
    ennen_obj = set(bpy.data.objects)
    ennen_act = set(bpy.data.actions)
    s = bpy.context.scene
    s.render.fps = FPS
    bpy.ops.import_scene.gltf(filepath=os.path.join(MALLIT, nimi + ".glb"))
    uudet = [o for o in bpy.data.objects if o not in ennen_obj]
    actit = [a for a in bpy.data.actions if a not in ennen_act]
    for o in list(uudet):
        if o.name.startswith("Icosphere") and o.type == "MESH":
            # luun näyttömuoto (custom shape), ei renderöidä
            for ob in uudet:
                if ob.type == "ARMATURE":
                    for pb in ob.pose.bones:
                        if pb.custom_shape == o:
                            pb.custom_shape = None
            uudet.remove(o)
            bpy.data.objects.remove(o, do_unlink=True)
    if kokoelma is not None:
        for o in uudet:
            for c in list(o.users_collection):
                c.objects.unlink(o)
            kokoelma.objects.link(o)
    juuret = [o for o in uudet if o.parent is None]
    return juuret, uudet, actit


def kokoelma(nimi, vanhempi=None):
    c = bpy.data.collections.get(nimi) or bpy.data.collections.new(nimi)
    if vanhempi is not None and c.name not in vanhempi.children:
        vanhempi.children.link(c)
    return c


def smoothstep(a, b, x):
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def lerp(a, b, t):
    return a + (b - a) * t


def katse_matriisi(sijainti, kohde, rulla=0.0):
    """Kameran maailmamatriisi: katsoo kohteeseen (kamera katsoo -Z, ylös +Y)."""
    sijainti, kohde = Vector(sijainti), Vector(kohde)
    suunta = (kohde - sijainti).normalized()
    q = suunta.to_track_quat("-Z", "Y")
    if rulla:
        from mathutils import Quaternion
        q = q @ Quaternion((0, 0, 1), rulla)
    return Matrix.Translation(sijainti) @ q.to_matrix().to_4x4()


def ffmpeg_h264(r, laatu="HIGH"):
    r.image_settings.media_type = "VIDEO" if hasattr(r.image_settings, "media_type") else None
    r.image_settings.file_format = "FFMPEG"
    r.ffmpeg.format = "MPEG4"
    r.ffmpeg.codec = "H264"
    r.ffmpeg.constant_rate_factor = laatu
    r.ffmpeg.ffmpeg_preset = "GOOD"
    r.ffmpeg.gopsize = 12
