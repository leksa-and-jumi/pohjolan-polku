#!/usr/bin/env node
// Kokoaa pelin avoimen version (Cloudflare) kansioon cloudflare/julkaisu/. Ohje: docs/avoin-versio.md
//  - samat tiedostot kuin Claude-artifaktissa (tools/julkaisulista-peli.mjs)
//  - mallit, äänipaketit ja valikon video (tools/peli-blobit.json) nimellä _blob/<tiiviste>.<pääte> ja oma blobit.json,
//    joten pelin koodi toimii samoin kuin artifaktissa. Äänet ovat base64-paketteina, eivät erillisinä äänitiedostoina.
// julkaisu/ on gitignoroitu: siinä on Envato-ääniä, joten sitä EI saa viedä julkiseen repoon.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const JUURI = resolve(dirname(fileURLToPath(import.meta.url)), '..'), ULOS = join(JUURI, 'cloudflare', 'julkaisu');
rmSync(ULOS, { recursive: true, force: true });
const vie = (mista, nimi) => { const p = join(ULOS, nimi); mkdirSync(dirname(p), { recursive: true }); copyFileSync(mista, p); return statSync(p).size; };
let tavut = 0, maara = 0;
const lista = JSON.parse(execFileSync(process.execPath, [join(JUURI, 'tools', 'julkaisulista-peli.mjs')], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }));
for (const { as, path } of lista) if (as !== 'blobit.json') { tavut += vie(path, as); maara++; }
const kartta = {}, puuttuu = [];
for (const avain of Object.keys(JSON.parse(readFileSync(join(JUURI, 'tools', 'peli-blobit.json'), 'utf8')))) {
  const p = join(JUURI, avain.startsWith('assets/aanet/') ? avain.replace('assets/aanet/', 'assets/aanet/paketit/') : avain);
  if (!existsSync(p)) { puuttuu.push(avain); continue; }
  const nimi = '_blob/' + createHash('sha256').update(readFileSync(p)).digest('hex').slice(0, 24) + extname(p);
  tavut += vie(p, nimi); maara++; kartta[avain] = '/' + nimi;
}
writeFileSync(join(ULOS, 'blobit.json'), JSON.stringify(kartta));
writeFileSync(join(ULOS, '_headers'), '/_blob/*\n  Cache-Control: public, max-age=31536000, immutable\n/*\n  X-Content-Type-Options: nosniff\n');
console.log(`${maara} tiedostoa, ${(tavut / 1e6).toFixed(1)} Mt -> cloudflare/julkaisu/`);
if (puuttuu.length) { console.error('Puuttuu: ' + puuttuu.join(', ')); process.exitCode = 1; }
