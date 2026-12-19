// Optimoi siivotun GLB:n selainta varten ja vie sen stagingiin.
//
// Käyttö (tools-kansiossa):
//   node putki/optimoi.mjs --id viikinki
//     sisään: assets/source/viikinki/viikinki-siivottu.glb
//     ulos:   assets/staging/viikinki/viikinki.glb  (+ manifestiin tila "staging")
//   node putki/optimoi.mjs --sisaan a.glb --ulos b.glb --tekstuuri 1024
//
// Liput:
//   --pakkaus meshopt|draco|ei   Oletus "ei", kunnes on varmistettu, että pelin r128 purkaa meshoptin.
//   --tekstuuri N                Tekstuurien maksimikoko (oletus: manifestin budjetti, muuten 1024).
//   --sivukartat N               Normaali-, metallic-roughness- ja occlusion-kartat enintään N² (esim. 1024), väri
//                                --tekstuuri-koossa. Peli ei käytä metallisuutta, ja normaalikartta kestää pienennyksen.
//   --kuvamuoto sailyta|jpeg|png|webp   Oletus "sailyta". (webp vaatii r128:ssa EXT_texture_webp-tuen: testaa ensin.)
//   --laatu 1-100                JPEG/WebP-laatu (oletus 85).
//   --karsi-kanavat              Poista animaatiokanavat, joiden arvo on koko klipin ajan sama kuin luun
//                                lepoasento (häviötön; esim. jousiluut ja silmäluut, joita klipit eivät liikuta).
//   --kvantisoi                  Verkon kärjet kokonaisluvuiksi (KHR_mesh_quantization; three.js r128 tukee): sijainti 14,
//                                normaali 10, UV 12 bittiä. Pienentää staattisen verkon noin puoleen (aseet).
//   --harva                      Muotoavaimet (morph targets) harvoina accessoreina: vain liikkuvat
//                                verteksit tallennetaan (r128 GLTFLoader tukee sparse-accessoreita).
//   --lahde "teksti"             Kirjataan manifestiin (esim. "Meshy T2.5 + N1, rig mixamo").
//   --lisenssi "teksti"          Kirjataan manifestiin (esim. "Meshy Pro: yksityinen, kaupallinen käyttö").
//   --ei-manifestia              Älä päivitä manifestia.
//   --manifesti polku            Toinen manifesti (testeihin).
//   --juuri polku                Toinen assets-kansion juuri (testeihin). Oletus: repon juuri.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { MeshoptEncoder } from 'meshoptimizer';
import draco3d from 'draco3dgltf';
import { dedup, prune, resample, textureCompress, meshopt, draco, sparse, quantize } from '@gltf-transform/functions';
import { luoIO } from './tarkista.mjs';
import {
  lueLiput, tarkistaId, polut, lueManifesti, kirjoitaManifesti, etsiMalli, suhteellinen,
  REPO, MANIFESTI, vihrea, keltainen, punainen, kt,
} from './yhteiset.mjs';

const PAKKAUKSET = ['meshopt', 'draco', 'ei'];
const KUVAMUODOT = ['sailyta', 'jpeg', 'png', 'webp'];

