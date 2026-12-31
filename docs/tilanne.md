# Pohjolan polku – tilanne ja jatko-ohje

Päivitetty 2026-12-31. Tämä on lähtöpiste uudelle sessiolle tai agentille.

## Haarat

- `3d-hahmot-ja-assetit`: työhaara. Uudet tehtävät haaroitetaan tästä.
- `main`: julkaistu peli. Kelataan eteenpäin (fast-forward) `3d-hahmot-ja-assetit`:iin aina julkaisun jälkeen. Molemmat ovat nyt samassa commitissa.
- `tehtava/<nimi>`: yksi tehtävä per haara. Kaikki tähänastiset on yhdistetty, ja ne säilytetään historiana. Älä poista niitä ilman Leon lupaa.
- `claude/aanimaailma-a7b23d`: äänimaailma-session haara. Se on yhdistetty.

**Työtapa.**
1. Agentti tekee työn omassa worktreessään haarassa `tehtava/<nimi>`.
2. Agentti commitoi ja pushaa: `git -c push.negotiate=true push -u origin <haara>`. Agentti ei yhdistä.
3. Orkestroija tarkistaa työn: `npm run testaa` ja `node --check src/*.js`, diff ja selaintesti.
4. Orkestroija yhdistää haaran (`--no-ff`), pushaa ja päivittää artifaktin.

**Älä koskaan:**
- force-pushaa
- poista haaroja tai muuta repon näkyvyyttä ilman lupaa
- lue tai commitoi `.meshy-api-key`-tiedostoa
- vie Envaton raakatiedostoja, ääniä tai videoita gittiin

## Artifaktit

**Peli:** slug `2c32195f-52ee-4520-9713-046354cbf2bd`, osoite https://claude.ai/artifact/6TXwZ1QSeqGc9rZbiMx9Rv. Jaettu kavereille, joten älä riko sitä.
- Päivitys tehdään `publish_files`-työkalulla patch-tilassa: lähetä vain muuttuneet tiedostot ja hae tuore `base_version` (`get_artifact`).
- GLB-mallit ovat blobeina. Avaimet ovat tiedostossa `tools/peli-blobit.json`, joka julkaistaan nimellä `blobit.json`.
- Uusi malli ladataan `upload_asset`-työkalulla, ja sen avain lisätään karttaan.
- `tools/julkaisulista-peli.mjs` kertoo, mitkä tiedostot kuuluvat julkaisuun.

**Avoin versio (ei artifakti):** https://pohjolan-polku.pohjola-pelit.workers.dev, Cloudflare Workers + Durable Objects, moninpeli ilman tiliä. Ohje: `docs/avoin-versio.md`. Claude-artifaktia ei päivitetty samalla: sieltä puuttuu `src/verkko-avoin.js` ja sen script-rivi. Seuraavassa päivityksessä lähetä yhdessä `index.html`, `src/net.js`, `src/i18n.js` ja `src/verkko-avoin.js`.

**Mallistudio:** slug `41b9bf50-723d-41e4-a0bf-c82a94e860f4`. Blobikartta on tiedostossa `tools/mallistudio/blobit.json`. Blobit ovat artifaktikohtaisia, eli pelillä ja studiolla on eri blob-id:t.

Viimeisimmät versiot: peli `1798685570-1c6b`, studio `1797669330-b183`.

## Putket

- **3D:** ohje on `docs/3d-putki.md`. Työkalut ovat kansiossa `tools/putki/`:
  - `konsepti.mjs`: konseptikuvat
  - `meshy.mjs`: Meshy-mallinnus
  - `siivoa.py`: siivous Blenderissä
  - `optimoi.mjs`: optimointi
  - `tarkista.mjs`: tarkistus
  - `aseet.py`: aseet
- **Meshy-krediitit:** vain orkestroija ajaa krediittejä kuluttavat kutsut. Agentit valmistelevat kehotteet.
- **Blender** on polussa `/Applications/Blender.app/Contents/MacOS/Blender`, ja sitä ajetaan ilman käyttöliittymää.
- **Traileri ja valikkovideo:** työkalut ovat kansiossa `tools/elokuva/`.
  - Lähdemedia on kansiossa `assets/source/elokuva/`. Se on gitignoroitu ja on vain tällä koneella.
  - `assets/video/valikko.mp4` on gitignoroitu, mutta se julkaistaan artifaktiin.
