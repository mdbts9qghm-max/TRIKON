/* ---------- Teil 7: Plan-Ansicht ---------- */
const FARBE = { lauf: '#F26A2E', rad: '#F5B93A', schwimmen: '#96AACD', kraft: 'rgba(244,241,236,.72)', rennen: '#ffffff' };
const pk = (i, t, re = '') => `<div class="pk"><div class="sym">${ico(i)}</div><h2>${t}</h2>${re ? `<div class="re">${re}</div>` : ''}</div>`;
const dauer = m => m < 60 ? m + ' min' : Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0') + ' h';
const kmText = x => x.km == null ? '' : x.art === 'schwimmen' ? komma(Math.round(x.km * 20) * 50, 0) + ' m' : komma(x.km, x.art === 'rad' ? 0 : 1) + ' km';
let sichtWoche = null;

function pilleEh(x) {
  const weg = !x.fertig && (x.pause || x.nr < HEUTE);
  return `<button class="eh${x.fertig ? ' fertig' : ''}${weg ? ' weg' : ''}${x.intensiv ? ' hart' : ''}" data-id="${x.id}" style="--f:${FARBE[x.art]}" aria-label="${SPORT[x.art]}: ${TITEL[x.art + '-' + x.typ]}, ${x.min ? dauer(x.min) : ''}${x.intensiv ? ', intensiv' : ''}${x.fertig ? ', erledigt' : ''}">${ico(x.art)}<span><b>${TITEL[x.art + '-' + x.typ]}</b><span>${x.art === 'rennen' ? '70.3' : x.pause ? 'pausiert' : dauer(x.min) + (x.km ? ' · ' + kmText(x) : '')}</span></span>${x.fertig ? `<i class="ok">${ico('haken')}</i>` : ''}</button>`;
}
const spanne = (s, einheit) => `${hms(s[0]).replace(' h', '')} bis ${hms(s[1])}`;

