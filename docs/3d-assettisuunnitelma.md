# Pohjolan polku – 3D-hahmojen ja -assettien suunnitelma

*Laadittu 15.12.2026 haaralla `3d-hahmot-ja-assetit`. Tämä on suunnitelma, eikä pelin koodia ole vielä muutettu.*

Merkinnät: **[varmistettu]** = tarkistettu verkosta joulukuussa 2026. **[epävarma]** = en voinut varmistaa, joten testaa tai tarkista ennen kuin luotat siihen. Hinnat muuttuvat usein, joten katso aina palvelun oma hintasivu ennen maksamista.

---

## 1. Lyhyt yhteenveto: paras työnkulku

Nyt jokainen hahmo on tehty koodissa palloista, sylintereistä ja kartioista. Parhaan laadun saa, kun jokainen malli kulkee saman "tehtaan" läpi:

```
1. Konseptikuva        → yksi selkeä kuva per hahmo, sama tyyli kaikissa
                          (edestä, T- tai A-asento, tyhjä tausta)
2. Kuva → 3D-malli     → Tripo (H3.1 / Smart Mesh P1.0) tai Meshy (7.x + Low-Poly)
                          Kovapintaiset esineet (aseet, arkut, uuni): Rodin Gen-2.5
3. Siivous Blenderissä → mittakaava, origo jalkoihin, turhat palat pois,
                          polygonimäärä budjettiin, UV:t ja tekstuurit kuntoon
4. Rigaus (luut)       → ihmismäiset: Tripo/Meshy-autorig tai Mixamo/AccuRIG
                          eläimet ja hirviöt: Meshyn/Tripon nelijalkarigi tai käsin Blenderissä
5. Animaatiot          → valmiit kirjastot (Meshy, Mixamo, Quaternius CC0)
                          + Cascadeur tai Blender omiin liikkeisiin (pomojen hyökkäykset)
6. Tekstuurit          → AI-teksturointi + käsin korjaus. Tyyli yhtenäiseksi (sama paletti)
7. Optimointi GLB:ksi  → gltf-transform: koko, meshopt-pakkaus, tekstuurien pienennys
8. Peliin              → GLTFLoader + "adapteri", joka antaa luut nykyisillä
                          pivot-nimillä (hips, spine, shL ...), jolloin vanha koodi toimii
```

**Tärkein neuvo:** älä tee kaikkea kerralla. Tee ensin **yksi** hahmo (pelaajan viikinki) koko ketjun läpi peliin asti. Kun se toimii ja näyttää hyvältä, sama resepti toistetaan muille. Katso kohta 5.

**Suositeltu työkalupaketti (paras laatu järkevällä hinnalla):**
- **Tripo Pro** (noin 20 $/kk) *tai* **Meshy Pro** (20 $/kk): kokeile ensin molempien ilmaisversiota samalla konseptikuvalla ja valitse parempi. Molemmissa on kaupallinen käyttö maksullisessa tilassa.
- **Blender 5.2 LTS** (ilmainen): kaikki siivous ja viimeistely.
- **gltf-transform** (ilmainen): pakkaus selainta varten.
- Tarvittaessa **Rodin Gen-2.5** (maksu per malli) parhaisiin "sankariesineisiin".
- **Quaternius / KayKit** (CC0, ilmaisia): animaatiot ja nopeat varamallit.

---

## 2. Mitä käyttäjän mainitsemat työkalut oikeasti ovat

| Nimi | Onko olemassa? | Mitä se tekee tässä projektissa |
|---|---|---|
| **Tripo (Tripo AI / Tripo Studio)** | Kyllä [varmistettu] | Kuva/teksti → 3D, automaattinen rigaus, retopologia, AI-tekstuurit. Yksi parhaista tähän. |
| **Meshy** | Kyllä [varmistettu] | Kuva/teksti → 3D, Low-Poly-tila, ilmainen rigaus, yli 600 valmista animaatiota. Yksi parhaista tähän. |
| **Higgsfield** | Kyllä [varmistettu] | Ennen kaikkea **kuva- ja videopalvelu**. Siinä on Blender-lisäosa, jossa on 3D-välilehti, mutta sen 3D-mallit tulevat **Meshy 5:llä**, joka on vanhempi kuin Meshyn oma uusin versio. "3D Jutsu" on selaimessa toimiva näkymien suunnittelutyökalu, jolla tehdään **videoita** (Seedance), ei peliassetteja. → Hyvä **konseptikuviin**, ei paras itse malleihin. |
| **"GPT 6.3"** | Kyllä: **GPT-6.3 Astra** julkaistiin 11.12.2026 [varmistettu] | OpenAI:n uusin kielimalli. Se ottaa sisään tekstiä ja kuvia ja antaa **tekstiä** (koodia). **Se ei tee 3D-malleja itse.** Hyödyt: kirjoittaa Blenderin Python-skriptejä, auttaa koodissa ja suunnittelussa. Higgsfield on esitellyt GPT-6 Astraa työnkulussa, joka muuttaa 2D-kuvan muokattavaksi Blender-näkymäksi. Se on kuitenkin esittely, ei peliin valmis työkalu. |
| **"Astra"** | Sama asia: "Astra" on GPT-6.x-mallien sarjan nimi (6.2 Astra → 6.3 Astra) [varmistettu] | Katso edellinen rivi. (Googlella on ollut myös "Project Astra" -avustaja, mutta se ei liity 3D-malleihin.) |
| **Blender** | Kyllä, nyt 5.2 LTS (heinäkuu 2026) ja 5.3 [varmistettu] | Pakollinen viimeistelyyn. Ilmainen. Versiosta 5.1 alkaen glTF-vienti osaa meshopt-pakkauksen. |

