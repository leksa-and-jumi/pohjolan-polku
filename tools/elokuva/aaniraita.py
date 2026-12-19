"""Trailerin ääniraita v2: Envaton trailer-musiikki ja -efektit leikattuna kuviin, miksaus ja äänitaso.

Ajo (numpy tarvitaan; Blenderin mukana tuleva Python käy):
  PY=/Applications/Blender.app/Contents/Resources/5.2/python/bin/python3.13
  $PY tools/elokuva/aaniraita.py                    # -> assets/source/elokuva/aaniraita-v2.wav + mittaus
  $PY tools/elokuva/aaniraita.py --mittaa video.mp4 # mittaa valmiin tiedoston äänen (LUFS, true peak)
Sen jälkeen ääni liitetään videoon: blender -b -P tools/elokuva/liita_aani.py (ks. README).

Lähteet ovat gitignoroidussa kansiossa assets/source/aanet/raw/ (Envaton lisenssi: raakatiedostoja ei jaeta,
ks. docs/aanilisenssit.md, osio Traileri). Worktreessa kansiot haetaan myös päächeckoutista.
Kuvien ajat luetaan assets/source/elokuva/tapahtumat.json:sta (rakenna.py), ja oletukset ovat alla.

Kaari (s = sekunteja videon alusta):
  0–12    yksinäinen, kaunis: naislaulu ilman rumpuja, tuuli, korppi, askeleet; k3:lla rummut tulevat mukaan
  12–15.5 sumu: musta dippi -> sub drop, drone, sykkivät matalat pulssit, sudet, käänteinen braam imee leikkaukseen
  15.5    braam + taistelumusiikki (kappaleen rumpuisku osuu leikkaukseen), karjaisuun maanjäristys
  21.33   kirvesisku: whoosh -> äärimmäinen isku (braam + sub + lyönti), kaikki katkeaa mustaan 22.0 -> hiljaisuus
  22.5    loppukuva: kappaleen oma loppunousu, laulu kaiulla; kappaleen viimeinen isku = otsikon logo hit 24.17
Miksaus: väylät (musiikki / efektit / tunnelma), kaikulähetys, sivuketju-duckaus iskuille, musiikin stereoleveys
(bassot monona), master: ylipäästö 25 Hz, LUFS-normalisointi (BS.1770-4) ja true peak -limitteri (4x ylinäytteistys).
"""

import argparse
import json
import os
import subprocess
import sys
import tempfile
import wave

import numpy as np

SR = 48000
TAVOITE_LUFS = -14.0
KATTO_DBTP = -1.5          # ennen AAC-koodausta; koodauksen jälkeen tavoite <= -1 dBTP

TAMA = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(TAMA, "..", ".."))


def ehdokkaat(*osat):
    """REPO/osat ja (worktreessa) päächeckoutin vastaava polku."""
    lista = [os.path.join(REPO, *osat)]
    p = REPO.split(os.sep)
    if ".claude" in p:
        lista.append(os.sep.join(p[:p.index(".claude")] + list(osat)))
    return lista


def kansio(env, *osat, tarkistus=None):
    for k in [os.environ.get(env, "")] + ehdokkaat(*osat):
        if k and os.path.isdir(k) and (tarkistus is None or os.path.exists(os.path.join(k, tarkistus))):
            return k
    raise SystemExit("Kansiota %s ei löytynyt (aseta %s)" % (os.path.join(*osat), env))


RAAKA = kansio("POHJOLA_RAAKA", "assets", "source", "aanet", "raw", tarkistus="epic-viking-trailer")
ELOKUVA = kansio("POHJOLA_ELOKUVA", "assets", "source", "elokuva")

