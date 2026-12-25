// node build.js <export.csv> [Name]  ->  Trainings-Dashboard.html mit eingebetteten Daten
// Ohne Datei entsteht dieselbe Seite mit Beispieldaten (= src/vorlage.html).
const fs = require('fs'), path = require('path');
const { lies } = require('./src/parse.js');
const [, , csv, name] = process.argv;
let html = fs.readFileSync(path.join(__dirname, 'src/vorlage.html'), 'utf8');
if (csv) {
  const { akt, spalten } = lies(fs.readFileSync(csv, 'utf8'));
  const l = akt.filter(a => a.art === 'lauf');
  console.log('Spalten', spalten);
  console.log(`${akt.length} Aktivitäten, ${l.length} Läufe, ${l[0].d.slice(0, 10)} bis ${l.at(-1).d.slice(0, 10)}, mit Puls: ${l.filter(a => a.hr).length}`);
  const marke = '/*DATEN*/null/*ENDE*/';
  if (!html.includes(marke)) throw new Error('Datenmarke fehlt');
  html = html.replace(marke, () => JSON.stringify({ name: name || null, akt }).replace(/</g, '\\u003c'));
}
fs.writeFileSync(path.join(__dirname, 'Trainings-Dashboard.html'), html);
