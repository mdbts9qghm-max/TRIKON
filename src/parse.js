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

if (typeof module !== 'undefined') module.exports = { lies, zahl, sekunden, datum, sportart };
