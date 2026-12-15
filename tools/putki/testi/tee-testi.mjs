// Tekee pienen testi-GLB:n putken skriptien testaamiseen.
// Malli: laatikoista koottu "ukko", 1,8 m pitkä, jalat y=0:ssa, kasvot +Z.
// Mukana Mixamo-nimiset luut, skinnaus, 2048²-tekstuuri ja kaksi animaatiota.
//
// Käyttö (tools-kansiossa):
//   node putki/testi/tee-testi.mjs [--ulos polku.glb] [--etuliite mixamorig:] [--tekstuuri 2048]
//                                  [--juuren-skaala 0.02] [--juuren-siirto 0,1,0]
//                                  [--malli ukko|susi|puu|puu-jalusta]
//
// --malli susi: nelijalkainen testiluuranko (ei varpaita), katsoo +X-suuntaan (sivulle, kuten Meshyn
//   web-sovelluksen nelijalkainen), vasen kylki -Z. Korkeus 1,3 m (korvat), pituus 1,85 m (kuono–hännänpää).
//   Luunimet luukartat.json:n nelijalkainen-kartan mukaan. Klippi wolf_idle.
// --malli puu: staattinen puu ilman luita: runko (8-kulmio, r 0,1) + latvus (kartio, r 0,7) 0–3,0 m.
// --malli puu-jalusta: sama puu + leveä ohut kiekko pohjassa (24-kulmio, r 0,8, paksuus 0,1 m),
//   kuten AI-mallin alle tuleva jalusta. Runko alkaa kiekon sisältä (y 0,05).
//
// --juuren-skaala / --juuren-siirto: Armature-juurisolmuun skaala ja siirto, kuten Meshyn ja
// FBX-muunnosten malleissa. Silloin luut, verkko ja IBM:t ovat senttimetreinä (×100) juuren
// koordinaatistossa, ja malli piirtyy kohtaan siirto + skaala × 100 × (1,8 m:n ukko).
// Esim. skaala 0.02 ja siirto 0,1,0 → korkeus 3,6 m ja alin kohta y=1.

import { Document, NodeIO } from '@gltf-transform/core';
import sharp from 'sharp';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { lueLiput } from '../yhteiset.mjs';

const tama = path.dirname(fileURLToPath(import.meta.url));
const liput = lueLiput(process.argv.slice(2));
const ulos = path.resolve(liput.ulos || path.join(tama, 'testi-ukko.glb'));
const MALLI = String(liput.malli || 'ukko');
if (!['ukko', 'susi', 'puu', 'puu-jalusta'].includes(MALLI)) throw new Error('--malli pitää olla ukko, susi, puu tai puu-jalusta.');

if (MALLI === 'puu' || MALLI === 'puu-jalusta') {
  await teePuu(MALLI === 'puu-jalusta');
  process.exit(0);
}

