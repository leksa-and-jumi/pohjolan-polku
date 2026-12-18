"""Kokoaa PNG-kuvat yhdeksi kontaktiarkiksi tarkistusta varten.

blender -b --python-exit-code 1 -P tools/elokuva/kontaktiarkki.py -- ulos.png sarakkeet kuva1.png kuva2.png ...
"""

import sys

import bpy
import numpy as np

a = sys.argv[sys.argv.index("--") + 1:]
import os
ulos, sarakkeet, kuvat = os.path.abspath(a[0]), int(a[1]), [os.path.abspath(k) for k in a[2:]]
imgs = []
for k in kuvat:
    im = bpy.data.images.load(k)
    w, h = im.size
    px = np.array(im.pixels[:], dtype=np.float32).reshape(h, w, 4)
    # läpinäkyvät kuvat (otsikko) siniharmaata taustaa vasten
    al = px[..., 3:4]
    px[..., :3] = px[..., :3] * al + np.array([0.55, 0.6, 0.66], dtype=np.float32) * (1 - al)
    px[..., 3] = 1.0
    imgs.append(px)
h = max(i.shape[0] for i in imgs)
w = max(i.shape[1] for i in imgs)
rivit = (len(imgs) + sarakkeet - 1) // sarakkeet
v = 4
arkki = np.zeros((rivit * (h + v), sarakkeet * (w + v), 4), dtype=np.float32)
arkki[..., 3] = 1
for n, px in enumerate(imgs):
    r = rivit - 1 - n // sarakkeet          # Blenderin kuvat alhaalta ylös
    c = n % sarakkeet
    y0, x0 = r * (h + v), c * (w + v)
    arkki[y0:y0 + px.shape[0], x0:x0 + px.shape[1]] = px
out = bpy.data.images.new("arkki", arkki.shape[1], arkki.shape[0])
out.pixels[:] = arkki.ravel()
out.filepath_raw = ulos
out.file_format = "PNG"
out.save()