**Rehellisesti:** yksikään AI-työkalu ei vielä anna täydellistä pelimallia yhdellä napilla. Paras laatu tulee, kun AI tekee raakamallin ja ihminen siivoaa sen Blenderissä. Claude Code voi tehdä suuren osan siivouksesta Blenderin Python-skripteillä (koko, origo, polygonimäärä, vienti), mutta silmä ratkaisee, näyttääkö malli hyvältä.

---

## 3. Työkaluvertailu

| Työkalu | Mitä tekee | Hinta (12/2026) | Lisenssi / kaupallinen käyttö | Laatu ja vienti | Sopiiko tähän peliin? |
|---|---|---|---|---|---|
| **Tripo** ([hinnat](https://www.tripo3d.ai/pricing)) | Kuva/teksti → 3D. **H3.1** = tarkka malli, **Smart Mesh P1.0** = siisti low-poly noin 2 sekunnissa. Autorig, retopo (quad/tri), AI-tekstuurit | Ilmainen (300 krediittiä/kk), Pro noin 20 $/kk (3000 kr/kk), Max 90 $/kk, Team 110 $/hlö/kk | Ilmaisversio: **ei kaupallista käyttöä**, mallit julkisia. Pro ja ylemmät: kaupallinen käyttö ja yksityiset mallit | GLB, FBX, OBJ, USD, STL, 3MF. P1.0 on suunniteltu suoraan peleihin ja webiin | **Erittäin hyvin.** P1.0 sopii selainpeliin, autorig hahmoihin |
| **Meshy** ([hinnat](https://meshy.ai/pricing), [krediitit](https://docs.meshy.ai/en/webapp/pricing)) | Kuva/teksti → 3D (Meshy 7.1 / 7.5), **Add Low-Poly** (low-poly + leivottu normaalikartta), Smart Topology, rigaus 0 krediittiä, yli 600 animaatiota, Text-to-Motion | Ilmainen (100 kr/kk), Pro 20 $/kk, Studio 60 $/kk, Enterprise | Ilmaisversio: CC BY 4.0, eli kaupallinen käyttö sallittu, mutta Meshy pitää mainita. Maksulliset: täysi kaupallinen käyttö | GLB, FBX, OBJ, USDZ, STL, BLEND, 3MF | **Erittäin hyvin.** Animaatiokirjasto on iso etu. Nelijalkaisille vain kävely, kirjasto on ihmishahmoille |
| **Rodin Gen-2.5** (Hyper3D / Deemos) ([opas](https://help.scenario.com/en/articles/rodin-hyper3d-models-the-essentials/)) | Kuva/teksti → 3D, **luonnostaan quad-verkko**, PBR, 4K-tekstuurit | API:n kautta noin 0,40 $ per malli (Extreme-High 0,80 $). Omalla sivulla tilaus noin 24 $/kk (vuosihinta) [epävarma] | Kaupallinen käyttö maksullisena [epävarma, tarkista ehdot] | GLB, FBX. Tarkka polygonimäärän säätö (esim. 8k/18k quad) | **Hyvä kovapintaisiin** (aseet, kilvet, arkut, uuni, rauniot). Gen-2 ja Gen-1 suljettiin 15.12.2026 joillakin alustoilla, joten käytä Gen-2.5:tä |
| **Hunyuan3D / Hy3D 3.6** (Tencent) | Kuva/teksti → 3D, tosi tarkka (2 milj. polygonia, 8K) | API, hinta vaihtelee | Hy3D 3.6 **ei ole avointa lähdekoodia**. Vanhempien avoimien mallien lisenssi **ei koske EU:ta, Iso-Britanniaa eikä Etelä-Koreaa** [varmistettu] | Liian raskas suoraan selaimeen | **Ei suositella**, koska lisenssi on hankala Suomessa |
| **Sloyd** (suomalainen yritys, Tampere) | Parametriset mallipohjat ja AI, automaattiset LODit | Ilmainen tai noin 12,50–15 $/kk | Maksullisena kaupallinen [epävarma] | Kevyitä ja peliin valmiita | **Hyvä rakennuspaloihin ja esineisiin**, ei hirviöihin |
| **Higgsfield** ([Blender-lisäosa](https://higgsfield.ai/blog/higgsfield-blender-plugin)) | Kuvat (GPT Image, Nano Banana, Seedream…), videot, Blender-lisäosa (3D = Meshy 5) | Krediitit oman tilauksen mukaan | "Riippuu tilauksesta", tarkista ehdot | 3D-tulos on vanhemmalla Meshy-versiolla | **Konseptikuviin kyllä**, 3D-malleihin parempi Tripo tai Meshy suoraan |
| **GPT-6.3 Astra** ([OpenAI](https://openai.com/index/introducing-gpt-6-3-astra/)) | Kielimalli: koodi, Blender-skriptit, suunnittelu | ChatGPT Plus/Pro tai API | OpenAI:n ehdot | Ei tee 3D-tiedostoja | Apuri, ei mallintaja. Claude Code tekee saman roolin tässä projektissa |
| **Blender 5.2 LTS** ([julkaisu](https://www.blender.org/releases/5-2/)) | Kaikki: siivous, retopo, UV, rigaus, animaatio, GLB-vienti | Ilmainen | GPL. Omat mallit ovat sinun | glTF-vienti meshopt-pakkauksella | **Pakollinen** |
| **Mixamo** (Adobe) ([UKK](https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html)) | Autorig ja animaatiot **vain ihmismäisille** | Ilmainen (Adobe-tili) | Rojaltivapaa, myös peleissä | FBX, joka muunnetaan Blenderissä GLB:ksi | Hyvä viikingille, trollille, luurangoille ja zombille. **Huolto-tilassa**, ei kehitetä enää |
| **AccuRIG 2** (Reallusion) | Ilmainen autorig ihmismäisille (vain Windows) | Ilmainen (ActorCore-tili) | Ohjelmaa saa käyttää kaupallisesti. ActorCore-liikkeiden ehdot ovat rajatummat [epävarma] | FBX | Vaihtoehto Mixamolle |
| **Cascadeur** ([hinnat](https://cascadeur.com/plans)) | Fysiikka-avusteinen animointi, AutoPosing, myös nelijalkaisille | Free, Indie 5 $/kk, Pro 20 $/kk (vuosihinta) | Indie-taso: liikevaihtoraja 100 000 $ | FBX/DAE/USD | **Pomojen hyökkäykset** ja omat liikkeet |
| **Quaternius** ([Universal Animation Library](https://quaternius.com/)) ja **KayKit** ([animaatiot](https://kaylousberg.itch.io/kaykit-character-animations)) | Valmiita low-poly-hahmoja ja satoja animaatioita | Ilmainen | **CC0**, eli vapaa käyttö ilman mainintaa | glTF/FBX/Blend | Animaatiot uudelleenkohdistettavissa. Mallit ovat söpömpiä kuin Valheim, joten ne käyvät **varamalleiksi ja testeihin** |
| **gltf-transform** ([sivu](https://gltf-transform.dev/)) | GLB-optimointi: meshopt, Draco, tekstuurien koko, KTX2/WebP | Ilmainen (MIT) | — | — | **Pakollinen** viimeinen vaihe |

En ehtinyt varmistaa Kaedimin, Marvelous Designerin ja Substance Painterin nykytietoja, joten ne puuttuvat taulukosta. Niitä ei tarvita tässä vaiheessa.

---

## 4. Tekniset vaatimukset selaimelle

### 4.1 Rajat
- Artifact: **enintään 32 Mt per tiedosto ja 64 Mt per julkaisu**. Kirjastot vain osoitteista `cdnjs.cloudflare.com` tai `cdn.jsdelivr.net`.
- Peli toimii myös heikommilla koneilla ja moninpelissä, jossa on paljon vihollisia yhtä aikaa. Siksi tavoitteena on **noin 300 000–500 000 kolmiota ruudulla** ja mahdollisimman vähän piirtokutsuja.

### 4.2 Polygoni- ja tekstuuribudjetit (ehdotus)

| Tyyppi | Kolmioita (LOD0) | LOD1 (kaukana) | Tekstuuri | Koko GLB:nä (pakattuna) |
|---|---|---|---|---|
| Pelaajan viikinki (pohja) | 10 000–15 000 | noin 4 000 | 1024² (väri + normaali) | 1–2 Mt animaatioineen |
| Panssaritaso (7 kpl) | 2 000–5 000 per taso | — | jaettu atlas 1024² | 0,3–0,6 Mt per taso |
| Tavallinen vihollinen | 3 000–8 000 | 1 000–2 000 | 512²–1024² | 0,5–1,5 Mt |
| Pieni vihollinen (lepakko, liekki-imp, virvatuli) | 1 000–3 000 | — | 512² | 0,2–0,5 Mt |
| Pomo | 15 000–30 000 | 5 000 | 2048² | 2–4 Mt |
| Ase, kilpi, soihtu | 300–1 500 | — | yhteinen aseatlas 1024² | yhteensä noin 1 Mt |
| Puu | 800–3 000 (+ lehtikortit) | 300 | atlas 1024² | 0,2–0,5 Mt per laji |
| Kivi tai malmi | 200–1 000 | — | jaettu | pieniä |
| Arkku, uuni, portaali, rakennuspalat | 500–3 000 | — | jaettu atlas | pieniä |

**Kokonaisbudjetti:** tavoite **noin 25–35 Mt** kaikki mallit yhteensä. Ladataan **maailma kerrallaan** (saari, Musta metsä, Routamaa…), jolloin aloitus pysyy nopeana: aloitussaari ja pelaaja alle 8 Mt.

### 4.3 Pakkaus
- **Geometria ja animaatiot:** `EXT_meshopt_compression` (gltf-transform `meshopt`). Se pakkaa myös animaatioavaimet, mikä on tärkeää, koska animaatiot ovat usein suurin osa hahmon koosta. Draco on vaihtoehto, mutta se ei pakkaa animaatioita.
- **Tekstuurit:** aluksi pienennetyt JPG/PNG (`gltf-transform resize`). **KTX2/Basis** säästää näytönohjaimen muistia, mutta se kannattaa ottaa käyttöön vasta three.js-päivityksen jälkeen (katso 4.4).
- Esimerkki valmiista komennosta:
  ```
  gltf-transform resize viking.glb tmp.glb --width 1024 --height 1024
  gltf-transform meshopt tmp.glb models/viking.glb --level medium
  ```
- **Instansointi:** puut, kivet ja ruoho piirretään `InstancedMesh`-tekniikalla (yksi piirtokutsu per laji).

### 4.4 three.js r128: riittääkö vai päivitetäänkö?
Peli käyttää versiota **r128** (vuodelta 2021). Uusin on **r186** (syyskuu 2026) [varmistettu].

**Vaihe A, pysytään r128:ssa (suositus ensin, pienin riski):**
- r128:ssa on vielä `examples/js/`-kansio (se poistettiin vasta r148:ssa), joten tavalliset `<script>`-tagit toimivat:
  `https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/GLTFLoader.js`
  `https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/utils/SkeletonUtils.js`
  ja tarvittaessa `DRACOLoader.js` sekä `libs/draco/gltf/`-dekooderit samasta paketista.
- GLTFLoader r128 tukee luita (SkinnedMesh), animaatioita (AnimationMixer), quantization- ja meshopt-laajennuksia (meshopt-dekooderi annetaan `setMeshoptDecoder`-kutsulla).
- **[epävarma]** En päässyt tästä ympäristöstä tarkistamaan jsDelivristä, mitkä tarkat tiedostot (meshopt-dekooderin ei-moduuliversio, KTX2Loader) r128-paketissa on. **Ensimmäinen tekninen testi:** lataa yksi meshopt-pakattu GLB r128:lla. Jos meshopt-dekooderia ei saada toimimaan, käytä Dracoa tai pakkaamatonta GLB:tä. Koko kasvaa, mutta mahtuu silti rajoihin.

**Vaihe B, päivitys uuteen three.js-versioon (myöhemmin, omana työnään):**
- Hyödyt: parempi KTX2, uudemmat glTF-laajennukset, nopeampi skinnaus ja WebGPU-mahdollisuus.
- Haitat: muutokset rikkovat ulkoasun. Väriasetukset muuttuivat (`outputEncoding` → `outputColorSpace`) ja valojen kirkkaudet muuttuivat fysikaalisiksi (pelin nykyiset `DirectionalLight 1.8/2.4`, `HemisphereLight 1.3` ja PointLightit pitää virittää uudelleen). Lisäksi koodi vaihtuu ES-moduuleihin (import map jsDelivristä).
- **Suositus:** tee päivitys vasta, kun peli on siirretty Claude Codeen ja koodi on jaettu tiedostoihin (kohta 7). Älä tee sitä samaan aikaan kuin mallien vaihtoa.

---

## 5. Miten mallit liitetään nykyiseen koodiin

Nykytilanne `index.html`:ssä:
- `makeViking()`, `makeHumanoid(kind)`, `makeWolf()`, `makeSpider()`, `makeSpiderX()`, `makeDragon()`, `makeFireBird()`, `makeEye()` ja muut rakentavat `T.Group`-ryhmiä ja palauttavat olion, jossa on pivotit (`r.hips`, `r.spine`, `r.head`, `r.shL/shR`, `r.elL/elR`, `r.wrL/wrR`, `r.thL/thR`, `r.knL/knR`, sekä `r.hipH` ja `r.hunch`).
- `applyPoseTo(r,p)` asettaa pivoteille **absoluuttiset kulmat**, esimerkiksi `r.shR.rotation.set(p.shRx,0,p.shRz)`. Lisäksi `walkPose` ja `sampleKeys` ohjaavat avainkehyksiä.
- `mkRag(e,nx,nz)` tekee verlet-ragdollin lukemalla pivottien maailmakoordinaatit (`o.localToWorld`).
- Panssaritasot vaihtavat **materiaalien värejä ja kiiltoa** (`tiers.sword`, `tiers.shield` → `V.swordMat`, `V.shFace`…).
- Moninpeli (`mpSend`/`mpApply`) lähettää viholliselle `[nid, type, x, z, ry, yOff, act.name, act.t, dead, …]`.

### 5.1 Avainidea: "adapteri" pitää vanhan koodin toiminnassa
Tehdään uusi funktio, esimerkiksi `makeFromGLB(url, boneMap)`, joka palauttaa **täsmälleen samanmuotoisen olion** kuin `makeHumanoid`. Ainoa ero on, että `r.shL` ja muut ovat glTF-mallin **luita** (`Bone` on myös `Object3D`) eivätkä itse tehtyjä pivotteja.

Esimerkki luunimien kartasta (Mixamo-tyyliset nimet; Tripon ja Meshyn nimet tarkistetaan ensimmäisestä mallista):

| Pelin pivot | Luu (esim.) |
|---|---|
| hips | Hips |
| spine | Spine1 tai Spine2 |
| head | Head |
| shL / shR | LeftArm / RightArm |
| elL / elR | LeftForeArm / RightForeArm |
| wrL / wrR | LeftHand / RightHand |
| thL / thR | LeftUpLeg / RightUpLeg |
| knL / knR | LeftLeg / RightLeg |

**Tärkeä yksityiskohta:** luilla on oma lepoasento ja omat akselit. Siksi `applyPoseTo` ei voi kirjoittaa luulle suoraan `rotation.set(x,0,z)`. Tehdään versio `applyPoseToBones`, joka tallettaa jokaisen luun lepo-kvaternion latausvaiheessa ja laskee `luu.quaternion = lepo × poseKulma`. Akselien suunnat (esim. onko käden "eteen" x vai −z) korjataan kerran per rigi pienellä taulukolla.

### 5.2 Animaatiot: AnimationMixer vai nykyinen pose-järjestelmä?
**Suositus: yhdistelmä.**
1. **AnimationMixer** (three.js) toistaa ammattimaiset klipit: idle, kävely, juoksu, hyppy, kuolema ja perushyökkäykset. Laadun hyppy on suurin juuri täällä.
2. **Nykyinen pose-järjestelmä jää** proseduraalisille lisäyksille: tähtäys, kilven nosto, osuman nytkähdys, pään kääntö kohti pelaajaa ja kirveen heilautus (`TAP`-avaimet). Ne lisätään luihin **mixerin päivityksen jälkeen** samassa ruudussa.
3. Siirtymä tehdään vaiheittain: ensin pelkkä pose-järjestelmä luihin (näyttää heti paremmalta, kun malli on hieno), sitten klipit yksi kerrallaan.

Koodimuutokset käytännössä:
- Uusi `assets.js`-osuus: `GLTFLoader`, välimuisti (`Map url → gltf`) ja `SkeletonUtils.clone(gltf.scene)` jokaiselle viholliselle. **Huom:** tavallinen `.clone()` rikkoo luut, joten `SkeletonUtils` on pakollinen.
- Vihollisen luonnissa: `def.model ? makeFromGLB(def.model, def.boneMap) : makeHumanoid(kind)`. Vanha proseduraalinen malli jää **varalle**, jos lataus epäonnistuu.
- Pelisilmukkaan: `e.mixer.update(dt)` ennen pose-lisäyksiä.
- Ase pelaajan käteen: nykyinen `piv(..., p)` liitetään `RightHand`-luuhun, ja käytetään pientä "socket"-nollapistettä, jonka voi asettaa Blenderissä tyhjänä objektina (esim. `socket_hand_R`).

### 5.3 Ragdoll
`mkRag` käyttää vain pivottien maailmasijainteja, joten **se toimii luiden kanssa lähes sellaisenaan**. Muutettavaa on se kohta, jossa ragdollin pisteistä lasketaan takaisin kulmat pivoteille. Luille sama lasketaan lepo-kvaternion avulla (kuten 5.1:ssä). Varasuunnitelma, jos tämä on hankala: kuolema-animaatioklippi + nykyinen kaatumislogiikka (`e.fallTh`, `e.deathYaw`), jolloin ragdoll otetaan käyttöön myöhemmin.

### 5.4 Nelijalkaiset, hämähäkit ja lentäjät
- **Susi, varjosusi, kristallihirvi, laavakoira, suolisko:** nelijalkarigi Meshystä tai Tripon autorigistä tai käsin Blenderissä. Kartta: `body, neck, head, jaw, legs[i].u, legs[i].k, tail`. Nykyinen kävelykoodi toimii, kun luut kartoitetaan näihin.
- **Hämähäkit, skorpioni ja Suon vanhin (8 jalkaa):** autorigit eivät yleensä osaa tätä. Rigaus tehdään **käsin Blenderissä** (yksinkertainen: runko + 8 × 2 luuta). Nykyinen proseduraalinen jalkakoodi saa hoitaa liikkeen.
- **Lepakko, tulilintu, jäälohikäärme:** käsin rigatut siivet tai Meshyn/Tripon tulos ja käsin korjaus. Siipien räpytys voi jäädä proseduraaliseksi.
- **Liman, virvatulen, varjon ja Kuilun silmän** ulkonäkö syntyy pitkälti efekteistä (läpinäkyvyys, hehku, lonkerot). Niille riittää malli ilman luita, ja nykyinen koodiliike jää, tai lonkeroille tehdään yksinkertainen luuketju.

### 5.5 Panssaritasot (7 kpl)
Kaksi vaihtoehtoa:
1. **Halpa ja nopea:** sama malli kaikille tasoille, ja vaihdetaan materiaalin väri, metallisuus ja hehku kuten nyt. Tekstuurissa on erillinen "metallimaski".
2. **Paras laatu (suositus myöhemmin):** pohjavartalo + jokaiselle tasolle omat **kypärä-, rinta- ja olkapalat** erillisinä SkinnedMesheinä, jotka **käyttävät samaa luurankoa** (sama rigi Blenderissä, viedään samassa GLB:ssä). Taso vaihtuu näyttämällä tai piilottamalla osat (`mesh.visible`). Toteuta vaihtoehto 1 ensin ja 2 vähitellen.

### 5.6 Moninpeli
- Verkkoviestit pysyvät samoina. `act.name` ja `act.t` kertovat jo, mikä animaatio pyörii ja missä kohtaa.
- Vastaanottaja kääntää nimen klipiksi (`'attack' → mixer.clipAction('Attack')`) ja asettaa `action.time = t × clip.duration`.
- **Malleja ei lähetetä verkossa.** Kaikki pelaajat lataavat samat GLB:t artifactista. Muista versionumero: jos malli vaihtuu, vanha ja uusi pelaaja voivat nähdä eri malleja, mutta peli toimii silti.

### 5.7 Ikonit
`buildIcons()` piirtää nyt esineiden ikonit 3D-malleista erillisellä rendererillä. Sama toimii GLB-malleilla, joten ikonit paranevat samalla kertaa.

---

## 6. Prioriteettilista: 10 ensimmäistä mallia

Järjestys sen mukaan, mikä näkyy eniten ja parantaa peliä eniten:

| # | Malli | Miksi ensin | Työkalu |
|---|---|---|---|
| 1 | **Pelaajan viikinki** (pohja + tason 1 panssari) | Näkyy koko ajan, ja koko putki (rigi, animaatiot, aseet) testataan tällä | Tripo/Meshy + Mixamo tai Meshy-animaatiot |
| 2 | **Aseet ja kilpi** (kirves, miekka, pyöreä kilpi, jousi, vasara, soihtu) | Näkyvät pelaajan kädessä koko ajan, ja ne on helppo tehdä | Rodin tai Tripo P1.0 |
| 3 | **Puut** (2–3 lajia saarelle ja Mustaan metsään) | Täyttävät koko maailman | Tripo P1.0 / Sloyd + instansointi |
| 4 | **Kivet ja malmit** | Kaikkialla, ja niitä rikotaan jatkuvasti | Tripo P1.0 |
| 5 | **Susi** | Yleisin vihollinen. Testaa nelijalkaputken | Meshy/Tripo + nelijalkarigi |
| 6 | **Peikko (troll)** | Ensimmäinen "iso" vihollinen | Tripo/Meshy + Mixamo |
| 7 | **Hautakummun luuranko** | Ihmismäinen rigi, eli sama putki kuin viikingillä | Tripo/Meshy + Mixamo |
| 8 | **Arkku, uuni, portaali** | Pelaaja käyttää näitä jatkuvasti (uuni ja arkku ovat uusia ominaisuuksia) | Rodin (kovapintaiset) |
| 9 | **Vuorenpeikko (1. pomo)** | Ensimmäinen pomo, wow-hetki | Tripo H3.1 + Blender + Cascadeur-hyökkäykset |
| 10 | **Kasvoton vaanija** (Kuilun kauhumaailma) | Kauhu toimii paljon paremmin oikealla mallilla kuin pallomallilla | Meshy/Tripo + Mixamo (+ venytetyt raajat Blenderissä) |

Sen jälkeen maailma kerrallaan: Musta metsä → Routamaa → Usvasuo → Tuhkamaa → Kristallilaakso → Kuilu, ja pomot viimeisenä kunkin maailman lopuksi.

**Arvioitu määrä:** noin 45–55 mallia (hahmot, pomot, panssarit ja esineet). Jos yhteen menee 2–4 generointiyritystä ja 30–90 minuuttia siivousta, työtä on viikkoja, ei päiviä.

---

## 7. Riskit ja avoimet kysymykset

**Kustannukset**
- Tripo Pro tai Meshy Pro noin 20 $/kk. 1–3 kuukautta riittää todennäköisesti kaikkiin malleihin. Rodin maksetaan per malli (noin 0,40–0,80 $). Muut työkalut ovat ilmaisia.
- **Kuka maksaa?** Maksullinen tili vaatii yleensä täysi-ikäisen maksajan. Sovi tilit ja maksut huoltajan tai projektin omistajan kanssa.

**Lisenssit**
- **Tripon ilmaisversion malleja ei saa käyttää kaupallisesti.** Jos peliä joskus myydään tai siinä on mainoksia, generoi lopulliset mallit maksullisella tilillä.
- Meshyn ilmaisversio on CC BY 4.0, joten "Made with Meshy" täytyy mainita pelin tekijätiedoissa.
- Hunyuanin avoimet mallit: lisenssi ei kata EU:ta, joten **älä käytä**.
- Pidä listaa (`docs/assettilista.md`): malli, työkalu, tili, päivämäärä ja lisenssi. Tämä helpottaa myöhemmin.

**Kokoraja**
- 32 Mt per tiedosto ja 64 Mt per julkaisu. Budjetilla 25–35 Mt mahdutaan rajaan. Raskaat lähdetiedostot (.blend, high-poly FBX) **eivät kuulu julkaisuun**.

**Tyylin yhtenäisyys (suurin laaturiski!)**
- Jos jokainen malli generoidaan eri tavalla, peli näyttää kirpputorilta. Ratkaisu:
  1. Tee ensin **tyyliohje**: 3–5 konseptikuvaa (viikinki, susi, puu, kivi, arkku) samalla kuvamallilla ja samalla tyylikuvauksella. Esimerkiksi "stylized low-poly, hand-painted textures, Valheim-like, muted nordic palette".
  2. Käytä niitä **referenssikuvina** kaikissa seuraavissa generoinneissa.
  3. Yhteinen väripaletti ja sama tekstuurin tarkkuus per hahmotyyppi.
  4. Valaistus on pelissä vahvaa (ACES, sRGB, exposure 1.12). Testaa jokainen malli pelin omassa valossa, ei vain Blenderissä.

**Tekniset riskit**
- r128 ja meshopt-dekooderi: testattava ensimmäisenä (kohta 4.4).
- Autorigit epäonnistuvat usein hirviöissä (hämähäkit, silmä, lima), joten niille käsityötä Blenderissä.
- AI-mallien kädet, sormet ja kasvot ovat usein sotkuisia, joten niihin on varattava siivousaikaa.
- Suorituskyky moninpelissä, kun ruudulla on 16+ animoitua vihollista. Ratkaisuna LOD ja kaukaisten vihollisten animaation päivitys harvemmin.

**Kuka tekee mitäkin (ehdotus)**

| Tehtävä | Kuka |
|---|---|
| Konseptikuvat, tyylin valinta, "näyttääkö hyvältä" | **Sinä** (pelin tekijä) |
| Generointi Tripossa/Meshyssä (vaatii oman tilin selaimessa) | **Sinä**, Claude neuvoo asetukset ja kehotteet |
| Blender-siivous skripteillä (koko, origo, polygonit, vienti, luunimet) | **Claude Code** (Blender komentoriviltä + Python) |
| Optimointi (gltf-transform), kansiorakenne, koko-tarkistukset | **Claude Code** |
| Koodin muutokset (lataus, adapteri, mixer, ragdoll, panssarit) | **Claude Code** |
| Testipelaaminen ja palaute | **Sinä** |

**Avoimet kysymykset sinulle**
1. Tyyli: Valheim-tyylinen low-poly ja maalatut tekstuurit, vai realistisempi?
2. Onko budjetti 20–40 $/kk 1–3 kuukaudeksi ok, ja kuka maksaa?
3. Tripo vai Meshy? Ehdotan, että teet samasta viikinkikuvasta mallin molemmissa ilmaisversioissa ja valitset paremman.
4. Saako peliä joskus myydä tai laittaa siihen mainoksia? Tämä vaikuttaa lisensseihin.

---

## 8. Kannattaako projekti siirtää GitHubiin ja Claude Codeen?

**Kyllä, ja se kannattaa tehdä ennen 3D-mallien lisäämistä.** Perustelut:

1. **Yksi 600 kt:n HTML-tiedosto on jo nyt rajoilla.** Kun mukaan tulee latauskoodi, adapterit, animaatiologiikka ja assettilistat, yhtä tiedostoa on vaikea muokata turvallisesti. Jaetaan se osiin: `src/world.js`, `src/enemies.js`, `src/player.js`, `src/rigs.js`, `src/assets.js`, `src/net.js`, `src/i18n.js`…
2. **Assetit tarvitsevat kansiorakenteen:**
   ```
   assets/source/     ← raakamallit (.blend, FBX), EI julkaista (Git LFS)
   assets/models/     ← valmiit optimoidut .glb-tiedostot, julkaistaan
   assets/textures/
   tools/             ← Blender-skriptit ja gltf-transform-komennot
   docs/              ← tämä suunnitelma ja assettilista
   ```
3. **Versiot ja turvallisuus:** Gitillä jokainen muutos on tallessa. Jos uusi malli rikkoo jotain, palataan edelliseen. Haarat (esim. tämä `3d-hahmot-ja-assetit`) antavat kokeilla ilman, että julkaistu peli rikkoutuu.
4. **Claude Code osaa ajaa työkaluja:** Blenderin komentorivillä, gltf-transform, kokotarkistukset ja automaattinen "rakenna ja julkaise" -skripti, joka kokoaa `src/`-tiedostot ja `assets/models/` artifactiksi. Pelkässä chatissa nämä eivät onnistu.
5. **Julkaisu artifactiksi toimii edelleen:** artifact voi sisältää useita tiedostoja, joten `index.html` + `models/*.glb` julkaistaan yhdessä.

**Huomioita:**
- Tee repo **yksityiseksi**.
- Käytä **Git LFS:ää** isoille lähdetiedostoille tai pidä ne repon ulkopuolella. Älä laita yli 50–100 Mt:n tiedostoja tavalliseen Gitiin.
- Generointipalveluiden salasanoja ja API-avaimia **ei koskaan** laiteta repoon.

**Ehdotettu järjestys:**
1. Siirto GitHubiin ja Claude Codeen, koodi jaetaan tiedostoihin, peli toimii kuten ennen.
2. Testi: yksi GLB (viikinki) r128:lla ja adapterilla.
3. Tyyliohje ja 10 ensimmäistä mallia (kohta 6).
4. (Myöhemmin) three.js-päivitys omana haaranaan.

---

### Lähteet (tarkistettu 12/2026)
- Tripo: [hinnat](https://www.tripo3d.ai/pricing), [Smart Mesh P1.0](https://www.tripo3d.ai/blog/introducing-smart-mesh-v1), [lisenssiopas](https://www.tripo3d.ai/game-development/3d-assets-license-game-development)
- Meshy: [hinnat](https://meshy.ai/pricing), [krediitit ja lisenssit](https://docs.meshy.ai/pricing), [animaatio-ohje](https://docs.meshy.ai/en/webapp/guides/animate), [low-poly](https://www.meshy.ai/features/low-poly)
- Rodin: [Scenario-opas](https://help.scenario.com/articles/6155258011-rodin-hyper3d-models-the-essentials), [WaveSpeed-hinnoittelu](https://wavespeed.ai/models/hyper3d/rodin-v2.5/text-to-3d)
- Hunyuan / Hy3D: [Hy3D 3.6 ja EU-lisenssi](https://www.i-scoop.eu/tencent-hy3d-3-6/), [lisenssiteksti](https://huggingface.co/tencent/Hunyuan3D-2/blob/main/LICENSE)
- Higgsfield: [Blender-lisäosa](https://higgsfield.ai/blog/higgsfield-blender-plugin), [3D Jutsu](https://higgsfield.ai/blog/higgsfield-3d-jutsu), [GPT-6 Astra -esittely](https://runtimewire.com/article/higgsfield-gpt-6-astra-blender-2d-artwork-3d-model)
- OpenAI: [GPT-6.3 Astra](https://openai.com/index/introducing-gpt-6-3-astra/), [mallijulkaisut](https://help.openai.com/en/articles/9624314-model-release-notes)
- Blender: [5.2 LTS](https://www.blender.org/releases/5-2/), [Blender 5 peligrafiikalle](https://app.cinevva.com/guides/blender-5-for-game-artists)
- Mixamo: [Adobe UKK](https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html); vaihtoehdot: [Cinevva-opas](https://app.cinevva.com/guides/free-character-animations-rigging)
- AccuRIG 2: [CG Channel](https://www.cgchannel.com/2025/07/rig-and-animate-3d-characters-for-free-with-accurig-2-0/)
- Cascadeur: [hinnat](https://cascadeur.com/plans)
- Quaternius / KayKit: [KayKit-animaatiot](https://kaylousberg.itch.io/kaykit-character-animations), [Quaternius CC0](https://opengameart.org/content/all-cc0-uploader-quaternius)
- Sloyd: [arvio](https://aiagentsquare.com/agents/sloyd-ai)
- three.js: [examples/js poistettu r148:ssa](https://discourse.threejs.org/t/the-examples-js-directory-will-be-removed-with-r148/45349/25), [r186](https://cgworld.jp/flashnews/01-202610-Threejs-r186.html), [migraatio-opas](https://github.com/mrdoob/three.js/wiki/Migration-Guide)
- gltf-transform: [CLI](https://www.npmjs.com/package/@gltf-transform/cli)
