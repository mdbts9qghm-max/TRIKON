// Liest Aktivitäten-Exporte (Garmin, Strava und ähnliche) und erkennt die Spalten selbst.
'use strict';

function csvZeilen(text) {
  text = text.replace(/^\uFEFF/, '');
  const kopf = text.slice(0, text.indexOf('\n'));
  const trenner = [',', ';', '\t'].sort((a, b) => kopf.split(b).length - kopf.split(a).length)[0];
  const zeilen = []; let z = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === trenner) { z.push(f); f = ''; }
    else if (c === '\n') { z.push(f.replace(/\r$/, '')); f = ''; if (z.some(x => x !== '')) zeilen.push(z); z = []; }
    else f += c;
  }
  z.push(f); if (z.some(x => x !== '')) zeilen.push(z);
  return zeilen;
}

// "9.84", "9,84", "11,146" (Tausender), "1.234,5"
function zahl(s) {
  s = String(s ?? '').trim();
  if (!s || /^-+$/.test(s)) return null;
  if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, '');
  else if (/^-?\d{1,3}(\.\d{3})+,\d+$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
  else s = s.replace(',', '.');
  const n = Number(s); return Number.isFinite(n) ? n : null;
}

// "01:09:49", "00:01:34.8", "7:06" oder reine Sekunden
function sekunden(s) {
  s = String(s ?? '').trim();
  if (!s.includes(':')) return zahl(s);
  const t = s.replace(',', '.').split(':').map(Number);
  return t.some(x => !Number.isFinite(x)) ? null : t.reduce((a, x) => a * 60 + x, 0);
}

const MON = { jan: 1, feb: 2, mar: 3, 'mär': 3, apr: 4, may: 5, mai: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, okt: 10, nov: 11, dec: 12, dez: 12 };
const p2 = n => String(n).padStart(2, '0');
// Ergebnis immer Ortszeit "JJJJ-MM-TTThh:mm". Strava liefert UTC und wird umgerechnet.
function datum(s, zone) {
  s = String(s ?? '').trim(); let m;
  if ((m = s.match(/^(\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d)/))) return `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}`;
  if ((m = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})[, ]+(\d{1,2}):(\d\d)/))) return `${m[3]}-${p2(m[2])}-${p2(m[1])}T${p2(m[4])}:${m[5]}`;
  if ((m = s.match(/^([A-Za-zä]{3})[a-z]* (\d{1,2}), (\d{4}),? (\d{1,2}):(\d\d)(?::(\d\d))?\s*([AP]M)?/))) {
    let h = +m[4]; if (m[7]) h = h % 12 + (m[7] === 'PM' ? 12 : 0);
    const d = new Date(Date.UTC(+m[3], MON[m[1].toLowerCase()] - 1, +m[2], h, +m[5]));
    const t = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).map(x => [x.type, x.value]));
    return `${t.year}-${t.month}-${t.day}T${t.hour}:${t.minute}`;
  }
  return null;
}

function sportart(s) {
  s = String(s || '').toLowerCase();
  if (/rad|ride|cycl|bik/.test(s)) return 'rad';
  if (/schwimm|swim/.test(s)) return 'schwimmen';
  if (/kraft|strength|weight|fitness/.test(s)) return 'kraft';
  if (/lauf|run|treadmill/.test(s)) return 'lauf';
  return 'andere';
}

const median = a => { a = a.filter(x => x != null).sort((x, y) => x - y); return a.length ? a[a.length >> 1] : null; };

function lies(text, zone = 'Europe/Berlin') {
  const [kopf, ...zeilen] = csvZeilen(text);
  const finde = re => kopf.map((k, i) => [k.trim().toLowerCase(), i]).filter(([k]) => re.test(k)).map(x => x[1]);
  const sp = {
    typ: finde(/^(aktivitätstyp|activity type|sportart|sport|type)$/)[0],
    datum: finde(/^(datum|activity date|date|startzeit|start time)$/)[0],
    dist: finde(/^(distanz|distance|strecke)( ?\(?km\)?)?$/),
    zeit: finde(/^(zeit|moving time|time|dauer|duration)$/).concat(finde(/^(elapsed time|verstrichene zeit)$/)),
    puls: finde(/^(ø herzfrequenz|average heart rate|avg hr|durchschnittliche herzfrequenz|ø puls)$/)[0],
    max: finde(/^(maximale herzfrequenz|max heart rate|max hr|max\. herzfrequenz)$/),
    tempo: finde(/^(ø pace|avg pace)$/)[0]
  };
  for (const k of ['typ', 'datum']) if (sp[k] == null) throw new Error('Spalte nicht gefunden: ' + k);
  if (!sp.dist.length || !sp.zeit.length) throw new Error('Distanz oder Zeit nicht gefunden');
  const laeufe = zeilen.filter(z => sportart(z[sp.typ]) === 'lauf');
  // Distanz steht teils doppelt (km und m): Kombination nehmen, bei der das Lauftempo plausibel ist
  let wahl = null;
  for (const zi of sp.zeit) for (const di of sp.dist) for (const f of [1, .001]) {
    const t = median(laeufe.map(z => { const d = zahl(z[di]) * f, s = sekunden(z[zi]); return d > 0 && s > 0 ? s / 60 / d : null; }));
    if (!wahl && t > 2.8 && t < 14) wahl = { di, zi, f };
  }
  if (!wahl) throw new Error('Distanz und Zeit passen nicht zusammen');
  // Maximalpuls teils doppelt: erste Spalte mit plausiblen Werten
  const mi = sp.max.find(i => { const m = median(laeufe.map(z => zahl(z[i]))); return m > 90 && m < 230; });
  const akt = [];
  for (const z of zeilen) {
    const d = datum(z[sp.datum], zone), art = sportart(z[sp.typ]);
    if (!d) continue;
    let km = zahl(z[wahl.di]); if (km != null) km *= wahl.f;
    if (art === 'schwimmen' && wahl.f === 1 && km > 30) km /= 1000; // Garmin: Schwimmen in Metern
    const s = sekunden(z[wahl.zi]), hr = sp.puls == null ? null : zahl(z[sp.puls]);
    const a = { d, art, km: km == null ? null : +km.toFixed(3), s: s == null ? null : Math.round(s), hr: hr || null, mx: mi == null ? null : zahl(z[mi]) };
    if (art === 'lauf' && km > 0 && s > 0) {
      const p = sp.tempo == null ? null : sekunden(z[sp.tempo]), eigen = s / km;
      a.p = p && Math.abs(p - eigen) < 6 ? p : Math.round(eigen); // Tempo in s/km
    }
    akt.push(a);
  }
  akt.sort((a, b) => a.d < b.d ? -1 : 1);
  const n = i => i == null ? null : kopf[i];
  return { akt, spalten: { Sportart: n(sp.typ), Datum: n(sp.datum), Distanz: n(wahl.di), Dauer: n(wahl.zi), Puls: n(sp.puls), Maximalpuls: n(mi), Tempo: n(sp.tempo) } };
}

