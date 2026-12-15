// Tekee pelin GLB-latauksen testaamiseen testimallit kuusesta, koivusta, kivestä ja kannoista.
// Mallit ovat kuten siivotut Meshy-mallit: korkeus metreinä, origo jalkojen kohdalla (y=0).
// Puissa on kaksi materiaalia ("runko" ja "lehvasto"), kivessä yksi ("kivi"). Kaikissa on oma värikuva,
// jotta pelin hillitty sävytys tulee testatuksi.
//
// Käyttö (tools-kansiossa):
//   node putki/testi/tee-maailmamallit.mjs [--ulos kansio]
// Tekee kaksi muunnelmaa kustakin: kuusi-a/-b, koivu-a/-b ja kivi-a/-b, sekä kannot kanto-a (kuusi) ja kanto-b (koivu).
// Oletuskansio on tools/putki/testi/. Pelissä testaus: kopioi ne
// kansioon assets/models/ (ÄLÄ committaa niitä sinne).

import { Document, NodeIO } from '@gltf-transform/core';
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { lueLiput } from '../yhteiset.mjs';

const tama = path.dirname(fileURLToPath(import.meta.url));
const liput = lueLiput(process.argv.slice(2));
const ulos = path.resolve(liput.ulos || tama);
fs.mkdirSync(ulos, { recursive: true });

// Toistettava satunnaisluku ja kohina
let siemen = 1234567;
const rnd = () => { siemen = (siemen * 1103515245 + 12345) >>> 0; return siemen / 4294967296; };
const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
function kohina(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), fx = x - ix, fy = y - iy, fz = z - iz;
  const s = (t) => t * t * (3 - 2 * t), l = (a, b, t) => a + (b - a) * t;
  const h = (a, b, c) => hash(ix + a, iy + b, iz + c);
  return l(l(l(h(0, 0, 0), h(1, 0, 0), s(fx)), l(h(0, 1, 0), h(1, 1, 0), s(fx)), s(fy)),
    l(l(h(0, 0, 1), h(1, 0, 1), s(fx)), l(h(0, 1, 1), h(1, 1, 1), s(fx)), s(fy)), s(fz));
}

/* ---------- geometria: { p: [], uv: [], i: [] } ---------- */
const uusi = () => ({ p: [], uv: [], i: [] });
function lisaa(g, o) { const b = g.p.length / 3; g.p.push(...o.p); g.uv.push(...o.uv); g.i.push(...o.i.map((k) => k + b)); }
// Pyörähdyskappale: profiili [[y, r]], r(kulma) voi vaihdella (sakarat)
function pyorahdys(profiili, seg, sade = (r) => r, uvV = 1) {
  const g = uusi();
  profiili.forEach(([y, r], j) => {
    for (let s = 0; s <= seg; s++) {
      const a = (s / seg) * Math.PI * 2, rr = sade(r, a, j);
      g.p.push(Math.cos(a) * rr, y, Math.sin(a) * rr); g.uv.push(s / seg, (j / (profiili.length - 1)) * uvV);
    }
  });
  for (let j = 0; j < profiili.length - 1; j++) for (let s = 0; s < seg; s++) {
    const a = j * (seg + 1) + s, b = a + seg + 1;
    g.i.push(a, b, a + 1, a + 1, b, b + 1);
  }
  return g;
}
// Kohinalla muotoiltu pallo (UV-pallo)
function mykky(cx, cy, cz, rx, ry, rz, so, voima = 0.35, seg = 14) {
  const g = uusi(), ri = seg / 2 | 0;
  for (let j = 0; j <= ri; j++) for (let s = 0; s <= seg; s++) {
    const th = (j / ri) * Math.PI, a = (s / seg) * Math.PI * 2;
    const x = Math.sin(th) * Math.cos(a), y = Math.cos(th), z = Math.sin(th) * Math.sin(a);
    const k = 1 - voima / 2 + voima * kohina(x * 2.2 + so, y * 2.2, z * 2.2 - so);
    g.p.push(cx + x * rx * k, cy + y * ry * k, cz + z * rz * k); g.uv.push(s / seg, j / ri);
  }
  for (let j = 0; j < ri; j++) for (let s = 0; s < seg; s++) {
    const a = j * (seg + 1) + s, b = a + seg + 1;
    g.i.push(a, a + 1, b, a + 1, b + 1, b);
  }
  return g;
}

