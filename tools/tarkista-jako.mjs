#!/usr/bin/env node
// Tarkistaa, että index.html:n jako src/-tiedostoihin ei muuttanut sisältöä.
//
// Käyttö:
//   node tools/tarkista-jako.mjs                 # vertaa origin/main:index.html:ään
//   node tools/tarkista-jako.mjs vanha.html      # vertaa annettuun tiedostoon
//   node tools/tarkista-jako.mjs a799bda         # vertaa git-versioon <rev>:index.html
//
// Mitä todistetaan:
//  1. Skriptien järjestys: jokainen alkuperäinen inline-<script> on korvattu
//     peräkkäisillä <script src="src/...">-tageilla samassa kohdassa, ja ulkoiset
//     skriptit (three.js) ovat ennallaan samassa järjestyksessä.
//  2. Skriptitiedostojen yhdistetty sisältö = alkuperäinen inline-skripti rivi riviltä.
//     Ainoat sallitut erot: tyhjät rivit / rivin lopun tyhjätila, pelin init()-kääreen
//     purku (ks. alla) ja kokonaisten funktiomäärittelyjen siirrot (tulostetaan).
//  3. CSS: linkitettyjen paikallisten tyylitiedostojen yhdistetty sisältö =
//     alkuperäisten <style>-lohkojen sisältö samassa järjestyksessä.
//  4. Muu HTML (kaikki paitsi <style>/<script>/tyylilinkit) on ennallaan.
//  5. Jokainen paikallinen .js-tiedosto menee läpi `node --check`:n.
//
// Miksi init()-kääre puretaan: alkuperäisessä pääskriptissä kaikki pelikoodi on
// yhden funktion init() sisällä, jota kutsutaan setTimeoutilla. Erillisten
// skriptitiedostojen täytyy jakaa muuttujansa, joten koodi on nyt ylätasolla.
// Poistetut rivit: "{", "else setTimeout(()=>{try{init()}...", "function init(){",
// ja kaksi loppuaaltosuljetta.

