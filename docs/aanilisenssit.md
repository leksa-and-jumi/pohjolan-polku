# Pelin äänet: Envato Elements -lisenssit

Pelin äänitehosteet ja musiikki ovat Envato Elementsistä. Ne on lisensoitu Elementsin lisenssillä
(Lifetime Commercial License) projektille **Pohjolan polku** Jaakon Elements-tilillä
(lisensoitu 18.12.2026). Lisenssitodistukset (PDF) saa Elementsistä: My Library → Downloads →
kohteen *Licenses* → *Pohjolan polku* → lataa todistus. Todistuksessa on lisenssikoodi.

**Tärkeää, koska repo on julkinen:** Envaton raakatiedostoja (wav/mp3/zip) tai niistä tehtyjä
äänitiedostoja ei laiteta gittiin. Ne ovat gitignoroiduissa kansioissa:

- `assets/source/aanet/` – Envaton alkuperäiset tiedostot
- `assets/aanet/` – peliin pakatut pienet .m4a-tiedostot (tehdään `python3 tools/aanet/kasittele.py`)

- `assets/aanet/paketit/` – samat äänet artifaktia varten: yksi JSON-paketti (base64) avainta kohden,
  koska artifaktin assets-blobit eivät hyväksy äänitiedostoja

Peli saa paketit claude.ai-artifaktin assets-blobeina (kartta `tools/peli-blobit.json`, nimet
`assets/aanet/<avain>.json`). Ilman tiedostoja peli käyttää vanhoja koodilla tehtyjä ääniä.

Elementsin lisenssi sallii kohteen käytön yhdessä lopputuotteessa (tässä: peli). Kohdetta ei saa
jakaa erillisenä tiedostona eikä sellaisessa muodossa, jossa joku muu voisi käyttää sitä omana
äänenään. Jos ääniä halutaan käyttää toisessa projektissa (esim. video pelistä on ok, mutta uusi
peli ei), se pitää lisensoida uudelleen sille projektille.

Todistuksen mukaan lisenssi on voimassa, jos lopputuote valmistuu (tässä: julkaistaan) Elements-tilauksen
ollessa voimassa; sen jälkeen lisenssi jatkuu lopputuotteen koko eliniän, vaikka tilaus päättyisi.
Uudet äänet pitää siis lisensoida ja julkaista pelissä, kun tilaus on voimassa.

