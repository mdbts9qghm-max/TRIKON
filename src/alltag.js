/* ---------- Habits und To-dos ----------
   Z.habits: [{ id, name, sym, farbe, art: 'immer' | 'wochentag' | 'schicht', tage: [0..6] oder [0..4], ziel, seit }]
   Z.getan:  { Habit: { Tagnummer: wie oft } },  Z.todos: [{ id, text, bis: Tagnummer | null, wichtig, fertig: Tagnummer | null }] */
const HSYM = ['stern', 'tropfen', 'mond', 'buch', 'herz', 'puls', 'dehnen', 'apfel', 'sonne', 'blitz', 'handy', 'waage'];
const HFARBE = ['#F26A2E', '#F5B93A', '#8fd99a', '#96AACD', '#B9A6E8', '#F4F1EC'], HFARBNAME = ['Orange', 'Gelb', 'Grün', 'Blau', 'Lila', 'Weiß'];
// Vorschläge für Habits: Kennung, Name, Symbol, Farbe, wie oft am Tag, wann, Tage
const HIDEE = [
  ['ruhepuls', 'Ruhepuls messen', 'puls', 0], ['trinken', 'Genug getrunken', 'tropfen', 3], ['dehnen', 'Dehnen, 10 min', 'dehnen', 2], ['schlaf', 'Genug geschlafen', 'mond', 4], ['lesen', 'Lesen', 'buch', 1], ['handy', 'Kein Handy im Bett', 'handy', 5],
  ['gemuese', 'Obst oder Gemüse', 'apfel', 2, 3], ['licht', 'Tageslicht, 15 min', 'sonne', 1], ['hinlegen', 'Vor dem Nachtdienst hinlegen', 'mond', 4, 1, 'schicht', [1]], ['abdunkeln', 'Nach dem Nachtdienst schlafen', 'mond', 3, 1, 'schicht', [2]],
  ['rolle', 'Faszienrolle, 10 min', 'dehnen', 0], ['eintragen', 'Training eingetragen', 'puls', 0], ['wiegen', 'Wiegen', 'waage', 5, 1, 'wochentag', [0]], ['tasche', 'Tasche für morgen packen', 'stern', 1], ['koffein', 'Kein Koffein vor dem Schlafen', 'blitz', 4],
  ['atmen', 'Ruhig atmen, 5 min', 'herz', 3], ['tagebuch', 'Drei Sätze Tagebuch', 'buch', 2], ['ordnung', 'Aufräumen, 10 min', 'stern', 5], ['essen', 'Ohne Bildschirm essen', 'handy', 1], ['melden', 'Bei Familie oder Freunden melden', 'herz', 0, 1, 'wochentag', [6]], ['schulter', 'Schultern mobilisieren, 5 min', 'dehnen', 3], ['protein', 'Eiweiß zu jeder Mahlzeit', 'apfel', 0, 3]
].map(([v, name, sym, farbe, ziel = 1, art = 'immer', tage = []]) => ({ v, name, sym, farbe, ziel, art, tage }));
const HMAX = 30, TMAX = 500;
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const neueId = a => a + Date.now().toString(36) + Math.floor(Math.random() * 46656).toString(36);
let hSeite = 0, tSeite = 0, hWoche = null; // Montag der gezeigten Woche, null = diese

// Prüft Habits und To-dos aus Speicher oder Sicherung
function pruefeAlltag(x, n) {
  const ok = { test: s => typeof s === 'string' && /^[a-z0-9]{2,30}$/.test(s) }, obj = o => o && typeof o === 'object' && !Array.isArray(o) ? o : {}, tag = v => Number.isInteger(v) && v > 15000 && v < 60000, da = new Set();
  const frisch = e => e && typeof e === 'object' && ok.test(e.id) && !da.has(e.id) && da.add(e.id);
  if (Array.isArray(x.habits)) n.habits = x.habits.filter(h => h && typeof h.name === 'string' && h.name.trim() && tag(h.seit) && frisch(h)).slice(0, HMAX).map(h => {
    const art = ['wochentag', 'schicht'].includes(h.art) ? h.art : 'immer', tage = Array.isArray(h.tage) ? [...new Set(h.tage)].filter(t => Number.isInteger(t) && t >= 0 && t < (art === 'schicht' ? 5 : 7)).sort() : [];
    return { id: h.id, name: h.name.trim().slice(0, 40), sym: HSYM.includes(h.sym) ? h.sym : HSYM[0], farbe: Number.isInteger(h.farbe) && HFARBE[h.farbe] ? h.farbe : 0, art: tage.length ? art : 'immer', tage: art === 'immer' ? [] : tage, ziel: Number.isInteger(h.ziel) ? klemm(h.ziel, 1, 12) : 1, seit: h.seit, ...(ok.test(h.v) ? { v: h.v } : {}) }; });
  for (const h of n.habits) for (const [t, v] of Object.entries(obj(obj(x.getan)[h.id]))) if (tag(+t) && Number.isInteger(v) && v > 0) (n.getan[h.id] ??= {})[t] = Math.min(v, 12);
  if (Array.isArray(x.todos)) n.todos = x.todos.filter(t => t && typeof t.text === 'string' && t.text.trim() && frisch(t)).slice(-TMAX).map(t => ({ id: t.id, text: t.text.trim().slice(0, 120), bis: tag(t.bis) ? t.bis : null, wichtig: t.wichtig === true, fertig: tag(t.fertig) ? t.fertig : null, ...(ok.test(t.v) ? { v: t.v } : {}) }));
}

