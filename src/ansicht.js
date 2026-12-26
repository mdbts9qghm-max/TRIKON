/* ---------- Teil 7: Plan-Ansicht ---------- */
const FARBE = { lauf: '#F26A2E', rad: '#F5B93A', schwimmen: '#96AACD', kraft: 'rgba(244,241,236,.72)', rennen: '#ffffff' };
const pk = (i, t, re = '') => `<div class="pk"><div class="sym">${ico(i)}</div><h2>${t}</h2>${re ? `<div class="re">${re}</div>` : ''}</div>`;
const dauer = m => m < 60 ? m + ' min' : Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0') + ' h';
const kmText = x => x.km == null ? '' : x.art === 'schwimmen' ? komma(Math.round(x.km * 20) * 50, 0) + ' m' : komma(x.km, x.art === 'rad' ? 0 : 1) + ' km';
let sichtWoche = null;

// Einordnung einer Einheit: War sie locker? Der Puls entscheidet, beim Laufen ohne Puls das Tempo
function bewerte(a, typ) {
  if (!a) return null; const w = P.w, T = w.tempo, nr = isoNr(a.d), art = a.art;
  if (typ === 'test') {
    if (art === 'rad') return w.eich.rad?.d === a.d ? { k: 'gut', kurz: 'gewertet', t: `Test gewertet: Ø-Puls ${Math.round(a.hr)}. Locker heißt auf dem Rad ab jetzt höchstens ${w.pulsRad} bpm.` } : w.eich.rad?.nr > nr ? null : { k: 'hart', kurz: 'nicht gewertet', t: 'Nicht als Test gewertet: Es braucht eine eigene Aufzeichnung über 20 Minuten mit Puls.' };
    if (art === 'schwimmen') return w.eich.schwimmen?.d === a.d ? { k: 'gut', kurz: 'gewertet', t: `Test gewertet: ${mmss(w.eich.schwimmen.s100)} pro 100 m. Locker heißt im Wasser ab jetzt ${mmss(w.tempoS.locker[0])} bis ${mmss(w.tempoS.locker[1])} pro 100 m.` } : w.eich.schwimmen?.nr > nr ? null : { k: 'hart', kurz: 'nicht gewertet', t: 'Nicht als Test gewertet: Es braucht eine eigene Aufzeichnung über 400 m.' };
    return w.stand?.art === 'test' && w.stand.nr === nr && a.km >= 2.9 ? { k: 'gut', kurz: 'gewertet', t: `Test gewertet: 10 km in etwa ${mmss(w.stand.basis)}${w.stand.vorher ? `, vorher ${mmss(w.stand.vorher)}` : ''}. ${w.neu && !w.stand.vorher ? `Locker heißt ab jetzt ${mmss(T.locker[0])} bis ${mmss(T.locker[1])}\u00a0/km${w.pulsLocker ? ` und höchstens ${w.pulsLocker} bpm` : ''}.${w.pulsLocker ? '' : ' Eine Pulsgrenze fehlt noch, weil der Puls im Test fehlt.'}` : 'Deine Tempi sind neu eingestellt.'}` } : w.stand?.abgelehnt.includes(nr) ? { k: 'hart', kurz: 'nicht gewertet', t: 'Nicht als Test gewertet: Dafür war der Puls zu niedrig oder er fehlt. Deine Tempi bleiben, wie sie sind.' } : !(a.km >= 2.9) ? { k: 'hart', kurz: 'zu kurz', t: 'Nicht als Test gewertet: Es fehlt eine Aufzeichnung über 3 km.' } : null;
  }
  if (art === 'schwimmen' || art === 'kraft' || !SPORT[art] || ['schwelle', 'intervall', 'ziel', 'reiz', 'rennen', 'langziel'].includes(typ)) return null;
  const lim = grenzeFuer(w, art), was = art === 'rad' ? ['Fahr lockere Einheiten mit weniger Druck.', 'Rad'] : ['Lauf lockere Einheiten langsamer oder mit Gehpausen.', 'Laufen'];
  if (a.hr && lim) { const h = Math.round(a.hr); return h <= lim ? { k: 'gut', kurz: 'locker', t: `Das war locker: Ø-Puls ${h}, deine Grenze liegt bei ${lim}.` } : h <= lim + 4 ? { k: 'knapp', kurz: 'knapp', t: `Knapp über locker: Ø-Puls ${h}, deine Grenze liegt bei ${lim}.` } : { k: 'hart', kurz: 'zu hart', t: `Nicht mehr locker: Ø-Puls ${h} statt höchstens ${lim}. ${was[0]}` }; }
  if (art === 'lauf' && a.p && T) return a.p >= T.locker[0] ? { k: 'gut', kurz: 'locker', t: `Vom Tempo her locker (${mmss(a.p)}\u00a0/km). Ohne Puls ist das nur grob.` } : { k: 'hart', kurz: 'zu schnell', t: `Schneller als locker: ${mmss(a.p)} statt ${mmss(T.locker[0])} bis ${mmss(T.locker[1])}\u00a0/km. Ohne Puls ist das nur grob.` };
  if (w.neu && (art === 'lauf' ? !w.stand : !w.eich.rad)) return { k: 'offen', kurz: 'erfasst', t: `Ob das locker war, sagt dir die App nach deinem ${art === 'lauf' ? 'Testlauf' : 'Radtest'}.` };
  return null;
}
const testKommt = art => P.vorbei ? null : P.wochen.flatMap(w => w.e).find(x => x.typ === 'test' && x.art === art && x.nr >= HEUTE && !x.fertig && !x.pause);
const einheitZu = a => P.wochen.flatMap(w => w.e).find(y => y.ist && y.ist.d === a.d && y.ist.art === a.art), urteil = a => isoNr(a.d) >= (P.startNr ?? Z.start ?? Infinity) ? bewerte(a, einheitZu(a)?.typ) : null;
const TON = { offen: 'rgba(236,230,220,.72)', gut: '#8fd99a', knapp: '#F5B93A', hart: '#ff9d8d' }, urteilText = u => u ? `<span style="color:${TON[u.k]}">${u.t}</span>` : '';