/** Staattinen testipuu (ei luita, ei tekstuuria): katkaistuja kartioita kansineen. */
async function teePuu(jalusta) {
  const doc = new Document();
  const buffer = doc.createBuffer();
  const pos = [], ind = [];
  // Katkaistu kartio akselilla y: säteet r0 (alas) ja r1 (ylös), n sivua. Kolmiot ulospäin vastapäivään.
  const kartio = (r0, r1, y0, y1, n) => {
    const alku = pos.length / 3;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      pos.push(r0 * Math.cos(a), y0, r0 * Math.sin(a), r1 * Math.cos(a), y1, r1 * Math.sin(a));
    }
    const ala = pos.length / 3; pos.push(0, y0, 0);
    const yla = pos.length / 3; pos.push(0, y1, 0);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const a0 = alku + 2 * i, a1 = a0 + 1, b0 = alku + 2 * j, b1 = b0 + 1;
      ind.push(a0, a1, b1, a0, b1, b0); // kylki
      ind.push(ala, a0, b0); // pohja
      ind.push(yla, b1, a1); // kansi
    }
  };
  if (jalusta) kartio(0.8, 0.8, 0, 0.1, 24);
  kartio(0.1, 0.1, jalusta ? 0.05 : 0, 1.2, 8);
  kartio(0.7, 0, 0.8, 3.0, 10);
  const acc = (tyyppi, arr) => doc.createAccessor().setType(tyyppi).setArray(arr).setBuffer(buffer);
  const prim = doc.createPrimitive()
    .setAttribute('POSITION', acc('VEC3', new Float32Array(pos)))
    .setIndices(acc('SCALAR', new Uint16Array(ind)))
    .setMaterial(doc.createMaterial('Puu').setBaseColorFactor([0.3, 0.4, 0.25, 1]));
  const solmu = doc.createNode('Puu').setMesh(doc.createMesh('Puu').addPrimitive(prim));
  doc.createScene('Scene').addChild(solmu);
  await new NodeIO().write(ulos, doc);
  console.log(`Testipuu kirjoitettu: ${ulos} (${ind.length / 3} kolmiota${jalusta ? ', jalustakiekko' : ''})`);
}
const etuliite = liput.etuliite || '';
const tekstuuriKoko = Number(liput.tekstuuri || 2048);
const juurenSkaala = Number(liput['juuren-skaala'] || 1);
const juurenSiirto = String(liput['juuren-siirto'] || '0,0,0').split(',').map(Number);
if (!(juurenSkaala > 0) || juurenSiirto.length !== 3 || !juurenSiirto.every(Number.isFinite)) {
  throw new Error('--juuren-skaala pitää olla > 0 ja --juuren-siirto muotoa x,y,z.');
}
const muunnettu = juurenSkaala !== 1 || juurenSiirto.some((x) => x !== 0);
// Yksikkö juuren sisällä: senttimetrit, jos juuressa on muunnos (kuten Meshy/FBX), muuten metrit.
const U = muunnettu ? 100 : 1;

// Luut: [nimi, vanhempi, maailmasijainti x,y,z]. Lepoasento = T-asento.
const UKKO_LUUT = [
  ['Hips', null, [0, 0.95, 0]],
  ['Spine', 'Hips', [0, 1.05, 0]],
  ['Spine1', 'Spine', [0, 1.18, 0]],
  ['Spine2', 'Spine1', [0, 1.32, 0]],
  ['Neck', 'Spine2', [0, 1.5, 0]],
  ['Head', 'Neck', [0, 1.58, 0]],
  ['HeadTop_End', 'Head', [0, 1.8, 0]],
];
for (const [puoli, s] of [['Left', 1], ['Right', -1]]) {
  UKKO_LUUT.push(
    [`${puoli}Shoulder`, 'Spine2', [s * 0.06, 1.45, 0]],
    [`${puoli}Arm`, `${puoli}Shoulder`, [s * 0.18, 1.45, 0]],
    [`${puoli}ForeArm`, `${puoli}Arm`, [s * 0.45, 1.45, 0]],
    [`${puoli}Hand`, `${puoli}ForeArm`, [s * 0.7, 1.45, 0]],
    [`${puoli}UpLeg`, 'Hips', [s * 0.1, 0.92, 0]],
    [`${puoli}Leg`, `${puoli}UpLeg`, [s * 0.1, 0.5, 0]],
    [`${puoli}Foot`, `${puoli}Leg`, [s * 0.1, 0.08, 0]],
    [`${puoli}ToeBase`, `${puoli}Foot`, [s * 0.1, 0.02, 0.12]],
  );
}

// Laatikot: [luu, minX,minY,minZ, maxX,maxY,maxZ] maailmakoordinaateissa.
const UKKO_LAATIKOT = [
  ['Hips', -0.17, 0.88, -0.11, 0.17, 1.05, 0.11],
  ['Spine', -0.18, 1.05, -0.11, 0.18, 1.18, 0.11],
  ['Spine1', -0.19, 1.18, -0.12, 0.19, 1.32, 0.12],
  ['Spine2', -0.21, 1.32, -0.13, 0.21, 1.5, 0.13],
  ['Neck', -0.05, 1.5, -0.05, 0.05, 1.58, 0.05],
  ['Head', -0.1, 1.58, -0.11, 0.1, 1.8, 0.11],
  ['Head', -0.02, 1.66, 0.11, 0.02, 1.7, 0.16], // nenä: näyttää, että kasvot ovat +Z
];
for (const [puoli, s] of [['Left', 1], ['Right', -1]]) {
  const x = (a, b) => (s > 0 ? [a, b] : [-b, -a]);
  UKKO_LAATIKOT.push(
    [`${puoli}Arm`, ...[x(0.18, 0.45)[0], 1.4, -0.05], ...[x(0.18, 0.45)[1], 1.5, 0.05]],
    [`${puoli}ForeArm`, ...[x(0.45, 0.7)[0], 1.41, -0.045], ...[x(0.45, 0.7)[1], 1.49, 0.045]],
    [`${puoli}Hand`, ...[x(0.7, 0.8)[0], 1.4, -0.04], ...[x(0.7, 0.8)[1], 1.5, 0.04]],
    [`${puoli}UpLeg`, s * 0.1 - 0.07, 0.5, -0.07, s * 0.1 + 0.07, 0.92, 0.07],
    [`${puoli}Leg`, s * 0.1 - 0.06, 0.08, -0.06, s * 0.1 + 0.06, 0.5, 0.06],
    [`${puoli}Foot`, s * 0.1 - 0.06, 0, -0.06, s * 0.1 + 0.06, 0.08, 0.1],
    [`${puoli}ToeBase`, s * 0.1 - 0.06, 0, 0.1, s * 0.1 + 0.06, 0.05, 0.18],
  );
}

