"""Proseduraaliset esineet: viikingin parrakirves (pelissä kirves on koodilla piirretty), kipinät ja hiutaleet.

Kirves: kahva paikallisella Z-akselilla, ote origossa, terä +X:n suuntaan.
"""

import math
import random

import bpy
import bmesh
from mathutils import Matrix, Vector


def _materiaali(nimi, vari, metalli=0.0, karheus=0.6, kohina=None):
    m = bpy.data.materials.new(nimi)
    m.use_nodes = True
    nt = m.node_tree
    bs = nt.nodes["Principled BSDF"]
    bs.inputs["Base Color"].default_value = (*vari, 1)
    bs.inputs["Metallic"].default_value = metalli
    bs.inputs["Roughness"].default_value = karheus
    if kohina:
        tc = nt.nodes.new("ShaderNodeTexCoord")
        mp = nt.nodes.new("ShaderNodeMapping")
        mp.inputs["Scale"].default_value = kohina[0]
        nn = nt.nodes.new("ShaderNodeTexNoise")
        nn.inputs["Scale"].default_value = kohina[1]
        nn.inputs["Detail"].default_value = 8
        nt.links.new(tc.outputs["Object"], mp.inputs[0])
        nt.links.new(mp.outputs[0], nn.inputs["Vector"])
        mx = nt.nodes.new("ShaderNodeMix"); mx.data_type = "RGBA"
        mx.inputs[6].default_value = (*[c * 0.55 for c in vari], 1)
        mx.inputs[7].default_value = (*[min(1, c * 1.35) for c in vari], 1)
        nt.links.new(nn.outputs["Fac"], mx.inputs[0])
        nt.links.new(mx.outputs[2], bs.inputs["Base Color"])
        bump = nt.nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.3
        nt.links.new(nn.outputs["Fac"], bump.inputs["Height"])
        nt.links.new(bump.outputs[0], bs.inputs["Normal"])
    return m


