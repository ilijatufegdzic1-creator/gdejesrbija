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
3. Posle 1. 1. 2027: ako je lista nova ili je skinuta sa čekanja, pokreni `node scripts/nulta-tacka.mjs`.
4. Pokreni `node scripts/proveri.mjs`, pa pošalji izmenu u `main`.

Polja `base`, `baseLabel`, `baseDate` i `frozen` ne menjaj ručno. Provera zaustavlja objavu ako se promene.

Red sa `"hold": true` je na čekanju: stranica prikazuje naziv bez ranga. Rang ipak stoji u fajlu, koji je javan.

## Nulta tačka

GitHub je upisuje sam 1. januara 2027. odmah posle ponoći (`.github/workflows/nulta-tacka.yml`), uz nekoliko rezervnih pokušaja istog dana. Pre tog datuma skripta odbija da radi, a ponovljeno pokretanje ne menja već upisane vrednosti.

- Ručno pokretanje: **Actions → Nulta tačka → Run workflow**.
- Proba: isto, uz uključeno polje `proba`. Rezultat ide na granu `proba-nulta-tacka`, a sajt se ne menja.

## Lokalni pregled

`python3 -m http.server 8080 --directory site`, pa otvori `http://localhost:8080`.
