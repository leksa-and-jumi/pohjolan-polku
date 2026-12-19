// Tarkistaa GLB:n ja vertaa sitä manifestin budjettiin.
//
// Käyttö (tools-kansiossa):
//   node putki/tarkista.mjs --id viikinki                 (tarkistaa assets/staging/viikinki/viikinki.glb)
//   node putki/tarkista.mjs polku/malli.glb --id viikinki (tarkistaa annetun tiedoston viikingin budjetilla)
// Lisäliput:
//   --manifesti polku   toinen manifesti (testeihin)
//   --json              tulostaa raportin JSON-muodossa
// Paluuarvo: 0 = vihreä, 1 = punainen, 2 = virhe.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO, ImageUtils } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import draco3d from 'draco3dgltf';
import {
  lueLiput, tarkistaId, polut, lueManifesti, etsiMalli, lueJson, kartoitaLuut, normalisoiKlippi,
  MANIFESTI, LUUKARTAT, KLIPIT, vihrea, punainen, keltainen, lihava, kt,
} from './yhteiset.mjs';

export async function luoIO() {
  await MeshoptDecoder.ready;
  return new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
    'meshopt.decoder': MeshoptDecoder,
    'draco3d.decoder': await draco3d.createDecoderModule(),
  });
}

// ---------------------------------------------------------------- lepoasennon rajat
// glTF-matriisit ovat sarakejärjestyksessä (column-major), kuten three.js:ssä.

function kerro(a, b) {
  const o = new Array(16);
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    }
  }
  return o;
}

function muunna(m, v, ulos, paino = 1) {
  const [x, y, z] = v;
  ulos[0] += paino * (m[0] * x + m[4] * y + m[8] * z + m[12]);
  ulos[1] += paino * (m[1] * x + m[5] * y + m[9] * z + m[13]);
  ulos[2] += paino * (m[2] * x + m[6] * y + m[10] * z + m[14]);
}

/**
 * Laskee näkymän rajat lepoasennossa niin kuin three.js ne piirtää.
 * - Staattinen verkko: solmun maailmamatriisi × POSITION.
 * - Skinnattu verkko: Σ paino × (luun maailmamatriisi × inverseBindMatrix) × POSITION.
 *   Verkkosolmun oma muunnos jätetään huomiotta (glTF-määrittely), eikä sitä saa laskea kahteen kertaan.
 * KHR_mesh_quantization toimii itsestään: dekvantisointi on joko solmun muunnoksessa (staattinen)
 * tai IBM:issä (skinnattu), ja normalisoidut kokonaisluvut puretaan accessorin getElementissä.
 * Muotoavaimia (morph targets) ei lasketa mukaan.
 */
export function lepoRajat(scene) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  const v = [0, 0, 0], p = [0, 0, 0], j = [0, 0, 0, 0], w = [0, 0, 0, 0];
  scene.traverse((node) => {
    const mesh = node.getMesh();
    if (!mesh) return;
    const skin = node.getSkin();
    let nivelMatriisit = null;
    if (skin) {
      const ibm = skin.getInverseBindMatrices();
      const m = new Array(16);
      nivelMatriisit = skin.listJoints().map((joint, i) => {
        const b = ibm ? ibm.getElement(i, m) : [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
        return kerro(joint.getWorldMatrix(), b);
      });
    }
    const solmuM = node.getWorldMatrix();
    for (const prim of mesh.listPrimitives()) {
      const pos = prim.getAttribute('POSITION');
      if (!pos) continue;
      const sarjat = [];
      if (nivelMatriisit) {
        for (let s = 0; ; s++) {
          const ja = prim.getAttribute(`JOINTS_${s}`), wa = prim.getAttribute(`WEIGHTS_${s}`);
          if (!ja || !wa) break;
          sarjat.push([ja, wa]);
        }
      }
      for (let i = 0; i < pos.getCount(); i++) {
        pos.getElement(i, v);
        p[0] = p[1] = p[2] = 0;
        if (sarjat.length) {
          let summa = 0;
          for (const [, wa] of sarjat) {
            wa.getElement(i, w);
            summa += w[0] + w[1] + w[2] + w[3];
          }
          for (const [ja, wa] of sarjat) {
            ja.getElement(i, j);
            wa.getElement(i, w);
            for (let k = 0; k < 4; k++) {
              if (w[k] > 0 && summa > 0) muunna(nivelMatriisit[j[k]], v, p, w[k] / summa);
            }
          }
          // Painot nollia: three.js (normalizeSkinWeights) antaa koko painon ensimmäiselle luulle.
          if (!(summa > 0)) {
            sarjat[0][0].getElement(i, j);
            muunna(nivelMatriisit[j[0]], v, p);
          }
        } else {
          muunna(solmuM, v, p);
        }
        for (let k = 0; k < 3; k++) {
          if (p[k] < min[k]) min[k] = p[k];
          if (p[k] > max[k]) max[k] = p[k];
        }
      }
    }
  });
  return { min, max };
}

