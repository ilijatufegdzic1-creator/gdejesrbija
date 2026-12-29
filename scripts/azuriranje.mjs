// Pušta u podaci.json samo ispravne izmene iz predloga; sve ostalo ostaje kako je bilo.
// Pokretanje: node scripts/azuriranje.mjs predlog.json osnova.json izvestaj.json opis.txt
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { PODACI, citaj, upisi } from './podaci.mjs';

const CEKAONICA = new URL('../na-proveri.json', import.meta.url);
const PROVERE = new URL('../provere.json', import.meta.url);
const SME = ['value', 'rank', 'total', 'when', 'url', 'rankLabel', 'note', 'data'];
const MESECI = ['januara', 'februara', 'marta', 'aprila', 'maja', 'juna', 'jula', 'avgusta', 'septembra', 'oktobra', 'novembra', 'decembra'];

const isto = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const ceo = n => Number.isInteger(n) && n > 0;
const dana = (a, b) => (Date.parse(b) - Date.parse(a)) / 864e5;
const godina = t => Math.max(0, ...[...String(t).matchAll(/20\d\d/g)].map(Number));
const domen = u => { try { const x = new URL(u); return x.protocol === 'https:' ? x.hostname : null; } catch { return null; } };
const tekst = (t, max) => t === undefined || (typeof t === 'string' && t.trim() && t.length <= max && !/[<>]/.test(t));

/** Razlog zbog kog red ne sme da prođe, ili null. */
function zabrana(s, n) {
  if (s.hold) return 'lista je na čekanju';
  if (!ceo(n.rank)) return 'rang nije ceo broj';
  if (s.total == null ? n.total != null : !ceo(n.total) || n.total < 2 || n.rank > n.total) return 'ukupan broj nije ispravan';
  if (!domen(n.url) || domen(n.url) !== domen(s.url)) return 'link vodi na drugi sajt';
  if (typeof n.when !== 'string' || !tekst(n.when, 160)) return 'datum izdanja nije ispravan';
  if (godina(n.when) < godina(s.when)) return 'podatak je stariji od postojećeg';
  if (!tekst(n.value, 100) || !tekst(n.note, 400) || !tekst(n.data, 200)) return 'tekst nije ispravan';
  if ((s.value === undefined) !== (n.value === undefined)) return 'polje value je dodato ili obrisano';
  if ((s.rankLabel === undefined) !== (n.rankLabel === undefined) || (n.rankLabel !== undefined && !/^[\p{L}\d–−+.-]{1,12}$/u.test(n.rankLabel))) return 'oznaka ranga nije ispravna';
  return null;
}
const velikSkok = (s, n) => Math.abs(n.rank - s.rank) > Math.max(10, 0.15 * (s.total || 0)) || (s.total && Math.abs(n.total - s.total) > 0.25 * s.total);

export function spoji({ sada, osnova, predlog, cekaonica = {}, provere = {}, izvestaj = {}, danas }) {
  const c = structuredClone(cekaonica), pr = { ...provere }, r = { izmene: [], ceka: [], odbijeno: [] };
  const O = new Map(osnova.liste.map(d => [d.id, d])), N = new Map(predlog.liste.map(d => [d.id, d]));
  const proveren = new Set(Array.isArray(izvestaj.provereno) ? izvestaj.provereno : []);
  const liste = sada.liste.map(s => {
    const o = O.get(s.id), n0 = N.get(s.id);
    if (proveren.has(s.id) && !s.hold) pr[s.id] = danas;
    if (!o || !n0 || isto(o, n0)) { if (proveren.has(s.id)) delete c[s.id]; return s; }
    const n = { ...s };
    for (const k of SME) if (!isto(o[k], n0[k])) { if (n0[k] === undefined) delete n[k]; else n[k] = n0[k]; }
    if (isto(s, n)) return s;
    const z = zabrana(s, n);
    if (z) { r.odbijeno.push(`${s.id}: ${z}`); delete pr[s.id]; if (provere[s.id]) pr[s.id] = provere[s.id]; return s; }
    if (velikSkok(s, n)) {
      const w = c[s.id];
      // Veliki skok prolazi tek kada ga i sledeće čitanje, najmanje 5 dana kasnije, potvrdi.
      if (!(w && w.rank === n.rank && w.total === n.total && dana(w.datum, danas) >= 5)) {
        if (!(w && w.rank === n.rank && w.total === n.total)) c[s.id] = { rank: n.rank, total: n.total, datum: danas };
        r.ceka.push(`${s.id}: ${s.rank} → ${n.rank}`); return s;
      }
    }
    delete c[s.id];
    if (s.prev != null && n.when !== s.when) {
      n.prev = s.rank; delete n.prevWhen; delete n.prevLabel;
      if (s.rankLabel) n.prevLabel = s.rankLabel;
    }
    r.izmene.push(`${s.name}: ${s.rank}${s.total ? '/' + s.total : ''} → ${n.rank}${n.total ? '/' + n.total : ''}`);
    return n;
  });
  const meta = { ...sada.meta }, vidljive = liste.filter(d => !d.hold);
  const sveze = vidljive.filter(d => pr[d.id] && dana(pr[d.id], danas) <= 7).length;
  // Neki izdavači ne dozvoljavaju automatsko čitanje, pa uz datum piše i koliko je lista provereno.
  if (sveze >= 0.8 * vidljive.length) { const [g, m, d] = danas.split('-').map(Number); meta.provereno = `${d}. ${MESECI[m - 1]} ${g}.` + (sveze < vidljive.length ? ` (${sveze} od ${vidljive.length} lista).` : ''); }
  return { P: { meta, liste }, cekaonica: c, provere: pr, sveze, vidljive: vidljive.length, ...r };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [, , predlog, osnova, izvestaj, opis] = process.argv;
  const ako = (p, x) => { try { return JSON.parse(readFileSync(p, 'utf8')); } catch (e) { if (existsSync(p) && readFileSync(p, 'utf8').trim()) throw e; return x; } };
  const danas = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Belgrade' }).format(new Date());
  const izv = ako(izvestaj, {}) ?? {};
  const r = spoji({ sada: citaj(PODACI), osnova: citaj(osnova), predlog: citaj(predlog), cekaonica: ako(CEKAONICA, {}), provere: ako(PROVERE, {}), izvestaj: izv, danas });
  upisi(r.P);
  writeFileSync(CEKAONICA, JSON.stringify(r.cekaonica, null, 1) + '\n'); writeFileSync(PROVERE, JSON.stringify(r.provere, null, 1) + '\n');
  const deo = (t, l) => l.length ? `\n${t} (${l.length}):\n- ${l.join('\n- ')}\n` : '';
  const ned = Object.entries(izv.nedostupno || {}).map(([k, v]) => `${k}: ${String(v).slice(0, 120).replace(/[\r\n]+/g, ' ')}`);
  const t = (r.izmene.length ? `Ažurirano: ${r.izmene.length}` : 'Provera izvora, bez izmena') + '\n' + deo('Izmene', r.izmene) + deo('Čeka potvrdu sledećeg čitanja', r.ceka)
    + deo('Odbijeno', r.odbijeno) + deo('Izvor nije pročitan', ned) + `\nProvereno u poslednjih 7 dana: ${r.sveze} od ${r.vidljive} lista.\n`;
  writeFileSync(opis, t); console.log(t);
}