- **Äänet:** gitignoroitu kansio `assets/aanet/`. Lisenssit ovat tiedostossa `docs/aanilisenssit.md`.

## Pelissä nyt

- Meshyllä tehdyt mallit:
  - viikinki v2: kasvot, kankaan fysiikkaluut ja irralliset asusteet
  - viholliset: susi, peikot, vuoripeikko, jeti ja jäägolem (sama golem on violettina Kidevartija ja Kristallikolossi)
  - korppi Kraak
  - puut, kivet, kannot, luurangot ja marjapuskat
- 22 asetta: kirveet, miekat, kilvet, jousi ja vasara, sormiotteella.
- Varjojarl on Mustan metsän pomo (boss2). Sillä on 13 animaatioklippiä ja violetti hehku.
- Maasto ja vesi on uusittu, ja peli tähtää 60 FPS:ään: valojen karsinta, dynaaminen resoluutio ja grafiikka-asetus.
- Elokuvamainen päävalikko, jossa on trailerivideo, nahka- ja rautapaneelit sekä Alegreya-fontit.
- HUD ja pelin sisäiset ikkunat (valmistus, arkku ja uuni) ovat samassa tyylissä kuin valikko.
- Taistelu (`src/taistelu.js`):
  - olkakamera, jonka saa pois asetuksista
  - neljän iskun sarja ja syöksy kohteeseen
  - väistö: suunta + välilyönti tai V
  - vastaisku: hiiren oikea nappi keltaisen merkin aikana; punaisen iskun voi vain väistää
  - lopetusliike E horjuvaan viholliseen; pomo horjuu kolmesta vastaiskusta
  - puut muuttuvat harvaksi rasteriksi, kun ne jäävät taistelussa kameran eteen (`puuPeiteU`, `src/world.js`)
- Ruoanlaitto (`src/ruoka.js`): nuotion vieressä E, kuusi ateriaa. Ateria parantaa ja antaa 4–6 minuutin hyödyn, yksi kerrallaan. Nälkää ei ole. Q syö parhaan aterian, tai raakaa ruokaa, jos ateria vaikuttaa jo.
- Sivutehtävät (`src/sivut.js`): Kraak antaa yhden pienen tehtävän kerrallaan (28 erilaista, alueen mukaan), kun vasara on tehty. Palkkio on tavaraa tai aterioita. J vaihtaa tehtävän.
- Loppupomo on Kuilun Kita (`boss7`, `kuilupeto.glb`), Ryömijän iso sukulainen. Sydänten alttari on 2 m saapumispaikasta (`W6TULO`, `VOIDALT` tiedostossa `src/core.js`). Portaali on kiinni taistelun ajan (`updKuiluPortaali`, `src/world.js`). Jos peli suljetaan kesken taistelun, Valon sydän palautuu tallennukseen. Kaverin kanssa testaamatta.
- Kartta (`src/kartta.js`): M avaa. Jokaisella maailmalla on oma kartta, jossa näkyvät pomojen paikat, portaalit, sänky, kaverit ja tehtävän tavoite. Löytämätön maailma kertoo, miten sinne pääsee.
- Kompassi ohjaa oikealle portaalille, jos tavoite on toisessa maailmassa (`reittiKohde`).
- Kristallikehällä on korkea violetti valopylväs (`src/world.js`).
- Kielet: fi, en, sv, th.

## Keskeneräistä ja ideoita

- Varjojarl:
  - kutsuttujen luusotureiden syntyä ei ole testattu
  - varamallia (vanhaa jarlia) ei ole testattu
- Arkun tavaroilla ei ole pysyviä nimilappuja.
- Kehotteen "E"-näppäimellä ei ole omaa näppäinlaattaa.
- Taistelu-uudistusta ei ole testattu moninpelissä. Ajoitus ja vaikeustaso kaipaavat pelaajien palautetta.
- Jousen jänne on ohut.
- Ruotsin- ja thainkieliset käännökset kannattaisi tarkistuttaa äidinkielisellä.
- Trailerin v2-miksausta ei ole vielä kuunnellut ihminen.
- Vanhat havainnot:
  - kukkuloiden ruoho on vaaleaa
  - tuhkamaailma on yksitoikkoinen
  - juostessa oikea jalka liukuu hieman, koska Meshyn juoksuklipissä se on maassa vasenta hitaampi
  - oikeaa moninpeliä ei ole testattu