// Susi: katsoo +X, vasen kylki -Z (vasen = ylös × eteen = Y × X = -Z). Ei varvasluita.
const SUSI_LUUT = [
  ['Hips', null, [-0.35, 0.75, 0]],
  ['Spine', 'Hips', [-0.1, 0.78, 0]],
  ['Spine1', 'Spine', [0.2, 0.8, 0]],
  ['Neck', 'Spine1', [0.4, 0.85, 0]],
  ['Head', 'Neck', [0.6, 1.0, 0]],
  ['Jaw', 'Head', [0.68, 0.95, 0]],
  ['Tail', 'Hips', [-0.5, 0.8, 0]],
  ['Tail1', 'Tail', [-0.75, 0.7, 0]],
];
const SUSI_LAATIKOT = [
  ['Spine', -0.5, 0.55, -0.2, 0.45, 0.95, 0.2], // vartalo
  ['Neck', 0.35, 0.8, -0.1, 0.55, 1.0, 0.1],
  ['Head', 0.5, 0.92, -0.12, 0.7, 1.15, 0.12],
  ['Jaw', 0.62, 0.88, -0.06, 0.85, 0.98, 0.06], // kuono: näyttää, että susi katsoo +X
  ['Head', 0.55, 1.15, -0.1, 0.62, 1.3, -0.04], // korvat
  ['Head', 0.55, 1.15, 0.04, 0.62, 1.3, 0.1],
  ['Tail', -0.75, 0.68, -0.04, -0.5, 0.82, 0.04],
  ['Tail1', -1.0, 0.6, -0.035, -0.75, 0.72, 0.035],
];
for (const [puoli, z] of [['Left', -0.15], ['Right', 0.15]]) {
  for (const [yla, ala, kapa, x, vanhempi] of [['Arm', 'ForeArm', 'Hand', 0.35, 'Spine1'], ['UpLeg', 'Leg', 'Foot', -0.35, 'Hips']]) {
    SUSI_LUUT.push(
      [puoli + yla, vanhempi, [x, 0.7, z]],
      [puoli + ala, puoli + yla, [x, 0.38, z]],
      [puoli + kapa, puoli + ala, [x, 0.05, z]],
    );
    SUSI_LAATIKOT.push(
      [puoli + yla, x - 0.06, 0.38, z - 0.06, x + 0.06, 0.7, z + 0.06],
      [puoli + ala, x - 0.05, 0.05, z - 0.05, x + 0.05, 0.38, z + 0.05],
      [puoli + kapa, x - 0.06, 0, z - 0.06, x + 0.08, 0.05, z + 0.06],
    );
  }
}
const LUUT = MALLI === 'susi' ? SUSI_LUUT : UKKO_LUUT;
const LAATIKOT = MALLI === 'susi' ? SUSI_LAATIKOT : UKKO_LAATIKOT;

const doc = new Document();
const buffer = doc.createBuffer();
const scene = doc.createScene('Scene');