export async function optimoi({ sisaan, ulos, tekstuuri = 1024, pakkaus = 'ei', kuvamuoto = 'sailyta', laatu = 85, harva = false, karsiKanavat = false, kvantisoi = false, sivukartat = 0 }) {
  if (!PAKKAUKSET.includes(pakkaus)) throw new Error(`--pakkaus pitää olla ${PAKKAUKSET.join('|')}`);
  if (!KUVAMUODOT.includes(kuvamuoto)) throw new Error(`--kuvamuoto pitää olla ${KUVAMUODOT.join('|')}`);
  const io = await luoIO();
  await MeshoptEncoder.ready;
  io.registerDependencies({
    'meshopt.encoder': MeshoptEncoder,
    'draco3d.encoder': await draco3d.createEncoderModule(),
  });

  const doc = await io.read(sisaan);
  const vaiheet = [
    dedup(),
    // keepExtras: tyhjät kiinnityspiste-nodet (esim. kiinnitys_puukko_kasi) ovat lehtiä ilman verkkoa;
    // ne merkitään extrasilla, jotta prune ei poista niitä.
    prune({ keepExtras: true }),
    resample(), // poistaa animaatioista turhat avainkehykset (häviötön)
  ];
  // JPEG mozjpeg-kooderilla: noin 25 % pienempi samalla laadulla (sama purku selaimessa)
  const kooderi = kuvamuoto === 'jpeg' ? mozjpegSharp : sharp;
  const muoto = kuvamuoto !== 'sailyta' ? { targetFormat: kuvamuoto } : {};
  const SIVU = /^(normalTexture|metallicRoughnessTexture|occlusionTexture)$/;
  if (sivukartat > 0 && sivukartat < tekstuuri) {
    vaiheet.push(
      textureCompress({ encoder: kooderi, slots: SIVU, resize: [sivukartat, sivukartat], ...muoto, quality: laatu }),
      textureCompress({ encoder: kooderi, slots: /^(?!(normalTexture|metallicRoughnessTexture|occlusionTexture)$)/, resize: [tekstuuri, tekstuuri], ...muoto, quality: laatu }),
    );
  } else {
    // vain pienentää, ei suurenna
    vaiheet.push(textureCompress({ encoder: kooderi, resize: [tekstuuri, tekstuuri], ...muoto, quality: laatu }));
  }
  if (karsiKanavat) vaiheet.push(karsiVakiokanavat(), prune({ keepExtras: true }));
  if (harva) vaiheet.push(sparse({ ratio: 0.5 }));
  if (kvantisoi) vaiheet.push(quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12 }));
  if (pakkaus === 'meshopt') vaiheet.push(meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  if (pakkaus === 'draco') vaiheet.push(draco({ method: 'edgebreaker' }));
  await doc.transform(...vaiheet);

  fs.mkdirSync(path.dirname(ulos), { recursive: true });
  await io.write(ulos, doc);
  return { ennen: fs.statSync(sisaan).size, jalkeen: fs.statSync(ulos).size };
}

/** sharp, jonka JPEG-koodaus käyttää mozjpegiä (gltf-transform antaa vain quality-asetuksen). */
function mozjpegSharp(kuva, asetukset) {
  const s = sharp(kuva, asetukset);
  const toFormat = s.toFormat.bind(s);
  s.toFormat = (muoto, o = {}) => toFormat(muoto, muoto === 'jpeg' ? { ...o, mozjpeg: true } : o);
  return s;
}

/**
 * Poistaa animaatiokanavat, joiden jokainen avainkehys on (lähes) sama kuin kohdeluun lepo-TRS.
 * Häviötön: three.js jättää animoimattoman ominaisuuden lepoarvoonsa.
 */
function karsiVakiokanavat(toleranssi = 1e-5) {
  return (doc) => {
    let poistettu = 0;
    for (const anim of doc.getRoot().listAnimations()) {
      for (const kanava of anim.listChannels()) {
        const solmu = kanava.getTargetNode();
        const polku = kanava.getTargetPath();
        if (!solmu || !['translation', 'rotation', 'scale'].includes(polku)) continue;
        const lepo = polku === 'translation' ? solmu.getTranslation() : polku === 'rotation' ? solmu.getRotation() : solmu.getScale();
        const ulos = kanava.getSampler().getOutput().getArray();
        const n = lepo.length;
        let vakio = true;
        for (let i = 0; i < ulos.length && vakio; i += n) {
          let samaEtumerkki = true, vastaEtumerkki = true;
          for (let k = 0; k < n; k++) {
            if (Math.abs(ulos[i + k] - lepo[k]) > toleranssi) samaEtumerkki = false;
            if (Math.abs(ulos[i + k] + lepo[k]) > toleranssi) vastaEtumerkki = false;
          }
          // kvaternionilla q ja -q ovat sama kierto
          if (!samaEtumerkki && !(polku === 'rotation' && vastaEtumerkki)) vakio = false;
        }
        if (vakio) { kanava.dispose(); poistettu++; }
      }
      for (const s of anim.listSamplers()) if (!s.listParents().some((p) => p.propertyType === 'AnimationChannel')) s.dispose();
    }
    console.log(`  Poistettu ${poistettu} vakioanimaatiokanavaa.`);
  };
}

