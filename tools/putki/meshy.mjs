// Meshy API v2 -asiakas YHDELLE mallille: kuva → 3D → rigaus → animaatiot → lataus.
// Tiedostot menevät kansioon assets/source/<id>/ (ei gittiin, ei julkaisuun).
//
// API-avain luetaan VAIN ympäristömuuttujasta MESHY_API_KEY tai macOS:n avainnipusta (meshy-api-key). Avainta ei kirjoiteta
// mihinkään tiedostoon eikä tulosteeseen. Ilman avainta skripti ajaa aina kuivaharjoituksen.
// Meshyn API vaatii Pro-tilauksen tai paremman.
//
// Käyttö (tools-kansiossa):
//   node putki/meshy.mjs --id viikinki --kuva ../assets/source/viikinki/konsepti.png --kuivaharjoitus
//   MESHY_API_KEY=... node putki/meshy.mjs --id viikinki --kuva konsepti.png
//
// Liput:
//   --id X               Malli manifestista (pakollinen).
//   --kuva polku|https   Konseptikuva (PNG/JPG/WebP, enintään 20 Mt). Tarvitaan, jos --malli-task puuttuu.
//   --kuvat a,b,c        1–4 kuvaa samasta kohteesta eri suunnista (edestä ensin) → POST /multi-image-to-3d.
//                        Monikuva toimii vain malleilla meshy-7.5/7.1/6/6-lite (latest), ei Smart Topologyllä.
//   --kuivaharjoitus     Näyttää pyynnöt ja krediittiarvion, ei lähetä mitään.
//   --malli3d M          ai_model. Oletus: meshy-t2.5 (yksi kuva) tai meshy-7.5 (monikuva).
//   --geometria G        geometry_resolution: standard | 2k | 4k (vain meshy-7.5/7.1/latest; monikuvassa 4k vain 7.5).
//   --tekstuurimalli T   texture_model: meshy-n1 (oletus) | meshy-7 (| meshy-6-lite, vain yksi kuva).
//   --pbr                enable_pbr: true (metallic/roughness/normal). Vain meshy-7.
//   --tekstuurikoko K    texture_resolution: 2k (oletus) | 4k | 8k. 4k ja 8k vain meshy-7.
//   --remesh             should_remesh: true + target_polycount (--kolmiot) + topology. Vakiomalleille
//                        (meshy-7.5 ym.). Smart Topology -mallit tekevät kolmiomäärän itse.
//   --topologia T        triangle (oletus) | quad. Quad estää rigauksen, joten rigattaville aina triangle.
//   --kolmiot N          Kolmioiden kohde (oletus: manifestin budjetti). Smart Topology 100–30000
//                        (meshy-t2 enintään 15000), --remesh 100–300000.
//   --ei-asentoa         Ei pose_mode:a ihmishahmollekaan. Nelijalkaisille ja esineille sitä ei lähetetä koskaan.
//   --korkeus M          Hahmon pituus metreinä rigauksessa (oletus 1.8). Nelijalkaisille lähetetään vain, jos annettu.
//   --era N              Mikä klipit.json-erä animoidaan (oletus 1). "kaikki" = kaikki erät.
//   --ilman-animaatioita Lopettaa rigauksen jälkeen.
//   --malli-task ID      Jatka valmiista Image to 3D -tehtävästä (ei generoi uutta mallia).
//   --rig-task ID        Jatka valmiista rigauksesta (tekee vain animaatiot).
//   --kirjasto [--hae sana]  Listaa animaatiokirjaston (ilmainen, vaatii avaimen).

import fs from 'node:fs';
import path from 'node:path';
import {
  lueLiput, tarkistaId, polut, lueManifesti, etsiMalli, lueJson, KLIPIT, suhteellinen, tanaan,
  vihrea, keltainen, punainen, lihava, lueMeshyAvain,
} from './yhteiset.mjs';

const API = 'https://api.meshy.ai/openapi/v2';
const AVAIN = lueMeshyAvain();
const HINNAT = { rig: 5, animaatio: 3 }; // krediittiä (docs.meshy.ai/api/pricing.md, tarkistettu 15.12.2026)