// Luusolmut paikallisilla siirroilla.
const solmut = new Map();
const maailma = new Map();
for (const [nimi, vanhempi, pos] of LUUT) {
  maailma.set(nimi, pos);
  const vp = vanhempi ? maailma.get(vanhempi) : [0, 0, 0];
  const n = doc.createNode(etuliite + nimi).setTranslation([U * (pos[0] - vp[0]), U * (pos[1] - vp[1]), U * (pos[2] - vp[2])]);
  solmut.set(nimi, n);
  if (vanhempi) solmut.get(vanhempi).addChild(n);
}
const armature = doc.createNode('Armature').addChild(solmut.get('Hips'));
if (muunnettu) armature.setScale([juurenSkaala, juurenSkaala, juurenSkaala]).setTranslation(juurenSiirto);
scene.addChild(armature);

// Skin ja käänteiset sidontamatriisit (luilla ei ole kiertoa, joten IBM = siirto(-pos)).
// Juuren muunnoksen kanssa IBM = inv(juuri × luu) × juuri = inv(luu), eli juuren koordinaatistossa.
const nivelet = LUUT.map(([nimi]) => nimi);
const ibm = new Float32Array(nivelet.length * 16);
nivelet.forEach((nimi, i) => {
  const p = maailma.get(nimi);
  const m = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -U * p[0], -U * p[1], -U * p[2], 1];
  ibm.set(m, i * 16);
});
const skin = doc.createSkin('Armature')
  .setSkeleton(solmut.get('Hips'))
  .setInverseBindMatrices(doc.createAccessor().setType('MAT4').setArray(ibm).setBuffer(buffer));
for (const nimi of nivelet) skin.addJoint(solmut.get(nimi));

// Verkko: jokainen laatikko 24 kärkeä (litteät normaalit), 12 kolmiota.
const pos = [], nor = [], uv = [], jo = [], we = [], ind = [];
const TAHOT = [
  [[1, 0, 0], [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]]],
  [[-1, 0, 0], [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]]],
  [[0, 1, 0], [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]]],
  [[0, -1, 0], [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]]],
  [[0, 0, 1], [[1, 0, 1], [1, 1, 1], [0, 1, 1], [0, 0, 1]]],
  [[0, 0, -1], [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]]],
];
LAATIKOT.forEach(([luu, x0, y0, z0, x1, y1, z1], li) => {
  const j = nivelet.indexOf(luu);
  for (const [n, kulmat] of TAHOT) {
    const alku = pos.length / 3;
    kulmat.forEach(([a, b, c], k) => {
      pos.push(U * (a ? x1 : x0), U * (b ? y1 : y0), U * (c ? z1 : z0));
      nor.push(...n);
      // Jokainen laatikko saa oman ruudun tekstuurista.
      const u0 = (li % 8) / 8, v0 = Math.floor(li / 8) / 8;
      uv.push(u0 + (k === 1 || k === 2 ? 0.12 : 0.005), v0 + (k >= 2 ? 0.12 : 0.005));
      jo.push(j, 0, 0, 0);
      we.push(1, 0, 0, 0);
    });
    // Kierretään vastapäivään ulospäin katsottuna.
    const [a, b, c] = [kulmat[0], kulmat[1], kulmat[2]];
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const r = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const oikein = r[0] * n[0] + r[1] * n[1] + r[2] * n[2] > 0;
    if (oikein) ind.push(alku, alku + 1, alku + 2, alku, alku + 2, alku + 3);
    else ind.push(alku, alku + 2, alku + 1, alku, alku + 3, alku + 2);
  }
});

const acc = (tyyppi, arr) => doc.createAccessor().setType(tyyppi).setArray(arr).setBuffer(buffer);

// Tekstuuri: ruudukko, jotta pienennys näkyy.
const pikselit = Buffer.alloc(tekstuuriKoko * tekstuuriKoko * 3);
for (let y = 0; y < tekstuuriKoko; y++) {
  for (let x = 0; x < tekstuuriKoko; x++) {
    const i = (y * tekstuuriKoko + x) * 3;
    const ruutu = (Math.floor((x * 8) / tekstuuriKoko) + Math.floor((y * 8) / tekstuuriKoko)) % 2;
    pikselit[i] = ruutu ? 170 : 120;
    pikselit[i + 1] = ruutu ? 120 : 90;
    pikselit[i + 2] = ruutu ? 80 : 60;
  }
}
const png = await sharp(pikselit, { raw: { width: tekstuuriKoko, height: tekstuuriKoko, channels: 3 } }).png().toBuffer();
const tekstuuri = doc.createTexture('vari').setImage(new Uint8Array(png)).setMimeType('image/png');
const materiaali = doc.createMaterial('Viikinki').setBaseColorTexture(tekstuuri).setRoughnessFactor(0.8).setMetallicFactor(0);

