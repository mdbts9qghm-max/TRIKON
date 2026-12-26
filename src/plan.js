/* ---------- Teil 5: Ziel. Alles, was sich ändern kann, steht hier ---------- */
const ZIEL = {
  name: 'IRONMAN 70.3 Hradec Králové', ort: 'Hradec Králové', datum: '2027-08-15',
  km: { schwimmen: 1.9, rad: 90, lauf: 21.1 },
  limit: { schwimmen: 70, schwimmenRad: 330 }, limitStand: '2026', // Minuten
  wechsel: [5, 10], // Minuten, Annahme
  start: '2026-12-26' // Eigene Daten zählen ab hier, Älteres bleibt ausgeblendet. Änderbar unter Vorgaben, Neustart
};
const VORGABEN = { std: 12, tage: 6, rad: 5, lauf: 6, ruhe: 0, lang: 10, weit: 21 }; // Tage: 0 = Montag, lang = erster und weit = längster langer Lauf in km

/* ---------- Teil 6: Regeln ---------- */
const REGEL = { plus: 1.08, erholung: .65, taper: [.6, .4], anteil: { schwimmen: .16, rad: .455, lauf: .385 }, langPlus: 1.5, langSpez: 22, langErholung: .65, kurz: [75, 100], radMax: 85, radZeit: 180, radPlus: 10, schwimmMax: 2.75, hart: .2, kraft: 30 };
const PHASEN = { grundlage: 'Grundlage', aufbau: 'Aufbau', spezifisch: 'Wettkampfspezifisch', taper: 'Tapering' };
const SPORT = { lauf: 'Laufen', rad: 'Rad', schwimmen: 'Schwimmen', kraft: 'Kraft', rennen: 'Wettkampf' };
const TITEL = {
  'lauf-locker': 'Lockerer Lauf', 'lauf-lang': 'Langer Lauf', 'lauf-schwelle': 'Schwellenlauf', 'lauf-ziel': 'Zieltempo', 'lauf-koppel': 'Koppellauf', 'lauf-reiz': 'Kurze Reize', 'lauf-test': 'Testlauf 3 km',
  'rad-locker': 'Lockere Fahrt', 'rad-lang': 'Lange Fahrt', 'rad-schwelle': 'Schwelle Rad', 'rad-intervall': 'Kurze Intervalle', 'rad-langziel': 'Lange Fahrt', 'rad-reiz': 'Kurze Reize', 'rad-test': 'Radtest 20 min',
  'schwimmen-technik': 'Technik', 'schwimmen-ausdauer': 'Ausdauer', 'schwimmen-frei': 'Freiwasser', 'schwimmen-test': 'Schwimmtest 400 m', 'kraft-kraft': 'Kraft', 'rennen-rennen': 'Wettkampf'
};
const TAGLANG = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
const ZEITEN = ['morgens', 'mittags', 'abends'];
const isoNr = s => tagnr(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
const montagVon = n => n - vonNr(n).w;
const ab5 = x => Math.floor(x / 5 + 1e-9) * 5;
const auf5 = x => Math.ceil(x / 5 - 1e-9) * 5;
const langSchritt = km => km < 12 ? 1 : REGEL.langPlus; // unter 12 km wächst der lange Lauf um 1 km, danach um 1,5 km je Belastungswoche
const std = m => komma(m / 60) + ' h';
const hms = s => { s = Math.round(s / 60); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') + ' h'; };

/* Leistungsstand als 10-km-Zeit. Ausgangspunkt sind die drei schnellsten Läufe ab 3 km der 8 Wochen vor dem Planstart, danach der letzte Testlauf.
   Langsamer macht ihn nur ein Testlauf. Schneller wird er durch schnellere Läufe oder mehr Tempo bei gleichem Puls (höchstens 5 % bis zum nächsten Test). */
const riegel = a => a.s * (10 / a.km) ** 1.06;
function leistung(A, start, heute, tests, maxPuls, nurTest = false) { // nurTest: Nach einem Neustart zählt allein der Testlauf als Ausgangspunkt, lockere Läufe wären zu langsam
  const L = A.filter(a => a.art === 'lauf' && a.km && a.p), schnell = (von, bis) => { const v = L.filter(a => a.km >= 3 && a.nr > von && a.nr <= bis).sort((x, y) => x.p - y.p).slice(0, 3); return v.length < 3 ? null : mittel(v, riegel); };
  let nr = start - 1, v = nurTest ? null : schnell(nr - 56, nr); for (let d = start; !nurTest && !v && d <= heute; d++) { v = schnell(d - 56, d); if (v) nr = d; }
  let anker = v ? { s: v, nr, art: 'start' } : null, vorher = null; const abgelehnt = [];
  const stand = bis => { // bester belegter Stand seit dem Anker
    if (!anker) return null;
    const neu = L.filter(a => a.nr > anker.nr && a.nr <= bis), t = neu.filter(a => a.km >= 3).map(riegel).filter(x => x < anker.s).sort((x, y) => x - y).slice(0, 3), dazu = mittel([0, 1, 2].map(i => t[i] ?? anker.s), x => x);
    const locker = (von, b) => L.filter(a => a.hr && a.hr <= .8 * maxPuls && a.min >= 15 && a.nr > von && a.nr <= b).map(a => a.km / a.s / a.hr).sort((x, y) => x - y), med = x => x[x.length >> 1];
    const da = locker(anker.nr - 28, anker.nr + 28), jetzt = locker(Math.max(anker.nr + 28, bis - 28), bis), ef = maxPuls && da.length >= 4 && jetzt.length >= 4 ? klemm(med(jetzt) / med(da), 1, 1.05) : 1;
    return { s: Math.min(dazu, anker.s / ef), art: anker.art, nr: anker.nr, basis: anker.s, ef, schneller: t.length };
  };
  for (const d of [...tests].filter(d => d >= start && d <= heute).sort((a, b) => a - b)) { // 3 km Vollgas: Es zählt die schnellste Aufzeichnung des Tages
    const a = L.filter(a => a.nr === d && a.km >= 2.9).sort((x, y) => x.p - y.p)[0]; if (!a) continue;
    const alt = stand(d - 1), t = riegel(a); if (alt && t > alt.s && !(a.hr >= .83 * maxPuls)) { abgelehnt.push(d); continue; } // zu ruhig gelaufen, sagt nichts über die Leistung
    vorher = alt ? alt.s : null; anker = { s: t, nr: d, art: 'test' };
  }
  const e = stand(heute); return e && { ...e, vorher, abgelehnt };
}

// Alle Werte aus den Daten, die der Plan braucht. W = Ergebnis von rechne()
// start = erster Plantag. Startwerte kommen nur aus der Zeit davor, damit neue Trainings den Plan nicht rückwirkend umwerfen
// N = Testtage { rad, schwimmen } nach einem Neustart: Dann gibt es kein Davor, und Tests legen fest, was locker ist
const START_PACE = 480; // 8:00/km, nur zum Umrechnen von km in Minuten, bis eigene Läufe da sind
function planWerte(akt, heute, W, start = heute, tests = [], V = VORGABEN, gewollt = false, N = null) {
  const A = akt.filter(a => a.s > 0 && a.art !== 'andere').map(a => ({ ...a, nr: isoNr(a.d), h: +a.d.slice(11, 13), min: a.s / 60, last: a.s / 60 * (a.hr ? a.hr / 150 : 1) })).filter(a => a.nr <= heute);
  const w = { A, fehlt: [], annahmen: [] }, vorStart = A.filter(a => a.nr > start - 28 && a.nr < start), von = art => vorStart.filter(a => a.art === art);
  // Gesamtform über Laufen, Rad und Schwimmen, gleiche Formel wie 2.3
  // Nach einem Neustart beginnen Fitness und Ermüdung bei 80 % des Startumfangs, sonst stünde die Ampel in den ersten Wochen grundlos auf Rot
  const lang0 = auf5((V.lang ?? VORGABEN.lang) * START_PACE / 60), lauf0 = lang0 + REGEL.kurz[0];
  w.basis = N ? .8 * (lauf0 + 120 + 60) / 7 : 0; w.neu = !!N;
  const drei = A.filter(a => a.art !== 'kraft');
  const gesamt = drei.length ? formkurve(drei, heute, w.basis, N ? start : null).at(-1) : null;
  w.formLauf = W.form && !N ? W.form.skala : null; w.formGesamt = gesamt ? skala100(gesamt.f - gesamt.e) : null;
  const f = [w.formLauf, w.formGesamt].filter(x => x != null);
  w.form = f.length ? Math.min(...f) : null;
  w.ampel = w.form == null ? null : w.form < 25 ? 'rot' : w.form < 50 ? 'gelb' : 'grün';
  if (w.form == null) w.fehlt.push(N ? 'Die Ampel startet mit deiner ersten Einheit.' : 'Die Ampel fehlt, weil es keine Trainingsdaten für die Form gibt.');
  // Umfang der letzten 4 Wochen je Sportart, sonst Einstiegswert
  w.start = {}; w.einstieg = {};
  for (const [art, ein] of [['lauf', 60], ['rad', 120], ['schwimmen', 60]]) { const m = summe(von(art), a => a.min) / 4; w.einstieg[art] = m === 0; w.start[art] = m || ein; }
  w.schnitt4 = summe(vorStart, a => a.min) / 4;
  if (N) w.annahmen.push('Der Plan startet mit 2 mal 30 Minuten Schwimmen und 2 mal 60 Minuten Rad pro Woche. Den Laufumfang bestimmt dein langer Lauf.', 'Fitness und Ermüdung beginnen bei 80 % des Startumfangs im Plan.');
  else {
  if (w.einstieg.schwimmen) w.annahmen.push('Schwimmen startet mit 2 mal 30 Minuten pro Woche (Einstiegswert, keine Daten in den 4 Wochen vor dem Planstart).');
  if (w.einstieg.rad) w.annahmen.push('Rad startet mit 2 mal 60 Minuten pro Woche (Einstiegswert, keine Daten in den 4 Wochen vor dem Planstart).');
  if (w.einstieg.lauf) w.annahmen.push('Laufen startet mit 3 mal 20 Minuten pro Woche (Einstiegswert, keine Läufe in den 4 Wochen vor dem Planstart).');
  }
  const L4 = von('lauf').filter(a => a.km); w.laengster = L4.length ? Math.max(...L4.map(a => a.km)) : null; w.radVorher = Math.max(0, ...von('rad').map(a => a.km || 0));
  w.mittelLauf = w.einstieg.lauf ? 0 : w.start.lauf; w.langStart = gewollt || N ? V.lang ?? VORGABEN.lang : Math.min(V.lang ?? VORGABEN.lang, w.laengster || 5); // ohne eigene Vorgabe nie länger als der längste Lauf der letzten 4 Wochen
  if (!w.laengster && !gewollt && !N) w.fehlt.push('Kein Lauf in den 4 Wochen vor dem Planstart, darum beginnt der lange Lauf bei höchstens 5 km.');
  // Tempo aus der 10-km-Zeit
  w.maxPuls = Math.max(0, ...A.map(a => a.art === 'lauf' ? a.mx || a.hr || 0 : 0)) || null;
  if (N) { // Höchstpuls erst glauben, wenn ein Testlauf mit Puls da ist. Ohne Maximalwert: Ø-Puls im 3-km-Test liegt bei etwa 93 % davon
    const T = A.filter(a => a.art === 'lauf' && tests.includes(a.nr) && a.km >= 2.9 && a.hr);
    w.maxPuls = T.length ? Math.max(w.maxPuls, ...T.map(a => a.mx || Math.round(a.hr / .93))) : null;
  }
  w.stand = leistung(A, start, heute, tests, w.maxPuls, !!N);
  // Einstufung Rad: Ø-Puls im 20-Minuten-Test. Schwimmen: Tempo über 400 m. Beides als eigene Aufzeichnung, der letzte gültige Test zählt
  w.eich = {}; if (N) for (const [art, ok] of [['rad', a => a.min >= 18 && a.min <= 30 && a.hr], ['schwimmen', a => a.km >= .38 && a.km <= .6]]) {
    const a = A.filter(a => a.art === art && N[art].includes(a.nr) && ok(a)).sort((x, y) => y.nr - x.nr || (art === 'rad' ? y.hr - x.hr : x.s / x.km - y.s / y.km))[0]; if (a) w.eich[art] = { nr: a.nr, d: a.d, hr: a.hr, s100: a.km ? a.s / a.km / 10 : null }; }
  if (w.eich.schwimmen) { const v = w.eich.schwimmen.s100; w.tempoS = { locker: [v * 1.1, v * 1.18], ausdauer: [v * 1.04, v * 1.1] }; }
  if (w.stand) {
    const z = w.stand.s, p = z / 10, hm = z * (21.0975 / 10) ** 1.06 / 21.0975;
    w.zehn = z; w.tempo = { locker: [p * 1.2, p * 1.3], schwelle: [p * 1.02, p * 1.06], ziel: [hm * 1.08, hm * 1.12] };
  } else w.fehlt.push(N ? 'Dein lockeres Tempo steht noch nicht fest. Der Testlauf misst es, bis dahin gilt dein Gefühl.' : 'Es gibt noch keine drei Läufe ab 3 km innerhalb von 8 Wochen, darum steht beim Laufen Gefühl statt Tempo.');
  const alleL = A.filter(a => a.art === 'lauf' && a.p && !(N && (tests.includes(a.nr) || a.min < 15))).slice(-20);
  w.pace = w.tempo ? p => (w.tempo[p][0] + w.tempo[p][1]) / 2 : () => alleL.length ? mittel(alleL, a => a.p) : N ? START_PACE : 450;
  if (!w.tempo) w.annahmen.push('Die Laufdistanzen rechnen mit ' + mmss(w.pace()) + '\u00a0/km' + (alleL.length ? ' (Schnitt deiner letzten Läufe).' : '.'));
  // Pulsgrenze: üblicher Puls beim lockeren Tempo in den 12 Monaten vor dem letzten Stand, begrenzt auf 76 bis 80 % des Höchstpulses. So zieht ruhiges Laufen sie nicht immer weiter herunter
  const G = W.galaxie, vorA = w.stand ? A.filter(a => a.art === 'lauf' && a.hr && a.p && a.nr <= w.stand.nr && a.nr > w.stand.nr - 365) : [];
  if (w.tempo && w.maxPuls && (vorA.length >= 3 || G || N)) {
    let y = Infinity; if (vorA.length >= 3) { const mx = mittel(vorA, a => a.p), my = mittel(vorA, a => a.hr), q = summe(vorA, a => (a.p - mx) ** 2); y = my + (q ? summe(vorA, a => (a.p - mx) * (a.hr - my)) / q : 0) * (w.tempo.locker[0] - mx); }
    w.pulsLocker = Math.round(klemm(y, .76 * w.maxPuls, .8 * w.maxPuls));
  } else if (N) w.fehlt.push('Die Pulsgrenze fürs lockere Laufen kommt aus dem Testlauf mit Puls.'); else if (!G) w.fehlt.push('Ohne Puls in den Läufen fehlt die Pulsobergrenze fürs lockere Laufen.');
  w.pulsRad = w.eich.rad ? Math.round(w.eich.rad.hr * .85) : w.pulsLocker ? w.pulsLocker - 10 : null;
  { const l = N ? lang0 : auf5(w.langStart * w.pace('locker') / 60); w.start.lauf = Math.max(w.start.lauf, l + REGEL.kurz[0]); } // genug Laufminuten, damit der lange Lauf zwei kürzere neben sich hat
  // Rad- und Schwimmtempo für Distanzen
  const rk = A.filter(a => a.art === 'rad' && a.km > 5 && a.min >= 40).slice(-20).map(a => a.km / a.min * 60), sk = A.filter(a => a.art === 'schwimmen' && a.km >= .5).slice(-20).map(a => a.s / a.km / 10);
  const med = a => [...a].sort((x, y) => x - y)[a.length >> 1];
  w.kmh = rk.length ? med(rk) : 23; w.s100 = sk.length ? med(sk) : w.tempoS ? w.tempoS.locker[1] : 165;
  w.annahmen.push(rk.length ? `Raddistanzen rechnen mit ${komma(w.kmh)} km/h, dem Median deiner früheren Fahrten.` : 'Raddistanzen rechnen mit 23 km/h.', sk.length ? `Schwimmdistanzen rechnen mit ${mmss(w.s100)} pro 100 m samt Pausen, dem Median deiner früheren Einheiten.` : 'Schwimmdistanzen rechnen mit 2:45 pro 100 m samt Pausen.');
  if (w.tempo) w.annahmen.push('Die 10-km-Zeit ist aus kürzeren Läufen hochgerechnet. Langsamer macht sie nur ein Testlauf, nicht dein lockeres Training.');
  if (w.maxPuls) w.annahmen.push(`Pulsbereiche für Schwelle und Zieltempo sind Prozentwerte deines höchsten Pulses (${w.maxPuls} bpm). ${w.eich.rad ? 'Auf dem Rad sind es Prozentwerte deines Pulses im Radtest.' : 'Auf dem Rad liegt die lockere Grenze 10 bpm unter der beim Laufen.'}`);
  // Regeln, die gerade greifen können
  w.ausreisser = G ? G.G.filter(l => l.aus && l.nr > heute - 14).length : null;
  const P = W.puls; w.pulsPlus = P && P.schnitt && P.davor && P.m >= montagVon(heute) - 7 ? P.schnitt - P.davor : null;
  if (w.pulsPlus == null) w.fehlt.push('Der Pulsvergleich fehlt, weil es zuletzt zu wenige lockere Läufe gab.');
  w.fitDelta = W.dna ? W.dna.delta : null;
  const st = W.welle ? [...W.welle.stark].map(l => l.nr) : []; w.starkBis = st.length ? Math.max(...st) + 2 : null; // erster Tag nach 48 Stunden
  // Trainingstage und Tageszeit der letzten 12 vollen Wochen, bleibt so innerhalb der laufenden Woche gleich
  const mo = montagVon(heute), Q = A.filter(a => a.nr >= mo - 84 && a.nr < mo); w.tage = WT.map((_, i) => Q.filter(a => vonNr(a.nr).w === i).length);
  const zeitVon = X => { const z = [0, 0, 0]; X.forEach(a => z[a.h < 11 ? 0 : a.h < 16 ? 1 : 2]++); return X.length ? z.indexOf(Math.max(...z)) : null; };
  const alle = zeitVon(Q); w.zeit = WT.map((_, i) => zeitVon(Q.filter(a => vonNr(a.nr).w === i)) ?? alle);
  if (!Q.length && !N) w.fehlt.push('In den letzten 12 Wochen gibt es keine Einheiten, darum folgt die Verteilung nur deinen Vorgaben.');
  // Prognose
  const lang = (art, km) => A.filter(a => a.art === art && a.km >= km && a.nr > heute - 56);
  const R = lang('rad', 25), S = lang('schwimmen', .8);
  w.prognose = { lauf: w.tempo ? w.tempo.ziel.map(p => p * ZIEL.km.lauf) : null };
  if (R.length) { const v = Math.max(...R.map(a => a.km / a.s)); w.prognose.rad = [ZIEL.km.rad / v, ZIEL.km.rad / v / .92]; } else w.prognose.rad = null;
  if (S.length) { const v = Math.max(...S.map(a => a.km / a.s)); w.prognose.schwimmen = [ZIEL.km.schwimmen / v, ZIEL.km.schwimmen / v * 1.1]; } else w.prognose.schwimmen = null;
  if (R.length || S.length) w.annahmen.push('Prognose Rad und Schwimmen: beste längere Einheit der letzten 8 Wochen, nach oben mit 8 bis 10 % Reserve.');
  return w;
}

const nachbar = (a, b) => { const d = Math.abs(a - b); return d === 1 || d === 6; }; // Sonntag und Montag zählen als benachbart

// Minuten einer Woche auf Einheiten verteilen
function bauWoche(M, o, w) {
  const e = [], add = (slot, art, typ, min, x) => { e.push({ slot, art, typ, min: Math.max(o.klein ? 10 : 15, ab5(min)), hart: 0, ...x }); return e.at(-1); };
  const kraft = o.kraft ? REGEL.kraft : 0, E = M - kraft, z = o.anteil, pl = w.pace('locker') / 60;
  let s = z.schwimmen * E, b = z.rad * E, r = z.lauf * E, langL = 0;
  const spez = o.phase === 'spezifisch' && !o.erholung, minS = o.klein ? 20 : 25, maxS = REGEL.schwimmMax * 10 * w.s100 / 60; let nS = 2, nB = 2, langR = 0;
  if (!o.rennwoche) { // Zuerst die Läufe, dann Schwimmen und Rad. In kleinen Wochen bekommt Laufen höchstens die Hälfte, in großen bis 68 %
    const kurz = o.kurz, grenze = E * (o.phase === 'spezifisch' ? .42 : klemm(.5 + (E - 450) * .0015, .5, .68)); langL = auf5(o.maxLauf * pl);
    r = Math.min(langL + kurz, grenze); if (r - langL < kurz) langL = Math.min(langL, Math.max(r - Math.min(kurz, 60), r * .59)); r = Math.max(r, Math.min(z.lauf * E, langL + (o.drei ? 110 : 60)));
    const rest = E - r, q = z.schwimmen / (z.schwimmen + z.rad); nS = o.drei && o.s3 && rest >= minS * 3 / .4 ? 3 : 2; s = klemm(Math.max(rest * q, Math.min(minS * (nS - 1) + maxS * o.langS, rest * (spez ? .4 : .33))), minS * nS, rest * .4); b = rest - s; nB = o.b3 && b >= (o.klein ? 80 : 110) ? 3 : 2;
    // Die lange Radeinheit wächst bis 3 Stunden, was dann übrig ist, bekommt das Schwimmen
    const grenzeR = Math.min(REGEL.radZeit, REGEL.radMax / w.kmh * 60, o.maxRad / w.kmh * 60), neben = nB === 3 ? klemm(b * .24, 15, 45) : klemm(b * .4, 15, 60); langR = Math.min(b - neben * (nB - 1), grenzeR);
    const zuviel = b - langR - (nB - 1) * 50; if (zuviel > 0) { const mehr = Math.min(zuviel, Math.max(0, maxS + 55 * (nS - 1) - s)); s += mehr; b -= mehr; }
  }
  if (o.rennwoche) {
    const nS = s >= 50 ? 2 : 1, nB = b >= 70 ? 2 : 1;
    for (let i = 0; i < nS; i++) add('s' + (i + 1), 'schwimmen', i ? 'technik' : 'ausdauer', s / nS);
    for (let i = 0; i < nB; i++) add('b' + (i + 2), 'rad', 'locker', b / nB);
    add('l2', 'lauf', 'reiz', r * .55, { intensiv: true, hart: 5 }); add('l3', 'lauf', 'locker', r * .45);
  } else {
    // Schwimmen: 2 mal, später 3 mal. Eine Einheit wächst bis etwa 2,75 km, die anderen bleiben kürzer
    const langS = o.phase === 'grundlage' ? 0 : 1, nebenS = Math.max(minS, (s - maxS * o.langS) / (nS - 1), spez ? 0 : Math.min(35, s / nS * (nS === 2 ? .9 : .7))), S1 = i => i === langS ? s - nebenS * (nS - 1) : nebenS;
    for (let i = 0; i < nS; i++) add('s' + (i + 1), 'schwimmen', i === 0 && o.testS ? 'test' : i === 0 && o.frei ? 'frei' : i === 1 && o.phase !== 'grundlage' ? 'ausdauer' : 'technik', Math.max(i === 0 && o.testS ? 30 : 0, S1(i)));
    // Rad: eine lange, eine harte mit kurzen Intervallen, eine lockere
    const zielR = spez && !!o.koppel && !o.test; add('bl', 'rad', zielR ? 'langziel' : 'lang', langR, { lang: true, intensiv: zielR });
    for (let i = 0; i < nB - 1; i++) { const t = i === 0 && o.testR && !spez; add('b' + (i + 2), 'rad', t ? 'test' : i === 0 && o.radHart ? (o.phase === 'taper' ? 'reiz' : 'intervall') : 'locker', Math.max(t ? 45 : 0, (b - langR) / (nB - 1)), { intensiv: !!(t || i === 0 && o.radHart) }); }
    // Laufen: ein langer, ein lockerer, der dritte wechselt zwischen Tempo und Koppellauf. In den ersten Wochen nur zwei, ein Test ersetzt dann den lockeren
    const platz = o.drei ? 50 : 35, test = o.test && r - platz >= 20 && (w.tempo || o.erst); if (test) langL = Math.min(langL, r - platz); // Testwoche: mindestens 35 min Testlauf, dafür ein kürzerer langer Lauf
    const restL = r - langL, wechsel = test ? 'test' : o.koppel ? 'koppel' : o.laufHart || 'locker', l3 = !o.drei ? 0 : test ? Math.max(35, restL * .52) : o.koppel ? klemm(ab5(restL * .4), 15, 35) : restL * .52;
    add('ll', 'lauf', 'lang', langL, { lang: true, kmMax: o.maxLauf });
    if (!o.drei) add('l2', 'lauf', test ? 'test' : 'locker', restL, { intensiv: test });
    else { add('l3', 'lauf', wechsel, l3, { intensiv: !['locker', 'koppel'].includes(wechsel) }); add('l2', 'lauf', 'locker', restL - l3); }
    if (kraft) add('k', 'kraft', 'kraft', kraft);
  }
  // Rundungsreste verteilen: nie über M, lange Einheiten bleiben in ihren Grenzen
  const max = { lauf: 60, rad: 120, schwimmen: 75 }, soll = ab5(M), S = () => summe(e, x => x.min);
  for (let i = 0; S() > soll && i < 400; i++) { const x = e.filter(x => x.art !== 'kraft' && x.min > (x.slot === 'll' ? 10 : 20)).sort((p, q) => (p.slot === 'll') - (q.slot === 'll') || q.min - p.min)[0] || e.filter(x => x.art !== 'kraft' && x.min > 10).sort((p, q) => q.min - p.min)[0]; if (!x) break; x.min -= 5; }
  const frei = e.filter(x => !x.lang && x.typ !== 'koppel' && x.art !== 'kraft').sort((p, q) => p.art === q.art ? 0 : ['rad', 'schwimmen', 'lauf'].indexOf(p.art) - ['rad', 'schwimmen', 'lauf'].indexOf(q.art));
  for (let i = 0, still = 0; S() < soll && still < frei.length; i++) { const x = frei[i % frei.length]; if (x.min + 5 <= max[x.art]) { x.min += 5; still = 0; } else still++; }
  // Harte Minuten: zusammen höchstens 20 % der Woche
  let topf = Math.floor(S() * REGEL.hart);
  for (const x of e.filter(x => x.intensiv)) {
    const h = x.typ === 'reiz' ? 5 : x.typ === 'test' ? Math.min(20, x.min * .6) : x.typ === 'langziel' ? Math.min(60, x.min * .35) : x.typ === 'intervall' ? Math.min(o.phase === 'grundlage' ? 12 : 24, x.min * .3) : Math.min(o.phase === 'grundlage' ? 12 : x.art === 'rad' ? 30 : 25, x.min * .5);
    x.hart = Math.max(4, Math.min(Math.floor(h), topf)); topf -= x.hart;
  }
  return e;
}

// Einheiten auf Tage legen: Vorgaben zuerst, dann die gewohnten Trainingstage
function legeTage(e, V, w, o) {
  const pref = i => w.tage[i] / Math.max(1, ...w.tage), ruhe = new Set([V.ruhe]), alle = [0, 1, 2, 3, 4, 5, 6];
  const fest = o.rennwoche ? new Set([o.renntag]) : new Set([V.rad, V.lauf]);
  if (o.rennwoche) { ruhe.delete(o.renntag); for (const d of alle) if (d > o.renntag) ruhe.add(d); if (o.renntag > 0) ruhe.add(o.renntag - 1); }
  while (ruhe.size < 7 - V.tage) { const d = alle.filter(d => !ruhe.has(d) && !fest.has(d)).sort((a, b) => pref(a) - pref(b) || a - b)[0]; if (d == null) break; ruhe.add(d); }
  const D = alle.filter(d => !ruhe.has(d) && !fest.has(d)), belegt = alle.map(() => []), setz = (x, d) => { x.tag = d; belegt[d].push(x); };
  const hartTage = [];
  if (!o.rennwoche) for (const x of e) { if (x.slot === 'bl' || (x.typ === 'koppel' && (o.koppelLang || !e.some(y => y.slot === 'b3')))) setz(x, V.rad); else if (x.slot === 'll') setz(x, V.lauf); if (x.tag != null && x.intensiv) hartTage.push(x.tag); }
  let hart = e.filter(x => x.intensiv && x.tag == null);
  const mild = x => { x.intensiv = false; x.hart = 0; x.typ = 'locker'; };
  if (hartTage.length + hart.length > 2) hart.splice(2 - hartTage.length).forEach(mild);
  const ok = D.filter(d => !(d === 0 && o.sonntagHart) && !hartTage.some(h => nachbar(h, d) || h === d));
  if (hart.length === 2) {
    let best = null; for (const a of ok) for (const b of ok) if (a !== b && !nachbar(a, b)) { const p = pref(a) + pref(b); if (!best || p > best.p + 1e-9) best = { a, b, p }; }
    if (best) { setz(hart[0], best.a); setz(hart[1], best.b); hart = []; } else mild(hart.pop());
  }
  if (hart.length === 1) { const fern = d => hart[0].typ === 'test' ? Math.min(Math.abs(d - V.lauf), 7 - Math.abs(d - V.lauf)) : 0, d = [...ok].sort((a, b) => pref(b) - pref(a) || fern(b) - fern(a) || a - b)[0]; if (d != null) setz(hart[0], d); else mild(hart[0]); }
  const folge = ['lauf', 'rad', 'schwimmen', 'kraft'], T = o.rennwoche ? D : [...D, V.rad, V.lauf];
  // Vor sehr langen Läufen kommt der Koppellauf unter die Woche, direkt nach der lockeren Radfahrt, möglichst weit weg vom langen Lauf
  const kop = e.find(x => x.typ === 'koppel' && x.tag == null); if (kop) { const abstand = d => Math.min(Math.abs(d - V.lauf), 7 - Math.abs(d - V.lauf)), d = D.filter(d => !belegt[d].length).sort((a, b) => abstand(b) - abstand(a) || a - b)[0] ?? V.rad; if (d !== V.rad) setz(e.find(x => x.slot === 'b3'), d); setz(kop, d); }
  for (const x of e.filter(x => x.tag == null).sort((a, b) => folge.indexOf(a.art) - folge.indexOf(b.art))) {
    const kosten = d => belegt[d].length * 10 + (belegt[d].length > 1 ? 5000 : 0) + (belegt[d].some(y => y.art === x.art) ? 1000 : 0) + (D.includes(d) ? 0 : 15)
      + (x.art === 'lauf' && alle.some(k => nachbar(k, d) && belegt[k].some(y => y.art === 'lauf')) ? 6 : 0) + (x.art === 'kraft' && belegt[d].some(y => y.intensiv) ? 8 : 0) - 4 * pref(d);
    setz(x, [...T].sort((a, b) => kosten(a) - kosten(b) || a - b)[0]);
  }
  for (const b of belegt) b.forEach((x, i) => { const z = w.zeit[x.tag]; x.zeit = z == null ? null : b.length > 1 && i ? (z === 2 ? 0 : 2) : z; if (x.typ === 'koppel') { const y = b.find(y => y.art === 'rad'); if (y) x.zeit = y.zeit ?? z; } }); // direkt nach dem Rad
}

const kmVon = (x, w) => x.art === 'kraft' ? null : x.slot === 'll' ? Math.max(.5, Math.floor(Math.min((x.kmMax ?? 99) * 2, x.min * 120 / w.pace('locker')) + .01) / 2) : x.art === 'rad' ? x.min / 60 * w.kmh : x.art === 'schwimmen' ? x.min * 60 / w.s100 / 10
  : (x.min - x.hart) * 60 / w.pace('locker') + x.hart * 60 / w.pace(x.typ === 'ziel' ? 'ziel' : 'schwelle');

// Einheiten mit Aktivitäten desselben Tages abhaken. Von Hand Gesetztes geht vor.
function abgleich(E, A, Z, benutzt = new Set()) {
  const frei = A.filter(a => !benutzt.has(a)); // jede Aktivität hakt nur eine Einheit ab, auch wenn eine aus der Nachbarwoche hierher verschoben ist
  for (const x of E) {
    let i = x.pause ? -1 : frei.findIndex(a => a.nr === x.nr && (a.art === x.art || x.art === 'rennen'));
    if (i >= 0 && x.typ === 'test') frei.forEach((a, k) => { if (a.nr === x.nr && a.art === 'lauf' && a.km >= 2.9 && a.p && !(frei[i].km >= 2.9 && frei[i].p <= a.p)) i = k; }); // die 3 km, nicht das Einlaufen
    if (i >= 0 && x.typ === 'test' && x.art !== 'lauf') { const k = frei.findIndex(a => a.nr === x.nr && a.art === x.art && (x.art === 'rad' ? a.min >= 18 && a.min <= 30 && a.hr : a.km >= .38 && a.km <= .6)); if (k >= 0) i = k; }
    x.ist = i < 0 ? null : frei.splice(i, 1)[0]; if (x.ist) benutzt.add(x.ist); x.fertig = Z.haken[x.id] ?? !!x.ist;
  }
  return E;
}

/* Plan über alle Wochen. Z = gespeicherter Zustand: { start, haken, verschoben, krank, wochen } */
function plane(akt, heute, W, V, Z) {
  if (Z.neu) akt = akt.filter(a => isoNr(a.d) >= Z.neu);
  const start0 = Z.neu > heute ? Z.neu : Z.start && Z.start <= heute && (Z.wochen || []).length ? Z.start : heute, 
    testTage = art => (Z.wochen || []).flatMap(x => x.e.filter(y => y.typ === 'test' && y.art === art).map(y => x.mo + (Z.verschoben[y.id] ?? y.tag))), w = planWerte(akt, heute, W, start0, testTage('lauf'), V, !!Z.geaendert?.lang, Z.neu ? { rad: testTage('rad'), schwimmen: testTage('schwimmen') } : null), benutzt = new Set(), rennNr = isoNr(ZIEL.datum), rennMo = montagVon(rennNr), jetztMo = montagVon(heute);
  const P = { w, V, heute, rennNr, tage: rennNr - heute, wochen: [], gruende: [], ampel: w.ampel };
  if (heute > rennNr) { P.vorbei = true; P.wochen = (Z.wochen || []).map(x => ({ ...x, vergangen: true, e: abgleich(x.e.map(y => ({ ...y, nr: x.mo + (Z.verschoben[y.id] ?? y.tag) })), w.A, Z, benutzt) })); return P; }
  const alt = new Map((start0 > heute ? [] : Z.wochen || []).map(x => [x.mo, x]));
  const startNr = start0, startMo = montagVon(startNr), n = (rennMo - startMo) / 7 + 1, i0 = Math.max(0, (jetztMo - startMo) / 7);
  P.startNr = startNr; P.i0 = i0;
  const maxMin = V.std * 60, sig = JSON.stringify(V);
  // Reicht der Rahmen nicht, fällt zuerst Kraft weg, dann die dritte Schwimm-, dann die dritte Radeinheit
  const plaetze = V.tage * 2, dabei = { kraft: maxMin >= 325 && plaetze >= 10, s3: maxMin >= 295 && plaetze >= 9, b3: maxMin >= 265 && plaetze >= 8 };
  // Der längste Lauf liegt in der letzten Aufbauwoche, 6 Wochen vor dem Wettkampf. Bis dahin wächst er in jeder Belastungswoche, nie schneller als nötig
  const weit = Math.max(V.weit ?? VORGABEN.weit, w.langStart), nochBis = b => { let k = 0; for (let x = 6; x < b; x++) if ((x - 1) % 4) k++; return k; };
  P.weit = weit;
  P.dabei = dabei; P.weg = [!dabei.kraft && 'Kraft', !dabei.s3 && 'die dritte Schwimmeinheit', !dabei.b3 && 'die dritte Radeinheit'].filter(Boolean);
  const ausdauer = w.start.lauf + w.start.rad + w.start.schwimmen, anfang = Math.min(maxMin, ausdauer + (dabei.kraft ? REGEL.kraft : 0));
  P.anfang = anfang; P.ausdauer = ausdauer;
  // Krankheit: Pause, danach 7 Tage halber Umfang
  const K = Z.krank, kBis = K ? K.bis ?? jetztMo + 7 : null, inPause = d => K && d >= K.von && d < kBis, halb = d => K && d >= kBis && d < kBis + 7;
  P.krank = !!(K && K.bis == null);
  const pulsHoch = w.pulsPlus != null && w.pulsPlus > 5, fitMinus = w.fitDelta != null && w.fitDelta < 0;
  const neuJetzt = !alt.get(jetztMo)?.fest || i0 === 0, haltIdx = neuJetzt && i0 > 0 ? i0 : i0 + 1;
  // Einstufung nach einem Neustart: Jeder Test steht in der frühesten passenden Woche und rückt nach, bis er gültig gelaufen ist. Danach alle 6 Wochen
  const offen = { lauf: w.neu && !w.stand, schwimmen: w.neu && !w.eich.schwimmen, rad: w.neu && !w.eich.rad }, frueh = { lauf: 1, schwimmen: 1, rad: 2 }, zuletzt = { lauf: -9, schwimmen: -9, rad: -9 };
  let stand = null, vorErh = false, vorHalt = false, sonntagHart = false, maxLauf = w.langStart, ersterLauf = true, ausgelassen = 0, maxRad = w.einstieg.rad ? w.kmh : Math.max(w.kmh, w.radVorher);
  for (let i = 0; i < n; i++) {
    const mo = startMo + i * 7, bis = n - 1 - i, phase = bis < 2 ? 'taper' : bis < 6 ? 'spezifisch' : bis < 14 ? 'aufbau' : 'grundlage';
    const auftakt = i === 0 && startNr > mo, erholung = phase !== 'taper' && !auftakt && (bis - 1) % 4 === 0; // rückwärts gezählt, damit das Tapering auf 3 Belastungswochen folgt
    const g = alt.get(mo), bleibt = i === i0 && i0 > 0 && g && g.fest && g.sig === sig; // laufende Woche behält ihren Umfang
    if (i < i0 && g) { // Vergangenheit bleibt stehen
      P.wochen.push({ ...g, vergangen: true, e: abgleich(g.e.map(x => ({ ...x, nr: mo + (Z.verschoben[x.id] ?? x.tag) })), w.A, Z, benutzt) });
      if (!g.erholung && g.phase !== 'taper') stand = g.auftakt ? Math.max(g.soll, anfang) : g.soll; vorErh = g.erholung || g.auftakt; vorHalt = !!g.halten; sonntagHart = g.e.some(x => x.intensiv && x.tag === 6); g.e.forEach(x => { if (x.typ === 'test') zuletzt[x.art] = i; });
      const E = P.wochen.at(-1).e, l = E.find(x => x.slot === 'll'), b = g.e.find(x => x.slot === 'bl');
      if (l) { // Der lange Lauf wächst nur von dem aus, was wirklich gelaufen wurde. Fällt er zweimal hintereinander aus, geht er einen Schritt zurück
        if (l.fertig) { const km = !l.ist?.km || l.ist.km >= .9 * l.km ? l.km : l.ist.km; maxLauf = ersterLauf ? Math.min(km, w.langStart) : Math.max(maxLauf, km); ersterLauf = false; ausgelassen = 0; }
        else if (++ausgelassen >= 2 && !ersterLauf) maxLauf = Math.max(Math.min(maxLauf, w.langStart), Math.floor(maxLauf * .85 * 2) / 2);
      } if (b) maxRad = Math.max(maxRad, b.km); continue;
    }
    // Wurde zuletzt unter 80 % erledigt, geht es vom tatsächlichen Stand weiter (nur wenn Daten oder Häkchen vorliegen)
    if (i === i0 && i0 > 0 && !bleibt && !g?.fest && stand) {
      // Es zählen bis zu 3 Belastungswochen zusammen, seit der letzten Anpassung. Eine einzelne schwache Woche wirft den Plan nur zurück, wenn weniger als die Hälfte erledigt ist
      const da = P.wochen.filter(x => !x.auftakt && !x.erholung), ab = da.findLastIndex(x => x.erfuellt), v = da.slice(Math.max(0, ab)).slice(-3).filter(x => x.e.some(y => y.fertig)), so = summe(v, x => summe(x.e, y => y.min)), ist = summe(v, x => summe(x.e.filter(y => y.fertig), y => y.min)), grenze = v.length > 1 ? .8 : .5;
      const beste = Math.max(0, ...v.map(x => summe(x.e.filter(y => y.fertig), y => y.min))); // der tatsächliche Stand: die meiste erledigte Zeit in einer dieser Wochen
      if (so && ist / so < grenze) { stand = klemm(beste, Math.max(stand * .7, Math.min(stand, anfang * .6)), stand); // nie unter 60 % vom Start, sonst schrumpft der Plan auf nichts
        P.erfuellt = ist / so; }
    }
    if (i === i0 && g && P.erfuellt == null) P.erfuellt = g.erfuellt ?? null;
    const krankeWoche = K && [0, 1, 2, 3, 4, 5, 6].some(d => inPause(mo + d) || halb(mo + d));
    let M = stand ?? anfang, halten = false;
    if (phase === 'taper') M *= REGEL.taper[1 - bis]; else if (erholung) M *= REGEL.erholung;
    else if (stand != null && !vorErh && !krankeWoche) { halten = i === haltIdx && (pulsHoch || (fitMinus && !vorHalt)); if (!halten) M *= REGEL.plus; }
    if (halten) P.gehalten = pulsHoch ? 'puls' : 'fitness';
    M = Math.min(M, maxMin); if (bleibt) { M = g.soll; halten = !!g.halten; }
    // Anteile wandern in 4 Wochen vom Startwert zum Richtwert
    const t = Math.min(1, i / 4), anteil = {}; for (const a in REGEL.anteil) anteil[a] = w.start[a] / ausdauer * (1 - t) + REGEL.anteil[a] * t;
    const juni = tagnr(vonNr(rennNr).j, 5, 1), rennwoche = bis === 0, spaet = i >= (n - 14) / 2;
    const geht = !erholung && !krankeWoche && !auftakt && phase !== 'taper', verpasst = a => i === i0 && g && g.e.some(x => x.typ === 'test' && x.art === a && mo + (Z.verschoben[x.id] ?? x.tag) < heute), erst = a => offen[a] && geht && i >= frueh[a] && !verpasst(a);
    const plan6 = (a, k) => geht && !offen[a] && i - zuletzt[a] >= 3 && bis >= 4 && (bis - k) % 6 === 0;
    // In der laufenden Woche bleiben die Tests, wo sie standen, sonst verrutschten die übrigen Einheiten
    const hatte = a => g.e.some(x => x.typ === 'test' && x.art === a), einst = i === i0 && g?.fest ? { erst: hatte('lauf'), test: hatte('lauf'), testS: hatte('schwimmen'), testR: hatte('rad') } : { erst: erst('lauf'), test: erst('lauf') || i >= 3 && plan6('lauf', 4), testS: w.neu && (erst('schwimmen') || plan6('schwimmen', 4)), testR: w.neu && (erst('rad') || plan6('rad', 2)) };
    const plan = nochBis(bis), naechster = ersterLauf || maxLauf >= weit ? maxLauf : maxLauf + Math.min(langSchritt(maxLauf), Math.ceil((weit - maxLauf) / (plan + (weit >= 28 && plan > 1 ? 0 : 1)) * 2 - .01) / 2);
    const spez = phase === 'spezifisch' || phase === 'taper', basisL = spez ? Math.min(maxLauf, REGEL.langSpez) : erholung ? maxLauf : plan === 1 && weit >= 28 && maxLauf >= weit - 4 ? Math.round(weit * .8) : Math.min(weit, naechster), // vor dem längsten Lauf eine leichtere Woche
      lauf = Math.max(2, erholung ? basisL * REGEL.langErholung : phase === 'taper' ? basisL * REGEL.taper[0] : basisL), drei = i >= 5 || bis < 14, wechselT = bis % 2 === 1, kurz = drei ? Math.min(REGEL.kurz[1], 60 + 2 * i) : 45 + 5 * klemm(i - 1, 0, 2); // in den ersten Wochen je 2 Läufe und Schwimmeinheiten, dann 3
    const o = { phase, erholung, rennwoche, sonntagHart, renntag: rennNr - rennMo, anteil, kraft: dabei.kraft && phase !== 'taper', s3: dabei.s3, b3: dabei.b3, klein: phase === 'taper' || erholung,
      frei: mo >= juni && !rennwoche && bis % 2 === 1, maxLauf: lauf, kurz: kurz * (erholung ? REGEL.langErholung : phase === 'taper' ? REGEL.taper[0] : 1), maxRad: i === 0 || auftakt ? maxRad : maxRad + (phase === 'spezifisch' ? 15 : REGEL.radPlus),
      drei, koppel: drei && !erholung && !auftakt && phase !== 'taper' && !wechselT, koppelLang: lauf <= REGEL.langSpez, laufHart: erholung || !drei ? null : phase === 'taper' ? 'reiz' : wechselT && !auftakt && lauf < 30 ? (phase === 'spezifisch' ? 'ziel' : 'schwelle') : null, // Tempo und Koppellauf im Wechsel, neben sehr langen Läufen bleibt der Rest locker
      ...einst, // etwa alle 6 Wochen ein Testlauf, zuletzt 4 Wochen vor dem Wettkampf
      radHart: !erholung && !auftakt && (i >= 2 || bis < 14),
      langS: Math.min(1, phase === 'spezifisch' ? 1 - .06 * (bis - 2) : .33 + .025 * Math.max(0, i - 4)) }; // die harte Radeinheit beginnt nach der ersten vollen Woche
    if (stand == null && o.klein === false && M < 170) o.klein = true;
    const e = bauWoche(M, o, w); legeTage(e, V, w, o); e.forEach(x => { if (x.typ === 'test') { if (!verpasst(x.art)) offen[x.art] = false; zuletzt[x.art] = i; } });
    e.forEach(x => { x.id = mo + '-' + x.slot; x.km = kmVon(x, w); delete x.lang; });
    const soll = summe(e, x => x.min), ll = e.find(x => x.slot === 'll'), bl = e.find(x => x.slot === 'bl');
    // Als Ausgangspunkt für die nächste Steigerung zählt nur, was nach Ampel und Pause wirklich im Plan steht
    const teil = x => { const d = mo + x.tag; return d < startNr || inPause(d) ? 0 : ab5(x.min * (halb(d) ? .5 : w.ampel === 'rot' && d >= heute && d < heute + 7 ? .7 : 1)) / x.min; };
    if (ll && teil(ll)) { maxLauf = ersterLauf ? ll.km * teil(ll) : Math.max(maxLauf, ll.km * teil(ll)); ersterLauf = false; } if (bl) maxRad = Math.max(maxRad, bl.km * teil(bl));
    vorHalt = halten; sonntagHart = e.some(x => x.intensiv && x.tag === 6);
    if (rennwoche) e.push({ slot: 'rennen', id: mo + '-rennen', art: 'rennen', typ: 'rennen', tag: rennNr - rennMo, min: 0, hart: 0, km: null, zeit: 0 });
    let E = e;
    if (i === i0) { // vergangene Tage dieser Woche bleiben, wie sie waren
      const getan = x => { const n = mo + (Z.verschoben[x.id] ?? x.tag); return n <= heute && (Z.haken[x.id] || w.A.some(a => a.nr === n && a.art === x.art)); };
      const fest = g ? g.e.filter(x => mo + x.tag < heute || getan(x)).map(x => ({ ...x, bleibt: true })) : []; // auch heute schon Erledigtes
      E = [...fest, ...e.filter(x => mo + x.tag >= Math.max(heute, startNr) && !fest.some(y => y.id === x.id))];
    }
    E.forEach(x => x.nr = mo + (Z.verschoben[x.id] ?? x.tag));
    P.wochen.push({ mo, fest: i === i0, phase, erholung, auftakt, soll, sig, halten, erfuellt: i === i0 ? P.erfuellt ?? null : null, einstieg: i < 5, e: E });
    if (!erholung && phase !== 'taper') stand = auftakt ? Math.max(soll, anfang) : soll; vorErh = erholung || auftakt || krankeWoche;
  }
  // Kurzfristige Regeln für die nächsten Tage
  const zu = (x, grund) => { x.typ = x.art === 'schwimmen' ? 'technik' : x.art === 'rad' && x.slot === 'bl' ? 'lang' : 'locker'; x.intensiv = false; x.hart = 0; x.grund = grund; };
  const kuenftig = P.wochen.slice(i0).flatMap(x => x.e).filter(x => x.nr >= heute && x.art !== 'rennen' && !x.bleibt).sort((a, b) => a.nr - b.nr);
  for (const x of kuenftig) {
    if (inPause(x.nr)) { x.pause = true; continue; }
    if (w.ampel === 'rot' && x.nr < heute + 7 && !halb(x.nr)) { x.min = Math.max(5, ab5(x.min * .7)); if (x.intensiv || x.typ === 'test') zu(x, `Deine Form steht auf ${w.form} (rot), darum 30 % weniger und nichts Intensives.`); else x.grund = `Deine Form steht auf ${w.form} (rot), darum 30 % weniger Umfang.`; }
    if (halb(x.nr)) { x.min = Math.max(5, ab5(x.min * .5)); if (x.intensiv || x.typ === 'test') zu(x, ''); x.grund = 'Nach der Pause startest du eine Woche mit halbem Umfang.'; }
  }
  if (w.ampel === 'gelb') { let k = 0; for (const x of kuenftig) if (x.intensiv && x.nr < heute + 7 && ++k > 1) zu(x, `Deine Form steht auf ${w.form} (gelb), darum bleibt es bei einer intensiven Einheit in 7 Tagen.`); }
  if (w.starkBis != null) for (const x of kuenftig) if (x.intensiv && x.nr < w.starkBis) { zu(x, 'Dein letzter Lauf gehört zu den stärksten 7 % aus der Soundwave, darum folgt erst nach 48 Stunden wieder etwas Intensives.'); P.pause48 = true; }
  if (w.ausreisser >= 3) { const x = kuenftig.find(x => x.intensiv && !x.pause); if (x) zu(x, `${w.ausreisser} Läufe in 14 Tagen hatten einen zu hohen Puls fürs Tempo. Dahinter können Müdigkeit, Hitze oder ein Infekt stecken.`); }
  kuenftig.forEach(x => x.km = kmVon(x, w));
  P.wochen.slice(i0).forEach(x => abgleich(x.e, w.A, Z, benutzt));
  P.gruende = gruende(P); return P;
}

// Um wie viel der lange Lauf von einer Belastungswoche zur nächsten wächst
const schritte = P => { let m = 0; const d = []; for (const w of P.wochen) { const x = w.e.find(x => x.slot === 'll'); if (!x) continue; if (m && x.km > m) d.push(x.km - m); m = Math.max(m, x.km); } const z = k => komma(k, k % 1 ? 1 : 0), a = Math.min(...d), b = Math.max(...d); return !d.length ? 'langsam' : a === b ? `um ${z(a)} km` : `um ${z(a)} bis ${z(b)} km`; };

// Der längste Lauf im Plan
const gipfel = P => P.wochen.flatMap(x => x.e).filter(x => x.slot === 'll').reduce((a, x) => x.km > a.km ? x : a, { km: 0, nr: P.heute });

// Noch offene erste Tests, der Reihe nach
const einstufung = P => ['lauf', 'schwimmen', 'rad'].filter(a => a === 'lauf' ? !P.w.stand : !P.w.eich[a]).map(a => P.wochen.flatMap(x => x.e).find(x => x.typ === 'test' && x.art === a && x.nr >= P.heute && !x.pause)).filter(Boolean).sort((a, b) => a.nr - b.nr);

// Die drei Werte, die den Plan gerade am stärksten beeinflussen: greifende Regeln zuerst
function gruende(P) {
  const { w, V } = P, g = [], add = (r, wert, satz) => g.push({ r, wert, satz });
  if (P.krank) add(100, 'Pause', 'Du hast dich krank gemeldet. Danach geht es eine Woche mit halbem Umfang weiter.');
  if (w.ampel === 'rot') add(95, `Form ${w.form}, rot`, '30 % weniger Umfang in den nächsten 7 Tagen und nichts Intensives.');
  if (w.ampel === 'gelb') add(90, `Form ${w.form}, gelb`, 'Umfang wie geplant, aber höchstens eine intensive Einheit in 7 Tagen.');
  if (w.ausreisser >= 3) add(88, `${w.ausreisser} Ausreißer`, 'Zu hoher Puls fürs Tempo in den letzten 14 Tagen, die nächste intensive Einheit wird locker.');
  if (P.gehalten === 'puls') add(86, `Puls +${Math.round(w.pulsPlus)} bpm`, 'Lockere Läufe kosten mehr als zuletzt, der Umfang steigt nächste Woche nicht.');
  if (P.gehalten === 'fitness') add(84, `Fitness ${vz(w.fitDelta, komma)}`, 'Sie ist in 4 Wochen gesunken, der Umfang bleibt eine Woche gleich.');
  if (P.pause48) add(82, 'Soundwave', 'Nach einem deiner stärksten Läufe folgt 48 Stunden nichts Intensives.');
  if (P.erfuellt) add(80, `${Math.round(P.erfuellt * 100)} % erledigt`, 'So viel hast du in den letzten Wochen vom Plan geschafft. Der Umfang geht von dort weiter.');
  const T = w.neu ? einstufung(P) : [];
  if (T.length) add(75, 'Einstufung', `${T.map(x => `${TITEL[x.art + '-test'].replace(/ \d.*/, '')} am ${kurz(x.nr)}`).join(', ').replace(/, ([^,]*)$/, ' und $1')}. ${T.length > 1 ? 'Sie messen' : 'Er misst'}, was für dich locker ist.`);
  if (w.neu && P.i0 < 5) { const g = gipfel(P); add(72, `Langer Lauf: ${komma(w.langStart, 0)} auf ${komma(g.km, g.km % 1 ? 1 : 0)} km`, `Er wächst je Belastungswoche ${schritte(P)}, jede 4. Woche ist ruhiger. Der längste steht am ${kurz(g.nr)} an.`); }
  else if (P.i0 < 5) { const ein = [w.einstieg.rad && 'Rad', w.einstieg.schwimmen && 'Schwimmen'].filter(Boolean); add(70, `Langer Lauf ab ${komma(w.langStart, w.langStart % 1 ? 1 : 0)} km`, `Dafür startet das Laufen mit ${Math.round(w.start.lauf)} min pro Woche, vorher waren es ${Math.round(w.mittelLauf)}. ${ein.length ? ein.join(' und ') + ' starten mit Einstiegswerten, zusammen ' : 'Mit allen Sportarten '}${std(P.anfang)}.`.replace(/^(.*)(Rad|Schwimmen) starten/, (m, a, b) => ein.length === 1 ? a + b + ' startet' : m)); }
  if (w.tempo) add(60, `10 km in ${mmss(w.zehn)}`, `Daraus kommt dein lockeres Tempo: ${mmss(w.tempo.locker[0])} bis ${mmss(w.tempo.locker[1])}\u00a0/km${w.pulsLocker ? `, höchstens ${w.pulsLocker} bpm` : ''}.`);
  if (w.ampel === 'grün') add(50, `Form ${w.form}, grün`, 'Du bist ausgeruht genug, das Training läuft wie geplant.');
  if (w.laengster) add(40, `${komma(w.laengster)} km`, 'So weit war dein längster Lauf in den 4 Wochen vor dem Planstart.');
  const t = w.tage.map((x, i) => [x, i]).filter(x => x[0]).sort((a, b) => b[0] - a[0]).slice(0, 2); if (t.length) add(30, t.map(x => TAGLANG[x[1]]).join(' und '), 'Dort trainierst du am häufigsten, darum liegen dort bevorzugt Einheiten.');
  add(20, `${V.std} Stunden`, 'Mehr plant die App in keiner Woche.');
  return g.sort((a, b) => b.r - a.r).slice(0, 3);
}

// Alles, was die Detailkarte zeigt (6.8)
function details(x, P, wo) {
  const { w } = P, T = w.tempo, m = x.min, teil = (f, min = 5, max = 15) => klemm(ab5(m * f), Math.min(min, ab5(m / 3)), max), tp = k => `${mmss(T[k][0])} bis ${mmss(T[k][1])}\u00a0/km`;
  const pz = (a, b) => w.maxPuls ? `, Puls ${Math.round(w.maxPuls * a)} bis ${Math.round(w.maxPuls * b)} bpm (Annahme)` : '';
  const gefuehl = 'Gefühl 3 bis 4 von 10: Du kannst in ganzen Sätzen reden. Geht das nicht, lauf langsamer oder geh ein Stück', kommt = art => { const t = einstufung(P).find(y => y.art === art); return t ? `Was für dich locker ist, misst dein ${TITEL[art + '-test'].replace(/ \d.*/, '')} am ${kurz(t.nr)}. Bis dahin entscheidet dein Gefühl.` : null; };
  const lock = !T && w.neu ? gefuehl : T ? tp('locker') + (w.pulsLocker ? `, Puls höchstens ${w.pulsLocker} bpm` : '') : 'Gefühl 3 bis 4 von 10, du kannst in ganzen Sätzen reden';
  const satz = (h, min = 4, max = 10) => { let n = Math.max(1, Math.round(h / (h > 30 ? 15 : h > 14 ? 8 : 4))); return `${n} mal ${Math.max(1, Math.floor(h / n))} Minuten`; };
  const k = x.art + '-' + x.typ, d = { aufbau: [], ziel: '', hinweise: [] }, form = w.form != null ? `Deine Form steht heute auf ${w.form} (${w.ampel})` : null;
  const ein = teil(.2), aus = teil(.12, 5, 10), haupt = m - ein - aus, radL = `Gefühl 3 bis 4 von 10${w.pulsRad ? `, Puls höchstens ${w.pulsRad} bpm${w.eich.rad ? '' : ' (Annahme)'}` : ''}`, rz = (a, b, c, d) => w.eich.rad ? `, Puls ${Math.round(w.eich.rad.hr * c)} bis ${Math.round(w.eich.rad.hr * d)} bpm` : pz(a, b), sz = k => w.tempoS ? `, etwa ${mmss(w.tempoS[k][0])} bis ${mmss(w.tempoS[k][1])} pro 100 m` : '';
  const umfang = w.neu ? (x.art === 'lauf' ? `Dein langer Lauf ab ${komma(w.langStart, 0)} km legt den Startumfang fest: ${Math.round(w.start.lauf)} Minuten Laufen pro Woche.` : `${SPORT[x.art]} startet mit ${Math.round(w.start[x.art])} Minuten pro Woche und wächst dann langsam mit.`) : w.einstieg[x.art] ? `Für ${SPORT[x.art]} gab es in den 4 Wochen vor dem Planstart keine Daten, darum startest du mit dem Einstiegswert ${x.art === 'rad' ? '2 mal 60' : x.art === 'schwimmen' ? '2 mal 30' : '3 mal 20'} Minuten pro Woche.` : x.art === 'lauf' ? `Vor dem Planstart liefst du ${Math.round(w.mittelLauf)} Minuten pro Woche. Für den langen Lauf ab ${komma(w.langStart, w.langStart % 1 ? 1 : 0)} km beginnt der Plan mit ${Math.round(w.start.lauf)}.` : `Du kamst zuletzt auf ${Math.round(w.start[x.art] || w.schnitt4)} Minuten ${SPORT[x.art]} pro Woche, von dort wächst der Umfang.`;
  const woche = wo.einstieg ? umfang : `Der Umfang steigt ab deinem Startwert von ${std(P.anfang)} um höchstens 8 % pro Woche, diese Woche sind es ${std(wo.soll)}.`;
  const zehn = T ? (w.neu ? `Dein Testlauf entspricht ${mmss(w.zehn)} auf 10 km, daraus kommt das Tempo.` : `Dein Stand von ${mmss(w.zehn)} auf 10 km legt das Tempo fest.`) : kommt('lauf') || woche;
  switch (k) {
    case 'lauf-locker': d.aufbau = [`${ein} min sehr locker einlaufen`, `${haupt} min gleichmäßig locker`, `${aus} min austrudeln`]; d.ziel = lock; d.warum = zehn; break;
    case 'lauf-lang': d.aufbau = [`${ein} min sehr locker einlaufen`, `${haupt} min ruhig und gleichmäßig, Gehpausen sind erlaubt`, `${aus} min austrudeln`]; d.ziel = lock; { const g = gipfel(P), kz = k => komma(k, k % 1 ? 1 : 0); d.warum = `Der lange Lauf wächst in jeder Belastungswoche ${schritte(P)}, jede vierte Woche ist er kürzer. Der längste mit ${kz(g.km)} km steht am ${kurz(g.nr)} an. Er wächst nur, wenn du den letzten auch gelaufen bist.`; }
      if (x.km >= 16) d.hinweise.push('Nimm Wasser mit und iss ab der ersten Stunde 30 bis 60 g Kohlenhydrate pro Stunde.'); if (x.km >= 25) d.hinweise.push('Geh alle 10 Minuten eine Minute. Bei Schmerzen, die beim Laufen stärker werden, brich ab. Plan danach zwei ruhige Tage ein.'); break;
    case 'lauf-koppel': d.aufbau = ['Direkt nach dem Rad umziehen und loslaufen', `${m - 5} min locker, die ersten Minuten bewusst ruhig`, '5 min gehen']; d.ziel = lock; d.warum = 'Jede zweite Woche läufst du direkt nach dem Rad. So lernt dein Körper den Wechsel, der im Wettkampf auf dich wartet.'; break;
    case 'lauf-schwelle': case 'lauf-ziel': { const z = k === 'lauf-ziel'; d.aufbau = [`${teil(.25)} min einlaufen mit 3 Steigerungen`, `${satz(x.hart)} ${z ? 'im Zieltempo' : 'an der Schwelle'}, dazwischen 2 min traben`, 'Den Rest locker auslaufen']; d.ziel = T ? tp(z ? 'ziel' : 'schwelle') + (z ? pz(.8, .86) : pz(.86, .91)) : z ? 'Gefühl 6 von 10' : 'Gefühl 7 von 10'; d.warum = form ? `${form}, darum ist heute etwas Intensives erlaubt.` : zehn; break; }
    case 'lauf-test': d.aufbau = ['10 min locker einlaufen, dann die Aufzeichnung beenden', 'Neue Aufzeichnung starten: 3 km gleichmäßig so schnell, wie du kannst', 'Aufzeichnung beenden und 5 min locker austrudeln']; d.ziel = 'Gefühl 9 von 10' + (T ? `. Dein jetziger Stand entspricht etwa ${mmss(w.zehn * .3 ** 1.06 / 3)}\u00a0/km` : '');
      d.warum = 'Etwa alle 6 Wochen misst ein Testlauf, wo du stehst. Danach stellt die App alle Lauftempi neu ein, schneller oder langsamer.'; d.hinweise.push('Trägst du von Hand ein, dann nur die 3 km mit ihrer Zeit und ihrem Puls.', 'Bei Infekt, Schmerzen oder Hitze verschieb den Test lieber.'); if (w.neu && !T) d.warum = 'Dieser Test legt fest, welches Tempo und welcher Puls beim Laufen für dich locker sind. Danach stellt die App alle Läufe darauf ein.'; break;
    case 'rad-test': d.aufbau = [`${m - 30} min locker einfahren, dann die Aufzeichnung beenden`, 'Neue Aufzeichnung starten: 20 min gleichmäßig so kräftig, wie du sie gerade durchhältst', 'Aufzeichnung beenden und 10 min ausfahren']; d.ziel = 'Gefühl 8 von 10, am Ende 9'; d.warum = 'Aus deinem Puls in diesen 20 Minuten bestimmt die App, was auf dem Rad für dich locker ist.'; d.hinweise.push('Der Test zählt nur mit Puls. Trägst du von Hand ein, dann nur die 20 Minuten.', 'Nimm eine Strecke ohne Ampeln oder die Rolle. Bei Infekt oder Schmerzen verschieb den Test.'); break;
    case 'schwimmen-test': d.aufbau = ['200 m locker einschwimmen, dann 4 mal 25 m etwas schneller', 'Neue Aufzeichnung starten: 400 m gleichmäßig so schnell, wie du kannst', 'Aufzeichnung beenden, den Rest locker mit Technikübungen ausschwimmen']; d.ziel = 'Gefühl 8 von 10, jede Bahn gleich schnell'; d.warum = 'Aus deiner Zeit über 400 m bestimmt die App, welches Tempo beim Schwimmen für dich locker ist.'; d.hinweise.push('Trägst du von Hand ein, dann nur die 400 m mit ihrer Zeit.', 'Schaffst du 400 m noch nicht am Stück, mach kurze Pausen und lass die Zeit laufen.'); break;
    case 'lauf-reiz': d.aufbau = [`${teil(.4)} min locker einlaufen`, '5 mal 1 min zügig, dazwischen 2 min locker', 'Den Rest locker auslaufen']; d.ziel = T ? tp('schwelle') + ' in den schnellen Minuten' : 'Gefühl 7 von 10'; d.warum = `Noch ${P.rennNr - x.nr} Tage bis zum Start: Der Umfang sinkt, kurze Reize halten dich wach.`; break;
    case 'rad-locker': d.aufbau = [`${ein} min einfahren`, `${haupt} min locker, 85 bis 95 Umdrehungen pro Minute`, `${aus} min ausfahren`]; d.ziel = radL; d.warum = kommt('rad') || woche; break;
    case 'rad-lang': d.aufbau = [`${ein} min einfahren`, `${haupt} min gleichmäßig locker, regelmäßig trinken`, `${aus} min ausfahren`]; d.ziel = radL; d.warum = kommt('rad') || woche; break;
    case 'rad-langziel': d.aufbau = [`${teil(.2, 10, 20)} min einfahren`, `${satz(x.hart)} im Zieltempo, dazwischen 10 min locker, sonst ruhig rollen`, '10 min ausfahren']; d.ziel = 'Zieltempo: Gefühl 5 bis 6 von 10' + rz(.74, .8, .85, .92) + '. Sonst Gefühl 3 bis 4'; d.warum = form ? `${form}, und bis zum Start sind es noch ${Math.ceil((P.rennNr - x.nr) / 7)} Wochen: Zeit fürs Zieltempo.` : woche; break;
    case 'rad-schwelle': d.aufbau = [`${teil(.25)} min einfahren`, `${satz(x.hart)} an der Schwelle, dazwischen 4 min locker`, 'Den Rest locker ausfahren']; d.ziel = 'Gefühl 7 von 10' + rz(.8, .86, .94, 1); d.warum = form ? `${form}, darum ist heute etwas Intensives erlaubt.` : woche; break;
    case 'rad-intervall': { const l = x.hart < 8 ? 1 : x.hart < 14 ? 2 : 3, n = Math.max(3, Math.floor(x.hart / l)); d.aufbau = [`${teil(.25)} min einfahren, am Ende 3 mal 10 s schnell treten`, `${n} mal ${l} min schnell, dazwischen je ${l} min ganz locker`, 'Den Rest locker ausfahren']; d.ziel = 'Gefühl 8 von 10 in den schnellen Minuten, nicht auf den Puls schauen, er kommt bei so kurzen Stücken zu spät'; d.warum = form ? `${form}, darum ist heute etwas Intensives erlaubt. Eine harte Radeinheit pro Woche macht dich schneller, die anderen bleiben locker.` : woche; break; }
    case 'rad-reiz': d.aufbau = [`${teil(.4)} min einfahren`, '5 mal 1 min zügig, dazwischen 2 min locker', 'Den Rest locker ausfahren']; d.ziel = 'Gefühl 7 von 10 in den schnellen Minuten'; d.warum = `Noch ${P.rennNr - x.nr} Tage bis zum Start: Der Umfang sinkt, kurze Reize halten dich wach.`; break;
    case 'schwimmen-technik': d.aufbau = [`${ein} min locker einschwimmen`, `${haupt} min Technik: 25 bis 50 m Übung, dann 50 m ganze Lage, kurze Pausen`, `${aus} min locker ausschwimmen`]; d.ziel = 'Gefühl 3 bis 4 von 10, sauber vor schnell, nicht außer Atem' + sz('locker'); d.warum = kommt('schwimmen') || woche; break;
    case 'schwimmen-ausdauer': d.aufbau = [`${ein} min einschwimmen`, `${Math.min(10, ab5(haupt / 3))} min Technikübungen`, `${haupt - Math.min(10, ab5(haupt / 3))} min in Blöcken von 200 bis 400 m, dazwischen 20 s Pause`, `${aus} min ausschwimmen`]; d.ziel = 'Gefühl 4 bis 5 von 10' + (w.neu ? sz('ausdauer') : `, etwa ${mmss(w.s100)} pro 100 m samt Pausen (Annahme)`); d.warum = woche; break;
    case 'schwimmen-frei': d.aufbau = [`${ein} min ruhig einschwimmen, an Wasser und Anzug gewöhnen`, `${haupt} min gleichmäßig, alle 6 bis 8 Züge zur Boje schauen`, `${aus} min locker zurück`]; d.ziel = 'Gefühl 4 von 10'; d.warum = `Noch ${Math.ceil((P.rennNr - x.nr) / 7)} Wochen bis zum Start in der Elbe, darum alle zwei Wochen Freiwasser.`; d.hinweise.push('Nur, wenn das Wasser warm genug ist. Mit Neoprenanzug und nie allein.'); break;
    case 'kraft-kraft': d.aufbau = ['5 min aufwärmen', '20 min: Kniebeuge, Ausfallschritt, Hüftheben, Rudern, Unterarmstütz, je 2 bis 3 Sätze', '5 min dehnen']; d.ziel = 'Gefühl 6 von 10, zwei Wiederholungen bleiben übrig'; d.warum = w.A.some(a => a.art === 'kraft' && a.nr > P.heute - 28) ? `Du hast in den letzten 4 Wochen ${w.A.filter(a => a.art === 'kraft' && a.nr > P.heute - 28).length} mal Kraft trainiert, das bleibt als feste Einheit drin.` : 'Einmal Kraft pro Woche gehört in jede Aufbauwoche.'; break;
    default: d.aufbau = [`${komma(ZIEL.km.schwimmen)} km Schwimmen in der Elbe, Rolling Start`, `${ZIEL.km.rad} km Rad, schnell und leicht wellig`, `${komma(ZIEL.km.lauf)} km Laufen, flach an Elbe und Adler`]; d.ziel = T ? `Laufen ${tp('ziel')}` : 'Nach Gefühl, vorne ruhig'; d.warum = 'Darauf läuft der ganze Plan zu.';
  }
  if (x.grund) d.warum = x.grund;
  if (wo.phase === 'spezifisch' && ['ll', 'bl'].includes(x.slot)) d.hinweise.push('Teste die Verpflegung so, wie du sie im Wettkampf planst.');
  if (wo.einstieg && w.einstieg[x.art] && !w.neu) d.hinweise.push('Einstiegswert, keine Daten');
  return d;
}