// 3D-generoinnin hinnat (Image to 3D ja Multi-Image to 3D ovat samat): [vain verkko, 2K, 4K, 8K tekstuurit].
// Tekstuurimalli (meshy-7 / meshy-n1) ei muuta hintaa. PBR ja remesh generoinnin sisällä eivät maksa lisää.
// Ultra-geometria (geometry_resolution 2k/4k) +5.
const HINTA_3D = {
  'meshy-7.5': [20, 30, 30, 35], 'meshy-7.1': [20, 30, 30, 35], 'meshy-7': [20, 30, 30, 35], 'meshy-6': [20, 30, 30, 35],
  'meshy-6-lite': [5, 15, 15, 20], 'meshy-t2': [5, 15, 15, 20], 'meshy-t2.5': [5, 15, 15, 20], 'meshy-t3-preview': [10, 20, 20, 25],
};
const ALIAKSET = { latest: 'meshy-7.5', 'meshy-standard-latest': 'meshy-7.5', 'meshy-smart-topology-latest': 'meshy-t2.5' };
const VAKIOMALLIT = ['meshy-7.5', 'meshy-7.1', 'meshy-6', 'meshy-6-lite'];
const SMART = ['meshy-t2.5', 'meshy-t2', 'meshy-t3-preview'];
const ULTRA_SALLITTU = { yksi: ['meshy-7.5', 'meshy-7.1'], moni: { '2k': ['meshy-7.5', 'meshy-7.1'], '4k': ['meshy-7.5'] } };

/** Tarkistaa generointiasetukset ja tekee pyynnön rungon (ilman kuvia). Heittää selvän virheen. */
function generointiAsetukset(l, { monikuva, rigataan, tyyppi, budjetti }) {
  const aiModel = String(l.malli3d || (monikuva ? 'meshy-7.5' : 'meshy-t2.5'));
  const perus = ALIAKSET[aiModel] || aiModel;
  if (!HINTA_3D[perus]) throw new Error(`Tuntematon --malli3d "${aiModel}". Sallitut: latest, ${[...VAKIOMALLIT, ...SMART].join(', ')}.`);
  if (monikuva && !VAKIOMALLIT.includes(perus)) {
    throw new Error(`Monikuva (--kuvat) toimii vain malleilla meshy-7.5, meshy-7.1, meshy-6 ja meshy-6-lite (tai latest), ei mallilla ${aiModel}.`);
  }
  const smart = SMART.includes(perus);

  const geometria = l.geometria ? String(l.geometria) : null;
  if (geometria && !['standard', '2k', '4k'].includes(geometria)) throw new Error('--geometria pitää olla standard, 2k tai 4k.');
  if (geometria && geometria !== 'standard') {
    const sallitut = monikuva ? ULTRA_SALLITTU.moni[geometria] : ULTRA_SALLITTU.yksi;
    if (!sallitut.includes(perus)) throw new Error(`--geometria ${geometria} vaatii mallin ${sallitut.join(' tai ')}${monikuva ? ' monikuvassa' : ''} (nyt ${aiModel}).`);
  }

  const tekstuurimalli = String(l.tekstuurimalli || 'meshy-n1');
  const sallitutT = monikuva ? ['meshy-7', 'meshy-n1'] : ['meshy-7', 'meshy-n1', 'meshy-6-lite'];
  if (!sallitutT.includes(tekstuurimalli)) throw new Error(`--tekstuurimalli pitää olla ${sallitutT.join(' tai ')}.`);
  if (l.pbr && tekstuurimalli !== 'meshy-7') throw new Error(`--pbr toimii vain tekstuurimallilla meshy-7 (nyt ${tekstuurimalli}).`);
  const tekstuurikoko = String(l.tekstuurikoko || '2k');
  if (!['2k', '4k', '8k'].includes(tekstuurikoko)) throw new Error('--tekstuurikoko pitää olla 2k, 4k tai 8k.');
  if (tekstuurikoko !== '2k' && tekstuurimalli !== 'meshy-7') throw new Error(`--tekstuurikoko ${tekstuurikoko} vaatii tekstuurimallin meshy-7.`);

  const topologia = String(l.topologia || 'triangle');
  if (!['triangle', 'quad'].includes(topologia)) throw new Error('--topologia pitää olla triangle tai quad.');
  if (topologia === 'quad' && rigataan) throw new Error('Quad-topologia estää rigauksen. Rigattavalle mallille käytetään aina triangle.');
  if (topologia === 'quad' && tekstuurimalli === 'meshy-n1') throw new Error('Quad-topologia ei toimi tekstuurimallin meshy-n1 kanssa.');

  const remesh = !!l.remesh;
  if (remesh && smart) throw new Error(`--remesh ei koske Smart Topology -mallia ${aiModel}: se tekee kolmiomäärän itse (--kolmiot).`);
  if (rigataan && !smart && !remesh) {
    throw new Error(`Malli rigataan, mutta ${aiModel} ilman --remesh voi tuottaa yli 380 000 kolmiota (rigauksen raja). Lisää --remesh --kolmiot N.`);
  }
  const kolmiot = Number(l.kolmiot || budjetti || 15000);
  const raja = remesh ? [100, 300000] : perus === 'meshy-t2' ? [100, 15000] : [100, 30000];
  if (!(kolmiot >= raja[0] && kolmiot <= raja[1])) throw new Error(`--kolmiot ${kolmiot} ei ole välillä ${raja[0]}–${raja[1]} (${remesh ? 'remesh' : aiModel}).`);

  const asento = tyyppi === 'biped' && rigataan && !l['ei-asentoa'];
  const runko = {
    ai_model: aiModel,
    ...(geometria ? { geometry_resolution: geometria } : {}),
    ...(smart ? { target_polycount: kolmiot } : {}),
    ...(perus === 'meshy-t3-preview' ? { topology: topologia } : {}),
    ...(remesh ? { should_remesh: true, target_polycount: kolmiot, topology: topologia } : {}),
    texture_model: tekstuurimalli,
    ...(l.pbr ? { enable_pbr: true } : {}),
    ...(l.tekstuurikoko ? { texture_resolution: tekstuurikoko } : {}),
    target_formats: ['glb'],
    ...(asento ? { pose_mode: 'a-pose' } : {}),
  };
  const hinta = HINTA_3D[perus][{ '2k': 1, '4k': 2, '8k': 3 }[tekstuurikoko]] + (geometria && geometria !== 'standard' ? 5 : 0);
  return { runko, hinta, kuvaus: `${aiModel}${geometria ? ' ' + geometria : ''} + ${tekstuurimalli}${l.pbr ? ' PBR' : ''} ${tekstuurikoko}` };
}

