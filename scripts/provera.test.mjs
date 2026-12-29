import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { PODACI, STRANICA, citaj, oblasti, proveri, upisiNultu, uTekst } from './podaci.mjs';
import { fajlovi, grupe, posalji } from './objavi.mjs';

const K = oblasti(readFileSync(STRANICA, 'utf8'));
// Polazni podaci bez nulte tačke, da testovi važe i posle 1. januara.
const cisto = () => {
  const P = citaj(PODACI);
  P.meta.frozen = false;
  for (const d of P.liste) for (const k of ['base', 'baseLabel', 'baseDate']) delete d[k];
  return P;
};

test('ispravni podaci prolaze', () => assert.deepEqual(proveri(cisto(), K, null), []));

test('greške u redu se otkrivaju', () => {
  for (const [izmena, trazi] of [
    [{ rank: 999 }, /veći od total/], [{ rank: '75' }, /ceo broj/], [{ cat: 'nema' }, /oblast/],
    [{ url: 'http://x' }, /https/], [{ base: 5 }, /nulta-tacka/], [{ id: 'bdp-pc' }, /ponavlja/],
  ]) {
    const P = cisto(); Object.assign(P.liste[0], izmena);
    assert.match(proveri(P, K, null).join('\n'), trazi);
  }
});

test('nulta tačka: upis, zaštita i nova lista', () => {
  assert.throws(() => upisiNultu(cisto(), null, '2026-12-31'));
  const { P, S, nove } = upisiNultu(cisto(), null, '2027-01-01');
  assert.equal(nove.length, P.liste.filter(d => !d.hold).length);
  assert.deepEqual(proveri(P, K, S), []);
  assert.equal(upisiNultu(P, S, '2027-01-08').nove.length, 0);

  const Q = structuredClone(P); Q.liste[0].rank = 70;
  assert.deepEqual(proveri(Q, K, S), []);
  Q.liste[0].base = 70;
  assert.match(proveri(Q, K, S).join(), /nultu tačku/);

  const R = structuredClone(P), h = R.liste.find(d => d.hold); delete h.hold;
  assert.match(proveri(R, K, S).join(), /nema nultu tačku/);
  const n = upisiNultu(R, S, '2027-01-08');
  assert.deepEqual(n.nove, [h.id]);
  assert.equal(n.P.liste.find(d => d.id === h.id).baseDate, '8. 1. 2027.');
  assert.deepEqual(proveri(n.P, K, n.S), []);
});

test('zapis ne menja podatke', () => assert.deepEqual(JSON.parse(uTekst(cisto())), cisto()));

test('objava šalje sve fajlove, a stranicu poslednju', async t => {
  const poslato = []; let odgovor = null;
  const s = createServer(async (q, r) => {
    const u = new URL(q.url, 'http://x');
    const f = await new Response(q, { headers: { 'content-type': q.headers['content-type'] } }).formData();
    if (odgovor) return r.end(odgovor);
    if (q.headers.authorization !== 'cpanel ana:tajna') return r.end('<html>login</html>');
    const imena = [...f.values()].map(x => x.name);
    poslato.push(...imena.map(i => u.searchParams.get('dir') + '/' + i));
    r.end(JSON.stringify({ result: { status: 1, data: { succeeded: imena.length, failed: 0, uploads: imena.map(file => ({ file, status: 1 })) } } }));
  }).listen(0, '127.0.0.1');
  t.after(() => s.close());
  await new Promise(z => s.once('listening', z));
  const p = { osnova: `http://127.0.0.1:${s.address().port}`, korisnik: 'ana', token: 'tajna', folder: 'public_html' };
  await posalji(p);
  assert.deepEqual([...poslato].sort(), fajlovi().map(f => 'public_html/' + f).sort());
  assert.ok(poslato.includes('public_html/.htaccess') && poslato.includes('public_html/fonts/fontovi.css'));
  assert.ok(grupe(fajlovi()).at(-1).includes('index.html'));
  await assert.rejects(posalji({ ...p, token: 'pogresan' }), /prijavu/);
  odgovor = JSON.stringify({ result: { status: 1, data: { succeeded: 0, failed: 1, uploads: [{ file: 'a', status: 0, reason: 'disk pun' }] } } });
  await assert.rejects(posalji(p), /disk pun/);
});
