// Prüft das Zusammenführen mehrerer Quellen. node test/daten.js
const { vereine } = require('../src/parse.js'), assert = require('assert');
const a = (d, art, min, km, q) => ({ d: '2027-01-' + d, art, km, s: min * 60, hr: 150, mx: null, ...(q ? { q } : {}) }), q = x => x.map(y => y.q || 'g').join('');
const lauf = a('05T17:03', 'lauf', 42, 6.1), hand = a('05T18:00', 'lauf', 40, 6, 'h');
assert.equal(q(vereine([hand], [lauf])), 'g', 'Garmin ersetzt den Eintrag trotz ungenauer Uhrzeit');
assert.equal(q(vereine([lauf], [hand])), 'g', 'auch in umgekehrter Reihenfolge');
assert.equal(q(vereine([lauf], [a('05T07:00', 'lauf', 20, 3, 'h')])), 'hg', 'zweiter Lauf am selben Tag bleibt');
assert.equal(q(vereine([lauf], [a('06T17:00', 'lauf', 42, 6, 'h')])), 'gh', 'anderer Tag bleibt');
assert.equal(q(vereine([lauf], [a('05T17:00', 'rad', 42, 15, 'h')])), 'hg', 'andere Sportart bleibt');
assert.equal(q(vereine([hand, a('05T07:00', 'lauf', 42, 6, 'h')], [lauf])).length, 2, 'ein Import verdrängt höchstens einen Eintrag');
assert.equal(q(vereine([a('05T10:00', 'kraft', 50, null, 'h')], [a('05T10:20', 'kraft', 48, null, 'w')])), 'w', 'WHOOP ersetzt Kraft von Hand');
assert.equal(q(vereine([a('05T10:00', 'rad', 60, 22, 'h')], [a('05T10:05', 'rad', 58, null, 'w')])), 'h', 'Eintrag mit Distanz schlägt WHOOP');
assert.equal(q(vereine([hand], [{ ...hand, km: 7 }])), 'h', 'gleicher Zeitpunkt ersetzt den alten Eintrag'); assert.equal(vereine([hand], [{ ...hand, km: 7 }])[0].km, 7);
assert.equal(vereine(vereine([hand], [lauf]), [lauf]).length, 1, 'mehrfaches Laden ändert nichts');
console.log('Zusammenführen in Ordnung');