function zeichnePlan() {
  if (sichtWoche == null || !P.wochen[sichtWoche]) sichtWoche = P.vorbei ? Math.max(0, P.wochen.length - 1) : P.i0;
  $('#vorgaben').innerHTML = ico('regler') + 'Vorgaben'; $('#laden').innerHTML = ico('laden') + 'Daten aktualisieren';
  const w = P.w, d = vonNr(P.rennNr), dis = Object.entries(ZIEL.km).map(([a, k]) => `<span class="${a}-c">${ico(a)}<span style="color:var(--tx)">${komma(k, k % 1 ? 1 : 0)} km</span></span>`).join('');
  // Ziel
  const tage = P.rennNr - HEUTE, wo = Math.floor(tage / 7), rest = tage % 7;
  $('#ziel').innerHTML = pk('flagge', ZIEL.name) + `<div class="leise" style="margin-top:5px">${TAGLANG[d.w]}, ${d.t}. ${['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'][d.m]} ${d.j}</div>`
    + (tage < 0 ? '<div class="cd"><b>Geschafft</b></div>' : tage === 0 ? '<div class="cd"><b>Heute</b></div>' : `<div class="cd"><b>${tage}</b><span>${tage === 1 ? 'Tag' : 'Tage'}</span>${wo ? `<em>${wo} ${wo === 1 ? 'Woche' : 'Wochen'}${rest ? ` und ${rest} ${rest === 1 ? 'Tag' : 'Tage'}` : ''}</em>` : ''}</div>`) + `<div class="di">${dis}</div>`;
  // Heute
  const E = P.vorbei ? [] : P.wochen[P.i0].e.filter(x => x.nr === HEUTE), naechste = P.vorbei ? null : P.wochen.slice(P.i0).flatMap(x => x.e).filter(x => x.nr > HEUTE && !x.pause).sort((a, b) => a.nr - b.nr)[0];
  const AT = { rot: ['#ff5d4d', 'Rot', 'weniger, nichts Intensives'], gelb: ['#F5B93A', 'Gelb', 'höchstens 1 mal intensiv'], 'grün': ['#7fcf8a', 'Grün', 'Training wie geplant'] }[P.ampel];
  $('#heute').innerHTML = pk('uhr', 'Heute', `${WT[vonNr(HEUTE).w]}, ${kurz(HEUTE)}`)
    + (AT ? `<div class="amp"><i style="background:${AT[0]};box-shadow:0 0 14px ${AT[0]}"></i><b style="font-weight:500">${AT[1]}, Form ${w.form}</b><span class="leise">${AT[2]}</span></div>` : '<div class="amp leise">Keine Ampel: Es fehlen Trainingsdaten.</div>')
    + (P.vorbei ? '<div class="nix">Der Plan ist zu Ende. Glückwunsch!</div>' : P.krank ? '<div class="nix">Der Plan pausiert. Er ersetzt keinen ärztlichen Rat.</div>' : E.length ? `<div class="reihe">${E.map(pilleEh).join('')}</div>` : `<div class="nix"><span>Heute ist frei.${naechste ? `<br><span class="leise">Weiter ${naechste.nr === HEUTE + 1 ? 'morgen' : 'am ' + TAGLANG[vonNr(naechste.nr).w]}: ${TITEL[naechste.art + '-' + naechste.typ]}, ${dauer(naechste.min)}</span>` : ''}</span></div>`)
    + (P.vorbei ? '' : `<button id="krank" class="tipp">${P.krank ? 'Ich bin wieder fit' : 'Ich bin krank oder habe Schmerzen'}</button>`);
  if ($('#krank')) $('#krank').onclick = krankKlick;
  // Prognose
  const G = w.prognose, keine = '<b class="leise" style="font-weight:400">noch keine Daten</b>', z = (a, x) => `<div class="z ${a}-c">${ico(a)}<span style="color:var(--tx)">${SPORT[a]}</span><span style="color:var(--tx);margin-left:auto">${x ? `<b>${spanne(x)}</b>` : keine}</span></div>`;
  let u; if (G.schwimmen && G.rad && G.lauf) {
    const ges = [0, 1].map(i => G.schwimmen[i] + G.rad[i] + G.lauf[i] + ZIEL.wechsel[i] * 60), sr = G.schwimmen[1] + G.rad[1] + ZIEL.wechsel[1] * 60, gut = G.schwimmen[1] <= ZIEL.limit.schwimmen * 60 && sr <= ZIEL.limit.schwimmenRad * 60;
    P.gesamt = ges; u = `<div class="z" style="margin-top:3px"><b style="margin:0">Gesamt</b><b style="color:#ff8145">${spanne(ges)}</b></div><div class="leise" style="line-height:20px">mit 5 bis 10 min Wechsel (Annahme). ${gut ? 'Im' : 'Achtung, nicht sicher im'} Zeitlimit: Schwimmen ${hms(ZIEL.limit.schwimmen * 60)}, mit Rad ${hms(ZIEL.limit.schwimmenRad * 60)}</div>`;
  } else u = `<div class="leise" style="margin-top:7px;line-height:20px">Gesamtzeit und Vergleich mit den Zeitlimits (Schwimmen ${hms(ZIEL.limit.schwimmen * 60)}, mit Rad ${hms(ZIEL.limit.schwimmenRad * 60)}) kommen, sobald alle drei Zeiten da sind.</div>`;
  $('#prognose').innerHTML = pk('ziel', 'Prognose', 'Zeitspannen') + '<div style="height:4px"></div>' + z('schwimmen', G.schwimmen) + z('rad', G.rad) + z('lauf', G.lauf) + u;
  zeichneWoche(); maleWeg();
  $('#darum').innerHTML = pk('frage', 'Darum dieser Plan') + (P.gruende.length ? P.gruende.map(g => `<div class="g"><b>${g.wert}</b>${g.satz}</div>`).join('') : '<div class="g">Der Wettkampf liegt hinter dir, darum gibt es hier nichts mehr zu steuern.</div>');
}

function istMinuten(wo) { // tatsächlich trainiert: Aktivitäten der Woche plus von Hand Abgehaktes
  return summe(P.w.A.filter(a => a.nr >= Math.max(wo.mo, wo.auftakt ? P.startNr ?? wo.mo : wo.mo) && a.nr < wo.mo + 7), a => a.min) + summe(wo.e.filter(x => x.fertig && !x.ist), x => x.min);
}
const sollMinuten = wo => summe(wo.e.filter(x => !x.pause), x => x.min);

