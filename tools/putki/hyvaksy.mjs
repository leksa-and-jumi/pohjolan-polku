// Siirtää Leon hyväksymän mallin peliin.
// Kopioi assets/staging/<id>/<id>.glb → assets/models/<id>.glb ja päivittää manifestin
// (tila "hyvaksytty", tiedosto, pvm).
//
// AJA VASTA, KUN LEO ON KATSONUT MALLIN MALLISTUDIOSSA JA SANONUT "HYVÄKSYN".
//
// Käyttö (tools-kansiossa):
//   node putki/hyvaksy.mjs viikinki --kylla
// Liput:
//   --kylla            Pakollinen: vahvistaa, että Leo on hyväksynyt mallin.
//   --kuivaharjoitus   Näyttää, mitä tehtäisiin, mutta ei muuta mitään.
//   --pakota           Hyväksyy, vaikka tarkistus olisi punainen (vain Leon luvalla).
//   --muistiinpano "x" Lisää tekstin manifestin muistiinpanoihin.
//   --manifesti polku  Toinen manifesti (testeihin).
//   --juuri polku      Toinen assets-kansion juuri (testeihin). Oletus: repon juuri.

import fs from 'node:fs';
import path from 'node:path';
import { analysoi, vertaa } from './tarkista.mjs';
import {
  lueLiput, tarkistaId, lueManifesti, kirjoitaManifesti, etsiMalli, lueJson, tanaan,
  REPO, MANIFESTI, LUUKARTAT, KLIPIT, vihrea, punainen, keltainen, kt,
} from './yhteiset.mjs';

async function main() {
  const l = lueLiput(process.argv.slice(2));
  const id = tarkistaId(l._[0] || l.id);
  const juuri = l.juuri ? path.resolve(l.juuri) : REPO;
  const staging = path.join(juuri, 'assets', 'staging', id, `${id}.glb`);
  const kohde = path.join(juuri, 'assets', 'models', `${id}.glb`);
  const manifestiPolku = l.manifesti ? path.resolve(l.manifesti) : MANIFESTI;
  const rel = (p) => path.relative(juuri, p).split(path.sep).join('/');

  const manifesti = lueManifesti(manifestiPolku);
  const malli = etsiMalli(manifesti, id);
  if (!malli) throw new Error(`Mallia "${id}" ei ole manifestissa.`);
  if (!fs.existsSync(staging)) throw new Error(`Staging-tiedostoa ei ole: ${rel(staging)}. Aja ensin siivoa.py ja optimoi.mjs.`);

  // Viimeinen tarkistus ennen peliin siirtoa.
  const raportti = await analysoi(staging);
  const v = vertaa(raportti, malli, lueJson(LUUKARTAT), lueJson(KLIPIT));
  console.log(`Malli: ${malli.nimi} (${id})`);
  console.log(`  ${rel(staging)}: ${raportti.kolmiot} kolmiota, ${kt(raportti.tavut)}, ${raportti.animaatiot.length} klippiä`);
  for (const x of v.varoitukset) console.log(keltainen('  ! ' + x));
  for (const x of v.virheet) console.log(punainen('  ✗ ' + x));
  if (!v.ok && !l.pakota) {
    throw new Error('Tarkistus on punainen. Korjaa malli tai aja --pakota (vain jos Leo hyväksyy budjetin ylityksen).');
  }

  if (!l.kylla) {
    console.log(keltainen('\nEi tehty mitään. Tämä siirtää mallin peliin.'));
    console.log('Aja uudelleen lipulla --kylla vasta, kun Leo on katsonut mallin Mallistudiossa ja hyväksynyt sen.');
    process.exitCode = 1;
    return;
  }

  const muutos = {
    tila: 'hyvaksytty',
    tiedosto: `assets/models/${id}.glb`,
    pvm: tanaan(),
  };
  console.log(`\nKopioidaan ${rel(staging)} → ${rel(kohde)}`);
  console.log(`Manifesti: tila "${malli.tila}" → "hyvaksytty", pvm ${muutos.pvm}`);
  if (l.kuivaharjoitus) {
    console.log(keltainen('Kuivaharjoitus: mitään ei muutettu.'));
    return;
  }

  fs.mkdirSync(path.dirname(kohde), { recursive: true });
  fs.copyFileSync(staging, kohde);
  Object.assign(malli, muutos);
  if (typeof l.muistiinpano === 'string') {
    malli.muistiinpanot = [malli.muistiinpanot, `${muutos.pvm}: ${l.muistiinpano}`].filter(Boolean).join('\n');
  }
  kirjoitaManifesti(manifesti, manifestiPolku);
  console.log(vihrea(`Valmis! ${malli.nimi} on nyt pelin malli (${rel(kohde)}).`));
  console.log('Muista: git add assets/models assets/manifest.json && git commit');
}

main().catch((e) => {
  console.error(punainen('Virhe: ' + e.message));
  process.exitCode = 2;
});
