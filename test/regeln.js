// Prüft die Planregeln aus 6.4 bis 6.7 über alle Wochen. node test/regeln.js [Datei.html]
const { chromium } = require('playwright'), path = require('path');
(async () => {
  const b = await chromium.launch(), p = await (await b.newContext({ timezoneId: 'Europe/Berlin' })).newPage(); p.on('pageerror', e => { console.log('FEHLER', e.stack); process.exitCode = 1; });
  await p.clock.setFixedTime(new Date('2026-12-25T10:00:00+01:00')); // festes Datum, damit das Ergebnis nicht vom Tag abhängt
  await p.goto('file://' + path.resolve(process.argv[2] || 'index.html')); await p.waitForTimeout(400);
  const R = await p.evaluate(() => {
    const fehler = [], zusatz = []; let faelle = 0, wochen = 0, einheiten = 0;
    const leer = () => ({ haken: {}, verschoben: {}, krank: null, start: null, wochen: [] }), basis = { ...VORGABEN };
    const packe = P => P.wochen.map(w => ({ ...w, e: w.e.map(x => ({ ...x })) }));
    function pruefe(name, akt, heute, V, Z = leer(), x = {}) {
      faelle++; if (Z.neu) akt = akt.filter(a => isoNr(a.d) >= Z.neu); const W = rechne(akt, heute), P = plane(akt, heute, W, V, Z), F = s => fehler.push(name + ': ' + s), M = V.std * 60, w = P.w;
      if (P.vorbei) return P; const L = P.wochen, n = L.length, ende = L.at(-1).e.find(e => e.art === 'rennen');
      if (!ende || ende.nr !== isoNr(ZIEL.datum) || Math.max(...L.flatMap(w => w.e.map(e => e.nr))) !== ende.nr) F('endet nicht am Wettkampftag');
      let last = null, maxLang = null, maxRad = null, maxZeit = 0, nrs = new Map(), vorige = null;
      L.forEach((wo, i) => {
        wochen++; const e = wo.e.filter(x => x.art !== 'rennen'); einheiten += e.length; const voll = !wo.auftakt && i !== P.i0, t = 'Woche ' + i + ' ' + wo.phase, sum = summe(e, x => x.min), bis = n - 1 - i;
        if (wo.phase !== (bis < 2 ? 'taper' : bis < 6 ? 'spezifisch' : bis < 14 ? 'aufbau' : 'grundlage')) F(t + ' falsche Phase');
        if (sum > M) F(t + ` ${sum} über Höchststunden ${M}`); if (wo.soll > M) F(t + ' Soll über Höchststunden');
        if (e.some(x => !(x.min >= 5) || x.min % 5 || (x.art !== 'kraft' && !(x.km > 0)))) F(t + ' unsaubere Einheit');
        const lz = wo.phase !== 'taper' && !wo.erholung;
        if (wo.phase === 'taper' && last) { const f = bis ? .6 : .4; if (wo.soll > last * f + .01 || wo.soll < last * f - 12) F(t + ` Tapering ${wo.soll} statt ${last * f}`); }
        else if (wo.erholung && last) { if (wo.soll > last * .65 + .01 || wo.soll < last * .65 - 12) F(t + ` Erholung ${wo.soll} statt ${last * .65}`); }
        else if (last && wo.soll > last * 1.08 + .01) F(t + ` Anstieg ${last} auf ${wo.soll}`);
        if (!last && wo.soll > P.anfang + .01) F(t + ' Start über Startwert');
        if (lz) last = wo.soll;
        if (voll) {
          const z = a => e.filter(x => x.art === a).length + (bis ? 0 : 1);
          if (z('schwimmen') < 2 || z('schwimmen') > 3) F(t + ' Schwimmen ' + z('schwimmen')); if (z('rad') < 2 || z('rad') > 3) F(t + ' Rad ' + z('rad')); if (z('lauf') !== 3 && !(z('lauf') === 2 && i < 5 && wo.phase === 'grundlage')) F(t + ' Laufen ' + z('lauf'));
          const k = e.filter(x => x.art === 'kraft'); if (k.length > 1 || k.some(x => x.min > 30)) F(t + ' Kraft'); if (wo.phase !== 'taper' && k.length !== +P.dabei.kraft) F(t + ' Kraft fehlt'); if (!P.dabei.s3 && z('schwimmen') > 2 && bis) F(t + ' dritte Schwimmeinheit'); if (!P.dabei.b3 && z('rad') > 2 && bis) F(t + ' dritte Radeinheit');
        }
        const tage = new Set(wo.e.map(x => x.nr)); if (tage.size > V.tage) F(t + ' zu viele Trainingstage ' + tage.size); if (e.some(x => x.tag === V.ruhe) && !(bis === 0)) F(t + ' Ruhetag belegt');
        const bl = e.find(x => x.slot === 'bl'), ll = e.find(x => x.slot === 'll'); if (bl && bl.tag !== V.rad) F(t + ' lange Radeinheit am falschen Tag'); if (ll && ll.tag !== V.lauf) F(t + ' langer Lauf am falschen Tag');
        for (const d of tage) if (wo.e.filter(x => x.nr === d).length > 2) F(t + ' mehr als 2 Einheiten an einem Tag'); 
        const h = wo.e.filter(x => x.intensiv); if (h.length > 2) F(t + ' intensiv ' + h.length); h.forEach(x => nrs.set(x.nr, (nrs.get(x.nr) || 0) + 1));
        if (summe(e, x => x.hart) > sum * .2 + .01 && voll) F(t + ` hart ${summe(e, x => x.hart)} von ${sum}`); if (e.some(x => x.hart && !x.intensiv)) F(t + ' harte Minuten ohne Kennzeichen'); if (wo.erholung && h.length) F(t + ' intensiv in Erholung');
        if (ll) { if (ll.km > (V.weit ?? VORGABEN.weit) + .01) F(t + ' langer Lauf über dem Ziel ' + ll.km); if (maxLang == null) { if (ll.km > w.langStart + .01) F(t + ' erster langer Lauf zu lang'); } else if (ll.km > maxLang + 1.51) F(t + ` langer Lauf ${maxLang} auf ${ll.km}`); maxLang = Math.max(maxLang ?? 0, ll.km); }
        if (bl) { if (bl.km > 90) F(t + ' Rad über 90 km'); maxRad = Math.max(maxRad ?? 0, bl.km); }
        if (voll && !wo.erholung && wo.phase !== 'taper' && i >= 5) { const kp = e.some(x => x.typ === 'koppel'); if (kp !== (bis % 2 === 0) && V.tage > 4 && !e.some(x => x.typ === 'test')) F(t + ' Koppellauf nicht im Wechsel'); }
        for (const k of e.filter(x => x.typ === 'koppel')) if (!e.some(x => x.art === 'rad' && x.tag === k.tag)) F(t + ' Koppellauf ohne Rad'); if (bl && bl.min > 180) F(t + ' Rad über 3 h'); if (bl) maxZeit = Math.max(maxZeit, bl.min);
        const frei = e.filter(x => x.typ === 'frei').length; if (frei && wo.mo < tagnr(2027, 5, 1)) F(t + ' Freiwasser vor Juni'); if (frei && vorige) F(t + ' Freiwasser in zwei Wochen hintereinander'); vorige = frei;
      });
      const hart = [...nrs.keys()].sort((a, b) => a - b); if ([...nrs.values()].some(x => x > 1)) F('zwei intensive Einheiten an einem Tag'); hart.forEach((d, i) => { if (i && d - hart[i - 1] < 2) F('intensiv an Folgetagen'); });
      for (let i = 0; i + 4 <= n - 2; i++) if (!L.slice(i, i + 4).some(w => w.erholung || w.auftakt)) F('4 Wochen ohne Erholung ab ' + i);
      if (V.std >= 10 && n > 24 && !x.kurz && maxZeit < (V.std < 12 ? 120 : 175)) F(`lange Radeinheit nur ${maxZeit} min bei ${V.std} h`); // unter 12 Stunden geht der lange Lauf vor
      P.maxRad = maxRad; P.maxLang = maxLang; return P;
    }
    const echt = quelle.akt, D0 = HEUTE, nurLauf = echt.filter(a => a.art === 'lauf');
    // Raster: Stunden, Tage, Tagewahl und Startzeitpunkt
    for (const std of [4, 5, 6, 8, 10, 14, 20]) for (const tage of [4, 5, 6]) for (const [rad, lauf, ruhe] of [[5, 6, 0], [6, 5, 0], [2, 6, 4], [5, 0, 2], [0, 3, 6]]) for (const plus of [0, 1, 3, 10, 80, 150, 200, 215, 224, 230, 232]) pruefe(`${std}h ${tage}T ${rad}${lauf}${ruhe} +${plus}`, echt, D0 + plus, { std, tage, rad, lauf, ruhe }, leer(), { kurz: plus > 40 });
    // Testfälle aus Teil 8
    const iso = nr => { const d = vonNr(nr); return `${d.j}-${String(d.m + 1).padStart(2, '0')}-${String(d.t).padStart(2, '0')}T17:00`; };
    const wucht = k => [...echt.filter(a => isoNr(a.d) < D0 - 8), ...[7, 6, 5, 4, 3, 2, 1].map(i => ({ d: iso(D0 - i), art: 'lauf', km: k, s: k * 440, hr: 160, mx: 190, p: 440 }))];
    const rot = pruefe('Form rot', wucht(24), D0, basis), plan0 = pruefe('Normal', echt, D0, basis), km = [2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 14, 16].find(k => { const f = planWerte(wucht(k), D0, rechne(wucht(k), D0)).form; return f >= 25 && f < 50; }), gelb = pruefe('Form gelb', wucht(km), D0, basis);
    const in7 = P => P.wochen.flatMap(w => w.e).filter(x => x.nr >= D0 && x.nr < D0 + 7);
    if (rot.ampel !== 'rot') fehler.push('Fall rot ist nicht rot: ' + rot.w.form); if (in7(rot).some(x => x.intensiv)) fehler.push('rot: Intensives in 7 Tagen');
    zusatz.push(`Form rot (${rot.w.form}): 7 Tage ${summe(in7(rot), x => x.min)} min, erste Einheit: ${in7(rot)[0].grund}`);
    if (gelb.ampel !== 'gelb') fehler.push('Fall gelb ist nicht gelb: ' + gelb.w.form); if (in7(gelb).filter(x => x.intensiv).length > 1) fehler.push('gelb: mehr als eine intensive');
    const ohne = pruefe('Ohne Rad und Schwimmen', nurLauf, D0, basis); zusatz.push('Ohne Rad und Schwimmen: ' + ohne.w.annahmen.slice(0, 2).join(' ') + ' Prognose Rad ' + ohne.w.prognose.rad + ', Schwimmen ' + ohne.w.prognose.schwimmen);
    const vier = pruefe('4 Stunden', echt, D0, { ...basis, std: 4 }); zusatz.push(`4 Stunden: stärkste Woche ${Math.max(...vier.wochen.map(w => w.soll))} min, weggefallen: ${vier.weg.join(', ')}, längste Radeinheit ${vier.maxRad.toFixed(0)} km, längster Lauf ${vier.maxLang.toFixed(1)} km`);
    pruefe('Ohne alles', [], D0, basis); pruefe('Ohne Puls', echt.map(a => ({ ...a, hr: null, mx: null })), D0, basis);
    // Rot in einer Aufbauwoche: 30 % weniger und Umwandlung
    const spaet = tagnr(2027, 4, 17), viel = (tage, k) => [...echt, ...Array.from({ length: 40 }, (_, i) => ({ d: iso(spaet - 20 - 2 * i), art: 'lauf', km: 8, s: 3500, hr: 158, mx: 185, p: 437 })), ...tage.map(i => ({ d: iso(spaet - i), art: 'lauf', km: k, s: k * 440, hr: 160, mx: 190, p: 440 }))];
    const a1 = pruefe('Mai normal', viel([], 0), spaet, basis), a2 = pruefe('Mai rot', viel([1, 2, 3, 4, 5, 6, 7], 24), spaet, basis), sieben = P => P.wochen.flatMap(w => w.e).filter(x => x.nr >= spaet && x.nr < spaet + 7);
    if (a2.ampel !== 'rot' || !sieben(a1).some(x => x.intensiv) || sieben(a2).some(x => x.intensiv)) fehler.push('Mai rot greift nicht ' + a2.w.form);
    if (summe(sieben(a2), x => x.min) > .7 * a2.wochen[0].soll + .01) fehler.push('rot: nicht 30 % weniger');
    // Einzelregeln: Ausreißer, Puls, Fitness, 48 Stunden
    const W = rechne(viel([], 0), spaet), mit = f => { const X = { ...W }; f(X); return plane(viel([], 0), spaet, X, basis, leer()); }, ersteHart = P => P.wochen.flatMap(w => w.e).filter(x => x.intensiv && x.nr >= spaet).sort((a, b) => a.nr - b.nr)[0]?.nr;
    const n0 = ersteHart(mit(() => { })), n3 = ersteHart(mit(X => X.galaxie = { ...X.galaxie, G: [1, 2, 3].map(i => ({ aus: true, nr: spaet - i })) })); if (!(n3 > n0)) fehler.push('Ausreißerregel greift nicht');
    const n48 = ersteHart(mit(X => X.welle = { ...X.welle, stark: new Set([{ nr: n0 - 1 }]) })); if (!(n48 >= n0 + 1)) fehler.push('48-Stunden-Regel greift nicht');
    const hoch = mit(X => X.puls = { m: montagVon(spaet), schnitt: 166, davor: 160 }), fit = mit(X => X.dna = { ...X.dna, delta: -2 }), nor = mit(X => { X.dna = { ...X.dna, delta: 1 }; });
    if (!(hoch.gehalten === 'puls' && hoch.wochen[1].soll <= hoch.wochen[0].soll && nor.wochen[1].soll > nor.wochen[0].soll)) fehler.push('Pulsregel ' + hoch.gehalten + ' ' + hoch.wochen.slice(0, 3).map(w => w.soll)); if (!(fit.gehalten === 'fitness' && fit.wochen[1].soll <= fit.wochen[0].soll && fit.wochen[2].soll >= fit.wochen[1].soll)) fehler.push('Fitnessregel');
    // Woche für Woche weiterleben: Vergangenes bleibt stehen, Krankheit, Untererfüllung
    const Z = leer(); let P = pruefe('Verlauf 0', echt, D0, basis, Z), stand = null;
    for (let t = 0; t <= 236; t++) { P = plane(echt, D0 + t, rechne(echt, D0 + t), basis, Z); if (P.vorbei) break; Z.start = P.startNr; const v = JSON.stringify(P.wochen.slice(0, P.i0).map(w => [w.mo, w.soll, w.e.map(e => [e.id, e.tag, e.min, e.typ])])); if (stand && !v.startsWith(stand.slice(0, -1))) { fehler.push('Vergangenheit ändert sich an Tag ' + t); break; } stand = v; Z.wochen = packe(P); if (P.rennNr - P.heute < 0) break; }
    zusatz.push('Verlauf bis zum Wettkampf: ' + (P.vorbei ? 'nach dem 15. August „Geschafft“' : 'läuft'));
    for (const [von, bisT] of [[21, 26], [22, null], [40, 47]]) { const Zk = leer(); Zk.start = null; let Q = plane(echt, D0, rechne(echt, D0), basis, Zk); Zk.start = Q.startNr; Zk.wochen = packe(Q); Zk.krank = { von: D0 + von, bis: bisT && D0 + bisT }; const h = D0 + (bisT || von + 1), W2 = rechne(echt, h);
      for (let t = 7; t <= h - D0; t += 7) { Q = plane(echt, D0 + t, rechne(echt, D0 + t), basis, { ...Zk, krank: null }); Zk.wochen = packe(Q); }
      Q = plane(echt, h, W2, basis, Zk); const E = Q.wochen.flatMap(w => w.e).filter(x => x.nr >= h); if (bisT) { const s = E.filter(x => x.nr < h + 7); if (s.some(x => x.intensiv) || !s.length || summe(s, x => x.min) > .6 * Math.max(...Q.wochen.slice(Q.i0, Q.i0 + 2).map(w => w.soll))) fehler.push('Krank: Wiedereinstieg ' + summe(s, x => x.min) + ' von ' + Q.wochen[Q.i0].soll); } else if (!E.some(x => x.pause)) fehler.push('Krank: keine Pause'); }
    // Neue Trainings dürfen weder Startwert noch Wochentage nachträglich ändern
    { const Ze = leer(), A = plane(echt, D0, rechne(echt, D0), basis, Ze); Ze.start = A.startNr; Ze.wochen = packe(A); const bild = P => JSON.stringify([P.anfang, P.wochen.slice(0, 3).map(w => w.e.map(e => e.id + e.tag).sort())]);
      for (const [art, km] of [['schwimmen', 1.5], ['rad', 20], ['lauf', 4.5], ['kraft', null]]) { const mehr = [...echt, { d: iso(D0), art, km, s: 2700, hr: 140, mx: null, ...(art === 'lauf' ? { p: 600 } : {}), q: 'h' }], B = plane(mehr, D0, rechne(mehr, D0), basis, Ze); if (bild(A) !== bild(B)) fehler.push('Eintrag ' + art + ' verändert den Plan: ' + bild(A) + ' ' + bild(B)); } }
    // Neustart morgen, übermorgen, nächste Woche: Vorher liegt nichts, am Starttag und danach bleibt der Plan gleich
    for (const v of [1, 2, 3, 7, 10, 28]) { const Zn = { ...leer(), neu: D0 + v }, A = pruefe('Neustart +' + v, echt, D0, basis, Zn), F = s => fehler.push('Neustart +' + v + ': ' + s), nr = P => P.wochen.flatMap(w => w.e).map(e => e.id + '@' + e.nr + '/' + e.min).sort().join();
      if (A.startNr !== D0 + v || A.wochen.flatMap(w => w.e).some(e => e.nr < D0 + v)) F('Einheit vor dem Start');
      Zn.start = A.startNr; Zn.wochen = packe(A); const B = pruefe('Neustart Tag 1 +' + v, echt, D0 + v, basis, Zn); if (B.startNr !== D0 + v) F('Starttag verschoben'); if (B.wochen.length !== A.wochen.length || A.ampel === B.ampel && B.wochen[0].e.length !== A.wochen[0].e.length) F('Plan ändert sich am Starttag'); }
    // Leistungsstand: lockeres Laufen darf ihn nicht senken, Tests in beide Richtungen, schnellere Läufe und mehr Tempo bei gleichem Puls heben ihn
    { const st = D0 + 1, lauf = (t, km, p, hr) => ({ d: iso(st + t), art: 'lauf', km, s: km * p, hr, mx: 188, p, q: 'h' }), wert = (N, t, tests = []) => planWerte([...echt, ...N], st + t, rechne([...echt, ...N], st + t), st, tests.map(x => st + x)), w0 = wert([], 0), reihe = (n, p, hr) => Array.from({ length: n }, (_, i) => lauf(i * 2, 5, typeof p === 'function' ? p(i) : p, hr));
      const F = s => fehler.push('Leistung: ' + s), lock = Math.round(w0.tempo.locker[0]) + 20, hp = Math.round(w0.maxPuls * .74), voll = Math.round(w0.maxPuls * .88), z3 = w0.zehn * .3 ** 1.06 / 3;
      for (const t of [30, 60, 100, 200]) { const w = wert(reihe(t / 2, lock, hp), t); if (Math.abs(w.zehn - w0.zehn) > 1 || Math.abs(w.pulsLocker - w0.pulsLocker) > 0) F(`locker nach ${t} Tagen ${w.zehn} statt ${w0.zehn}, Puls ${w.pulsLocker} statt ${w0.pulsLocker}`); }
      const ef = wert(reihe(50, i => i < 15 ? lock : lock * .96, hp), 100); if (!(ef.zehn < w0.zehn * .985 && ef.zehn >= w0.zehn / 1.05 - .01)) F('mehr Tempo bei gleichem Puls ' + ef.zehn / w0.zehn);
      const T = (f, hr) => wert([lauf(40, 3, z3 * f, hr)], 45, [40]); if (Math.abs(T(.95, voll).zehn / w0.zehn - .95) > .001) F('Test schneller'); if (Math.abs(T(1.06, voll).zehn / w0.zehn - 1.06) > .001) F('Test langsamer'); if (Math.abs(T(1.06, hp).zehn - w0.zehn) > .01) F('ruhiger Lauf am Testtag senkt den Stand');
      const eins = wert([lauf(10, 5, z3 * .97, voll)], 12); if (!(eins.zehn < w0.zehn && eins.zehn > w0.zehn * .95)) F('ein schneller Lauf ' + eins.zehn / w0.zehn);
      const n = plan0.wochen.map((w, i) => w.e.some(e => e.typ === 'test') ? i : -1).filter(i => i >= 0); if (n.length < 4 || n.some((x, i) => i && x - n[i - 1] !== 6)) F('Testläufe in Woche ' + n); zusatz.push('Testläufe: ' + plan0.wochen.flatMap(w => w.e).filter(e => e.typ === 'test').map(e => iso(e.nr).slice(0, 10) + ' ' + e.min + ' min').join(', ')); }
    // Langer Lauf: Wunschwert gilt vom ersten langen Lauf an, in normalen Wochen fällt er nicht darunter
    for (const lang of [5, 8, 10, 14, 18]) { const P = pruefe('Langer Lauf ab ' + lang, echt, D0, { ...basis, lang }, { ...leer(), geaendert: { lang: true } }), L = P.wochen.map(w => [w, w.e.find(x => x.slot === 'll')]).filter(x => x[1]); if (lang <= 14 && L[0][1].km !== lang) fehler.push(`Langer Lauf ab ${lang} beginnt bei ${L[0][1].km}`); if (lang <= 10) L.forEach(([w, x], i) => { if (w.phase !== 'taper' && !w.erholung && !w.e.some(e => e.typ === 'test') && x.km < lang) fehler.push(`Langer Lauf ab ${lang}: Woche ${i} nur ${x.km}`); }); }
    // Verschieben in die Nachbarwoche: bleibt genau einmal erhalten, auch wenn die Tage vergehen, und hakt am neuen Tag ab
    { const Zv = leer(), leb = (t, akt = echt) => { const P = plane(akt, D0 + t, rechne(akt, D0 + t), basis, Zv); Zv.start = P.startNr; Zv.wochen = packe(P); return P; }; let P = leb(0); const a = P.wochen[1].e.find(x => x.slot === 'l2'), b = P.wochen[2].e.find(x => x.slot === 's1'), leer1 = (w, art) => [1, 2, 3, 4, 5].map(k => w.mo + k).find(n => !w.e.some(x => x.art === art && x.nr === n)), ziel = leer1(P.wochen[2], 'lauf'), frueh = leer1(P.wochen[1], 'schwimmen');
      Zv.verschoben[a.id] = ziel - P.wochen[1].mo; Zv.verschoben[b.id] = frueh - P.wochen[2].mo; const akt = [...echt]; let warA = false, warB = false;
      for (let t = 0; t < 24; t++) { const h = D0 + t; if (h === ziel) akt.push({ d: iso(h), art: 'lauf', km: 2, s: 1000, hr: 150, mx: 170, p: 500 }); if (h === frueh) akt.push({ d: iso(h), art: 'schwimmen', km: 1, s: 1800, hr: 130, mx: 150 }); P = leb(t, akt); const E = P.wochen.flatMap(w => w.e), A = E.filter(x => x.id === a.id), B = E.filter(x => x.id === b.id);
        if (A.length !== 1 || A[0].nr !== ziel) fehler.push(`Verschoben nach hinten, Tag ${t}: ${A.map(x => x.nr - ziel)}`); if (B.length !== 1 || B[0].nr !== frueh) fehler.push(`Verschoben nach vorn, Tag ${t}: ${B.map(x => x.nr - frueh)}`); if (h >= ziel) warA = A[0]?.fertig; if (h >= frueh) warB = B[0]?.fertig;
        const ist = E.filter(x => x.ist).map(x => x.ist); if (new Set(ist).size !== ist.length) fehler.push('Aktivität doppelt abgehakt, Tag ' + t); }
      if (!warA || !warB) fehler.push('Verschobene Einheit nicht abgehakt ' + warA + warB); }
    // Neustart: Alte Werte wirken nirgends, die drei Tests kommen, rücken nach, bis sie gültig sind, und legen fest, was locker ist
    { const F = s => fehler.push('Einstufung: ' + s), neu = D0 + 1, leben = (tage, macht, alt = echt) => { const Zn = { ...leer(), neu }, akt = [...alt]; let P; const amp = {}; for (let t = 0; t <= tage; t++) { const h = D0 + t; P = pruefe('Leben Tag ' + t, akt, h, basis, Zn, { kurz: true }); Zn.start = P.startNr; Zn.wochen = packe(P); amp[P.ampel] = (amp[P.ampel] || 0) + 1; for (const x of P.wochen.flatMap(w => w.e).filter(x => x.nr === h)) for (const a of macht(x, t) || []) akt.push({ d: iso(h).slice(0, 11) + '1' + akt.length % 10 + ':0' + akt.length % 7, ...a }); } P = pruefe('Leben Ende', akt, D0 + tage + 1, basis, Zn, { kurz: true }); return { P, amp, akt }; };
      const norm = x => x.typ === 'test' ? (x.art === 'lauf' ? [{ art: 'lauf', km: 1.2, s: 600, hr: 145, mx: 150, p: 500 }, { art: 'lauf', km: 3, s: 1080, hr: 180, mx: 192, p: 360 }] : x.art === 'rad' ? [{ art: 'rad', km: 5, s: 900, hr: 120, mx: 130 }, { art: 'rad', km: 10, s: 1200, hr: 165, mx: 175 }] : [{ art: 'schwimmen', km: .3, s: 480, hr: null, mx: null }, { art: 'schwimmen', km: .4, s: 520, hr: null, mx: null }]) : x.art === 'rennen' ? null : [{ art: x.art, km: x.km, s: x.min * 60, hr: x.art === 'kraft' ? 110 : x.art === 'lauf' ? 146 : 132, mx: 160, ...(x.art === 'lauf' ? { p: Math.round(x.min * 60 / x.km) } : {}) }];
      const a = leben(27, norm), w = a.P.w, tests = P => P.wochen.flatMap(w => w.e).filter(x => x.typ === 'test');
      if (!w.stand || !w.eich.rad || !w.eich.schwimmen) F('nicht eingestuft ' + JSON.stringify([w.stand, w.eich])); else { const z = 1080 * (10 / 3) ** 1.06; if (Math.abs(w.zehn - z) > 1) F('10 km ' + w.zehn + ' statt ' + z); if (w.maxPuls !== 192 || w.pulsLocker < 146 || w.pulsLocker > 154) F('Puls ' + w.maxPuls + ' ' + w.pulsLocker); if (w.pulsRad !== 140) F('Rad ' + w.pulsRad); if (Math.abs(w.tempoS.locker[0] - 143) > .1) F('Schwimmen ' + w.tempoS.locker); }
      if (!tests(a.P).filter(x => x.vergangen !== false && x.nr < D0 + 28).every(x => x.fertig)) F('Test nicht abgehakt'); if (a.amp.rot) F('Ampel rot trotz Plan ' + JSON.stringify(a.amp));
      const b = leben(27, norm, []); if (JSON.stringify(b.P.wochen.map(w => w.e.map(e => [e.id, e.nr, e.min]))) !== JSON.stringify(a.P.wochen.map(w => w.e.map(e => [e.id, e.nr, e.min])))) F('alte Daten verändern den Plan');
      const c = leben(20, x => x.typ === 'test' ? null : norm(x)); for (const art of ['lauf', 'rad', 'schwimmen']) if (!tests(c.P).some(x => x.art === art && x.nr > D0 + 20 && x.nr < D0 + 36)) F('verpasster Test rückt nicht nach: ' + art); if (c.P.w.tempo) F('Tempo ohne Test');
      const T0 = pruefe('Einstufung Start', echt, D0, basis, { ...leer(), neu }), e = T0.wochen.flatMap(w => w.e), ll = e.find(x => x.slot === 'll'); if (ll.km !== 10) F('erster langer Lauf ' + ll.km); if (T0.w.stand || T0.w.maxPuls || T0.w.form != null) F('alte Werte im Plan');
      zusatz.push('Einstufung: ' + tests(T0).map(x => x.art + ' ' + iso(x.nr).slice(0, 10)).join(', ')); zusatz.push('Ampel in den ersten 4 Wochen nach Plan: ' + JSON.stringify(a.amp) + ', locker danach ' + w.tempo.locker.map(x => mmss(x)) + ' Puls ' + w.pulsLocker); }
    // Aufbau bis zum längsten Lauf: in kleinen Schritten, der längste genau einmal und mindestens 5 Wochen vor dem Wettkampf
    for (const weit of [VORGABEN.weit, 30, 38]) { const P = pruefe('Weit ' + weit, [], D0, { ...basis, weit }, { ...leer(), neu: D0 + 1 }), F = s => fehler.push('Weit: ' + s), L = P.wochen.map((w, i) => ({ i, w, x: w.e.find(e => e.slot === 'll') })).filter(l => l.x), g = L.reduce((a, l) => l.x.km > a.x.km ? l : a); if (g.x.km !== weit) F('nur ' + g.x.km); if (P.rennNr - g.x.nr < 35) F('zu spät'); if (weit > REGEL.langSpez && L.filter(l => l.x.km === g.x.km).length > 1) F('mehrfach am längsten'); if (L.some(l => l.w.phase === 'spezifisch' && l.x.km > REGEL.langSpez)) F('zu lang kurz vor dem Wettkampf');
      let max = 0; for (const l of L) { if (max && l.x.km > max + (max < 12 ? 1 : 1.5) + .01) F(`Sprung ${max} auf ${l.x.km}`); max = Math.max(max, l.x.km); }
      const kurz = P.wochen.filter(w => !w.auftakt && !w.erholung && w.phase !== 'taper').flatMap(w => w.e).filter(x => x.art === 'lauf' && x.slot !== 'll' && x.typ !== 'koppel').map(x => x.min); if (Math.min(...kurz) < 30) F('kurzer Lauf nur ' + Math.min(...kurz)); zusatz.push(`Längster Lauf ${g.x.km} km am ${iso(g.x.nr).slice(0, 10)}, lange Läufe: ${L.map(l => l.x.km).join(' ')}`);
      // Ausgelassene lange Läufe: Der nächste wächst nicht weiter
      const Za = { ...leer(), neu: D0 + 1 }, akt = []; let Q; for (let t = 0; t <= 37; t++) { const h = D0 + t; Q = plane(akt, h, rechne(akt, h), basis, Za); Za.start = Q.startNr; Za.wochen = packe(Q); for (const x of Q.wochen.flatMap(w => w.e).filter(x => x.nr === h && (x.slot !== 'll' || t < 10))) akt.push({ d: iso(h), art: x.art, km: x.km, s: x.min * 60, hr: 140, mx: 160, ...(x.art === 'lauf' ? { p: Math.round(x.min * 60 / x.km) } : {}) }); } const n = Q.wochen.slice(Q.i0).map(w => w.e.find(x => x.slot === 'll')).find(Boolean); if (!(n.km <= 12)) F('wächst trotz ausgelassener Läufe auf ' + n.km); }
    { const Zu = leer(); let Q; for (let t = 0; t <= 21; t++) { Q = plane(echt, D0 + t, rechne(echt, D0 + t), basis, Zu); Zu.start = Q.startNr; Zu.wochen = packe(Q); if (t < 17) Q.wochen[Q.i0].e.forEach((x, i) => { if (x.nr === D0 + t && i % 3 === 0) Zu.haken[x.id] = true; }); } zusatz.push(`Untererfüllung: ${Q.erfuellt ? Math.round(Q.erfuellt * 100) + ' % erkannt' : 'nicht erkannt'}, Woche danach ${Q.wochen[Q.i0].soll} min`); }
    return { faelle, wochen, einheiten, fehler: fehler.length, erste: [...new Map(fehler.map(f => [f.replace(/^[^:]*: /, '').replace(/\d+/g, '#'), f])).values()].slice(0, 25), zusatz };
  });
  console.log(R.faelle, 'Fälle,', R.wochen, 'Wochen,', R.einheiten, 'Einheiten geprüft,', R.fehler, 'Verstöße'); R.erste.forEach(x => console.log('  -', x)); R.zusatz.forEach(x => console.log('  *', x)); if (R.fehler) process.exitCode = 1; await b.close();
})();
