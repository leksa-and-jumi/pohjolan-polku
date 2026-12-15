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

// 9b. Monikuva ja laatuasetukset (kuivaharjoitus).
r = aja('meshy.mjs', ['--id', 'susi', '--kuvat', 'a.png,b.png,c.png', '--malli3d', 'meshy-7.5', '--geometria', '2k',
  '--tekstuurimalli', 'meshy-7', '--pbr', '--remesh', '--kolmiot', '8000', '--kuivaharjoitus'], { MESHY_API_KEY: '' });
odota('meshy --kuvat: multi-image-to-3d, image_urls, 2k, PBR, remesh triangle 8000, quadruped, 70 krediittiä',
  r.koodi === 0 && /POST \S+\/multi-image-to-3d/.test(r.ulos) && /"image_urls"/.test(r.ulos) && /"geometry_resolution": "2k"/.test(r.ulos) &&
  /"enable_pbr": true/.test(r.ulos) && /"should_remesh": true/.test(r.ulos) && /"topology": "triangle"/.test(r.ulos) &&
  /"target_polycount": 8000/.test(r.ulos) && /"animation_type": "quadruped"/.test(r.ulos) && !/pose_mode|skeleton_template/.test(r.ulos) &&
  /noin 70 krediittiä/.test(r.ulos) && /"action_ids": \[\s*1251/.test(r.ulos), r.ulos);
r = aja('meshy.mjs', ['--id', 'kuusi-a', '--kuva', 'a.png', '--kuivaharjoitus'], { MESHY_API_KEY: '' });
odota('meshy puu: image-to-3d, ei rigausta, ei pose_modea, 15 krediittiä',
  r.koodi === 0 && /POST \S+\/image-to-3d/.test(r.ulos) && !/rigging|animations|pose_mode/.test(r.ulos) && /noin 15 krediittiä/.test(r.ulos), r.ulos);
for (const [nimi, args, viesti] of [
  ['monikuva + Smart Topology', ['--kuvat', 'a.png,b.png', '--malli3d', 'meshy-t2.5'], /Monikuva/],
  ['PBR + meshy-n1', ['--kuvat', 'a.png', '--pbr', '--remesh'], /--pbr/],
  ['quad + rigaus', ['--kuvat', 'a.png', '--remesh', '--topologia', 'quad', '--tekstuurimalli', 'meshy-7'], /Quad/],
  ['rigattava vakiomalli ilman remeshiä', ['--kuvat', 'a.png'], /--remesh/],
  ['yli 4 kuvaa', ['--kuvat', 'a,b,c,d,e', '--remesh'], /1–4/],
]) {
  r = aja('meshy.mjs', ['--id', 'susi', ...args, '--kuivaharjoitus'], { MESHY_API_KEY: '' });
  odota(`meshy hylkää: ${nimi}`, r.koodi === 2 && viesti.test(r.ulos), r.ulos);
}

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

  const siivoa = (sisaan, ulos, ...liput) => {
    const b = spawnSync(blender, ['-b', '--factory-startup', '--python-exit-code', '1', '-P', path.join(PUTKI, 'siivoa.py'), '--',
      '--sisaan', sisaan, '--ulos', ulos, ...liput], { encoding: 'utf8' });
    const bUlos = (b.stdout || '') + (b.stderr || '');
    const rap = JSON.parse((bUlos.match(/\[siivoa\] RAPORTTI (.*)/) || [null, 'null'])[1]);
    const t = b.status === 0 && fs.existsSync(ulos) ? json(aja('tarkista.mjs', [ulos, '--json'])) : null;
    return { koodi: b.status, ulos: bUlos, rap, mitat: t?.mitat, t };
  };

  // 11. Jalustan poisto puista ja kivistä (--leikkaa-pohja).
  const puuJ = path.join(tmp, 'puu-jalusta.glb'), puu = path.join(tmp, 'puu.glb');
  aja('testi/tee-testi.mjs', ['--malli', 'puu-jalusta', '--ulos', puuJ]);
  aja('testi/tee-testi.mjs', ['--malli', 'puu', '--ulos', puu]);
  let s = siivoa(puuJ, path.join(tmp, 'o1.glb'), '--id', 'kuusi-a', '--korkeus', '0', '--leikkaa-pohja', 'auto');
  odota('siivoa.py --leikkaa-pohja auto: jalustakiekko löytyy ja poistuu (korkeus 2,9, leveys 1,4 eikä 1,6, alin y 0)',
    s.koodi === 0 && s.rap?.leikkaus?.leikattu === true && lahella(s.mitat?.korkeus, 2.9, 0.005) &&
    lahella(s.mitat.leveys, 1.4, 0.005) && lahella(s.mitat.alinY, 0, 0.001), JSON.stringify(s.rap?.leikkaus) + JSON.stringify(s.mitat) + s.ulos.slice(-1500));
  s = siivoa(puuJ, path.join(tmp, 'o2.glb'), '--id', 'kuusi-a', '--korkeus', '2.5', '--leikkaa-pohja', 'auto');
  odota('siivoa.py --leikkaa-pohja auto --korkeus 2.5: skaalaus leikkauksen jälkeen (korkeus 2,5, alin y 0)',
    s.koodi === 0 && s.rap?.leikkaus?.leikattu && lahella(s.mitat?.korkeus, 2.5, 0.005) && lahella(s.mitat.alinY, 0, 0.001) &&
    lahella(s.mitat.leveys, 1.4 * 2.5 / 2.8985, 0.01), JSON.stringify(s.mitat) + s.ulos.slice(-1500));
  s = siivoa(puu, path.join(tmp, 'o3.glb'), '--id', 'kuusi-a', '--korkeus', '0', '--leikkaa-pohja', 'auto');
  odota('siivoa.py --leikkaa-pohja auto: puu ilman kiekkoa jää ennalleen (korkeus 3,0, leveys 1,4)',
    s.koodi === 0 && s.rap?.leikkaus?.leikattu === false && /ei leikata/.test(s.ulos) && lahella(s.mitat?.korkeus, 3.0, 0.001) &&
    lahella(s.mitat.leveys, 1.4, 0.001), JSON.stringify(s.rap?.leikkaus) + JSON.stringify(s.mitat));
  // M lopullisina metreinä: c = M·H/(K+M) = 0,25·3/3,15 → jäljelle 2,762 → ×2,9/2,762 → leveys 1,47.
  s = siivoa(puuJ, path.join(tmp, 'o4.glb'), '--id', 'kuusi-a', '--korkeus', '2.9', '--leikkaa-pohja', '0.25');
  odota('siivoa.py --leikkaa-pohja 0.25 --korkeus 2.9: leikkaa 0,25 m lopullisessa mittakaavassa',
    s.koodi === 0 && lahella(s.mitat?.korkeus, 2.9, 0.005) && lahella(s.mitat.leveys, 1.4 * 2.9 / (3 - 0.75 / 3.15), 0.01),
    JSON.stringify(s.mitat) + s.ulos.slice(-1500));

  // 12. Nelijalkainen: --kaanna auto ilman varpaita (häntä → pää) ja --pituus.
  const susi = path.join(tmp, 'susi.glb'), susiUlos = path.join(tmp, 'susi-siivottu.glb');
  aja('testi/tee-testi.mjs', ['--malli', 'susi', '--ulos', susi, '--tekstuuri', '64']);
  j = json(aja('tarkista.mjs', [susi, '--json']));
  odota('tarkista: testisusi katsoo +X (häntä → pää = 90°)', j?.mitat?.katse === 90, JSON.stringify(j?.mitat));
  s = siivoa(susi, susiUlos, '--id', 'susi', '--pituus', '1.6', '--kaanna', 'auto');
  odota('siivoa.py nelijalkainen: --kaanna auto kääntää 270° (katse +Z), --pituus 1.6 (syvyys 1,6, korkeus 1,124)',
    s.koodi === 0 && s.rap?.kaannetty_astetta === 270 && s.mitat?.katse === 0 && lahella(s.mitat.syvyys, 1.6, 0.016) &&
    lahella(s.mitat.korkeus, 1.3 * 1.6 / 1.85, 0.01) && s.mitat.leveys < 0.4 && lahella(s.mitat.alinY, 0, 0.01),
    JSON.stringify(s.mitat) + s.ulos.slice(-2000));
  if (s.koodi === 0) {
    const doc = await new NodeIO().read(susiUlos);
    const paikka = (n) => doc.getRoot().listNodes().find((x) => x.getName() === n)?.getWorldTranslation() || [NaN, NaN, NaN];
    const [vx, , vz] = paikka('LeftArm'), [ox] = paikka('RightArm'), [, , tz] = paikka('Tail'), [, , pz] = paikka('Head');
    odota('siivoa.py nelijalkainen: vasen etujalka +X ja edessä, pää +Z, häntä -Z (ei peilausta)',
      vx > 0 && ox < 0 && vz > 0 && pz > 0 && tz < 0, JSON.stringify({ vx, ox, vz, pz, tz }));
    const t = aja('tarkista.mjs', [susiUlos, '--id', 'susi', '--manifesti', manifesti, '--json']);
    const jj = json(t);
    odota('tarkista: suden 13 pivottia löytyvät nelijalkainen-kartalla, klippi idle nimetty',
      jj && Object.values(jj.tulos?.luukartta || {}).filter(Boolean).length === 13 &&
      jj.animaatiot.some((a) => a.nimi === 'idle'), t.ulos.slice(0, 3000));
  }
  s = siivoa(susi, path.join(tmp, 'x.glb'), '--korkeus', '1.3', '--pituus', '1.6');
  odota('siivoa.py: --korkeus ja --pituus yhdessä hylätään', s.koodi !== 0 && /joko --korkeus tai --pituus/.test(s.ulos), s.ulos.slice(-500));
}

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\n${ok} ok, ${virheita} virhettä${ohitettu ? `, ${ohitettu} ohitettu` : ''}`);
process.exitCode = virheita ? 1 : 0;
