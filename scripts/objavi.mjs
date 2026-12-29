// Šalje folder site/ na cPanel preko HTTPS API-ja (port 2083), pa proverava šta sajt stvarno prikazuje.
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname, basename, posix, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SITE = fileURLToPath(new URL('../site/', import.meta.url));

export const fajlovi = (koren = SITE) => readdirSync(koren, { recursive: true, withFileTypes: true })
  .filter(f => f.isFile() && f.name !== '.DS_Store')
  .map(f => join(f.parentPath, f.name).slice(koren.length).split(sep).join('/'));

// Prvo prateći fajlovi, zatim podaci, a stranica i .htaccess na kraju.
const red = f => f === 'podaci.json' ? 1 : /\.html$|^\.htaccess$/.test(f) ? 2 : 0;
export function grupe(lista) {
  const m = new Map();
  for (const f of [...lista].sort((a, b) => red(a) - red(b) || a.localeCompare(b))) {
    const k = red(f) + '|' + dirname(f);
    m.set(k, [...(m.get(k) || []), f]);
  }
  return [...m.values()];
}

export async function posalji({ osnova, korisnik, token, folder, koren = SITE }) {
  for (const g of grupe(fajlovi(koren))) {
    const cilj = posix.join(folder, dirname(g[0]));
    const telo = new FormData();
    g.forEach((f, i) => telo.append(`file-${i}`, new Blob([readFileSync(join(koren, f))]), basename(f)));
    const r = await fetch(`${osnova}/execute/Fileman/upload_files?` + new URLSearchParams({ dir: cilj, overwrite: '1' }), {
      method: 'POST', body: telo, redirect: 'error', signal: AbortSignal.timeout(120000),
      headers: { Authorization: `cpanel ${korisnik}:${token}` },
    });
    const tekst = await r.text();
    let j; try { j = JSON.parse(tekst); } catch {
      // Umesto odgovora je stigla web stranica: prijava nije prošla ili je zaštita hostinga zaustavila zahtev.
      const naslov = tekst.match(/<title[^>]*>([^<]*)/i)?.[1].trim() || 'bez naslova';
      throw new Error(`cPanel nije prihvatio prijavu ili adresu (HTTP ${r.status}, ${r.headers.get('content-type')}, server: ${r.headers.get('server')}, stranica: "${naslov}", ${tekst.length} znakova).`);
    }
    const x = j.result ?? j, lose = (x.data?.uploads || []).filter(u => !u.status);
    if (!r.ok || !x.status || x.data?.failed || lose.length || x.data?.succeeded !== g.length)
      throw new Error(`Slanje u ${cilj} nije uspelo: ` + ([...(x.errors || []), ...lose.map(u => `${u.file}: ${u.reason}`)].join('; ') || `HTTP ${r.status}`));
    console.log(`Poslato u ${cilj}: ${g.join(', ')}`);
  }
}

export async function potvrdi(adresa, koren = SITE) {
  for (const [put, f] of [['/', 'index.html'], ['/podaci.json', 'podaci.json']]) {
    const r = await fetch(adresa + put, { cache: 'no-store', signal: AbortSignal.timeout(30000) });
    if (!r.ok || !Buffer.from(await r.arrayBuffer()).equals(readFileSync(join(koren, f))))
      throw new Error(`${adresa + put} ne prikazuje objavljenu verziju (HTTP ${r.status}). Proveri CPANEL_DIR.`);
  }
  console.log(`${adresa} prikazuje novu verziju.`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { CPANEL_HOST = 'gdejesrbija.rs', CPANEL_USER, CPANEL_TOKEN, CPANEL_DIR, SAJT = 'https://gdejesrbija.rs' } = process.env;
  try {
    if (!CPANEL_USER || !CPANEL_TOKEN) throw new Error('Nedostaju CPANEL_USER i CPANEL_TOKEN (GitHub: Settings, Secrets and variables, Actions).');
    await posalji({ osnova: `https://${CPANEL_HOST}:2083`, korisnik: CPANEL_USER, token: CPANEL_TOKEN, folder: CPANEL_DIR || 'public_html' });
    await potvrdi(SAJT);
  } catch (e) { console.error(e.message + (e.cause ? ` (${e.cause.code || e.cause.message})` : '')); process.exit(1); }
}
