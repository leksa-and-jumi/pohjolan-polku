"""Pohjolan polku: erottaa lentävän korpin siivet omiksi nodeikseen Blenderissä.

Käyttö (repon juuresta; macOS:llä blender = /Applications/Blender.app/Contents/MacOS/Blender):
  blender -b --python-exit-code 1 -P tools/putki/erota-siivet.py -- \\
      --sisaan assets/staging/korppi-lento/korppi-lento.glb \\
      --ulos assets/models/korppi-lento.glb

Mitä skripti tekee:
  1. Tuo staattisen (luuttoman) GLB:n, jossa on yksi verkko ja siivet levällään.
  2. Etsii hartialeveyden: kun |x| kasvaa, rungon syvyys (z-suunta, nokasta pyrstöön) pysyy suurena,
     mutta siiven kohdalla syvyys putoaa. Raja = pienin |x|, jossa syvyys on alle --osuus kertaa
     keskikohdan syvyys. Rajan voi antaa myös suoraan lipulla --raja.
  3. Jakaa verkon kolmeen osaan tahkon keskipisteen x:n mukaan: |x| > raja = siipi.
  4. Siirtää siipien origot olkapäihin (rajalla olevien kärkipisteiden keskipiste), jotta pelin
     räpytys kiertää siipeä olkapään ympäri.
  5. Nimeää nodet: runko, siipi_V (hahmon vasen = +X, kun hahmo katsoo +Z-suuntaan) ja siipi_O.
     Materiaali, tekstuurit ja UV:t säilyvät (sama materiaali kaikilla kolmella).
  6. Vie GLB:ksi (Y ylös).

Liput:
  --sisaan polku   Lähtö-GLB. Pakollinen.
  --ulos polku     Tulos-GLB. Pakollinen.
  --raja M         Hartialeveyden puolikas metreinä (|x|). Oletus: automaattinen.
  --osuus K        Automaattisen rajan syvyysosuus (0..1). Oletus 0.55.
"""
import sys, argparse, bpy, bmesh
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
ap = argparse.ArgumentParser()
ap.add_argument('--sisaan', required=True)
ap.add_argument('--ulos', required=True)
ap.add_argument('--raja', type=float, default=0.0)
ap.add_argument('--osuus', type=float, default=0.55)
A = ap.parse_args(argv)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=A.sisaan)
verkot = [o for o in bpy.context.scene.objects if o.type == 'MESH']
if len(verkot) != 1:
    raise SystemExit('Odotettiin yhtä verkkoa, löytyi %d' % len(verkot))
ob = verkot[0]
if ob.find_armature() or any(m.type == 'ARMATURE' for m in ob.modifiers):
    raise SystemExit('Mallissa on luut: tämä skripti on luuttomalle korpille')

# Leivotaan objektin muunnos verkkoon, jotta koordinaatit ovat maailman koordinaatteja.
bpy.context.view_layer.objects.active = ob
ob.select_set(True)
if ob.parent:
    mw = ob.matrix_world.copy(); ob.parent = None; ob.matrix_world = mw
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
me = ob.data
# Blender: glTF:n X = X, glTF:n Z (eteen) = -Y, glTF:n Y (ylös) = Z.
xs = [v.co.x for v in me.vertices]
xmax = max(abs(x) for x in xs)

def syvyys(x0, x1):
    ys = [v.co.y for v in me.vertices if x0 <= abs(v.co.x) < x1]
    return (max(ys) - min(ys)) if len(ys) > 3 else 0.0

raja = A.raja
if raja <= 0:
    askel = xmax / 60
    keski = syvyys(0, askel * 2)
    if keski <= 0:
        raise SystemExit('Keskikohdan syvyyttä ei voitu mitata')
    x = askel * 2
    while x < xmax * 0.8:
        if syvyys(x, x + askel) < keski * A.osuus:
            raja = x
            break
        x += askel
    if raja <= 0:
        raise SystemExit('Hartialeveyttä ei löytynyt automaattisesti, anna --raja')
print('erota-siivet: |x|max %.3f, keskisyvyys %.3f, raja %.3f' % (xmax, syvyys(0, xmax / 30), raja))

# Jako kolmeen: kopioidaan objekti kolmesti ja poistetaan kustakin muiden osien tahkot.
def osa(nimi, ehto):
    uusi = ob.copy(); uusi.data = ob.data.copy(); uusi.name = nimi; uusi.data.name = nimi
    bpy.context.scene.collection.objects.link(uusi)
    bm = bmesh.new(); bm.from_mesh(uusi.data)
    pois = [f for f in bm.faces if not ehto(f.calc_center_median().x)]
    bmesh.ops.delete(bm, geom=pois, context='FACES')
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    bm.to_mesh(uusi.data); bm.free()
    return uusi

runko = osa('runko', lambda x: abs(x) <= raja)
vasen = osa('siipi_V', lambda x: x > raja)
oikea = osa('siipi_O', lambda x: x < -raja)
bpy.data.objects.remove(ob, do_unlink=True)

for s, merkki in ((vasen, 1), (oikea, -1)):
    if not s.data.vertices:
        raise SystemExit('Siipi %s jäi tyhjäksi' % s.name)
    # Olkapää = siiven rajalla olevien kärkipisteiden keskipiste (sisin 4 cm)
    sis = [v.co for v in s.data.vertices if abs(v.co.x) < raja + 0.04]
    if not sis:
        sis = [min((v.co for v in s.data.vertices), key=lambda c: abs(c.x))]
    p = sum(sis, Vector()) / len(sis)
    p.x = merkki * raja
    for v in s.data.vertices:
        v.co -= p
    s.location = p
    print('erota-siivet: %s olkapää (glTF) x=%.3f y=%.3f z=%.3f, kärkipisteitä %d, kolmioita %d' % (
        s.name, p.x, p.z, -p.y, len(s.data.vertices), sum(len(f.vertices) - 2 for f in s.data.polygons)))
print('erota-siivet: runko kärkipisteitä %d, kolmioita %d' % (len(runko.data.vertices), sum(len(f.vertices) - 2 for f in runko.data.polygons)))

bpy.ops.export_scene.gltf(filepath=A.ulos, export_format='GLB', export_yup=True, export_apply=False,
                          export_animations=False, export_image_format='AUTO')
print('erota-siivet: kirjoitettu', A.ulos)