/**
 * Katsesuunta lepoasennossa: kulma asteina +Z-akselista (0 = katsoo +Z, pelin suunta).
 * Nelijalkaiset: hännän tyvestä päähän (luut tail ja head). Muut: varpaista. null, jos kumpaakaan ei ole.
 */
export function katseLuista(root) {
  const nimi = (n) => n.getName().toLowerCase().replace(/[^a-z0-9]/g, '');
  const kielletty = (n) => /(end|top|tip|front|nub)/.test(n);
  const nivelet = [...new Set(root.listSkins().flatMap((s) => s.listJoints()))];
  const syvyys = (n) => { let d = 0; for (let p = n.getParentNode(); p; p = p.getParentNode()) d++; return d; };
  const paat = nivelet.filter((j) => nimi(j).includes('head') && !kielletty(nimi(j)))
    .sort((a, b) => (nimi(b).endsWith('head') - nimi(a).endsWith('head')) || syvyys(b) - syvyys(a));
  const hannat = nivelet.filter((j) => nimi(j).includes('tail') && !kielletty(nimi(j))).sort((a, b) => syvyys(a) - syvyys(b));
  if (paat.length && hannat.length) {
    const a = hannat[0].getWorldMatrix(), b = paat[0].getWorldMatrix();
    const dx = b[12] - a[12], dy = b[13] - a[13], dz = b[14] - a[14];
    if (Math.hypot(dx, dz) >= 0.3 * Math.hypot(dx, dy, dz) && Math.hypot(dx, dz) > 1e-6) {
      return Math.round((Math.atan2(dx, dz) * 180) / Math.PI);
    }
  }
  return katseVarpaista(root);
}

/** Katsesuunta varpaista (ihmishahmot). Palauttaa null, jos varvasluita ei löydy. */
export function katseVarpaista(root) {
  let dx = 0, dz = 0, loytyi = false;
  for (const skin of root.listSkins()) {
    for (const joint of skin.listJoints()) {
      const n = joint.getName().toLowerCase();
      if (!n.includes('toe') || n.includes('end')) continue;
      const jalka = joint.getParentNode();
      if (!jalka) continue;
      const a = jalka.getWorldMatrix(), b = joint.getWorldMatrix();
      dx += b[12] - a[12];
      dz += b[14] - a[14];
      loytyi = true;
    }
  }
  if (!loytyi || Math.hypot(dx, dz) < 1e-6) return null;
  return Math.round((Math.atan2(dx, dz) * 180) / Math.PI);
}

function kolmiot(prim) {
  const n = prim.getIndices() ? prim.getIndices().getCount() : prim.getAttribute('POSITION').getCount();
  const tila = prim.getMode();
  if (tila === 4) return Math.floor(n / 3); // TRIANGLES
  if (tila === 5 || tila === 6) return Math.max(0, n - 2); // STRIP, FAN
  return 0; // pisteet ja viivat
}

