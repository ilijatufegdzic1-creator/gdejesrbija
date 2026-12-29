# Gde je Srbija?

Sajt [gdejesrbija.rs](https://gdejesrbija.rs). Svaka izmena u grani `main` se proverava i sama izlazi na sajt za nekoliko minuta.

| Putanja | Čemu služi |
| --- | --- |
| `site/` | sve što ide na sajt |
| `site/podaci.json` | liste i rangovi; jedini fajl koji se menja svake nedelje |
| `nulta-tacka.json` | početni rangovi od 1. 1. 2027; nastaje kada se upiše nulta tačka |
| `scripts/` | provera i nulta tačka |

## Kako radi objava

1. Izmena u `main` prolazi proveru.
2. GitHub prebacuje folder `site/` na granu `objava`. Tu granu ne menjaj ručno.
3. cPanel svakih 5 minuta preuzima granu `objava` u `public_html`.

GitHub ne šalje fajlove direktno na cPanel, jer ga zaštita hostinga povremeno zaustavlja.

### Podešavanje u cPanelu

**Cron Jobs → Add New Cron Job**, izbor **Once Per Five Minutes**, komanda:

```
f=$HOME/.gdejesrbija.tgz; curl -fsSL -o $f https://github.com/ilijatufegdzic1-creator/gdejesrbija/archive/refs/heads/objava.tar.gz && tar tzf $f >/dev/null && tar xzf $f --strip-components=1 -C $HOME/public_html
```

Posle prenosa repozitorijuma na drugi nalog upiši novu adresu. Fajl obrisan iz `site/` ostaje na serveru dok se ne obriše i u cPanelu.

## Sedmično ažuriranje

Ponedeljkom, bez ručnog odobravanja:

1. GitHub preračunava 44 liste iz baze Svetske banke (`scripts/svetska-banka.mjs`).
2. Claude u oblaku čita ostale izvore po uputstvu iz `AZURIRANJE.md` i šalje predlog na granu `claude/azuriranje-...`.
3. `scripts/azuriranje.mjs` pušta samo ispravne izmene u `main`, pa one izlaze na sajt.

Zaštita: menjaju se samo rang i podaci uz njega, link mora da ostane na sajtu istog izdavača, a stariji podatak ne može da zameni noviji. Velika promena ranga (više od 10 mesta i 15% liste) objavljuje se tek kada je potvrdi i sledeće čitanje; do tada je u `na-proveri.json`.

Spisak izmena je u opisu svake izmene na GitHub-u. `provere.json` čuva kada je koja lista poslednji put proverena. Datum „Izvori provereni“ na sajtu menja se kada je u poslednjih 7 dana provereno bar 90% prikazanih lista.

Ručna izmena: promeni `site/podaci.json` i pošalji u `main`. Ako je lista nova ili je skinuta sa čekanja, posle 1. 1. 2027. pokreni i `node scripts/nulta-tacka.mjs`. Polja `base`, `baseLabel`, `baseDate` i `frozen` ne menjaj; provera zaustavlja objavu ako se promene.

Red sa `"hold": true` je na čekanju: stranica prikazuje naziv bez ranga. Rang ipak stoji u fajlu, koji je javan.

## Nulta tačka

GitHub je upisuje sam 1. januara 2027. odmah posle ponoći (`.github/workflows/nulta-tacka.yml`), uz nekoliko rezervnih pokušaja istog dana. Pre tog datuma skripta odbija da radi, a ponovljeno pokretanje ne menja već upisane vrednosti.

- Ručno pokretanje: **Actions → Nulta tačka → Run workflow**.
- Proba: isto, uz uključeno polje `proba`. Rezultat ide na granu `proba-nulta-tacka`, a sajt se ne menja.

## Lokalni pregled

`python3 -m http.server 8080 --directory site`, pa otvori `http://localhost:8080`.