function zeichneWoche() {
  const wo = P.wochen[sichtWoche]; if (!wo) { $('#woche').innerHTML = pk('kalender', 'Diese Woche') + '<p>Der Plan ist zu Ende.</p>'; return; }
  const diese = sichtWoche === P.i0, art = wo.auftakt ? 'Auftakt' : wo.erholung ? 'Erholungswoche' : wo.halten ? 'Umfang gehalten' : '';
  $('#woche').innerHTML = `<div class="pk"><div class="sym">${ico('kalender')}</div><h2>${diese ? 'Diese Woche' : 'Woche ' + (sichtWoche + 1) + ' von ' + P.wochen.length}</h2><span class="leise" style="white-space:nowrap">${woche(wo.mo)}</span><span class="leise zus" style="white-space:nowrap">${PHASEN[wo.phase]}${art ? ' · ' + art : ''}</span>
    <div class="stunden"><span class="leise">geplant</span> ${std(sollMinuten(wo))} <span class="leise" style="margin-left:10px">${wo.vergangen ? 'tatsächlich' : 'erledigt'}</span> ${wo.mo <= HEUTE ? std(istMinuten(wo)) : '–'}</div>
    <button class="pfeil tipp" aria-label="Woche zurück" ${sichtWoche ? '' : 'disabled'}>${ico('links')}</button><button class="pfeil tipp" aria-label="Woche vor" ${sichtWoche < P.wochen.length - 1 ? '' : 'disabled'}>${ico('rechts')}</button></div>
    <div id="tage">${WT.map((t, i) => { const n = wo.mo + i, e = wo.e.filter(x => x.nr === n).sort((a, b) => (a.zeit ?? 1) - (b.zeit ?? 1)); return `<div class="tagsp${n === HEUTE ? ' jetzt' : ''}"><h3>${t} ${vonNr(n).t}.</h3><div class="li">${e.map(pilleEh).join('') || `<div class="frei">${n < P.startNr ? '–' : 'frei'}</div>`}</div></div>`; }).join('')}</div>`;
  const [a, b] = $('#woche').querySelectorAll('.pfeil'); a.onclick = () => blaettern(-1); b.onclick = () => blaettern(1);
}
function blaettern(k) { sichtWoche = klemm(sichtWoche + k, 0, P.wochen.length - 1); zeichneWoche(); if (document.body.classList.contains('hoch')) einpassen(); }

function maleWeg() {
  if (!P.wochen.length) { $('#weg').innerHTML = pk('berg', 'Weg nach ' + ZIEL.ort); return; }
  const B = document.body.classList.contains('hoch') ? 744 : 820, H = 208, o = 52, u = 176, n = P.wochen.length, luft = 9, W2 = B - 54, phasen = [];
  P.wochen.forEach((x, i) => { const p = phasen.at(-1); if (p && p.art === x.phase) p.bis = i; else phasen.push({ art: x.phase, von: i, bis: i }); });
  const br = (W2 - luft * (phasen.length - 1)) / n, x0 = i => i * br + luft * phasen.findIndex(p => i <= p.bis), mx = Math.max(...P.wochen.map(x => Math.max(x.soll, x.mo <= HEUTE ? istMinuten(x) : 0)), 60), h = m => (u - o) * m / mx;
  let s = '', alt = -1;
  for (const p of phasen) { const a = x0(p.von), e = x0(p.bis) + br, tx = p.art === 'taper'; const lab = p.art === 'spezifisch' ? 'Spezifisch' : tx ? 'Taper' : PHASEN[p.art];
    s += `<line x1="${a}" x2="${e - 2}" y1="${28}" y2="28" stroke="rgba(255,255,255,.28)" stroke-width="2"/>` + (e - a > (lab.length * 7.5) || tx ? `<text x="${tx ? (a + e) / 2 : a}" y="18" ${tx ? 'text-anchor="middle"' : ''} fill="rgba(236,230,220,.8)">${lab}</text>` : ''); }
  P.wochen.forEach((x, i) => {
    const l = x0(i) + 1.5, b = Math.max(3, br - 4), jetzt = i === P.i0, m = x.vergangen || x.auftakt ? sollMinuten(x) : x.soll, ist = x.mo <= HEUTE ? istMinuten(x) : 0, hh = Math.max(3, h(m)), al = { grundlage: .30, aufbau: .42, spezifisch: .56, taper: .42 }[x.phase] * (x.erholung ? .55 : 1);
    s += `<rect x="${l}" y="${u - hh}" width="${b}" height="${hh}" rx="${Math.min(5, b / 2)}" fill="${jetzt ? '#F26A2E' : `rgba(244,232,214,${al})`}" ${jetzt ? 'style="filter:drop-shadow(0 0 8px #F26A2E)"' : ''}><title>${woche(x.mo)}: ${std(m)}</title></rect>`;
    if (x.vergangen && ist) s += `<rect x="${l + b * .25}" y="${u - h(ist)}" width="${b / 2}" height="${h(ist)}" rx="2" fill="#F26A2E"/>`;
    const d = vonNr(x.mo + 6); if (d.m !== alt && d.t <= 7) { if (l + 28 < W2) s += `<text x="${l}" y="${u + 21}" fill="rgba(236,230,220,.72)">${MO[d.m]}</text>`; alt = d.m; }
  });
  const top = P.wochen.reduce((a, x, i) => x.soll > P.wochen[a].soll ? i : a, 0);
  s += `<text x="${x0(top) + br / 2}" y="${u - h(P.wochen[top].soll) - 5}" text-anchor="middle" fill="#F4F1EC">${std(P.wochen[top].soll)}</text>`;
  for (let i = 0; i < 16; i++) for (const k of [0, 1]) s += `<rect x="${W2 + 12 + k * 7}" y="${o - 8 + i * 8.6}" width="7" height="8.6" fill="${(i + k) % 2 ? '#F4F1EC' : 'rgba(244,241,236,.12)'}"/>`;
  s += `<text x="${B}" y="${u + 21}" text-anchor="end" fill="#ff8145">${vonNr(P.rennNr).t}. ${MO[vonNr(P.rennNr).m]}</text>`;
  $('#weg').innerHTML = pk('berg', 'Weg nach ' + ZIEL.ort, P.vorbei ? 'Geschafft' : 'Stunden pro Woche') + `<svg style="margin-top:4px;overflow:visible" width="${B}" height="${H}" font-size="16" role="img" aria-label="Alle ${n} Wochen bis zum Wettkampf, stärkste Woche ${std(P.wochen[top].soll)}">${s}</svg>`;
}