const odota = (s) => new Promise((r) => setTimeout(r, s * 1000));

async function pyynto(metodi, polku, runko) {
  const vastaus = await fetch(API + polku, {
    method: metodi,
    headers: { Authorization: `Bearer ${AVAIN}`, ...(runko ? { 'Content-Type': 'application/json' } : {}) },
    body: runko ? JSON.stringify(runko) : undefined,
  });
  const teksti = await vastaus.text();
  let data = null;
  try { data = teksti ? JSON.parse(teksti) : null; } catch { data = { message: teksti.slice(0, 200) }; }
  if (!vastaus.ok) {
    // Virheviestissä ei koskaan ole avainta: näytetään vain Meshyn koodi ja viesti.
    throw new Error(`Meshy ${metodi} ${polku}: HTTP ${vastaus.status} ${data?.code || ''} ${data?.message || ''}`.trim());
  }
  return { data, retryAfter: Number(vastaus.headers.get('retry-after')) || 5 };
}

async function odotaTehtava(id, nimi) {
  const alku = Date.now();
  let viive = 5;
  for (;;) {
    const { data, retryAfter } = await pyynto('GET', `/tasks/${id}`);
    process.stdout.write(`\r  ${nimi}: ${data.status} ${data.progress ?? ''}%   `);
    if (data.status === 'SUCCEEDED') {
      console.log(vihrea(`\n  ${nimi} valmis (${data.consumed_credits ?? '?'} krediittiä).`));
      return data;
    }
    if (data.status === 'FAILED' || data.status === 'CANCELED') {
      throw new Error(`${nimi} epäonnistui: ${data.task_error?.code || ''} ${data.task_error?.message || data.status}`);
    }
    if (Date.now() - alku > 30 * 60 * 1000) throw new Error(`${nimi}: aikakatkaisu 30 min. Tehtävän id: ${id}`);
    viive = Math.min(Math.max(retryAfter, 3), 15);
    await odota(viive);
  }
}

