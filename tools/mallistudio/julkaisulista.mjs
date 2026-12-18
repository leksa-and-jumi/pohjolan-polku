#!/usr/bin/env node
// Listaa Mallistudion claude.ai-artifaktiin julkaistavat tiedostot.
//
// Tulostaa JSON-listan [{"as":"index.html","path":"/abs/polku/index.html"}, ...]:
//  - studion tiedostot (index.html, studio.js, studio.css, testimalli.js) artifaktin juureen
//  - src/jousiluut.js artifaktin juureen nimellä jousiluut.js
//  - assets/manifest.json
//  - tools/putki/luukartat.json, jos se on olemassa
//  - jokainen manifestissa mainittu GLB, joka on olemassa, repopolullaan
// Testi-GLB:t (tools/mallistudio/testi/) eivät kuulu julkaisuun.
// Repon juuri päätellään tämän skriptin sijainnista. Ei riippuvuuksia.

import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const STUDIO = dirname(fileURLToPath(import.meta.url));
const JUURI = resolve(STUDIO, '..', '..');
const STUDION_TIEDOSTOT = ['index.html', 'studio.js', 'studio.css', 'testimalli.js'];
const MANIFESTI = 'assets/manifest.json';
const LUUKARTAT = 'tools/putki/luukartat.json';

const lista = [];
const nahty = new Set();
const onTiedosto = p => existsSync(p) && statSync(p).isFile();
function lisaa(as, path) {
  if (nahty.has(as)) return;
  nahty.add(as);
  lista.push({ as, path });
}

for (const t of STUDION_TIEDOSTOT) {
  const p = join(STUDIO, t);
  if (!onTiedosto(p)) { console.error(`Puuttuu: ${p}`); process.exit(1); }
  lisaa(t, p);
}
// Jousiluuratkaisija on pelin oma tiedosto (src/jousiluut.js); artifaktissa se on juuressa.
const JOUSILUUT = join(JUURI, 'src', 'jousiluut.js');
if (onTiedosto(JOUSILUUT)) lisaa('jousiluut.js', JOUSILUUT);

const manifestiPolku = join(JUURI, MANIFESTI);
if (!onTiedosto(manifestiPolku)) { console.error(`Manifestia ei löytynyt: ${manifestiPolku}`); process.exit(1); }
let manifesti;
try { manifesti = JSON.parse(readFileSync(manifestiPolku, 'utf8')); }
catch (e) { console.error(`Manifesti ei ole kelvollista JSONia: ${e.message}`); process.exit(1); }
lisaa(MANIFESTI, manifestiPolku);

const blobitPolku = join(STUDIO, 'blobit.json');
let blobit = {};
if (onTiedosto(blobitPolku)) { blobit = JSON.parse(readFileSync(blobitPolku, 'utf8')); lisaa('blobit.json', blobitPolku); }

const luukartat = join(JUURI, LUUKARTAT);
if (onTiedosto(luukartat)) lisaa(LUUKARTAT, luukartat);

for (const m of Array.isArray(manifesti.mallit) ? manifesti.mallit : []) {
  if (!m || typeof m.tiedosto !== 'string' || !m.tiedosto) continue;
  const as = normalize(m.tiedosto).split(sep).join('/');
  // vain repon sisäiset .glb-tiedostot, ei testi-GLB:itä
  if (as.startsWith('../') || as.startsWith('/') || !/\.glb$/i.test(as)) { console.error(`Ohitetaan ${m.id}: ${m.tiedosto}`); continue; }
  if (as.startsWith('tools/mallistudio/testi/')) continue;
  // Artifakti ei jaa .glb-tiedostoja tiedostoina: ne ladataan assets-tiedostoiksi (upload_asset),
  // ja niiden /_blob/-osoitteet kirjataan tiedostoon blobit.json. Tässä vain varoitetaan puuttuvista.
  const blobi = blobit[as];
  if (!blobi) console.error(`HUOM: ${as} puuttuu blobit.json:sta. Lataa se upload_assetilla ja lisää osoite.`);
}

console.log(JSON.stringify(lista, null, 2));
