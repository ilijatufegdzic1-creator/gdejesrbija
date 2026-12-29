# Gde je Srbija?

Sajt [gdejesrbija.rs](https://gdejesrbija.rs). Svaka izmena u grani `main` se proverava i sama objavljuje na cPanelu.

| Putanja | Čemu služi |
| --- | --- |
| `site/` | sve što ide na sajt |
| `site/podaci.json` | liste i rangovi; jedini fajl koji se menja svake nedelje |
| `nulta-tacka.json` | početni rangovi od 1. 1. 2027; nastaje kada se upiše nulta tačka |
| `scripts/` | provera, nulta tačka i objava |

## Prvo podešavanje

1. U cPanelu otvori **Manage API Tokens** i napravi token. Zapiši datum isteka. Token daje pristup celom cPanel nalogu, pa ga upisuj samo u GitHub Secrets.
2. Na GitHub-u otvori **Settings → Secrets and variables → Actions** i dodaj:
   - secret `CPANEL_USER`: korisničko ime za cPanel
   - secret `CPANEL_TOKEN`: token iz prvog koraka
   - variable `CPANEL_DIR`: samo ako folder sajta nije `public_html`
3. Otvori **Actions → Provera i objava → Run workflow**.

## Sedmično ažuriranje

1. U `site/podaci.json` promeni `rank`, `total`, `value`, `when` i po potrebi `prev`.
2. U `meta.provereno` upiši datum provere izvora.
3. Ako je lista nova ili je skinuta sa čekanja, pokreni `node scripts/nulta-tacka.mjs` (posle 1. 1. 2027).
4. Pokreni `node scripts/proveri.mjs`, pa pošalji izmenu u `main`.

Polja `base`, `baseLabel`, `baseDate` i `frozen` ne menjaj ručno. Provera zaustavlja objavu ako se promene.

Red sa `"hold": true` je na čekanju: stranica prikazuje naziv bez ranga. Rang ipak stoji u fajlu, koji je javan.

## Nulta tačka

`node scripts/nulta-tacka.mjs` se pokreće 1. januara 2027, pa se izmena pošalje u `main`. Pre tog datuma skripta odbija da radi.

## Lokalni pregled

`python3 -m http.server 8080 --directory site`, pa otvori `http://localhost:8080`.
