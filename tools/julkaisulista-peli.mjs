#!/usr/bin/env node
// Listaa pelin (Pohjolan polku) claude.ai-artifaktiin julkaistavat tiedostot.
//
// Tulostaa JSON-listan [{"as":"index.html","path":"/abs/polku/index.html"}, ...]:
//  - index.html
//  - kaikki src/-kansion tiedostot (js, css)
//  - muut index.html:n viittaamat paikalliset tiedostot (script src, link href), jos niitä tulee lisää
//  - tools/peli-blobit.json nimellä blobit.json, jos se on olemassa
//  - maastotekstuurit assets/textures/*.jpg tavallisina tiedostoina (src/maasto.js; ~1,9 Mt). Jos kartassa
//    on niille /_blob/-osoite, peli käyttää sitä; muuten suhteellista polkua.
//  - valikon juliste ja muut kuvat assets/kuvat/*.jpg (src/valikko.js, index.html; repossa)
//  - valikon käyttöliittymätekstuurit ja -koristeet assets/kuvat/ui/*.{jpg,webp} (src/style.css; repossa)
//  - valikon taustavideo assets/video/valikko.mp4, JOS se on olemassa (gitignoroitu, tehdään työkalulla
//    tools/elokuva/valikkovideo.py). Jos kartassa on avain assets/video/valikko.mp4 (/_blob/-osoite), peli hakee
//    videon sieltä eikä tiedostoa tarvitse julkaista tavallisena tiedostona. Ilman videota valikko näyttää julisteen.
//
// GLB-malleja EI listata: artifakti ei jaa .glb-tiedostoja tavallisina tiedostoina, ja julkaisu hylkää ne.
// Mallit (assets/models/*.glb) ladataan artifaktin assets-tiedostoiksi (upload_asset), ja niiden
// /_blob/<id>-osoitteet kirjataan tiedostoon tools/peli-blobit.json muodossa
//   { "assets/models/kuusi-a.glb": "/_blob/<id>", ... }
// Peli (src/assets.js) lukee kartan ja hakee mallit blob-osoitteista. Jokaisesta assets/models/*.glb-
// tiedostosta, joka puuttuu kartasta, tulostetaan varoitus stderriin.
// Äänet ovat samoin blobeja: assets/aanet/paketit/<avain>.json -> kartan avain assets/aanet/<avain>.json.
// Ei mukana: tools/, docs/, assets/source/, assets/staging/.
// Repon juuri päätellään tämän skriptin sijainnista. Ei riippuvuuksia.

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const JUURI = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const BLOBIT = join(JUURI, 'tools', 'peli-blobit.json');
const KIELLETYT = ['tools/', 'docs/', 'assets/source/', 'assets/staging/'];

const lista = [];
const nahty = new Set();
const onTiedosto = (p) => existsSync(p) && statSync(p).isFile();
function lisaa(as) {
  if (nahty.has(as)) return;
  if (KIELLETYT.some((k) => as.startsWith(k))) { console.error(`Ohitetaan ${as}: ei kuulu pelin julkaisuun`); return; }
  if (/\.glb$/i.test(as)) { console.error(`Ohitetaan ${as}: GLB:t julkaistaan blob-tiedostoina`); return; }
  const p = join(JUURI, as);
  if (!onTiedosto(p)) { console.error(`Puuttuu: ${as}`); process.exitCode = 1; return; }
  nahty.add(as);
  lista.push({ as, path: p });
}

lisaa('index.html');
for (const t of readdirSync(join(JUURI, 'src')).sort()) if (!t.startsWith('.') && onTiedosto(join(JUURI, 'src', t))) lisaa('src/' + t);

// Maastotekstuurit (src/maasto.js): kuvatiedostot julkaistaan sellaisinaan
const tekstuurit = join(JUURI, 'assets', 'textures');
if (existsSync(tekstuurit)) for (const t of readdirSync(tekstuurit).sort()) if (/\.(jpe?g|png|webp)$/i.test(t)) lisaa('assets/textures/' + t);

// Valikon juliste (src/valikko.js): kuvat sellaisinaan
const kuvat = join(JUURI, 'assets', 'kuvat');
if (existsSync(kuvat)) for (const t of readdirSync(kuvat).sort()) if (/\.(jpe?g|png|webp)$/i.test(t)) lisaa('assets/kuvat/' + t);

// Valikon käyttöliittymämateriaalit (src/style.css: nahka, rauta, puu, pergamentti, kulmahelat, solmukoristeet; ~290 kt)
const uiKuvat = join(kuvat, 'ui');
if (existsSync(uiKuvat)) for (const t of readdirSync(uiKuvat).sort()) if (/\.(jpe?g|png|webp)$/i.test(t)) lisaa('assets/kuvat/ui/' + t);

// index.html:n paikalliset viittaukset (ulkoiset https://-osoitteet ja #-ankkurit ohitetaan)
const html = readFileSync(join(JUURI, 'index.html'), 'utf8');
for (const m of html.matchAll(/<(?:script|link)\b[^>]*\b(?:src|href)\s*=\s*["']([^"']+)["']/gi)) {
  const u = m[1];
  if (/^[a-z][a-z0-9+.-]*:|^\/\/|^#/i.test(u)) continue;
  lisaa(u.replace(/^\.\//, '').split(/[?#]/)[0]);
}

// Blob-kartta ja varoitukset puuttuvista malleista
let blobit = {};
if (onTiedosto(BLOBIT)) {
  try { blobit = JSON.parse(readFileSync(BLOBIT, 'utf8')); }
  catch (e) { console.error(`tools/peli-blobit.json ei ole kelvollista JSONia: ${e.message}`); process.exit(1); }
  nahty.add('blobit.json');
  lista.push({ as: 'blobit.json', path: BLOBIT });
}
const mallit = join(JUURI, 'assets', 'models');
if (existsSync(mallit)) {
  for (const t of readdirSync(mallit).sort()) {
    if (!/\.glb$/i.test(t)) continue;
    const as = 'assets/models/' + t, b = blobit[as];
    if (!(typeof b === 'string' && b.startsWith('/_blob/'))) console.error(`HUOM: ${as} puuttuu tools/peli-blobit.json:sta. Lataa se upload_assetilla ja lisää osoite.`);
  }
}

// Valikon taustavideo (valinnainen, gitignoroitu): tavallisena tiedostona, ellei blob-kartassa ole sille osoitetta
{
  const as = 'assets/video/valikko.mp4', b = blobit[as];
  if (typeof b === 'string' && b.startsWith('/_blob/')) { /* haetaan blobista */ }
  else if (onTiedosto(join(JUURI, as))) lisaa(as);
  else console.error(`HUOM: ${as} puuttuu (valinnainen). Valikko näyttää julisteen. Tee video: tools/elokuva/valikkovideo.py`);
}

// Äänet (src/aanet.js): assets/aanet/paketit/<avain>.json -> blob-kartan avain assets/aanet/<avain>.json
const paketit = join(JUURI, 'assets', 'aanet', 'paketit');
if (existsSync(paketit)) {
  for (const t of readdirSync(paketit).sort()) {
    if (!/\.json$/i.test(t)) continue;
    const as = 'assets/aanet/' + t, b = blobit[as];
    if (!(typeof b === 'string' && b.startsWith('/_blob/'))) console.error(`HUOM: ${as} puuttuu tools/peli-blobit.json:sta. Lataa assets/aanet/paketit/${t} upload_assetilla ja lisää osoite.`);
  }
}

console.log(JSON.stringify(lista, null, 2));
