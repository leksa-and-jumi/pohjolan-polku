#!/usr/bin/env python3
"""Pelin äänitiedostojen käsittely: Envaton raakatiedostot -> pienet AAC-tiedostot (assets/aanet/<avain>-<n>.m4a).

Käyttö (repon juuresta):  python3 tools/aanet/kasittele.py [avain ...]
Ilman avaimia käsitellään kaikki tools/aanet/resepti.json -tiedoston avaimet.
Reseptin "kohde" + "numero" tuottaa toisen lähteen versiot samalle äänelle (esim. mus_rauha-2).

Lähteet: assets/source/aanet/raw/<lähde>/... (gitignoroitu: Envaton lisenssi ei salli raakatiedostojen jakamista).
Tulos:   assets/aanet/ (gitignoroitu; peliin nämä menevät artifaktin blobeina, ks. tools/aanet/lataa-blobit.md).

Vain macOS:n omat työkalut (afconvert) ja Pythonin vakiokirjasto. Vaiheet yhdelle tiedostolle:
 1. afconvert -> 16-bit WAV (mono tehosteille, stereo taustaäänille ja musiikille)
 2. leikkaus: alku/loppu sekunteina tai hiljaisuuden automaattinen poisto; "jaa" pilkkoo yhden pitkän
    tiedoston hiljaisuuskohdista erillisiksi ääniksi (esim. monta iskua yhdessä tiedostossa)
 3. äänenvoimakkuus: huippu normalisoidaan (oletus -1 dBFS), alku- ja loppuhäivytys
 4. loopit: loppu ristihäivytetään alkuun, jotta looppi on saumaton
 5. afconvert -> AAC (.m4a), bittinopeus reseptin mukaan
"""
import array, fnmatch, json, math, os, subprocess, sys, tempfile, wave

JUURI = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
RAW = os.path.join(JUURI, 'assets', 'source', 'aanet', 'raw')
ULOS = os.path.join(JUURI, 'assets', 'aanet')
RESEPTI = os.path.join(os.path.dirname(__file__), 'resepti.json')


def lue_wav(polku):
    with wave.open(polku, 'rb') as w:
        ch, sr, n = w.getnchannels(), w.getframerate(), w.getnframes()
        a = array.array('h'); a.frombytes(w.readframes(n))
    return ch, sr, [a[i::ch] for i in range(ch)]


def kirjoita_wav(polku, sr, kanavat):
    ch, n = len(kanavat), len(kanavat[0])
    a = array.array('h', bytes(2 * ch * n))
    for i, k in enumerate(kanavat):
        a[i::ch] = array.array('h', (max(-32768, min(32767, int(round(v)))) for v in k))
    with wave.open(polku, 'wb') as w:
        w.setnchannels(ch); w.setsampwidth(2); w.setframerate(sr); w.writeframes(a.tobytes())


def verhokayra(kanavat, sr, ikkuna=0.01):
    """Huippuarvo ~10 ms ikkunoissa (kaikki kanavat)."""
    m = max(1, int(sr * ikkuna)); n = len(kanavat[0])
    return [max(max(abs(v) for v in k[i:i + m]) for k in kanavat) for i in range(0, n, m)], m


def hiljaisuus_pois(kanavat, sr, kynnys_db=-45, alku_vara=0.01, loppu_vara=0.08):
    v, m = verhokayra(kanavat, sr)
    raja = 32768 * 10 ** (kynnys_db / 20)
    yli = [i for i, x in enumerate(v) if x > raja]
    if not yli: return kanavat
    a = max(0, yli[0] * m - int(sr * alku_vara)); b = min(len(kanavat[0]), (yli[-1] + 1) * m + int(sr * loppu_vara))
    return [k[a:b] for k in kanavat]


def jaa_osiin(kanavat, sr, kynnys_db=-40, tauko=0.15, min_pituus=0.08):
    """Pilkkoo äänen hiljaisuuskohdista: palauttaa listan osia."""
    v, m = verhokayra(kanavat, sr)
    raja = 32768 * 10 ** (kynnys_db / 20); tauko_n = max(1, int(tauko * sr / m))
    osat, alku, hiljaa = [], None, 0
    for i, x in enumerate(v + [0] * (tauko_n + 1)):
        if x > raja:
            if alku is None: alku = i
            hiljaa = 0
        elif alku is not None:
            hiljaa += 1
            if hiljaa >= tauko_n:
                loppu = i - hiljaa + 1
                if (loppu - alku) * m / sr >= min_pituus:
                    a = max(0, alku * m - int(sr * .01)); b = min(len(kanavat[0]), loppu * m + int(sr * .06))
                    osat.append([k[a:b] for k in kanavat])
                alku, hiljaa = None, 0
    return osat