# ---------------------------------------------------------------- lähteet (kansio raw/<lähde>/...)
L = {
    "taistelu": "epic-viking-trailer/Epic Viking Trailer No Shouts.wav",
    "laulu_ilman_rumpuja": "medieval-viking-female-vocals/Medieval Viking Female Vocals No Drums.wav",
    "laulu": "medieval-viking-female-vocals/Medieval Viking Female Vocals.wav",
    "laulu_pelkka": "medieval-viking-female-vocals/Medieval Viking Female Vocals Vocals Only.wav",
    "braam1": "cinematic-trailer-braams/LDj_Audio_Cinematic_Trailer_Braams_V1.wav",
    "braam2": "cinematic-trailer-braams/LDj_Audio_Cinematic_Trailer_Braams_V2.wav",
    "braam3": "cinematic-trailer-braams/LDj_Audio_Cinematic_Trailer_Braams_V3.wav",
    "braam_hanta": "cinematic-trailer-braam-with-resonant-tail/DSGNBram_Graphics Light Sweetener_SDLX.wav",
    "nousu2": "trailer-riser/Trailer Riser 2.wav",
    "sub_isku2": "deep-sub-cinematic-trailer-hit/Deep Sub Cinematic Trailer Hit 2 Sky Quake.wav",
    "sub_isku3": "deep-sub-cinematic-trailer-hit/Deep Sub Cinematic Trailer Hit 3 Sky Quake.wav",
    "sub_pulssi": "deep-sub-cinematic-trailer-hit/Deep Sub Cinematic Trailer Hit Pulse.wav",
    "sub_drop": "cinematic-bass-sub-drop-downers/Cinematic Bass Sub Drop Downers_SFX/"
                "DSGNBass_Cinematic Bass Sub Drop Downer Clean Wobble.wav",
    "whoosh_isku04": "cinematic-trailer-whoosh-hits-pack/04_woosh-hit.wav",
    "whoosh_isku12": "cinematic-trailer-whoosh-hits-pack/12_woosh-hit.wav",
    "whoosh_isku16": "cinematic-trailer-whoosh-hits-pack/16_woosh-hit.wav",
    # pelin äänten lähteet (lisensoitu jo pelille, docs/aanilisenssit.md)
    "tuuli": "cold-wind-winter-ambience-loop/Cold Wind Winter Ambience Loop.wav",
    "metsa": "forest-daytime-ambience-birds/Forest Daytime Ambience Birds.wav",
    "drone": "drone-strange-forest/Drone Strange Forest.wav",
    "korppi": "crow-raven-caw-bird-call/Audiojungle_Single Crow Raven Caw_SFX/BIRDCrow_Single Crow Raven Caw_03.wav",
    "susi_murina": "wolf-vicious-growls-and-snarls/WolfViciousGrowlsS PE027201.wav",
    "susi_ulvonta": "wolf-howl",
    "karjaisu": "giant-monster/Giant Monster Growl 1.wav",
    "jysahdys": "body-hits-huge-giant-slamming-impacts/Body_Hits_Huge_Giant_Slamming_Impacts_OCM-0047-567.wav",
    "heilautus": "sword-whoosh/Sword Whoosh 3.wav",
    "askel": "footsteps-grass",
}

_valimuisti = {}
VAYLAT = {}          # väylät erikseen (diagnostiikka)


def lue(nimi_tai_polku):
    """Lähde -> float32-taulukko (2, n) @ 48 kHz. Kansiosta otetaan ensimmäinen wav (aakkosjärjestys)."""
    p = os.path.join(RAAKA, L.get(nimi_tai_polku, nimi_tai_polku))
    if os.path.isdir(p):
        p = sorted(os.path.join(d, f) for d, _, fs in os.walk(p) for f in fs
                   if f.lower().endswith(".wav") and not f.startswith("._"))[0]
    if p in _valimuisti:
        return _valimuisti[p]
    with tempfile.TemporaryDirectory() as t:
        w = os.path.join(t, "a.wav")
        subprocess.run(["afconvert", "-f", "WAVE", "-d", "LEI32@%d" % SR, p, w], check=True, capture_output=True)
        with wave.open(w, "rb") as f:
            ch, n = f.getnchannels(), f.getnframes()
            a = np.frombuffer(f.readframes(n), np.int32).astype(np.float32) / 2 ** 31
    a = a.reshape(-1, ch).T
    if ch == 1:
        a = np.vstack([a, a])
    _valimuisti[p] = a[:2].copy()
    return _valimuisti[p]


def kansion_tiedostot(nimi):
    k = os.path.join(RAAKA, L[nimi])
    return sorted(os.path.join(d, f) for d, _, fs in os.walk(k) for f in fs
                  if f.lower().endswith(".wav") and not f.startswith("._") and "MACOSX" not in d)


def db(x):
    return 10 ** (x / 20.0)


def isku_kohta(a, alku, loppu):
    """Jyrkimmän nousun hetki (s) lähteen välillä alku..loppu (10 ms RMS-ikkunat)."""
    m = SR // 100
    x = a.mean(0)[int(alku * SR):int(loppu * SR)]
    n = len(x) // m
    e = 20 * np.log10(np.sqrt((x[:n * m].reshape(n, m) ** 2).mean(1)) + 1e-9)
    d = e[2:] - e[:-2]
    return alku + (np.argmax(d) + 1) / 100.0


# ---------------------------------------------------------------- suodattimet (FFT, offline)
def taajuussuodin(a, vaste):
    """Suodattaa (2, n)-signaalin FFT:llä; vaste(f) -> kompleksinen tai reaalinen kerroin."""
    n = a.shape[1]
    N = 1 << int(np.ceil(np.log2(n + SR)))
    f = np.fft.rfftfreq(N, 1 / SR)
    H = vaste(f)
    return np.fft.irfft(np.fft.rfft(a, N, axis=1) * H, N, axis=1)[:, :n].astype(np.float32)


