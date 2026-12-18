#!/usr/bin/env node
// Maaston pelitekstuurit (src/maasto.js käyttää näitä).
//
// Lähde: assets/source/maasto-tekstuurit/<nimi>.png (gitignoroitu, Meshyn/kuvageneraattorin kuvat, 1024 px).
// Tulos: assets/textures/maasto-<kerros>.jpg (väri, 512 tai 1024 px) ja maasto-<kerros>-n.jpg (512 px:
//        R,G = normaalin x,y tangenttiavaruudessa (u = +x, v = +z maailmassa), B = korkeus 0..1 sekoitusta varten).
// Lisäksi tulostaa jokaisen kerroksen keskivärin (lineaarinen RGB), joka kopioidaan src/maasto.js:n MAASTO_KESKI-taulukkoon.
//
// Vaiheet:
//  1. Valaistuksen tasaus: kirkkaus jaetaan laajalla (kiertyvällä) sumennuksella, jolloin isot tummat ja vaaleat läiskät
//     häviävät, mutta pieni yksityiskohta jää (high-pass).
//  2. Saumojen korjaus: reunojen värieroa tasataan matalataajuisella korjauskentällä, joka vaimenee kohti kuvan keskustaa.
//  3. Normaalikartta korkeudesta (kirkkaus, high-pass), Sobel kiertyvillä reunoilla.
//  4. Esikatselu 2x2-tiilityksenä: --esikatselu <kansio>.
//
// Käyttö: cd tools && node maasto/tekstuurit.mjs [--lahde <kansio>] [--esikatselu <kansio>]
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const JUURI = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const LAHDE = arg('--lahde', join(JUURI, 'assets', 'source', 'maasto-tekstuurit'));
const ESIK = arg('--esikatselu', null);
const KOHDE = join(JUURI, 'assets', 'textures');

// kerros: lähdekuva, tasauksen voimakkuus, normaalin voimakkuus, korkeuden high-pass-säde
const KERROKSET = [
// jakso: kuva koostuu 2x2 samasta ruudusta (mitattu autokorrelaatiolla) -> otetaan yksi jakso (512 px) keskeltä.
// Jakson reunat ovat silloin valmiiksi saumattomat, ja reunakorjaus jää lähes nollaksi.
  { id: 'ruoho', lahde: 'ruoho-uusi-1', jakso: true, tasaus: 1, normaali: 2.2, hp: 12 },
  { id: 'metsa', lahde: 'metsanpohja-2', jakso: true, tasaus: .9, normaali: 3.0, hp: 12 },
  { id: 'kallio', lahde: 'kallio-uusi-2', jakso: true, tasaus: 1, normaali: 4.5, hp: 24 },
  { id: 'hiekka', lahde: 'hiekka-1', jakso: true, tasaus: 1, normaali: 2.0, hp: 8 },
  { id: 'lumi', lahde: 'lumi-1', jakso: true, tasaus: .8, normaali: 6.0, hp: 32 },
  { id: 'polku', lahde: 'polku-1', jakso: false, tasaus: .9, normaali: 3.5, hp: 32 },
];

// Kiertyvä laatikkosumennus (yksi kanava), kolme kierrosta ~ Gauss
function sumenna(a, N, r) {
  let src = Float32Array.from(a), tmp = new Float32Array(N * N);
  const w = 2 * r + 1;
  for (let k = 0; k < 3; k++) {
    for (let y = 0; y < N; y++) { let s = 0; for (let x = -r; x <= r; x++) s += src[y * N + ((x % N) + N) % N];
      for (let x = 0; x < N; x++) { tmp[y * N + x] = s / w; s += src[y * N + (x + r + 1) % N] - src[y * N + ((x - r) % N + N) % N]; } }
    for (let x = 0; x < N; x++) { let s = 0; for (let y = -r; y <= r; y++) s += tmp[(((y % N) + N) % N) * N + x];
      for (let y = 0; y < N; y++) { src[y * N + x] = s / w; s += tmp[((y + r + 1) % N) * N + x] - tmp[(((y - r) % N + N) % N) * N + x]; } }
  }
  return src;
}
const s2l = (v) => { v /= 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); };

