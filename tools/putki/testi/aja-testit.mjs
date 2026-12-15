// Putken Node-skriptien testit oikealla GLB-tiedostolla. Ei tarvitse Blenderiä eikä verkkoa.
// Käyttö: cd tools && npm run testaa
//
// Testit ajetaan väliaikaiskansiossa, joten repon manifesti ja assets-kansiot eivät muutu.

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PUTKI = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REPO = path.resolve(PUTKI, '..', '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'putki-testi-'));
let ok = 0, virheita = 0;

function aja(skripti, args, env = {}) {
  const r = spawnSync(process.execPath, [path.join(PUTKI, skripti), ...args], {
    encoding: 'utf8',
    env: { ...process.env, ...env },
  });
  return { koodi: r.status, ulos: (r.stdout || '') + (r.stderr || '') };
}
function odota(nimi, ehto, lisa = '') {
  if (ehto) { ok++; console.log(`  ok   ${nimi}`); }
  else { virheita++; console.log(`  VIRHE ${nimi}\n${lisa}`); }
}

// Testijuuri: kopio manifestista ja sovitut kansiot.
const juuri = path.join(tmp, 'repo');
fs.mkdirSync(path.join(juuri, 'assets', 'source', 'viikinki'), { recursive: true });
const manifesti = path.join(juuri, 'assets', 'manifest.json');
fs.copyFileSync(path.join(REPO, 'assets', 'manifest.json'), manifesti);
const m = JSON.parse(fs.readFileSync(manifesti, 'utf8'));
m.mallit.find((x) => x.id === 'viikinki').tila = 'suunnitteilla';
fs.writeFileSync(manifesti, JSON.stringify(m, null, 2));

console.log(`Testikansio: ${tmp}\n`);

// 1. Testi-GLB (2048²-tekstuuri, eli liian iso budjettiin).
const raaka = path.join(juuri, 'assets', 'source', 'viikinki', 'viikinki-siivottu.glb');
let r = aja('testi/tee-testi.mjs', ['--ulos', raaka]);
odota('tee-testi tekee GLB:n', r.koodi === 0 && fs.existsSync(raaka), r.ulos);

// 2. Tarkistus: raaka on punainen (tekstuuri 2048 > 1024).
r = aja('tarkista.mjs', [raaka, '--id', 'viikinki', '--manifesti', manifesti]);
odota('tarkista: raaka GLB on punainen (tekstuuri)', r.koodi === 1 && /2048×2048/.test(r.ulos), r.ulos);
odota('tarkista: kaikki 13 pivottia löytyvät', (r.ulos.match(/✓/g) || []).length === 13, r.ulos);

// 3. Optimointi stagingiin --id:llä päivittää manifestin.
r = aja('optimoi.mjs', ['--id', 'viikinki', '--juuri', juuri, '--manifesti', manifesti, '--lahde', 'testi', '--lisenssi', 'testi']);
const staging = path.join(juuri, 'assets', 'staging', 'viikinki', 'viikinki.glb');
odota('optimoi: staging-GLB syntyy', r.koodi === 0 && fs.existsSync(staging), r.ulos);
let mm = JSON.parse(fs.readFileSync(manifesti, 'utf8')).mallit.find((x) => x.id === 'viikinki');
odota('optimoi: manifestin tila = staging', mm.tila === 'staging' && mm.tiedosto === 'assets/staging/viikinki/viikinki.glb' && mm.lahde === 'testi', JSON.stringify(mm));

// 4. Tarkistus: optimoitu on vihreä, JSON-tila toimii.
r = aja('tarkista.mjs', [staging, '--id', 'viikinki', '--manifesti', manifesti, '--json']);
let j = null;
try { j = JSON.parse(r.ulos); } catch {}
odota('tarkista --json: vihreä ja tekstuuri 1024²', r.koodi === 0 && j?.tulos?.ok && j.tekstuurit[0].leveys === 1024, r.ulos);
odota('tarkista: luut ja klipit säilyivät', j?.luut?.length === 23 && j?.animaatiot?.length === 2, r.ulos);

// 5. Pakkaustavat.
for (const p of ['meshopt', 'draco']) {
  const ulos = path.join(tmp, `ukko-${p}.glb`);
  r = aja('optimoi.mjs', ['--sisaan', raaka, '--ulos', ulos, '--pakkaus', p, '--tekstuuri', '512']);
  const t = aja('tarkista.mjs', [ulos, '--id', 'viikinki', '--manifesti', manifesti, '--json']);
  let jj = null;
  try { jj = JSON.parse(t.ulos); } catch {}
  const laaj = p === 'meshopt' ? 'EXT_meshopt_compression' : 'KHR_draco_mesh_compression';
  odota(`optimoi --pakkaus ${p}: luettavissa, ${laaj}, luut ja klipit tallessa`,
    r.koodi === 0 && jj?.laajennukset?.includes(laaj) && jj.luut.length === 23 && jj.animaatiot.length === 2 && jj.kolmiot === 252,
    r.ulos + t.ulos);
}
r = aja('optimoi.mjs', ['--sisaan', raaka, '--ulos', path.join(tmp, 'x.glb'), '--pakkaus', 'zip']);
odota('optimoi: tuntematon pakkaus hylätään', r.koodi === 2, r.ulos);

// 6. Budjetin ylitys kolmioissa → punainen.
const m2 = JSON.parse(fs.readFileSync(manifesti, 'utf8'));
m2.mallit[0].budjetti.kolmiot = 100;
const manifesti2 = path.join(tmp, 'manifest-pieni.json');
fs.writeFileSync(manifesti2, JSON.stringify(m2));
r = aja('tarkista.mjs', [staging, '--id', 'viikinki', '--manifesti', manifesti2]);
odota('tarkista: liikaa kolmioita → punainen', r.koodi === 1 && /Kolmioita 252, budjetti 100/.test(r.ulos), r.ulos);

// 7. mixamorig:-etuliite tunnistetaan.
const etu = path.join(tmp, 'etuliite.glb');
aja('testi/tee-testi.mjs', ['--ulos', etu, '--etuliite', 'mixamorig:', '--tekstuuri', '256']);
r = aja('tarkista.mjs', [etu, '--id', 'viikinki', '--manifesti', manifesti]);
odota('tarkista: mixamorig:-etuliitteiset luut kartoittuvat', r.koodi === 0 && (r.ulos.match(/✓/g) || []).length === 13, r.ulos);

// 8. Hyväksyntä.
const kohde = path.join(juuri, 'assets', 'models', 'viikinki.glb');
r = aja('hyvaksy.mjs', ['viikinki', '--juuri', juuri, '--manifesti', manifesti]);
odota('hyvaksy ilman --kylla ei tee mitään', r.koodi === 1 && !fs.existsSync(kohde), r.ulos);
r = aja('hyvaksy.mjs', ['viikinki', '--kylla', '--kuivaharjoitus', '--juuri', juuri, '--manifesti', manifesti]);
odota('hyvaksy --kuivaharjoitus ei kopioi', r.koodi === 0 && !fs.existsSync(kohde), r.ulos);
r = aja('hyvaksy.mjs', ['viikinki', '--kylla', '--juuri', juuri, '--manifesti', manifesti, '--muistiinpano', 'testi']);
mm = JSON.parse(fs.readFileSync(manifesti, 'utf8')).mallit.find((x) => x.id === 'viikinki');
odota('hyvaksy --kylla kopioi ja päivittää manifestin',
  r.koodi === 0 && fs.existsSync(kohde) && mm.tila === 'hyvaksytty' && mm.tiedosto === 'assets/models/viikinki.glb' && /^\d{4}-\d\d-\d\d$/.test(mm.pvm),
  r.ulos + JSON.stringify(mm));
r = aja('hyvaksy.mjs', ['../pahis', '--kylla', '--juuri', juuri, '--manifesti', manifesti]);
odota('hyvaksy hylkää vaarallisen id:n', r.koodi === 2, r.ulos);

// 9. Meshy-asiakas ilman avainta = kuivaharjoitus, ei verkkoa.
r = aja('meshy.mjs', ['--id', 'viikinki', '--kuva', 'konsepti.png'], { MESHY_API_KEY: '' });
odota('meshy ilman avainta: kuivaharjoitus ja 10 klippiä', r.koodi === 0 && /kuivaharjoitus/.test(r.ulos) && /"action_ids"/.test(r.ulos) && /noin 50 krediittiä/.test(r.ulos), r.ulos);
r = aja('meshy.mjs', ['--id', 'viikinki', '--kuva', 'konsepti.png', '--kuivaharjoitus'], { MESHY_API_KEY: 'msy_TESTI_EI_OIKEA_AVAIN' });
odota('meshy --kuivaharjoitus avaimen kanssa: avain ei näy tulosteessa', r.koodi === 0 && !r.ulos.includes('msy_TESTI'), r.ulos);

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\n${ok} ok, ${virheita} virhettä`);
process.exitCode = virheita ? 1 : 0;
