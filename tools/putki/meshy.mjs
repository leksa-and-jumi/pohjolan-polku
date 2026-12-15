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
//   --kuivaharjoitus     Näyttää pyynnöt ja krediittiarvion, ei lähetä mitään.
//   --kolmiot N          Smart Topology -kohde (oletus: manifestin budjetti, enintään 30000).
//   --korkeus M          Hahmon pituus metreinä rigauksessa (oletus 1.8).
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
const HINNAT = { kuva3d: 15, rig: 5, animaatio: 3 }; // krediittiä (docs.meshy.ai/api/pricing, 12/2026)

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

  const id = tarkistaId(l.id);
  const malli = etsiMalli(lueManifesti(), id);
  if (!malli) throw new Error(`Mallia "${id}" ei ole manifestissa. Lisää se ensin (tila "suunnitteilla").`);
  const kuiva = !!l.kuivaharjoitus || !AVAIN;
  const p = polut(id);
  const tyyppi = malli.luukartta === 'nelijalkainen' ? 'quadruped' : 'biped';
  const rigataan = malli.luukartta !== 'ei';
  const kolmiot = Math.min(Number(l.kolmiot || malli.budjetti?.kolmiot || 15000), 30000);

  const klipitKaikki = lueJson(KLIPIT).mallit?.[id]?.klipit || [];
  const era = l.era || '1';
  const klipit = klipitKaikki.filter((k) => era === 'kaikki' || String(k.era) === String(era));
  const ryhmat = [];
  for (let i = 0; i < klipit.length; i += 10) ryhmat.push(klipit.slice(i, i + 10)); // enintään 10 per pyyntö

  const kuvaRunko = {
    image_url: l.kuva ? (kuiva && !/^https:/.test(l.kuva) ? `<${path.basename(l.kuva)} data-URI:na (base64)>` : kuvaUrl(l.kuva)) : null,
    ai_model: 'meshy-t2.5',
    target_polycount: kolmiot,
    texture_model: 'meshy-n1',
    target_formats: ['glb'],
    ...(tyyppi === 'biped' && rigataan ? { pose_mode: 'a-pose' } : {}),
  };
  const rigRunko = (inputTask) => ({
    input_task_id: inputTask,
    animation_type: tyyppi,
    ...(tyyppi === 'biped' ? { skeleton_template: 'mixamo', height_meters: Number(l.korkeus || 1.8) } : {}),
  });

  // Krediittiarvio.
  const teeMalli = !l['malli-task'] && !l['rig-task'];
  const teeRig = rigataan && !l['rig-task'];
  const teeAnim = rigataan && !l['ilman-animaatioita'] && klipit.length > 0;
  const arvio = (teeMalli ? HINNAT.kuva3d : 0) + (teeRig ? HINNAT.rig : 0) + (teeAnim ? klipit.length * HINNAT.animaatio : 0);

  console.log(lihava(`Meshy-putki: ${malli.nimi} (${id})`));
  console.log(`  Kohde: ${suhteellinen(p.source)}/`);
  console.log(`  Arvio: noin ${arvio} krediittiä (API-hinnat 12/2026).`);
  if (teeAnim) console.log(`  Klipit (erä ${era}): ${klipit.map((k) => `${k.peli}=${k.meshy_id}`).join(', ')}`);

  if (kuiva) {
    if (!AVAIN) console.log(keltainen('\nMESHY_API_KEY puuttuu, joten tämä on kuivaharjoitus. Mitään ei lähetetä.'));
    else console.log(keltainen('\nKuivaharjoitus: mitään ei lähetetä.'));
    const n = (s) => console.log(lihava(`\n${s}`));
    if (teeMalli) {
      if (!l.kuva) console.log(punainen('  Puuttuu --kuva.'));
      n(`1) POST ${API}/image-to-3d`); console.log(lyhenna(kuvaRunko));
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
  if (teeMalli) {
    if (!l.kuva) throw new Error('Anna --kuva.');
    console.log('\n1) Kuva → 3D (Meshy T2.5 + N1)');
    const { data } = await pyynto('POST', '/image-to-3d', kuvaRunko);
    const t = await odotaTehtava(data.id, 'Kuva → 3D');
    await lataa(t.output?.model_urls?.glb, path.join(p.source, 'meshy-malli.glb'));
    kirjaa('image-to-3d', t, kuvaRunko);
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