/* Glas-Karte */
let vorher = null;
function oeffne(html, farbe = 'var(--or)') {
  const b = $('#blatt'); vorher ??= document.activeElement; b.style.setProperty('--f', farbe);
  b.innerHTML = `<button id="zu" aria-label="Schließen">${ico('zu')}</button><div class="in" style="max-height:var(--mh)">${html}</div>`; $('#ebene').hidden = false; $('#zu').onclick = schliesse; b.focus({ preventScroll: true });
}
function schliesse() { $('#ebene').hidden = true; vorher?.focus?.({ preventScroll: true }); vorher = null; }
$('#ebene').onclick = e => { if (e.target.id === 'ebene') schliesse(); };
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#ebene').hidden) schliesse(); });

function zeigeEinheit(id) {
  const wo = P.wochen.find(w => w.e.some(x => x.id === id)), x = wo?.e.find(x => x.id === id); if (!x) return;
  const D = details(x, P, wo), rennen = x.art === 'rennen', kann = !wo.vergangen && !rennen && !x.pause;
  const hartNeben = wo.e.some(y => y !== x && y.intensiv && x.intensiv && nachbar(vonNr(y.nr).w, vonNr(x.nr).w)) || (x.intensiv && wo.e.some(y => y !== x && y.intensiv && y.nr === x.nr));
  oeffne(`<div class="kopf"><div class="sym">${ico(x.art)}</div><div><h2>${TITEL[x.art + '-' + x.typ]}</h2><div class="leise">${SPORT[x.art]} · ${TAGLANG[vonNr(x.nr).w]}, ${kurz(x.nr)}${x.zeit != null && !rennen ? ', ' + ZEITEN[x.zeit] : ''}</div></div></div>
    ${rennen ? '' : `<div style="font-size:21px;margin-top:8px">${dauer(x.min)}${x.km ? ` <span class="leise">· etwa ${kmText(x)}</span>` : ''}${x.intensiv ? ' <span style="color:#ffa277">· intensiv</span>' : ''}</div>`}
    <h3>Aufbau</h3><ol>${D.aufbau.map(a => `<li>${a}</li>`).join('')}</ol><h3>Zielbereich</h3><p>${D.ziel}</p><h3>Warum heute</h3><p>${D.warum}</p>
    ${D.hinweise.length ? `<h3>Hinweis</h3>${D.hinweise.map(h => `<p>${h}</p>`).join('')}` : ''}
    ${kann ? `<h3>Tag in dieser Woche</h3><div class="wahl">${WT.map((t, i) => `<button data-tag="${i}" class="${vonNr(x.nr).w === i ? 'an' : ''}" ${wo.mo + i < HEUTE ? 'disabled' : ''}>${t}</button>`).join('')}</div>${hartNeben ? '<p style="color:var(--am);margin-top:6px">Damit liegen zwei intensive Einheiten zu dicht beieinander. Besser ist ein Tag Abstand.</p>' : ''}` : ''}
    ${x.pause || rennen ? '' : `<button class="haupt" id="abhaken">${x.fertig ? 'Haken entfernen' : 'Als erledigt abhaken'}</button>`}`, FARBE[x.art]);
  const neu = () => { planNeu(); speichere(); zeichnePlan(); einpassen(); };
  if ($('#abhaken')) $('#abhaken').onclick = () => { const an = !x.fertig; if (an === !!x.ist) delete Z.haken[id]; else Z.haken[id] = an; neu(); schliesse(); };
  $('#blatt').querySelectorAll('[data-tag]').forEach(b => b.onclick = () => { const t = +b.dataset.tag; if (t === x.tag) delete Z.verschoben[id]; else Z.verschoben[id] = t; neu(); zeigeEinheit(id); });
}
$('#buehne').addEventListener('click', e => { const b = e.target.closest('.eh'); if (b) zeigeEinheit(b.dataset.id); });