async function lataa(url, kohde) {
  if (!url) return null;
  const v = await fetch(url);
  if (!v.ok) throw new Error(`Lataus epäonnistui (HTTP ${v.status}): ${path.basename(kohde)}`);
  fs.writeFileSync(kohde, Buffer.from(await v.arrayBuffer()));
  console.log(`  → ${suhteellinen(kohde)} (${(fs.statSync(kohde).size / 1024).toFixed(0)} kt)`);
  return kohde;
}

function kuvaUrl(kuva) {
  if (/^https:\/\//.test(kuva)) return kuva;
  const polku = path.resolve(kuva);
  if (!fs.existsSync(polku)) throw new Error(`Kuvaa ei löydy: ${polku}`);
  const koko = fs.statSync(polku).size;
  if (koko > 20 * 1024 * 1024) throw new Error('Kuva on yli 20 Mt.');
  const tyyppi = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' }[path.extname(polku).toLowerCase()];
  if (!tyyppi) throw new Error('Kuvan pitää olla PNG, JPG tai WebP.');
  return `data:${tyyppi};base64,${fs.readFileSync(polku).toString('base64')}`;
}

const lyhenna = (runko) => JSON.stringify(runko, (k, v) => (typeof v === 'string' && v.startsWith('data:') ? `${v.slice(0, 30)}… (${v.length} merkkiä)` : v), 2);

async function main() {
  const l = lueLiput(process.argv.slice(2));

  if (l.kirjasto) {
    const kysely = l.hae ? `?search=${encodeURIComponent(l.hae)}` : '';
    if (!AVAIN) {
      console.log(keltainen('MESHY_API_KEY puuttuu. Kuivaharjoitus: GET ' + API + '/animations/library' + kysely));
      console.log('Kirjaston voi selata myös ilman avainta: https://docs.meshy.ai/api/animation-library');
      return;
    }
    const { data } = await pyynto('GET', '/animations/library' + kysely);
    for (const a of data) console.log(`${String(a.action_id).padStart(5)}  ${a.rig_type.padEnd(9)} ${a.category}/${a.sub_category}  ${a.key}`);
    return;
  }

  if (l.listaa) {
    // Viimeisimmät tehtävät (esim. verkkokatkon jälkeen): node putki/meshy.mjs --listaa [multi-image-to-3d|image-to-3d|rigging|animations]
    const laji = typeof l.listaa === 'string' ? l.listaa : 'multi-image-to-3d';
    if (!AVAIN) { console.log(keltainen('MESHY_API_KEY puuttuu.')); return; }
    const { data } = await pyynto('GET', `/tasks?type=${laji}&page_size=20&sort_by=-created_at`);
    for (const t of (data?.data || data || [])) console.log(`${t.id}  ${String(t.status).padEnd(11)} ${String(t.progress ?? '').padStart(3)}%  ${new Date(t.created_at).toISOString()}`);
    return;
  }

  const id = tarkistaId(l.id);
  const malli = etsiMalli(lueManifesti(), id);
  if (!malli) throw new Error(`Mallia "${id}" ei ole manifestissa. Lisää se ensin (tila "suunnitteilla").`);
  const kuiva = !!l.kuivaharjoitus || !AVAIN;
  const p = polut(id);
  const tyyppi = malli.luukartta === 'nelijalkainen' ? 'quadruped' : 'biped';
  const rigataan = malli.luukartta !== 'ei';

  const klipitKaikki = lueJson(KLIPIT).mallit?.[id]?.klipit || [];
  const era = l.era || '1';
  const klipit = klipitKaikki.filter((k) => era === 'kaikki' || String(k.era) === String(era));
  const ryhmat = [];
  for (let i = 0; i < klipit.length; i += 10) ryhmat.push(klipit.slice(i, i + 10)); // enintään 10 per pyyntö

  // Kuvat: --kuva (yksi, /image-to-3d) tai --kuvat a,b,c (1–4, /multi-image-to-3d).
  if (l.kuva && l.kuvat) throw new Error('Anna joko --kuva tai --kuvat, ei molempia.');
  if (l.kuva === true || l.kuvat === true) throw new Error('--kuva / --kuvat tarvitsee arvon.');
  const kuvat = l.kuvat ? String(l.kuvat).split(',').map((s) => s.trim()).filter(Boolean) : l.kuva ? [String(l.kuva)] : [];
  const monikuva = !!l.kuvat;
  if (monikuva && (kuvat.length < 1 || kuvat.length > 4)) throw new Error(`--kuvat: 1–4 kuvaa, nyt ${kuvat.length}.`);
  const kuvaArvo = (k) => (kuiva && !/^https:/.test(k) ? `<${path.basename(k)} data-URI:na (base64)>` : kuvaUrl(k));

  const gen = generointiAsetukset(l, { monikuva, rigataan, tyyppi, budjetti: malli.budjetti?.kolmiot });
  const genPolku = monikuva ? '/multi-image-to-3d' : '/image-to-3d';
  const kuvaRunko = {
    ...(monikuva ? { image_urls: kuvat.length ? kuvat.map(kuvaArvo) : null } : { image_url: kuvat.length ? kuvaArvo(kuvat[0]) : null }),
    ...gen.runko,
  };
  const rigRunko = (inputTask) => ({
    input_task_id: inputTask,
    animation_type: tyyppi,
    ...(tyyppi === 'biped' ? { skeleton_template: 'mixamo', height_meters: Number(l.korkeus || 1.8), ...(l.sormet ? { include_fingers: true } : {}) } : {}),
    // Nelijalkaiselle ei saa lähettää skeleton_templatea. Pituus vain, jos se on annettu.
    ...(tyyppi === 'quadruped' && l.korkeus ? { height_meters: Number(l.korkeus) } : {}),
  });

  // Krediittiarvio.
  const teeMalli = !l['malli-task'] && !l['rig-task'];
  const teeRig = rigataan && !l['rig-task'];
  const teeAnim = rigataan && !l['ilman-animaatioita'] && klipit.length > 0;
  const osat = [
    teeMalli && [`${monikuva ? 'monikuva' : 'kuva'}→3D (${gen.kuvaus})`, gen.hinta],
    teeRig && [`rigaus (${tyyppi})`, HINNAT.rig],
    teeAnim && [`${klipit.length} klippiä × ${HINNAT.animaatio}`, klipit.length * HINNAT.animaatio],
  ].filter(Boolean);
  const arvio = osat.reduce((a, [, h]) => a + h, 0);

  console.log(lihava(`Meshy-putki: ${malli.nimi} (${id})`));
  console.log(`  Kohde: ${suhteellinen(p.source)}/`);
  console.log(`  Arvio: noin ${arvio} krediittiä (API-hinnat 12/2026): ${osat.map(([n, h]) => `${n} ${h}`).join(' + ') || '-'}.`);
  if (!rigataan) console.log('  Ei rigausta eikä animaatioita (luukartta "ei").');
  if (teeAnim) console.log(`  Klipit (erä ${era}): ${klipit.map((k) => `${k.peli}=${k.meshy_id}`).join(', ')}`);

  if (kuiva) {
    if (!AVAIN) console.log(keltainen('\nMESHY_API_KEY puuttuu, joten tämä on kuivaharjoitus. Mitään ei lähetetä.'));
    else console.log(keltainen('\nKuivaharjoitus: mitään ei lähetetä.'));
    const n = (s) => console.log(lihava(`\n${s}`));
    if (teeMalli) {
      if (!kuvat.length) console.log(punainen('  Puuttuu --kuva tai --kuvat.'));
      n(`1) POST ${API}${genPolku}`); console.log(lyhenna(kuvaRunko));
      console.log(`   → odotetaan GET ${API}/tasks/{id} → lataa output.model_urls.glb → ${id}/meshy-malli.glb`);
    }
    if (teeRig) {
      n(`2) POST ${API}/rigging`); console.log(lyhenna(rigRunko(l['malli-task'] || '<1:n tehtävän id>')));
      console.log(`   → lataa rigged_character_glb_url → ${id}/meshy-rig.glb (+ walking/running GLB)`);
    }
    if (teeAnim) {
      ryhmat.forEach((r, i) => {
        n(`3.${i + 1}) POST ${API}/animations`);
        console.log(lyhenna({ rig_task_id: l['rig-task'] || '<2:n tehtävän id>', ...(r.length === 1 ? { action_id: r[0].meshy_id } : { action_ids: r.map((k) => k.meshy_id) }) }));
        console.log(`   → lataa animation_glb_url → ${id}/meshy-animaatiot-era${era}${ryhmat.length > 1 ? '-' + (i + 1) : ''}.glb`);
      });
    }
    console.log(`\nLopuksi kirjoitetaan ${id}/meshy-tiedot.json (tehtävien id:t, asetukset, krediitit; ei avainta).`);
    return;
  }

  fs.mkdirSync(p.source, { recursive: true });
  const tiedotPolku = path.join(p.source, 'meshy-tiedot.json');
  const tiedot = fs.existsSync(tiedotPolku) ? lueJson(tiedotPolku) : { id, tehtavat: [] };
  const kirjaa = (vaihe, t, runko) => {
    tiedot.tehtavat.push({ vaihe, task_id: t.id, krediitit: t.consumed_credits ?? null, pvm: tanaan(), asetukset: JSON.parse(lyhenna(runko)) });
    fs.writeFileSync(tiedotPolku, JSON.stringify(tiedot, null, 2) + '\n');
  };

  let malliTask = l['malli-task'] || null;
  if (malliTask && !teeMalli && !fs.existsSync(path.join(p.source, 'meshy-malli.glb'))) {
    // Jatketaan keskeytynyttä generointia: odotetaan olemassa oleva tehtävä ja ladataan malli (ei uusia krediittejä).
    console.log(`\n1) Jatketaan tehtävää ${malliTask}`);
    const t = await odotaTehtava(malliTask, 'Kuva → 3D');
    await lataa(t.output?.model_urls?.glb, path.join(p.source, 'meshy-malli.glb'));
    kirjaa(genPolku.slice(1), t, { jatkettu: malliTask });
  }
  if (teeMalli) {
    if (!kuvat.length) throw new Error('Anna --kuva tai --kuvat.');
    console.log(`\n1) ${monikuva ? `Monikuva (${kuvat.length})` : 'Kuva'} → 3D (${gen.kuvaus})`);
    const { data } = await pyynto('POST', genPolku, kuvaRunko);
    const t = await odotaTehtava(data.id, 'Kuva → 3D');
    await lataa(t.output?.model_urls?.glb, path.join(p.source, 'meshy-malli.glb'));
    kirjaa(genPolku.slice(1), t, kuvaRunko);
    malliTask = t.id;
  }

  let rigTask = l['rig-task'] || null;
  if (teeRig) {
    console.log('\n2) Rigaus');
    const runko = rigRunko(malliTask);
    const { data } = await pyynto('POST', '/rigging', runko);
    const t = await odotaTehtava(data.id, 'Rigaus');
    const o = t.output || {};
    await lataa(o.rigged_character_glb_url, path.join(p.source, 'meshy-rig.glb'));
    await lataa(o.basic_animations?.walking_glb_url, path.join(p.source, 'meshy-walking.glb'));
    await lataa(o.basic_animations?.running_glb_url, path.join(p.source, 'meshy-running.glb'));
    kirjaa('rigging', t, runko);
    rigTask = t.id;
  }

  if (teeAnim) {
    for (let i = 0; i < ryhmat.length; i++) {
      const r = ryhmat[i];
      console.log(`\n3) Animaatiot ${i + 1}/${ryhmat.length}: ${r.map((k) => k.peli).join(', ')}`);
      const runko = { rig_task_id: rigTask, ...(r.length === 1 ? { action_id: r[0].meshy_id } : { action_ids: r.map((k) => k.meshy_id) }) };
      const { data } = await pyynto('POST', '/animations', runko);
      const t = await odotaTehtava(data.id, 'Animaatiot');
      const nimi = `meshy-animaatiot-era${era}${ryhmat.length > 1 ? '-' + (i + 1) : ''}.glb`;
      await lataa(t.output?.animation_glb_url, path.join(p.source, nimi));
      kirjaa('animation', t, runko);
    }
  }

  console.log(vihrea(`\nValmis. Tiedostot: ${suhteellinen(p.source)}/`));
  console.log('Seuraavaksi siivous Blenderissä (katso docs/3d-putki.md, vaihe 5).');
}

main().catch((e) => {
  console.error(punainen('Virhe: ' + e.message));
  process.exitCode = 2;
});
