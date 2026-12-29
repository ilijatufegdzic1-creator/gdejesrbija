// Upisuje nultu tačku. Prvi put 1. januara 2027. za sve prikazane liste,
// a kasnije samo za liste koje su u međuvremenu dodate ili skinute sa čekanja.
import { PODACI, citaj, citajSnimak, upisi, upisiSnimak, upisiNultu } from './podaci.mjs';

// --proba glumi 1. januar 2027. Koristi je samo na posebnoj grani, nikad na main.
const danas = process.argv.includes('--proba') ? '2027-01-01'
  : new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Belgrade' }).format(new Date());
try {
  const { P, S, nove } = upisiNultu(citaj(PODACI), citajSnimak(), danas);
  if (nove.length) { upisi(P); upisiSnimak(S); }
  console.log(nove.length ? `Nulta tačka upisana za ${nove.length} lista.` : 'Sve prikazane liste već imaju nultu tačku.');
} catch (e) { console.error(e.message); process.exit(1); }