function zeigeVorgaben(oben = 0) {
  const V = Z.vorgaben, an = k => Z.geaendert[k] ? '' : '<em>Annahme</em>', tag = (k, t) => `<div class="zeile"><span>${t}</span>${an(k)}</div><div class="wahl" data-k="${k}">${WT.map((x, i) => `<button data-v="${i}" class="${V[k] === i ? 'an' : ''}">${x}</button>`).join('')}</div>`;
  const stufe = (k, t, w) => `<div class="zeile"><span>${t}<br>${an(k)}</span><div class="stufe" data-s="${k}"><button data-d="-1" aria-label="weniger">−</button><b>${w}</b><button data-d="1" aria-label="mehr">+</button></div></div>`;
  const punkte = a => `<ol>${a.map(x => `<li>${x}</li>`).join('')}</ol>`;
  const feste = [`Wechselzeiten zusammen ${ZIEL.wechsel[0]} bis ${ZIEL.wechsel[1]} Minuten.`, `Zeitlimits nach dem Stand von ${ZIEL.limitStand}.`, `„Locker“ heißt im Pulsvergleich: Ø-Puls bis 80 % deines höchsten Pulses.`, 'Unter 80 % erledigten Minuten geht der Umfang vom tatsächlichen Stand weiter.', 'Die Anteile der Sportarten wandern in den ersten 4 Wochen vom Startwert zum Richtwert 20, 48 und 32 %.'];
  oeffne(`<h2 style="line-height:44px">Vorgaben</h2>${stufe('std', 'Höchstens Stunden pro Woche', V.std + ' h')}${stufe('tage', 'Trainingstage pro Woche', V.tage)}${tag('rad', 'Lange Radeinheit')}${tag('lauf', 'Langer Lauf')}${tag('ruhe', 'Ruhetag')}
    ${P.weg?.length ? `<p style="color:var(--am);margin-top:12px">Mit diesen Vorgaben ist kein Platz für ${P.weg.join(', ').replace(/, ([^,]*)$/, ' und $1')}.</p>` : ''}
    <h3>Deine Daten auf diesem Gerät</h3><p class="leise">${eigene ? `Stand: letzte Aktivität vom ${kurz(isoNr(quelle.akt.at(-1).d))} ${quelle.akt.at(-1).d.slice(0, 4)}. ` : 'Zurzeit siehst du Beispieldaten. '}${speicherOk ? 'Alles bleibt in diesem Browser.' : 'Hier lässt sich nichts speichern, sichere deshalb als Datei.'}</p>
    <div class="zwei"><button id="sichern">Sichern</button><button id="wieder">Wiederherstellen</button></div>
    <h3>Annahmen im Plan</h3>${punkte([...P.w.annahmen, ...feste])}${P.w.fehlt.length ? `<h3>Was gerade fehlt</h3>${punkte(P.w.fehlt)}` : ''}<p class="leise" style="margin-top:12px">Der Plan ersetzt keinen ärztlichen Rat.</p>`);
  const inn = $('#blatt .in'); inn.scrollTop = oben;
  const neu = k => { Z.geaendert[k] = true; planNeu(); speichere(); zeichnePlan(); einpassen(); zeigeVorgaben(inn.scrollTop); };
  $('#blatt').querySelectorAll('[data-s] button').forEach(b => b.onclick = () => { const k = b.parentNode.dataset.s, v = klemm(V[k] + +b.dataset.d, 4, k === 'std' ? 20 : 6); V[k] = v; neu(k); });
  $('#blatt').querySelectorAll('[data-k] button').forEach(b => b.onclick = () => { const k = b.parentNode.dataset.k, v = +b.dataset.v, a = ['rad', 'lauf', 'ruhe'].find(x => x !== k && V[x] === v); if (a) { V[a] = V[k]; Z.geaendert[a] = true; } V[k] = v; neu(k); }); // belegter Tag: beide tauschen
  $('#sichern').onclick = sichern; $('#wieder').onclick = () => $('#sicherung').click();
}
$('#vorgaben').onclick = () => zeigeVorgaben();

