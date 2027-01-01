// node build.js [--name Name] [--ab JJJJ-MM-TT] [--out Datei] [export.csv | workouts.csv | export.zip ...]
// Ohne Daten entsteht die Seite mit Beispieldaten (index.html im Repo). Mit Daten: Trainings-Dashboard.html, nicht einchecken.
const fs = require('fs'), path = require('path');
const { liesDatei, vereine, csvAusZip } = require('./src/parse.js');
(async () => {
  const arg = process.argv.slice(2), opt = {}, dateien = [];
  while (arg.length) { const a = arg.shift(); if (a.startsWith('--')) opt[a.slice(2)] = arg.shift(); else dateien.push(a); }
  const src = n => fs.readFileSync(path.join(__dirname, 'src', n), 'utf8');
  let html = src('vorlage.html');
  const setze = (marke, text) => { if (html.split(marke).length !== 2) throw new Error('Marke fehlt: ' + marke); html = html.replace(marke, () => text); };
  setze('/*PARSE.JS*/', src('parse.js').replace("'use strict';\n", '')); setze('/*PLAN.JS*/', src('plan.js')); setze('/*ALLTAG.JS*/', src('alltag.js')); setze('/*ANSICHT.JS*/', src('ansicht.js'));
  setze('/*ICON*/', 'data:image/svg+xml,' + encodeURIComponent(src('icon.svg').trim())); // apple-touch-icon.png ist dasselbe Bild in 180 x 180, iOS nimmt nur PNG
  if (dateien.length) {
    let akt = [];
    for (const d of dateien) {
      const b = fs.readFileSync(d), texte = /\.zip$/i.test(d) ? await csvAusZip(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)) : [b.toString('utf8')];
      for (const t of texte) { const neu = liesDatei(t); akt = vereine(akt, neu); console.log(path.basename(d), neu.length, 'Aktivitäten'); }
    }
    const z = {}; akt.forEach(a => z[a.art] = (z[a.art] || 0) + 1); console.log(z, akt[0].d, 'bis', akt.at(-1).d);
    setze('/*DATEN*/null/*ENDE*/', JSON.stringify({ name: opt.name || null, ...(opt.ab ? { neu: Date.parse(opt.ab + 'T00:00:00Z') / 864e5 } : {}), akt }).replace(/</g, '\\u003c'));
  }
  fs.writeFileSync(opt.out || path.join(__dirname, dateien.length ? 'Trainings-Dashboard.html' : 'index.html'), html);
})();
