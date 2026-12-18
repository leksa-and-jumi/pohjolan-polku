"""Jälkikäsittely (compositor): hehku, sävytys (kylmät varjot, lämmin valo), linssi, vinjetti, filmirae.

Blender 5.2: compositor on node group (scene.compositing_node_group), ulostulo on Group Output.
Vinjetti lasketaan kuvan normalisoiduista koordinaateista (ei riipu resoluutiosta). Filmirae on yksi
kohinakuva, jota siirretään joka ruudulla (Scene Time → Translate, toisto), joten rae elää ruudusta
toiseen ilman kuvasarjaa.
"""

import os

import bpy
import numpy as np

import yhteiset as Y


def raekuva():
    polku = os.path.join(Y.ULOS, "rae.png")
    if not os.path.isfile(polku):
        os.makedirs(Y.ULOS, exist_ok=True)
        rng = np.random.default_rng(7)
        w, h = 1024, 1024
        g = rng.normal(0.5, 0.17, (h, w)).astype(np.float32)
        g = (g + np.roll(g, 1, 0) * 0.5 + np.roll(g, 1, 1) * 0.5) / 2.0
        g = np.clip((g - 0.5) * 1.3 + 0.5, 0, 1)
        px = np.ones((h, w, 4), dtype=np.float32)
        px[..., 0] = px[..., 1] = px[..., 2] = g
        im = bpy.data.images.new("rae_tmp", w, h)
        im.pixels[:] = px.ravel()
        im.filepath_raw = polku
        im.file_format = "PNG"
        im.save()
        bpy.data.images.remove(im)
    im = bpy.data.images.load(polku, check_existing=True)
    im.colorspace_settings.name = "Non-Color"
    return im


def _in(n, nimi, tyyppi=None):
    for s in n.inputs:
        if s.name == nimi and (tyyppi is None or s.type == tyyppi):
            return s
    raise KeyError(nimi)


def compositor(scene, nimi="jalki", hehku=0.3, kynnys=1.0, vinjetti=0.42, rae=0.06, lammin=1.0, kylma=1.0,
               dispersio=0.008):
    ng = bpy.data.node_groups.new(nimi, "CompositorNodeTree")
    ng.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")
    N, L = ng.nodes, ng.links
    rl = N.new("CompositorNodeRLayers"); rl.location = (-1200, 0)
    rl.scene = scene
    img = rl.outputs["Image"]

    gl = N.new("CompositorNodeGlare"); gl.location = (-950, 0)
    gl.name = "hehku"
    _in(gl, "Type").default_value = "Bloom"
    _in(gl, "Quality").default_value = "High"
    _in(gl, "Threshold").default_value = kynnys
    _in(gl, "Strength").default_value = hehku
    _in(gl, "Size").default_value = 0.8
    _in(gl, "Smoothness").default_value = 0.3
    _in(gl, "Tint").default_value = (1.0, 0.92, 0.82, 1.0)
    L.new(img, gl.inputs["Image"])
    img = gl.outputs["Image"]

    cb = N.new("CompositorNodeColorBalance"); cb.location = (-700, 0)
    cb.name = "savy"
    _in(cb, "Type").default_value = "Lift/Gamma/Gain"
    _in(cb, "Lift", "RGBA").default_value = (1.0 - 0.035 * kylma, 1.0 + 0.004 * kylma, 1.0 + 0.03 * kylma, 1.0)
    _in(cb, "Gain", "RGBA").default_value = (1.0 + 0.035 * lammin, 1.0 + 0.005 * lammin, 1.0 - 0.035 * lammin, 1.0)
    L.new(img, cb.inputs["Image"])
    img = cb.outputs["Image"]

    ld = N.new("CompositorNodeLensdist"); ld.location = (-450, 0)
    _in(ld, "Distortion").default_value = -0.008
    _in(ld, "Dispersion").default_value = dispersio
    _in(ld, "Fit").default_value = True
    L.new(img, ld.inputs["Image"])
    img = ld.outputs["Image"]

    # vinjetti
    ic = N.new("CompositorNodeImageCoordinates"); ic.location = (-450, -350)
    L.new(img, ic.inputs["Image"])
    vm = N.new("ShaderNodeVectorMath"); vm.operation = "SUBTRACT"; vm.location = (-250, -350)
    L.new(ic.outputs["Normalized"], vm.inputs[0])
    vm.inputs[1].default_value = (0.5, 0.5, 0.0)
    vs = N.new("ShaderNodeVectorMath"); vs.operation = "MULTIPLY"; vs.location = (-100, -350)
    L.new(vm.outputs[0], vs.inputs[0])
    vs.inputs[1].default_value = (1.0, 0.72, 0.0)
    vl = N.new("ShaderNodeVectorMath"); vl.operation = "LENGTH"; vl.location = (50, -350)
    L.new(vs.outputs[0], vl.inputs[0])
    mr = N.new("ShaderNodeMapRange"); mr.location = (200, -350)
    mr.interpolation_type = "SMOOTHSTEP"
    L.new(vl.outputs["Value"], mr.inputs["Value"])
    mr.inputs["From Min"].default_value = 0.22
    mr.inputs["From Max"].default_value = 0.62
    mr.inputs["To Min"].default_value = 1.0
    mr.inputs["To Max"].default_value = 1.0 - vinjetti
    mx = N.new("ShaderNodeMix"); mx.data_type = "RGBA"; mx.blend_type = "MULTIPLY"; mx.location = (400, 0)
    mx.name = "vinjetti"
    mx.inputs["Factor"].default_value = 1.0
    L.new(img, mx.inputs[6])
    L.new(mr.outputs["Result"], mx.inputs[7])
    img = mx.outputs[2]

    # filmirae
    ri = N.new("CompositorNodeImage"); ri.location = (-250, -650)
    ri.image = raekuva()
    st = N.new("CompositorNodeSceneTime"); st.location = (-450, -850)
    m1 = N.new("ShaderNodeMath"); m1.operation = "MULTIPLY"; m1.location = (-250, -850)
    m1.inputs[1].default_value = 337.0
    L.new(st.outputs["Frame"], m1.inputs[0])
    m2 = N.new("ShaderNodeMath"); m2.operation = "MULTIPLY"; m2.location = (-250, -1000)
    m2.inputs[1].default_value = 211.0
    L.new(st.outputs["Frame"], m2.inputs[0])
    tr = N.new("CompositorNodeTranslate"); tr.location = (0, -700)
    _in(tr, "Extension X").default_value = "Repeat"
    _in(tr, "Extension Y").default_value = "Repeat"
    L.new(ri.outputs["Image"], tr.inputs["Image"])
    L.new(m1.outputs[0], tr.inputs["X"])
    L.new(m2.outputs[0], tr.inputs["Y"])
    sc = N.new("CompositorNodeScale"); sc.location = (150, -700)
    _in(sc, "Type").default_value = "Render Size"
    _in(sc, "Frame Type").default_value = "Crop"
    L.new(tr.outputs[0], sc.inputs["Image"])
    mg = N.new("ShaderNodeMix"); mg.data_type = "RGBA"; mg.blend_type = "SOFT_LIGHT"; mg.location = (600, -200)
    mg.name = "rae"
    mg.inputs["Factor"].default_value = rae
    L.new(img, mg.inputs[6])
    L.new(sc.outputs[0], mg.inputs[7])
    img = mg.outputs[2]
    go = N.new("NodeGroupOutput"); go.location = (850, 0)
    L.new(img, go.inputs[0])
    scene.compositing_node_group = ng
    return ng
