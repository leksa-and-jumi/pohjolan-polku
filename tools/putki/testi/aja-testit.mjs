// Putken skriptien testit oikealla GLB-tiedostolla. Ei tarvitse verkkoa.
// Käyttö: cd tools && npm run testaa
//
// Testit ajetaan väliaikaiskansiossa, joten repon manifesti ja assets-kansiot eivät muutu.
// siivoa.py-testit ajetaan oikealla Blenderillä, jos se löytyy (BLENDER-ympäristömuuttuja,
// PATH tai /Applications/Blender.app). Muuten ne ohitetaan, ja siitä tulostetaan viesti.

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { etsiBlender } from '../yhteiset.mjs';

const PUTKI = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REPO = path.resolve(PUTKI, '..', '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'putki-testi-'));
let ok = 0, virheita = 0, ohitettu = 0;
let j = null;

function aja(skripti, args, env = {}) {
  const r = spawnSync(process.execPath, [path.join(PUTKI, skripti), ...args], {
    encoding: 'utf8',
    env: { ...process.env, ...env },
  });
  return { koodi: r.status, ulos: (r.stdout || '') + (r.stderr || '') };
}
function json(r) {
  try { return JSON.parse(r.ulos); } catch { return null; }
}
const lahella = (a, b, tol) => typeof a === 'number' && Math.abs(a - b) <= tol;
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
j = json(aja('tarkista.mjs', [raaka, '--json']));
odota('tarkista: testiukko on 1,8 m, alin y 0 ja katsoo +Z', j?.mitat?.korkeus === 1.8 && j.mitat.alinY === 0 && j.mitat.katse === 0, JSON.stringify(j?.mitat));

// 2b. Skinnattu malli, jonka Armature-juuressa on skaala ja siirto (kuten Meshy/FBX).
// Rajojen pitää tulla skinnauksesta (luu × IBM × kärki), ei verkkosolmun muunnoksista.
const juuriGlb = path.join(tmp, 'juuri-muunnos.glb');
r = aja('testi/tee-testi.mjs', ['--ulos', juuriGlb, '--juuren-skaala', '0.02', '--juuren-siirto', '0,1,0', '--tekstuuri', '256']);
j = json(aja('tarkista.mjs', [juuriGlb, '--json']));
odota('tarkista: juuren muunnoksen kanssa korkeus 3,6 m ja alin y 1', r.koodi === 0 && j?.mitat?.korkeus === 3.6 && j.mitat.alinY === 1 && j.mitat.katse === 0, r.ulos + JSON.stringify(j?.mitat));

// 3. Optimointi stagingiin --id:llä päivittää manifestin.
r = aja('optimoi.mjs', ['--id', 'viikinki', '--juuri', juuri, '--manifesti', manifesti, '--lahde', 'testi', '--lisenssi', 'testi']);
const staging = path.join(juuri, 'assets', 'staging', 'viikinki', 'viikinki.glb');
odota('optimoi: staging-GLB syntyy', r.koodi === 0 && fs.existsSync(staging), r.ulos);
let mm = JSON.parse(fs.readFileSync(manifesti, 'utf8')).mallit.find((x) => x.id === 'viikinki');
odota('optimoi: manifestin tila = staging', mm.tila === 'staging' && mm.tiedosto === 'assets/staging/viikinki/viikinki.glb' && mm.lahde === 'testi', JSON.stringify(mm));

// 4. Tarkistus: optimoitu on vihreä, JSON-tila toimii.
r = aja('tarkista.mjs', [staging, '--id', 'viikinki', '--manifesti', manifesti, '--json']);
j = json(r);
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
  odota(`optimoi --pakkaus ${p}: mitat ennallaan (1,8 m, alin y 0)${jj?.laajennukset?.includes('KHR_mesh_quantization') ? ', myös KHR_mesh_quantization' : ''}`,
    lahella(jj?.mitat?.korkeus, 1.8, 0.01) && lahella(jj.mitat.alinY, 0, 0.01), JSON.stringify(jj?.mitat));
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

// 10. siivoa.py oikealla Blenderillä.
let blender = null;
try { blender = etsiBlender(); } catch (e) { odota('Blender löytyy BLENDER-muuttujan polusta', false, e.message); }
if (!blender) {
  ohitettu++;
  console.log('  OHITETTU siivoa.py-testit: Blenderiä ei löytynyt (aseta BLENDER=/polku/Blender tai asenna /Applications/Blender.app).');
} else {
  console.log(`  (Blender: ${blender})`);
  const tapaukset = [
    ['testiukko', raaka, 0],
    ['siirretty ja skaalattu Armature-juuri', juuriGlb, 1],
  ];
  for (const [nimi, sisaan, keinunta] of tapaukset) {
    const ulos = path.join(tmp, `siivottu-${path.basename(sisaan)}`);
    const b = spawnSync(blender, ['-b', '--factory-startup', '--python-exit-code', '1', '-P', path.join(PUTKI, 'siivoa.py'), '--',
      '--sisaan', sisaan, '--ulos', ulos, '--id', 'viikinki', '--korkeus', '1.8', '--kolmiot', '200'], { encoding: 'utf8' });
    const bUlos = (b.stdout || '') + (b.stderr || '');
    const raportti = JSON.parse((bUlos.match(/\[siivoa\] RAPORTTI (.*)/) || [null, 'null'])[1]);
    odota(`siivoa.py (${nimi}): Blender ajoi ilman virhettä`, b.status === 0 && fs.existsSync(ulos) && raportti, bUlos.slice(-3000));
    if (b.status !== 0 || !fs.existsSync(ulos)) continue;
    const t = aja('tarkista.mjs', [ulos, '--json']);
    const jj = json(t);
    odota(`siivoa.py (${nimi}): tarkista näkee korkeuden 1,8 m (±1 %) ja alimman y:n 0 (±1 cm)`,
      lahella(jj?.mitat?.korkeus, 1.8, 0.018) && lahella(jj.mitat.alinY, 0, 0.01),
      JSON.stringify(jj?.mitat) + '\n' + bUlos.slice(-2000));
    // Keskitys tehdään ennen karsintaa, joten karsinta voi siirtää rajojen keskikohtaa hieman.
    odota(`siivoa.py (${nimi}): hahmo katsoo +Z, keskellä, luut ja klipit tallessa`,
      jj?.mitat?.katse === 0 && Math.abs(jj.mitat.keskiX) < 0.05 && Math.abs(jj.mitat.keskiZ) < 0.05 &&
      jj.luut.length === 23 && jj.animaatiot.map((a) => a.nimi).sort().join(',') === 'idle,walk' && jj.kolmiot <= 200,
      t.ulos);
    odota(`siivoa.py (${nimi}): raportti kertoo 1,8 m ja alin 0`,
      lahella(raportti?.korkeus_jalkeen, 1.8, 0.018) && lahella(raportti?.alin_jalkeen, 0, 0.01), JSON.stringify(raportti));
    // Juurisolmun muunnos on leivottu (identiteetti), joten three.js ja tarkista näkevät saman.
    const doc = await new NodeIO().read(ulos);
    const juuret = doc.getRoot().getDefaultScene().listChildren();
    const identiteetti = juuret.every((n) => n.getMatrix().every((x, i) => Math.abs(x - (i % 5 === 0 ? 1 : 0)) < 1e-5));
    odota(`siivoa.py (${nimi}): juurisolmujen muunnos on identiteetti`, identiteetti,
      juuret.map((n) => `${n.getName()} T=${n.getTranslation()} S=${n.getScale()}`).join('; '));
    if (keinunta) {
      // Lantion sijaintiavaimet: keinunta 6 cm huipusta huippuun (skaalattu 100× senteistä ja ×0,5 pituudesta).
      const walk = doc.getRoot().listAnimations().find((a) => a.getName() === 'walk');
      const kanava = walk?.listChannels().find((c) => c.getTargetNode()?.getName() === 'Hips' && c.getTargetPath() === 'translation');
      const y = [];
      const arr = kanava?.getSampler().getOutput().getArray() || [];
      for (let i = 1; i < arr.length; i += 3) y.push(arr[i]);
      const vaihtelu = y.length ? Math.max(...y) - Math.min(...y) : NaN;
      odota(`siivoa.py (${nimi}): lantion sijaintiavaimet skaalattu (keinunta ${vaihtelu.toFixed(3)} m, pitää olla 0,060)`,
        lahella(vaihtelu, 0.06, 0.005) && lahella(Math.max(...y), 0.98, 0.01), JSON.stringify(y.slice(0, 6)));
    }
  }
}

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\n${ok} ok, ${virheita} virhettä${ohitettu ? `, ${ohitettu} ohitettu` : ''}`);
process.exitCode = virheita ? 1 : 0;