/* Rechnen */
// Schicht an einem Tag. Vergangene Wochen behalten den Rhythmus, der damals galt
const schichtTag = nr => { const w = P.wochen.find(w => w.vergangen && nr >= w.mo && nr < w.mo + 7), a = w?.anker ?? Z.vorgaben.schicht; return a == null ? null : schichtAm({ schicht: a }, nr); };
const wieOft = (h, nr) => Z.getan[h.id]?.[nr] || 0, geschafft = (h, nr) => wieOft(h, nr) >= h.ziel;
const passt = (h, nr) => h.art === 'wochentag' ? h.tage.includes(vonNr(nr).w) : h.art === 'schicht' ? schichtTag(nr) == null || h.tage.includes(schichtTag(nr)) : true;
const faellig = (h, nr) => nr >= h.seit && passt(h, nr);
// Serie: fällige Tage hintereinander. Der heutige Tag zählt erst, wenn er geschafft ist, und unterbricht nichts
function serie(h) {
  let jetzt = 0, beste = 0, l = 0; for (let n = h.seit; n <= HEUTE; n++) { if (!faellig(h, n)) continue; if (geschafft(h, n)) beste = Math.max(beste, ++l); else if (n < HEUTE) l = 0; }
  jetzt = l; return { jetzt, beste };
}
const tagStand = nr => { const F = Z.habits.filter(h => faellig(h, nr)); return { n: F.length, da: F.filter(h => geschafft(h, nr)).length }; };
// To-dos für heute: fällig oder überfällig, dazu alles, was heute erledigt wurde
const todoHeute = () => Z.todos.filter(t => t.fertig === HEUTE || t.fertig == null && t.bis != null && t.bis <= HEUTE);
function todoGruppen() {
  const offen = Z.todos.filter(t => t.fertig == null).sort((a, b) => (a.bis ?? 1e6) - (b.bis ?? 1e6) || b.wichtig - a.wichtig);
  return [['Überfällig', offen.filter(t => t.bis != null && t.bis < HEUTE)], ['Heute', offen.filter(t => t.bis === HEUTE)], ['Demnächst', offen.filter(t => t.bis > HEUTE)], ['Ohne Datum', offen.filter(t => t.bis == null)], ['Heute erledigt', Z.todos.filter(t => t.fertig === HEUTE)]].filter(g => g[1].length);
}
const trainingHeute = () => eigene && Z.vorgaben.schicht != null && !P.vorbei ? P.wochen.flatMap(w => w.e).filter(x => x.nr === HEUTE && !x.pause) : [];

