# Avoin versio (Cloudflare)

Osoite: https://pohjolan-polku.pohjola-pelit.workers.dev – kuka tahansa voi pelata, tiliä ei tarvita.
Julkaistu 31.12.2026 Leon Cloudflare-tilille (ilmaisversio), Worker `pohjolan-polku`.

- **Tiedostot:** `node tools/kokoa-avoin.mjs` kokoaa pelin kansioon `cloudflare/julkaisu/`. Kansio on gitignoroitu, koska siinä on Envato-äänet. Se tarvitsee paikalliset kansiot `assets/aanet/paketit/` ja `assets/video/`.
- **Moninpeli:** `cloudflare/palvelin.js`, yksi Durable Object pelikoodia kohden (`/huone/<KOODI>`). Se välittää pelaajien tilat eikä tallenna mitään. Enintään 8 pelaajaa.
- **Selainpuoli:** `src/verkko-avoin.js` antaa `src/net.js`:lle saman rajapinnan kuin Clauden `room`. Se on käytössä vain, kun `window.claude` puuttuu, joten Claude-versio ei muutu.

## Päivitys

```bash
node tools/kokoa-avoin.mjs && cd cloudflare && npx wrangler@4.177.0 deploy
```

Kirjautuminen (`wrangler login`) vaatii oikean päätteen, ja Leo tai Jaakko hyväksyy sen selaimessa.

## Ilmaiskiintiö

Rajat päivässä: 100 000 pyyntöä (20 saapuvaa WebSocket-viestiä = 1 pyyntö) ja 13 000 GB-s. Kiintiö nollautuu klo 00.00 UTC. Kun se täyttyy, moninpeli lakkaa toimimasta siltä päivältä, mutta yksinpeli toimii eikä laskua tule.

- Yksin huoneessa ei lähetetä mitään.
- Muuttumatonta tilaa ei lähetetä uudelleen (mitattu paikallaan 0/s).
- Lähekkäin liikkuessa tahti on noin 9/s, ja jos kaikki muut ovat yli 220 m päässä, 2/s.
- Hiljainen huone nukkuu (hibernation), eikä kuluta aikaa.

Laskettuna: 2 pelaajaa jatkuvasti liikkeessä lähekkäin noin 29 h/pv, 4 pelaajaa noin 15 h, 8 pelaajaa noin 8 h (kaikki huoneet yhteensä).

## Tunnettua

- Kun pelaaja yhdistää uudelleen samalla tunnuksella, palvelin ei sulje vanhaa soketta näkyvästi (koodi 4002 ei tule perille). Vanha soketti ohitetaan, joten siitä ei ole haittaa.
- Testattu kahdella selaimella samalla koneella, ei vielä kahdella oikealla pelaajalla eri verkoissa.
