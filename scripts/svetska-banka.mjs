// Preračunava rangove iz baze Svetske banke i pravi predlog izmena.
// Pokretanje: node scripts/svetska-banka.mjs predlog.json izvestaj.json
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { PODACI, citaj, uTekst } from './podaci.mjs';

const API = 'https://api.worldbank.org/v2';
// Zemlje objavljuju ove podatke u različitim godinama, pa se za svaku uzima poslednji podatak
// od navedene godine (od) ili iz poslednjih nekoliko godina (unazad). Ostale liste porede istu godinu.
const PROZOR = {
  nejednakost: { od: 2019 }, lekari: { od: 2018 }, kreveti: { od: 2018 },
  alkohol: { unazad: 6 }, saobracaj: { unazad: 6 },
  'struja-po-stanovniku': { unazad: 1 }, 'uvoz-energije': { unazad: 1 },
};
// Prirodni priraštaj = natalitet - smrtnost.
const RAZLIKA = { prirastaj: ['SP.DYN.CBRT.IN', 'SP.DYN.CDRT.IN'] };

async function json(put) {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(API + put, { signal: AbortSignal.timeout(30000) });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r.json();
    } catch (e) { if (i === 3) throw e; await new Promise(z => setTimeout(z, 1500 * (i + 1))); }
  }
}

/** redovi: [{drzava, godina, vrednost}]. Vraća rang Srbije za najnoviju godinu koja ima dovoljno država. */
export function izracunaj(redovi, { stariUkupno, staraGodina, prozor }) {
  const godine = [...new Set(redovi.filter(r => r.drzava === 'SRB' && r.godina >= staraGodina).map(r => r.godina))].sort((a, b) => b - a);
  for (const g of godine) {
    const od = prozor?.od ?? g - (prozor?.unazad ?? 0), m = new Map();
    for (const r of redovi) {
      if (prozor ? r.godina < od : r.godina !== g) continue;
      if (r.drzava === 'SRB' && r.godina !== g) continue;
      const s = m.get(r.drzava);
      if (!s || r.godina > s.godina) m.set(r.drzava, r);
    }
    const s = m.get('SRB'), v = [...m.values()];
    // Kada nova godina tek počne da se puni, poređenje sa malo država ne bi bilo pošteno.
    if (v.length < 0.9 * stariUkupno) continue;
    return { rank: v.filter(r => r.vrednost > s.vrednost).length + 1, total: v.length, godina: g, vrednost: s.vrednost };
  }
  return null;
}

/** Novi broj upisuje u istom obliku kao stari: „99,95 mlrd. $“, „−0,56%“, „15.262 $“. */
export function oblik(stari, x) {
  const [, broj, ostatak] = stari.match(/^([−-]?[\d.]+(?:,\d+)?)([\s\S]*)$/);
  const dec = (broj.split(',')[1] || '').length;
  const n = x / (/^\s*mlrd/.test(ostatak) ? 1e9 : /^\s*mil/.test(ostatak) ? 1e6 : 1);
  const [ceo, dc] = Math.abs(n).toFixed(dec).split('.');
  const nula = !/[1-9]/.test(ceo + (dc || ''));
  return (n < 0 && !nula ? '−' : '') + ceo.replace(/\B(?=(\d{3})+$)/g, '.') + (dc ? ',' + dc : '') + ostatak;
}

const jeSB = d => !d.hold && /^https:\/\/data\.worldbank\.org\/indicator\//.test(d.url);

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [, , kudaPredlog, kudaIzvestaj] = process.argv;
  const P = citaj(PODACI), izv = { provereno: [], nedostupno: {} };
  const drzave = new Set((await json('/country?format=json&per_page=400'))[1].filter(x => x.region.id !== 'NA').map(x => x.id));
  const uzmi = async (ind, od) => (await json(`/country/all/indicator/${ind}?format=json&date=${od}:${new Date().getFullYear()}&per_page=9000`))[1]
    .filter(r => r.value != null && drzave.has(r.countryiso3code)).map(r => ({ drzava: r.countryiso3code, godina: +r.date, vrednost: r.value }));
  const red = P.liste.filter(jeSB);
  await Promise.all(Array.from({ length: 5 }, async () => {
    for (let d; (d = red.shift());) {
      try {
        const staraGodina = +d.when.match(/20\d\d/)[0], prozor = PROZOR[d.id];
        const od = Math.min(prozor?.od ?? 9999, staraGodina - (prozor?.unazad ?? 0));
        let v;
        if (RAZLIKA[d.id]) {
          const [a, b] = await Promise.all(RAZLIKA[d.id].map(i => uzmi(i, od)));
          const m = new Map(b.map(r => [r.drzava + r.godina, r.vrednost]));
          v = a.filter(r => m.has(r.drzava + r.godina)).map(r => ({ ...r, vrednost: r.vrednost - m.get(r.drzava + r.godina) }));
        } else v = await uzmi(d.url.match(/indicator\/([A-Z0-9.]+)/)[1], od);
        const n = izracunaj(v, { stariUkupno: d.total, staraGodina, prozor });
        if (!n) throw new Error('nema dovoljno uporedivih podataka');
        Object.assign(d, { value: oblik(d.value, n.vrednost), rank: n.rank, total: n.total });
        if (n.godina !== staraGodina) {
          d.when = d.when.replace(/20\d\d/, n.godina);
          if (/još nije|poslednja procena/.test(d.note || '')) delete d.note;
        }
        izv.provereno.push(d.id);
      } catch (e) { izv.nedostupno[d.id] = e.message; }
    }
  }));
  writeFileSync(kudaPredlog, uTekst(P)); writeFileSync(kudaIzvestaj, JSON.stringify(izv));
  console.log(`Svetska banka: provereno ${izv.provereno.length}, nedostupno ${Object.keys(izv.nedostupno).length}.`, izv.nedostupno);
}