const prim = doc.createPrimitive()
  .setAttribute('POSITION', acc('VEC3', new Float32Array(pos)))
  .setAttribute('NORMAL', acc('VEC3', new Float32Array(nor)))
  .setAttribute('TEXCOORD_0', acc('VEC2', new Float32Array(uv)))
  .setAttribute('JOINTS_0', acc('VEC4', new Uint16Array(jo)))
  .setAttribute('WEIGHTS_0', acc('VEC4', new Float32Array(we)))
  .setIndices(acc('SCALAR', new Uint16Array(ind)))
  .setMaterial(materiaali);
const mesh = doc.createMesh('Ukko').addPrimitive(prim);
const meshSolmu = doc.createNode('Ukko').setMesh(mesh).setSkin(skin);
armature.addChild(meshSolmu);

// Animaatiot.
const q = (akseli, kulma) => {
  const s = Math.sin(kulma / 2);
  return [akseli[0] * s, akseli[1] * s, akseli[2] * s, Math.cos(kulma / 2)];
};
function animaatio(nimi, kesto, raidat) {
  const anim = doc.createAnimation(nimi);
  for (const [luu, akseli, amp, vaihe] of raidat) {
    const ajat = [], arvot = [];
    for (let k = 0; k <= 20; k++) {
      const t = (k / 20) * kesto;
      ajat.push(t);
      arvot.push(...q(akseli, amp * Math.sin((t / kesto) * Math.PI * 2 + vaihe)));
    }
    const sampler = doc.createAnimationSampler()
      .setInput(acc('SCALAR', new Float32Array(ajat)))
      .setOutput(acc('VEC4', new Float32Array(arvot)))
      .setInterpolation('LINEAR');
    const kanava = doc.createAnimationChannel().setTargetNode(solmut.get(luu)).setTargetPath('rotation').setSampler(sampler);
    anim.addSampler(sampler).addChannel(kanava);
  }
  return anim;
}
if (MALLI === 'susi') {
  animaatio('wolf_idle', 2, [['Tail', [0, 1, 0], 0.3, 0], ['Head', [0, 0, 1], 0.1, 1]]);
  await new NodeIO().write(ulos, doc);
  console.log(`Testisusi kirjoitettu: ${ulos} (${ind.length / 3} kolmiota, ${nivelet.length} luuta)`);
  process.exit(0);
}
animaatio('Idle', 2, [['Spine1', [1, 0, 0], 0.05, 0], ['Head', [0, 1, 0], 0.1, 1]]);
const kavely = animaatio('Walking', 1, [
  ['LeftUpLeg', [1, 0, 0], 0.5, 0], ['RightUpLeg', [1, 0, 0], 0.5, Math.PI],
  ['LeftArm', [1, 0, 0], 0.4, Math.PI], ['RightArm', [1, 0, 0], 0.4, 0],
]);
if (muunnettu) {
  // Meshyn klipeissä lantiolla on sijaintiavaimet (keinunta ±3 cm). Juuren skaala koskee niitäkin,
  // joten siivoa.py:n pitää skaalata ne, kun se leipoo juuren muunnoksen luihin.
  const ajat = [], arvot = [];
  for (let k = 0; k <= 20; k++) {
    const t = k / 20;
    ajat.push(t);
    arvot.push(0, U * (0.95 + 0.03 * Math.sin(t * Math.PI * 4)), 0);
  }
  const sampler = doc.createAnimationSampler()
    .setInput(acc('SCALAR', new Float32Array(ajat)))
    .setOutput(acc('VEC3', new Float32Array(arvot)))
    .setInterpolation('LINEAR');
  kavely.addSampler(sampler)
    .addChannel(doc.createAnimationChannel().setTargetNode(solmut.get('Hips')).setTargetPath('translation').setSampler(sampler));
}

const io = new NodeIO();
await io.write(ulos, doc);
console.log(`Testi-GLB kirjoitettu: ${ulos} (${ind.length / 3} kolmiota, ${nivelet.length} luuta, tekstuuri ${tekstuuriKoko}²` +
  (muunnettu ? `, juuren skaala ${juurenSkaala}, siirto ${juurenSiirto.join(',')}` : '') + ')');