function pilleEh(x) {
  const u = x.fertig && x.ist ? bewerte(x.ist, x.typ) : null;
  const weg = !x.fertig && (x.pause || x.nr < HEUTE);
  return `<button class="eh${x.fertig ? ' fertig' : ''}${weg ? ' weg' : ''}${x.intensiv ? ' hart' : ''}" data-id="${x.id}" style="--f:${FARBE[x.art]}" aria-label="${SPORT[x.art]}: ${TITEL[x.art + '-' + x.typ]}, ${x.min ? dauer(x.min) : ''}${x.intensiv ? ', intensiv' : ''}${x.fertig ? ', erledigt' : ''}">${ico(x.art)}<span><b>${TITEL[x.art + '-' + x.typ]}</b><span>${x.art === 'rennen' ? '70.3' : x.pause ? 'pausiert' : u ? `${dauer(Math.round(x.ist.min))} · <span style="color:${TON[u.k]}">${u.kurz}</span>` : dauer(x.min) + (x.km ? ' · ' + kmText(x) : '')}</span></span>${x.fertig ? `<i class="ok">${ico('haken')}</i>` : ''}</button>`;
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
  const E = P.vorbei ? [] : P.wochen.flatMap(x => x.e).filter(x => x.nr === HEUTE), naechste = P.vorbei ? null : P.wochen.flatMap(x => x.e).filter(x => x.nr > HEUTE && !x.pause).sort((a, b) => a.nr - b.nr)[0];
  const AT = { rot: ['#ff5d4d', 'Rot', 'weniger, nichts Intensives'], gelb: ['#F5B93A', 'Gelb', 'höchstens 1 mal intensiv'], 'grün': ['#7fcf8a', 'Grün', 'Training wie geplant'] }[P.ampel];
  $('#heute').innerHTML = pk('uhr', 'Heute', `${WT[vonNr(HEUTE).w]}, ${kurz(HEUTE)}`)
    + (AT ? `<div class="amp"><i style="background:${AT[0]};box-shadow:0 0 14px ${AT[0]}"></i><b style="font-weight:500">${AT[1]}, Form ${w.form}</b><span class="leise">${AT[2]}</span></div>` : `<div class="amp leise">${w.neu ? 'Die Ampel startet mit deiner ersten Einheit.' : 'Keine Ampel: Es fehlen Trainingsdaten.'}</div>`)
    + (P.vorbei ? '<div class="nix">Der Plan ist zu Ende. Glückwunsch!</div>' : P.krank ? '<div class="nix">Der Plan pausiert. Er ersetzt keinen ärztlichen Rat.</div>' : E.length ? `<div class="reihe">${E.map(pilleEh).join('')}</div>` : `<div class="nix"><span>${HEUTE < P.startNr ? `Dein Plan startet ${P.startNr === HEUTE + 1 ? 'morgen' : 'am ' + kurz(P.startNr)}.` : 'Heute ist frei.'}${naechste ? `<br><span class="leise">Weiter ${naechste.nr === HEUTE + 1 ? 'morgen' : 'am ' + TAGLANG[vonNr(naechste.nr).w]}: ${TITEL[naechste.art + '-' + naechste.typ]}, ${dauer(naechste.min)}</span>` : ''}</span></div>`)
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

// Alles, was in dieser Woche liegt, auch aus Nachbarwochen hierher Verschobenes
const inWoche = wo => P.wochen.flatMap(w => w.e).filter(x => x.nr >= wo.mo && x.nr < wo.mo + 7);
function istMinuten(wo) { // tatsächlich trainiert: Aktivitäten der Woche plus nur Abgehaktes, zu dem es keine Aktivität gibt
  const E = inWoche(wo), A = P.w.A.filter(a => a.nr >= Math.max(wo.mo, wo.auftakt ? P.startNr ?? wo.mo : wo.mo) && a.nr < wo.mo + 7), frei = A.filter(a => !E.some(x => x.ist === a));
  const nurHaken = E.filter(x => x.fertig && !x.ist).filter(x => { const i = frei.findIndex(a => a.art === x.art); if (i < 0) return true; frei.splice(i, 1); return false; }); // an einem anderen Tag trainiert
  return summe(A, a => a.min) + summe(nurHaken, x => x.min);
}
const sollMinuten = wo => summe(inWoche(wo).filter(x => !x.pause), x => x.min);

function zeichneWoche() {
  const wo = P.wochen[sichtWoche]; if (!wo) { $('#woche').innerHTML = pk('kalender', 'Diese Woche') + '<p>Der Plan ist zu Ende.</p>'; return; }
  const diese = sichtWoche === P.i0 && wo.mo <= HEUTE, art = wo.auftakt ? 'Auftakt' : wo.erholung ? 'Erholungswoche' : wo.halten ? 'Umfang gehalten' : '';
  $('#woche').innerHTML = `<div class="pk"><div class="sym">${ico('kalender')}</div><h2>${diese ? 'Diese Woche' : 'Woche ' + (sichtWoche + 1) + ' von ' + P.wochen.length}</h2><span class="leise" style="white-space:nowrap">${woche(wo.mo)}</span><span class="leise zus" style="white-space:nowrap">${PHASEN[wo.phase]}${art ? ' · ' + art : ''}</span>
    <div class="stunden"><span class="leise">geplant</span> ${std(sollMinuten(wo))} <span class="leise" style="margin-left:10px">${wo.vergangen ? 'tatsächlich' : 'erledigt'}</span> ${wo.mo <= HEUTE ? std(istMinuten(wo)) : '–'}</div>
    <button class="pfeil tipp" aria-label="Woche zurück" ${sichtWoche ? '' : 'disabled'}>${ico('links')}</button><button class="pfeil tipp" aria-label="Woche vor" ${sichtWoche < P.wochen.length - 1 ? '' : 'disabled'}>${ico('rechts')}</button></div>
    <div id="tage">${WT.map((t, i) => { const n = wo.mo + i, e = inWoche(wo).filter(x => x.nr === n).sort((a, b) => (a.zeit ?? 1) - (b.zeit ?? 1)); return `<div class="tagsp${n === HEUTE ? ' jetzt' : ''}" data-nr="${n}"><h3>${t} ${vonNr(n).t}.</h3><div class="li">${e.map(pilleEh).join('') || `<div class="frei">${n < P.startNr ? '–' : 'frei'}</div>`}</div></div>`; }).join('')}</div>`;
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
    s += `<rect x="${l}" y="${u - hh}" width="${b}" height="${hh}" rx="${Math.min(5, b / 2)}" fill="${jetzt ? '#F26A2E' : `rgba(244,232,214,${al})`}" ${jetzt ? 'style="filter:drop-shadow(0 0 8px #F26A2E)"' : ''}><title>${woche(x.mo)}: ${std(m)}</title></rect><rect data-w="${i}" x="${x0(i)}" y="${o - 14}" width="${br}" height="${u - o + 40}" fill="transparent" style="cursor:pointer"/>`;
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

const darfWandern = x => x.art !== 'rennen' && !x.pause && !x.ist && !x.fertig && !P.vorbei;
// Einheit auf einen Tag legen: eigene Woche, Woche davor oder danach, nie in die Vergangenheit und nie ab dem Wettkampftag
function verschiebe(id, nr) {
  const wo = P.wochen.find(w => w.e.some(x => x.id === id)), x = wo?.e.find(x => x.id === id); if (!x || !darfWandern(x)) return false;
  const t = nr - wo.mo; if (nr < Math.max(HEUTE, P.startNr) || nr >= P.rennNr || t < -7 || t > 13) return false;
  if (t === x.tag) delete Z.verschoben[id]; else Z.verschoben[id] = t;
  planNeu(); speichere(); zeichnePlan(); einpassen(); return true;
}
/* Halten und ziehen in der Wochenansicht. Mit dem Finger erst kurz halten, damit Scrollen weiter geht */
let zug = null, zugKlick = 0;
{
  const wo = $('#woche'), ende = () => { if (!zug) return; clearTimeout(zug.uhr); zug.bild?.remove(); zug.el.classList.remove('zieht'); document.querySelectorAll('.ziel').forEach(e => e.classList.remove('ziel')); zug = null; };
  const los = () => { // aufheben
    const r = zug.el.getBoundingClientRect(), k = r.width / zug.el.offsetWidth; zug.an = true; zug.dx = zug.x - r.left; zug.dy = zug.y - r.top; zug.k = k;
    const c = zug.bild = zug.el.cloneNode(true); c.id = 'zug'; c.style.width = zug.el.offsetWidth + 'px'; c.style.height = zug.el.offsetHeight + 'px'; document.body.append(c); zug.el.classList.add('zieht'); zeig();
  };
  const zeig = () => {
    zug.bild.style.transform = `translate(${zug.x - zug.dx}px,${zug.y - zug.dy - 6}px) scale(${zug.k * 1.04})`; document.querySelectorAll('.ziel').forEach(e => e.classList.remove('ziel'));
    const e = document.elementFromPoint(zug.x, zug.y), tag = e?.closest('.tagsp'), pf = e?.closest('.pfeil'), alle = [...wo.querySelectorAll('.pfeil')]; zug.nr = tag ? +tag.dataset.nr : pf ? zug.von + (pf === alle[0] ? -7 : 7) : null; (tag || pf)?.classList.add('ziel');
  };
  wo.addEventListener('pointerdown', e => {
    const el = e.target.closest('#tage .eh'); if (!el || e.button || zug) return; const x = P.wochen.flatMap(w => w.e).find(x => x.id === el.dataset.id); if (!x || !darfWandern(x)) return;
    zug = { el, id: x.id, von: x.nr, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, zeiger: e.pointerId, maus: e.pointerType === 'mouse' }; if (!zug.maus) zug.uhr = setTimeout(() => zug && los(), 280);
  });
  addEventListener('pointermove', e => {
    if (!zug || e.pointerId !== zug.zeiger) return; zug.x = e.clientX; zug.y = e.clientY; const weit = Math.hypot(zug.x - zug.x0, zug.y - zug.y0) > 8;
    if (zug.an) zeig(); else if (weit) { if (zug.maus) los(); else ende(); }
  });
  addEventListener('pointerup', e => {
    if (!zug || e.pointerId !== zug.zeiger) return; const { an, id, nr, von } = zug; ende(); if (!an) return; zugKlick = Date.now(); if (nr == null || nr === von) return;
    if (verschiebe(id, nr)) { const x = P.wochen.flatMap(w => w.e).find(x => x.id === id); melde(`${TITEL[x.art + '-' + x.typ]} liegt jetzt am ${TAGLANG[vonNr(nr).w]}, ${kurz(nr)}.`, 4000); }
    else melde(nr < Math.max(HEUTE, P.startNr) ? 'Dieser Tag liegt schon zurück oder vor deinem Planstart.' : 'Dorthin lässt sich die Einheit nicht legen. Möglich sind ihre eigene Woche und die Woche davor oder danach.');
  });
  addEventListener('pointercancel', ende); addEventListener('blur', ende);
  wo.addEventListener('touchmove', e => { if (zug?.an) e.preventDefault(); }, { passive: false }); wo.addEventListener('contextmenu', e => { if (e.target.closest('.eh')) e.preventDefault(); });
}

function zeigeEinheit(id) {
  const wo = P.wochen.find(w => w.e.some(x => x.id === id)), x = wo?.e.find(x => x.id === id); if (!x) return;
  const D = details(x, P, wo), rennen = x.art === 'rennen', kann = darfWandern(x), wochen = kann ? [-7, 0, 7].map(k => wo.mo + k).filter(m => m + 6 >= HEUTE && m < P.rennNr) : [];
  const hartNeben = x.intensiv && P.wochen.flatMap(w => w.e).some(y => y !== x && y.intensiv && !y.fertig && Math.abs(y.nr - x.nr) < 2), jetztMo = montagVon(HEUTE);
  oeffne(`<div class="kopf"><div class="sym">${ico(x.art)}</div><div><h2>${TITEL[x.art + '-' + x.typ]}</h2><div class="leise">${SPORT[x.art]} · ${TAGLANG[vonNr(x.nr).w]}, ${kurz(x.nr)}${x.zeit != null && !rennen ? ', ' + ZEITEN[x.zeit] : ''}</div></div></div>
    ${rennen ? '' : `<div style="font-size:21px;margin-top:8px">${dauer(x.min)}${x.km ? ` <span class="leise">· etwa ${kmText(x)}</span>` : ''}${x.intensiv ? ' <span style="color:#ffa277">· intensiv</span>' : ''}</div>`}
    ${x.ist ? `<p style="color:#ffb28c">Erfasst: ${istText(x.ist)}</p>${bewerte(x.ist, x.typ) ? `<p>${urteilText(bewerte(x.ist, x.typ))}</p>` : ''}` : ''}
    <h3>Aufbau</h3><ol>${D.aufbau.map(a => `<li>${a}</li>`).join('')}</ol><h3>Zielbereich</h3><p>${D.ziel}</p><h3>Warum heute</h3><p>${D.warum}</p>
    ${D.hinweise.length ? `<h3>Hinweis</h3>${D.hinweise.map(h => `<p>${h}</p>`).join('')}` : ''}
    ${kann ? `<h3>Verschieben</h3>${wochen.map(m => `<p class="leise" style="margin-top:8px">${m === jetztMo ? 'Diese Woche' : m === jetztMo + 7 ? 'Nächste Woche' : woche(m)}</p><div class="wahl">${WT.map((t, i) => `<button data-nr="${m + i}" aria-label="auf ${t}, ${kurz(m + i)} verschieben" class="${x.nr === m + i ? 'an' : ''}" ${m + i < Math.max(HEUTE, P.startNr) || m + i >= P.rennNr ? 'disabled' : ''}>${t}<small>${vonNr(m + i).t}.</small></button>`).join('')}</div>`).join('')}${x.nr !== wo.mo + x.tag ? `<button class="neben" id="zurueck">Zurück auf den Vorschlag: ${WT[x.tag]}, ${kurz(wo.mo + x.tag)}</button>` : ''}<p class="leise" style="margin-top:8px">In der Wochenansicht kannst du Einheiten auch halten und auf einen anderen Tag ziehen.</p>${hartNeben ? '<p style="color:var(--am);margin-top:6px">Damit liegen zwei intensive Einheiten zu dicht beieinander. Besser ist ein Tag Abstand.</p>' : ''}` : ''}
    ${x.pause || rennen ? '' : `<button class="haupt" id="abhaken">${x.fertig ? 'Haken entfernen' : 'Als erledigt abhaken'}</button>${x.ist || x.nr > HEUTE ? '' : '<button class="neben" id="werte">Mit Dauer, Distanz und Puls eintragen</button>'}`}`, FARBE[x.art]);
  if ($('#werte')) $('#werte').onclick = () => zeigeEingabe(x);
  const neu = () => { planNeu(); speichere(); zeichnePlan(); einpassen(); };
  if ($('#abhaken')) $('#abhaken').onclick = () => { const an = !x.fertig; if (an === !!x.ist) delete Z.haken[id]; else Z.haken[id] = an; neu(); schliesse(); };
  $('#blatt').querySelectorAll('.wahl [data-nr]').forEach(b => b.onclick = () => { verschiebe(id, +b.dataset.nr); zeigeEinheit(id); });
  if ($('#zurueck')) $('#zurueck').onclick = () => { verschiebe(id, wo.mo + x.tag); zeigeEinheit(id); };
}
$('#buehne').addEventListener('click', e => { const b = e.target.closest('.eh'); if (b && Date.now() - zugKlick > 350) zeigeEinheit(b.dataset.id);
  const w = e.target.closest('[data-w]'); if (w) { sichtWoche = +w.dataset.w; zeichnePlan(); einpassen(); $('#woche').scrollIntoView({ block: 'nearest', behavior: RUHIG ? 'auto' : 'smooth' }); } // Balken antippen: diese Woche zeigen
});

/* Training von Hand eintragen, über den Plus-Knopf oder aus einer Einheit heraus */
const istText = a => [dauer(Math.round(a.s / 60)), a.km ? (a.art === 'schwimmen' ? komma(a.km * 1000, 0) + ' m' : komma(a.km, 2) + ' km') : '', a.hr ? komma(a.hr, 0) + ' bpm' : ''].filter(Boolean).join(' · ');
const isoTag = n => { const d = vonNr(n); return `${d.j}-${String(d.m + 1).padStart(2, '0')}-${String(d.t).padStart(2, '0')}`; };
function zeigeEingabe(x) {
  let art = x ? x.art : 'lauf'; const jetzt = new Date(), hand = (Z.akt || []).filter(a => a.q === 'h').slice(-5).reverse();
  const feld = (id, t, attr, k = '') => `<label class="${k}">${t}<input id="f-${id}" ${attr}></label>`, z = 'type="text" inputmode="numeric" autocomplete="off" maxlength="3"';
  const uhr = x && x.zeit != null && x.nr < HEUTE ? ['08:00', '12:00', '18:00'][x.zeit] : String(jetzt.getHours()).padStart(2, '0') + ':' + String(jetzt.getMinutes()).padStart(2, '0');
  oeffne(`<h2 style="line-height:44px">Training eintragen</h2>${eigene ? '' : '<p class="leise">Mit deinem ersten eigenen Training verschwinden die Beispieldaten. Lade am besten zuerst deinen Export.</p>'}
    <div class="wahl" id="f-art" role="group" aria-label="Sportart">${['lauf', 'rad', 'schwimmen', 'kraft'].map(a => `<button data-a="${a}" style="height:66px">${ico(a)}${SPORT[a]}</button>`).join('')}</div>
    <div class="felder">${feld('tag', 'Datum', `type="date" value="${isoTag(x ? x.nr : HEUTE)}" max="${isoTag(HEUTE)}"`, 'halb')}${feld('uhr', 'Beginn', `type="time" value="${uhr}"`, 'halb')}
      ${feld('h', 'Stunden', z + ' placeholder="0"')}${feld('min', 'Minuten', z + ' placeholder="0"')}${feld('sek', 'Sekunden', z + ' placeholder="0"')}
      ${feld('km', '<span id="f-kmt"></span>', 'type="text" inputmode="decimal" autocomplete="off" maxlength="7" placeholder="falls bekannt"', 'halb')}${feld('hr', 'Ø-Puls in bpm', z + ' placeholder="falls bekannt"', 'halb')}</div>
    <p id="fehler" role="alert"></p><button class="haupt" id="speichern" style="margin-top:4px">Eintragen</button>
    <p class="leise" style="margin-top:12px">Ohne Distanz fehlt eine Einheit in Galaxie und Ghost Mode. Mit Puls erkennt die App, ob sie locker war. Kommt dasselbe Training später per Garmin-Export, ersetzt es diesen Eintrag.</p>
    ${hand.length ? `<h3>Zuletzt von Hand eingetragen</h3>${hand.map((a, i) => `<div class="alt"><span>${WT[vonNr(isoNr(a.d)).w]}, ${kurz(isoNr(a.d))} · ${SPORT[a.art]}<br><span class="leise">${istText(a)}</span></span><button data-weg="${i}">Löschen</button></div>`).join('')}` : ''}`);
  const f = k => $('#f-' + k), waehle = a => { art = a; $('#f-art').querySelectorAll('button').forEach(b => { b.classList.toggle('an', b.dataset.a === a); b.setAttribute('aria-pressed', b.dataset.a === a); }); f('kmt').textContent = a === 'schwimmen' ? 'Distanz in Metern' : 'Distanz in km'; f('km').closest('label').style.display = a === 'kraft' ? 'none' : ''; };
  $('#f-art').querySelectorAll('button').forEach(b => b.onclick = () => waehle(b.dataset.a)); waehle(art);
  const neuRechnen = () => { if (Z.akt && !Z.akt.length) Z.akt = null; rechneAlles(); zeichne(); speichere(); };
  $('#blatt').querySelectorAll('[data-weg]').forEach(b => b.onclick = () => { // erst nach Bestätigung löschen
    if (!b.dataset.sicher) { b.dataset.sicher = 1; b.textContent = 'Wirklich?'; b.style.color = '#ff9d8d'; return; }
    const a = hand[+b.dataset.weg]; Z.akt = Z.akt.filter(y => y !== a); neuRechnen(); zeigeEingabe(); melde('Der Eintrag ist gelöscht.');
  });
  $('#speichern').onclick = () => {
    const e = lesEingabe(art, Object.fromEntries(['tag', 'uhr', 'h', 'min', 'sek', 'km', 'hr'].map(k => [k, f(k).value])));
    $('#blatt').querySelectorAll('.falsch').forEach(i => i.classList.remove('falsch'));
    if (e.fehler) { $('#fehler').textContent = e.fehler; e.felder.forEach(k => f(k).classList.add('falsch')); f(e.felder[0]).focus(); return; }
    const vorhanden = eigene && quelle.akt.some(a => a.d === e.akt.d && a.art === e.akt.art && a.q === 'h');
    Z.akt = vereine(Z.akt || [], [e.akt]); if (x) delete Z.haken[x.id]; neuRechnen(); schliesse();
    const da = quelle.akt.some(a => a.q === 'h' && a.d === e.akt.d && a.art === e.akt.art), ein = P.wochen.flatMap(w => w.e).find(y => y.ist && y.ist.q === 'h' && y.ist.d === e.akt.d && y.ist.art === e.akt.art);
    if (!speicherOk) return; // der Hinweis zum Speicher steht schon da
    if (quelle.ab && isoNr(e.akt.d) < quelle.ab) return melde(`Gespeichert, aber ausgeblendet: Dein Dashboard zählt erst ab ${kurz(quelle.ab)}.`, 9000);
    melde(!da ? 'Dieses Training steht schon mit genaueren Werten in deinen Daten, darum zählt der Eintrag nicht extra.' : (vorhanden ? 'Eintrag ersetzt: ' : 'Eingetragen: ') + istText(e.akt) + (ein ? `. Im Plan abgehakt: ${TITEL[ein.art + '-' + ein.typ]}.` : '.') + (urteil(e.akt) ? ' ' + urteil(e.akt).t : ''), 9000);
  };
}
// Prüft die Eingaben und macht daraus eine Aktivität
function lesEingabe(art, v) {
  const nein = (fehler, ...felder) => ({ fehler, felder }), ganz = s => s.trim() === '' ? 0 : /^\d+$/.test(s.trim()) ? +s : NaN;
  if (!/^\d{4}-\d\d-\d\d$/.test(v.tag)) return nein('Bitte gib ein Datum an.', 'tag');
  if (isoNr(v.tag) > HEUTE) return nein('Das Datum liegt in der Zukunft.', 'tag'); if (v.tag < '2000') return nein('Bitte prüf das Datum.', 'tag');
  if (!/^\d\d:\d\d/.test(v.uhr)) return nein('Bitte gib an, wann du begonnen hast.', 'uhr');
  const [h, m, s] = [ganz(v.h), ganz(v.min), ganz(v.sek)], sek = h * 3600 + m * 60 + s;
  if (!Number.isFinite(sek)) return nein('Die Dauer braucht ganze Zahlen.', 'h', 'min', 'sek'); if (sek < 60) return nein('Bitte gib eine Dauer von mindestens einer Minute an.', 'min'); if (sek > 86400) return nein('Die Dauer ist länger als ein Tag.', 'h', 'min');
  let km = null; if (art !== 'kraft' && v.km.trim()) {
    const t = v.km.trim(); km = art === 'schwimmen' ? (/^\d{1,3}\.\d{3}$/.test(t) ? +t.replace('.', '') : zahl(t)) / 1000 : /^\d+([.,]\d+)?$/.test(t) ? +t.replace(',', '.') : NaN;
    if (!(km > 0)) return nein('Die Distanz ist keine gültige Zahl.', 'km');
    const v1 = km / sek * 3600, [lo, hi, wort] = { lauf: [2, 25, 'Laufen'], rad: [4, 80, 'Rad'], schwimmen: [.4, 7.5, 'Schwimmen'] }[art];
    if (v1 < lo || v1 > hi) return nein(`Distanz und Dauer ergeben ${komma(v1)} km/h. Das passt nicht zu ${wort}, bitte prüf beides.`, 'km', 'min');
  }
  const hr = v.hr.trim() ? ganz(v.hr) : null; if (hr != null && !(hr >= 40 && hr <= 230)) return nein('Der Puls muss zwischen 40 und 230 liegen.', 'hr');
  return { akt: { d: `${v.tag}T${v.uhr.slice(0, 5)}`, art, km: km == null ? null : +km.toFixed(3), s: sek, hr, mx: null, ...(art === 'lauf' && km ? { p: Math.round(sek / km) } : {}), q: 'h' } };
}

function zeigeVorgaben(oben = 0) {
  const V = Z.vorgaben, an = k => Z.geaendert[k] ? '' : '<em>Annahme</em>', tag = (k, t) => `<div class="zeile"><span>${t}</span>${an(k)}</div><div class="wahl" data-k="${k}">${WT.map((x, i) => `<button data-v="${i}" class="${V[k] === i ? 'an' : ''}">${x}</button>`).join('')}</div>`;
  const stufe = (k, t, w) => `<div class="zeile"><span>${t}<br>${an(k)}</span><div class="stufe" data-s="${k}"><button data-d="-1" aria-label="weniger">−</button><b>${w}</b><button data-d="1" aria-label="mehr">+</button></div></div>`;
  const punkte = a => `<ol>${a.map(x => `<li>${x}</li>`).join('')}</ol>`;
  const feste = [`Wechselzeiten zusammen ${ZIEL.wechsel[0]} bis ${ZIEL.wechsel[1]} Minuten.`, `Zeitlimits nach dem Stand von ${ZIEL.limitStand}.`, ...(P.w.neu ? ['Locker heißt beim Laufen 20 bis 30 % langsamer als dein 10-km-Tempo und höchstens 76 bis 80 % des Höchstpulses, auf dem Rad höchstens 85 % des Pulses im Radtest, im Wasser 10 bis 18 % langsamer als über 400 m.', 'Fehlt der Höchstpuls im Testlauf, gilt der Ø-Puls als 93 % davon.'] : ['„Locker“ heißt im Pulsvergleich: Ø-Puls bis 80 % deines höchsten Pulses.']), 'Schaffst du über mehrere Wochen weniger als 80 % der geplanten Minuten, geht der Umfang vom tatsächlichen Stand weiter.', 'Wochenaufbau: In den ersten Wochen 2 mal Schwimmen und 2 mal Laufen, danach je 3 mal, dazu 3 mal Rad. Beim Rad eine lockere, eine harte und eine lange Einheit bis 3 Stunden, beim Laufen eine lockere und eine lange, die dritte wechselt zwischen Tempo und Lauf nach dem Rad.', 'Die Läufe kommen zuerst in die Woche, die übrige Zeit teilen sich Rad und Schwimmen.', ...(V.weit > 22 ? ['In den 6 Wochen vor dem Wettkampf ist der lange Lauf höchstens 22 km lang, dafür wird die lange Radeinheit länger.'] : [])];
  oeffne(`<h2 style="line-height:44px">Vorgaben</h2>${stufe('std', 'Höchstens Stunden pro Woche', V.std + ' h')}${stufe('tage', 'Trainingstage pro Woche', V.tage)}${stufe('lang', 'Langer Lauf beginnt bei', V.lang + ' km')}${stufe('weit', 'Längster Lauf im Plan', V.weit + ' km')}${gipfel(P).km < V.weit - .5 && !P.vorbei ? `<p class="leise">Mit diesen Vorgaben sind bis zum Wettkampf ${komma(gipfel(P).km)} km drin.</p>` : ''}${P.w.langStart < V.lang ? `<p class="leise">Zurzeit ${komma(P.w.langStart)} km, weil dein längster Lauf vor dem Planstart nicht weiter war. Änderst du den Wert, gilt deiner.</p>` : ''}${tag('rad', 'Lange Radeinheit')}${tag('lauf', 'Langer Lauf')}${tag('ruhe', 'Ruhetag')}
    ${P.weg?.length ? `<p style="color:var(--am);margin-top:12px">Mit diesen Vorgaben ist kein Platz für ${P.weg.join(', ').replace(/, ([^,]*)$/, ' und $1')}.</p>` : ''}
    <h3>Neustart</h3><p class="leise">${!eigene ? 'Lade zuerst deine Daten, dann kannst du hier festlegen, ab wann das Dashboard neu zählt.' : Z.neu ? `Das Dashboard zählt ab ${kurz(Z.neu)} ${vonNr(Z.neu).j}. Ältere Trainings sind ausgeblendet und fließen nirgends ein.` : 'Das Dashboard zählt alle Trainings. Mit einem Neustart beginnt es bei null, und ältere Trainings sind ausgeblendet.'}</p>
    ${eigene ? `<div class="felder" style="margin-top:4px"><label style="grid-column:1/-1">Neu zählen ab<input id="f-neu" type="date" value="${isoTag(Z.neu || HEUTE + 1)}" max="${isoTag(HEUTE + 28)}"></label></div><button class="neben" id="b-neustart">${Z.neu ? 'Datum ändern' : 'Neu starten'}</button>${Z.neu ? '<button class="neben" id="b-alles">Ältere Trainings wieder zeigen</button>' : ''}<p class="leise" style="margin-top:8px">Liegt der Tag heute oder später, beginnt auch der Plan dort neu, und gesetzte Haken verschwinden.</p>` : ''}
    <h3>Deine Daten auf diesem Gerät</h3><p class="leise">${eigene ? (quelle.zeigt.length ? `Stand: letztes Training vom ${kurz(isoNr(quelle.zeigt.at(-1).d))} ${quelle.zeigt.at(-1).d.slice(0, 4)}. ` : 'Seit deinem Start ist noch nichts eingetragen. ') : 'Zurzeit siehst du Beispieldaten. '}${speicherOk ? 'Alles bleibt in diesem Browser.' : 'Hier lässt sich nichts speichern, sichere deshalb als Datei.'}</p>
    <div class="zwei"><button id="sichern">Sichern</button><button id="wieder">Wiederherstellen</button></div>
    <h3>Annahmen im Plan</h3>${punkte([...P.w.annahmen, ...feste])}${P.w.fehlt.length ? `<h3>Was gerade fehlt</h3>${punkte(P.w.fehlt)}` : ''}<p class="leise" style="margin-top:12px">Der Plan ersetzt keinen ärztlichen Rat.</p>`);
  const inn = $('#blatt .in'); inn.scrollTop = oben;
  const neu = k => { Z.geaendert[k] = true; planNeu(); speichere(); zeichnePlan(); einpassen(); zeigeVorgaben(inn.scrollTop); };
  $('#blatt').querySelectorAll('[data-s] button').forEach(b => b.onclick = () => { const k = b.parentNode.dataset.s, v = klemm(V[k] + +b.dataset.d, { lang: 5, weit: 18 }[k] ?? 4, { std: 20, tage: 6, lang: 18, weit: 42 }[k]); V[k] = v; neu(k); });
  $('#blatt').querySelectorAll('[data-k] button').forEach(b => b.onclick = () => { const k = b.parentNode.dataset.k, v = +b.dataset.v, a = ['rad', 'lauf', 'ruhe'].find(x => x !== k && V[x] === v); if (a) { V[a] = V[k]; Z.geaendert[a] = true; } V[k] = v; neu(k); }); // belegter Tag: beide tauschen
  const start = n => { setzeNeustart(n); sichtWoche = null; rechneAlles(); zeichne(); speichere(); schliesse(); if (speicherOk) melde(n ? `Das Dashboard zählt jetzt ab ${kurz(n)}. Alles davor ist ausgeblendet.` : 'Das Dashboard zählt wieder alle Trainings.'); };
  if ($('#b-neustart')) $('#b-neustart').onclick = () => { const v = $('#f-neu').value, n = /^20\d\d-\d\d-\d\d$/.test(v) ? isoNr(v) : NaN; if (!(n <= HEUTE + 28)) { $('#f-neu').classList.add('falsch'); return melde('Bitte wähl ein Datum bis höchstens vier Wochen im Voraus.'); } start(n); };
  if ($('#b-alles')) $('#b-alles').onclick = () => start(0);
  $('#sichern').onclick = sichern; $('#wieder').onclick = () => $('#sicherung').click();
}
$('#vorgaben').onclick = () => zeigeVorgaben();

/* Blätter hinter den übrigen Knöpfen und Karten */
const LADEN = '<button class="haupt" id="b-wieder">Sicherung laden (.json)</button><button class="neben" id="b-export">Export von Garmin oder WHOOP laden</button>';
function ladeKnoepfe() { if ($('#b-wieder')) $('#b-wieder').onclick = () => $('#sicherung').click(); if ($('#b-export')) $('#b-export').onclick = () => $('#export').click(); if ($('#b-neu')) $('#b-neu').onclick = () => zeigeEingabe(); }
function zeigeBeispiel() {
  oeffne(`<h2 style="line-height:44px">Das sind noch nicht deine Daten</h2><p>Die Trainings und der Plan sind erfunden und zeigen nur, wie die App aussieht. Deine Trainings stecken absichtlich nicht in der Webseite, weil jeder sie öffnen kann.</p>
    <p style="margin-top:10px">Lade einmal deine Sicherung oder einen Export. Dann rechnet alles mit deinen Werten, und sie bleiben auf diesem Gerät.</p>${LADEN}`); ladeKnoepfe();
}
$('#beispiel').onclick = zeigeBeispiel; $('#signet').onclick = () => zeigeAnsicht(false);
function zeigeProfil() {
  oeffne(`<h2 style="line-height:44px">Name und Daten</h2><div class="felder" style="margin-top:4px"><label style="grid-column:1/-1">Dein Name<input id="f-name" type="text" maxlength="24" autocomplete="off"></label></div><button class="neben" id="b-name">Name speichern</button>
    <p class="leise" style="margin-top:12px">${eigene ? 'Die App rechnet mit deinen Daten.' : 'Zurzeit siehst du Beispieldaten.'}</p>${LADEN}`); ladeKnoepfe();
  $('#f-name').value = (quelle.name || '').trim(); $('#b-name').onclick = () => { Z.name = $('#f-name').value.trim() || null; rechneAlles(); zeichne(); speichere(); schliesse(); };
}
const liste = A => A.map(a => `<li>${WT[vonNr(isoNr(a.d)).w]}, ${kurz(isoNr(a.d))}: ${SPORT[a.art]}<br><span class="leise">${istText(a)}</span>${urteil(a) ? `<br>${urteilText(urteil(a))}` : ''}</li>`).join('');
function zeigeTrainings() {
  const A = quelle.zeigt.filter(a => SPORT[a.art]).reverse().slice(0, 30);
  oeffne(`<h2 style="line-height:44px">Deine Trainings</h2><button class="haupt" id="b-neu" style="margin-top:6px">Training eintragen</button><button class="neben" id="b-export">Export laden</button><h3>${quelle.ab ? (quelle.ab > HEUTE ? 'Ab ' : 'Seit ') + kurz(quelle.ab) : eigene ? 'Zuletzt' : 'Zuletzt (Beispieldaten)'}</h3>${A.length ? `<ol>${liste(A)}</ol>` : '<p>Noch keine Trainings.</p>'}`); ladeKnoepfe();
}
function standText() {
  const s = P.w.stand, test = testKommt('lauf'), pr = Math.round((s.ef - 1) * 100);
  return `Dein Stand liegt bei ${mmss(s.s)} auf 10 km. Ausgangspunkt ist ${s.art === 'test' ? `dein Testlauf vom ${kurz(s.nr)}` : 'dein Training vor dem Planstart'}. ${pr > 0 ? `Du läufst bei gleichem Puls ${pr} % schneller, das ist eingerechnet. ` : ''}${s.schneller ? 'Schnellere Läufe seitdem sind eingerechnet. ' : ''}Lockere Läufe machen das Tempo nicht langsamer.${test ? ` Der nächste Testlauf steht am ${kurz(test.nr)} im Plan.` : ''}`;
}
function zeigePuls() {
  const U = W.puls, f = W.form, w = P.w, t = w.tempo, folgt = (art, was) => { const x = testKommt(art), wie = art === 'schwimmen' ? 'Schwimm so ruhig, dass du nicht außer Atem kommst.' : 'Du kannst dabei in ganzen Sätzen reden.'; return x ? `${was} am ${TAGLANG[vonNr(x.nr).w]}, ${kurz(x.nr)}, misst es. Bis dahin gilt: ${wie}` : 'Hier zählt dein Gefühl: ' + wie; };
  const z = (art, s) => `<li style="--f:${FARBE[art]}"><b style="font-weight:600">${SPORT[art]}</b><br>${s}</li>`;
  oeffne(`<h2 style="line-height:44px">Puls und Form</h2><h3>Was für dich locker ist</h3><ol>${z('lauf', t ? `${mmss(t.locker[0])} bis ${mmss(t.locker[1])}\u00a0/km${w.pulsLocker ? `, höchstens ${w.pulsLocker} bpm` : ''}` : folgt('lauf', 'Dein Testlauf'))}${z('rad', w.pulsRad ? `höchstens ${w.pulsRad} bpm${w.neu && !w.eich.rad ? `, vorläufig aus dem Testlauf abgeleitet${testKommt('rad') ? `. Dein Radtest am ${kurz(testKommt('rad').nr)} misst es genau` : ''}` : ''}` : folgt('rad', 'Dein Radtest'))}${z('schwimmen', w.tempoS ? `${mmss(w.tempoS.locker[0])} bis ${mmss(w.tempoS.locker[1])} pro 100 m` : folgt('schwimmen', 'Dein Schwimmtest'))}</ol>
    ${w.stand ? `<h3>Worauf das Lauftempo beruht</h3><p>${standText()}</p>` : ''}
    <h3>Puls</h3><p>${!U ? 'Noch keine Einheit mit Puls.' : `${woche(U.m)} lag dein Puls im Schnitt bei ${komma(U.schnitt, 0)} bpm${W.sicht === 'alle' ? '' : ' (' + SPORT[W.sicht] + ')'}. Die Karte zeigt je Wochentag den niedrigsten und höchsten Durchschnitt.`}</p>
    <h3>Form</h3><p>${f.da ? `${komma(f.skala, 0)} von 100, ${f.wort}. ` : ''}Unter 25 bist du erschöpft, ab 50 bereit, ab 75 ausgeruht. Die Zahl vergleicht dein Training der letzten Tage mit dem der letzten Wochen, über alle Sportarten.</p>`);
}
const KARTEN = {
  aktiv: () => ['Aktivität', 'Die Balken zeigen, an welchem Tag und zu welcher Tageszeit du trainiert hast. Je länger der Balken, desto länger die Einheit. Orange ist Laufen, Gelb Rad, Blau Schwimmen.', `<h3>${W.aktiv.diese ? 'Diese Woche' : woche(W.aktiv.mo)}</h3><ol>${liste(W.aktiv.W) || '<li>Noch keine Einheit.</li>'}</ol>`],
  dna: () => ['Performance DNA', 'Fitness ist dein Training der letzten Wochen, Ermüdung das der letzten Tage, über alle Sportarten. Je weiter die Stränge auseinanderliegen, desto größer ist dein Rückstand an Erholung.', `<h3>Form heute</h3><p>Fitness minus Ermüdung. Über null bist du erholt, unter null trägst du Müdigkeit mit.${W.ab ? ' Beide beginnen bei 80 % vom Startumfang deines Plans.' : ''}</p>`],
  geist: () => { const G = W.geist[GEIST], V = VERGLEICH[GEIST], strecke = k => GEIST === 'schwimmen' ? komma(k * 1000, 0) + ' m' : komma(k) + ' km';
    let v = null; const Z = G.wochen.map(w => { const d = w.s && v ? Math.round(v) - Math.round(w.s) : null; if (w.s) v = w.s; return `<li>${woche(w.mo)}: ${w.n ? `${strecke(w.km)} in ${dauer(Math.round(w.min))}` : 'nichts'}${w.s ? `<br><span class="leise">${V.t} in ${mmss(w.s)}</span>${d == null ? '' : ` <span style="color:${d >= 0 ? TON.gut : TON.hart}">${vz(d, mmss)}</span>`}` : w.n ? '<br><span class="leise">zu kurz, ohne Distanz oder ohne Puls, darum kein Vergleich</span>' : ''}</li>`; }).reverse().slice(0, 12).join('');
    return ['Ghost Mode: ' + SPORT[GEIST], `Jede Woche trittst du gegen deine letzte Woche mit ${SPORT[GEIST]} an. ${GEIST === 'schwimmen' ? 'Verglichen wird dein Tempo samt Pausen, umgerechnet auf 1.000 m. Der Puls zählt hier nicht, weil Uhren ihn im Wasser schlecht messen.' : `Verglichen wird, wie lange du ${G.lim ? `bei Puls ${G.lim}` : 'bei gleichem Puls'} für ${V.t} brauchen würdest. So ist auch lockeres Training fair vergleichbar.`} Tests zählen nicht mit.`,
      `<h3>Woche für Woche</h3><ol>${Z || '<li>Noch keine Woche.</li>'}</ol><h3>Gut zu wissen</h3><p>${{ lauf: 'Hitze, Höhenmeter und wenig Schlaf verändern den Puls.', rad: 'Wind, Höhenmeter und Verkehr verändern das Tempo auf dem Rad stark.', schwimmen: 'Technikübungen und lange Pausen machen eine Woche langsamer.' }[GEIST]} Einzelne Wochen schwanken darum, wichtig ist die Richtung über mehrere Wochen.</p>`]; },
  welle: () => ['Training Soundwave', 'Jeder Strich ist eine Einheit. Je höher der Strich, desto größer die Belastung. Die härtesten leuchten.', W.jahr.length ? `<h3>Deine längsten Einheiten</h3><ol>${liste([...W.jahr].sort((a, b) => b.min - a.min).slice(0, 5))}</ol>` : ''],
};
for (const k of ['aktiv', 'dna', 'puls', 'geist', 'welle', 'form']) {
  const e = $('#' + k), auf = () => { if (!KARTEN[k]) return zeigePuls(); const [t, s, mehr] = KARTEN[k](); oeffne(`<h2 style="line-height:44px">${t}</h2><p>${s}</p>${mehr}`); };
  e.tabIndex = 0; e.setAttribute('role', 'button'); e.onclick = auf; e.onkeydown = x => { if (x.key === 'Enter' || x.key === ' ') { x.preventDefault(); auf(); } };
}
document.addEventListener('touchstart', () => { }, { passive: true }); // Safari zeigt gedrückte Knöpfe nur mit Touch-Empfänger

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
    const vor = eigene ? quelle.akt.length : 0; Z.akt = vereine(Z.akt || [], neu); rechneAlles(); sichtWoche = null; zeichne(); speichere(); schliesse();
    const letzterL = quelle.akt.filter(a => a.art === 'lauf').at(-1), juengster = letzterL && neu.some(a => a.d === letzterL.d) ? urteil(letzterL) : null;
    if (speicherOk) melde(`${neu.length} Aktivitäten gelesen, ${Math.max(0, quelle.akt.length - vor)} neu. Dashboard und Plan sind aktualisiert.` + (juengster ? ` Letzter Lauf: ${juengster.t}` : ''), 9000);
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
  document.querySelectorAll('button.nav').forEach((b, i) => { const an = (i === 1) === plan && i < 2; b.classList.toggle('an', an); b.classList.toggle('glas', !an); b.setAttribute('aria-current', an ? 'page' : 'false'); });
  rahmen(); $('#rolle').scrollTop = 0; einpassen();
}
if (!speicherOk) melde('Hier lässt sich nichts speichern. Die App läuft weiter, vergisst aber beim Schließen deine Änderungen.');