async function main() {
  const l = lueLiput(process.argv.slice(2));
  const id = l.id ? tarkistaId(l.id) : null;
  const juuri = l.juuri ? path.resolve(l.juuri) : REPO;
  const p = id ? polut(id, juuri) : null;
  const rel = (x) => suhteellinen(x, juuri);
  const sisaan = path.resolve(l.sisaan || p?.siivottu || '');
  const ulos = path.resolve(l.ulos || p?.staging || '');
  if (!l.sisaan && !id) throw new Error('Anna --id tai --sisaan ja --ulos.');
  if (!l.ulos && !id) throw new Error('Anna --ulos.');
  if (!fs.existsSync(sisaan)) throw new Error(`Tiedostoa ei löydy: ${sisaan}`);

  const manifestiPolku = l.manifesti ? path.resolve(l.manifesti) : MANIFESTI;
  const manifesti = fs.existsSync(manifestiPolku) ? lueManifesti(manifestiPolku) : null;
  const malli = id && manifesti ? etsiMalli(manifesti, id) : null;
  const tekstuuri = Number(l.tekstuuri || malli?.budjetti?.tekstuuri || 1024);
  const pakkaus = l.pakkaus || 'ei';

  console.log(`Optimoidaan ${rel(sisaan)} → ${rel(ulos)}`);
  console.log(`  tekstuuri ≤ ${tekstuuri}²${l.sivukartat ? ` (normaali- ja metallic-roughness-kartat ≤ ${l.sivukartat}²)` : ''}, pakkaus: ${pakkaus}, kuvamuoto: ${l.kuvamuoto || 'sailyta'}`);
  if (pakkaus !== 'ei') console.log(keltainen(`  ! ${pakkaus}-pakkaus: varmista, että peli (three.js r128) osaa purkaa sen.`));
  const { ennen, jalkeen } = await optimoi({
    sisaan, ulos, tekstuuri, pakkaus,
    kuvamuoto: l.kuvamuoto || 'sailyta',
    laatu: Number(l.laatu || 85),
    harva: Boolean(l.harva),
    karsiKanavat: Boolean(l['karsi-kanavat']),
    kvantisoi: Boolean(l.kvantisoi),
    sivukartat: Number(l.sivukartat || 0),
  });
  console.log(vihrea(`  Valmis: ${kt(ennen)} → ${kt(jalkeen)}`));

  // Manifesti päivitetään vain, kun tulos menee mallin omaan staging-kansioon.
  if (id && manifesti && !l['ei-manifestia'] && ulos === path.resolve(p.staging)) {
    if (!malli) {
      console.log(keltainen(`  ! Mallia "${id}" ei ole manifestissa, joten sitä ei päivitetty. Lisää se ensin.`));
    } else {
      if (malli.tila === 'hyvaksytty') {
        console.log(keltainen('  ! Malli on jo hyväksytty. Uusi ehdokas on stagingissa. Pelin malli vaihtuu vasta, kun Leo hyväksyy tämän (hyvaksy.mjs).'));
      } else {
        malli.tila = 'staging';
        malli.tiedosto = rel(ulos);
      }
      if (typeof l.lahde === 'string') malli.lahde = l.lahde;
      if (typeof l.lisenssi === 'string') malli.lisenssi = l.lisenssi;
      kirjoitaManifesti(manifesti, manifestiPolku);
      console.log(`  Manifesti päivitetty: ${id} → tila "${malli.tila}".`);
    }
  }
  console.log('Seuraavaksi: node putki/tarkista.mjs ' + (id ? `--id ${id}` : rel(ulos)));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  main().catch((e) => {
    console.error(punainen('Virhe: ' + e.message));
    process.exitCode = 2;
  });
}
