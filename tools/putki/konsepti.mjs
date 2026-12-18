// Konseptikuvat Meshyn Text to Image -API:lla (vaihe 1 tiedostossa docs/3d-putki.md).
//
//   node putki/konsepti.mjs --id viikinki                 # 4 kuvaa, nano-banana-pro, A-asento
//   node putki/konsepti.mjs --id viikinki --maara 2 --malli gpt-image-2-6-flare
//   node putki/konsepti.mjs --id viikinki --kuivaharjoitus
//
// Kehote luetaan tiedostosta tools/putki/kehotteet/<id>.txt (tai --kehote polku).
// Kuvat tallennetaan kansioon assets/source/<id>/ (ei gittiin). Ne näytetään Leolle,
// ja valittu kuva kopioidaan nimelle konsepti.png ennen kuin meshy.mjs ajetaan.
// API-avain: MESHY_API_KEY tai macOS:n avainnippu (meshy-api-key). Avainta ei tulosteta.

import fs from 'node:fs';
import path from 'node:path';
import {
  lueLiput, tarkistaId, polut, lueManifesti, etsiMalli, PUTKI, suhteellinen,
  vihrea, keltainen, punainen, lihava, lueMeshyAvain,
} from './yhteiset.mjs';

const API = 'https://api.meshy.ai/openapi/v2';
const MALLIT = ['nano-banana', 'nano-banana-2', 'nano-banana-2-lite', 'nano-banana-2-1', 'nano-banana-pro',
  'gpt-image-2', 'gpt-image-2-5-flare', 'gpt-image-2-5-sunburst', 'gpt-image-2-6-flare', 'gpt-image-2-6-sunburst'];
const odota = (s) => new Promise((r) => setTimeout(r, s * 1000));

async function pyynto(avain, metodi, polku, runko) {
  const v = await fetch(API + polku, {
    method: metodi,
    headers: { Authorization: `Bearer ${avain}`, ...(runko ? { 'Content-Type': 'application/json' } : {}) },
    body: runko ? JSON.stringify(runko) : undefined,
  });
  const teksti = await v.text();
  let data = null;
  try { data = teksti ? JSON.parse(teksti) : null; } catch { data = { message: teksti.slice(0, 200) }; }
  if (!v.ok) throw new Error(`Meshy ${metodi} ${polku}: HTTP ${v.status} ${data?.code || ''} ${data?.message || ''}`.trim());
  return { data, retryAfter: Number(v.headers.get('retry-after')) || 5 };
}

async function odotaValmis(avain, id, nimi) {
  const alku = Date.now();
  for (;;) {
    const { data, retryAfter } = await pyynto(avain, 'GET', `/tasks/${id}`);
    process.stdout.write(`\r  ${nimi}: ${data.status} ${data.progress ?? ''}%   `);
    if (data.status === 'SUCCEEDED') { console.log(vihrea(`\n  ${nimi} valmis (${data.consumed_credits ?? '?'} krediittiä).`)); return data; }
    if (['FAILED', 'CANCELED', 'EXPIRED'].includes(data.status)) {
      throw new Error(`${nimi}: ${data.status} ${data.task_error?.message || data.error?.message || ''}`.trim());
    }
    if (Date.now() - alku > 15 * 60 * 1000) throw new Error(`${nimi}: aikaraja (15 min) ylittyi. Tehtävä ${id}.`);
    await odota(Math.min(Math.max(retryAfter, 3), 15));
  }
}

