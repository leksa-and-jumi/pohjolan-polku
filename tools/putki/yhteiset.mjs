// Putken skriptien yhteiset apufunktiot: liput, polut, manifesti, luunimet.

import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const PUTKI = path.dirname(fileURLToPath(import.meta.url));
export const REPO = path.resolve(PUTKI, '..', '..');
export const MANIFESTI = path.join(REPO, 'assets', 'manifest.json');
export const LUUKARTAT = path.join(PUTKI, 'luukartat.json');
export const KLIPIT = path.join(PUTKI, 'klipit.json');

export const TYYPIT = ['hahmo', 'vihollinen', 'pieni-vihollinen', 'pomo', 'ase', 'puu', 'kivi', 'esine'];
export const TILAT = ['suunnitteilla', 'staging', 'hyvaksytty'];

/** Lukee liput muodossa --nimi arvo tai --lippu (true). Muut menevät listaan _. */
export function lueLiput(argv) {
  const tulos = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const [avain, suora] = a.slice(2).split('=', 2);
      if (suora !== undefined) tulos[avain] = suora;
      else if (i + 1 < argv.length && !argv[i + 1].startsWith('--')) tulos[avain] = argv[++i];
      else tulos[avain] = true;
    } else tulos._.push(a);
  }
  return tulos;
}

/** Sallii vain turvalliset id:t (kansion ja tiedoston nimeksi). */
export function tarkistaId(id) {
  if (typeof id !== 'string' || !/^[a-z0-9][a-z0-9-]*$/.test(id)) {
    throw new Error(`Virheellinen id "${id}". Käytä pieniä kirjaimia, numeroita ja viivaa (esim. viikinki, susi, puu-manty).`);
  }
  return id;
}

/** Mallin tiedostopolut sovittujen kansioiden mukaan. juuri = repon juuri (testeissä muu). */
export const polut = (id, juuri = REPO) => ({
  source: path.join(juuri, 'assets', 'source', id),
  siivottu: path.join(juuri, 'assets', 'source', id, `${id}-siivottu.glb`),
  stagingKansio: path.join(juuri, 'assets', 'staging', id),
  staging: path.join(juuri, 'assets', 'staging', id, `${id}.glb`),
  malli: path.join(juuri, 'assets', 'models', `${id}.glb`),
});

/** Juuresta laskettu polku manifestiin (aina /-erottimin). */
export const suhteellinen = (p, juuri = REPO) => path.relative(juuri, p).split(path.sep).join('/');

export function lueJson(polku) {
  return JSON.parse(fs.readFileSync(polku, 'utf8'));
}

export function lueManifesti(polku = MANIFESTI) {
  const m = lueJson(polku);
  if (m.versio !== 1 || !Array.isArray(m.mallit)) throw new Error(`Manifestin muoto on outo: ${polku}`);
  return m;
}

export function kirjoitaManifesti(m, polku = MANIFESTI) {
  fs.writeFileSync(polku, JSON.stringify(m, null, 2) + '\n');
}

export function etsiMalli(m, id) {
  return m.mallit.find((x) => x.id === id) || null;
}

export const tanaan = () => new Date().toISOString().slice(0, 10);

export const BLENDER_MACOS = '/Applications/Blender.app/Contents/MacOS/Blender';

const onAjettava = (p) => {
  try {
    return fs.statSync(p).isFile() && (process.platform === 'win32' || (fs.statSync(p).mode & 0o111) !== 0);
  } catch {
    return false;
  }
};

/**
 * Etsii Blenderin: 1) ympäristömuuttuja BLENDER, 2) blender PATHista,
 * 3) /Applications/Blender.app/Contents/MacOS/Blender. Palauttaa polun tai null.
 * Jos BLENDER on asetettu mutta polkua ei löydy, se on virhe (ei hiljaista ohitusta).
 */