async function kasittele(k) {
  let kuva = sharp(join(LAHDE, k.lahde + '.png')).removeAlpha().resize(1024, 1024);
  if (k.jakso) kuva = sharp(await kuva.png().toBuffer()).extract({ left: 256, top: 256, width: 512, height: 512 });
  const { data, info } = await kuva.raw().toBuffer({ resolveWithObject: true });
  const N = info.width, P = N * N, ch = [0, 1, 2].map((c) => { const a = new Float32Array(P); for (let i = 0; i < P; i++) a[i] = data[i * 3 + c]; return a; });
  // 1. valaistuksen tasaus
  const L = new Float32Array(P); for (let i = 0; i < P; i++) L[i] = .3 * ch[0][i] + .59 * ch[1][i] + .11 * ch[2][i];
  let ka = 0; for (let i = 0; i < P; i++) ka += L[i]; ka /= P;
  const B = sumenna(L, N, Math.round(N / 10));
  for (let i = 0; i < P; i++) { const f = Math.pow(Math.min(1.7, Math.max(.6, ka / Math.max(1, B[i]))), k.tasaus); for (const c of ch) c[i] *= f; }
  // 2. saumat: reunan erotus (sumennettuna reunan suunnassa) jaetaan puoliksi molemmille puolille ja vaimennetaan kohti keskustaa
  for (const c of ch) {
    for (const vaaka of [true, false]) {
      const d = new Float32Array(N);
      for (let t = 0; t < N; t++) d[t] = vaaka ? c[t * N + N - 1] - c[t * N] : c[(N - 1) * N + t] - c[t];
      const ds = new Float32Array(N); const r = 6;
      for (let t = 0; t < N; t++) { let s = 0; for (let j = -r; j <= r; j++) s += d[((t + j) % N + N) % N]; ds[t] = s / (2 * r + 1); }
      for (let t = 0; t < N; t++) for (let s = 0; s < N; s++) {
        const u = s / (N - 1), wA = Math.max(0, 1 - u * 4), wB = Math.max(0, 1 - (1 - u) * 4); // reunan läheltä
        const i = vaaka ? t * N + s : s * N + t;
        c[i] += ds[t] * .5 * (wA * wA - wB * wB);
      }
    }
  }
  // väri ulos + keskiväri
  const rgb = Buffer.alloc(P * 3), kesk = [0, 0, 0];
  for (let i = 0; i < P; i++) for (let c = 0; c < 3; c++) { const v = Math.max(0, Math.min(255, Math.round(ch[c][i]))); rgb[i * 3 + c] = v; kesk[c] += s2l(v); }
  // 3. korkeus = kirkkauden high-pass, normaalikartta 512 px:ssä
  const M = Math.min(N, 512), q = N / M, h = new Float32Array(M * M);
  for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) { let s = 0; for (let dy = 0; dy < q; dy++) for (let dx = 0; dx < q; dx++) { const i = (q * y + dy) * N + q * x + dx; s += .3 * rgb[i * 3] + .59 * rgb[i * 3 + 1] + .11 * rgb[i * 3 + 2]; } h[y * M + x] = s / (q * q) / 255; }
  const hb = sumenna(h, M, Math.max(2, Math.round(k.hp / 2))), hs = sumenna(h, M, 1);
  const hh = new Float32Array(M * M); let mn = 1e9, mx = -1e9;
  for (let i = 0; i < M * M; i++) { hh[i] = hs[i] - hb[i]; }
  const lajit = Float32Array.from(hh).sort(); mn = lajit[Math.floor(M * M * .02)]; mx = lajit[Math.floor(M * M * .98)];
  const nrm = Buffer.alloc(M * M * 3), H = (x, y) => hh[((y + M) % M) * M + (x + M) % M];
  for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) {
    const dx = (H(x + 1, y - 1) + 2 * H(x + 1, y) + H(x + 1, y + 1) - H(x - 1, y - 1) - 2 * H(x - 1, y) - H(x - 1, y + 1)) / 8;
    const dy = (H(x - 1, y + 1) + 2 * H(x, y + 1) + H(x + 1, y + 1) - H(x - 1, y - 1) - 2 * H(x, y - 1) - H(x + 1, y - 1)) / 8;
    // u kasvaa x:n mukana, v pienenee kuvan rivin kasvaessa (flipY): nx = -dH/du, ny = -dH/dv = +dH/dy_kuva
    const kerroin = k.normaali * 24;
    let nx = -dx * kerroin, ny = dy * kerroin; const l = Math.hypot(nx, ny, 1); nx /= l; ny /= l;
    const i = (y * M + x) * 3;
    nrm[i] = Math.round((nx * .5 + .5) * 255); nrm[i + 1] = Math.round((ny * .5 + .5) * 255);
    nrm[i + 2] = Math.round(Math.max(0, Math.min(1, (hh[y * M + x] - mn) / (mx - mn))) * 255);
  }
  mkdirSync(KOHDE, { recursive: true });
  const fV = join(KOHDE, `maasto-${k.id}.jpg`), fN = join(KOHDE, `maasto-${k.id}-n.jpg`);
  await sharp(rgb, { raw: { width: N, height: N, channels: 3 } }).jpeg({ quality: 80, mozjpeg: true, chromaSubsampling: '4:2:0' }).toFile(fV);
  await sharp(nrm, { raw: { width: M, height: M, channels: 3 } }).jpeg({ quality: 88, mozjpeg: true, chromaSubsampling: '4:4:4' }).toFile(fN);
  if (ESIK) {
    mkdirSync(ESIK, { recursive: true });
    for (const [f, n] of [[fV, N], [fN, M]]) {
      const b = await sharp(f).resize(512, 512).toBuffer();
      await sharp({ create: { width: 1024, height: 1024, channels: 3, background: '#000' } })
        .composite([[0, 0], [512, 0], [0, 512], [512, 512]].map(([left, top]) => ({ input: b, left, top }))).jpeg().toFile(join(ESIK, 'tiili-' + f.split('/').pop()));
    }
  }
  return kesk.map((v) => +(v / P).toFixed(4));
}

const keskiarvot = {};
for (const k of KERROKSET) keskiarvot[k.id] = await kasittele(k);
console.log('MAASTO_KESKI (lineaarinen RGB):', JSON.stringify(keskiarvot));