/** Lukee GLB:n ja palauttaa raportin (ei vertaa budjettiin). */
export async function analysoi(glbPolku) {
  const io = await luoIO();
  const doc = await io.read(glbPolku);
  const root = doc.getRoot();
  const scene = root.getDefaultScene() || root.listScenes()[0];

  let kolmioita = 0;
  const verkot = [];
  scene.traverse((node) => {
    const mesh = node.getMesh();
    if (!mesh) return;
    let k = 0;
    for (const p of mesh.listPrimitives()) k += kolmiot(p);
    kolmioita += k;
    verkot.push({ nimi: mesh.getName() || node.getName(), kolmiot: k, skinnattu: !!node.getSkin() });
  });

  const tekstuurit = root.listTextures().map((t) => {
    const kuva = t.getImage();
    const koko = kuva ? ImageUtils.getSize(kuva, t.getMimeType()) : null;
    return { nimi: t.getName() || t.getURI() || '(nimetön)', tyyppi: t.getMimeType(), leveys: koko?.[0] ?? null, korkeus: koko?.[1] ?? null, tavut: kuva ? kuva.byteLength : 0 };
  });

  const luut = [];
  for (const skin of root.listSkins()) for (const j of skin.listJoints()) if (!luut.includes(j.getName())) luut.push(j.getName());

  const animaatiot = root.listAnimations().map((a) => {
    let kesto = 0;
    for (const s of a.listSamplers()) {
      const inp = s.getInput();
      if (inp) kesto = Math.max(kesto, inp.getMax([0])[0]);
    }
    return { nimi: a.getName(), kesto: Number(kesto.toFixed(3)), kanavia: a.listChannels().length };
  });

  const b = lepoRajat(scene);
  if (!b.min.every(Number.isFinite)) throw new Error('Mallissa ei ole yhtään verkkoa, jolla on POSITION.');
  const mitat = {
    korkeus: Number((b.max[1] - b.min[1]).toFixed(3)),
    leveys: Number((b.max[0] - b.min[0]).toFixed(3)),
    syvyys: Number((b.max[2] - b.min[2]).toFixed(3)),
    alinY: Number(b.min[1].toFixed(3)),
    keskiX: Number(((b.max[0] + b.min[0]) / 2).toFixed(3)),
    keskiZ: Number(((b.max[2] + b.min[2]) / 2).toFixed(3)),
    katse: katseLuista(root),
  };

  // Aseet ja kilvet (tools/putki/aseet.py): scenen extras "ase" kertoo sopimuksen (origo = ote, ei jaloissa).
  let ase = null;
  try {
    const e = scene.getExtras && scene.getExtras();
    if (e && typeof e.ase === 'string') ase = JSON.parse(e.ase);
  } catch { ase = null; }

  return {
    tiedosto: glbPolku,
    tavut: fs.statSync(glbPolku).size,
    kolmiot: kolmioita,
    verkot,
    materiaalit: root.listMaterials().length,
    tekstuurit,
    luut,
    animaatiot,
    mitat,
    laajennukset: root.listExtensionsUsed().map((e) => e.extensionName),
    ase,
  };
}