function krankKlick() {
  const neu = () => { planNeu(); speichere(); zeichnePlan(); einpassen(); };
  if (P.krank) { if (Z.krank.von >= HEUTE) Z.krank = null; else Z.krank.bis = HEUTE; neu(); melde('Schön, dass du wieder da bist. Die nächsten 7 Tage laufen mit halbem Umfang.'); if (!Z.krank) melde('Die Pause ist zurückgenommen.'); return; }
  oeffne(`<h2 style="line-height:44px">Plan pausieren?</h2><p>Ab heute pausieren alle Einheiten. Wenn du wieder fit bist, beginnt der Plan eine Woche lang mit halbem Umfang und ohne Intensives. Verpasstes wird nicht nachgeholt.</p><p style="margin-top:12px;color:#ffb28c">Der Plan ersetzt keinen ärztlichen Rat. Bei Fieber, Brustschmerzen oder anhaltenden Beschwerden geh bitte zu einer Ärztin oder einem Arzt.</p><button class="haupt" id="pausiere">Plan pausieren</button>`);
  $('#pausiere').onclick = () => { Z.krank = { von: HEUTE, bis: null }; neu(); schliesse(); };
}

/* Daten aktualisieren, sichern, wiederherstellen */
$('#laden').onclick = () => $('#export').click();
$('#export').onchange = async e => {
  const F = [...e.target.files]; e.target.value = ''; if (!F.length) return;
  try {
    let neu = []; for (const f of F) for (const t of /\.zip$/i.test(f.name) || /zip/.test(f.type) ? await csvAusZip(await f.arrayBuffer()) : [await f.text()]) neu = vereine(neu, liesDatei(t));
    if (!neu.length) throw new Error('keine Aktivitäten gefunden');
    const vor = eigene ? quelle.akt.length : 0; Z.akt = vereine(Z.akt || [], neu); rechneAlles(); sichtWoche = null; zeichne(); speichere();
    if (speicherOk) melde(`${neu.length} Aktivitäten gelesen, ${Math.max(0, quelle.akt.length - vor)} neu. Dashboard und Plan sind aktualisiert.`);
  } catch (x) { melde('Die Datei passt nicht: ' + x.message + '. Erwartet wird ein CSV- oder Zip-Export von Garmin, Strava oder WHOOP.'); }
};
function sichern() {
  let foto = null; try { foto = localStorage.getItem('training-os-foto'); } catch { }
  const b = new Blob([JSON.stringify({ app: 'training-os', ...Z, akt: eigene ? quelle.akt : null, name: quelle.name || null, foto })], { type: 'application/json' }), a = document.createElement('a'), d = vonNr(HEUTE);
  a.href = URL.createObjectURL(b); a.download = `Training-OS-Sicherung-${d.j}-${String(d.m + 1).padStart(2, '0')}-${String(d.t).padStart(2, '0')}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
$('#sicherung').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    const x = JSON.parse(await f.text()), z = x.app === 'training-os' && pruefeZustand(x); if (!z) throw 0;
    Z = z; if (typeof x.foto === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(x.foto)) zeigeFoto(x.foto, true);
    rechneAlles(); sichtWoche = null; zeichne(); speichere(); schliesse(); if (speicherOk) melde('Wiederhergestellt.');
  } catch { melde('Das ist keine Sicherung aus dieser App.'); }
};

function zeigeAnsicht(plan) {
  planAn = plan; document.body.classList.toggle('plan', plan); $('#ansichtname').textContent = plan ? 'Trainingsplan' : 'Dashboard';
  document.querySelectorAll('button.nav').forEach((b, i) => { const an = (i === 1) === plan; b.classList.toggle('an', an); b.classList.toggle('glas', !an); b.setAttribute('aria-current', an ? 'page' : 'false'); });
  rahmen(); $('#rolle').scrollTop = 0; einpassen();
}
if (!speicherOk) melde('Hier lässt sich nichts speichern. Die App läuft weiter, vergisst aber beim Schließen deine Änderungen.');