| Pelin avain | Envaton kohde | Tekijä | Envaton id | Lisenssikoodi | Mihin pelissä |
|---|---|---|---|---|---|
| susi_ulvonta | Wolf Howl | LDj_Audio | 3871ac0d-e45e-4756-a9df-3a14a70f3c3a | HV7Y94P8BQ | sudet ulvovat öisin kaukana |
| askel_lumi | Footsteps Snow | GameChestAudio | 1c5d1cdd-7e51-4357-a645-b207c3eedc3f | HQNL97B3E4 | askeleet Huurremaassa |
| askel_maa | Footsteps Grass | GameChestAudio | 2eda0cf0-6b01-457e-b8d0-b7bc162331b0 | 45E3N6XSKB | askeleet saarella (ruoho, maa) |
| askel_puu | Footsteps Boots on Wooden Floor | lokohighman | 14a6345e-f9bb-4597-a9cc-516f5cf9aa1f | QFK6D7VA3P | askeleet rakennetulla lattialla |
| askel_kivi | Footsteps Gravel | GameChestAudio | faa5927e-6269-4a04-bca3-3af933ca2ca2 | 6LWGHM9FXZ | askeleet kivikossa, vuorilla, Tuhkamaassa ym. |
| askel_vesi | Footsteps Water | GameChestAudio | aaa4b546-4768-454d-bbd4-d940ecba2c8a | QH95VNA2EY | kahlaaminen matalassa vedessä |
| amb_metsa | Forest Daytime Ambience Birds | WistanSound | c874ed06-c0d1-4115-bcd7-3c1695bda5c1 | 78PFQX2SLK | metsä päivällä (taustaääni) |
| amb_tuuli | Cold Wind Winter Ambience Loop | TibaSFX | c4fbb4e8-5257-486e-a441-dd257ebc01ae | LHP9CJZFU2 | tuuli (voimakkaampi ylhäällä ja Huurremaassa) |
| amb_meri | Sea Waves On a Rocky Shore 1 | MountainAudio | d52921a5-c848-4f73-9007-7e01a67d2d4d | KW9JLZ2MR4 | meri saaren rannoilla |
| amb_yo | Tawny Owls And Crickets At Night Loop | FxProSound | 1edc1f1d-43a3-4f75-af8a-9282de5eeca6 | KEBQ5TSUDP | yö (pöllöt, sirkat) |
| amb_nuotio | Crackling Small Campfire Loop | FxProSound | 761fcf64-898a-40f9-8d2e-e1b0f6b23a0a | QD9Z375FGC | nuotion rätinä lähellä nuotiota |
| amb_mustametsa | Drone Strange Forest | ARCHIMUSIC | f4e73047-c86a-4c4f-bb8b-e2d327b70928 | 8SLPVWNMRE | Musta metsä, Kuilu ja Usvasuo |
| puu_kaatuu, puu_maahan | Tree Falling | GameChestAudio | d88d356c-57c6-4a85-8ddd-77766481451e | ZG8HWTS7R5 | puu kaatuu, rungon tömähdys, purku |
| kirves_puu, vasara | Axe Chopping Wood | GameChestAudio | 76e0e0e5-5256-4f9f-a30a-f86be4e3c9dc | DKU46YBWNZ | kirves puuhun, rakentaminen vasaralla |
| kivi_hajoaa | Rock Debris | GameChestAudio | 166fb9fb-eedc-42e8-975e-18175c4d7760 | MB8WYR25P4 | kivi hajoaa |
| hakku_kivi | Pickaxe | GameChestAudio | 2b0c3405-7ae9-4b07-8155-b66806a09fb1 | VJFSA8XU9K | kiven ja malmin louhinta |
| miekka_osuma | Sword Hit | GameChestAudio | a1dd57ab-029f-4d01-940b-f9477c766489 | AC2FRXUSEJ | osuma viholliseen |
| heilautus | Sword Whoosh | GameChestAudio | 0b9a5c50-8209-4c7e-aab1-54d701089f5b | LB8Y6NFQJW | lyönti ohi, vihollisten lyönnit ja heitot |
| jousi_veto, jousi_laukaus, nuoli_osuu | Bow and Arrow Shooting a Target | AetherFX | 2022ce5e-89ec-4b5c-a4df-c365d934cfaf | Z6HLTWKCGN | jousi |
| kilpi_torjunta | Shield Hit | GameChestAudio | 5c097f3b-5b1c-47f2-a21a-78923527f57e | JQR3DP4FMZ | kilpitorjunta |
| peikko_murina | Orc Ogre Attack Grunt | TibaSFX | 1fe9a591-07eb-431c-b051-d792fc8452c7 | 8A3SJ5EPY6 | peikot, yeti, golemi |
| susi_murina | Wolf Vicious Growls and Snarls | HollywoodEdge | c5ac6aea-dade-4ac0-aa18-34d6e3644a20 | 9C5QYRZ24M | sudet, varjosudet, laavakoirat |
| peikko_kuolee | Monster Death | applehillstudios | 192ab190-c8c1-4658-a5fd-b5f69ace3a11 | 8NLWR7S6K2 | peikon ja vuoripeikon kuolema |
| susi_kuolee | Hellhound Monster Death 1 Dog Wolf Creature | Ghetty | c62a1d04-cb0d-498a-a8ac-2c4f5f5d0277 | VTYFPUSQ3M | suden kuolema |
| luut_kalina | Creature Sea Skeleton Warrior Undead Bones Break Scrape Rattle Light Debris 01 | Ghetty | 113d0127-89da-4e12-b891-4919902c4a3d | RBSYCJ39QL | luurangot, luusoturit, zombit |
| pomo_karjunta | Giant Monster | GameChestAudio | ce32accb-dbdf-4f68-a481-b70d44e1346f | XPZ3KV82YM | pomojen karjunnat |
| maa_jysahtaa | Body Hits Huge Giant Slamming Impacts | prosoundfx | 54ec6ad7-b079-4a13-b834-c9e4c42e8dc8 | G2RJ57UXPB | pomon iskut ja tömistykset maahan |
| korppi | Crow Raven Caw Bird Call | AetherFX | 0f51f171-9829-414b-bf60-9d7c54588150 | Z823YLF67J | vinkkikorppi, jäälepakot |
| syo | Apple Bite | TibaSFX | 244b293d-1977-4c6b-809c-fdbc495cc207 | KU47J2A5NL | marjan syöminen |
| pelaaja_kipu, pelaaja_kuolee | Male Voice Hurt Die | musicstuffs | b74d8e22-97a7-41d1-90eb-552cf4ba2e5b | E9BWMJLYGA | pelaaja saa osuman / kaatuu |
| ui_tehtava | Quest Complete | GameChestAudio | 8adc780f-9701-4aef-91c3-fb00d6ec6284 | M3KWX5YPQN | tehtävä suoritettu |
| ui_klik | UI CLICK Wood Generic 01 | SmartSoundFX | 600b8e57-e142-4d27-8a12-9b6ea46dafe7 | QTWK3GBHLP | valikkonapit |
| ui_valmistus | Craft Item | GameChestAudio | f4180e2d-50cd-4f92-8db3-cf76462422cc | E3TJUVAWY7 | esine valmistettu |
| arkku_auki | Wooden Chest Container Open and Close | AetherFX | 2810dbd1-d850-4586-a1aa-cbe01b4ba7bd | W3GVNDFRXT | arkun avaus |
| keraa | War UI Inventory Backpack Small Item Pickup 2 | ESMTeam | a7c060d7-5454-43e1-87ba-c899d24ee15b | N4FQGYECP5 | tavaran poiminta |
| mus_rauha | Nordic Motive | ollmah | 97d23a96-d9c6-485e-8f1b-0b2a55dc0362 | SBJAHRY92W | rauhallinen musiikki |
| mus_rauha | Nordic | FlorewsMusic | 1b1ccfeb-9ed2-41ca-bc73-52fcca80dae0 | NGMTK9Z4C6 | rauhallinen musiikki |
| mus_taistelu | Viking Stomp Drums | SATURN_MUSIC | 28859504-dfc1-4a6b-bd45-fbfd31c00f23 | B4FCQVDHJT | taistelumusiikki |
| mus_pomo | Boss Battle Video Game Loop | DariusMusicProduction | 66ceb297-a972-4071-a964-8b29caa4f3fd | X7FTAWZSV3 | pomotaistelun musiikki |

Envaton sivu kohteelle: `https://app.envato.com/sound-effects/<id>` (musiikki: `https://app.envato.com/music/<id>`).