def ylipaasto(a, fc, jyrkkyys=4):
    return taajuussuodin(a, lambda f: 1 / np.sqrt(1 + (fc / np.maximum(f, 1e-3)) ** (2 * jyrkkyys)))


def alipaasto(a, fc, jyrkkyys=2):
    return taajuussuodin(a, lambda f: 1 / np.sqrt(1 + (f / fc) ** (2 * jyrkkyys)))


def hylly(a, fc, gain_db, korkea=True):
    g = db(gain_db)
    def v(f):
        s = 1 / (1 + (fc / np.maximum(f, 1e-3)) ** 2) if korkea else 1 / (1 + (f / fc) ** 2)
        return 1 + (g - 1) * s
    return taajuussuodin(a, v)


def biquad_vaste(b, a_, f):
    z = np.exp(-2j * np.pi * f / SR)
    return (b[0] + b[1] * z + b[2] * z * z) / (a_[0] + a_[1] * z + a_[2] * z * z)


# BS.1770-4 K-painotus (48 kHz kertoimet)
K1 = ([1.53512485958697, -2.69169618940638, 1.19839281085285], [1.0, -1.69065929318241, 0.73248077421585])
K2 = ([1.0, -2.0, 1.0], [1.0, -1.99004745483398, 0.99007225036621])


def lufs(a):
    """Integroitu äänekkyys (LUFS, BS.1770-4: 400 ms lohkot, 75 % limitys, portit -70 ja -10)."""
    k = taajuussuodin(a, lambda f: biquad_vaste(*K1, f) * biquad_vaste(*K2, f))
    blk, hop = int(0.4 * SR), int(0.1 * SR)
    p2 = k.astype(np.float64) ** 2
    c = np.concatenate([np.zeros((2, 1)), np.cumsum(p2, axis=1)], axis=1)
    alut = np.arange(0, k.shape[1] - blk + 1, hop)
    z = ((c[:, alut + blk] - c[:, alut]) / blk).sum(0)
    l = -0.691 + 10 * np.log10(z + 1e-15)
    z1 = z[l > -70]
    if not len(z1):
        return -99.0
    raja = -0.691 + 10 * np.log10(z1.mean()) - 10
    z2 = z[(l > -70) & (l > raja)]
    return float(-0.691 + 10 * np.log10(z2.mean()))


def lyhyt_lufs(a, ikkuna=3.0, hop=0.5):
    """Short-term-äänekkyys (3 s ikkuna) aikajanana raporttia varten."""
    k = taajuussuodin(a, lambda f: biquad_vaste(*K1, f) * biquad_vaste(*K2, f))
    w, h = int(ikkuna * SR), int(hop * SR)
    c = np.concatenate([np.zeros((2, 1)), np.cumsum(k.astype(np.float64) ** 2, axis=1)], axis=1)
    out = []
    for s in range(0, k.shape[1] - w + 1, h):
        z = ((c[:, s + w] - c[:, s]) / w).sum()
        out.append((s / SR + ikkuna / 2, -0.691 + 10 * np.log10(z + 1e-15)))
    return out