/** Vertaa raporttia manifestin malliin. Palauttaa { ok, virheet, varoitukset, luukartta, klipit }. */
export function vertaa(raportti, malli, luukartat, klipit) {
  const virheet = [], varoitukset = [];
  const bud = malli?.budjetti;
  if (!malli) varoitukset.push('Mallia ei löydy manifestista, joten budjettia ei voi verrata.');
  if (bud) {
    if (raportti.kolmiot > bud.kolmiot) virheet.push(`Kolmioita ${raportti.kolmiot}, budjetti ${bud.kolmiot}.`);
    if (raportti.tavut > bud.kt * 1024) virheet.push(`Tiedosto ${kt(raportti.tavut)}, budjetti ${bud.kt} kt.`);
    for (const t of raportti.tekstuurit) {
      if (t.leveys && Math.max(t.leveys, t.korkeus) > bud.tekstuuri) virheet.push(`Tekstuuri "${t.nimi}" on ${t.leveys}×${t.korkeus}, budjetti ${bud.tekstuuri}².`);
    }
  }

  let kattavuus = null;
  const lk = malli?.luukartta || 'ei';
  if (lk !== 'ei') {
    const kartta = luukartat[lk];
    if (!kartta) virheet.push(`Luukarttaa "${lk}" ei ole tiedostossa luukartat.json.`);
    else if (!raportti.luut.length) virheet.push('Mallissa ei ole luita (skin puuttuu), vaikka luukartta on ' + lk + '.');
    else if (!Object.keys(kartta.kartta || {}).length) varoitukset.push(`Luukartta "${lk}" on vielä tyhjä. Täytä se tämän mallin luunimillä.`);
    else {
      kattavuus = kartoitaLuut(raportti.luut, kartta);
      // 'valinnaiset' pivotit (esim. suden leuka) ovat vain varoituksia: peli pärjää ilman niitä.
      const valinnaiset = new Set(kartta.valinnaiset || []);
      const puuttuu = Object.entries(kattavuus).filter(([k, v]) => !v && !valinnaiset.has(k)).map(([k]) => k);
      const puuttuuValinnainen = Object.entries(kattavuus).filter(([k, v]) => !v && valinnaiset.has(k)).map(([k]) => k);
      if (puuttuu.length) virheet.push(`Luukartasta puuttuu ${puuttuu.length} pivottia: ${puuttuu.join(', ')}.`);
      if (puuttuuValinnainen.length) varoitukset.push(`Valinnaisia pivotteja puuttuu: ${puuttuuValinnainen.join(', ')}.`);
      if (!kartta.tarkistettu) varoitukset.push(`Luukarttaa "${lk}" ei ole vielä vahvistettu oikealla mallilla (luukartat.json: tarkistettu=false).`);
    }
  }

  let klippiTila = null;
  const kl = klipit?.mallit?.[malli?.id];
  if (kl) {
    const nimet = new Set(raportti.animaatiot.map((a) => normalisoiKlippi(a.nimi)));
    klippiTila = kl.klipit.map((k) => ({ peli: k.peli, era: k.era, loytyi: nimet.has(normalisoiKlippi(k.peli)) }));
    const puuttuu = klippiTila.filter((k) => !k.loytyi && k.era === 1).map((k) => k.peli);
    if (puuttuu.length) varoitukset.push(`Erän 1 klippejä puuttuu: ${puuttuu.join(', ')}.`);
  } else if (['hahmo', 'vihollinen', 'pieni-vihollinen', 'pomo'].includes(malli?.tyyppi) && !raportti.animaatiot.length) {
    varoitukset.push('Hahmolla ei ole yhtään animaatioklippiä.');
  }

  const m = raportti.mitat;
  const ase = raportti.ase;
  if (ase) {
    // Ase: origo on tarttumakohta (kilvellä takapinta), joten jalka- ja keskitystarkistukset eivät koske sitä.
    if (ase.tyyppi !== 'kilpi' && !(m.alinY < 0 && m.alinY > -m.korkeus)) varoitukset.push(`Aseen origo (ote) ei ole varren sisällä (alin y ${m.alinY}, pituus ${m.korkeus}).`);
    if (ase.tyyppi === 'jousi' && !(Array.isArray(ase.karjet) && ase.karjet.length === 2)) varoitukset.push('Jousen extrasista puuttuvat raajojen kärjet (karjet).');
  } else {
    if (Math.abs(m.alinY) > 0.05) varoitukset.push(`Alin kohta on y=${m.alinY}. Origon pitäisi olla jaloissa (y=0).`);
    if (m.katse !== null && Math.abs(m.katse) > 45) varoitukset.push(`Luiden mukaan hahmo katsoo ${m.katse}° sivuun +Z-suunnasta. Pelissä hahmon pitää katsoa +Z-suuntaan.`);
    if (Math.abs(m.keskiX) > 0.2 || Math.abs(m.keskiZ) > 0.2) varoitukset.push(`Malli ei ole keskellä (x=${m.keskiX}, z=${m.keskiZ}).`);
  }
  if (malli?.tyyppi === 'hahmo' && (m.korkeus < 1.4 || m.korkeus > 2.4)) varoitukset.push(`Korkeus ${m.korkeus} m on outo pelaajahahmolle (peli: noin 1,8–2,0 m).`);
  if (raportti.laajennukset.includes('KHR_draco_mesh_compression')) varoitukset.push('Draco-pakkaus: three.js r128 tarvitsee DRACOLoaderin ja dekooderin.');
  if (raportti.laajennukset.includes('EXT_meshopt_compression')) varoitukset.push('Meshopt-pakkaus: varmista, että pelin r128-lataaja osaa purkaa sen.');

  return { ok: virheet.length === 0, virheet, varoitukset, luukartta: kattavuus, klipit: klippiTila };
}

