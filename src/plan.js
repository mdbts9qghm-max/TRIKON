/* ---------- Teil 5: Ziel. Alles, was sich ändern kann, steht hier ---------- */
const ZIEL = {
  name: 'IRONMAN 70.3 Hradec Králové', ort: 'Hradec Králové', datum: '2027-08-15',
  km: { schwimmen: 1.9, rad: 90, lauf: 21.1 },
  limit: { schwimmen: 70, schwimmenRad: 330 }, limitStand: '2026', // Minuten
  wechsel: [5, 10], // Minuten, Annahme
  start: '2026-12-26' // Eigene Daten zählen ab hier, Älteres bleibt ausgeblendet. Änderbar unter Vorgaben, Neustart
};
// Schicht = Tag im 5-Tage-Rhythmus (Tagnummer modulo 5, an der die Tagschicht liegt). Persönliche Werte stellt man in der App ein, sie bleiben auf dem Gerät
const VORGABEN = { schicht: null, ruhe: null, max: null, ftp: null, pace: 390 }; // pace = lockeres Lauftempo in s/km, bis eigene Läufe da sind
const GRENZEN = { schicht: [0, 4], ruhe: [30, 100], max: [140, 230], ftp: [60, 500], pace: [240, 720] };

/* ---------- Teil 6: Regelwerk ---------- */
// Der Schichtrhythmus: fünf Tage, dann von vorn
const SCHICHT = [
  { k: 'T', name: 'Tagschicht', farbe: '#9aa3ab' }, { k: 'N', name: 'Nachtschicht', farbe: '#F0A06A' }, { k: 'S', name: 'Schlaftag', farbe: '#A99BDD' },
  { k: 'F1', name: 'Freier Tag 1', farbe: '#8fd99a' }, { k: 'F2', name: 'Freier Tag 2', farbe: '#8fd99a' }
];
const schichtAm = (V, nr) => (((nr - (V.schicht ?? 0)) % 5) + 5) % 5;
// Montag entscheidet über den Wochentyp
const TYPNR = [1, 4, 2, 5, 3];
const WOCHENTYP = {
  1: [[], ['s-int', 'gym'], ['r-locker'], ['r-lang', 'l-koppel'], ['l-lang', 'cali'], [], ['r-int', 's-kurz']],
  2: [['s-technik'], ['r-lang', 'l-koppel'], ['l-lang', 'cali'], [], ['s-int', 'gym'], ['r-locker'], ['r-mittel']],
  3: [['l-lang', 'cali'], [], ['r-int', 'gym'], ['s-technik'], ['r-lang', 'l-koppel'], ['r-locker', 's-locker'], []],
  4: [['s-int', 'gym'], ['r-locker'], ['r-lang', 'l-koppel'], ['l-lang', 'cali'], [], ['r-int', 's-kurz'], []],
  5: [['r-lang', 'l-koppel'], ['l-lang', 'cali'], [], ['s-int', 'gym'], ['r-locker'], ['r-mittel'], ['s-locker']]
};
// Zielwerte pro Woche bei 100 %: km Laufen und Schwimmen, Minuten Rad
const ZYKLEN = [
  { lang: 10, koppel: 3, rad: 240, fahrt: 120, schwimmen: 2.5 }, { lang: 12, koppel: 3, rad: 260, fahrt: 140, schwimmen: 2.8 },
  { lang: 13, koppel: 4, rad: 270, fahrt: 150, schwimmen: 3 }, { lang: 15, koppel: 4, rad: 290, fahrt: 170, schwimmen: 3.2 },
  { lang: 16, koppel: 5, rad: 300, fahrt: 180, schwimmen: 3.4 }, { lang: 17, koppel: 5, rad: 315, fahrt: 195, schwimmen: 3.6 },
  { lang: 18, koppel: 6, rad: 330, fahrt: 210, schwimmen: 4 }, { lang: 18, koppel: 6, rad: 330, fahrt: 210, schwimmen: 4 }
];
const REGEL = { anteil: [.9, .95, 1, .65], taper: [.6, .4], vor: .65, zurueck: 1.1, probe: 9, probeKm: { schwimmen: 1.5, rad: 40, lauf: 10 }, ruhePlus: 7 };
// Wo eine Woche im Aufbau steht, rückwärts vom Wettkampf gezählt. bis = Wochen bis zur Rennwoche
function zyklusAm(bis) {
  if (bis === 0) return { z: 8, pos: 1, f: REGEL.taper[1], phase: 'taper', rennwoche: true };
  if (bis === 1) return { z: 8, pos: 0, f: REGEL.taper[0], phase: 'taper' };
  if (bis < 4) return { z: 8, pos: 3 - bis, f: 1, phase: 'spezifisch' };
  const z = 7 - Math.floor((bis - 4) / 4), pos = 3 - (bis - 4) % 4; if (z < 1) return { z: 1, pos: 0, f: REGEL.vor, phase: 'grundlage', vor: true };
  return { z, pos, f: REGEL.anteil[pos], phase: z < 4 ? 'grundlage' : z < 7 ? 'aufbau' : 'spezifisch', erholung: pos === 3 };
}
// Pulszonen aus Ruhe- und Maximalpuls. Locker heißt: unter dem Ende von Zone 2
const ZONEN = [.5, .6, .685, .8, .9, 1];
const zonen = V => V.ruhe && V.max ? ZONEN.map(f => Math.round(V.ruhe + f * (V.max - V.ruhe))) : null;
// Runden wie im Regelwerk: genau die Hälfte geht zur geraden Zahl
const gerade = x => { const r = Math.round(x); return Math.abs(x % 1 - .5) < 1e-9 && r % 2 ? r - 1 : r; };
const r5 = x => gerade(x / 5) * 5, r1 = x => Number.isInteger(x * 8) && (x * 10) % 1 === .5 ? gerade(x * 10) / 10 : +x.toFixed(1);
const PHASEN = { grundlage: 'Grundlage', aufbau: 'Aufbau', spezifisch: 'Wettkampfspezifisch', taper: 'Tapering' };
const SPORT = { lauf: 'Laufen', rad: 'Rad', schwimmen: 'Schwimmen', kraft: 'Kraft', rennen: 'Wettkampf' };
const TITEL = {
  'lauf-locker': 'Lauf locker', 'lauf-lang': 'Lauf lang', 'lauf-koppel': 'Koppellauf',
  'rad-locker': 'Rad locker', 'rad-mittel': 'Rad mittel', 'rad-lang': 'Rad lang', 'rad-langziel': 'Rad lang', 'rad-intervall': 'Rad Intervalle', 'rad-test': 'FTP-Test 20 min',
  'schwimmen-technik': 'Technik', 'schwimmen-intervall': 'Intervalle', 'schwimmen-locker': 'Schwimmen locker', 'schwimmen-kurz': 'Schwimmen kurz', 'schwimmen-frei': 'Freiwasser', 'schwimmen-meile': '2 km am Stück', 'schwimmen-test': '400 m auf Zeit',
  'kraft-gym': 'Gym', 'kraft-cali': 'Calisthenics', 'rennen-rennen': 'Wettkampf', 'rennen-probe': 'Testwettkampf',
  // aus früheren Plänen, damit vergangene Wochen lesbar bleiben
  'lauf-schwelle': 'Schwellenlauf', 'lauf-ziel': 'Zieltempo', 'lauf-reiz': 'Kurze Reize', 'lauf-test': 'Testlauf 3 km', 'rad-schwelle': 'Schwelle Rad', 'rad-reiz': 'Kurze Reize', 'schwimmen-ausdauer': 'Ausdauer', 'kraft-kraft': 'Kraft'
};
const TAGLANG = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
const ZEITEN = ['morgens', 'mittags', 'abends'];
const isoNr = s => tagnr(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
const montagVon = n => n - vonNr(n).w;
const ab5 = x => Math.floor(x / 5 + 1e-9) * 5;
const std = m => komma(m / 60) + ' h';
const hms = s => { s = Math.round(s / 60); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') + ' h'; };

// Alle Werte aus den Daten, die der Plan braucht. W = Ergebnis von rechne(), N = Neustart (Tagnummer), tests = Testtage je Sportart
function planWerte(akt, heute, W, V = VORGABEN, N = null, tests = { rad: [], schwimmen: [] }) {
  const A = akt.filter(a => a.s > 0 && a.art !== 'andere').map(a => ({ ...a, nr: isoNr(a.d), h: +a.d.slice(11, 13), min: a.s / 60, last: a.s / 60 * (a.hr ? a.hr / 150 : 1) })).filter(a => a.nr <= heute);
  const w = { A, fehlt: [], annahmen: [], neu: !!N };
  // Form über Laufen, Rad und Schwimmen. Nach einem Neustart beginnen Fitness und Ermüdung bei 80 % der ersten Trainingswoche, sonst stünde die Ampel grundlos auf Rot
  w.basis = N ? .8 * 345 / 7 : 0;
  const drei = A.filter(a => a.art !== 'kraft'), gesamt = drei.length ? formkurve(drei, heute, w.basis, N || null).at(-1) : null;
  w.form = gesamt ? skala100(gesamt.f - gesamt.e) : null; if (W.form && !N) w.form = Math.min(w.form ?? 100, W.form.skala);
  w.ampel = w.form == null ? null : w.form < 25 ? 'rot' : w.form < 50 ? 'gelb' : 'grün';
  if (N) w.annahmen.push('Fitness und Ermüdung beginnen bei 80 % deiner ersten Trainingswoche.');
  // Puls und Watt
  w.zonen = zonen(V); w.pulsLocker = w.pulsRad = w.zonen ? w.zonen[2] : null;
  w.watt = V.ftp ? { locker: [r5(V.ftp * .55), r5(V.ftp * .75)], renn: [r5(V.ftp * .7), r5(V.ftp * .75)] } : null;
  if (V.schicht == null) w.fehlt.push('Deine Schicht. Ohne sie weiß der Plan nicht, welcher Tag frei ist.');
  if (!w.zonen) w.fehlt.push('Ruhepuls und Maximalpuls. Daraus kommen deine Pulszonen.'); if (!V.ftp) w.fehlt.push('Dein FTP-Wert. Daraus kommen die Wattbereiche auf dem Rad.');
  // Tests: FTP als eigene 20-Minuten-Fahrt, Schwimmen über 400 m. Der letzte gültige zählt
  w.eich = {}; for (const [art, ok] of [['rad', a => a.min >= 18 && a.min <= 30], ['schwimmen', a => a.km >= .38 && a.km <= .6]]) {
    const a = A.filter(a => a.art === art && tests[art].includes(a.nr) && ok(a)).sort((x, y) => y.nr - x.nr || x.s / (x.km || 1) - y.s / (y.km || 1))[0]; if (a) w.eich[art] = { nr: a.nr, d: a.d, hr: a.hr, s100: a.km ? a.s / a.km / 10 : null }; }
  if (w.eich.schwimmen) { const v = w.eich.schwimmen.s100; w.tempoS = { locker: [v * 1.05, v * 1.15], intervall: [v * .97, v * 1.02] }; }
  // Tempo für Dauer und Distanz: Mittelwert der eigenen lockeren Einheiten, bis dahin Annahmen
  const med = a => [...a].sort((x, y) => x - y)[a.length >> 1], AL = A.filter(a => a.nr > heute - 84);
  const L = AL.filter(a => a.art === 'lauf' && a.p && a.min >= 15 && !(a.hr && w.pulsLocker && a.hr > w.pulsLocker + 4)).slice(-8).map(a => a.p), R = AL.filter(a => a.art === 'rad' && a.km > 5 && a.min >= 40).slice(-12).map(a => a.km / a.min * 60), S = AL.filter(a => a.art === 'schwimmen' && a.km >= .5).slice(-12).map(a => a.s / a.km / 10);
  w.pace = L.length ? med(L) : V.pace; w.kmh = R.length ? med(R) : 23; w.s100 = S.length ? med(S) : 165;
  w.annahmen.push(`Laufdauer: ${mmss(w.pace)}\u00a0/km ${L.length ? 'aus deinen letzten lockeren Läufen' : 'aus den Vorgaben'}.`, `Raddistanz: ${komma(w.kmh)} km/h${R.length ? ' aus deinen letzten Fahrten' : ''}.`, `Schwimmdauer: ${mmss(w.s100)} pro 100 m samt Pausen${S.length ? ' aus deinen letzten Einheiten' : ''}.`);
  // Regeln aus den letzten Einheiten
  const G = W.galaxie; w.ausreisser = G ? G.G.filter(l => l.aus && l.nr > heute - 14).length : null;
  const st = W.welle ? [...W.welle.stark].map(l => l.nr) : []; w.starkBis = st.length ? Math.max(...st) + 2 : null; // erster Tag nach 48 Stunden
  // Prognose aus der besten längeren Einheit der letzten 8 Wochen
  const lang = (art, km) => { const X = A.filter(a => a.art === art && a.km >= km && a.nr > heute - 56); return X.length ? Math.max(...X.map(a => a.km / a.s)) : null; }, pr = (v, km, f) => v ? [km / v, km / v * f] : null;
  w.prognose = { lauf: pr(lang('lauf', 8), ZIEL.km.lauf, 1.1), rad: pr(lang('rad', 25), ZIEL.km.rad, 1.09), schwimmen: pr(lang('schwimmen', .8), ZIEL.km.schwimmen, 1.1) };
  if (Object.values(w.prognose).some(Boolean)) w.annahmen.push('Prognose: beste längere Einheit der letzten 8 Wochen, nach oben mit rund 10 % Reserve.');
  return w;
}

const laufMin = (km, w) => Math.max(5, r5(km * w.pace / 60)), schwimmMin = (km, w) => Math.max(5, r5(km * w.s100 / 6));
/* Eine Woche nach Regelwerk: Der Wochentyp gibt die Einheiten vor, Zyklus und Wochenprozent den Umfang.
   o = { typ, z, pos, vor, erholung, taper, rennwoche, q: Anteil am Zielwert, radtest, probe: Tag des Testwettkampfs, schwimm: { test, meile, frei } } */
function bauWoche(o, w, schicht) {
  const Z = ZYKLEN[o.z - 1], e = [], q = o.q, locker = o.vor || o.rennwoche, add = (tag, slot, art, typ, min, x) => { const y = { slot, art, typ, tag, min, km: null, hart: 0, intensiv: false, ...x }; e.push(y); return y; };
  const lang = r1(Z.lang * q), koppel = r1(Z.koppel * q), radG = r5(Z.rad * q), fahrt = r5(Z.fahrt * q), schwimm = r1(Z.schwimmen * q);
  if (o.rennwoche) { // nur kurz und locker, keine Kraft, die letzten zwei Tage möglichst frei. Der Wochentyp ist nur Orientierung
    const tage = [0, 1, 2, 3, 4, 5, 6].filter(d => d < o.renntag - 1 && SCHICHT[schicht(d)].k !== 'T'), platz = d => SCHICHT[schicht(d)].k === 'S' ? 1 : 2;
    const drittel = r5(radG / 3), lk = r1((lang + koppel) / 2), sk = r1(schwimm / 2); // Rad, Laufen und Schwimmen so verteilt, dass kein Tag dieselbe Sportart zweimal hat
    for (const [slot, art, typ, min, km] of [['b2', 'rad', 'locker', drittel], ['b3', 'rad', 'locker', drittel], ['b4', 'rad', 'locker', radG - 2 * drittel], ['l1', 'lauf', 'locker', null, lk], ['l2', 'lauf', 'locker', null, lk], ['s1', 'schwimmen', 'technik', null, sk], ['s2', 'schwimmen', 'locker', null, r1(schwimm - sk)]]) {
      const da = d => e.filter(x => x.tag === d), d = tage.filter(d => da(d).length < platz(d) && !da(d).some(x => x.art === art) && !(art === 'lauf' && platz(d) === 1)).sort((a, b) => da(a).length - da(b).length || platz(b) - platz(a) || a - b)[0]; if (d == null) continue; // kein Platz: fällt weg
      add(d, slot, art, typ, min ?? (art === 'lauf' ? laufMin(km, w) : schwimmMin(km, w)), km ? { km } : {}); }
    return e;
  }
  const plan = WOCHENTYP[o.typ], hat = t => plan.some(d => d.includes(t)), rest = radG - fahrt;
  // Die zwei kürzeren Fahrten teilen sich den Rest. Am Schlaftag sind es höchstens 60 Minuten
  const ruhig = plan.findIndex(d => d.includes('r-locker')), amSchlaftag = SCHICHT[schicht(ruhig)].k === 'S';
  let rl = o.radtest ? rest - Math.max(50, r5(rest * .5)) : amSchlaftag ? klemm(r5(rest * .47), Math.min(45, rest - 30), 60) : r5(rest * .5); if (amSchlaftag) rl = Math.min(rl, 60); const ra = rest - rl;
  // Schwimmen: kurz sind 20 bis 30 Minuten, am Schlaftag höchstens 60, die andere Einheit bekommt den Rest
  const kmBei = min => Math.floor(min * 60 / w.s100) / 10, erste = hat('s-kurz') ? r1(klemm(schwimm * .35, kmBei(20) + .1, kmBei(30))) : hat('s-technik') ? r1(Math.min(schwimm * .5, kmBei(60))) : r1(schwimm * .45), zweite = r1(schwimm - erste);
  const meile = o.schwimm.meile ? Math.max(2, r1(schwimm * .55)) : null, KM = { 's-kurz': erste, 's-technik': erste, 's-locker': hat('s-technik') ? zweite : erste, 's-int': zweite }; if (meile) { for (const k in KM) KM[k] = r1(schwimm - meile); KM['s-locker'] = meile; }
  const kraft = o.phase === 'taper' ? 20 : (o.z < 4 ? 45 : o.z < 7 ? 30 : 25) / (o.erholung ? 2 : 1), kMin = Math.max(15, r5(kraft));
  plan.forEach((units, tag) => { let nS = 0; for (const u of units) {
    const nacht = SCHICHT[schicht(tag)].k === 'N';
    if (u === 'gym') { if (o.phase !== 'taper') add(tag, 'kg', 'kraft', 'gym', kMin); }
    else if (u === 'cali') add(tag, 'kc', 'kraft', 'cali', kMin);
    else if (u === 'l-lang') add(tag, 'll', 'lauf', 'lang', laufMin(lang, w), { km: lang });
    else if (u === 'l-koppel') add(tag, 'lk', 'lauf', 'koppel', laufMin(koppel, w), { km: koppel });
    else if (u === 'r-lang') add(tag, 'bl', 'rad', o.z >= 6 && !o.erholung && !o.taper ? 'langziel' : 'lang', fahrt);
    else if (u === 'r-locker') add(tag, 'b2', 'rad', 'locker', rl); else if (u === 'r-mittel') add(tag, 'b3', 'rad', 'mittel', ra);
    else if (u === 'r-int') { const test = o.radtest, hart = !locker; add(tag, 'b3', 'rad', test ? 'test' : hart ? 'intervall' : 'locker', ra, hart ? { intensiv: true, hart: test ? 20 : Math.round(Math.min(o.erholung || o.taper ? 6 : o.z < 4 ? 12 : o.z < 7 ? 15 : 18, ra * .3)) } : {}); }
    else { // Schwimmen. In Zyklus 1 bis 3 ist nur eine Einheit pro Woche hart: Stehen Intervalle auf dem Rad, wird das Schwimmen zur Technik
      const slot = u === 's-kurz' || u === 's-technik' || (u === 's-locker' && !hat('s-technik')) ? 's1' : 's2', sonder = o.schwimm.meile === u ? 'meile' : o.schwimm.frei === u ? 'frei' : o.schwimm.test === u ? 'test' : null, hart = u === 's-int' && !locker && !sonder && !(o.z < 4 && hat('r-int'));
      const typ = sonder || (u === 's-int' ? hart ? 'intervall' : 'technik' : u.slice(2)), km = typ === 'test' ? Math.max(1, KM[u]) : KM[u]; add(tag, slot, 'schwimmen', typ, schwimmMin(km, w), { km, ...(hart ? { intensiv: true, hart: o.erholung || o.taper ? 5 : 10 } : {}) }); }
  } });
  if (o.probe != null) { // Der Testwettkampf ersetzt lange Fahrt, langen Lauf und Kraft. Der Tag davor bleibt frei, eine kürzere Fahrt rückt vor den Koppellauf
    const alt = e.find(x => x.slot === 'bl').tag, weg = x => x.slot === 'bl' || x.slot === 'll' || x.art === 'kraft' || x.tag >= o.probe - 1, vor = e.filter(x => x.art === 'rad' && x.slot !== 'bl' && x.tag >= o.probe - 1)[0], bleibt = e.filter(x => !weg(x));
    if (alt < o.probe - 1) { const r = vor || bleibt.find(x => x.art === 'rad' && !x.intensiv); if (r) { r.tag = alt; r.typ = r.typ === 'intervall' || r.typ === 'test' ? 'mittel' : r.typ; r.intensiv = false; r.hart = 0; if (!bleibt.includes(r)) bleibt.unshift(r); } } // Wechsel üben
    e.length = 0; e.push(...bleibt.filter(x => x.typ !== 'koppel' || bleibt.some(y => y.art === 'rad' && y.tag === x.tag))); const p = REGEL.probeKm;
    add(o.probe, 'pr', 'rennen', 'probe', r5(p.schwimmen * w.s100 / 6 + p.rad / w.kmh * 60 + p.lauf * w.pace / 60 + 5));
  }
  return e;
}

// Einheiten mit Aktivitäten desselben Tages abhaken. Von Hand Gesetztes geht vor.
function abgleich(E, A, Z, benutzt = new Set()) {
  const frei = A.filter(a => !benutzt.has(a)); // jede Aktivität hakt nur eine Einheit ab, auch wenn eine aus der Nachbarwoche hierher verschoben ist
  const nimm = (x, ok) => frei.findIndex(a => a.nr === x.nr && (a.art === x.art || x.art === 'rennen' && a.art !== 'kraft') && ok(a));
  for (const x of E) {
    let i = x.pause ? -1 : x.typ === 'test' ? nimm(x, a => x.art === 'rad' ? a.min >= 18 && a.min <= 30 : x.art === 'schwimmen' ? a.km >= .38 && a.km <= .6 : a.km >= 2.9) : -1; // die Aufzeichnung des Tests, nicht das Einfahren
    if (i < 0 && !x.pause) i = nimm(x, () => true);
    x.ist = i < 0 ? null : frei.splice(i, 1)[0]; if (x.ist) benutzt.add(x.ist); x.fertig = Z.haken[x.id] ?? !!x.ist;
    if (x.art === 'rennen' && x.ist) for (let k; (k = nimm(x, () => true)) >= 0;) benutzt.add(frei.splice(k, 1)[0]); // Schwimmen, Rad und Lauf einzeln aufgezeichnet
  }
  return E;
}

// Prüft einen Tag gegen das Regelwerk. Verschieben bleibt erlaubt, die App weist nur darauf hin
function regelHinweis(P, x, nr) {
  if (x.art === 'rennen') return ''; const k = SCHICHT[schichtAm(P.V, nr)].k, E = P.wochen.flatMap(w => w.e).filter(y => y !== x && y.id !== x.id && !y.pause), am = d => E.filter(y => y.nr === d);
  if (k === 'T') return 'An der Tagschicht ist laut Regelwerk Ruhe.';
  if (k === 'S' && (x.intensiv || x.min > 60 || !['rad', 'schwimmen'].includes(x.art) || am(nr).length)) return 'Am Schlaftag ist laut Regelwerk höchstens eine lockere Einheit bis 60 Minuten erlaubt, Rad oder Schwimmen.';
  if (x.intensiv && k !== 'N') return 'Harte Intervalle gehören laut Regelwerk nur auf den Tag vor der Nachtschicht.';
  if (x.intensiv && E.some(y => y.intensiv && !y.fertig && Math.abs(y.nr - nr) < 2)) return 'Damit liegen zwei harte Einheiten zu dicht beieinander.';
  if (x.typ === 'gym' && am(nr + 1).some(y => ['bl', 'll'].includes(y.slot))) return 'Keine schwere Beinkraft am Tag vor einer langen Einheit.';
  if (['bl', 'll'].includes(x.slot) && am(nr - 1).some(y => y.typ === 'gym')) return 'Am Tag davor steht Gym. Vor einer langen Einheit sollten die Beine frisch sein.';
  if (x.typ === 'koppel' && !am(nr).some(y => y.art === 'rad')) return 'Der Koppellauf gehört direkt hinter eine Radfahrt.';
  return '';
}

/* Plan über alle Wochen. Z = gespeicherter Zustand: { start, haken, verschoben, krank, muede, wochen } */
function plane(akt, heute, W, V, Z) {
  if (Z.neu) akt = akt.filter(a => isoNr(a.d) >= Z.neu);
  const startNr = Z.neu > heute ? Z.neu : Z.start && Z.start <= heute && (Z.wochen || []).length ? Z.start : heute, lage = (x, y) => x.mo + (Z.verschoben[y.id] ?? y.tag);
  const testTage = art => (Z.wochen || []).flatMap(x => x.e.filter(y => y.typ === 'test' && y.art === art).map(y => lage(x, y))), w = planWerte(akt, heute, W, V, Z.neu, { rad: testTage('rad'), schwimmen: testTage('schwimmen') });
  const benutzt = new Set(), rennNr = isoNr(ZIEL.datum), rennMo = montagVon(rennNr), jetztMo = montagVon(heute), P = { w, V, heute, rennNr, tage: rennNr - heute, wochen: [], gruende: [], ampel: w.ampel };
  if (heute > rennNr) { P.vorbei = true; P.wochen = (Z.wochen || []).map(x => ({ ...x, vergangen: true, e: abgleich(x.e.map(y => ({ ...y, nr: lage(x, y) })), w.A, Z, benutzt) })); return P; }
  const alt = new Map((startNr > heute ? [] : Z.wochen || []).map(x => [x.mo, x])), startMo = montagVon(startNr), n = (rennMo - startMo) / 7 + 1, i0 = Math.max(0, (jetztMo - startMo) / 7), sig = 'r1' + JSON.stringify(V);
  P.startNr = startNr; P.i0 = i0;
  // Krankheit: Pause, danach 7 Tage halber Umfang
  const K = Z.krank, kBis = K ? K.bis ?? jetztMo + 7 : null, inPause = d => K && d >= K.von && d < kBis, halb = d => K && d >= kBis && d < kBis + 7; P.krank = !!(K && K.bis == null);
  // Testwettkampf: Sonntag, 9 Wochen vor dem Rennsonntag, sonst der Samstag, wenn nur der frei ist
  const pMo = rennMo - 7 * REGEL.probe, frei = d => SCHICHT[schichtAm(V, d)].k[0] === 'F', probe = !frei(pMo + 6) && frei(pMo + 5) ? 5 : 6;
  const zuletzt = { rad: -99 }, gemacht = { test: new Set(), meile: false }; let letzte = ZYKLEN[0].rad * REGEL.anteil[0], luecke = false, frisch = false, je = false;
  for (let i = 0; i < n; i++) {
    const mo = startMo + i * 7, zy = zyklusAm(n - 1 - i), typ = TYPNR[schichtAm(V, mo)], auftakt = i === 0 && startNr > mo, last = !zy.erholung && zy.phase !== 'taper' && !zy.vor, g = alt.get(mo), ziel = ZYKLEN[zy.z - 1].rad;
    // Fällt eine ganze Woche aus, geht es mit den Werten der letzten geschafften weiter und dann in kleinen Schritten zurück zum Kalender
    let fk = 1; if (luecke) { fk = Math.min(1, letzte * (frisch ? 1 : REGEL.zurueck) / (last ? ziel * zy.f : ziel)); if (last && fk === 1) luecke = false; }
    if (i < i0 && g) { // Vergangenheit bleibt stehen
      const e = abgleich(g.e.map(x => ({ ...x, nr: lage(g, x) })), w.A, Z, benutzt), da = e.some(x => x.fertig); P.wochen.push({ ...g, vergangen: true, e });
      for (const x of g.e) { if (x.typ === 'test' && x.art === 'rad' && w.eich.rad) zuletzt.rad = i; } for (const x of e) { if (x.fertig && x.typ === 'test' && x.art === 'schwimmen') gemacht.test.add(zy.z); if (x.fertig && x.typ === 'meile') gemacht.meile = true; }
      if (da) { je = true; if (last) { letzte = ziel * zy.f * fk; frisch = false; } } else if (je && !auftakt && !zy.vor) { luecke = true; frisch = true; } continue;
    }
    // Besondere Einheiten dieser Woche
    const plan = WOCHENTYP[typ], hat = u => plan.some(d => d.includes(u)), krankeWoche = K && [0, 1, 2, 3, 4, 5, 6].some(d => inPause(mo + d) || halb(mo + d)), vorbei = u => mo + plan.findIndex(d => d.includes(u)) < Math.max(heute, startNr), istProbe = n - 1 - i === REGEL.probe && !zy.vor, schwimm = {}, frei1 = us => us.find(u => hat(u) && !vorbei(u) && !Object.values(schwimm).includes(u));
    const behalten = i === i0 && g?.fest && g.sig === sig ? g.e : null, warTest = art => behalten.some(x => x.typ === 'test' && x.art === art);
    let radtest = behalten ? warTest('rad') : last && !krankeWoche && !istProbe && hat('r-int') && !vorbei('r-int') && n - 1 - i >= 3 && i - zuletzt.rad >= 6;
    if (last && !istProbe && !krankeWoche) {
      if (!gemacht.meile && zy.z >= 5 && zy.z <= 6) schwimm.meile = frei1(['s-locker']);
      if (zy.z >= 6) schwimm.frei = frei1(['s-locker', 's-kurz', ...(zy.z === 6 ? ['s-technik', 's-int'] : [])]); // vor dem Testwettkampf zweimal ins Freiwasser
      if (!gemacht.test.has(zy.z)) schwimm.test = frei1(['s-locker', 's-int', 's-kurz']);
    }
    for (const k in schwimm) if (!schwimm[k]) delete schwimm[k];
    const o = { ...zy, typ, taper: zy.phase === 'taper', q: zy.f * fk, radtest, probe: istProbe ? probe : null, schwimm, renntag: rennNr - rennMo }, e = bauWoche(o, w, d => schichtAm(V, mo + d));
    if (radtest) zuletzt.rad = i; if (schwimm.test) gemacht.test.add(zy.z); if (schwimm.meile) gemacht.meile = true;
    // Nach dem Testwettkampf zwei Tage nur locker
    if (n - 1 - i === REGEL.probe - 1) for (const x of [...e]) if (mo + x.tag <= pMo + probe + 2) { if (x.art === 'kraft') { e.splice(e.indexOf(x), 1); continue; } if (x.intensiv) { x.intensiv = false; x.hart = 0; x.typ = x.art === 'schwimmen' ? 'technik' : 'locker'; } if (x.min > 60) { if (x.km) x.km = r1(x.km * 60 / x.min); x.min = 60; x.typ = 'locker'; } }
    e.forEach(x => { x.id = mo + '-' + x.slot; x.zeit = SCHICHT[schichtAm(V, mo + x.tag)].k === 'S' ? 2 : 0; if (x.art === 'rad') x.km = x.min / 60 * w.kmh; }); // vor der Nachtschicht bis zum frühen Nachmittag, am Schlaftag nach dem Schlafen
    const soll = summe(e, x => x.min); if (zy.rennwoche) e.push({ slot: 'rennen', id: mo + '-rennen', art: 'rennen', typ: 'rennen', tag: rennNr - rennMo, min: 0, hart: 0, km: null, zeit: 0 });
    let E = e.filter(x => mo + x.tag >= startNr);
    if (i === i0) { // vergangene Tage dieser Woche bleiben, wie sie waren
      const getan = x => { const d = lage({ mo }, x); return d <= heute && (Z.haken[x.id] || w.A.some(a => a.nr === d && a.art === x.art)); };
      const fest = g ? g.e.filter(x => mo + x.tag < heute || getan(x)).map(x => ({ ...x, bleibt: true })) : []; // auch heute schon Erledigtes
      E = [...fest, ...e.filter(x => mo + x.tag >= Math.max(heute, startNr) && !fest.some(y => y.id === x.id))];
    }
    E.forEach(x => x.nr = lage({ mo }, x));
    P.wochen.push({ mo, fest: i === i0, phase: zy.phase, erholung: !!zy.erholung, auftakt, vor: !!zy.vor, zy: zy.z, pos: zy.pos, typ, q: o.q, gekuerzt: fk < .995, soll, sig, e: E });
    if (last) { letzte = ziel * zy.f * fk; frisch = false; }
  }
  // Kurzfristige Regeln für die nächsten Tage
  const zu = (x, grund) => { x.typ = x.art === 'schwimmen' ? 'technik' : 'locker'; x.intensiv = false; x.hart = 0; x.grund = grund; }, kuerze = (x, f) => { const m = Math.max(5, ab5(x.min * f)); if (x.km) x.km = x.art === 'rad' ? m / 60 * w.kmh : r1(x.km * f); x.min = m; }, streng = x => x.intensiv || x.typ === 'test';
  const kuenftig = P.wochen.slice(i0).flatMap(x => x.e).filter(x => x.nr >= heute && x.art !== 'rennen' && !x.bleibt).sort((a, b) => a.nr - b.nr);
  for (const x of kuenftig) {
    if (inPause(x.nr)) { x.pause = true; continue; }
    if (halb(x.nr)) { kuerze(x, .5); if (streng(x)) zu(x, ''); x.grund = 'Nach der Pause startest du eine Woche mit halbem Umfang.'; }
    else if (w.ampel === 'rot' && x.nr < heute + 7) { kuerze(x, .7); if (streng(x)) zu(x, `Deine Form steht auf ${w.form} (rot), darum 30 % weniger und nichts Intensives.`); else x.grund = `Deine Form steht auf ${w.form} (rot), darum 30 % weniger Umfang.`; }
    if (Z.muede === heute && x.nr === heute) { if (streng(x)) zu(x, ''); x.grund = 'Du hast heute schlechten Schlaf oder einen hohen Ruhepuls gemeldet. Darum nur locker, kürzen oder ganz weglassen ist auch in Ordnung.'; }
  }
  P.muede = Z.muede === heute;
  if (w.ampel === 'gelb') { let k = 0; for (const x of kuenftig) if (x.intensiv && x.nr < heute + 7 && ++k > 1) zu(x, `Deine Form steht auf ${w.form} (gelb), darum bleibt es bei einer harten Einheit in 7 Tagen.`); }
  if (w.starkBis != null) for (const x of kuenftig) if (x.intensiv && x.nr < w.starkBis) { zu(x, 'Dein letzter Lauf gehört zu den stärksten 7 % aus der Soundwave, darum folgt erst nach 48 Stunden wieder etwas Hartes.'); P.pause48 = true; }
  if (w.ausreisser >= 3) { const x = kuenftig.find(x => x.intensiv && !x.pause); if (x) zu(x, `${w.ausreisser} Läufe in 14 Tagen hatten einen zu hohen Puls fürs Tempo. Dahinter können Müdigkeit, Hitze oder ein Infekt stecken.`); }
  P.wochen.slice(i0).forEach(x => abgleich(x.e, w.A, Z, benutzt));
  P.gruende = gruende(P); return P;
}

const zyklusText = x => x.zy == null ? PHASEN[x.phase] : x.vor ? 'Nur locker' : x.phase === 'taper' ? (x.pos ? 'Rennwoche' : 'Tapering') : `Zyklus ${x.zy}${x.erholung ? ', Entlastung' : ''}`;
const umfangText = x => { const Z = ZYKLEN[x.zy - 1]; return `Laufen ${komma(r1((Z.lang + Z.koppel) * x.q))} km, Rad ${hms(r5(Z.rad * x.q) * 60)}, Schwimmen ${komma(r1(Z.schwimmen * x.q))} km`; };

// Die drei Werte, die den Plan gerade am stärksten beeinflussen: greifende Regeln zuerst
function gruende(P) {
  const { w, V } = P, g = [], add = (r, wert, satz) => g.push({ r, wert, satz }), x = P.wochen[P.i0];
  if (P.krank) add(100, 'Pause', 'Du hast dich krank gemeldet. Danach geht es eine Woche mit halbem Umfang weiter.');
  if (V.schicht == null) add(99, 'Schicht fehlt', 'Trag unter Vorgaben ein, welche Schicht du heute hast. Bis dahin ist der Rhythmus nur angenommen.');
  if (w.ampel === 'rot') add(95, `Form ${w.form}, rot`, '30 % weniger Umfang in den nächsten 7 Tagen und nichts Hartes.');
  if (w.ampel === 'gelb') add(68, `Form ${w.form}, gelb`, 'Umfang wie geplant, aber höchstens eine harte Einheit in 7 Tagen.');
  if (w.ausreisser >= 3) add(88, `${w.ausreisser} Ausreißer`, 'Zu hoher Puls fürs Tempo in den letzten 14 Tagen, die nächste harte Einheit wird locker.');
  if (P.pause48) add(82, 'Soundwave', 'Nach einem deiner stärksten Läufe folgt 48 Stunden nichts Hartes.');
  if (x?.gekuerzt) add(86, 'Nach der Lücke', 'Eine ganze Woche fiel aus. Es geht mit den Werten der letzten geschafften Woche weiter.');
  if (x?.typ) add(80, `Wochentyp ${x.typ}`, `Montag ist ${{ 1: 'Tagschicht', 2: 'Schlaftag', 3: 'Freier Tag 2', 4: 'vor der Nachtschicht', 5: 'Freier Tag 1' }[x.typ]}. Das legt fest, was wann dran ist.`);
  if (x?.zy) add(78, `${zyklusText(x)}, ${Math.round(x.q * 100)} %`, umfangText(x) + (x.vor ? '. Alles locker.' : '.'));
  const T = P.wochen.flatMap(x => x.e).filter(y => (y.typ === 'test' || y.typ === 'probe') && y.nr >= P.heute && !y.fertig && !y.pause).sort((a, b) => a.nr - b.nr)[0]; if (T) add(60, TITEL[T.art + '-' + T.typ], `Als nächster Test am ${kurz(T.nr)}.`);
  if (w.ampel === 'grün') add(50, `Form ${w.form}, grün`, 'Du bist ausgeruht genug, das Training läuft wie geplant.');
  return g.sort((a, b) => b.r - a.r).slice(0, 3);
}

const KRAFT = {
  gym: [['Kniebeugen', 4, '5'], ['Rumänisches Kreuzheben', 3, '6'], ['Rudern mit Lang- oder Kurzhantel', 3, '8'], ['Schulterdrücken mit Kurzhanteln', 3, '8'], ['Kettlebell Swings', 3, '15'], ['Wadenheben einbeinig', 3, '12 pro Bein']],
  cali: [['Klimmzüge', 4, 'sauber'], ['Liegestütze', 4, '10 bis 15'], ['Dips', 3, '8 bis 12'], ['Australian Pull-ups', 3, '12'], ['Step-ups oder einbeinige Kniebeugen zum Kasten, leicht', 3, '8 pro Bein'], ['Hanging Knee Raises und Plank', 3, 'Runden']]
};
// Alles, was die Detailkarte zeigt
function details(x, P, wo) {
  const { w } = P, m = x.min, z = wo.zy || 1, d = { aufbau: [], ziel: '', hinweise: [] }, k = x.art + '-' + x.typ, teil = (f, min = 5, max = 15) => klemm(ab5(m * f), Math.min(min, ab5(m / 3)), max), ein = teil(.2), aus = teil(.12, 5, 10), haupt = m - ein - aus, Zo = w.zonen, unter = Zo ? `, Puls unter ${Zo[2]}` : '', meter = x.km ? Math.round(x.km * 20) * 50 : 0;
  const reden = 'Gefühl 3 bis 4 von 10, du kannst dich unterhalten', lauf = reden + unter + `. Richtwert ${mmss(w.pace)}\u00a0/km, der Puls geht vor`, rad = reden + unter + (w.watt ? `, ${w.watt.locker[0]} bis ${w.watt.locker[1]} Watt` : ''), wasser = 'Locker, sauber vor schnell' + (w.tempoS ? `, etwa ${mmss(w.tempoS.locker[0])} bis ${mmss(w.tempoS.locker[1])} pro 100 m` : '');
  const s = SCHICHT[schichtAm(P.V, wo.mo + x.tag)], amTag = { T: 'An der Tagschicht ist sonst Ruhe', N: 'Vor der Nachtschicht passt Kurzes, und nur hier auch Hartes', S: 'Am Schlaftag gibt es höchstens eine lockere Einheit', F1: 'Freier Tag 1 gehört der langen Radfahrt oder einer mittleren', F2: 'Freier Tag 2 gehört dem langen Lauf oder lockeren Einheiten' }[s.k];
  d.warum = wo.typ ? `${amTag}. Der Umfang kommt aus ${wo.vor ? 'der lockeren Zeit vor Zyklus 1' : wo.phase === 'taper' ? 'dem Tapering' : `Zyklus ${z}`}: ${Math.round(wo.q * 100)} % vom Zielwert.` : 'Diese Einheit stammt aus deinem früheren Plan.';
  if (x.art === 'kraft') { const L = KRAFT[x.typ] || KRAFT.gym, taper = wo.phase === 'taper', satz = n => wo.erholung ? Math.max(1, Math.floor(n / 2)) : Math.max(1, n - (z >= 4 ? 1 : 0));
    d.aufbau = L.filter(l => !(taper && /Step|Knie|Waden/.test(l[0]) && !/Hanging/.test(l[0]))).map(([n, a, b]) => /Runden/.test(b) ? `${n}: je ${satz(a)} ${satz(a) === 1 ? 'Runde' : 'Runden'}` : /sauber/.test(b) ? `${n}: ${satz(a)} Sätze, sauber` : `${n}: ${satz(a)} mal ${b}`); d.ziel = 'Bei jedem Satz bleiben 1 bis 3 saubere Wiederholungen übrig' + (z === 1 ? '. Im ersten Zyklus bewusst leichter starten' : '');
    d.hinweise.push(taper ? 'Nur leicht, keine schweren Beine.' : wo.erholung ? 'Entlastung: halb so viele Sätze, kein neues Gewicht.' : x.typ === 'gym' ? 'Alle Sätze sauber geschafft? Dann beim nächsten Mal 2,5 kg mehr, bei Kurzhanteln die nächste Stufe.' : 'Erst mehr Wiederholungen, dann eine schwerere Variante.'); }
  else switch (k) {
    case 'lauf-lang': d.aufbau = [`${ein} min sehr locker einlaufen`, `${haupt} min ruhig und gleichmäßig, Gehpausen sind erlaubt`, `${aus} min austrudeln`]; d.ziel = lauf; if (m >= 90) d.hinweise.push('Nimm Wasser und etwas Kohlenhydrate mit.'); break;
    case 'lauf-koppel': d.aufbau = ['Direkt nach dem Rad umziehen und loslaufen', `${komma(x.km ?? 0)} km locker, die ersten Minuten bewusst ruhig`]; d.ziel = lauf; break;
    case 'rad-lang': case 'rad-langziel': { const n = z === 6 ? 2 : 3, l = z === 8 ? 25 : 20; d.aufbau = k === 'rad-lang' ? [`${ein} min einfahren`, `${haupt} min gleichmäßig locker, regelmäßig trinken`, `${aus} min ausfahren`] : ['20 min locker einfahren', `${n} mal ${l} min im Renntempo, dazwischen 10 min locker`, 'Den Rest locker, die letzten 10 min ausrollen']; d.ziel = rad + (k === 'rad-lang' ? '' : `. Renntempo: ${w.watt ? `${w.watt.renn[0]} bis ${w.watt.renn[1]} Watt` : 'Gefühl 5 von 10'}, weiter unter der Pulsgrenze`);
      if (z >= 4) d.hinweise.push('Üb die Verpflegung wie im Wettkampf: etwa 60 g Kohlenhydrate pro Stunde.'); break; }
    case 'rad-locker': case 'rad-mittel': d.aufbau = [`${ein} min einfahren`, `${haupt} min locker, 85 bis 95 Umdrehungen pro Minute`, `${aus} min ausfahren`]; d.ziel = rad; if (s.k === 'S') d.hinweise.push('Schlaf geht vor. Bist du sehr müde, kürz die Einheit oder lass sie weg.'); break;
    case 'rad-intervall': { const h = x.hart || 6, l = h < 9 ? 1 : h < 14 ? 2 : 3, n = Math.max(3, Math.floor(h / l)); d.aufbau = [`${teil(.25)} min einfahren, am Ende 3 mal 10 s schnell treten`, `${n} mal ${l} min schnell, dazwischen je ${l} min ganz locker`, 'Den Rest locker ausfahren']; d.ziel = `Gefühl 8 von 10 in den schnellen Minuten${Zo ? `, Puls bis Zone 4 (${Zo[3]} bis ${Zo[4]})` : ''}. Bei kurzen Stücken steigt er mit Verzögerung`; if (wo.erholung) d.hinweise.push('Entlastung: Heute kürzer und nicht ganz so hart.'); break; }
    case 'rad-test': d.aufbau = [`${m - 30} min einfahren, dann die Aufzeichnung beenden`, 'Neue Aufzeichnung: 20 min gleichmäßig so kräftig, wie du sie gerade durchhältst', 'Aufzeichnung beenden und 10 min ausfahren']; d.ziel = 'Gefühl 8 von 10, am Ende 9'; d.warum = 'Der Test misst deine Schwelle auf dem Rad, etwa alle sechs Wochen neu. Daraus kommen deine Wattbereiche.'; d.hinweise.push('Nimm 95 % deiner Ø-Watt aus den 20 Minuten und trag sie unter Vorgaben als FTP ein.', 'Bei Infekt, Schmerzen oder großer Müdigkeit verschieb den Test.'); break;
    case 'schwimmen-technik': case 'schwimmen-locker': case 'schwimmen-kurz': case 'schwimmen-ausdauer':
      if (x.typ === 'technik') { const u = meter >= 1200 ? 6 : meter >= 900 ? 5 : 4, kr = meter >= 1000 ? 300 : 200, re = meter - 200 - 2 * u * 50 - kr; d.aufbau = ['200 m locker einschwimmen', `Schwerpunkt 1, zum Beispiel Wasserlage: ${u} mal 50 m Abschlagschwimmen`, ...(meter >= 700 ? [`Schwerpunkt 2, zum Beispiel Armzug: ${u} mal 50 m Kraul mit Faust`] : []), `${kr} m normal kraulen`, ...(re >= 100 ? [`${re} m locker, mit Pausen nach Bedarf`] : [])]; if (z <= 2 || z === 4) d.hinweise.push(z === 4 ? 'Jetzt ist ein guter Zeitpunkt für eine weitere Stunde mit Trainer und Videoanalyse.' : 'Buch im Januar oder Februar ein bis zwei Stunden mit Trainer und Videoanalyse.'); }
      else d.aufbau = ['200 m locker einschwimmen', `${Math.max(100, meter - 300)} m ruhig, in Stücken von 100 bis 400 m`, '100 m locker ausschwimmen']; d.ziel = wasser; if (s.k === 'S') d.hinweise.push('Schlaf geht vor. Bist du sehr müde, kürz die Einheit oder lass sie weg.'); break;
    case 'schwimmen-intervall': { const n = klemm(Math.floor((meter - 600) / 100), 4, wo.erholung ? 6 : 15), re = meter - 400 - n * 100; d.aufbau = ['200 m locker einschwimmen', '4 mal 50 m Technik, 10 bis 15 min in Ruhe', `${n} mal 100 m zügig, dazwischen 20 s Pause`, ...(re >= 100 ? [`${re} m locker ausschwimmen`] : [])]; d.ziel = 'Gefühl 7 bis 8 von 10' + (w.tempoS ? `, etwa ${mmss(w.tempoS.intervall[0])} bis ${mmss(w.tempoS.intervall[1])} pro 100 m` : ''); d.hinweise.push('Wird die Technik unsauber, mach längere Pausen.'); break; }
    case 'schwimmen-test': d.aufbau = ['200 m locker einschwimmen, dann 4 mal 50 m Technik', 'Neue Aufzeichnung: 400 m gleichmäßig in einem Tempo, das du bis zum Schluss halten kannst', 'Aufzeichnung beenden, den Rest locker ausschwimmen']; d.ziel = 'Jede Bahn gleich schnell'; d.warum = 'Einmal pro Zyklus zeigen dir 400 m, ob Tempo und Technik besser werden.'; d.hinweise.push('Notier Zeit und Armzüge pro Bahn. Trägst du von Hand ein, dann nur die 400 m.'); break;
    case 'schwimmen-meile': d.aufbau = ['Ganz ruhig beginnen', '2 km am Stück, gleichmäßig', 'Kurz am Rand durchatmen ist erlaubt, wenn du es brauchst']; d.ziel = wasser; d.warum = 'Dein Meilenstein: Wer 2 km am Stück schafft, schafft auch die 1,9 km im Wettkampf.'; break;
    case 'schwimmen-frei': d.aufbau = ['Ruhig ins Wasser, an Kälte und Neopren gewöhnen', `Etwa ${komma(meter, 0)} m locker, alle 6 bis 8 Züge zur Boje schauen`, 'Locker zurück ans Ufer']; d.ziel = 'Gefühl 4 von 10'; d.warum = 'Ab Zyklus 6 geht es ins Freiwasser, damit dir Neopren und Orientierung im Wettkampf vertraut sind.'; d.hinweise.push('Nur, wenn das Wasser warm genug ist, und nie allein. Sonst schwimm dieselbe Strecke im Becken.'); break;
    case 'rennen-probe': d.aufbau = ['1,5 km Schwimmen', '40 km Rad', '10 km Laufen']; d.ziel = 'Kontrolliert durchkommen, nicht auf Zeit'; d.warum = 'Eine Kurzdistanz testet Material, Verpflegung und Tempo wie im August. Sie ersetzt lange Fahrt, langen Lauf und Kraft dieser Woche.'; d.hinweise.push('Such dir einen Wettkampf in der Nähe und verschieb die Einheit auf den echten Termin. Findest du keinen, mach die Strecken allein in ruhigem Tempo.', 'Danach zwei bis drei Tage nur locker oder Pause.'); break;
    case 'rennen-rennen': { const dienst = [-2, -1, 0].map(t => [t, SCHICHT[schichtAm(P.V, x.nr + t)]]).filter(y => y[1].k[0] !== 'F'); d.aufbau = [`${komma(ZIEL.km.schwimmen)} km Schwimmen in der Elbe, Rolling Start`, `${ZIEL.km.rad} km Rad, schnell und leicht wellig`, `${komma(ZIEL.km.lauf)} km Laufen, flach an Elbe und Adler`]; d.ziel = `Gut ankommen. ${w.watt ? `Rad ${w.watt.renn[0]} bis ${w.watt.renn[1]} Watt, ` : ''}beim Laufen vorne ruhig`; d.warum = 'Darauf läuft der ganze Plan zu.'; if (P.V.schicht != null && dienst.length) d.hinweise.push(`Nach deinem Rhythmus hast du Dienst: ${dienst.map(([t, y]) => `${TAGLANG[vonNr(x.nr + t).w]} ${y.name}`).join(', ')}. Dafür brauchst du Urlaub oder einen Tausch.`); d.hinweise.push('Der Termin ist noch nicht offiziell bestätigt.'); break; }
    default: d.aufbau = [`${ein} min ganz locker beginnen`, `${haupt} min gleichmäßig locker`, `${aus} min ausklingen lassen`]; d.ziel = x.art === 'lauf' ? lauf : x.art === 'rad' ? rad : wasser;
  }
  if (x.grund) d.warum = x.grund;
  if (s.k === 'N' && x.art !== 'rennen') d.hinweise.push('Sei bis zum frühen Nachmittag fertig und leg dich vor dem Dienst noch hin.');
  return d;
}