/* ---------- tekstuurit ---------- */
async function kuva(koko, f) {
  const px = Buffer.alloc(koko * koko * 3);
  for (let y = 0; y < koko; y++) for (let x = 0; x < koko; x++) { const c = f(x, y); px.set(c.map((v) => Math.max(0, Math.min(255, v | 0))), (y * koko + x) * 3); }
  return new Uint8Array(await sharp(px, { raw: { width: koko, height: koko, channels: 3 } }).png().toBuffer());
}
const kaarna = () => kuva(128, (x, y) => { const n = kohina(x / 6, y / 30, 0) * 0.6 + kohina(x / 2, y / 6, 3) * 0.4; const k = 0.55 + 0.6 * n; return [96 * k, 70 * k, 48 * k]; });
const havut = () => kuva(128, (x, y) => { const n = kohina(x / 5, y / 5, 7) * 0.7 + hash(x, y, 1) * 0.3; const k = 0.6 + 0.7 * n; return [40 * k, 92 * k, 46 * k]; });
const koivunKuori = () => kuva(128, (x, y) => { const v = kohina(x / 16, y / 4, 11); const m = v > 0.72 ? 0.18 : 1; const k = (0.85 + 0.15 * hash(x, y, 2)) * m; return [232 * k, 228 * k, 214 * k]; });
const lehdet = () => kuva(128, (x, y) => { const n = kohina(x / 6, y / 6, 5) * 0.6 + hash(x, y, 4) * 0.4; const k = 0.6 + 0.6 * n; return [96 * k, 150 * k, 50 * k]; });
const kivipinta = () => kuva(128, (x, y) => { const n = kohina(x / 12, y / 12, 9) * 0.6 + kohina(x / 3, y / 3, 13) * 0.4; const k = 0.55 + 0.55 * n; return [150 * k, 146 * k, 138 * k]; });

/* ---------- GLB ---------- */
function normaalit(p, ind) {
  const n = new Float32Array(p.length);
  for (let t = 0; t < ind.length; t += 3) {
    const [a, b, c] = [ind[t] * 3, ind[t + 1] * 3, ind[t + 2] * 3];
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const k of [a, b, c]) { n[k] += nx; n[k + 1] += ny; n[k + 2] += nz; }
  }
  for (let k = 0; k < n.length; k += 3) { const l = Math.hypot(n[k], n[k + 1], n[k + 2]) || 1; n[k] /= l; n[k + 1] /= l; n[k + 2] /= l; }
  return n;
}
async function tallenna(nimi, osat) {
  const doc = new Document(), buffer = doc.createBuffer();
  const acc = (tyyppi, arr) => doc.createAccessor().setType(tyyppi).setArray(arr).setBuffer(buffer);
  const scene = doc.createScene(nimi), juuri = doc.createNode(nimi);
  scene.addChild(juuri);
  for (const { nimi: osa, g, kuva: png, karheus } of osat) {
    const p = new Float32Array(g.p), ind = new Uint32Array(g.i);
    const tex = doc.createTexture(osa).setImage(png).setMimeType('image/png');
    const mat = doc.createMaterial(osa).setBaseColorTexture(tex).setRoughnessFactor(karheus).setMetallicFactor(0);
    const prim = doc.createPrimitive().setMaterial(mat).setIndices(acc('SCALAR', ind))
      .setAttribute('POSITION', acc('VEC3', p)).setAttribute('NORMAL', acc('VEC3', normaalit(p, ind))).setAttribute('TEXCOORD_0', acc('VEC2', new Float32Array(g.uv)));
    juuri.addChild(doc.createNode(osa).setMesh(doc.createMesh(osa).addPrimitive(prim)));
  }
  const tiedosto = path.join(ulos, nimi + '.glb');
  await new NodeIO().write(tiedosto, doc);
  let ymin = Infinity, ymax = -Infinity;
  for (const o of osat) for (let k = 1; k < o.g.p.length; k += 3) { ymin = Math.min(ymin, o.g.p[k]); ymax = Math.max(ymax, o.g.p[k]); }
  console.log(`${tiedosto}: ${osat.map((o) => o.nimi).join(' + ')}, y ${ymin.toFixed(2)}..${ymax.toFixed(2)} m, ${(fs.statSync(tiedosto).size / 1024).toFixed(0)} kt`);
}

