# Pohjolan polku – 3D-putki: yksi malli kerrallaan

*Laadittu 15.12.2026 haaralla `tehtava/3d-putki`. Tämä ohje rakentuu suunnitelman [`3d-assettisuunnitelma.md`](3d-assettisuunnitelma.md) päälle. Taustat (budjetit, r128, adapteri, top-10) ovat siellä. Tässä on käytännön resepti.*

Merkinnät: **[varmistettu]** = tarkistettu verkosta joulukuussa 2026. **[epävarma]** = tarkista ensimmäisellä mallilla.

---

## 1. Valittu putki: Meshy + Blender + gltf-transform

```
konseptikuva → Meshy: kuva→3D (T2.5 + N1) → Meshy: rigaus + animaatiot (yksi GLB)
   → assets/source/<id>/ → siivoa.py (Blender) → optimoi.mjs → assets/staging/<id>/<id>.glb
   → tarkista.mjs → Mallistudio (Leo katsoo) → hyvaksy.mjs → assets/models/<id>.glb
```

Leo arveli oikein: **Meshy on paras tähän peliin.** Tripo jää varalle.

### Kolme tärkeintä perustelua

1. **Animaatioita on moninkertaisesti enemmän.** Meshyn kirjastossa on noin 677 ihmishahmon ja noin 127 nelijalkaisen klippiä, esimerkiksi `Charged_Axe_Chop`, `Heavy_Hammer_Swing`, `Archery_Shot`, `Block1` ja `Hit_Reaction`. Kävelystä ja juoksusta on myös "inplace"-versiot. Tripon uudessa rigissä (v3.0) on vain 11 ihmishahmon esiasetusta (idle, walk, run, jump, slash, shoot…) ja nelijalkaisille vain `walk`. **[varmistettu]** ([Meshy-kirjasto](https://docs.meshy.ai/api/animation-library), [Tripo retarget](https://developers.tripo3d.com/en/docs/animations-retarget))
2. **Kaikki klipit tulevat yhteen GLB:hen, ja luut ovat Mixamo-nimisiä.** Yksi Meshyn animaatiopyyntö ottaa enintään 10 klippiä ja palauttaa *yhden* GLB:n, jossa jokainen klippi on omana animaationaan. Rigauksen luurankopohja on API v2:ssa oletuksena `mixamo` (metreinä). Silloin luukartta on tuttu ja Mixamon klipit käyvät myöhemmin samaan rankoon. Tripo antaa enintään 5 klippiä per pyyntö, ja sen tiedostot vanhenevat 7 päivässä. **[varmistettu]** ([Meshy Animation API](https://docs.meshy.ai/api/v2/animation.md), [Meshy Rigging API](https://docs.meshy.ai/api/v2/rigging.md))
3. **Low-poly suoraan budjettiin ja peliin sopiva lisenssi.** Meshy suosittelee itse "pelihahmolle, joka rigataan ja animoidaan" yhdistelmää **Meshy T2.5** (Smart Topology, siisti kolmioverkko, `target_polycount` 100–30 000) + **Meshy N1** (tyylitelty väritekstuuri, vähän saumoja). Viikingin 15 000 kolmion budjetti asetetaan suoraan. Rigaus ja kirjaston animaatiot maksavat web-sovelluksessa 0 krediittiä. Maksullisissa tasoissa mallit ovat yksityisiä ja kaupalliseen käyttöön sopivia. Ilmaistasokin on CC BY 4.0 (Tripon ilmaistaso ei salli kaupallista käyttöä). **[varmistettu]** ([Meshy Models](https://docs.meshy.ai/api/v2/models.md), [web-sovelluksen hinnat](https://docs.meshy.ai/en/webapp/pricing))

### Vertailu samoilla kriteereillä

| Kriteeri | Meshy | Tripo |
|---|---|---|
| Rigaus | Ihmishahmo (`biped`) ja nelijalkainen (`quadruped`). Pituus metreinä (`height_meters`). Luurankopohjat: mixamo (oletus), meshyrig, UE5, Unity, Rigify ym. Sormet valinnaisia. | Ihmishahmo, nelijalkainen, kuusi- ja kahdeksanjalkainen, matelija, vesieläin. Mixamo-yhteensopiva FBX. |
| Animaatiot, ihmishahmo | ~677 klippiä: kävely/juoksu, taistelu, aseet, torjunta, kuolemat, hypyt, kiipeily, uinti. Lisäksi Text to Motion ja Video to Motion. | Rig v3.0: 11 esiasetusta. Vanhassa v1.0-rigissä 90+, mutta ne eivät toimi uudella rigillä. |
| Animaatiot, nelijalkainen | ~127 klippiä (susi: idle, idle_fight, walk/run_fight, jump, dead; lisäksi koira, kettu, hevonen, leopardi…). **API:ssa.** Web-sovelluksen ohje sanoo vielä, että nelijalkaisille tulee vain kävely. **[epävarma web-sovelluksen osalta]** | `quadruped:walk` |
| Monta klippiä yhdessä GLB:ssä | Kyllä: API `action_ids` (1–10) ja web-sovelluksessa lataus "All Added". | Enintään 5 per pyyntö. |
| Vientimuodot | GLB, FBX, USDZ (+ OBJ, STL, 3MF, BLEND malleille) | GLB, FBX (+ OBJ, USD, STL, 3MF) |
| Low-poly | T2.5 (`target_polycount`) tai Meshy 7.5 + "Add Low-Poly" (+10 kr, normaalikartta, ei väriä). Vanha erillinen "lowpoly"-tila poistui 30.10.2026. | Smart Mesh P1.0 |
| API | v2, krediitit: kuva→3D (T2.5+N1) 15, rigaus 5, animaatio 3 per klippi. Vaatii Pro-tason. | Kyllä, base `openapi.tripo3d.com/v3` |
| Lisenssi | Ilmainen: CC BY 4.0 (maininta "Made with Meshy"). Maksullinen: yksityinen, kaupallinen. | Ilmainen: ei kaupallista käyttöä. Pro: kaupallinen. |
| Hinta (12/2026) | Starter noin 10 $/kk (250 kr, 20 latausta, 500+ animaatiota, ei API:a). Pro noin 20 $/kk (1 000 kr, rajaton lataus, API). Hinnat näkyvät sivulla paikallisessa valuutassa. | Pro noin 20 $/kk (3 000 kr) |

**Blender** on mukana joka tapauksessa: koko, origo, karsinta, klippien nimet ja vienti (`tools/putki/siivoa.py`).

---

## 2. Pääsääntö: yksi malli kerrallaan

- Mallit tehdään **aina yksi kerrallaan**. Ensimmäinen on **pelaajan viikinki** (`viikinki`).
- Yksi malli kulkee koko ketjun läpi. Leo katsoo sen Mallistudiossa ja hyväksyy sen. **Vasta sitten** aloitetaan seuraava.
- Mitään ei generoida massana. Ei "teen kaikki viholliset kerralla".
- Manifestissa (`assets/manifest.json`) on vain se malli, jota tehdään nyt, ja jo valmiit mallit. Seuraava lisätään vasta, kun edellinen on `hyvaksytty`.

Mallin tila manifestissa:

```
suunnitteilla  →  staging  →  hyvaksytty
(ei tiedostoa)    (assets/staging/<id>/<id>.glb,   (assets/models/<id>.glb,
                   Leo katsoo studiossa)             peli käyttää tätä)
```

---

## 3. Kuka tekee mitä

| Vaihe | Leo | Claude Code |
|---|---|---|
| 1. Konseptikuva ja tyyli | Tekee tai valitsee kuvan. Päättää, näyttääkö se oikealta. | Kirjoittaa kehotteen ja tyyliohjeen. |
| 2. Generointi Meshyssä | Valitsee parhaan yrityksen Mallistudiossa. | Ajaa `meshy.mjs`:n Meshyn API:lla (paras malli ja asetukset), yksi malli kerrallaan. |
| 3. Rigaus ja animaatiot | Katsoo klipit Mallistudiossa ja sanoo, jos jokin pitää vaihtaa. | Valitsee klipit (`klipit.json`) ja ajaa rigauksen ja animaatiot API:lla. |
| 4. Lataus `assets/source/` | – | `meshy.mjs` lataa tiedostot automaattisesti. |
| 5. Siivous (Blender) | – | Ajaa `siivoa.py`. |
| 6. Optimointi | – | Ajaa `optimoi.mjs`. |
| 7. Tarkistus | – | Ajaa `tarkista.mjs`. Korjaa punaiset kohdat. |
| 8. Katselu Mallistudiossa | **Avaa studion linkistä ja katsoo mallin ja klipit.** Painaa "✅ Hyväksy peliin" tai "🔧 Pyydä korjausta" ja kirjoittaa, mitä korjataan. | Julkaisee studion uudella mallilla ja antaa linkin. Lukee päätöksen studion tallennuksesta (`arviot/<id>`). Korjaa palautteen mukaan. |
| 9. Hyväksyntä | Painaa hyväksy-nappia (tai sanoo chatissa "hyväksyn"). | Ajaa `hyvaksy.mjs <id> --kylla` ja tekee commitin. |

**Leon ei tarvitse ajaa yhtään terminaalikomentoa.** Kaikki tämän dokumentin komennot ajaa Claude Code.
| Tilit, maksut, API-avain | – (aikuinen hoitaa: Jaakko) | Ei koskaan luo tilejä, syötä avaimia tai käytä krediittejä ilman lupaa. |

---

## 4. Kustannusarvio

| Kohde | Hinta |
|---|---|
| Meshy Starter (web-sovellus, ei API:a) | noin 10 $/kk. 250 krediittiä ja 20 latausta kuussa riittävät viikingille ja muutamalle seuraavalle mallille. |
| Meshy Pro (jos Claude Code ajaa API:a) | noin 20 $/kk, 1 000 krediittiä. Joulukuun 2026 kampanja: vuosihinnasta −50 % ensimmäisenä vuonna. |
| Blender, gltf-transform, Node | ilmaisia |

**Yksi hahmo krediitteinä (API-hinnoilla):** kuva→3D 15 + rigaus 5 + 10 klippiä × 3 = **50 krediittiä**. Kolmella generointiyrityksellä noin 80. Web-sovelluksessa rigaus ja kirjaston klipit ovat 0 krediittiä, joten hahmo maksaa lähinnä generointiyritykset.

**Koko projekti:** noin 45–55 mallia. Suurin osa (aseet, puut, kivet, esineet) ilman rigausta noin 15–45 krediittiä per malli yrityksineen. Arvio yhteensä 2 000–3 500 krediittiä. Pro-tasolla 2–4 kuukautta, kun tehdään yksi malli kerrallaan.

Ilmaistaso ei riitä: sillä voi ladata vain Meshy 6 Lite -malleja (10/kk), ja animaatioita on 20. **[varmistettu, meshy.ai/pricing 15.12.2026]**

---

## 5. Ennen ensimmäistä mallia (kerran)

### 5.1 Meshy-tili (Jaakko)
1. Aikuinen luo tilin osoitteessa meshy.ai ja valitsee **Starter** (tai **Pro**, jos Claude Code saa ajaa API:a).
2. Jos Pro: luo API-avain osoitteessa meshy.ai/developers/keys. Aseta se vain omaan päätteeseen, ei mihinkään tiedostoon repossa:
   ```
   # ~/.zshrc tai ~/.zprofile (Jaakon kone, EI repoon)
   export MESHY_API_KEY="msy_..."
   ```
3. Tallenna lisenssitieto manifestiin, kun ensimmäinen malli on valmis (esim. `"Meshy Starter: yksityinen, kaupallinen käyttö"`).

### 5.2 Blender 5.2 LTS (macOS)
**Blender 5.2.6 LTS on jo asennettu** Jaakon koneelle: `/Applications/Blender.app`. Symlinkkiä tai PATH-muutosta ei tarvita.

- Komento on `/Applications/Blender.app/Contents/MacOS/Blender`. `blender`-komentoa ei ole PATHissa, joten tämän dokumentin `blender ...` tarkoittaa tuota koko polkua.
- Node-skriptit löytävät Blenderin itse (`etsiBlender()` tiedostossa `tools/putki/yhteiset.mjs`). Järjestys: ympäristömuuttuja `BLENDER` → `blender` PATHista → `/Applications/Blender.app/Contents/MacOS/Blender`.
- Toinen Blender-versio testeihin: `BLENDER=/polku/Blender npm run testaa`.
- Jos Blender asennetaan joskus uudelleen: lataa **5.2 LTS** osoitteesta https://www.blender.org/download/lts/ ja vedä Blender.app Ohjelmat-kansioon. Homebrew asentaa uusimman version, joka ei välttämättä ole LTS.

### 5.3 Node-työkalut
```
cd tools
npm install          # asentaa gltf-transformin, meshoptimizerin, dracon ja sharpin
npm run testaa       # putken testit (myös siivoa.py oikealla Blenderillä), kaikkien pitää olla "ok"
```

---

## 6. Putki askel askeleelta (esimerkkinä viikinki)

### Vaihe 1: Konseptikuva ja tyyliohje

**Tärkeät säännöt kuvalle:**
- Koko hahmo edestä, **A-asento** (kädet noin 45° alaspäin, irti vartalosta), jalat hieman erillään.
- Tasainen, vaalea tausta. Ei varjoja lattialla, ei tekstiä.
- **Ei aseita, ei kilpeä, ei kypärää, ei viittaa.** Peli kiinnittää kirveen, miekan, vasaran, jousen, kilven ja soihdun käsiin erikseen (`wrR`, `wrL`). Kypärät ja panssaritasot ovat omia osiaan (suunnitelman kohta 5.5). Viitta ja pitkät liehuvat hiukset rigataan huonosti.
- Kädet auki ja tyhjinä. Sormien ei tarvitse olla erillään (sormiluita ei käytetä).

**Yhteinen tyylikuvaus** (kaikkiin malleihin samana, englanniksi, koska kuvageneraattorit ymmärtävät sen parhaiten):
```
Stylized low-poly 3D game asset, Valheim-inspired Nordic style, hand-painted look,
muted earthy palette (moss green, bark brown, wool beige, iron grey, rust red),
soft even studio lighting, no harsh shadows, clean readable silhouette,
plain light grey background, no text, no watermark.
```

**Pelin nykyiset värit** (makeViking), jotta uusi malli näyttää samalta pelaajalta: iho `#d39b76`, tunika `#b8a688`, nahka `#4e3420`, turkis `#8a7558`, housut `#45503d`, saappaat `#2d2118`, parta `#b0602a`.

**Viikingin kehotepohja:**
```
Full body character sheet, front view, A-pose (arms 45 degrees down, away from the body),
legs slightly apart, neutral face, standing straight.
A sturdy Norse viking man, about 1.8 m tall, thick braided red-orange beard, short
red-orange hair, no helmet. Beige wool tunic to mid-thigh, brown leather belt with an
iron buckle, grey-brown fur collar over the shoulders, dark green trousers, leather
wraps on the shins, simple dark brown leather boots, leather bracers on the forearms.
Empty open hands. No weapons, no shield, no helmet, no cape.
+ [yhteinen tyylikuvaus]
Avoid: weapons, shield, cape, long loose hair, flowing cloth, extra fingers or limbs,
background objects, photorealism.
```

Kuvan voi tehdä Meshyn omalla Text to Image -työkalulla tai millä tahansa kuvageneraattorilla. Tallenna valittu kuva: `assets/source/viikinki/konsepti.png`. Leo päättää, onko kuva oikea. Tee uusi kuva ennemmin kuin korjaat huonoa 3D-mallia.

### Vaihe 2: Generointi Meshyssä

**Web-sovelluksessa** (Image to 3D). Asetusten nimet voivat näkyä hieman eri tavalla **[epävarma]**:

| Asetus | Arvo | Miksi |
|---|---|---|
| Kuva | `konsepti.png` | – |
| Malli (AI model) | **Meshy T2.5** (Smart Topology) | Siisti low-poly suoraan budjettiin |
| Kolmioita (Target polycount) | **15 000** (viikinki, manifestin budjetti) | Taulukko 4.2: 10 000–15 000 |
| Tekstuuri (Texture model) | **Meshy N1** | Tyylitelty väri, 2K, vähän saumoja |
| Asento (Pose) | **A-Pose** | Rigaus onnistuu parhaiten |
| Muodot | GLB | – |

Tee 2–4 yritystä samasta kuvasta. Leo valitsee parhaan Meshyn katselimessa. Katso erityisesti kasvot, kädet ja jalkojen väli.

*Vaihtoehto:* Meshy 7.5 + "Add Low-Poly" antaa tarkemman pinnan normaalikarttana, mutta low-poly-malli tulee ilman väriä ja pitää teksturoida erikseen (Retexture). Käytä sitä vain, jos T2.5:n tulos on liian karkea.

**API:lla** (Pro-taso ja avain ympäristömuuttujassa). Claude Code ajaa:
```
cd tools
node putki/meshy.mjs --id viikinki --kuva ../assets/source/viikinki/konsepti.png --kuivaharjoitus
# näyttää pyynnöt ja krediittiarvion. Kun Leo ja Jaakko sanovat "aja":
node putki/meshy.mjs --id viikinki --kuva ../assets/source/viikinki/konsepti.png
```
Skripti tekee: kuva→3D (`meshy-t2.5` + `meshy-n1`, `pose_mode: a-pose`) → rigaus (`biped`, `skeleton_template: mixamo`, `height_meters: 1.8`) → animaatiot (erän 1 klipit) → lataa tiedostot kansioon `assets/source/viikinki/`. Ilman avainta skripti tekee aina vain kuivaharjoituksen.

**Laatuasetukset ja monikuva** (oletukset ovat yllä olevat, joten viikingin ajo ei muutu). Skripti tarkistaa yhdistelmät ennen kuin mitään lähetetään ja antaa selvän virheen. **[varmistettu, docs.meshy.ai/api/v2 15.12.2026]**

| Lippu | Meshyn kenttä | Huomiot |
|---|---|---|
| `--kuva a.png` | `image_url` → `POST /image-to-3d` | Yksi kuva, kuten ennen. |
| `--kuvat a.png,b.png,c.png` | `image_urls` → `POST /multi-image-to-3d` | 1–4 kuvaa samasta kohteesta. **Ensimmäinen on etukuva**, ja malli katsoo sen suuntaan (+Z). Vain `meshy-7.5`, `meshy-7.1`, `meshy-6`, `meshy-6-lite` tai `latest`, ei Smart Topologyä. |
| `--malli3d M` | `ai_model` | Oletus `meshy-t2.5` (yksi kuva) tai `meshy-7.5` (monikuva). Myös `meshy-t2`, `meshy-t3-preview`, `latest`. |
| `--geometria standard\|2k\|4k` | `geometry_resolution` | Ultra-geometria, +5 krediittiä. Vain 7.5/7.1 (monikuvassa `4k` vain 7.5). `4k`-verkko voi olla jopa 10 miljoonaa tahkoa, joten käytä `--remesh`. |
| `--tekstuurimalli meshy-n1\|meshy-7` | `texture_model` | N1 = tyylitelty 2K-väri. Meshy 7 = PBR, tekstikehote, jopa 8K. Ei muuta hintaa. |
| `--pbr` | `enable_pbr: true` | Metallic-, roughness- ja normaalikartat. Vain `meshy-7`. |
| `--tekstuurikoko 2k\|4k\|8k` | `texture_resolution` | 4k ja 8k vain `meshy-7`. 8K +5 krediittiä. Peli pienentää tekstuurit budjettiin (optimoi.mjs). |
| `--remesh` + `--kolmiot N` | `should_remesh: true`, `target_polycount`, `topology` | Vakiomalleille (7.5 ym.), 100–300 000. Smart Topology tekee kolmiomäärän itse (`--kolmiot` 100–30 000). |
| `--topologia triangle\|quad` | `topology` | Oletus triangle. **Quad estää rigauksen**, joten rigattaville se on kielletty. |
| `--ei-asentoa` | ei `pose_mode`:a | Ihmishahmo saa muuten `a-pose`. Nelijalkaisille ja esineille (luukartta `nelijalkainen` tai `ei`) `pose_mode`:a ei lähetetä koskaan. |
| `--korkeus M` | `height_meters` | Ihmishahmolle aina (oletus 1,8). Nelijalkaiselle vain, jos lippu annetaan (siivoa.py skaalaa joka tapauksessa). |

Rigattava vakiomalli ilman `--remesh`-lippua hylätään: Meshyn rigaus ottaa enintään 380 000 kolmiota, ja 7.5-malli ilman remeshiä on usein suurempi.

**Krediittiarvio** tulostuu aina ennen ajoa ([API-hinnat](https://docs.meshy.ai/api/pricing.md)): 3D-generointi on sama yhdellä ja monella kuvalla. `meshy-7.5`/`7.1`/`6`: 20 ilman tekstuuria, 30 tekstuurin kanssa (2K ja 4K), 35 (8K). `meshy-t2.5`/`t2`/`6-lite`: 5 / 15 / 15 / 20. Ultra-geometria +5. PBR, tekstuurimalli ja generoinnin sisäinen remesh eivät maksa lisää. Rigaus 5, animaatio 3 per klippi.

### Vaihe 3: Rigaus ja animaatiot

**Web-sovelluksessa:** Animate → valitse malli → **Rig** (ihmishahmo, pituus 1,8 m). Library-välilehdeltä **Add** jokaiselle alla olevan taulukon erän 1 klipille. Lataa: **Download → GLB → Animation: All Added → Skeleton: Mixamo**.

**Pituus 1,8 m:** silloin lantio on noin 0,95 m korkeudella kuten nyt (`hipH: .95`). Nykyinen palloviikinki on hiusten latvaan noin 1,95 m, koska pää on iso.

**Viikingin klipit** (sama lista on koneluettavana tiedostossa `tools/putki/klipit.json`):

| Pelin nimi | Pelin koodissa | Meshy-klippi (action_id) | Toisto | Erä |
|---|---|---|---|---|
| `idle` | seisoo (walkPose, amp 0) | Idle (0) | jatkuva | 1 |
| `walk` | walkPose, run=false | walking_2_inplace (692) | jatkuva | 1 |
| `run` | walkPose, run=true | run_fast_2_inplace (658) | jatkuva | 1 |
| `jump` | `P.vy=7.5` | Regular_Jump (466) | kerran | 1 |
| `chop` | `startAct(CHOP,…,'chop')` | Charged_Axe_Chop (237) | kerran | 1 |
| `mine` | `startAct(MINE,…,'rock')` | Heavy_Hammer_Swing (128) | kerran | 1 |
| `slash` | `startAct(SLASH,…,'slash')` | Right_Hand_Sword_Slash (219) | kerran | 1 |
| `block` | `P.block` | Block1 (138) | pidä | 1 |
| `bow` | `P.drawing` | Archery_Shot (224) | kerran / pidä | 1 |
| `hurt` | osuma | Hit_Reaction (178) | kerran | 1 |
| `punch` | `startAct(PUNCH,…,'punch')` | Right_Jab_from_Guard (192) | kerran | 2 |
| `death` | varalla (peli käyttää ragdollia `mkRag`) | Dead (8) | kerran | 2 |
| `tap` | `startAct(TAP,…,'tap')` | – jää pose-järjestelmälle | – | – |

- Erä 1 on täsmälleen 10 klippiä, eli yksi Meshy-pyyntö ja yksi GLB.
- Leo saa vaihtaa klipin, jos esikatselu näyttää paremmalta. Vaihda silloin `meshy_id` ja `meshy_avain` tiedostoon `klipit.json`.
- Kävelyssä ja juoksussa käytetään `inplace`-versioita, koska peli liikuttaa hahmoa itse. Jos valittu klippi liikkuu eteenpäin, siivoa se lipulla `--paikallaan`.
- Erä 2 tehdään vasta, kun erä 1 toimii pelissä. Se tuodaan samaan malliin `siivoa.py`:n lipulla `--lisaklipit`.

### Vaihe 4: Lataus `assets/source/`-kansioon

```
assets/source/viikinki/
  konsepti.png                  konseptikuva
  meshy-animaatiot-era1.glb     Meshyn GLB: malli + luut + erän 1 klipit (tämä siivotaan)
  meshy-animaatiot-era2.glb     (myöhemmin) erän 2 klipit
  meshy-malli.glb, meshy-rig.glb   (API:lla) välivaiheet
  meshy-tiedot.json             (API:lla) tehtävien id:t ja krediitit, ei avainta
  viikinki-siivottu.glb         siivoa.py:n tulos
  viikinki.blend                (valinnainen) Leolle katsottavaksi
```

`assets/source/` on `.gitignore`-tiedostossa. Raakatiedostot eivät mene gittiin eivätkä julkaisuun. Lataa tiedostot heti, koska Meshyn latauslinkit vanhenevat.

### Vaihe 5: Siivous (Blender)

Repon juuresta:
```
/Applications/Blender.app/Contents/MacOS/Blender -b --python-exit-code 1 -P tools/putki/siivoa.py -- \
  --sisaan assets/source/viikinki/meshy-animaatiot-era1.glb \
  --ulos   assets/source/viikinki/viikinki-siivottu.glb \
  --id viikinki --korkeus 1.8 --kolmiot 15000 --kaanna auto
```

Skripti:
1. tuo GLB:n (tai FBX:n)
2. poistaa kamerat, valot, tyhjät verkot ja irralliset tyhjät objektit (`socket_*`-nimiset säilyvät)
3. tarkistaa katsesuunnan varpaista. Pelissä viikinki katsoo **+Z-suuntaan** (`makeViking`: nenä ja silmät z > 0, `P.ry = atan2(mx, mz)`), eli Blenderissä −Y-suuntaan. `--kaanna auto` kääntää tarvittaessa 90°:n välein.
4. skaalaa pituuden 1,8 metriin lepoasennossa. Mitataan vain vietävät verkot evaluoituna (skinnaus mukana) maailmakoordinaateissa. glTF-tuojan luunmuoto (`Icosphere` piilokokoelmassa `glTF_not_exported`) ei kuulu malliin, ja se poistetaan.
5. siirtää origon jalkoihin (alin kohta y = 0, keskellä x = z = 0). Kääntö, skaala ja siirto leivotaan luihin, verkkoon ja lantion sijaintiavaimiin, joten GLB:n `Armature`-juuren muunnos on identiteetti. Lopuksi skripti mittaa uudelleen ja pysähtyy virheeseen, jos korkeus heittää yli 1 % tai alin kohta yli 1 cm.
6. karsii kolmiot budjettiin (Decimate/Collapse ennen Armature-modifieria, luupainot säilyvät)
7. nimeää klipit pelin nimille (`klipit.json`) ja laittaa jokaisen omalle NLA-raidalleen
8. vie GLB:n (Y ylös, ei pakkausta)

Lisäliput: `--paikallaan` (poistaa vaakaliikkeen lantioluusta), `--lisaklipit a.glb,b.glb` (tuo toisten tiedostojen klipit samaan rankoon), `--tallenna-blend assets/source/viikinki/viikinki.blend`.

- `--korkeus M` on **kokonaiskorkeus**: alimmasta kohdasta ylimpään (sudella korvien kärkiin, ei säkään).
- `--pituus M` skaalaa korkeuden sijaan **pisimmän vaakamitan** mukaan (bounding boxin pisin vaakamitta, sudella kuonosta hännänpäähän). Ei yhdessä `--korkeus`-lipun kanssa.
- `--leikkaa-pohja M` poistaa kaiken alimman kohdan + M metrin alapuolelta tasoleikkauksella (bisect + poisto), täyttää leikkauksen reiän ja siirtää origon uuteen pohjaan. M on lopullisen mittakaavan metrejä (`--korkeus`-lipun kanssa tarkka, `--pituus`-lipun kanssa likimääräinen).
- `--leikkaa-pohja auto` etsii mallin alimmasta 8 %:sta vaakasuoran levyn, joka on vähintään 1,5 kertaa leveämpi kuin sen yläpuolella oleva osa (vaakaleikkauksen leveys lasketaan särmistä 0,2 %:n välein). Löytyessään leikataan levyn yläpinnan kohdalta. Jos levyä ei ole, mitään ei leikata. Päätös ja perustelu tulostuvat (`Jalusta (auto): …`) ja raportin kenttään `leikkaus`.
- `--kaanna auto` toimii myös nelijalkaisilla: jos luurangossa on `tail`- ja `head`-luut, suunta lasketaan hännän tyvestä päähän. Muuten käytetään varpaita. Viimeinen vaihtoehto on juuriluusta päähän, jos ero on selvästi vaakasuora.

Lopussa tulostuu rivi `[siivoa] RAPORTTI {...}`: korkeus, skaala, kolmiot ennen ja jälkeen, luut ja klipit.

### Vaihe 6: Optimointi

```
cd tools
node putki/optimoi.mjs --id viikinki --lahde "Meshy T2.5 + N1, rig mixamo, 10 klippiä" --lisenssi "Meshy Starter: yksityinen, kaupallinen"
```
- Lukee `assets/source/viikinki/viikinki-siivottu.glb` ja kirjoittaa `assets/staging/viikinki/viikinki.glb`.
- Pienentää tekstuurit manifestin budjettiin (viikinki 1024²). Ei koskaan suurenna.
- Poistaa turhat tiedot ja animaatioiden turhat avainkehykset (häviötön).
- Pakkaus: `--pakkaus ei` (oletus) | `meshopt` | `draco`. **Pidä `ei`, kunnes on testattu, että pelin r128 purkaa meshoptin ilman ES-moduuleja** (toinen agentti testaa). Meshopt pakkaa myös animaatiot, joten se on paras, kun se toimii.
- Päivittää manifestiin `tila: "staging"` ja `tiedosto`.

### Vaihe 7: Tarkistus

```
node putki/tarkista.mjs --id viikinki
```
Näyttää kolmiot, tiedostokoon, tekstuurien koot, luut, klipit, mitat ja luukartan kattavuuden (13 pivottia). Lopuksi **VIHREÄ** tai **PUNAINEN**:
- Punainen: kolmiot, tiedostokoko tai tekstuuri yli budjetin, tai luukartasta puuttuu pivotteja.
- Keltaiset varoitukset: puuttuvat klipit, origo ei jaloissa, outo pituus, katse ei +Z-suuntaan, pakkaus.

Mitat lasketaan niin kuin three.js piirtää mallin lepoasennossa. Skinnatuille verkoille: luun maailmamatriisi × inverseBindMatrix × kärki painoilla. Verkkosolmun omaa muunnosta ei käytetä (glTF-määrittely). KHR_mesh_quantization toimii, koska dekvantisointi on IBM:issä tai solmussa. Katse lasketaan varvasluista (`katse 0°` = +Z).

Punainen korjataan ennen kuin Leo katsoo mallin. `--json` antaa saman raportin koneluettavana.

**Ensimmäisellä mallilla erikseen:** katso luulista ja korjaa `tools/putki/luukartat.json`, jos Meshyn nimet poikkeavat Mixamon nimistä. Merkitse sitten `"tarkistettu": true`.

### Vaihe 8: Katselu Mallistudiossa

Mallistudio on selaimessa toimiva katselin (`tools/mallistudio/`, toinen agentti tekee sen, ohje on siellä). Se lukee:
- `assets/manifest.json` (mallit ja tilat)
- `assets/staging/<id>/<id>.glb` (ehdokas)
- `tools/putki/luukartat.json` (pivotit)
- `tools/putki/klipit.json` (klippien nimet)

Leo katsoo:
- Näyttääkö viikinki oikealta pelin valossa? Ovatko värit pelin väriset?
- Kasvot, kädet ja jalat: ei sotkua, reikiä tai ylimääräisiä paloja?
- Jokainen klippi: toistuuko se siististi? Liikkuuko hahmo paikallaan kävelyssä ja juoksussa?
- Pysyvätkö jalat maassa (origo jaloissa)? Katsooko hahmo eteenpäin?
- Ovatko mittasuhteet sopivat pelin muihin hahmoihin?

Jos jotain pitää korjata, palataan siihen vaiheeseen (yleensä 1, 2 tai 5). **Seuraavaa mallia ei aloiteta.**

### Vaihe 9: Hyväksyntä ja siirto peliin

Vasta kun Leo sanoo "hyväksyn":
```
cd tools
node putki/hyvaksy.mjs viikinki --kylla
cd ..
git add assets/models/viikinki.glb assets/manifest.json
git commit -m "Viikinki hyväksytty"
```
- Kopioi `assets/staging/viikinki/viikinki.glb` → `assets/models/viikinki.glb`.
- Päivittää manifestiin `tila: "hyvaksytty"`, `tiedosto` ja `pvm`.
- Kieltäytyy, jos tarkistus on punainen (paitsi `--pakota`, ja vain Leon luvalla).
- Ilman `--kylla`-lippua mitään ei tapahdu. `--kuivaharjoitus` näyttää, mitä tehtäisiin.

Mallin liittäminen pelin koodiin (GLTFLoader, adapteri `makeFromGLB`, AnimationMixer) on oma tehtävänsä (suunnitelman kohta 5). Vasta sen jälkeen lisätään manifestiin seuraava malli (suunnitelman top-10: aseet ja kilpi).

### Resepti: susi (nelijalkainen, monikuva, huippulaatu)

**Kuvat** (`assets/source/susi/`): 3 kuvaa samasta sudesta, samassa valossa ja tyylissä. **Ensimmäinen on suoraan edestä** (pää kameraa kohti), koska Meshy käyttää ensimmäistä kuvaa etukuvana. Silloin malli katsoo +Z-suuntaan, ja rigaus vaatii juuri sitä. Sitten sivukuva (vasen) ja takaa. Susi seisoo kaikilla neljällä jalalla, jalat irti toisistaan. Ei jalustaa, ei maata, suu kiinni, häntä irti jaloista.

```
cd tools
node putki/meshy.mjs --id susi \
  --kuvat ../assets/source/susi/edesta.png,../assets/source/susi/sivulta.png,../assets/source/susi/takaa.png \
  --malli3d meshy-7.5 --geometria 2k --tekstuurimalli meshy-7 --pbr --remesh --kolmiot 8000 --kuivaharjoitus
```

Pyynnöt: `POST /multi-image-to-3d` (`image_urls`, `ai_model: meshy-7.5`, `geometry_resolution: 2k`, `should_remesh: true`, `target_polycount: 8000`, `topology: triangle`, `texture_model: meshy-7`, `enable_pbr: true`, ei `pose_mode`:a) → `POST /rigging` (`animation_type: quadruped`, ei `skeleton_template`:a) → `POST /animations` (`action_ids`, 10 klippiä).

**Krediitit:** monikuva 7.5 + tekstuuri 30, Ultra +5, rigaus 5, 10 klippiä × 3 = **70 krediittiä**. 4K-tekstuuri ei maksa lisää, mutta peli pienentää sen 1024²:een, joten 2k riittää. Kolmella generointiyrityksellä (vain generointi uusitaan) noin 140.

**Klipit** (`klipit.json`, malli `susi`, erä 1 = 10 klippiä): idle 1251 `wolf_idle`, combat_idle 1253 `wolf_idle_fight`, walk 1264 `wolf_walk_forward`, run 1257 `wolf_run_fight_forward`, alert 1249 `wolf_alert`, attack 1196 `leopard_pounce02`, attack2 1192 `leopard_skill2`, howl 1200 `leopard_roar_skyward_loop`, death 1250 `wolf_dead`, jump 1256 `wolf_jump_start`. `meshy_avain` on kirjaston `key`. Meshy nimeää klipin GLB:ssä avaimen mukaan, joten nimet ovat todennäköisesti oikein, mutta ne on merkitty `tarkistettava: true`, kunnes ne nähdään oikeasta GLB:stä.

**Leopardin klipit sudelle:** Animation API: *"Any `quadruped` animation works on any quadruped rig, whatever animal its `category` names."* Siis kyllä. **[varmistettu dokumentaatiosta]** Virhekoodeissa on kuitenkin `animate_clip_species_unsupported` ("this animation can't play on this model's rig"). Jos animaatiotehtävä kaatuu siihen, siirrä leopardin klipit erään 2 ja aja erä 1 ilman niitä.

**Siivous:**
```
/Applications/Blender.app/Contents/MacOS/Blender -b --python-exit-code 1 -P tools/putki/siivoa.py -- \
  --sisaan assets/source/susi/meshy-animaatiot-era1.glb --ulos assets/source/susi/susi-siivottu.glb \
  --id susi --pituus 2.3 --kolmiot 8000 --kaanna auto --paikallaan
```
- `--kaanna auto` arvioi suunnan hännästä päähän (nelijalkaisella ei ole varpaita).
- `--paikallaan`, koska `wolf_walk_forward` ja `wolf_run_fight_forward` liikkuvat eteenpäin.
- **Mittakaava:** pelin `makeWolf` (src/rigs.js, `g.scale` 1, tumma susi 1,3, laavasusi 1,45) on lepoasennossa noin **1,31 korkea** korvien kärkiin (säkä eli selän yläpinta noin 1,03) ja **noin 2,3 pitkä** kuonosta hännänpäähän (kuonosta lantioon noin 1,9). Häntä osoittaa taakse ja alas. `--pituus 2.3` vastaa pelin suden bounding boxia, jos Meshyn suden häntä on samassa asennossa. Raportin `korkeus_jalkeen` pitäisi silloin olla noin 1,3. Jos häntä roikkuu suoraan alas, käytä mieluummin `--korkeus 1.3`.
- `tarkista.mjs --id susi` kertoo luukartan kattavuuden. `jaw` on valinnainen (puuttuminen on vain varoitus).

**Jalkojen järjestys pelissä:** `makeWolf` tekee jalat järjestyksessä x = +.15 etu, −.15 etu, +.15 taka, −.15 taka. Susi katsoo +Z-suuntaan, joten +X on suden oma **vasen**. Siis `legs[0]` = vasen etu, `legs[1]` = oikea etu, `legs[2]` = vasen taka, `legs[3]` = oikea taka (`luukartat.json` → `nelijalkainen`).

### Resepti: puut, kivet ja kannot (ei rigausta, ei jalustaa)

Puut, kivet ja kannot ovat manifestissa luukartalla `ei`, joten `meshy.mjs` ei rigaa eikä animoi, eikä lähetä `pose_mode`:a.

```
cd tools
node putki/meshy.mjs --id kuusi-a --kuva ../assets/source/kuusi-a/konsepti.png --kuivaharjoitus
```
- Oletus `meshy-t2.5` + `meshy-n1`, `target_polycount` = manifestin budjetti (kuusi-a 2 500). **15 krediittiä** per yritys.
- Tarkempi pinta: `--malli3d meshy-7.5 --remesh --kolmiot 2500 --tekstuurimalli meshy-7` = 30 krediittiä (Ultra `--geometria 2k` +5 ei kannata 2 500 kolmion mallille).
- Monta kuvaa: `--kuvat` toimii samalla tavalla (vain vakiomallit, siis `--remesh`).

AI-malli tekee puun ja kiven alle usein laatan tai kiekon. Se poistetaan siivouksessa:
```
/Applications/Blender.app/Contents/MacOS/Blender -b --python-exit-code 1 -P tools/putki/siivoa.py -- \
  --sisaan assets/source/kuusi-a/meshy-malli.glb --ulos assets/source/kuusi-a/kuusi-a-siivottu.glb \
  --id kuusi-a --korkeus 7.5 --kolmiot 2500 --leikkaa-pohja auto
```
- `--leikkaa-pohja auto` leikkaa vain, jos se löytää selvän levyn. Katso tulosteesta `Jalusta (auto): …`. Jos levy jäi (esim. ruohotupsut levyn päällä), anna leikkauskorkeus käsin: `--leikkaa-pohja 0.15`.
- Kiville ja kannoille sama. Kiven oma tasainen pohja ei ole levy, koska se ei ole yläpuolista osaa leveämpi.
- `--korkeus` on puun kokonaiskorkeus leikkauksen jälkeen. Pelin nykyinen kuusi (`pineMs`, src/world.js) on noin 7,5 korkea latvaan (runko 3, ylin kartio y 7 + 0,55) ennen instanssin skaalaa `t.s`.
- Staattisen mallin muunnokset leivotaan verkkoon, ja origo on rungon tyvellä keskellä (y = 0).

### Resepti: viikinki v2 (jousiluut, kasvot, irralliset asusteet)

Koko kokoaminen on skriptissä `tools/putki/rakenna-viikinki-v2.py` (käyttö skriptin alussa). Apumoduulit: `viikinki_v2_siivous.py` (sormi- ja vartalopainot, sormikulmien rajaus klipeissä) ja `viikinki_v2_asusteet.py` (asusteiden irrotus vartalosta, reikien täyttö, puukko ja rannerengas).
- Optimointi: `node putki/optimoi.mjs --id viikinki-v2 --sisaan ../assets/source/viikinki-v2/viikinki-v2-siivottu.glb --kuvamuoto jpeg --harva --karsi-kanavat`. `--karsi-kanavat` on pakollinen: muuten jousiluiden vakiokanavat kasvattavat tiedoston yli budjetin.
- Asusteet ovat omia nodejaan (`asuste_*`), ja ne käyttävät samaa materiaalia ja atlasta. Jäykät asusteet ovat luun lapsia, skinnatut käyttävät samaa skeletonia. Tiedot löytyvät scenen extrasista `asusteet` ja tiedostosta `tools/putki/jousiluut/viikinki-v2-asusteet.json`.
- Puukko vaihdetaan käteen liittämällä `asuste_puukko` noden `kiinnitys_puukko_kasi` lapseksi ja nollaamalla sen paikallinen muunnos. Tuppeen se palautetaan samalla tavalla nodeen `kiinnitys_puukko_tuppi`. Mallistudion Hahmo-paneelissa on tähän painike sekä asusteiden näkyvyysruksit.
- `optimoi.mjs` ajaa prunen asetuksella `keepExtras`. Tyhjät kiinnityspiste-nodet on merkitty extrasilla, jotta prune ei poista niitä.
- Pelissä (`src/viikinki.js`): jousiluuasetukset luetaan GLB:n scenen extrasista (`jousiluut`), joten julkaisu ei tarvitse `tools/`-kansion JSONia. Lataus yrittää ensin `viikinki-v2`:ta ja sitten vanhaa `viikinki`:ä. Asusteet yhdistetään latauksessa vartaloverkkoon (yksi piirtokutsu); `asuste_puukko` jää erilliseksi ja pysyy tupessa. Työkalu- ja kypärärasioiden kierrot on kalibroitu vanhan viikingin asentoihin (`VK_RASIAT`). Jos rigiä muutetaan, kalibrointi pitää mitata uudelleen.


### Resepti: lisää klippejä valmiille hahmolle (animaatiopaketti)

Hyväksyttyä mallia ei rakenneta uudelleen, kun siihen lisätään liikkeitä. Uudet klipit tulevat omaan GLB:hen, jossa on vain luut ja animaatiot.
1. Lisää klipit tiedostoon `tools/putki/klipit.json` (`"era": 2`) ja aja ne Meshyssä samalle rigille.
2. `cd tools && node putki/klippipaketti.mjs --id viikinki-v2 --era 2 --ulos ../assets/models/viikinki-v2-taistelu.glb --mittaa`. Lippu `--mittaa` tulostaa iskuhetket `VK_AJAT`-taulukkoon (`src/viikinki.js`).
3. `src/viikinki.js` lataa paketin hahmon rinnalla ja yhdistää klipit. Jos paketti puuttuu, `VK_VARA` korvaa liikkeet vanhoilla klipeillä.

### Resepti: aseet ja kilvet (22 mallia, `ase-*`)

Aseet ovat manifestissa tyypillä `esine` ja luukartalla `ei`. Budjetti: aseet 1 500 kolmiota, kilvet 1 200, 350 kt, tekstuuri 1 024.

**Mallin sopimus** (pelin `src/aseet.js` ja Mallistudio luottavat tähän):
- Kirves, miekka ja vasara: origo on tarttumakohta kahvan keskilinjalla. Varsi on +Y:n suuntaan kärki ylöspäin, ja terä (vasaralla lyöntipinta) osoittaa +Z:aan.
- Kilpi: origo on takapinnassa keskellä. Etupinta (kupu) on +Z:n puolella ja ylösmenevä suunta +Y.
- Jousi: origo on kahvassa, raajat ±Y:n suuntaan ja selkä +Z:aan. Raajojen kärjet ovat scenen extrasissa (`ase.karjet`).
- Mitat ovat pelin yksiköissä (`src/rigs.js`). Pelin GLB-viikingillä mallin metri on `VK.S` = 2,0 / 1,8 pelin yksikköä, joten ase näkyy kädessä 0,9-kertaisena viikingin metreihin verrattuna, samoin kuin vanhat koodiaseet.
- Scenen extras `ase` (JSON): `tyyppi`, `pituus`/`halkaisija`, `ote_sade` (kahvan säde otteen kohdalla), `karjet` (jousi) ja `hehku` (tasot 3–7).
- Tasojen 3–7 hehku on `emissiveTexture`, joka tehdään perusvärin HSV-maskista. Pelissä materiaalin `emissive` on valkoinen ja voimakkuus `ASE_HEHKU[hehku]`. Hehkut: tähti = sininen, huurre = jäänsininen, suo = vihreä, tuli = oranssi, kide = violetti.

**Siivous** Blenderissä (suuntaus PCA:lla, decimate, tekstuurit, hehkumaski ja extras). Asetukset ovat tiedostossa `tools/putki/aseet.json`: pituus, otteen korkeus, hehkun sävyalue ja suunnan käännöt mallikohtaisesti.
```
/Applications/Blender.app/Contents/MacOS/Blender -b --python-exit-code 1 -P tools/putki/aseet.py -- \
  --kaikki --kuvat /tmp/aseet-kuvat          # tai --id ase-kirves-3 (voi toistaa)
```
- Tulos tallentuu tiedostoon `assets/source/<id>/<id>-siivottu.glb`. `--kuvat` renderöi jokaisesta mallista sivu- ja kulmakuvan, joissa origo näkyy punaisena pallona. Tarkista niistä, että terä on +Z:n puolella ja kärki ylhäällä. Jos ei ole, lisää malliin `aseet.json`:ssa `kaanna_y` tai `kaanna_z`.
- Tulosteen `[aseet] RAPORTTI {...}` kertoo kolmiot, mitat ja `ote_sade`n. Hehkun peittoalaa säädetään avaimilla `hehkut.<nimi>` (`savy`, `min_s`, `min_v`, `v_pct`, `vahvistus`).

**Optimointi, tarkistus ja hyväksyntä:**
```
cd tools
node putki/optimoi.mjs --id ase-kirves-3 --kuvamuoto jpeg --laatu 82 --kvantisoi --lahde "Meshy T2.5 → aseet.py → optimoi.mjs"
node putki/tarkista.mjs --id ase-kirves-3
node putki/hyvaksy.mjs --id ase-kirves-3 --kylla
```
- `--kvantisoi` lisää `KHR_mesh_quantization`in (sijainti 14, normaali 10, UV 12 bittiä). JPEG pakataan mozjpegillä. Molempia tarvitaan, jotta hehkuva ase pysyy alle 350 kt:n.
- `tarkista.mjs` lukee `ase`-extrasin. Aseelta se ei vaadi jalkoja maahan eikä katsetta +Z:aan, mutta varoittaa, jos origo ei ole varren sisällä tai jos jouselta puuttuvat kärjet.

**Pelissä** (`src/aseet.js`, kutsut `src/viikinki.js`:n `vkAnimoi`ssa):
- Malli ladataan vasta, kun tasoa tarvitaan (`ladattuMalli`). Koodigeometria jää varalle ja näkyy latauksen ajan tai jos lataus epäonnistuu. Kopiot jakavat materiaalit, ja metallille tehdään yksi pieni PMREM-taivas.
- GLB-viikingillä ase kiinnitetään käsiluuhun. Ote lasketaan lepoasennosta kerran kutakin kahvan sädettä kohti: kahvan keskilinja kulkee rystysten ja kämmenen välistä, ja jokaista sorminiveltä kierretään kahvan ympäri, kunnes sormi koskettaa kahvaa. Kiertymät sekoitetaan mixerin asentoon joka ruutu ennen jousiluita. Oikea ranne taipuu pikkusormen puolelle iskun vaiheen mukaan (`ASE_RANNE`), jotta terä johtaa iskua. Kilpeä kallistetaan ja siirretään (`ASE_KILPI`), jotta kyynärvarsi jää sen taakse. Jousen kanssa kilpi siirtyy selkään (`ASE_SELKA`). Jousen jänne on `Line`, ja vedettäessä sen keskikohta seuraa oikean käden etusormea.
- Vanha koodiviikinki käyttää samoja GLB-aseita vanhoissa pivoteissa (varsi +Z, terä -Y).
- Moninpeli: `net.js` lähettää myös kirveen ja miekan tason (`ax`, `sw`). Vanhat asiakkaat jättävät kentät huomiotta, ja puuttuva taso tarkoittaa koodiasetta.
- Mallistudiossa aseet ovat omana ryhmänään. Ase-paneelin ruksi "Viikingin kädessä" näyttää aseen viikinki v2:n kädessä samalla otteella kuin pelissä, ja klippipainikkeilla voi vaihtaa animaatiota (jousi pysähtyy täyteen vetoon).

### Resepti: Yeti ja jäägolemi (Huurremaa)

- Generointi: `node putki/meshy.mjs --id yeti --kuvat …/konsepti-etu.png,…/konsepti-sivu.png,…/konsepti-taka.png --malli3d meshy-7.5 --geometria 2k --tekstuurimalli meshy-7 --pbr --remesh --kolmiot 10000 --ilman-animaatioita` (40 krediittiä). Katso malli ja rigin kävely ennen animaatioita, ja jatka sitten `--rig-task <id> --era 1` (30 krediittiä).
- Siivous: `--korkeus 2.8` (yeti) ja `--korkeus 3.0` (jaagolemi), `--kolmiot 10000 --kaanna auto --paikallaan-klipit hurt --alku-lepoon` (hurt ajautui 1,4 m sivulle).
- Optimointi: `--kuvamuoto jpeg --karsi-kanavat`, **ei** `--pakkaus meshopt`. Meshopt kvantisoi verkon, jolloin luiden sidosmatriisit ovat eri mittakaavassa ja `ghKiinnita` vie hehkuvat silmät väärään paikkaan.
- Aja `optimoi.mjs` malleille peräkkäin: rinnakkaiset ajot kirjoittavat `manifest.json`in toistensa yli.
- Pelissä sama jaagolemi.glb on myös Kidevartija (`warden`) ja Kristallikolossi (`boss6`) sävyllä `GH_SAVYT.kide`.

### Resepti: Kuilun Kita (loppupomo boss7, ilman Meshy-kutsuja)

- Pohja on `susi-siivottu.glb`. `tools/putki/muotoile-kuilunpeto.py` venyttää jalat ja kuonon, laihduttaa rungon, maalaa nahan kalpeaksi ja lisää hampaat, kidan, kynnet ja selkäpiikit. Luusto ja klipit ovat suden.
- Ajo: `Blender -b --factory-startup --python-exit-code 1 -P tools/putki/muotoile-kuilunpeto.py -- assets/source/susi/susi-siivottu.glb assets/source/kuilupeto/kuilupeto-siivottu.glb`, sitten `node putki/optimoi.mjs --id kuilupeto --kuvamuoto jpeg --karsi-kanavat`.
- Pelissä leuka avautuu ja sulkeutuu iskun ajan mukaan (`GH_LEUKA` tiedostossa `src/glbhahmot.js`).

### Resepti: Varjojarl (pomo boss2, kaksi Meshyn animaatiopakettia)

- Siivous: `--sisaan …/meshy-animaatiot-erakaikki-1.glb --lisaklipit …/meshy-animaatiot-erakaikki-2.glb --id varjojarl --korkeus 2.2 --kolmiot 16000 --kaanna auto --paikallaan-klipit combo,hurt --alku-lepoon`.
  - `--paikallaan-klipit a,b` litistää lantion vaakasijainnin lepoasentoon vain luetelluissa klipeissä (combo liikkui 2 m eteen, hurt ajautui 1,3 m sivulle).
  - `--alku-lepoon` siirtää muiden klippien lantion niin, että ensimmäinen avain on lepoasennossa. Klipin oma liike säilyy (Meshyn death alkoi 1,7 m takaa, combat_idle 0,5 m sivusta).
- Optimointi: `node putki/optimoi.mjs --id varjojarl --sisaan … --kuvamuoto jpeg --sivukartat 1024 --karsi-kanavat`. `--sivukartat N` pienentää normal-, metallicRoughness- ja occlusion-kartat N²:een, ja baseColor jää manifestin kokoon (2048). Ilman sitä tulos oli 3,6 Mt (budjetti 2,4 Mt).
- Pelissä (`src/glbhahmot.js`):
  - Mittakaava `sc .9` vastaa vanhaa jarl-rigiä.
  - Iskujen ajoitukset (`GH_ISKUT.varjojarl`) on mitattu käden nopeushuipuista.
  - Leap-klipin loppukierto (169°) kumotaan `GH_KORJAA`-taulukossa.
  - Violetit halkeamat poimitaan baseColorista emissiiviseksi kartaksi (`GH_HALKEAMAT`), paitsi Nopea-grafiikassa.

---

## 7. Tarkistuslista jokaiselle mallille

Kopioi tämä lista mallin muistiinpanoihin ja rastita.

**Ennen generointia**
- [ ] Edellinen malli on `hyvaksytty` (tai tämä on ensimmäinen).
- [ ] Malli on lisätty manifestiin: id, nimi, tyyppi, budjetti (taulukko 4.2), luukartta, tila `suunnitteilla`.
- [ ] Hahmolle on klippilista tiedostossa `klipit.json` (enintään 10 per erä).
- [ ] Konseptikuva: koko hahmo edestä, A-asento, tyhjä tausta, ei aseita/kilpeä/viittaa. Yhteinen tyylikuvaus mukana.
- [ ] Leo on hyväksynyt konseptikuvan.

**Meshy**
- [ ] T2.5 + N1, kolmiot = budjetti, A-Pose.
- [ ] Leo valitsi parhaan yrityksen.
- [ ] Rigaus: oikea tyyppi (ihmishahmo / nelijalkainen), pituus, luuranko Mixamo.
- [ ] Klipit lisätty ja ladattu yhteen GLB:hen ("All Added").
- [ ] Tiedostot `assets/source/<id>/`-kansiossa.

**Siivous ja optimointi**
- [ ] `siivoa.py` ajettu ilman virheitä. Raportissa korkeus oikea ja kolmiot budjetissa.
- [ ] Katsesuunta +Z (pelissä eteenpäin).
- [ ] `optimoi.mjs` ajettu. Tila on `staging`.
- [ ] `tarkista.mjs` on **VIHREÄ**. Luukartan 13 pivottia löytyvät (hahmoilla).
- [ ] Lähde ja lisenssi kirjattu manifestiin.

**Leon katselu (Mallistudio)**
- [ ] Ulkonäkö, värit ja mittasuhteet sopivat peliin.
- [ ] Ei sotkuja kasvoissa, käsissä eikä jaloissa.
- [ ] Jokainen klippi näyttää hyvältä. Kävely ja juoksu paikallaan.
- [ ] Jalat maassa, hahmo katsoo eteenpäin.

**Hyväksyntä**
- [ ] Leo sanoi "hyväksyn".
- [ ] `hyvaksy.mjs <id> --kylla` ajettu. Tila on `hyvaksytty`.
- [ ] Commit tehty (`assets/models/<id>.glb` + manifesti).
- [ ] Kokonaisbudjetti: kaikki `assets/models/` yhteensä alle 25–35 Mt (raja 64 Mt per julkaisu, 32 Mt per tiedosto).

---

## 8. Tiedostot ja sopimukset

| Polku | Mitä | Gitissä? | Julkaistaan? |
|---|---|---|---|
| `assets/source/<id>/` | Raakatiedostot (Meshy, .blend) | Ei | Ei |
| `assets/staging/<id>/<id>.glb` | Siivottu ja optimoitu ehdokas | Kyllä | Ei |
| `assets/models/<id>.glb` | Leon hyväksymä malli | Kyllä | Kyllä |
| `assets/manifest.json` | Mallien lista ja tilat | Kyllä | Kyllä |
| `tools/putki/luukartat.json` | Pelin pivot → luun nimi | Kyllä | Ei |
| `tools/putki/klipit.json` | Pelin klippinimet ↔ Meshyn klipit | Kyllä | Ei |
| `tools/putki/*.mjs`, `siivoa.py` | Putken työkalut | Kyllä | Ei |
| `tools/putki/testi/testi-ukko.glb` | Pieni testimalli (Mixamo-luut, 2 klippiä) | Kyllä | Ei |

**Manifestin kentät:** `id`, `nimi`, `tyyppi` (hahmo | vihollinen | pieni-vihollinen | pomo | ase | puu | kivi | esine), `tila` (suunnitteilla | staging | hyvaksytty), `tiedosto` (nykyisen tilan tiedosto tai null), `budjetti` (`kolmiot`, `kt`, `tekstuuri`), `luukartta` (humanoidi | nelijalkainen | ei), `lahde`, `lisenssi`, `pvm` (hyväksymispäivä), `muistiinpanot`.

**Luunimet:** three.js poistaa nimistä merkit `[ ] . : /`, joten `mixamorig:Hips` on pelissä `mixamorigHips`. Työkalut vertaavat nimiä samalla tavalla ja poistavat `mixamorig`-etuliitteen.

**Komennot yhdellä silmäyksellä** (tools-kansiossa):
```
npm run testaa                                   # putken testit
node putki/meshy.mjs --id X --kuva K --kuivaharjoitus
node putki/meshy.mjs --id X --kuvat A,B,C --malli3d meshy-7.5 --remesh --kolmiot N --kuivaharjoitus
node putki/optimoi.mjs --id X [--pakkaus ei|meshopt|draco]
node putki/tarkista.mjs --id X [--json]
node putki/hyvaksy.mjs X --kylla
```

---

## 9. Avoimet asiat

- **Meshyn luunimet** Mixamo-pohjalla eivät ole dokumentaatiossa. `luukartat.json` käyttää Mixamo-nimiä. Tarkistetaan ensimmäisestä viikingistä. **[epävarma]**
- **Web-sovelluksen asetusten nimet** (T2.5, N1, A-Pose, All Added) tarkistetaan, kun tili on olemassa. **[epävarma]**
- **Klippien nimet GLB:ssä:** API v2:n mukaan klippi nimetään kirjaston avaimella (esim. `Charged_Axe_Chop`), ja rigauksen peruskävelyt ovat `Walking` ja `Running`. `siivoa.py` tunnistaa myös pidemmät nimet, kuten `Armature|Idle|baselayer`. **[tarkistetaan]**
- **meshopt ja r128:** pakkaus pysyy pois päältä, kunnes toinen agentti on testannut sen.
- **siivoa.py on testattu Blender 5.2.6 LTS:llä testiukolla** (myös siirretyllä ja skaalatulla Armature-juurella). Oikea Meshy-malli ajetaan ensimmäistä kertaa viikingin kanssa.
- **Nelijalkaiset (susi):** API:ssa on suden klipit (resepti alla). Web-sovelluksen ohje sanoo yhä, että nelijalkaiselle tulee rigauksen mukana vain kävely.
- **Nelijalkarigin luunimet** eivät ole Meshyn dokumentaatiossa. `luukartat.json`:n `nelijalkainen`-kartta on paras arvaus (Mixamo-tyyli + vaihtoehdot), `tarkistettu: false`. Tarkistetaan ensimmäisestä sudesta. **[epävarma]**

---

### Lähteet (tarkistettu 15.12.2026)
- Meshy: [Rigging API v2](https://docs.meshy.ai/api/v2/rigging.md), [Animation API v2](https://docs.meshy.ai/api/v2/animation.md), [animaatiokirjasto](https://docs.meshy.ai/api/animation-library), [mallit ja low-poly](https://docs.meshy.ai/api/v2/models.md), [API-hinnat](https://docs.meshy.ai/api/pricing.md), [v2-siirtymä](https://docs.meshy.ai/en/api/migrate-to-v2), [OpenAPI v2](https://docs.meshy.ai/api/v2/openapi.yaml), [web-sovelluksen hinnat ja lisenssit](https://docs.meshy.ai/en/webapp/pricing), [web-sovelluksen animointiohje](https://docs.meshy.ai/en/webapp/guides/animate), [tilaukset](https://www.meshy.ai/pricing)
- Tripo: [Animation Retargeting](https://developers.tripo3d.com/en/docs/animations-retarget), [ComfyUI Tripo Retarget](https://docs.comfy.org/built-in-nodes/TripoRetargetNode), [Tripo rigging-blogi](https://www.tripo3d.ai/blog/apply-preset-animations-to-3d-character)
- Blender: [LTS-lataus](https://www.blender.org/download/lts/)
- gltf-transform: [dokumentaatio](https://gltf-transform.dev/)