// WHOOP workouts.csv: nur Rad, Schwimmen und Kraft, ohne Distanz. Läufe kommen immer aus der Hauptquelle.
function liesWhoop(text) {
  const [kopf, ...zeilen] = csvZeilen(text), i = n => kopf.indexOf(n);
  const akt = [];
  for (const z of zeilen) {
    const n = z[i('Activity name')] || '', art = /cycl|spin|bik/i.test(n) ? 'rad' : /swim/i.test(n) ? 'schwimmen' : /strength|weight|functional/i.test(n) ? 'kraft' : null;
    const d = datum(z[i('Workout start time')]), min = zahl(z[i('Duration (min)')]), hr = zahl(z[i('Average HR (bpm)')]);
    if (!art || !d || !min || (art === 'rad' && hr < 90)) continue; // Rad unter 90 bpm ist eine Fehlerkennung oder ein Arbeitsweg
    akt.push({ d, art, km: null, s: Math.round(min * 60), hr: hr || null, mx: zahl(z[i('Max HR (bpm)')]), q: 'w' });
  }
  return akt;
}
const liesDatei = text => /Workout start time/.test(text.slice(0, 400)) ? liesWhoop(text) : lies(text).akt;

// Fügt Aktivitäten zusammen. Dieselbe Einheit aus mehreren Quellen zählt einmal, in dieser Reihenfolge:
// Export mit Distanz, von Hand mit Distanz (q: 'h'), WHOOP (q: 'w'), von Hand ohne Distanz.
function vereine(alt, neu) {
  const min = a => Date.parse(a.d + ':00Z') / 6e4, aus = [...neu];
  for (const a of alt) if (!neu.some(b => b.art === a.art && b.d === a.d && b.q === a.q)) aus.push(a);
  const rang = a => a.q === 'w' ? 2 : a.q === 'h' ? (a.km ? 1 : 3) : 0;
  const zugleich = (a, b) => min(b) < min(a) + (a.s || 0) / 60 + 10 && min(a) < min(b) + (b.s || 0) / 60 + 10;
  // Von Hand ist die Uhrzeit oft ungenau: Dann reicht derselbe Tag mit ähnlicher Dauer
  const gleich = (a, b) => a.art === b.art && (zugleich(a, b) || ((a.q === 'h') !== (b.q === 'h') && a.d.slice(0, 10) === b.d.slice(0, 10) && Math.abs(a.s - b.s) <= .15 * Math.max(a.s, b.s)));
  const bleibt = aus.filter(a => rang(a) === 0);
  for (const r of [1, 2, 3]) {
    const vergeben = new Set(), stufe = aus.filter(a => rang(a) === r), dazu = [];
    for (const a of stufe) { // jede Einheit der besseren Quelle verdrängt höchstens eine von Hand eingetragene
      const b = bleibt.find(b => gleich(a, b) && zugleich(a, b) && !vergeben.has(b)) || bleibt.find(b => gleich(a, b) && !vergeben.has(b));
      if (!b) dazu.push(a); else if (a.q === 'h' || b.q === 'h') vergeben.add(b);
    }
    bleibt.push(...dazu);
  }
  return bleibt.sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : 0);
}

// Zip-Archive (Strava- oder WHOOP-Export) ohne Bibliothek: holt die passenden CSV-Dateien heraus
async function csvAusZip(puffer) {
  const v = new DataView(puffer), aus = []; let e = v.byteLength - 22;
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('Kein gültiges Zip-Archiv');
  let p = v.getUint32(e + 16, true);
  for (let n = v.getUint16(e + 10, true); n--;) {
    const art = v.getUint16(p + 10, true), lang = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), ort = v.getUint32(p + 42, true);
    const name = new TextDecoder().decode(new Uint8Array(puffer, p + 46, nl));
    if (/(^|\/)(workouts|activities[^/]*)\.csv$/i.test(name)) {
      const start = ort + 30 + v.getUint16(ort + 26, true) + v.getUint16(ort + 28, true), teil = new Uint8Array(puffer, start, lang);
      aus.push(art === 0 ? new TextDecoder().decode(teil) : await new Response(new Blob([teil]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text());
    }
    p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  if (!aus.length) throw new Error('Im Archiv steckt keine passende CSV-Datei');
  return aus;
}

if (typeof module !== 'undefined') module.exports = { lies, liesDatei, liesWhoop, vereine, csvAusZip, zahl, sekunden, datum, sportart };