export function etsiBlender(env = process.env) {
  if (env.BLENDER) {
    if (!onAjettava(env.BLENDER)) throw new Error(`BLENDER=${env.BLENDER}, mutta sitä ohjelmaa ei löydy tai sitä ei voi ajaa.`);
    return env.BLENDER;
  }
  const nimet = process.platform === 'win32' ? ['blender.exe'] : ['blender'];
  for (const kansio of String(env.PATH || '').split(path.delimiter)) {
    if (!kansio) continue;
    for (const n of nimet) {
      const p = path.join(kansio, n);
      if (onAjettava(p)) return p;
    }
  }
  return onAjettava(BLENDER_MACOS) ? BLENDER_MACOS : null;
}

/**
 * Normalisoi luun nimen vertailua varten samalla tavalla kuin three.js
 * (r128 PropertyBinding.sanitizeNodeName poistaa merkit [ ] . : /),
 * poistaa tunnetut etuliitteet (esim. "mixamorig:") ja muuttaa pieniksi kirjaimiksi.
 */
export function normalisoiLuu(nimi, etuliitteet = []) {
  let n = String(nimi).replace(/\s/g, '_').replace(/[\[\]\.:\/]/g, '');
  const lista = [...etuliitteet].map((e) => e.replace(/[\[\]\.:\/]/g, '')).sort((a, b) => b.length - a.length);
  for (const e of lista) {
    if (e && n.toLowerCase().startsWith(e.toLowerCase())) {
      n = n.slice(e.length);
      break;
    }
  }
  return n.replace(/^[_\-]+/, '').toLowerCase();
}

/** Normalisoi klipin nimen: pienet kirjaimet, vain kirjaimet ja numerot. */
export const normalisoiKlippi = (nimi) => String(nimi).toLowerCase().replace(/[^a-z0-9]/g, '');

/**
 * Kartoittaa pelin pivotit mallin luihin luukartan avulla.
 * Palauttaa { pivot: { luu, ehdokas } | null }.
 */
export function kartoitaLuut(luunimet, kartta) {
  const etuliitteet = kartta.etuliitteet || [];
  const hakemisto = new Map(luunimet.map((n) => [normalisoiLuu(n, etuliitteet), n]));
  const tulos = {};
  for (const [pivot, ensisijainen] of Object.entries(kartta.kartta || {})) {
    const ehdokkaat = [ensisijainen, ...((kartta.vaihtoehdot || {})[pivot] || [])];
    tulos[pivot] = null;
    for (const e of ehdokkaat) {
      const osuma = hakemisto.get(normalisoiLuu(e, etuliitteet));
      if (osuma) {
        tulos[pivot] = { luu: osuma, ehdokas: e };
        break;
      }
    }
  }
  return tulos;
}

// Värit päätteeseen (ei värejä, jos tuloste ohjataan tiedostoon).
const vari = (koodi) => (s) => (process.stdout.isTTY ? `\x1b[${koodi}m${s}\x1b[0m` : String(s));
export const vihrea = vari('32');
export const punainen = vari('31');
export const keltainen = vari('33');
export const lihava = vari('1');

export const kt = (tavut) => `${(tavut / 1024).toFixed(0)} kt`;

// Meshyn API-avain. Järjestys:
//   1. ympäristömuuttuja MESHY_API_KEY (myös tyhjänä, jolloin avainta ei ole: testit käyttävät tätä)
//   2. tiedosto .meshy-api-key repon juuressa (gitignoroitu, EI KOSKAAN gittiin: repo on julkinen)
//   3. macOS:n avainnippu (palvelu "meshy-api-key")
// Avainta ei koskaan tulosteta.
export const AVAINTIEDOSTO = path.join(REPO, '.meshy-api-key');
export const AVAINNIPPU_PALVELU = 'meshy-api-key';
export function lueMeshyAvain(env = process.env) {
  if (Object.prototype.hasOwnProperty.call(env, 'MESHY_API_KEY')) return String(env.MESHY_API_KEY || '').trim();
  try { const a = fs.readFileSync(AVAINTIEDOSTO, 'utf8').trim(); if (a) return a; } catch { /* ei tiedostoa */ }
  if (process.platform !== 'darwin') return '';
  try {
    return execFileSync('security', ['find-generic-password', '-s', AVAINNIPPU_PALVELU, '-w'], {
      encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 10000,
    }).trim();
  } catch { return ''; }
}