def ylinaytteista(a, k=4):
    n = a.shape[1]
    N = 1 << int(np.ceil(np.log2(n + 4096)))
    X = np.fft.rfft(a, N, axis=1)
    Y = np.zeros((a.shape[0], N * k // 2 + 1), np.complex128)
    Y[:, :X.shape[1]] = X
    return (np.fft.irfft(Y, N * k, axis=1) * k)[:, :n * k]


def true_peak(a):
    return float(20 * np.log10(np.abs(ylinaytteista(a)).max() + 1e-12))


def liukuva_min(x, r):
    """Minimi ikkunassa [i-r, i+r] (van Herk / Gil-Werman, vektoroitu)."""
    w = 2 * r + 1
    n = len(x)
    nb = -(-(n + 2 * r) // w)
    p = np.full(nb * w, np.inf)
    p[r:r + n] = x
    B = p.reshape(nb, w)
    g = np.minimum.accumulate(B, axis=1).ravel()
    h = np.minimum.accumulate(B[:, ::-1], axis=1)[:, ::-1].ravel()
    i = np.arange(n)
    return np.minimum(h[i], g[np.minimum(i + w - 1, len(g) - 1)])


def liukuva_ka(x, r):
    c = np.concatenate([[0.0], np.cumsum(np.pad(x, r, mode="edge"))])
    return (c[2 * r + 1:] - c[:-2 * r - 1]) / (2 * r + 1)


def limitteri(a, katto_db, r_ms=6.0, pito_ms=30.0):
    """True peak -limitteri: vahvistus <= katto/huippu jokaisessa näytteessä (4x ylinäytteistetty huippu),
    vahvistuksen muutokset pehmennetään (liukuva minimi + keskiarvo, ei koskaan yli tavoitteen)."""
    huiput = np.abs(ylinaytteista(a)).reshape(2, -1, 4).max(axis=(0, 2))
    tavoite = np.minimum(1.0, db(katto_db) / np.maximum(huiput, 1e-9))
    r = int(r_ms * SR / 1000)
    pito = int(pito_ms * SR / 1000)
    m = liukuva_min(tavoite, r + pito)
    g = liukuva_ka(m, r)
    g = np.minimum(g, tavoite)
    return (a * g).astype(np.float32), float(20 * np.log10(g.min()))


# ---------------------------------------------------------------- kaiku
def impulssivaste(pituus=3.2, rt60=2.6, esiviive=0.025, kirkkaus=5000.0, siemen=7):
    rng = np.random.default_rng(siemen)
    n = int(pituus * SR)
    t = np.arange(n) / SR
    verho = np.exp(-6.91 * t / rt60) * np.minimum(1.0, t / 0.04)
    ir = rng.standard_normal((2, n)) * verho
    ir = alipaasto(ir, kirkkaus, 1)
    ir = ylipaasto(ir, 180, 2)
    ir = np.pad(ir, ((0, 0), (int(esiviive * SR), 0)))
    return ir / np.sqrt((ir ** 2).sum() / 2)


def konvoluutio(a, ir):
    n = a.shape[1] + ir.shape[1]
    N = 1 << int(np.ceil(np.log2(n)))
    y = np.fft.irfft(np.fft.rfft(a, N, axis=1) * np.fft.rfft(ir, N, axis=1), N, axis=1)
    return y[:, :a.shape[1]].astype(np.float32)


# ---------------------------------------------------------------- aikajana
class Vayla:
    def __init__(self, pituus_s):
        self.a = np.zeros((2, int(pituus_s * SR)), np.float32)

    def lisaa(self, lahde, t, voima_db=0.0, lahto=0.0, kesto=None, nousu=0.0, lasku=0.0, pan=0.0,
              leveys=1.0, nopeus=1.0, kaanna=False, katkaisu=None, avaimet=None):
        """Lisää lähteen kohtaan t (s). lahto: kohta lähteessä (s). nousu/lasku: häivytykset (s).
        pan -1..1, leveys 0 (mono)..>1, nopeus: <1 matalampi ja hitaampi. katkaisu: aikajanan hetki (s),
        johon ääni katkeaa 25 ms häivytyksellä. avaimet: [(t_aikajana, db), ...] lineaarinen automaatio."""
        x = lue(lahde) if isinstance(lahde, str) else lahde
        if kaanna:
            x = x[:, ::-1]
        if nopeus != 1.0:
            i = np.arange(0, x.shape[1] - 1, nopeus)
            x = np.vstack([np.interp(i, np.arange(x.shape[1]), x[c]) for c in range(2)])
        a0 = int(round(lahto * SR))
        x = x[:, a0:]
        if kesto is not None:
            x = x[:, :int(kesto * SR)]
        x = x.astype(np.float32).copy()
        n = x.shape[1]
        if not n:
            return
        if nousu:
            k = min(n, int(nousu * SR))
            x[:, :k] *= np.linspace(0, 1, k) ** 1.5
        if lasku:
            k = min(n, int(lasku * SR))
            x[:, n - k:] *= np.linspace(1, 0, k) ** 1.5
        m, s = (x[0] + x[1]) / 2, (x[0] - x[1]) / 2 * leveys
        gl, gr = np.cos((pan + 1) * np.pi / 4) * np.sqrt(2), np.sin((pan + 1) * np.pi / 4) * np.sqrt(2)
        x = np.vstack([(m + s) * gl, (m - s) * gr]) * db(voima_db)
        i0 = int(round(t * SR))
        if i0 < 0:
            x, i0 = x[:, -i0:], 0
        i1 = min(self.a.shape[1], i0 + x.shape[1])
        x = x[:, :i1 - i0]
        if avaimet:
            ta = (i0 + np.arange(x.shape[1])) / SR
            pts = sorted(avaimet)
            x *= db(np.interp(ta, [p[0] for p in pts], [p[1] for p in pts]))
        if katkaisu is not None:
            k = int(katkaisu * SR) - i0
            if k < x.shape[1]:
                h = int(0.025 * SR)
                env = np.ones(x.shape[1], np.float32)
                env[max(0, k):] = 0
                if k > 0:
                    env[max(0, k - h):k] = np.linspace(1, 0, min(h, k))
                x *= env
        self.a[:, i0:i1] += x

    def automaatio(self, pisteet):
        t = np.arange(self.a.shape[1]) / SR
        self.a *= db(np.interp(t, [p[0] for p in pisteet], [p[1] for p in pisteet])).astype(np.float32)


def leveys_bassot_monona(a, kerroin=1.25, raja=150.0):
    m, s = (a[0] + a[1]) / 2, (a[0] - a[1]) / 2
    s = ylipaasto(np.vstack([s, s]), raja, 3)[0] * kerroin
    return np.vstack([m + s, m - s])


def syke(t, voima=1.0):
    """Matala sydänpulssi (synteettinen): kaksi lyöntiä, 48 ja 44 Hz, pehmeä isku."""
    n = int(0.9 * SR)
    tt = np.arange(n) / SR
    def lyonti(t0, f, g):
        u = np.clip(tt - t0, 0, None)
        return g * np.sin(2 * np.pi * f * u * (1 - 0.18 * u)) * np.exp(-u / 0.11) * (tt >= t0) * \
            np.minimum(1, u / 0.004)
    x = lyonti(0.0, 48, 1.0) + lyonti(0.27, 44, 0.7)
    return np.vstack([x, x]).astype(np.float32) * voima


# ---------------------------------------------------------------- ajoitus
def ajoitus():
    oletus = {"kuvat": [["k1_ilma", 120], ["k2_saappaat", 72], ["k3_kavely", 96], ["k4_sudet", 84],
                        ["k5_kasvot", 72], ["k6_karjaisu", 48], ["k7_isku", 36], ["k8_loppu", 144]],
              "musta_tauko": 12,
              "tapahtumat": {"k1_ilma": {"korppi_ohi": 30},
                             "k2_saappaat": {"askeleet": [8, 17, 27, 35, 43, 52, 62, 70]},
                             "k3_kavely": {"askeleet": [6, 14, 20, 27, 34, 42, 48, 55, 62, 70, 76, 83, 90]},
                             "k4_sudet": {"murina": [8, 46]}, "k5_kasvot": {"kirves": 44},
                             "k6_karjaisu": {"karjaisu": 8}, "k7_isku": {"heilautus": 12, "osuma": 21}}}
    p = os.path.join(ELOKUVA, "tapahtumat.json")
    tiedot = json.load(open(p)) if os.path.isfile(p) else oletus
    alut, f = {}, 1
    for nimi, pituus in tiedot["kuvat"]:
        if nimi == "k8_loppu":
            f += tiedot["musta_tauko"]
        alut[nimi] = f
        f += pituus
    loppu = f - 1
    T = {k: (v - 1) / 24.0 for k, v in alut.items()}                  # kuvan alku sekunteina
    tap = tiedot["tapahtumat"]
    t = lambda kuva, fr: (alut[kuva] + fr - 2) / 24.0                   # tapahtuman ruutu -> s
    return T, tap, t, loppu / 24.0, dict(tiedot["kuvat"]), tiedot["musta_tauko"]


# ---------------------------------------------------------------- miksaus
def miksaa():
    T, tap, t, KESTO, pituudet, musta = ajoitus()
    k1, k2, k3, k4, k5, k6, k7, k8 = (T[k] for k in ("k1_ilma", "k2_saappaat", "k3_kavely", "k4_sudet",
                                                      "k5_kasvot", "k6_karjaisu", "k7_isku", "k8_loppu"))
    MUSTA = k7 + pituudet["k7_isku"] / 24.0          # leikkaus mustaan (hiljaisuus alkaa)
    OTSIKKO = k8 + 40 / 24.0                         # koosta.py: otsikko alkaa k8 + 40 ruutua
    KORPPI = t("k1_ilma", tap["k1_ilma"]["korppi_ohi"]) + 0.25
    KARJAISU = t("k6_karjaisu", tap["k6_karjaisu"]["karjaisu"])
    HEILAUS = t("k7_isku", tap["k7_isku"]["heilautus"])
    OSUMA = t("k7_isku", tap["k7_isku"]["osuma"])
    HAIVYTYS = KESTO - 26 / 24.0                     # kuva alkaa häivyttyä mustaan
    print("Leikkaukset: k2 %.2f k3 %.2f k4 %.2f k5 %.2f k6 %.2f k7 %.2f musta %.2f k8 %.2f otsikko %.2f loppu %.2f"
          % (k2, k3, k4, k5, k6, k7, MUSTA, k8, OTSIKKO, KESTO))

    pit = KESTO + 0.01
    musa, sfx, tunn, kaiku_l = Vayla(pit), Vayla(pit), Vayla(pit), Vayla(pit)

    # ===== 1. Alku 0–12 s: yksinäinen ja kaunis
    # Naislaulu ilman rumpuja; k3:lla (kävely) ristihäivytys samaan kohtaan täydestä versiosta (rummut mukaan).
    LAULU_LAHTO = 0.0
    musa.lisaa("laulu_ilman_rumpuja", 0.0, -5.0, lahto=LAULU_LAHTO, kesto=k3 + 0.6, nousu=2.2, lasku=0.6)
    musa.lisaa("laulu", k3, -2.5, lahto=LAULU_LAHTO + k3, kesto=k4 - k3, nousu=0.6,
               avaimet=[(k3, -3.0), (k4 - 1.0, 1.5), (k4 - 0.35, -30.0), (k4, -60.0)])
    kaiku_l.lisaa("laulu_ilman_rumpuja", 0.0, -17.0, lahto=LAULU_LAHTO, kesto=k4 - 0.2, nousu=2.0, lasku=1.0)
    tunn.lisaa("tuuli", 0.0, 10.0, lahto=3.0, kesto=k4 + 0.4, nousu=1.5, lasku=1.0, leveys=1.3)
    tunn.lisaa("metsa", k2 - 0.4, -14.0, lahto=8.0, kesto=k4 - k2 + 0.4, nousu=0.8, lasku=0.6)
    # korppi lentää kameran ohi vasemmalta oikealle, kaukainen kaiku
    sfx.lisaa("korppi", KORPPI, -11.0, pan=-0.5, leveys=0.6, lasku=0.4)
    kaiku_l.lisaa("korppi", KORPPI, -14.0, pan=0.3)
    sfx.lisaa("korppi", KORPPI + 2.05, -20.0, pan=0.7, nopeus=1.06, kesto=1.3, lasku=0.5)
    # askeleet: k2 lähellä, k3 kauempana (vaihtuvat näytteet)
    askeleet = kansion_tiedostot("askel")
    askeleet = [p for p in askeleet if "Loop" not in p][:8]
    for kuva, voima in (("k2_saappaat", -18.0), ("k3_kavely", -23.0)):
        for i, af in enumerate(tap[kuva]["askeleet"]):
            x = lue(askeleet[i % len(askeleet)])
            sfx.lisaa(x, t(kuva, af) - 0.02, voima + (i % 3) * -0.8, pan=(-0.12 if i % 2 else 0.12),
                      leveys=0.3, kesto=0.6, lasku=0.15)

    # ===== 2. Sumu 12–15.5 s: jännite
    sfx.lisaa("sub_drop", k4 - 0.08, -12.0, lasku=0.8, kesto=3.6)
    tunn.lisaa("drone", k4 - 0.6, -11.0, lahto=10.0, kesto=k5 - k4 + 0.7, nousu=0.8,
               avaimet=[(k4 - 0.6, -10.0), (k5 - 0.3, 4.0), (k5, -40.0)], leveys=1.4)
    # sydänpulssit kiihtyvät kohti leikkausta
    tsyke, vali = k4 + 0.55, 0.92
    while tsyke < k5 - 0.35:
        sfx.lisaa(syke(tsyke), tsyke, -11.0 + (tsyke - k4) * 2.4)
        tsyke += vali
        vali *= 0.86
    # sudet: murinat vuorotellen vasemmalla ja oikealla, kaukainen ulvonta kaiulla
    murinat = [(2.25, 2.3), (7.0, 2.3)]                  # (lähtö s, kesto s): tiedoston voimakkaimmat murinat
    for i, fr in enumerate(tap["k4_sudet"]["murina"]):
        lahto, kesto = murinat[i % len(murinat)]
        sfx.lisaa("susi_murina", t("k4_sudet", fr) - 0.1, -10.0 + 2.0 * i, lahto=lahto, kesto=kesto,
                  pan=(-0.45 if i % 2 == 0 else 0.45), nousu=0.08, lasku=0.5, nopeus=0.92)
    sfx.lisaa("susi_ulvonta", k4 + 0.2, -19.0, kesto=3.2, pan=0.25, lasku=1.0, leveys=0.5)
    kaiku_l.lisaa("susi_ulvonta", k4 + 0.2, -14.0, kesto=3.2, pan=0.25, lasku=1.0)
    # nousu leikkaukseen: riser + käänteinen braam, jonka "isku" osuu tarkalleen leikkaukseen k5
    r2 = lue("nousu2")
    huippu = isku_kohta(r2, 2.2, 3.0)
    sfx.lisaa(r2, k5 - huippu, -7.0, kesto=huippu + 0.03, nousu=1.0, leveys=1.3)
    bh = lue("braam_hanta")[:, ::-1]
    sfx.lisaa(bh, k5 - bh.shape[1] / SR, -9.0, leveys=1.4,
              avaimet=[(k5 - 4.0, -24.0), (k5 - 0.4, 0.0)])

    # ===== 3. Taistelu 15.5–21.33 s
    # musiikki: kappaleen rumpuisku (n. 28.5 s) osuu leikkaukseen k5; tauko kappaleessa jää iskun jälkeen
    taist = lue("taistelu")
    rumpu = isku_kohta(taist, 28.3, 28.75)
    musa.lisaa(taist, k5, -3.0, lahto=rumpu, katkaisu=OSUMA + 0.01,
               avaimet=[(k5, -1.0), (KARJAISU - 0.05, 0.0), (KARJAISU + 0.1, -7.0), (KARJAISU + 1.4, -1.0),
                        (HEILAUS - 0.3, 0.5), (OSUMA, 1.0)])
    sfx.lisaa("braam1", k5 - 0.02, -2.5, leveys=1.3)
    sfx.lisaa("sub_isku2", k5 - 0.29, -9.0, kesto=2.5, lasku=1.4)
    # kasvot: kirves nousee
    sfx.lisaa("heilautus", t("k5_kasvot", tap["k5_kasvot"]["kirves"]) - 0.05, -14.0, pan=0.2)
    # vuoripeikko karjaisee: matalammaksi viritetty karjunta + maanjäristys + sub
    sfx.lisaa("karjaisu", KARJAISU - 0.12, 0.0, kesto=2.1, nopeus=0.86, lasku=0.6, leveys=0.6)
    kaiku_l.lisaa("karjaisu", KARJAISU - 0.12, -16.0, kesto=2.1, nopeus=0.86, lasku=0.6)
    sfx.lisaa("sub_isku3", KARJAISU - 0.18, -5.0, kesto=2.0, lasku=1.0)
    sfx.lisaa("jysahdys", KARJAISU - 0.05, -6.0, kesto=1.6, lasku=0.6)
    sfx.lisaa("braam3", KARJAISU + 0.02, -11.0, leveys=1.2, kesto=1.8, lasku=0.8)

    # ===== 4. Kirvesisku 21.33 s ja hiljaisuus
    w04 = lue("whoosh_isku04")
    sfx.lisaa("heilautus", HEILAUS - 0.1, -6.0, pan=-0.3, katkaisu=MUSTA)
    sfx.lisaa(w04, OSUMA - isku_kohta(w04, 0.3, 0.6), -5.0, leveys=1.3, katkaisu=MUSTA)
    sfx.lisaa("braam1", OSUMA - 0.02, -4.0, leveys=1.4, katkaisu=MUSTA)
    sfx.lisaa("sub_isku3", OSUMA - 0.18, -4.5, katkaisu=MUSTA)
    w12 = lue("whoosh_isku12")
    sfx.lisaa(w12, OSUMA - isku_kohta(w12, 0.0, 0.4), -6.0, katkaisu=MUSTA)
    sfx.lisaa("jysahdys", OSUMA - 0.03, -7.0, katkaisu=MUSTA)

    # ===== 5. Loppukuva 22.5–28.5 s: kappaleen oma loppunousu, viimeinen isku = otsikon logo hit
    loppuisku = isku_kohta(taist, 106.1, 106.7)
    lahto8 = loppuisku - (OTSIKKO - k8)
    musa.lisaa(taist, k8, -2.0, lahto=lahto8, nousu=0.35, lasku=KESTO - HAIVYTYS,
               avaimet=[(k8, -5.0), (OTSIKKO - 0.2, -1.5), (OTSIKKO, 0.0)])
    # laulu (pelkkä laulu) kantaa tunteen otsikon yli, vahva kaiku
    LAULU8 = 63.75                   # laulun voimakkain jakso (6.5 s ikkuna)
    musa.lisaa("laulu_pelkka", k8 - 0.15, -7.0, lahto=LAULU8, kesto=KESTO - k8 + 0.15, nousu=0.9,
               lasku=KESTO - HAIVYTYS + 0.3, avaimet=[(k8, -3.0), (OTSIKKO, 0.0)])
    kaiku_l.lisaa("laulu_pelkka", k8 - 0.15, -12.0, lahto=LAULU8, kesto=KESTO - k8 + 0.15, nousu=0.9,
                  lasku=KESTO - HAIVYTYS)
    # logo hit: braam + sub + resonoiva häntä, iso kaiku
    sfx.lisaa("braam2", OTSIKKO - 0.02, -2.5, leveys=1.5)
    sfx.lisaa("sub_isku2", OTSIKKO - 0.29, -4.5, lasku=2.0)
    sfx.lisaa("braam_hanta", OTSIKKO - 0.09, -6.0, leveys=1.6, lasku=1.5)
    kaiku_l.lisaa("braam2", OTSIKKO - 0.02, -7.0)
    kaiku_l.lisaa("whoosh_isku16", OTSIKKO - isku_kohta(lue("whoosh_isku16"), 0.3, 2.2), -15.0)
    tunn.lisaa("tuuli", k8 + 0.3, 7.0, lahto=40.0, kesto=KESTO - k8, nousu=1.5, lasku=1.2, leveys=1.3)

    # ===== väylät
    # kaikulähetys
    kaiku = konvoluutio(ylipaasto(kaiku_l.a, 220, 2), impulssivaste())
    # musiikki leveämmäksi (bassot monona), pientä ilmaa
    musa.a = leveys_bassot_monona(hylly(musa.a, 9000, 1.5), 1.2)
    # sivuketju: efektien iskut painavat musiikkia ja tunnelmaa hetkeksi alas
    m = SR // 100
    e = np.abs(sfx.a).max(0)
    n = len(e) // m
    env = np.repeat(e[:n * m].reshape(n, m).max(1), m)
    env = np.pad(env, (0, len(e) - len(env)), mode="edge")
    raja = 0.25
    duck = np.clip((env - raja) / 0.6, 0, 1)
    duck = liukuva_ka(np.maximum(duck, np.roll(duck, -int(0.01 * SR))), int(0.04 * SR))
    musa.a *= (1 - 0.45 * duck).astype(np.float32)
    tunn.a *= (1 - 0.6 * duck).astype(np.float32)

    mix = musa.a + sfx.a * db(-1.0) + tunn.a + kaiku * db(-6.0)
    VAYLAT.update(musiikki=musa.a, efektit=sfx.a * db(-1.0), tunnelma=tunn.a, kaiku=kaiku * db(-6.0))
    # hiljaisuus mustassa (21.98–22.5) on täydellinen: kaiun hännät katkaistaan
    i0, i1 = int(MUSTA * SR), int(k8 * SR) - int(0.12 * SR)
    h = int(0.03 * SR)
    mix[:, i0 - h:i0] *= np.linspace(1, 0, h)
    mix[:, i0:i1] = 0.0
    # alku mustasta: ensimmäiset 20 ms häivytys, loppu häivytys kuvan mukana
    mix[:, :int(0.02 * SR)] *= np.linspace(0, 1, int(0.02 * SR))
    t_ = np.arange(mix.shape[1]) / SR
    mix *= np.clip((KESTO - t_) / (KESTO - HAIVYTYS), 0, 1) ** 0.5
    mix = ylipaasto(mix, 25.0, 4)
    return mix, dict(MUSTA=MUSTA, k8=k8, OTSIKKO=OTSIKKO, OSUMA=OSUMA, KESTO=KESTO)


def masteroi(mix):
    """Normalisointi -14 LUFS:iin ja true peak -limitteri (iteroiden, koska limitteri laskee äänekkyyttä)."""
    g = TAVOITE_LUFS - lufs(mix)
    for _ in range(6):
        y, gr = limitteri(mix * db(g), KATTO_DBTP)
        ero = TAVOITE_LUFS - lufs(y)
        if abs(ero) < 0.05:
            break
        g += ero
    return y, gr


def kirjoita(a, polku):
    x = np.clip(a.T, -1, 1)
    i = (x * (2 ** 23 - 1)).astype("<i4")
    b = np.zeros((i.size, 3), np.uint8)
    v = i.ravel().view(np.uint8).reshape(-1, 4)
    b[:] = v[:, :3]
    with wave.open(polku, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(3)
        w.setframerate(SR)
        w.writeframes(b.tobytes())


def raportti(a, nimi, aikajana=True):
    print("%s: %.2f LUFS integroitu, true peak %.2f dBTP, kesto %.2f s, leikkautuneita näytteitä %d"
          % (nimi, lufs(a), true_peak(a), a.shape[1] / SR, int((np.abs(a) >= 0.9999).sum())))
    if aikajana:
        print("  short-term (3 s): " + "  ".join("%.0fs %.0f" % (tt, l) for tt, l in lyhyt_lufs(a, hop=1.5)))


def mittaa(polku):
    with tempfile.TemporaryDirectory() as t:
        w = os.path.join(t, "m.wav")
        subprocess.run(["afconvert", "-f", "WAVE", "-d", "LEI32@%d" % SR, polku, w], check=True,
                       capture_output=True)
        with wave.open(w, "rb") as f:
            a = np.frombuffer(f.readframes(f.getnframes()), np.int32).astype(np.float32) / 2 ** 31
            a = a.reshape(-1, f.getnchannels()).T
    raportti(a, os.path.basename(polku))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--ulos", default=os.path.join(ELOKUVA, "aaniraita-v2.wav"))
    ap.add_argument("--mittaa", help="mittaa vain tämän tiedoston äänen")
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
    a = ap.parse_args(argv)
    if a.mittaa:
        mittaa(a.mittaa)
        return
    mix, ajat = miksaa()
    raportti(mix, "miksaus ennen masterointia", aikajana=False)
    y, gr = masteroi(mix)
    print("limitteri: suurin vaimennus %.1f dB" % gr)
    raportti(y, "valmis ääniraita")
    kirjoita(y, a.ulos)
    print("KIRJOITETTU", a.ulos)


if __name__ == "__main__":
    main()
