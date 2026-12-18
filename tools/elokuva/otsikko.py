"""Otsikkokuva "POHJOLAN POLKU": läpinäkyvä PNG (1920x804), joka häivytetään loppukuvan päälle (koosta.py).

blender -b --python-exit-code 1 -P tools/elokuva/otsikko.py -- [--fontti polku.ttf] [--ulos tiedosto.png] [--teksti ...]

Teksti on 3D-tekstiä ortografisella kameralla: väljä kirjainväli, ohut viiste, lämmin norsunluu,
pehmeä tumma varjo (luettavuus kirkasta taivasta vasten) ja kevyt hehku.
"""

import argparse
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bpy  # noqa: E402

import yhteiset as Y  # noqa: E402

FONTTI = "/System/Library/Fonts/Optima.ttc"


def tee(fontti, ulos, teksti="POHJOLAN POLKU", ala="", leveys=Y.LEVEYS, korkeus=Y.KORKEUS, valistys=0.22,
        koko=0.62, y=0.95, x=-1.4):
    Y.tyhjenna()
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_EEVEE"
    sc.render.resolution_x, sc.render.resolution_y = leveys, korkeus
    sc.render.film_transparent = True
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA"
    sc.eevee.taa_render_samples = 32
    sc.view_settings.view_transform = "Standard"
    f = bpy.data.fonts.load(fontti)

    def tekstiobjekti(nimi, t, koko, y, valistys, paksuus=0.0):
        cu = bpy.data.curves.new(nimi, "FONT")
        cu.body = t
        cu.font = f
        cu.size = koko
        cu.space_character = 1.0 + valistys
        cu.align_x = "CENTER"
        cu.align_y = "CENTER"
        cu.extrude = paksuus
        cu.bevel_depth = 0.004 * koko
        cu.bevel_resolution = 2
        ob = bpy.data.objects.new(nimi, cu)
        ob.location = (x, y, 0)
        sc.collection.objects.link(ob)
        return ob

    mat = bpy.data.materials.new("otsikko")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    em = nt.nodes.new("ShaderNodeEmission")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(tc.outputs["Object"], sep.inputs[0])
    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.inputs["From Min"].default_value = -0.4 * koko
    mr.inputs["From Max"].default_value = 0.4 * koko
    nt.links.new(sep.outputs["Y"], mr.inputs["Value"])
    mx = nt.nodes.new("ShaderNodeMix"); mx.data_type = "RGBA"
    mx.inputs[6].default_value = (0.86, 0.66, 0.4, 1)     # alareuna: kulta
    mx.inputs[7].default_value = (1.0, 0.95, 0.86, 1)     # yläreuna: norsunluu
    nt.links.new(mr.outputs[0], mx.inputs[0])
    nt.links.new(mx.outputs[2], em.inputs["Color"])
    em.inputs["Strength"].default_value = 1.0
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    nt.links.new(em.outputs[0], out.inputs["Surface"])

    ot = tekstiobjekti("otsikko", teksti, koko, y, valistys)
    ot.data.materials.append(mat)
    if ala:
        a = tekstiobjekti("ala", ala, koko * 0.22, y - 0.62 * koko, 0.6)
        a.data.materials.append(mat)
    # ohut koristeviiva otsikon alle
    bpy.ops.mesh.primitive_plane_add(size=1.0)
    viiva = bpy.context.active_object
    viiva.scale = (3.2 * koko, 0.006 * koko, 1)
    viiva.location = (x, y - 0.5 * koko, 0)
    vm = bpy.data.materials.new("viiva")
    vm.use_nodes = True
    vn = vm.node_tree
    vn.nodes.clear()
    ve = vn.nodes.new("ShaderNodeEmission")
    ve.inputs["Color"].default_value = (0.9, 0.75, 0.5, 1)
    tr = vn.nodes.new("ShaderNodeBsdfTransparent")
    tc2 = vn.nodes.new("ShaderNodeTexCoord")
    s2 = vn.nodes.new("ShaderNodeSeparateXYZ")
    vn.links.new(tc2.outputs["Generated"], s2.inputs[0])
    gr = vn.nodes.new("ShaderNodeMapRange")
    gr.interpolation_type = "SMOOTHSTEP"
    vn.links.new(s2.outputs["X"], gr.inputs["Value"])
    # reunoilta häivyttyvä viiva: 1 - |2x-1|
    ab = vn.nodes.new("ShaderNodeMath"); ab.operation = "SUBTRACT"
    ab.inputs[1].default_value = 0.5
    vn.links.new(s2.outputs["X"], ab.inputs[0])
    ab2 = vn.nodes.new("ShaderNodeMath"); ab2.operation = "ABSOLUTE"
    vn.links.new(ab.outputs[0], ab2.inputs[0])
    mr2 = vn.nodes.new("ShaderNodeMapRange")
    mr2.inputs["From Min"].default_value = 0.5
    mr2.inputs["From Max"].default_value = 0.0
    vn.links.new(ab2.outputs[0], mr2.inputs["Value"])
    ms = vn.nodes.new("ShaderNodeMixShader")
    vn.links.new(mr2.outputs[0], ms.inputs[0])
    vn.links.new(tr.outputs[0], ms.inputs[1])
    vn.links.new(ve.outputs[0], ms.inputs[2])
    vo = vn.nodes.new("ShaderNodeOutputMaterial")
    vn.links.new(ms.outputs[0], vo.inputs["Surface"])
    viiva.data.materials.append(vm)
    if hasattr(vm, "surface_render_method"):
        vm.surface_render_method = "BLENDED"

    cam = bpy.data.objects.new("kamera", bpy.data.cameras.new("kamera"))
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = 10.0
    cam.location = (0, 0, 10)
    sc.collection.objects.link(cam)
    sc.camera = cam

    sc.render.use_compositing = False
    sc.render.filepath = ulos
    bpy.ops.render.render(write_still=True)
    varjo_ja_hehku(ulos)


