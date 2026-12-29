// Proverava podaci.json i stranicu pre objave. Pokretanje: node scripts/proveri.mjs
import { readFileSync } from 'node:fs';
import { PODACI, STRANICA, citaj, citajSnimak, oblasti, proveri } from './podaci.mjs';

const html = readFileSync(STRANICA, 'utf8');
let greske, P;
try { P = citaj(PODACI); greske = proveri(P, oblasti(html), citajSnimak()); }
catch (e) { greske = ['podaci.json ne može da se pročita: ' + e.message]; }

const sajt = html.match(/<section id="o-sajtu"([^>]*)>([\s\S]*?)<\/section>/);
if (sajt && !/hidden/.test(sajt[1]) && /TEKST VLASNIKA|IMEJL/.test(sajt[2])) greske.push('„O sajtu“ je vidljiv, a tekst još nije upisan.');
if (sajt && /hidden/.test(sajt[1])) console.log('Napomena: odeljak „O sajtu“ je još skriven.');

if (greske.length) { console.error(`Greške (${greske.length}):\n- ` + greske.join('\n- ')); process.exit(1); }
const ceka = P.liste.filter(d => d.hold).length;
console.log(`Podaci su ispravni: ${P.liste.length} lista, ${P.liste.length - ceka} prikazano, ${ceka} na čekanju.`);