async function lataa(url, kohde) {
  if (!/^https:\/\//.test(url)) throw new Error('Kuvan osoite ei ole https.');
  const v = await fetch(url);
  if (!v.ok) throw new Error(`Lataus epäonnistui: HTTP ${v.status}`);
  fs.writeFileSync(kohde, Buffer.from(await v.arrayBuffer()));
}

async function main() {
  const l = lueLiput(process.argv.slice(2));
  const id = tarkistaId(l.id);
  const malli = etsiMalli(lueManifesti(), id);
  if (!malli) throw new Error(`Mallia "${id}" ei ole manifestissa.`);

  const kehotePolku = l.kehote ? path.resolve(l.kehote) : path.join(PUTKI, 'kehotteet', `${id}.txt`);
  if (!fs.existsSync(kehotePolku)) throw new Error(`Kehotetta ei löydy: ${suhteellinen(kehotePolku)}`);
  const kehote = fs.readFileSync(kehotePolku, 'utf8').replace(/^#.*$/gm, '').replace(/\s+/g, ' ').trim();

  const aiMalli = l.malli || 'nano-banana-pro';
  if (!MALLIT.includes(aiMalli)) throw new Error(`Tuntematon kuvamalli "${aiMalli}". Vaihtoehdot: ${MALLIT.join(', ')}`);
  const maara = Math.min(Math.max(Number(l.maara || 4), 1), 4);
  const ihminen = malli.luukartta === 'humanoidi';
  const asento = l.asento === 'ei' ? null : (l.asento || (ihminen ? 'a-pose' : null));
  // --monikuva: sama hahmo edestä, sivulta ja takaa (Multi-image to 3D:n syötteeksi). Ei asentoa eikä kuvasuhdetta.
  const monikuva = !!l.monikuva;
  // --viitekuvat a.png,b.png: Image to Image (1–5 viitekuvaa) — sama hahmo/asu muokattuna kehotteen mukaan.
  const viitteet = l.viitekuvat ? String(l.viitekuvat).split(',').map((s) => s.trim()).filter(Boolean) : [];
  if (viitteet.length > 5) throw new Error('--viitekuvat: enintään 5 kuvaa.');
  const dataUri = (k) => { const p = path.resolve(k); if (!fs.existsSync(p)) throw new Error(`Viitekuvaa ei löydy: ${k}`);
    const t = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' }[path.extname(p).toLowerCase()];
    return `data:${t};base64,${fs.readFileSync(p).toString('base64')}`; };
  const runko0 = monikuva ? { ai_model: aiMalli, prompt: kehote, generate_multi_view: true } : {
    ai_model: aiMalli,
    prompt: kehote,
    ...(asento ? { pose_mode: asento } : { aspect_ratio: l.suhde || '1:1' }),
    ...(asento && aiMalli.startsWith('gpt-image') ? { aspect_ratio: '3:4' } : {}),
    background: l.tausta === 'opaque' ? 'opaque' : 'transparent',
  };
  const polkuApi = viitteet.length ? '/image-to-image' : '/text-to-image';
  const runko = viitteet.length
    ? (({ pose_mode, ...r }) => ({ ...r, ...(monikuva ? {} : { aspect_ratio: l.suhde || (pose_mode ? '3:4' : '1:1') }), reference_image_urls: viitteet.map(dataUri) }))(runko0)
    : runko0;

  const avain = lueMeshyAvain();
  const kuiva = !!l.kuivaharjoitus || !avain;
  const kansio = polut(id).source;

  console.log(lihava(`Konseptikuvat: ${malli.nimi} (${id})`));
  console.log(`  Kuvamalli: ${aiMalli}, ${maara} ${monikuva ? 'kuvasarjaa (edestä, sivulta, takaa)' : 'kuvaa'}, asento: ${monikuva ? '-' : asento || 'ei'}`);
  console.log(`  Kehote (${suhteellinen(kehotePolku)}): ${kehote.length} merkkiä`);
  console.log(`  Kohde: ${suhteellinen(kansio)}/`);
  if (kuiva) {
    console.log(keltainen(avain ? '\nKuivaharjoitus: mitään ei lähetetä.' : '\nAPI-avainta ei löytynyt, joten tämä on kuivaharjoitus. Mitään ei lähetetä.'));
    console.log(lihava(`\n${maara} × POST ${API}${polkuApi}`));
    console.log(JSON.stringify({ ...runko, prompt: kehote.slice(0, 120) + '…', reference_image_urls: viitteet }, null, 2));
    return;
  }

  fs.mkdirSync(kansio, { recursive: true });
  // Leima sekunnin tarkkuudella + oma kehote (jos --kehote), jotta rinnakkaiset ajot eivät kirjoita samoihin nimiin.
  const kehoteNimi = l.kehote ? path.basename(kehotePolku, '.txt').replace(new RegExp('^' + id + '-?'), '') : '';
  const leima = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15).replace('T', '-') + (kehoteNimi ? '-' + kehoteNimi : '');
  const tehtavat = [];
  for (let i = 1; i <= maara; i++) {
    const { data } = await pyynto(avain, 'POST', polkuApi, runko);
    tehtavat.push({ i, id: data.id });
    console.log(`  Kuva ${i}: tehtävä ${data.id}`);
  }
  const tulokset = [];
  for (const t of tehtavat) {
    try {
      const valmis = await odotaValmis(avain, t.id, `Kuva ${t.i}`);
      const urls = valmis.output?.image_urls || valmis.image_urls || [];
      if (!urls.length) throw new Error('Tehtävä onnistui, mutta kuvaa ei tullut.');
      const nakymat = monikuva ? ['etu', 'sivu', 'taka'] : [''];
      for (let k = 0; k < (monikuva ? urls.length : 1); k++) {
        const nimi = nakymat[k] ?? `n${k + 1}`;
        const kohde = path.join(kansio, `konsepti-${leima}-${t.i}${nimi ? '-' + nimi : ''}.png`);
        await lataa(urls[k], kohde);
        tulokset.push(kohde);
        console.log(`  → ${suhteellinen(kohde)}`);
      }
    } catch (e) {
      console.log(punainen(`  ${e.message}`));
    }
  }
  console.log(lihava(`\nValmis: ${tulokset.length}/${maara} kuvaa.`));
  for (const k of tulokset) console.log(`KUVA ${k}`);
  if (!tulokset.length) process.exitCode = 1;
}

main().catch((e) => { console.error(punainen(e.message)); process.exitCode = 1; });