// Kaksi muunnelmaa kustakin (a ja b), kuten pelin <tyyppi>-<kirjain>.glb-muunnelmat.
for (const [kirjain, v] of [['a', 0], ['b', 1]]) {
  // Kuusi, 11 m (b: 9 m ja kapeampi): kapeneva runko ja sakaraiset, alaspäin roikkuvat oksakerrokset
  {
    const H = v ? 9 : 11, L = v ? 7 : 9, R = v ? 2.0 : 2.6;
    const runko = pyorahdys([[-0.1, 0.32], [0.4, 0.27], [H * 0.36, 0.2], [H * 0.73, 0.11], [H - 0.4, 0.03]], 10, (r) => r, 4);
    const lehvat = uusi();
    for (let k = 0; k < L; k++) {
      const t = k / (L - 1), y0 = 1.6 + t * (H - 2.8), r = R * (1 - t) + 0.35, h = 1.9 - t * 0.7, kierto = rnd() * 6;
      const sakarat = 7 + (k % 3);
      // profiili alhaalta ylös, jotta normaalit osoittavat ulospäin
      lisaa(lehvat, pyorahdys([[y0 - 0.35, r * 0.75], [y0 - 0.15, r], [y0 + h * 0.35, r * 0.7], [y0 + h, 0.05]], 28,
        (rr, a, j) => j === 3 ? rr : rr * (0.72 + 0.28 * Math.abs(Math.cos((a + kierto) * sakarat / 2))), 1));
    }
    await tallenna('kuusi-' + kirjain, [
      { nimi: 'runko', g: runko, kuva: await kaarna(), karheus: 0.95 },
      { nimi: 'lehvasto', g: lehvat, kuva: await havut(), karheus: 0.9 },
    ]);
  }
  // Koivu, 10 m: valkoinen runko ja möykyistä koottu latvus (b: kaksihaarainen ja kapeampi latvus)
  {
    const runko = pyorahdys([[-0.1, 0.2], [0.5, 0.17], [5, 0.12], [8.5, 0.05]], 10, (r) => r, 6);
    const latvus = uusi();
    if (!v) {
      lisaa(latvus, mykky(0, 6.8, 0, 1.9, 2.4, 1.9, 1));
      lisaa(latvus, mykky(0.9, 5.4, 0.5, 1.3, 1.3, 1.3, 4));
      lisaa(latvus, mykky(-0.7, 8.4, -0.3, 1.1, 1.4, 1.1, 8));
    } else {
      lisaa(latvus, mykky(0.6, 7.2, 0, 1.2, 2.6, 1.2, 3));
      lisaa(latvus, mykky(-0.8, 6.2, 0.3, 1.1, 2.0, 1.1, 6));
      lisaa(latvus, mykky(0, 4.8, -0.6, 0.9, 1.0, 0.9, 9));
    }
    await tallenna('koivu-' + kirjain, [
      { nimi: 'runko', g: runko, kuva: await koivunKuori(), karheus: 0.8 },
      { nimi: 'lehvasto', g: latvus, kuva: await lehdet(), karheus: 0.85 },
    ]);
  }
  // Kivi, noin 1,1 m korkea ja 2 m leveä (b: pitkulaisempi ja rosoisempi), pohja y=0:ssa
  {
    const g = v ? mykky(0, 0.5, 0, 1.2, 0.65, 0.7, 5, 0.7, 20) : mykky(0, 0.55, 0, 1.0, 0.7, 0.85, 2, 0.5, 20);
    for (let k = 1; k < g.p.length; k += 3) g.p[k] = Math.max(0, g.p[k]);
    let ymin = Infinity; for (let k = 1; k < g.p.length; k += 3) ymin = Math.min(ymin, g.p[k]);
    for (let k = 1; k < g.p.length; k += 3) g.p[k] -= ymin;
    await tallenna('kivi-' + kirjain, [{ nimi: 'kivi', g, kuva: await kivipinta(), karheus: 0.95 }]);
  }
  // Kanto, 0,6 m: a = kuusen (ruskea kaarna), b = koivun (valkoinen kuori). Kyljet ja vaalea sahattu pinta.
  {
    const R = v ? 0.26 : 0.34, kyljet = pyorahdys([[-0.05, R * 1.3], [0.12, R * 1.08], [0.5, R], [0.6, R * 0.97]], 12, (r, a, j) => r * (j ? 1 : 0.9 + 0.1 * Math.cos(a * 5)), 1);
    const kansi = pyorahdys([[0.6, R * 0.97], [0.63, R * 0.5], [0.6, 0]], 12);
    await tallenna('kanto-' + kirjain, [
      { nimi: 'runko', g: kyljet, kuva: v ? await koivunKuori() : await kaarna(), karheus: 0.9 },
      { nimi: 'leikkaus', g: kansi, kuva: await kuva(64, (x, y) => { const r = Math.hypot(x - 32, y - 32); const k = 0.8 + 0.2 * Math.sin(r * 1.2); return [205 * k, 170 * k, 120 * k]; }), karheus: 0.9 },
    ]);
  }
}