def _sumenna(a, r):
    """Erotettava laatikkosumennus kolmesti (≈ gaussinen), numpy."""
    import numpy as np
    for _ in range(3):
        for akseli in (0, 1):
            c = np.cumsum(np.pad(a, [(r + 1, r) if k == akseli else (0, 0) for k in range(2)], mode="edge"),
                          axis=akseli)
            if akseli == 0:
                a = (c[2 * r + 1:] - c[:-2 * r - 1]) / (2 * r + 1)
            else:
                a = (c[:, 2 * r + 1:] - c[:, :-2 * r - 1]) / (2 * r + 1)
    return a


def varjo_ja_hehku(polku):
    """Lisää tekstin alle pehmeän tumman varjon (luettavuus) ja kevyen lämpimän hehkun."""
    import numpy as np
    im = bpy.data.images.load(polku)
    w, h = im.size
    px = np.array(im.pixels[:], dtype=np.float32).reshape(h, w, 4)
    rgb, al = px[..., :3], px[..., 3]
    varjo = np.clip(_sumenna(al, 14) * 0.6, 0, 1)
    hehku = np.clip(_sumenna(al, 6) * 0.35, 0, 1)
    hv = np.array([1.0, 0.8, 0.55], dtype=np.float32)
    # kerrokset alhaalta: varjo (musta) -> hehku (lämmin) -> teksti (suora alfa)
    out_a = varjo
    out_c = np.zeros_like(rgb)
    out_c = hv * hehku[..., None] + out_c * (1 - hehku[..., None])
    out_a = hehku + out_a * (1 - hehku)
    out_c = rgb * al[..., None] + out_c * (1 - al[..., None])
    out_a = al + out_a * (1 - al)
    suora = np.where(out_a[..., None] > 1e-4, out_c / np.maximum(out_a[..., None], 1e-4), 0)
    px = np.concatenate([np.clip(suora, 0, 1), out_a[..., None]], axis=2)
    im.pixels[:] = px.ravel()
    im.filepath_raw = polku
    im.file_format = "PNG"
    im.save()


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--fontti", default=FONTTI)
    ap.add_argument("--ulos", default=os.path.join(Y.ULOS, "otsikko.png"))
    ap.add_argument("--teksti", default="POHJOLAN POLKU")
    ap.add_argument("--ala", default="")
    ap.add_argument("--valistys", type=float, default=0.22)
    ap.add_argument("--koko", type=float, default=0.62)
    ap.add_argument("--y", type=float, default=0.95, help="pystysijainti (ruutu on 10 x 4.19 yksikköä)")
    ap.add_argument("--x", type=float, default=-1.4, help="vaakasijainti; vasemmalla, koska viikinki on oikealla")
    a = ap.parse_args(Y.argumentit())
    tee(a.fontti, os.path.abspath(a.ulos), a.teksti, a.ala, valistys=a.valistys, koko=a.koko, y=a.y, x=a.x)