def kirves(kok, nimi="kirves"):
    bm = bmesh.new()
    # kahva: hieman kapeneva, kahdeksankulmainen
    seg, n = 10, 10
    z0, z1 = -0.16, 0.62
    renkaat = []
    for i in range(seg + 1):
        t = i / seg
        z = z0 + (z1 - z0) * t
        r = 0.0175 * (1.0 + 0.12 * math.sin(t * math.pi)) * (1.08 if t < 0.05 else 1.0)
        ren = [bm.verts.new((r * math.cos(2 * math.pi * k / n), r * 0.82 * math.sin(2 * math.pi * k / n), z))
               for k in range(n)]
        renkaat.append(ren)
    for i in range(seg):
        for k in range(n):
            a, b = renkaat[i][k], renkaat[i][(k + 1) % n]
            c, d = renkaat[i + 1][(k + 1) % n], renkaat[i + 1][k]
            bm.faces.new((a, b, c, d))
    bm.faces.new(list(reversed(renkaat[0])))
    bm.faces.new(renkaat[-1])
    kahva = bpy.data.meshes.new(nimi + "_kahva")
    bm.to_mesh(kahva)
    bm.free()
    for p in kahva.polygons:
        p.use_smooth = True

    # terä: parrakirveen profiili X–Z-tasossa (x = terän suunta), paksuus y
    profiili = [(-0.032, 0.505), (0.0, 0.50), (0.035, 0.49), (0.07, 0.455), (0.11, 0.40), (0.15, 0.37),
                (0.175, 0.385), (0.19, 0.45), (0.195, 0.53), (0.19, 0.60), (0.175, 0.655), (0.14, 0.645),
                (0.09, 0.62), (0.04, 0.615), (0.0, 0.625), (-0.032, 0.63), (-0.045, 0.6), (-0.045, 0.53)]

    def paksuus(x):
        if x <= 0.03:
            return 0.016
        return max(0.0015, 0.016 * max(0.0, 1 - (x - 0.03) / 0.165) ** 1.3)

    bm = bmesh.new()
    etu = [bm.verts.new((x, paksuus(x), z)) for x, z in profiili]
    taka = [bm.verts.new((x, -paksuus(x), z)) for x, z in profiili]
    bm.faces.new(etu)
    bm.faces.new(list(reversed(taka)))
    m = len(profiili)
    for i in range(m):
        j = (i + 1) % m
        bm.faces.new((etu[j], etu[i], taka[i], taka[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    tera = bpy.data.meshes.new(nimi + "_tera")
    bm.to_mesh(tera)
    bm.free()

    # nahkakääre otteen kohdalle
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=10, radius1=0.0205, radius2=0.0205, depth=0.16)
    kaare = bpy.data.meshes.new(nimi + "_kaare")
    bm.to_mesh(kaare)
    bm.free()
    for p in kaare.polygons:
        p.use_smooth = True

    puu = _materiaali("kirves_puu", (0.16, 0.085, 0.04), karheus=0.65, kohina=((1, 1, 18), 6.0))
    rauta = _materiaali("kirves_rauta", (0.32, 0.31, 0.3), metalli=1.0, karheus=0.32, kohina=((1, 1, 1), 60.0))
    nahka = _materiaali("kirves_nahka", (0.09, 0.05, 0.03), karheus=0.75, kohina=((1, 1, 30), 3.0))
    # terän hiottu reuna: kirkkaampi lähellä kärkeä
    nt = rauta.node_tree
    bs = nt.nodes["Principled BSDF"]
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(tc.outputs["Object"], sep.inputs[0])
    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.inputs["From Min"].default_value = 0.13
    mr.inputs["From Max"].default_value = 0.19
    mr.inputs["To Min"].default_value = 0.38
    mr.inputs["To Max"].default_value = 0.12
    nt.links.new(sep.outputs["X"], mr.inputs["Value"])
    nt.links.new(mr.outputs[0], bs.inputs["Roughness"])
    kahva.materials.append(puu)
    tera.materials.append(rauta)
    kaare.materials.append(nahka)
    juuri = bpy.data.objects.new(nimi, kahva)
    kok.objects.link(juuri)
    t = bpy.data.objects.new(nimi + "_tera", tera)
    t.parent = juuri
    kok.objects.link(t)
    k = bpy.data.objects.new(nimi + "_kaare", kaare)
    k.parent = juuri
    kok.objects.link(k)
    return juuri


def kiinnita_kateen(esine, arm, luu, paikka, kierto_euler):
    """Esine luun lapseksi. paikka/kierto luun koordinaateissa (luun Y = luun suunta)."""
    esine.parent = arm
    esine.parent_type = "BONE"
    esine.parent_bone = luu
    # Blender: luun lapsi asettuu luun kärkeen; matrix_parent_inverse nollataan
    esine.matrix_parent_inverse = Matrix.Identity(4)
    pb = arm.pose.bones[luu]
    pituus = pb.bone.length
    esine.location = Vector(paikka) - Vector((0, pituus, 0))
    esine.rotation_mode = "XYZ"
    esine.rotation_euler = [math.radians(a) for a in kierto_euler]


def hiutaleet(kok, nimi, keski, koko, maara=3000, koko_hiutale=0.012, nopeus=(0.0, 0.0, -0.35), vari=(1, 1, 1),
              kirkkaus=0.0, siemen=1, pyorre=0.25, materiaali=None):
    """Leijuvat hiutaleet tai pöly: geometry nodes, sijainti = alku + nopeus·aika + pyörre (ei välimuistia)."""
    rnd = random.Random(siemen)
    me = bpy.data.meshes.new(nimi)
    sx, sy, sz = koko
    verts = [(rnd.uniform(-sx / 2, sx / 2), rnd.uniform(-sy / 2, sy / 2), rnd.uniform(-sz / 2, sz / 2))
             for _ in range(maara)]
    me.from_pydata(verts, [], [])
    ob = bpy.data.objects.new(nimi, me)
    ob.location = keski
    kok.objects.link(ob)
    ng = bpy.data.node_groups.new(nimi + "_gn", "GeometryNodeTree")
    ng.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
    ng.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
    N, L = ng.nodes, ng.links
    gi = N.new("NodeGroupInput"); go = N.new("NodeGroupOutput")
    st = N.new("GeometryNodeInputSceneTime")
    pos = N.new("GeometryNodeInputPosition")
    idx = N.new("GeometryNodeInputIndex")
    # pyörre: sin(aika + indeksi)
    rnd_n = N.new("FunctionNodeRandomValue"); rnd_n.data_type = "FLOAT_VECTOR"
    rnd_n.inputs["Min"].default_value = (0, 0, 0)
    rnd_n.inputs["Max"].default_value = (6.28, 6.28, 6.28)
    L.new(idx.outputs[0], rnd_n.inputs["ID"])
    vm_t = N.new("ShaderNodeVectorMath"); vm_t.operation = "SCALE"
    vm_t.inputs[0].default_value = (0.9, 0.7, 1.1)
    L.new(st.outputs["Seconds"], vm_t.inputs["Scale"])
    vadd = N.new("ShaderNodeVectorMath"); vadd.operation = "ADD"
    L.new(vm_t.outputs[0], vadd.inputs[0]); L.new(rnd_n.outputs[0], vadd.inputs[1])
    vsin = N.new("ShaderNodeVectorMath"); vsin.operation = "SINE"
    L.new(vadd.outputs[0], vsin.inputs[0])
    vp = N.new("ShaderNodeVectorMath"); vp.operation = "SCALE"
    vp.inputs["Scale"].default_value = pyorre
    L.new(vsin.outputs[0], vp.inputs[0])
    # lineaarinen kulku, kääritään laatikon sisään
    vn = N.new("ShaderNodeVectorMath"); vn.operation = "SCALE"
    vn.inputs[0].default_value = nopeus
    L.new(st.outputs["Seconds"], vn.inputs["Scale"])
    v1 = N.new("ShaderNodeVectorMath"); v1.operation = "ADD"
    L.new(pos.outputs[0], v1.inputs[0]); L.new(vn.outputs[0], v1.inputs[1])
    wr = N.new("ShaderNodeVectorMath"); wr.operation = "WRAP"
    L.new(v1.outputs[0], wr.inputs[0])
    wr.inputs[1].default_value = (sx / 2, sy / 2, sz / 2)
    wr.inputs[2].default_value = (-sx / 2, -sy / 2, -sz / 2)
    v2 = N.new("ShaderNodeVectorMath"); v2.operation = "ADD"
    L.new(wr.outputs[0], v2.inputs[0]); L.new(vp.outputs[0], v2.inputs[1])
    sp = N.new("GeometryNodeSetPosition")
    L.new(gi.outputs[0], sp.inputs["Geometry"])
    L.new(v2.outputs[0], sp.inputs["Position"])
    m2p = N.new("GeometryNodeMeshToPoints")
    L.new(sp.outputs[0], m2p.inputs["Mesh"])
    rr = N.new("FunctionNodeRandomValue"); rr.data_type = "FLOAT"
    rr.inputs["Min"].default_value = koko_hiutale * 0.4
    rr.inputs["Max"].default_value = koko_hiutale
    L.new(rr.outputs[0], m2p.inputs["Radius"])
    # pisteet pieniksi palloiksi (EEVEE ei renderöi pistepilviä)
    ico = N.new("GeometryNodeMeshIcoSphere")
    ico.inputs["Radius"].default_value = 1.0
    ico.inputs["Subdivisions"].default_value = 1
    iop = N.new("GeometryNodeInstanceOnPoints")
    L.new(m2p.outputs[0], iop.inputs["Points"])
    L.new(ico.outputs["Mesh"], iop.inputs["Instance"])
    rad = N.new("GeometryNodeInputRadius")
    cmb = N.new("ShaderNodeCombineXYZ")
    for i in range(3):
        L.new(rad.outputs[0], cmb.inputs[i])
    L.new(cmb.outputs[0], iop.inputs["Scale"])
    sm = N.new("GeometryNodeSetMaterial")
    L.new(iop.outputs[0], sm.inputs["Geometry"])
    if materiaali is None:
        materiaali = bpy.data.materials.new(nimi + "_mat")
        materiaali.use_nodes = True
        bs = materiaali.node_tree.nodes["Principled BSDF"]
        bs.inputs["Base Color"].default_value = (*vari, 1)
        bs.inputs["Roughness"].default_value = 0.5
        bs.inputs["Emission Color"].default_value = (*vari, 1)
        bs.inputs["Emission Strength"].default_value = kirkkaus
        bs.inputs["Subsurface Weight"].default_value = 0.0
    sm.inputs["Material"].default_value = materiaali
    L.new(sm.outputs[0], go.inputs[0])
    mod = ob.modifiers.new("hiutaleet", "NODES")
    mod.node_group = ng
    return ob


def ote_matriisi(h, poosi, kasi="Right"):
    """Kirveen ote nyrkin mukaan: kahva sormien juurien poikki (pikkurilli → etusormi = kahvan ylöspäin),
    terä rystysten suuntaan. Palauttaa matriisin käsiluun koordinaateissa."""
    M = h.fk(poosi)
    p = "mixamorig:%sHand" % kasi
    Mh = M[p]
    luut = [p.replace("Hand", "Hand" + s) for s in ("Index1", "Middle1", "Ring1", "Pinky1")]
    luut2 = [p.replace("Hand", "Hand" + s) for s in ("Index2", "Middle2", "Ring2", "Pinky2")]
    i1, p1 = M[luut[0]].translation, M[luut[3]].translation
    akseli = (i1 - p1).normalized()
    keski = sum((M[b].translation for b in luut2), Vector()) / 4
    keski = keski.lerp(sum((M[b].translation for b in luut), Vector()) / 4, 0.35)
    ylos = (keski - Mh.translation)
    tera = (ylos - akseli * ylos.dot(akseli)).normalized()
    y = akseli.cross(tera)
    R = Matrix((tera, y, akseli)).transposed()
    G = Matrix.Translation(keski) @ R.to_4x4()
    return Mh.inverted() @ G


def kiinnita_otteeseen(esine, arm, luu, L):
    esine.parent = arm
    esine.parent_type = "BONE"
    esine.parent_bone = luu
    esine.matrix_parent_inverse = Matrix.Identity(4)
    pituus = arm.data.bones[luu].length
    esine.matrix_basis = Matrix.Translation((0, -pituus, 0)) @ L