def hairahdys(kanavat, sr, sisaan=0.005, ulos=0.03):
    n = len(kanavat[0]); a = min(n // 2, int(sr * sisaan)); b = min(n // 2, int(sr * ulos))
    for k in kanavat:
        for i in range(a): k[i] *= i / a
        for i in range(b): k[n - 1 - i] *= i / b
    return kanavat


def normalisoi(kanavat, huippu_db=-1.0):
    h = max(max(abs(v) for v in k) for k in kanavat) or 1
    g = 32767 * 10 ** (huippu_db / 20) / h
    return [[v * g for v in k] for k in kanavat]


def saumaton_looppi(kanavat, sr, risti=1.5):
    """Lopun viimeiset `risti` sekuntia häivytetään alun päälle; tulos on risti s lyhyempi ja looppaa saumatta."""
    n = len(kanavat[0]); r = min(int(sr * risti), n // 3)
    ulos = []
    for k in kanavat:
        k = list(k); alku = k[:r]; loppu = k[n - r:]
        for i in range(r):
            t = i / r; k[i] = alku[i] * math.sin(t * math.pi / 2) + loppu[i] * math.cos(t * math.pi / 2)
        ulos.append(k[:n - r])
    return ulos


def muunna(lahde, wav, mono, sr):
    args = ['afconvert', '-f', 'WAVE', '-d', f'LEI16@{sr}']
    if mono: args += ['-c', '1', '--mix']
    if subprocess.run(args + [lahde, wav], capture_output=True).returncode:
        # afconvert ei osaa "--mix" valmiiksi monolle tiedostolle: yritetään ilman
        subprocess.run([a for a in args if a != '--mix'] + [lahde, wav], check=True, capture_output=True)


def koodaa(wav, m4a, kbps):
    subprocess.run(['afconvert', '-f', 'm4af', '-d', 'aac', '-b', str(kbps * 1000), '-q', '127', wav, m4a],
                   check=True, capture_output=True)


def lahdetiedostot(r):
    kansio = os.path.join(RAW, r['lahde'])
    kaikki = sorted(os.path.relpath(os.path.join(d, f), kansio) for d, _, fs in os.walk(kansio) for f in fs
                    if f.lower().endswith(('.wav', '.mp3', '.aif', '.aiff')) and not f.startswith('._'))
    # Sama ääni usein sekä .wav- että .mp3-muodossa: wav ensin
    nimet = {}
    for f in kaikki:
        p = os.path.splitext(f)[0]
        if p not in nimet or f.lower().endswith('.wav'): nimet[p] = f
    lista = sorted(nimet.values(), key=lambda s: [int(t) if t.isdigit() else t.lower() for t in __import__('re').split(r'(\d+)', s)])
    if 'tiedostot' in r:
        valitut = []
        for kuvio in r['tiedostot']:
            valitut += [f for f in lista if fnmatch.fnmatch(f.lower(), kuvio.lower()) and f not in valitut]
        lista = valitut
    return [os.path.join(kansio, f) for f in lista]


def kasittele(avain, r):
    mono = r.get('mono', True); sr = r.get('sr', 44100); kbps = r.get('kbps', 64 if mono else 96)
    tiedostot = lahdetiedostot(r)
    if not tiedostot: print(f'  {avain}: ei lähdetiedostoja ({r["lahde"]})'); return []
    osat = []
    with tempfile.TemporaryDirectory() as tmp:
        for t in tiedostot:
            w = os.path.join(tmp, 'a.wav'); muunna(t, w, mono, sr)
            ch, _, k = lue_wav(w); k = [list(x) for x in k]
            if 'alku' in r or 'loppu' in r:
                a = int(r.get('alku', 0) * sr); b = int(r['loppu'] * sr) if 'loppu' in r else len(k[0])
                k = [x[a:b] for x in k]
            if r.get('jaa'):
                osat += jaa_osiin(k, sr, r.get('kynnys', -40), r.get('tauko', .15), r.get('min', .08))
            else:
                osat.append(k if r.get('looppi') or r.get('ei_trim') else hiljaisuus_pois(k, sr, r.get('kynnys', -45)))
        osat = osat[r.get('ohita', 0):]
        if r.get('max'): osat = osat[:r['max']]
        tulos = []
        for i, k in enumerate(osat):
            if r.get('pituus'): k = [x[:int(r['pituus'] * sr)] for x in k]
            if r.get('looppi'): k = saumaton_looppi(k, sr, r.get('risti', 1.5))
            else: k = hairahdys(k, sr, .003, r.get('haivytys', .03))
            k = normalisoi(k, r.get('huippu', -1.0))
            w = os.path.join(tmp, 'b.wav'); kirjoita_wav(w, sr, k)
            nimi = f'{r.get("kohde", avain)}-{i + r.get("numero", 1)}.m4a'; koodaa(w, os.path.join(ULOS, nimi), kbps)
            tulos.append((nimi, len(k[0]) / sr))
    return tulos


def paketoi(nimet):
    """Artifaktin assets-blobit eivät hyväksy äänitiedostoja (.m4a), joten jokaisen avaimen variaatiot pakataan
    yhteen JSON-tiedostoon assets/aanet/paketit/<avain>.json = {"<avain>-1": "<base64 m4a>", ...}.
    Nämä ladataan artifaktiin upload_assetilla ja kirjataan tools/peli-blobit.json -karttaan nimellä assets/aanet/<avain>.json."""
    import base64, re
    kansio = os.path.join(ULOS, 'paketit'); os.makedirs(kansio, exist_ok=True)
    ryhmat = {}
    for n in nimet:
        m = re.match(r'^(.+)-(\d+)$', n)
        if m: ryhmat.setdefault(m.group(1), []).append(n)
    for f in os.listdir(kansio):
        if f.endswith('.json') and f[:-5] not in ryhmat: os.remove(os.path.join(kansio, f))
    yht = 0
    for avain, lista in ryhmat.items():
        lista.sort(key=lambda n: int(n.rsplit('-', 1)[1]))
        d = {n: base64.b64encode(open(os.path.join(ULOS, n + '.m4a'), 'rb').read()).decode() for n in lista}
        polku = os.path.join(kansio, avain + '.json')
        with open(polku, 'w') as f: json.dump(d, f, separators=(',', ':'))
        yht += os.path.getsize(polku)
    print(f'Paketit (artifaktiin): {len(ryhmat)} kpl, {yht / 1024 / 1024:.2f} Mt, assets/aanet/paketit/')


def main():
    resepti = json.load(open(RESEPTI))
    avaimet = sys.argv[1:] or [k for k in resepti if not k.startswith('_')]
    os.makedirs(ULOS, exist_ok=True)
    maarat = {}
    for avain in avaimet:
        r = resepti[avain]; kohde = r.get('kohde', avain); alku = r.get('numero', 1)
        # Toinen resepti voi tuottaa saman äänen myöhempiä numeroita ("kohde" + "numero"): niitä ei poisteta
        raja = min([x.get('numero', 1) for k, x in resepti.items() if not k.startswith('_') and k != avain
                    and x.get('kohde', k) == kohde and x.get('numero', 1) > alku] or [10 ** 6])
        for f in os.listdir(ULOS):
            n = f[len(kohde) + 1:-4]
            if f.startswith(kohde + '-') and f.endswith('.m4a') and n.isdigit() and alku <= int(n) < raja: os.remove(os.path.join(ULOS, f))
        t = kasittele(avain, r); maarat[avain] = len(t)
        koko = sum(os.path.getsize(os.path.join(ULOS, n)) for n, _ in t)
        print(f'{avain}: {len(t)} kpl, {koko / 1024:.0f} kt, ' + ', '.join(f'{d:.2f}s' for _, d in t))
    kaikki = sorted(f[:-4] for f in os.listdir(ULOS) if f.endswith('.m4a'))
    json.dump(kaikki, open(os.path.join(ULOS, 'lista.json'), 'w'), indent=0)   # paikallinen kehitys: src/aanet.js lukee tämän
    yht = sum(os.path.getsize(os.path.join(ULOS, f)) for f in os.listdir(ULOS) if f.endswith('.m4a'))
    print(f'Yhteensä assets/aanet: {yht / 1024 / 1024:.2f} Mt')
    paketoi(kaikki)
    print('Käsitellyt:', json.dumps(maarat))


if __name__ == '__main__':
    main()
