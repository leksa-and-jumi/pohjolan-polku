#!/usr/bin/env node
// Tekee Meshyn animaatio-GLB:stä pelkän animaatiopaketin (luut + klipit, ei verkkoa eikä tekstuureja) valmiille
// hahmolle. Näin hyväksyttyä mallia ei tarvitse rakentaa uudelleen, kun siihen lisätään klippejä.
// src/viikinki.js yhdistää klipit hahmoon luiden nimien perusteella.
//
//   node putki/klippipaketti.mjs --id viikinki-v2 --era 2 --ulos ../assets/models/viikinki-v2-taistelu.glb [--mittaa]
//
// - Klipit nimetään klipit.json:n mukaan. Vain annettu erä.
// - Rangan juuren kierto (Meshy: X 90°) leivotaan lantioon, koska pelin mallissa juuri on identiteetti.
// - Lantion vaakaliike: kokonaan pois klipeistä PAIKALLAAN, muista poistetaan tasainen ajautuminen (peli liikuttaa hahmoa).
// - Sormet, skaalat ja muiden luiden siirrot jätetään pois (otteen tekee src/aseet.js).
// --mittaa tulostaa oikean käden nopeimmat hetket (iskuhetket src/viikinki.js:n VK_AJAT-taulukkoon).
import path from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { prune, dedup, resample, meshopt } from '@gltf-transform/functions';
import { lueLiput, tarkistaId, polut, lueJson, KLIPIT } from './yhteiset.mjs';

const PAIKALLAAN = new Set(['vaisto', 'lopetus', 'taka', 'taisto_idle']);
const qm = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const qv = (q, v) => { const p = qm(qm(q, [...v, 0]), [-q[0], -q[1], -q[2], q[3]]); return [p[0], p[1], p[2]]; };

const l = lueLiput(process.argv.slice(2)), id = tarkistaId(l.id), era = String(l.era || '2');
const klipit = lueJson(KLIPIT).mallit[id].klipit.filter((k) => String(k.era) === era);
const sisaan = l.sisaan ? path.resolve(String(l.sisaan)) : path.join(polut(id).source, `meshy-animaatiot-era${era}.glb`);
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(sisaan), root = doc.getRoot();
const solmut = root.listNodes(), hips = solmut.find((n) => /Hips$/.test(n.getName())), arm = hips.getParentNode();
const R = arm.getRotation();
arm.setRotation([0, 0, 0, 1]);
hips.setTranslation(qv(R, hips.getTranslation())); hips.setRotation(qm(R, hips.getRotation()));
const lepo = hips.getTranslation();
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

for (const a of root.listAnimations()) {
  const k = klipit.find((x) => norm(a.getName()).includes(norm(x.meshy_avain)) || norm(a.getName()) === norm(x.meshy_avain.replace(/_inplace$/, '')));
  if (!k) { console.log('Ohitetaan klippi', a.getName()); a.dispose(); continue; }
  a.setName(k.peli);
  for (const c of a.listChannels()) {
    const n = c.getTargetNode(), p = c.getTargetPath(), s = c.getSampler();
    if (!n || p === 'scale' || (p === 'translation' && n !== hips) || /Hand(Thumb|Index|Middle|Ring|Pinky)/.test(n.getName())) { c.dispose(); continue; }
    if (n !== hips) continue;
    const o = s.getOutput().clone(), v = Float32Array.from(o.getArray()); s.setOutput(o);
    if (p === 'rotation') for (let i = 0; i < v.length; i += 4) v.set(qm(R, [v[i], v[i + 1], v[i + 2], v[i + 3]]), i);
    else {
      const t = s.getInput().getArray(), N = t.length, T = t[N - 1] - t[0];
      for (let i = 0; i < v.length; i += 3) v.set(qv(R, [v[i], v[i + 1], v[i + 2]]), i);
      const a0 = [v[0], v[2]], a1 = [v[v.length - 3], v[v.length - 1]];
      for (let i = 0; i < N; i++) {
        const u = (t[i] - t[0]) / T;
        v[i * 3] = PAIKALLAAN.has(k.peli) ? lepo[0] : v[i * 3] - a0[0] - (a1[0] - a0[0]) * u + lepo[0];
        v[i * 3 + 2] = PAIKALLAAN.has(k.peli) ? lepo[2] : v[i * 3 + 2] - a0[1] - (a1[1] - a0[1]) * u + lepo[2];
      }
      console.log(k.peli.padEnd(12), `kesto ${T.toFixed(2)} s, ajautui x ${(a1[0] - a0[0]).toFixed(2)} z ${(a1[1] - a0[1]).toFixed(2)} m`);
    }
    o.setArray(v);
  }
  if (l.mittaa) mittaa(a);
}

/** Oikean käden (ja jalan) maailmapaikat 30 fps:llä: nopeimmat hetket sekä lantion suunta alussa ja lopussa. */
function mittaa(a) {
  const kan = new Map(); for (const c of a.listChannels()) kan.set(c.getTargetNode().getName() + c.getTargetPath()[0], c.getSampler());
  const arvo = (s, t) => { const T = s.getInput().getArray(), V = s.getOutput(); let i = 0; while (i < T.length - 1 && T[i + 1] <= t) i++; return V.getElement(i, []); };
  const paikka = (n, t) => { let p = [0, 0, 0]; for (let x = n; x; x = x.getParentNode()) { const r = kan.get(x.getName() + 'r'), tr = kan.get(x.getName() + 't'); p = qv(r ? arvo(r, t) : x.getRotation(), p); const q = tr ? arvo(tr, t) : x.getTranslation(); p = p.map((v, i) => v + q[i]); } return p; };
  const kesto = Math.max(...a.listSamplers().map((s) => s.getInput().getMax([])[0]));
  for (const [nimi, re] of [['käsi', /RightHand$/], ['o-jalka', /RightFoot$/], ['v-jalka', /LeftFoot$/]]) {
    const n = solmut.find((x) => re.test(x.getName())), P = []; for (let t = 0; t <= kesto; t += 1 / 30) P.push(paikka(n, t));
    if (nimi !== 'käsi' && a.getName() !== 'potku') continue;
    console.log('   ', nimi, P.map((p, i) => (i % 3 ? '' : `${(i / 30).toFixed(1)}:${i ? (Math.hypot(...p.map((v, j) => v - P[i - 1][j])) * 30).toFixed(0) : 0}m/s(${p.map((v) => v.toFixed(1)).join(' ')})`)).filter(Boolean).join('  '));
  }
}
for (const m of root.listMeshes()) m.dispose(); for (const s of root.listSkins()) s.dispose();
for (const m of root.listMaterials()) m.dispose(); for (const t of root.listTextures()) t.dispose();
await doc.transform(resample({ tolerance: 5e-4 }), dedup(), prune({ keepLeaves: true }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
const ulos = path.resolve(String(l.ulos)); await io.write(ulos, doc);
const { statSync } = await import('node:fs'); console.log(`→ ${ulos} (${(statSync(ulos).size / 1024).toFixed(0)} kt)`, root.listAnimations().map((a) => a.getName()).join(', '));
