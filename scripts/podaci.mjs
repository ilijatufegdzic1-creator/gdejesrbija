// Zajedničke funkcije za podaci.json i nulta-tacka.json.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

export const PODACI = new URL('../site/podaci.json', import.meta.url);
export const SNIMAK = new URL('../nulta-tacka.json', import.meta.url);
export const STRANICA = new URL('../site/index.html', import.meta.url);

export const citaj = put => JSON.parse(readFileSync(put, 'utf8'));
export const citajSnimak = () => existsSync(SNIMAK) ? citaj(SNIMAK) : null;

// Jedna lista = jedan red, da se u istoriji izmena vidi šta je promenjeno.
export const uTekst = P =>
  `{\n"meta": ${JSON.stringify(P.meta)},\n"liste": [\n${P.liste.map(d => JSON.stringify(d)).join(',\n')}\n]\n}\n`;
export const upisi = P => writeFileSync(PODACI, uTekst(P));
export const upisiSnimak = S => writeFileSync(SNIMAK, JSON.stringify(S, null, 1) + '\n');

export const oblasti = html =>
  [...html.match(/const CATS = (.*);/)[1].matchAll(/\['([a-z]+)'/g)].map(m => m[1]).filter(c => c !== 'sve');

const ceo = n => Number.isInteger(n) && n > 0;

/** Vraća spisak grešaka; prazan spisak znači da su podaci ispravni. */
export function proveri(P, kategorije, snimak) {
  const g = [];
  if (!P?.meta || !Array.isArray(P.liste) || !P.liste.length) return ['Fajl mora da ima "meta" i nepraznu "liste".'];
  if (typeof P.meta.frozen !== 'boolean') g.push('meta.frozen mora da bude true ili false.');
  if (!P.meta.provereno) g.push('meta.provereno (datum provere izvora) nedostaje.');
  if (snimak && !P.meta.frozen) g.push('Nulta tačka je upisana, pa meta.frozen mora da ostane true.');
  if (!snimak && P.meta.frozen) g.push('meta.frozen je true, a nulta-tacka.json ne postoji. Pokreni scripts/nulta-tacka.mjs.');
  const videni = new Set();
  for (const [i, d] of P.liste.entries()) {
    const ime = d.id || `red ${i + 1}`, lose = t => g.push(`${ime}: ${t}`);
    if (!/^[a-z0-9-]+$/.test(d.id || '')) lose('id sme da ima samo mala slova, brojeve i crticu.');
    if (videni.has(d.id)) lose('id se ponavlja.');
    videni.add(d.id);
    for (const k of ['name', 'top', 'source', 'when', 'url']) if (typeof d[k] !== 'string' || !d[k].trim()) lose(`polje "${k}" nedostaje.`);
    if (!kategorije.includes(d.cat)) lose(`nepoznata oblast "${d.cat}".`);
    if (!['top', 'bottom', 'neutral'].includes(d.better)) lose('better mora da bude top, bottom ili neutral.');
    if (d.tier != null && !['izd', 'calc', 'via'].includes(d.tier)) lose('tier mora da bude izd, calc ili via.');
    if (!/^https:\/\//.test(d.url || '')) lose('url mora da počinje sa https://.');
    if (!ceo(d.rank)) lose('rank mora da bude ceo broj veći od nule.');
    if (d.total != null && (!ceo(d.total) || d.total < 2)) lose('total mora da bude ceo broj veći od 1 ili null.');
    if (ceo(d.rank) && ceo(d.total) && d.rank > d.total) lose(`rank (${d.rank}) je veći od total (${d.total}).`);
    const s = snimak?.[d.id];
    if (s) {
      for (const k of ['base', 'baseLabel', 'baseDate']) if (d[k] !== s[k]) lose(`"${k}" je promenjeno u odnosu na nultu tačku.`);
    } else if (d.base != null || d.baseDate != null) lose('base i baseDate upisuje samo scripts/nulta-tacka.mjs.');
    else if (snimak && !d.hold) lose('nova lista nema nultu tačku. Pokreni scripts/nulta-tacka.mjs.');
  }
  for (const id of Object.keys(snimak || {})) if (!videni.has(id)) g.push(`${id}: lista sa nultom tačkom je obrisana.`);
  return g;
}

/** Upisuje nultu tačku prikazanim listama koje je još nemaju. `danas` je GGGG-MM-DD. */
export function upisiNultu(P, snimak, danas) {
  if (danas < '2027-01-01') throw new Error('Nulta tačka se upisuje tek od 1. januara 2027.');
  const prvi = !snimak, S = { ...snimak }, nove = [];
  const [g, m, d] = danas.split('-').map(Number);
  const liste = P.liste.map(r => {
    if (r.hold || S[r.id]) return r;
    const b = { base: r.rank };
    if (r.rankLabel) b.baseLabel = r.rankLabel;
    if (!prvi) b.baseDate = `${d}. ${m}. ${g}.`;
    S[r.id] = b; nove.push(r.id);
    return { ...r, ...b };
  });
  return { P: { meta: { ...P.meta, frozen: true }, liste }, S, nove };
}
