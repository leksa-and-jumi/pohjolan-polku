# Elokuvademo (Blender)

Toistettava putki, joka rakentaa pelin malleista ~28 sekunnin elokuvallisen trailerin
Blender 5.2:lla (EEVEE). Kaikki kohtaukset, valot, kamera-ajot, jousiluut ja äänet syntyvät
skripteistä; käsin tehtyä `.blend`-tiedostoa ei ole.

**Renderit ja video menevät kansioon `assets/source/elokuva/`, joka on gitignoroitu.**
Videota ei saa lisätä repoon: repo on julkinen ja äänet ovat lisensoituja (ks. `docs/aanilisenssit.md`).

## Ajo

```sh
B=/Applications/Blender.app/Contents/MacOS/Blender

# 1. Rakenna kohtaukset -> assets/source/elokuva/elokuva.blend (+ tapahtumat.json äänten ajoitukseen), ~20 s
$B -b --python-exit-code 1 -P tools/elokuva/rakenna.py

# 2. Esikatselu: muutama ruutu per kuva pienellä resoluutiolla -> assets/source/elokuva/esikatselu/
$B -b assets/source/elokuva/elokuva.blend --python-exit-code 1 -P tools/elokuva/renderoi.py -- \
   --laatu esikatselu --ruudut 1,36,72 [--kuvat k3_kavely,k5_kasvot]

# 3. Lopullinen: 1920x804 PNG-sarjat -> assets/source/elokuva/ruudut/<kuva>/####.png
#    Jatkettavissa: valmiit ruudut ohitetaan, joten keskeytetyn ajon voi vain käynnistää uudelleen.
nice -n 10 $B -b assets/source/elokuva/elokuva.blend --python-exit-code 1 -P tools/elokuva/renderoi.py -- \
   --laatu lopullinen

# 4. Otsikko (läpinäkyvä PNG) ja kooste: kuvat + otsikko + musiikki/äänet -> MP4 (H.264 + AAC, 1920x1080)
$B -b --python-exit-code 1 -P tools/elokuva/otsikko.py
$B -b --python-exit-code 1 -P tools/elokuva/koosta.py
#    -> assets/source/elokuva/pohjolan-polku-demo.mp4
```

### Ääniraita v2 (trailer-musiikki ja -efektit)

`koosta.py` tekee demon pelin äänillä. Trailerin oma ääniraita tehdään erikseen ja liitetään valmiiseen videoon:

```sh
PY=/Applications/Blender.app/Contents/Resources/5.2/python/bin/python3.13   # Blenderin Python (numpy mukana)
# 5. Ääniraita: Envaton trailer-musiikki ja -efektit leikattuna kuviin, miksaus, -14 LUFS, true peak <= -1 dBTP
$PY tools/elokuva/aaniraita.py            # -> assets/source/elokuva/aaniraita-v2.wav (+ mittausraportti)
# 6. Uusi ääni valmiiseen videoon (kuva sama, koodataan uudelleen lähes häviöttömästi)
$B -b --python-exit-code 1 -P tools/elokuva/liita_aani.py   # -> assets/source/elokuva/pohjolan-polku-traileri-v2.mp4
$PY tools/elokuva/aaniraita.py --mittaa assets/source/elokuva/pohjolan-polku-traileri-v2.mp4
```

Lähteet: `assets/source/aanet/raw/` (gitignoroitu, worktreessa haetaan päächeckoutista; lisenssit
`docs/aanilisenssit.md`, osio Traileri). Ajat tulevat `tapahtumat.json`:sta, joten jos kuvien pituudet muuttuvat,
ääniraita seuraa. Kaari ja miksausratkaisut on kuvattu `aaniraita.py`:n alussa.

Äänet luetaan pelin gitignoroidusta kansiosta `assets/aanet/` (worktreessa haetaan päächeckoutista,
tai aseta `POHJOLA_AANET=/polku/assets/aanet`). ffmpegiä ei tarvita: Blender koodaa videon itse.

