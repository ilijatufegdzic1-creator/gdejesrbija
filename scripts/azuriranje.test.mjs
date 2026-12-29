import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spoji } from './azuriranje.mjs';
import { izracunaj, oblik } from './svetska-banka.mjs';

const lista = (x = {}) => ({ id: 'a', cat: 'it', name: 'A', value: '5,0', rank: 40, total: 100, top: 't', better: 'top', source: 's', when: 'izdanje 2026.', url: 'https://x.org/2026', ...x });
const P = (...l) => ({ meta: { frozen: true, provereno: '27. decembra 2026.' }, liste: l });
const radi = (s, n, ost = {}) => spoji({ sada: P(s), osnova: P(s), predlog: P(n), danas: '2027-01-04', ...ost });

test('običan pomak prolazi, a osnovna polja ostaju', () => {
  const s = lista({ base: 40, prev: 38, prevWhen: 'u julu 2026.' });
  const r = radi(s, { ...s, rank: 43, when: 'izdanje 2027.', base: 1, name: 'B', better: 'bottom', hold: true });
  assert.deepEqual(r.P.liste[0], { ...lista({ base: 40, prev: 40 }), rank: 43, when: 'izdanje 2027.' });
  assert.equal(r.izmene.length, 1);
});

test('neispravne izmene se odbijaju', () => {
  for (const x of [{ rank: 0 }, { rank: 101 }, { rank: '41' }, { total: null }, { url: 'https://zlo.example/' }, { url: 'http://x.org/' },
    { when: 'izdanje 2025.' }, { value: '<b>5</b>' }, { value: undefined }, { rankLabel: '<i>' }, { when: '' }]) {
    const r = radi(lista(), { ...lista(), rank: 41, ...x });
    assert.deepEqual(r.P.liste[0], lista(), JSON.stringify(x)); assert.equal(r.odbijeno.length, 1);
  }
  const h = lista({ hold: true }); assert.deepEqual(radi(h, { ...h, rank: 41 }).P.liste[0], h);
});

test('veliki skok čeka potvrdu sledeće nedelje', () => {
  const n = { ...lista(), rank: 70 }, r1 = radi(lista(), n);
  assert.equal(r1.P.liste[0].rank, 40); assert.equal(r1.ceka.length, 1);
  assert.equal(radi(lista(), n, { cekaonica: r1.cekaonica, danas: '2027-01-05' }).P.liste[0].rank, 40);
  const r2 = radi(lista(), n, { cekaonica: r1.cekaonica, danas: '2027-01-11' });
  assert.equal(r2.P.liste[0].rank, 70); assert.deepEqual(r2.cekaonica, {});
  assert.equal(radi(lista(), { ...n, rank: 71 }, { cekaonica: r1.cekaonica, danas: '2027-01-11' }).P.liste[0].rank, 40);
});

test('stari predlog ne vraća noviju izmenu, a nestali red ne briše listu', () => {
  const o = lista(), s = lista({ rank: 42 });
  assert.equal(spoji({ sada: P(s), osnova: P(o), predlog: P(o), danas: '2027-01-04' }).P.liste[0].rank, 42);
  assert.equal(spoji({ sada: P(s), osnova: P(o), predlog: P(lista({ id: 'b' })), danas: '2027-01-04' }).P.liste.length, 1);
});

test('datum provere se menja tek kada je provereno 80% lista, uz tačan broj', () => {
  assert.equal(radi(lista(), lista(), { izvestaj: { provereno: ['a'] } }).P.meta.provereno, '4. januara 2027.');
  assert.equal(radi(lista(), lista()).P.meta.provereno, '27. decembra 2026.');
  const l = ['a', 'b', 'c', 'd', 'e'].map(id => lista({ id }));
  const uz = n => spoji({ sada: P(...l), osnova: P(...l), predlog: P(...l), izvestaj: { provereno: ['a', 'b', 'c', 'd', 'e'].slice(0, n) }, danas: '2027-01-04' }).P.meta.provereno;
  assert.equal(uz(4), '4. januara 2027. (4 od 5 lista).');
  assert.equal(uz(3), '27. decembra 2026.');
});

test('Svetska banka: rang, nova godina i oblik broja', () => {
  const red = (drzava, godina, vrednost) => ({ drzava, godina, vrednost });
  const v = [red('SRB', 2025, 5), red('AAA', 2025, 9), red('BBB', 2025, 1), red('SRB', 2026, 6), red('AAA', 2026, 9)];
  assert.deepEqual(izracunaj(v, { stariUkupno: 3, staraGodina: 2025 }), { rank: 2, total: 3, godina: 2025, vrednost: 5 });
  assert.equal(izracunaj(v, { stariUkupno: 3, staraGodina: 2025, prozor: { od: 2025 } }).total, 3);
  assert.equal(oblik('99,95 mlrd. $', 101547466035), '101,55 mlrd. $');
  assert.equal(oblik('15.262 $', 15503.66), '15.504 $');
  assert.equal(oblik('−0,56%', -0.6), '−0,60%');
  assert.equal(oblik('6,55 miliona', 6512345), '6,51 miliona');
});