/* Vorschläge: jeden Tag anders gemischt. Was schon da ist, fällt weg, das nächste rückt nach */
const gemischt = (L, dreh) => { const r = zufall(HEUTE * 7 + dreh); return L.map(x => [r(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]); };
const gleichText = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
const seite = (L, k, n) => L.length <= n ? L : Array.from({ length: n }, (_, i) => L[(k * n + i) % L.length]);
function habitIdeen(n) { const L = HIDEE.filter(v => !(v.art === 'schicht' && Z.vorgaben.schicht == null) && !Z.habits.some(h => h.v === v.v || gleichText(h.name, v.name))); return seite(Z.habits.length ? gemischt(L, 1) : L, hSeite, n); }
function todoIdeen(n) {
  const heute = [], einmal = [], immer = [], dazu = (L, v, text, bis = HEUTE, pause = 1e6) => L.push({ v, text, bis, pause }), E = eigene && Z.vorgaben.schicht != null && !P.vorbei && !P.krank ? P.wochen.flatMap(w => w.e).filter(x => !x.fertig && !x.pause) : [], m = vonNr(HEUTE).m, s0 = schichtTag(HEUTE), s1 = schichtTag(HEUTE + 1);
  // passend zu heute und morgen
  const morgen = E.filter(x => x.nr === HEUTE + 1), hat = (a, ...t) => morgen.some(x => x.art === a && (!t.length || t.includes(x.typ)));
  if (hat('rad', 'lang', 'langziel')) dazu(heute, 'radlang', 'Flaschen und Verpflegung für die lange Fahrt richten', HEUTE, 2); if (hat('rad', 'test')) dazu(heute, 'ftp', 'Rad für den FTP-Test vorbereiten', HEUTE, 2); if (hat('rad')) dazu(heute, 'reifen', 'Reifendruck und Kette prüfen', HEUTE, 5);
  if (hat('schwimmen')) dazu(heute, 'schwimmtasche', 'Schwimmtasche packen', HEUTE, 2); if (hat('lauf', 'lang')) dazu(heute, 'laufzeug', 'Laufsachen für den langen Lauf rauslegen', HEUTE, 2); if (hat('kraft', 'gym')) dazu(heute, 'gymtasche', 'Sporttasche fürs Gym packen', HEUTE, 2);
  if (s0 === 1) dazu(heute, 'nachtessen', 'Essen für die Nachtschicht vorbereiten', HEUTE, 1); if (s1 === 0) dazu(heute, 'tagessen', 'Essen für die Tagschicht vorbereiten', HEUTE, 1); if (s0 === 3) dazu(heute, 'einkauf', 'Einkaufen für die freien Tage', HEUTE, 3);
  // einmal in der Saison
  if (E.length) {
    const bis = P.rennNr - HEUTE, probe = E.find(x => x.typ === 'probe'), frei = E.find(x => x.typ === 'frei'), dienst = [-2, -1, 0].some(t => { const s = schichtTag(P.rennNr + t); return s != null && s < 3; });
    if (Z.vorgaben.ftp == null) dazu(einmal, 'ftpwert', 'FTP unter Vorgaben eintragen', null); if (m < 2) dazu(einmal, 'trainer1', 'Schwimmtrainer mit Videoanalyse buchen', null); if (m === 3) dazu(einmal, 'trainer2', 'Zweite Videoanalyse im Schwimmen buchen', null);
    if (probe && probe.nr - HEUTE > 20) dazu(einmal, 'kurzdistanz', `Kurzdistanz um den ${kurz(probe.nr)} suchen und anmelden`, null); if (frei && frei.nr - HEUTE < 80) dazu(einmal, 'neopren', 'Neopren anprobieren', null);
    if (bis > 14 && dienst) dazu(einmal, 'urlaub', `Urlaub oder Tausch für ${kurz(P.rennNr - 2)} bis ${kurz(P.rennNr)} klären`, null); if (bis > 30) dazu(einmal, 'unterkunft', `Unterkunft in ${ZIEL.ort} suchen`, null); if (bis > 30) dazu(einmal, 'termin', 'Prüfen, ob der Renntermin bestätigt ist', null); if (bis <= 30) dazu(einmal, 'packliste', 'Packliste für den Wettkampf schreiben', null);
  }
  // geht immer, kommt nach einer Pause wieder
  for (const [v, t, p] of [['waesche', 'Sportsachen waschen', 4], ['rad', 'Rad putzen und Kette ölen', 21], ['schuhe', 'Laufschuhe auf Verschleiß prüfen', 60], ['sicherung', 'App-Daten sichern', 30], ['woche', 'Nächste Woche planen', 6], ['vorkochen', 'Für zwei Tage vorkochen', 4], ['riegel', 'Riegel und Gels nachkaufen', 21], ['ersatz', 'Ersatzschlauch und Pumpe prüfen', 45], ['laden', 'Uhr und Radcomputer laden', 5], ['post', 'Post und Rechnungen erledigen', 7], ['haushalt', 'Eine Sache im Haushalt erledigen', 3], ['ausmisten', 'Ein Fach ausmisten', 14], ['anruf', 'Jemanden anrufen, den du länger nicht gehört hast', 10]]) dazu(immer, v, t, HEUTE, p);
  const neu = v => !Z.todos.some(t => (t.v === v.v || gleichText(t.text, v.text)) && (t.fertig == null || HEUTE - t.fertig < v.pause)), A = gemischt(einmal.filter(neu), 2), B = gemischt(immer.filter(neu), 3), L = gemischt(heute.filter(neu), 4);
  while (A.length || B.length) { if (A.length) L.push(A.shift()); if (B.length) L.push(B.shift()); } // abwechselnd
  return seite(L, tSeite, n);
}
const ideeKnopf = (v, was) => was === 'h' ? `<button class="tipp" data-idee="${v.v}" style="--f:${HFARBE[v.farbe]}" aria-label="Habit übernehmen: ${esc(v.name)}">${ico(v.sym)}<span>${esc(v.name)}</span></button>` : `<button class="tipp" data-tidee="${v.v}" aria-label="To-do übernehmen: ${esc(v.text)}">${ico('plus')}<span>${esc(v.text)}</span></button>`;
const ideenKopf = was => `<div class="ikopf"><h3>Vorschläge</h3><button class="tipp" data-andere="${was}" aria-label="Andere Vorschläge">${ico('dreh')}Andere</button></div>`;

/* Zeichnen */
const alltagNeu = () => { speichere(); zeichneAlltag(); einpassen(); };
const ringBild = (anteil, mitte) => { const u = 2 * Math.PI * 62; return `<svg width="146" height="146" viewBox="0 0 146 146" role="img" aria-label="${mitte} geschafft"><defs><linearGradient id="hr" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F5B93A"/><stop offset="1" stop-color="#F26A2E"/></linearGradient></defs><circle cx="73" cy="73" r="62" fill="none" stroke="rgba(255,255,255,.10)" stroke-width="13"/>${anteil ? `<circle cx="73" cy="73" r="62" fill="none" stroke="url(#hr)" stroke-width="13" stroke-linecap="round" stroke-dasharray="${(u * Math.min(anteil, .9999)).toFixed(1)} ${u.toFixed(1)}" transform="rotate(-90 73 73)" style="filter:drop-shadow(0 0 7px rgba(242,106,46,.6))"/>` : ''}<text x="73" y="84" text-anchor="middle" font-size="32" font-weight="500" fill="#F4F1EC">${mitte}</text></svg>`; };
function zeichneAlltag() {
  const roll = ['.hliste', '.tliste'].map(q => $(q)?.scrollTop || 0); // Listen bleiben beim Abhaken, wo sie sind
  const H = Z.habits, mo = hWoche ?? montagVon(HEUTE), diese = mo === montagVon(HEUTE), st = tagStand(HEUTE), T = todoHeute(), tf = T.filter(t => t.fertig != null).length, tr = trainingHeute(), s = schichtTag(HEUTE);
  $('#h-neu').innerHTML = ico('plus') + 'Neuer Habit'; $('#t-neu').innerHTML = ico('plus') + 'Neues To-do';
  // Heute
  const trDa = tr.filter(x => x.fertig).length, alle = st.n + T.length + tr.length, da = st.da + tf + trDa, zeile = (i, wort, a, b, leer) => `<div class="z">${ico(i)}<span>${wort}</span><b>${b ? `${a} von ${b}` : `<span class="leise">${leer}</span>`}</b></div>`;
  $('#a-heute').innerHTML = pk('uhr', 'Heute', `${WT[vonNr(HEUTE).w]}, ${kurz(HEUTE)}${s == null ? '' : ' · ' + SCHICHT[s].name}`) + `<div class="ringe">${ringBild(alle ? da / alle : 0, alle ? Math.round(da / alle * 100) + ' %' : '–')}<div>${zeile('stern', 'Habits', st.da, st.n, 'keine')}${zeile('liste', 'To-dos', tf, T.length, 'keine')}${tr.length ? zeile('lauf', 'Training', trDa, tr.length) : ''}<p>${!alle ? 'Für heute steht nichts an.' : da === alle ? '<span style="color:#8fd99a">Alles geschafft.</span>' : `Noch ${alle - da} offen.`}</p></div></div>`;
  // Habits der Woche
  const tage = [0, 1, 2, 3, 4, 5, 6].map(i => mo + i);
  $('#a-habits').innerHTML = `<div class="pk"><div class="sym">${ico('stern')}</div><h2>Habits</h2><span class="leise" style="white-space:nowrap">${diese ? 'Diese Woche' : woche(mo)}</span><button class="pfeil tipp" style="margin-left:auto" aria-label="Woche zurück" data-h="-7">${ico('links')}</button><button class="pfeil tipp" aria-label="Woche vor" data-h="7" ${diese ? 'disabled' : ''}>${ico('rechts')}</button></div>`
    + (H.length ? `<div class="hz hkopf"><span></span>${tage.map(n => `<span class="${n === HEUTE ? 'jetzt' : ''}">${WT[vonNr(n).w]}<small>${vonNr(n).t}.</small></span>`).join('')}</div><div class="hliste">${H.map(h => { const S = serie(h); return `<div class="hz" style="--f:${HFARBE[h.farbe]}"><button class="hname" data-hid="${h.id}" aria-label="${esc(h.name)} bearbeiten">${ico(h.sym)}<span><b>${esc(h.name)}</b><span>${S.jetzt ? `${S.jetzt} mal in Folge` : S.beste ? `Rekord ${S.beste}` : 'noch keine Serie'}</span></span></button>${tage.map(n => { const v = wieOft(h, n), ja = v >= h.ziel, f = faellig(h, n); return `<button class="hk${ja ? ' ja' : ''}${f ? '' : ' frei'}${n === HEUTE ? ' jetzt' : ''}" style="--a:${(Math.min(v / h.ziel, 1) * 360).toFixed(0)}deg" data-id="${h.id}" data-nr="${n}" ${n > HEUTE ? 'disabled' : ''} aria-pressed="${ja}" aria-label="${esc(h.name)}, ${TAGLANG[vonNr(n).w]}, ${ja ? 'geschafft' : h.ziel > 1 ? `${v} von ${h.ziel}` : f ? 'offen' : 'nicht fällig'}"><i>${ja ? ico('haken') : h.ziel > 1 && n <= HEUTE && (f || v) ? `${v}/${h.ziel}` : ''}</i></button>`; }).join('')}</div>`; }).join('')}</div>`
      : '<div class="hleer"><p>Leg deinen ersten Habit an. Oder tipp auf einen Vorschlag, ändern kannst du ihn jederzeit.</p></div>')
    + (hi => hi.length && H.length < HMAX ? `<div class="vor">${ideenKopf('h')}<div class="ideen${H.length ? ' drei' : ''}">${hi.map(v => ideeKnopf(v, 'h')).join('')}</div></div>` : '')(habitIdeen(H.length ? 3 : 6));
  // To-dos
  const G = todoGruppen(), punkt = t => `<div class="tz${t.fertig != null ? ' fertig' : ''}"><button class="tk" data-tk="${t.id}" aria-pressed="${t.fertig != null}" aria-label="${esc(t.text)}, ${t.fertig != null ? 'wieder öffnen' : 'abhaken'}"><i>${t.fertig != null ? ico('haken') : ''}</i></button><button class="tt" data-tt="${t.id}"><b>${t.wichtig ? '<em aria-label="wichtig">!</em> ' : ''}${esc(t.text)}</b>${t.fertig == null && t.bis != null && t.bis !== HEUTE ? `<span class="${t.bis < HEUTE ? 'rot' : ''}">${t.bis === HEUTE - 1 ? 'gestern' : t.bis === HEUTE + 1 ? 'morgen' : `${WT[vonNr(t.bis).w]}, ${kurz(t.bis)}`}</span>` : ''}</button></div>`;
  $('#a-todo').innerHTML = pk('liste', 'To-dos', `${Z.todos.filter(t => t.fertig == null).length} offen`) + `<div class="tliste">${tr.length ? `<h3>Training heute</h3>${tr.map(x => `<button class="tt tr" data-eh="${x.id}" style="--f:${FARBE[x.art]}">${ico(x.fertig ? 'haken' : x.art)}<b>${TITEL[x.art + '-' + x.typ]}</b>${x.min ? `<span>${dauer(x.min)}</span>` : ''}</button>`).join('')}` : ''}${G.map(([t, L]) => `<h3>${t}</h3>${L.map(punkt).join('')}`).join('') || '<p class="leise" style="margin-top:12px">Keine offenen To-dos.</p>'}</div><div class="vor">${ideenKopf('t')}<div class="ideen eins">${todoIdeen(2).map(v => ideeKnopf(v, 't')).join('')}</div></div>`;
  // Serien
  const S = H.map(h => ({ h, ...serie(h) })).sort((a, b) => b.jetzt - a.jetzt || b.beste - a.beste), top = S[0];
  $('#a-serie').innerHTML = pk('blitz', 'Serien', S.length ? 'Rekord' : '') + (top && top.beste ? `<div class="cd"><b>${top.jetzt}</b><span>mal in Folge</span><em>${esc(top.h.name)}</em></div>${S.slice(0, 3).map(x => `<div class="z" style="--f:${HFARBE[x.h.farbe]}">${ico(x.h.sym)}<span>${esc(x.h.name)}</span><b>${x.jetzt}<span class="leise"> / ${x.beste}</span></b></div>`).join('')}` : `<p class="leise" style="margin-top:12px">${H.length ? 'Deine erste Serie beginnt mit dem ersten Haken.' : 'Hier siehst du, welchen Habit du am längsten durchhältst.'}</p>`);
  // Verlauf: ein Stern je Tag, je mehr geschafft, desto heller
  const W0 = montagVon(HEUTE) - 77, sp = 30, x0 = 36, y0 = 12, zl = 19.5; let b = '', alt = -1;
  [0, 2, 4, 6].forEach(i => b += `<text x="0" y="${y0 + i * zl + 5.5}" fill="rgba(236,230,220,.72)">${WT[i]}</text>`);
  for (let w = 0; w < 12; w++) { for (let i = 0; i < 7; i++) { const n = W0 + w * 7 + i; if (n > HEUTE) continue; const q = tagStand(n), a = q.n ? q.da / q.n : 0, x = x0 + w * sp + 12, y = y0 + i * zl; b += a ? `<circle cx="${x}" cy="${y}" r="${(2.5 + 4.5 * a).toFixed(1)}" fill="${a === 1 ? '#FFB46B' : '#F26A2E'}" opacity="${(.45 + .55 * a).toFixed(2)}" ${a === 1 ? 'style="filter:drop-shadow(0 0 5px #F26A2E)"' : ''}><title>${kurz(n)}: ${q.da} von ${q.n}</title></circle>` : `<circle cx="${x}" cy="${y}" r="2.5" fill="rgba(244,241,236,${q.n ? .34 : .14})"/>`; if (n === HEUTE) b += `<circle cx="${x}" cy="${y}" r="9.5" fill="none" stroke="rgba(255,255,255,.55)"/>`; }
    const m = vonNr(W0 + w * 7 + 6).m; if (m !== alt) { if (w < 11) b += `<text x="${x0 + w * sp + 4}" y="${y0 + 7 * zl + 8}" fill="rgba(236,230,220,.72)">${MO[m]}</text>`; alt = m; } b += `<rect data-hw="${W0 + w * 7}" x="${x0 + w * sp - 3}" y="0" width="${sp}" height="${7 * zl + 4}" fill="transparent" style="cursor:pointer"/>`; }
  $('#a-verlauf').innerHTML = pk('kalender', 'Verlauf', '12 Wochen') + `<svg width="395" height="160" viewBox="0 0 395 160" font-size="16" style="overflow:visible" role="img" aria-label="Anteil geschaffter Habits je Tag in den letzten zwölf Wochen">${b}</svg>`;
  // unten ausblenden, solange noch etwas folgt
  ['.hliste', '.tliste'].forEach((q, i) => { const l = $(q); if (!l) return; if (roll[i]) l.scrollTop = roll[i]; const m = () => l.classList.toggle('mehr', l.scrollHeight - l.clientHeight - l.scrollTop > 8); l.onscroll = m; m(); });
}

/* Bedienen */
const tagGewechselt = () => { const d = new Date(), n = tagnr(d.getFullYear(), d.getMonth(), d.getDate()); if (n === HEUTE) return false; HEUTE = n; rechneAlles(); zeichne(); speichere(); return true; };
function hakeHabit(id, nr) { // zählt hoch bis zum Ziel, der nächste Tipp leert den Tag
  const h = Z.habits.find(h => h.id === id); if (!h || nr > HEUTE) return; const vor = tagStand(HEUTE), v = wieOft(h, nr), g = Z.getan[id] ??= {};
  if (v >= h.ziel) delete g[nr]; else g[nr] = v + 1; alltagNeu();
  const nach = tagStand(HEUTE); if (nr === HEUTE && nach.n && nach.da === nach.n && vor.da < vor.n) melde('Alle Habits für heute geschafft.', 3500);
}
function hakeTodo(id) { const t = Z.todos.find(t => t.id === id); if (!t) return; t.fertig = t.fertig == null ? HEUTE : null; alltagNeu(); }
const neuerHabit = (name, sym, farbe, ziel, art = 'immer', tage = [], v) => ({ id: neueId('h'), name, sym, farbe, art, tage: [...tage], ziel, seit: HEUTE, ...(v ? { v } : {}) });
function starteAlltag() {
  $('#h-neu').onclick = () => zeigeHabit(); $('#t-neu').onclick = () => zeigeTodo();
  $('#buehne').addEventListener('click', e => {
    const n = s => e.target.closest(s); let b;
    if (!n('.a')) return; if (n('.hk,.tk,[data-idee],[data-tidee]') && tagGewechselt()) return melde('Ein neuer Tag hat begonnen, bitte tipp noch einmal.');
    if (b = n('.hk')) { if (!b.disabled) hakeHabit(b.dataset.id, +b.dataset.nr); } else if (b = n('.tk')) hakeTodo(b.dataset.tk); else if (b = n('[data-hid]')) zeigeHabit(b.dataset.hid); else if (b = n('[data-tt]')) zeigeTodo(b.dataset.tt); else if (b = n('[data-eh]')) zeigeEinheit(b.dataset.eh);
    else if (b = n('[data-idee]')) { const v = HIDEE.find(v => v.v === b.dataset.idee); Z.habits.push(neuerHabit(v.name, v.sym, v.farbe, v.ziel, v.art, v.tage, v.v)); alltagNeu(); melde(`Neuer Habit: ${v.name}${v.art === 'schicht' ? `, nur ${v.tage.map(t => SCHICHT[t].name).join(', ')}` : v.art === 'wochentag' ? `, nur ${v.tage.map(t => TAGLANG[t]).join(', ')}` : ''}.`, 3500); }
    else if (b = n('[data-tidee]')) { const v = todoIdeen(99).find(v => v.v === b.dataset.tidee); if (v) { Z.todos.push({ id: neueId('t'), text: v.text, bis: v.bis, wichtig: false, fertig: null, v: v.v }); alltagNeu(); melde(v.bis == null ? 'Eingetragen, ohne Datum.' : 'Eingetragen für heute.', 2500); } }
    else if (b = n('[data-andere]')) { if (b.dataset.andere === 'h') hSeite++; else tSeite++; zeichneAlltag(); }
    else if (b = n('[data-h]')) { hWoche = Math.min((hWoche ?? montagVon(HEUTE)) + +b.dataset.h, montagVon(HEUTE)); if (hWoche === montagVon(HEUTE)) hWoche = null; zeichneAlltag(); }
    else if (b = n('[data-hw]')) { const m = +b.dataset.hw; hWoche = m === montagVon(HEUTE) ? null : m; zeichneAlltag(); }
  });
}
const sicherWeg = (b, f) => b.onclick = () => { if (!b.dataset.sicher) { b.dataset.sicher = 1; b.textContent = 'Wirklich löschen?'; b.style.color = '#ff9d8d'; return; } f(); };

function zeigeHabit(id) {
  const alt = Z.habits.find(h => h.id === id); if (!alt && Z.habits.length >= HMAX) return melde(`Mehr als ${HMAX} Habits gehen nicht.`);
  const h = alt ? { ...alt, tage: [...alt.tage] } : neuerHabit('', HSYM[0], Z.habits.length % HFARBE.length, 1), i0 = Z.habits.indexOf(alt), S = alt && serie(alt), ohneSchicht = Z.vorgaben.schicht == null;
  oeffne(`<h2 style="line-height:44px">${alt ? 'Habit bearbeiten' : 'Neuer Habit'}</h2>${S ? `<p class="leise">${S.jetzt} mal in Folge, Rekord ${S.beste}</p>` : ''}<div class="felder" style="margin-top:4px"><label style="grid-column:1/-1">Name<input id="h-name" type="text" maxlength="40" autocomplete="off" enterkeyhint="done" placeholder="zum Beispiel 10 min dehnen"></label></div><p id="fehler" role="alert" style="min-height:0;margin-top:6px"></p>${alt ? '' : `<div class="ideen" id="h-ideen" style="margin-top:4px">${habitIdeen(4).map(v => ideeKnopf(v, 'h')).join('')}</div>`}
    <h3>Symbol und Farbe</h3><div class="wahl sym12" id="h-sym" role="group" aria-label="Symbol">${HSYM.map(s => `<button data-v="${s}" aria-label="${s}">${ico(s)}</button>`).join('')}</div><div class="wahl" id="h-farbe" role="group" aria-label="Farbe">${HFARBE.map((f, i) => `<button data-v="${i}" aria-label="${HFARBNAME[i]}"><i style="background:${f}"></i></button>`).join('')}</div>
    <h3>Wann?</h3><div class="wahl" id="h-art" role="group" aria-label="Wann">${[['immer', 'Jeden Tag'], ['wochentag', 'Wochentage'], ['schicht', 'Schichttage']].map(([v, t]) => `<button data-v="${v}" ${v === 'schicht' && ohneSchicht ? 'disabled' : ''}>${t}</button>`).join('')}</div>${ohneSchicht ? '<p class="leise" style="margin-top:6px">Schichttage gehen, sobald deine Schicht unter Vorgaben steht.</p>' : ''}<div class="wahl schicht" id="h-tage" role="group" aria-label="Tage"></div>
    <div class="zeile"><span>Wie oft am Tag?</span><div class="stufe"><button id="h-minus" aria-label="weniger">−</button><b id="h-ziel"></b><button id="h-plus" aria-label="mehr">+</button></div></div>
    <button class="haupt" id="h-ok">${alt ? 'Speichern' : 'Anlegen'}</button>${alt ? `<div class="zwei">${i0 > 0 ? '<button id="h-hoch">Nach oben</button>' : ''}<button id="h-weg">Löschen</button></div>` : ''}`, HFARBE[h.farbe]);
  const an = (s, f) => $(s).querySelectorAll('button').forEach(b => { const a = f(b.dataset.v); b.classList.toggle('an', a); b.setAttribute('aria-pressed', a); });
  const zeig = () => { an('#h-sym', v => v === h.sym); an('#h-farbe', v => +v === h.farbe); an('#h-art', v => v === h.art); $('#h-ziel').textContent = h.ziel + ' mal'; $('#h-minus').disabled = h.ziel <= 1; $('#h-plus').disabled = h.ziel >= 12; $('#h-sym').style.setProperty('--f', HFARBE[h.farbe]);
    $('#h-tage').innerHTML = h.art === 'immer' ? '' : (h.art === 'wochentag' ? WT : SCHICHT.map(s => s.name)).map((t, i) => `<button data-v="${i}">${t}</button>`).join(''); an('#h-tage', v => h.tage.includes(+v)); $('#h-tage').querySelectorAll('button').forEach(b => b.onclick = () => { const v = +b.dataset.v; h.tage = h.tage.includes(v) ? h.tage.filter(t => t !== v) : [...h.tage, v].sort(); zeig(); }); };
  $('#h-name').value = h.name; zeig();
  for (const [s, k] of [['#h-sym', 'sym'], ['#h-farbe', 'farbe'], ['#h-art', 'art']]) $(s).querySelectorAll('button').forEach(b => b.onclick = () => { const v = b.dataset.v; if (k === 'art' && v !== h.art) h.tage = alt && v === alt.art ? [...alt.tage] : []; h[k] = k === 'farbe' ? +v : v; zeig(); });
  if ($('#h-ideen')) $('#h-ideen').querySelectorAll('button').forEach(b => b.onclick = () => { const { tage, ...v } = HIDEE.find(v => v.v === b.dataset.idee); Object.assign(h, v, { tage: [...tage] }); $('#h-name').value = v.name; zeig(); });
  $('#h-minus').onclick = () => { h.ziel = Math.max(1, h.ziel - 1); zeig(); }; $('#h-plus').onclick = () => { h.ziel = Math.min(12, h.ziel + 1); zeig(); };
  $('#h-name').onkeydown = e => { if (e.key === 'Enter') e.target.blur(); };
  $('#h-ok').onclick = () => {
    h.name = $('#h-name').value.trim(); $('#h-name').classList.toggle('falsch', !h.name); if (!h.name) { $('#fehler').textContent = 'Bitte gib dem Habit einen Namen.'; $('#h-name').focus(); return; }
    if (h.art !== 'immer' && !h.tage.length) { $('#fehler').textContent = 'Bitte tipp mindestens einen Tag an.'; $('#h-art').scrollIntoView({ block: 'nearest' }); melde('Bitte tipp mindestens einen Tag an.', 3500); return; }
    if (!alt && h.v && !gleichText(h.name, HIDEE.find(v => v.v === h.v).name)) delete h.v; if (alt) Z.habits[i0] = h; else Z.habits.push(h); alltagNeu(); schliesse();
  };
  if ($('#h-hoch')) $('#h-hoch').onclick = () => { Z.habits.splice(i0, 1); Z.habits.splice(i0 - 1, 0, alt); alltagNeu(); schliesse(); };
  if ($('#h-weg')) sicherWeg($('#h-weg'), () => { Z.habits.splice(i0, 1); delete Z.getan[id]; alltagNeu(); schliesse(); melde('Der Habit und seine Haken sind gelöscht.'); });
}
function zeigeTodo(id) {
  const alt = Z.todos.find(t => t.id === id), t = alt ? { ...alt } : { id: neueId('t'), text: '', bis: HEUTE, wichtig: false, fertig: null }, ideen = alt ? [] : todoIdeen(4);
  oeffne(`<h2 style="line-height:44px">${alt ? 'To-do bearbeiten' : 'Neues To-do'}</h2><div class="felder" style="margin-top:4px"><label style="grid-column:1/-1">Was ist zu tun?<input id="t-text" type="text" maxlength="120" autocomplete="off" enterkeyhint="done" placeholder="zum Beispiel Trikot waschen"></label></div><p id="fehler" role="alert" style="min-height:0;margin-top:6px"></p>${alt ? '' : `<div class="ideen" id="t-ideen" style="margin-top:4px">${ideen.map(v => ideeKnopf(v, 't')).join('')}</div>`}
    <h3>Bis wann?</h3><div class="wahl" id="t-bis" role="group" aria-label="Bis wann">${[[HEUTE, 'Heute'], [HEUTE + 1, 'Morgen'], ['', 'Ohne Datum']].map(([v, s]) => `<button data-v="${v}">${s}</button>`).join('')}</div><div class="felder"><label style="grid-column:1/-1">Oder an einem anderen Tag<input id="t-tag" type="date"></label></div>
    <div class="wahl" style="margin-top:14px"><button id="t-wichtig">Wichtig</button></div>
    <button class="haupt" id="t-ok">${alt ? 'Speichern' : 'Eintragen'}</button>${alt ? '<button class="neben" id="t-weg">Löschen</button>' : '<button class="neben" id="t-mehr">Eintragen und noch eins</button>'}`);
  const zeig = () => { $('#t-bis').querySelectorAll('button').forEach(b => { const a = b.dataset.v === String(t.bis ?? ''); b.classList.toggle('an', a); b.setAttribute('aria-pressed', a); }); $('#t-tag').value = t.bis == null ? '' : isoTag(t.bis); $('#t-wichtig').classList.toggle('an', t.wichtig); $('#t-wichtig').setAttribute('aria-pressed', t.wichtig); };
  $('#t-text').value = t.text; zeig();
  if ($('#t-ideen')) $('#t-ideen').querySelectorAll('button').forEach(b => b.onclick = () => { const v = ideen.find(v => v.v === b.dataset.tidee); t.bis = v.bis; t.v = v.v; $('#t-text').value = v.text; zeig(); });
  $('#t-bis').querySelectorAll('button').forEach(b => b.onclick = () => { t.bis = b.dataset.v === '' ? null : +b.dataset.v; zeig(); });
  $('#t-tag').onchange = e => { const v = e.target.value; t.bis = /^20\d\d-\d\d-\d\d$/.test(v) ? isoNr(v) : null; zeig(); }; $('#t-wichtig').onclick = () => { t.wichtig = !t.wichtig; zeig(); };
  const ok = () => { t.text = $('#t-text').value.trim(); $('#t-text').classList.toggle('falsch', !t.text); if (!t.text) { $('#fehler').textContent = 'Bitte schreib auf, was zu tun ist.'; $('#t-text').focus(); return false; } if (!alt && t.v && !gleichText(t.text, ideen.find(v => v.v === t.v).text)) delete t.v; if (alt) Object.assign(alt, t); else { if (Z.todos.length >= TMAX) { const i = Z.todos.findIndex(t => t.fertig != null); if (i < 0) { $('#fehler').textContent = `Mehr als ${TMAX} offene To-dos gehen nicht.`; return false; } Z.todos.splice(i, 1); } Z.todos.push({ ...t }); } alltagNeu(); return true; };
  $('#t-ok').onclick = () => { if (ok()) schliesse(); }; $('#t-text').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); if (ok()) schliesse(); } };
  if ($('#t-mehr')) $('#t-mehr').onclick = () => { if (ok()) { melde('Eingetragen.', 2000); zeigeTodo(); $('#t-text').focus(); } };
  if ($('#t-weg')) sicherWeg($('#t-weg'), () => { Z.todos = Z.todos.filter(x => x.id !== id); alltagNeu(); schliesse(); });
}