import { readFileSync, existsSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const arg = process.argv[2];

let origText, origName;
if (arg && existsSync(arg)) {
  origText = readFileSync(arg, 'utf8');
  origName = arg;
} else {
  const rev = arg || 'origin/main';
  origName = `${rev}:index.html`;
  try {
    origText = execFileSync('git', ['show', origName], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20, stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (e) {
    fail(`En saanut alkuperäistä: git show ${origName} epäonnistui.\n${e.stderr || e.message}`);
  }
}
const newText = readFileSync(join(ROOT, 'index.html'), 'utf8');

let errors = 0;
const notes = [];
function fail(msg) { console.error('VIRHE: ' + msg); process.exit(1); }
function err(msg) { errors++; console.error('VIRHE: ' + msg); }

const lineOf = (text, idx) => text.slice(0, idx).split('\n').length;
const isLocal = (u) => !/^[a-z][a-z0-9+.-]*:|^\/\//i.test(u);
const attr = (tag, name) => { const m = tag.match(new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i')); return m ? (m[1] ?? m[2] ?? m[3]) : null; };

// Etsii <style>, <script> ja <link rel=stylesheet> -elementit dokumenttijärjestyksessä.
function scan(html) {
  const items = [];
  const re = /<(script|style)\b([^>]*)>([\s\S]*?)<\/\1\s*>|<link\b[^>]*>/gi;
  let m;
  while ((m = re.exec(html))) {
    const start = m.index, end = re.lastIndex;
    if (!m[1]) {
      const rel = (attr(m[0], 'rel') || '').toLowerCase();
      if (rel.split(/\s+/).includes('stylesheet')) {
        const href = attr(m[0], 'href');
        items.push({ kind: isLocal(href) ? 'css-file' : 'css-ext', href, start, end });
      }
      continue;
    }
    const tag = m[1].toLowerCase();
    const contentStart = start + m[0].indexOf('>') + 1;
    if (tag === 'style') items.push({ kind: 'style', text: m[3], line: lineOf(html, contentStart), start, end });
    else {
      const src = attr('<x' + m[2] + '>', 'src');
      if (src == null) items.push({ kind: 'inline', text: m[3], line: lineOf(html, contentStart), start, end });
      else items.push({ kind: isLocal(src) ? 'js-file' : 'js-ext', src, start, end });
    }
  }
  return items;
}

// Rivit vertailua varten: rivin lopun tyhjätila pois, tyhjät rivit pois.
function lines(text, origin, firstLine = 1) {
  return text.split('\n').map((s, i) => ({ s: s.replace(/\s+$/, ''), where: `${origin}:${firstLine + i}` })).filter((l) => l.s.trim() !== '');
}

function readLocal(rel) {
  const p = join(ROOT, rel);
  if (!existsSync(p)) { err(`tiedostoa ${rel} ei ole`); return ''; }
  return readFileSync(p, 'utf8');
}

// Rivien LCS-diff; palauttaa poistetut ja lisätyt yhtenäiset pätkät.
function diff(a, b) {
  let p = 0; while (p < a.length && p < b.length && a[p].s === b[p].s) p++;
  let q = 0; while (q < a.length - p && q < b.length - p && a[a.length - 1 - q].s === b[b.length - 1 - q].s) q++;
  const A = a.slice(p, a.length - q), B = b.slice(p, b.length - q);
  const n = A.length, m = B.length;
  if ((n + 1) * (m + 1) > 60e6) fail(`liian suuri ero vertailtavaksi (${n} x ${m} riviä)`);
  const W = m + 1, dp = new Uint32Array((n + 1) * W);
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--)
    dp[i * W + j] = A[i].s === B[j].s ? dp[(i + 1) * W + j + 1] + 1 : Math.max(dp[(i + 1) * W + j], dp[i * W + j + 1]);
  const del = [], ins = [];
  let i = 0, j = 0, cd = null, ci = null;
  while (i < n || j < m) {
    if (i < n && j < m && A[i].s === B[j].s) { cd = ci = null; i++; j++; }
    else if (j < m && (i === n || dp[i * W + j + 1] >= dp[(i + 1) * W + j])) { cd = null; if (!ci) ins.push(ci = []); ci.push(B[j++]); }
    else { ci = null; if (!cd) del.push(cd = []); cd.push(A[i++]); }
  }
  return { del, ins };
}

// Pelin pääskriptin init()-kääre: { const $=..; if(!THREE)..; else setTimeout(()=>{try{init()}..},30); function init(){ ... } }
function unwrapInit(L) {
  const k = L.findIndex((l) => l.s === 'function init(){');
  const e = L.findIndex((l) => l.s.startsWith('else setTimeout(()=>{try{init()}'));
  const n = L.length;
  if (k < 0 || e < 0 || L[0].s !== '{' || L[n - 1].s !== '}' || L[n - 2].s !== '}') return null;
  const removed = [L[0], L[e], L[k], L[n - 2], L[n - 1]];
  return { lines: L.filter((l) => !removed.includes(l)), removed };
}

function compareScript(orig, files) {
  let exp = lines(orig.text, origName, orig.line);
  const act = files.flatMap((f) => lines(readLocal(f), f));
  const u = unwrapInit(exp);
  if (u) {
    exp = u.lines;
    notes.push('init()-kääre purettu (rivit poistettu alkuperäisestä):\n' + u.removed.map((l) => `    ${l.where}: ${l.s.slice(0, 90)}${l.s.length > 90 ? '…' : ''}`).join('\n'));
  }
  const { del, ins } = diff(exp, act);
  const key = (run) => run.map((l) => l.s).join('\n');
  for (const d of del) {
    const k = ins.findIndex((r) => key(r) === key(d));
    if (k >= 0 && /^function\s+[\w$]+\s*\(/.test(d[0].s)) {
      const name = d[0].s.match(/^function\s+([\w$]+)/)[1];
      notes.push(`siirretty funktio ${name} (${d.length} riviä): ${d[0].where} -> ${ins[k][0].where}`);
      ins.splice(k, 1);
    } else {
      err(`alkuperäisen rivit puuttuvat tai muuttuneet (${d.length} riviä), alkaen ${d[0].where}:\n    ${d[0].s.slice(0, 120)}`);
    }
  }
  for (const r of ins) err(`uusia tai muuttuneita rivejä (${r.length}), alkaen ${r[0].where}:\n    ${r[0].s.slice(0, 120)}`);
  return { origLines: exp.length, files: files.length };
}

// Jaon jälkeen lisätyt skriptit, jotka eivät kuulu alkuperäiseen index.html:ään. Tämä työkalu todistaa,
// että jako src/-tiedostoihin on oikein, joten myöhemmin tarkoituksella lisätyt tiedostot saa ohittaa:
//  - GLTFLoader ja meshopt-purkaja (GLB-mallien lataus, tehtava/glb-maailmaan)
//  - src/assets.js (ladattuMalli/ladatutMuunnelmat; uusi koodi, ei alkuperäisestä)
// Ohitetut tagit tulostetaan. Jaon jälkeen tehdyt muutokset olemassa oleviin src/-tiedostoihin näkyvät
// edelleen eroina; jaon todistamiseksi aja työkalu jaon tehneessä commitissa.
const SALLITUT_LISAYKSET = new Set([
  'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/GLTFLoader.js',
  'https://cdn.jsdelivr.net/npm/meshoptimizer@0.25.0/meshopt_decoder.js',
  'src/assets.js',
]);
const O = scan(origText), Nkaikki = scan(newText), N = Nkaikki.filter((x) => {
  if ((x.kind === 'js-ext' || x.kind === 'js-file') && SALLITUT_LISAYKSET.has(x.src)) { notes.push(`jaon jälkeen lisätty skripti ohitettu: ${x.src}`); return false; }
  return true;
});

// 1+2. Skriptit
const oScripts = O.filter((x) => x.kind === 'inline' || x.kind === 'js-ext');
const nScripts = N.filter((x) => x.kind === 'inline' || x.kind === 'js-ext' || x.kind === 'js-file');
const groups = [];
for (const x of nScripts) {
  if (x.kind === 'js-file') { const g = groups[groups.length - 1]; if (g && g.kind === 'files') g.files.push(x.src); else groups.push({ kind: 'files', files: [x.src] }); }
  else groups.push(x);
}
if (groups.length !== oScripts.length) err(`skriptiryhmien määrä ei täsmää: alkuperäisessä ${oScripts.length}, uudessa ${groups.length}`);
const allJs = [];
for (let i = 0; i < Math.min(groups.length, oScripts.length); i++) {
  const o = oScripts[i], g = groups[i];
  if (o.kind === 'js-ext') {
    if (g.kind !== 'js-ext' || g.src !== o.src) err(`skripti #${i + 1}: odotettiin ulkoista ${o.src}, löytyi ${g.src || g.files?.join(', ') || g.kind}`);
    else console.log(`ok  skripti #${i + 1}: ulkoinen ${o.src}`);
  } else if (g.kind === 'files') {
    const before = errors;
    const r = compareScript(o, g.files);
    allJs.push(...g.files);
    if (errors === before) console.log(`ok  skripti #${i + 1} (${origName} rivi ${o.line}, ${r.origLines} ei-tyhjää riviä) = ${g.files.join(' + ')}`);
  } else if (g.kind === 'inline') {
    if (lines(g.text, 'uusi').map((l) => l.s).join('\n') !== lines(o.text, 'vanha').map((l) => l.s).join('\n')) err(`skripti #${i + 1}: inline-skripti muuttunut`);
  } else err(`skripti #${i + 1}: odotettiin inline-skriptin korvaavia src-tiedostoja, löytyi ${g.src}`);
}

// 3. CSS
const oCss = O.filter((x) => x.kind === 'style');
const nCssFiles = N.filter((x) => x.kind === 'css-file').map((x) => x.href);
const nInlineCss = N.filter((x) => x.kind === 'style');
{
  const exp = oCss.flatMap((x) => lines(x.text, origName, x.line));
  const act = [...nCssFiles.flatMap((f) => lines(readLocal(f), f)), ...nInlineCss.flatMap((x) => lines(x.text, 'index.html', x.line))];
  const { del, ins } = diff(exp, act);
  for (const d of del) err(`CSS: alkuperäisen rivit puuttuvat/muuttuneet (${d.length}), alkaen ${d[0].where}:\n    ${d[0].s.slice(0, 120)}`);
  for (const r of ins) err(`CSS: uusia/muuttuneita rivejä (${r.length}), alkaen ${r[0].where}:\n    ${r[0].s.slice(0, 120)}`);
  if (!del.length && !ins.length) console.log(`ok  CSS: ${oCss.length} <style>-lohkoa (${exp.length} ei-tyhjää riviä) = ${[...nCssFiles, ...nInlineCss.map(() => 'inline')].join(' + ')}`);
}

// 4. Muu HTML ennallaan
function strip(html, items) {
  let out = '', pos = 0;
  for (const x of items) {
    if (x.kind === 'css-ext') continue;
    out += html.slice(pos, x.start) + '\n'; pos = x.end;
  }
  return out + html.slice(pos);
}
{
  const exp = lines(strip(origText, O), origName), act = lines(strip(newText, Nkaikki), 'index.html');
  const { del, ins } = diff(exp, act);
  for (const d of del) err(`HTML: alkuperäisen rivit puuttuvat/muuttuneet, alkaen ${d[0].where}:\n    ${d[0].s.slice(0, 120)}`);
  for (const r of ins) err(`HTML: uusia/muuttuneita rivejä, alkaen ${r[0].where}:\n    ${r[0].s.slice(0, 120)}`);
  if (!del.length && !ins.length) console.log(`ok  muu HTML ennallaan (${exp.length} ei-tyhjää riviä)`);
}

// 5. node --check
for (const f of allJs) {
  const r = spawnSync(process.execPath, ['--check', join(ROOT, f)], { encoding: 'utf8' });
  if (r.status !== 0) err(`node --check ${f} epäonnistui:\n${r.stderr}`);
}
if (allJs.length) console.log(`ok  node --check: ${allJs.length} tiedostoa`);

if (notes.length) console.log('\nSallitut, tarkoitukselliset erot:\n' + notes.map((n) => '  - ' + n).join('\n'));
if (errors) { console.error(`\nTULOS: ${errors === 1 ? '1 virhe' : errors + ' virhettä'} – sisältö EI vastaa alkuperäistä.`); process.exit(1); }
console.log(`\nTULOS: sisältö on identtinen alkuperäiseen (${origName}); erot vain tyhjätilassa ja yllä luetelluissa kohdissa.`);