Kontaktiarkki esikatselujen vertailuun:
`$B -b -P tools/elokuva/kontaktiarkki.py -- arkki.png 3 kuva1.png kuva2.png ...`

### Päävalikon taustavideo ja juliste

```sh
$B -b --factory-startup --python-exit-code 1 -P tools/elokuva/valikkovideo.py
#    -> assets/video/valikko.mp4 (1280x536, H.264, ei ääntä, ~12 s silmukka, ~2,6 Mt; gitignoroitu)
#    -> assets/kuvat/valikko-juliste.jpg (videon ensimmäinen ruutu 1920x804, ~170 kt; repossa)
```

Leike: vuono (k1) → polku (k2) → viikinki metsässä (k3) → sudet sumussa (k4) → takaisin vuonoon, kuvien välillä
ja silmukan saumassa 1/3 s ristihäivytys. Peli (`src/valikko.js`) näyttää julisteen, jos videota ei ole.

## Tiedostot

| tiedosto | sisältö |
|---|---|
| `yhteiset.py` | polut, mitat (24 fps, 1920x804 = 2.39:1), glb-tuonti, apufunktiot |
| `maasto.py` | vuono, polku, vuoret (proseduraalinen korkeusfunktio), maaston ja veden materiaalit, taivas, aurinko, korkeussumu |
| `sironta.py` | Geometry Nodes -sironta pelin malleista (kuuset, koivut, kivet, kannot, pensaat, ruoho, sora); kameran kartio, LOD, vapaa näkökäytävä |
| `hahmot.py` | klippien sekoitus, juurenliike, jousiluut (portattu `src/jousiluut.js`:stä) ja leipominen avainruuduiksi, silmien katse ja muotoavaimet |
| `esineet.py` | kirves (pelin kirves on koodilla piirretty, joten mallinnettu tässä), kiinnitys käteen, leijuvat hiukkaset |
| `jalki.py` | compositor: bloom, lift/gain-sävytys (kylmät varjot, lämmin valo), linssin dispersio, vinjetti, filmirae |
| `kuvat.py` | kahdeksan kuvaa (kamera, valo, sumu, hahmot, tapahtumien ruudut äänille) |
| `rakenna.py`, `renderoi.py`, `otsikko.py`, `koosta.py` | ajoskriptit (yllä) |
| `aaniraita.py`, `liita_aani.py` | trailerin ääniraita v2 ja sen liittäminen videoon |

## Kuvat

| # | kuva | pituus | sisältö |
|---|---|---|---|
| 1 | `k1_ilma` | 5.0 s | ilmakuva vuonon yllä kohti nousevaa aurinkoa, korppi lentää kameran ohi |
| 2 | `k2_saappaat` | 3.0 s | matala kuva polulta, saappaat astuvat kuvaan, viitta ja kirves |
| 3 | `k3_kavely` | 4.0 s | viikinki kävelee vastavalossa kohti kameraa, kamera peruuttaa |
| 4 | `k4_sudet` | 3.5 s | susilauma sumussa valokeilojen läpi, hehkuvat silmät |
| 5 | `k5_kasvot` | 3.0 s | lähikuva: räpäytys, katse ylös, taisteluasento |
| 6 | `k6_karjaisu` | 2.0 s | vuoripeikko karjaisee, kamera tärisee |
| 7 | `k7_isku` | 1.5 s | kirvesisku kohti kameraa, liike-epäterävyys, leikkaus mustaan |
| 8 | `k8_loppu` | 6.0 s | viikinki kalliolla vuonon yllä, otsikko "POHJOLAN POLKU", häivytys |

Säädöt kannattaa tehdä `kuvat.py`:n kuvafunktioihin ja tarkistaa esikatselulla ennen lopullista renderöintiä
(M4: noin 15–25 s / ruutu täydellä laadulla, koko video noin 2 h 45 min).