function tulosta(r, v, malli) {
  const rivi = (a, b) => console.log(`  ${a.padEnd(16)} ${b}`);
  console.log(lihava(`\nTarkistus: ${path.basename(r.tiedosto)}`) + (malli ? `  (${malli.id}, ${malli.tyyppi})` : ''));
  const bud = malli?.budjetti;
  rivi('Kolmiot', `${r.kolmiot}${bud ? ` / ${bud.kolmiot}` : ''}`);
  rivi('Tiedosto', `${kt(r.tavut)}${bud ? ` / ${bud.kt} kt` : ''}`);
  rivi('Mitat', `korkeus ${r.mitat.korkeus} m, leveys ${r.mitat.leveys} m, alin y ${r.mitat.alinY}${r.mitat.katse === null ? '' : `, katse ${r.mitat.katse}° +Z:sta`}`);
  rivi('Verkot', r.verkot.map((x) => `${x.nimi} (${x.kolmiot}${x.skinnattu ? ', skin' : ''})`).join(', ') || '-');
  rivi('Materiaalit', String(r.materiaalit));
  rivi('Tekstuurit', r.tekstuurit.map((t) => `${t.nimi} ${t.leveys}×${t.korkeus} ${t.tyyppi} ${kt(t.tavut)}`).join(', ') || '-');
  rivi('Luut', r.luut.length ? `${r.luut.length}: ${r.luut.join(', ')}` : '-');
  rivi('Animaatiot', r.animaatiot.map((a) => `${a.nimi} (${a.kesto} s)`).join(', ') || '-');
  rivi('Laajennukset', r.laajennukset.join(', ') || '-');
  if (r.ase) rivi('Ase', JSON.stringify(r.ase));
  if (v.luukartta) {
    console.log('  Luukartta:');
    for (const [p, o] of Object.entries(v.luukartta)) console.log(`    ${p.padEnd(10)} ${o ? vihrea('✓ ' + o.luu) : punainen('✗ puuttuu')}`);
  }
  if (v.klipit) {
    console.log('  Pelin klipit:');
    console.log('    ' + v.klipit.map((k) => (k.loytyi ? vihrea(k.peli) : (k.era === 1 ? punainen : keltainen)(k.peli + '?'))).join('  '));
  }
  for (const x of v.varoitukset) console.log(keltainen('  ! ' + x));
  for (const x of v.virheet) console.log(punainen('  ✗ ' + x));
  console.log(v.ok ? vihrea(lihava('\nTULOS: VIHREÄ – budjetissa.\n')) : punainen(lihava('\nTULOS: PUNAINEN – korjaa yllä olevat virheet.\n')));
}

async function main() {
  const l = lueLiput(process.argv.slice(2));
  const id = l.id ? tarkistaId(l.id) : null;
  const glb = path.resolve(l._[0] || (id ? polut(id).staging : ''));
  if (!l._[0] && !id) throw new Error('Anna GLB-tiedosto tai --id.');
  if (!fs.existsSync(glb)) throw new Error(`Tiedostoa ei löydy: ${glb}`);
  const manifesti = lueManifesti(l.manifesti ? path.resolve(l.manifesti) : MANIFESTI);
  const malli = id ? etsiMalli(manifesti, id) : null;
  if (id && !malli) throw new Error(`Mallia "${id}" ei ole manifestissa.`);
  const raportti = await analysoi(glb);
  const v = vertaa(raportti, malli, lueJson(LUUKARTAT), lueJson(KLIPIT));
  if (l.json) console.log(JSON.stringify({ ...raportti, tulos: v }, null, 2));
  else tulosta(raportti, v, malli);
  process.exitCode = v.ok ? 0 : 1;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  main().catch((e) => {
    console.error(punainen('Virhe: ' + e.message));
    process.exitCode = 2;
  });
}
