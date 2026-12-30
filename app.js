import {S, G, B, ORDNER, NetzFehler, lade, lege, liesGit, gitUrl, kuerzel} from './speicher.js';
'use strict';
const $ = (s, w = document) => w.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const nfc = s => String(s ?? '').normalize('NFC');

/* ---------- Datum, immer lokal ---------- */
const zwei = n => String(n).padStart(2, '0');
const iso = d => d.getFullYear() + '-' + zwei(d.getMonth() + 1) + '-' + zwei(d.getDate());
const heute = () => iso(new Date());
const tag = s => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(s || ''); return m ? new Date(+m[1], m[2] - 1, +m[3], 12) : null; };
const plus = (s, n) => { const d = tag(s); d.setDate(d.getDate() + n); return iso(d); };
const wtag = s => (tag(s).getDay() + 6) % 7;
const montag = s => plus(s, -wtag(s));
const TK = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'], TL = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
const MON = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const dk = s => { const d = tag(s); return d ? d.getDate() + '.' + (d.getMonth() + 1) + '.' : ''; };
const minu = t => { const m = /^(\d\d?):(\d\d)$/.exec(t || ''); return m ? +m[1] * 60 + +m[2] : null; };
const zeit = m => zwei(Math.floor(m / 60)) + ':' + zwei(m % 60);
const LEKTIONEN = [['08:00', '09:35'], ['09:55', '11:30'], ['11:40', '13:15'], ['14:20', '15:55']];

/* ---------- Farben und Material ---------- */
const FARBEN = {rot: '#9c3626', blau: '#25528c', violett: '#5f4590', petrol: '#14635f', gruen: '#33683a', ocker: '#7d5400', beere: '#94355f'};
const FNAME = {rot: 'Rot', blau: 'Blau', violett: 'Violett', petrol: 'Petrol', gruen: 'Grün', ocker: 'Ocker', beere: 'Beere'};
const REI = ['planung', 'theorie', 'arbeitsblatt', 'loesungen', 'bild'];
const ART = {planung: 'die', theorie: 'die', arbeitsblatt: 'das', loesungen: 'die'};
const VO = {
  planung: {f: [['thema', 'Thema', 'Worum geht es genau?'], ['ein', 'Einstieg', 'Deine Idee, falls du schon eine hast'], ['wu', 'Wünsche', 'Unbedingt dabei, auf keinen Fall']], w: ['Kahoot', ['Keines', 'Am Anfang', 'Am Schluss'], 1]},
  theorie: {w: ['Dazu', ['Kurz überprüft', 'Food for Thought', 'Mehr Beispiele']]},
  arbeitsblatt: {w: ['Dazu', ['Entdeckungsaufgabe', 'Zusatzaufgaben', 'Aus dem Fundus']]},
  loesungen: {w: ['Dazu', ['Ganzer Rechenweg', 'Typische Fehler']]},
  Folien: {w: ['Dazu', ['Timer', 'Sprechernotizen']]}, Tafelbild: {w: ['Dazu', ['Graph', 'Fehler in Rot']]},
  um: {f: [['wu', 'Änderung', 'Was soll anders werden?']]}
};
const MUSTER = {planung: /lehrperson|lektionsplan|planung|konzept/i, theorie: /theorie|skript/i, arbeitsblatt: /arbeitsblatt|aufgabenblatt|auftrag|werkstatt/i, loesungen: /muster|l(ö|oe)sung/i, Folien: /folien|\.pptx$/i, Tafelbild: /tafel/i};
const nachTitel = (a, b) => (a.kopf.titel || '').localeCompare(b.kopf.titel || '', 'de', {numeric: true});
const klassen = () => S.alle('klasse').sort(nachTitel), faecher = () => S.alle('fach').sort(nachTitel);
const kl = l => S.hol(l?.kopf.klasse) || {kopf: {titel: '?', farbe: 'ocker'}};
const farbe = l => FARBEN[kl(l).kopf.farbe] || FARBEN.ocker;
const fachVon = l => S.hol(kl(l).kopf.fach) || {kopf: {}};
const bildName = l => fachVon(l).kopf.bild === 'Tafelbild' ? 'Tafelbild' : 'Folien';
const mName = (l, m) => m === 'bild' ? bildName(l) : {planung: 'Lektionsplanung', theorie: 'Theorie', arbeitsblatt: 'Arbeitsblatt', loesungen: 'Lösungen'}[m];
const links = (l, m) => [].concat(l.kopf[m] || []).filter(x => /^https:\/\//.test(x));
const da = (l, m) => !!l.kopf[m] && !!String(l.kopf[m]).length;
const zustand = (l, m) => da(l, m) ? 'voll' : m !== 'planung' && !da(l, 'planung') ? 'wartet' : 'leer';
const bereit = l => REI.every(m => da(l, m));

/* ---------- Kapitel: Lektionsthemen in Reihenfolge, Zeitraum pro Klasse ---------- */
const kapitelVon = klasse => { const f = S.hol(klasse)?.kopf.fach; return f ? S.alle('kapitel').filter(x => x.kopf.fach === f).sort(nachTitel) : []; };
const themen = x => [].concat(x?.kopf.themen || []).filter(Boolean);
const zFeld = klasse => 'zeit-' + kuerzel(klasse.split('/').pop());
const zeitraum = (x, klasse) => { const m = /^(\d{4}-\d\d-\d\d) bis (\d{4}-\d\d-\d\d)$/.exec(x.kopf[zFeld(klasse)] || ''); return m && [m[1], m[2]]; };
const kapitelAm = (klasse, d) => kapitelVon(klasse).filter(x => { const z = zeitraum(x, klasse); return z && z[0] <= d && d <= z[1]; }).sort((a, b) => zeitraum(a, klasse)[0].localeCompare(zeitraum(b, klasse)[0]));
const gewaehlt = f => f.kapitel === '' ? [] : f.kapitel && S.hol(f.kapitel) ? [S.hol(f.kapitel)] : kapitelAm(f.klasse, f.datum); // ohne eigene Wahl entscheidet der Zeitraum
const lektionen = () => S.alle('lektion').filter(l => tag(l.kopf.datum) && minu(l.kopf.beginn) != null && minu(l.kopf.ende) != null);

/* ---------- Oberfläche ---------- */
const V = {mo: null, karte: null, blatt: null};
const jetzt = () => { const h = heute(), w = wtag(h) > 4 ? plus(montag(h), 7) : montag(h); for (let i = 0, m = w; i < 9; i++, m = plus(m, 7)) if (inWoche(m).length) return m; return w; }; // in den Ferien gleich die nächste Schulwoche
const punkt = z => `<i class="pk ${z}"></i>`;
const chip = (name, w, an, t = w) => `<button type="button" class="chip" aria-pressed="${!!an}" data-tu="wahl" data-n="${esc(name)}" data-w="${esc(w)}">${esc(t)}</button>`;
const zeile = (n, x, id = '') => `<div class="ze"><${id ? `label for="${id}"` : 'span'} class="zn">${n}</${id ? 'label' : 'span'}><div class="zi">${x}</div></div>`;
const feld = (k, n, ph = '', typ = 'text', mehr = '') => zeile(n, `<input id="f-${k}" data-f="${k}" type="${typ}" value="${esc(V.karte.f[k])}" placeholder="${esc(ph)}" autocomplete="off" ${mehr}>`, 'f-' + k);
const text = (k, n, ph) => zeile(n, `<textarea id="f-${k}" data-f="${k}" rows="1" placeholder="${esc(ph)}">${esc(V.karte.f[k])}</textarea>`, 'f-' + k);
const gelb = (t, tu, mehr = '') => `<button type="button" class="gelb" data-tu="${tu}" ${mehr}>${t}</button>`;
const leise = (t, tu, mehr = '') => `<button type="button" class="leise" data-tu="${tu}" ${mehr}>${t}</button>`;

function lekBlock(l, von, bis) {
  const k = l.kopf, a = minu(k.beginn), e = minu(k.ende), klein = e - a < 70, plan = l.typ === 'stunde', c = farbe(l);
  const ort = `top:${(a - von) / (bis - von) * 100}%;height:${(e - a) / (bis - von) * 100}%;--c:${c}`;
  if (plan) return `<button class="lek plan${klein ? ' klein' : ''}" style="${ort}" data-tu="slot" data-id="${esc(l.id)}" data-d="${l.d}"><span class="lk"><b>${esc(kl(l).kopf.titel)}</b><small>${esc(k.beginn)}</small></span><span class="lt">${esc(kapitelAm(k.klasse, l.d).map(x => x.kopf.titel).join(' / ') || 'Thema wählen')}</span></button>`;
  return `<div class="lek${klein ? ' klein' : ''}${bereit(l) ? ' bereit' : ''}" style="${ort}"><button class="ganz" data-tu="lektion" data-id="${esc(l.id)}" aria-label="${esc(`${kl(l).kopf.titel}, ${k.titel}, ${k.beginn}`)}"></button><span class="lk"><b>${esc(kl(l).kopf.titel)}</b><small>${esc(k.beginn)}</small></span><span class="lt">${esc(k.titel)}</span><span class="pkn">${REI.map(m => klein ? punkt(zustand(l, m)) : `<button data-tu="material" data-id="${esc(l.id)}" data-m="${m}" aria-label="${mName(l, m)}, ${{voll: 'erledigt', leer: 'fehlt', wartet: 'wartet auf die Planung'}[zustand(l, m)]}">${punkt(zustand(l, m))}</button>`).join('')}</span></div>`;
}
function todoSpalte(mo) {
  const h = heute(), so = plus(mo, 6), diese = mo === jetzt(), alle = S.alle('todo');
  const offen = diese ? alle.filter(t => !t.kopf.erledigt && t.kopf.datum < mo) : [];
  const gr = [['Offen', offen, 1], ...TK.map((t, i) => [t, alle.filter(x => x.kopf.datum === plus(mo, i)), plus(mo, i) === h])].filter(g => g[1].length);
  const z = t => { const k = S.hol(t.kopf.klasse), c = k ? FARBEN[k.kopf.farbe] : '#6a6155'; return `<div class="todo${t.kopf.art === 'merken' ? ' merken' : ''}${t.kopf.erledigt ? ' fertig' : ''}" style="--c:${c}"><button class="hk" role="checkbox" aria-checked="${!!t.kopf.erledigt}" aria-label="${esc(t.kopf.titel)} erledigt" data-tu="haken" data-id="${esc(t.id)}"><i></i></button><button class="tt" data-tu="todo" data-id="${esc(t.id)}">${k ? `<b>${esc(k.kopf.titel)}</b> ` : ''}${esc(t.kopf.titel)}</button></div>`; };
  return `<aside class="todos" aria-label="Todos">${gr.map(([t, l, rot]) => `<div class="tg"><h2${rot ? ' class="rot"' : ''}>${t}</h2><div>${l.sort((a, b) => !!a.kopf.erledigt - !!b.kopf.erledigt || (a.kopf.art === 'merken') - (b.kopf.art === 'merken') || nachTitel(a, b)).map(z).join('')}</div></div>`).join('')}<button class="neuz" data-tu="neu" data-art="todo">Todo hinzufügen</button></aside>`;
}
function inWoche(mo) { // Lektionen und noch freie Plätze im Stundenplan
  const so = plus(mo, 6), ls = lektionen().filter(l => l.kopf.datum >= mo && l.kopf.datum <= so);
  const slots = S.alle('stunde').flatMap(s => { const d = plus(mo, +s.kopf.tag || 0), k = s.kopf; if (minu(k.beginn) == null || minu(k.ende) == null || !S.hol(k.klasse) || (k.ab && d < k.ab) || (k.bis && d > k.bis) || [].concat(k.ohne || []).includes(d)) return []; return ls.some(l => l.kopf.datum === d && minu(l.kopf.beginn) < minu(k.ende) && minu(l.kopf.ende) > minu(k.beginn)) ? [] : [{...s, d}]; });
  return [...ls, ...slots];
}
function woche() {
  const mo = V.mo, q0 = inWoche(mo);
  const alle = q0, ta = l => l.d || l.kopf.datum, n = alle.some(l => wtag(ta(l)) > 4) ? 7 : 5;
  const von = Math.min(480, ...alle.map(l => minu(l.kopf.beginn))) - 10, bis = Math.max(960, ...alle.map(l => minu(l.kopf.ende))) + 5, h = heute();
  const st = []; for (let m = Math.ceil(von / 60) * 60; m < bis - 20; m += 60) st.push(`<span style="top:${(m - von) / (bis - von) * 100}%">${m / 60}:00</span>`);
  const spalten = Array.from({length: n}, (_, i) => { const d = plus(mo, i), q = alle.filter(l => ta(l) === d).sort((a, b) => minu(a.kopf.beginn) - minu(b.kopf.beginn)); return `<section class="tag${q.length ? '' : ' frei'}"><h2${d === h ? ' class="rot"' : ''}>${TK[i]} <small>${dk(d)}</small></h2><div class="bahn" data-tu="bahn" data-d="${d}" data-von="${von}" data-bis="${bis}">${q.map(l => lekBlock(l, von, bis)).join('')}<button class="hier" data-tu="neu" data-art="lektion" data-d="${d}">Lektion hinzufügen</button></div></section>`; }).join('');
  const a = tag(mo), b = tag(plus(mo, 4)), wt = a.getMonth() === b.getMonth() ? `${a.getDate()}. bis ${b.getDate()}. ${MON[b.getMonth()]}` : `${dk(mo)} bis ${dk(plus(mo, 4))}`;
  const leer = !S.alle('lektion').length && !S.alle('stunde').length;
  return `<div class="woche" style="--n:${n}"><div class="stunden" aria-hidden="true"><div>${st.join('')}</div></div>${spalten}${leer ? '<p class="start">Tippe in die Woche, um deine erste Lektion einzutragen.</p>' : ''}</div>${todoSpalte(mo)}
<nav class="leiste" aria-label="Woche wählen"><button data-tu="blaettern" data-n="-7" aria-label="Eine Woche zurück">‹</button><button class="mitte" data-tu="blaettern" data-n="0" aria-label="${wt}, zur aktuellen Woche">${wt}</button><button data-tu="blaettern" data-n="7" aria-label="Eine Woche weiter">›</button><button class="mehr" data-tu="einst" aria-label="Einstellungen">Einstellungen</button><button class="plus" data-tu="neu" data-art="lektion" aria-label="Neu">+</button></nav><p class="stand" id="stand"></p>`;
}
const STAND = {offline: 'Offline', schluessel: 'Der Schlüssel ist abgelaufen oder falsch', recht: 'Der Schlüssel darf hier nicht schreiben', fehlt: 'Daten-Repo nicht gefunden', limit: 'GitHub bremst gerade, gleich nochmals', server: 'GitHub antwortet nicht', konflikt: 'Noch nicht gespeichert'};
function stand() { const e = $('#stand'); if (!e) return; const n = S.warten(), t = STAND[S.status]; e.textContent = t ? t + (n ? `, ${n} ${n === 1 ? 'Änderung wartet' : 'Änderungen warten'}` : '') : ''; e.dataset.s = S.status; }
function male() { if (!G.zugang) return; $('#haupt').innerHTML = woche(); $('#haupt').className = 'an'; stand(); }

/* ---------- Karten ---------- */
let zuletzt = null;
function karte(k) {
  const neu = !V.karte; if (k && neu) zuletzt = document.activeElement;
  V.karte = k; const e = $('#karte'); e.hidden = !k; document.body.classList.toggle('sperre', !!k || !!V.blatt);
  if (!k) { e.innerHTML = ''; zuletzt?.isConnected && zuletzt.focus?.(); return; }
  e.innerHTML = `<div class="kk" role="dialog" aria-modal="true" aria-label="${esc(k.name || 'Karte')}" tabindex="-1"${neu ? '' : ' style="animation:none"'}>${KARTEN[k.art](k)}</div>`; dehne(); $('.kk', e).focus({preventScroll: true});
}
const nochmal = () => { const y = $('.kk')?.scrollTop, a = document.activeElement?.dataset, s = a?.f ? `[data-f="${a.f}"]` : a?.tu ? `[data-tu="${a.tu}"]${a.w ? `[data-w="${CSS.escape(a.w)}"]` : ''}` : ''; karte(V.karte); const k = $('.kk'); if (k) { k.scrollTop = y; s && $(s, k)?.focus({preventScroll: true}); } };
const dehne = () => document.querySelectorAll('#karte textarea').forEach(t => { t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, t.dataset.f === 'themen' ? 320 : 150) + 'px'; });
const kopf = (o, t, pk = '') => `<div class="ko"><span>${o}</span><button class="zu" data-tu="zu" aria-label="Schliessen">×</button></div><h1>${pk}${t}</h1>`;
const arten = a => `<div class="arten">${[['lektion', 'Lektion'], ['todo', 'Todo'], ['merken', 'Nicht vergessen'], ['kapitel', 'Kapitel']].map(([w, t]) => `<button class="chip" aria-pressed="${a === w}" data-tu="neu" data-art="${w}">${t}</button>`).join('')}</div>`;
const klassenWahl = (leer) => zeile('Klasse', `<div class="chips">${leer ? chip('klasse', '', !V.karte.f.klasse, 'Keine') : ''}${klassen().map(k => `<button class="chip" style="--c:${FARBEN[k.kopf.farbe]}" aria-pressed="${V.karte.f.klasse === k.id}" data-tu="wahl" data-n="klasse" data-w="${esc(k.id)}">${esc(k.kopf.titel)}</button>`).join('')}<button class="chip strich" data-tu="klasse-neu">Neue Klasse</button></div>`);
const tagWahl = () => { const f = V.karte.f, mo = montag(f.datum || V.mo); return zeile('Tag', `<div class="chips">${[0, 1, 2, 3, 4].map(i => chip('datum', plus(mo, i), f.datum === plus(mo, i), TK[i])).join('')}<input class="datum" data-f="datum" data-neu="1" type="date" aria-label="Datum" value="${esc(f.datum)}"></div>`); };
const zeitWahl = () => zeile('Zeit', `<div class="chips"><input class="uhr" data-f="beginn" type="time" aria-label="Beginn" value="${esc(V.karte.f.beginn)}"><span>bis</span><input class="uhr" data-f="ende" type="time" aria-label="Ende" value="${esc(V.karte.f.ende)}"></div>`);
const fehlerZ = () => V.karte.fehler ? `<p class="fehler" role="alert">${esc(V.karte.fehler)}</p>` : '';
function themaWahl(ph) { // Kapitel nach Zeitraum, darunter nur dessen Lektionsthemen, das nächste noch offene zuerst
  const k = V.karte, f = k.f, alle = kapitelVon(f.klasse), an = gewaehlt(f), auf = k.alleKapitel || !an.length, zeig = auf ? alle : an;
  const kn = x => `<button type="button" class="chip" aria-pressed="${an.includes(x) && (an.length === 1 || f.kapitel === x.id)}" data-tu="kapitel-wahl" data-w="${esc(x.id)}">${esc(x.kopf.titel)}</button>`;
  const war = new Set(S.alle('lektion').filter(l => l.id !== k.id && l.kopf.klasse === f.klasse).map(l => l.kopf.kapitel + '\n' + l.kopf.titel));
  const th = an.flatMap(x => themen(x).map(t => ({t, x, war: war.has(x.id + '\n' + t)}))).sort((a, b) => a.war - b.war);
  return (f.klasse ? zeile('Kapitel', `<div class="chips">${zeig.map(kn).join('')}${auf ? (alle.length ? `<button type="button" class="chip" aria-pressed="${!an.length}" data-tu="kapitel-wahl" data-w="">Ohne</button>` : '') + '<button type="button" class="chip strich" data-tu="kapitel-neu">Neues Kapitel</button>' : '<button type="button" class="chip strich" data-tu="kapitel-alle">Anderes</button>'}</div>`) : '')
    + zeile('Thema', `<input id="f-titel" data-f="titel" type="text" value="${esc(f.titel)}" placeholder="${esc(ph)}" autocomplete="off">${th.length ? `<div class="chips themen">${th.map(o => `<button type="button" class="chip${o.war ? ' war' : ''}"${o.war ? ` aria-label="${esc(o.t)}, schon geplant"` : ''} data-tu="thema-wahl" data-k="${esc(o.x.id)}" data-w="${esc(o.t)}">${esc(o.t)}</button>`).join('')}</div>` : ''}`, 'f-titel');
}
const dateiKnopf = (u, mehr = '') => { const g = liesGit(u); return `<button class="datei" data-tu="oeffne" data-u="${esc(u)}">${esc(nfc(g ? g.pfad.split('/').pop().replace(/\.pdf$/i, '') : u))}</button>${mehr}`; };

const KARTEN = {
  lektion_neu: k => kopf('Neu', 'Lektion') + (k.slot ? '' : arten('lektion')) + klassenWahl() + themaWahl(k.f.jede ? 'Darf auch leer bleiben' : 'Worum geht es?') + tagWahl() + zeitWahl() + (k.slot ? '' : zeile('Wiederholt', `<div class="chips">${chip('jede', '', !k.f.jede, 'Nur einmal')}${chip('jede', 'ja', k.f.jede, 'Jede Woche')}</div>`)) + fehlerZ() + `<div class="kn">${gelb('Eintragen', 'lektion-sichern')}${k.slot ? leise('Fällt aus', 'slot-aus') + leise('Ganze Reihe löschen', 'slot-weg') : ''}</div>`,
  lektion: k => { const l = S.hol(k.id); if (!l) return ''; return kopf(`${esc(kl(l).kopf.titel)}, ${TL[wtag(l.kopf.datum)]}, ${dk(l.kopf.datum)} um ${esc(l.kopf.beginn)}`, esc(l.kopf.titel)) + (S.hol(l.kopf.kapitel) ? `<p class="hin zumkap">${esc(S.hol(l.kopf.kapitel).kopf.titel)}</p>` : '') + `<div class="mats" style="--c:${farbe(l)}">${REI.map(m => `<div class="mz"><button class="mn" data-tu="material" data-id="${esc(l.id)}" data-m="${m}">${punkt(zustand(l, m))}${mName(l, m)}</button><div class="chips">${links(l, m).map(u => dateiKnopf(u)).join('')}</div></div>`).join('')}</div><div class="kn">${leise('Bearbeiten', 'lektion-aendern')}${leise('Löschen', 'weg')}</div>`; },
  lektion_aendern: k => kopf('Bearbeiten', 'Lektion') + klassenWahl() + themaWahl('Worum geht es?') + tagWahl() + zeitWahl() + fehlerZ() + `<div class="kn">${gelb('Sichern', 'lektion-sichern')}</div>`,
  todo: k => kopf(k.id ? 'Bearbeiten' : 'Neu', k.f.art === 'merken' ? 'Nicht vergessen' : 'Todo') + (k.id ? '' : arten(k.f.art)) + feld('titel', 'Was', k.f.art === 'merken' ? 'Zum Beispiel: Laptops reservieren' : 'Zum Beispiel: Prüfung korrigieren') + klassenWahl(1) + tagWahl() + fehlerZ() + `<div class="kn">${gelb(k.id ? 'Sichern' : 'Eintragen', 'todo-sichern')}${k.id ? leise('Löschen', 'weg') : ''}</div>`,
  klasse: k => kopf(k.id ? 'Bearbeiten' : 'Neu', 'Klasse') + feld('titel', 'Name', 'Zum Beispiel: 1A') + zeile('Fach', `<div class="chips">${faecher().map(f => chip('fach', f.id, k.f.fach === f.id, f.kopf.titel)).join('')}<button class="chip strich" data-tu="fach-neu">Neues Fach</button></div>`) + zeile('Farbe', `<div class="chips">${Object.keys(FARBEN).map(c => `<button class="farbe" style="--c:${FARBEN[c]}" aria-label="${FNAME[c]}" aria-pressed="${k.f.farbe === c}" data-tu="wahl" data-n="farbe" data-w="${c}"></button>`).join('')}</div>`) + fehlerZ() + `<div class="kn">${gelb('Sichern', 'klasse-sichern')}${k.id ? leise('Löschen', 'weg') : ''}</div>`,
  fach: k => kopf(k.id ? 'Bearbeiten' : 'Neu', 'Fach') + feld('titel', 'Name', 'Zum Beispiel: Mathematik') + feld('repo', 'Material', 'name/repo auf GitHub', 'text', 'autocapitalize="off" spellcheck="false"') + feld('projektname', 'Projekt', 'Name des Claude-Projekts') + feld('projekt', 'Link', 'https://claude.ai/code/project/…', 'url') + zeile('Tafel', `<div class="chips">${chip('bild', 'Folien', k.f.bild !== 'Tafelbild')}${chip('bild', 'Tafelbild', k.f.bild === 'Tafelbild')}</div>`) + fehlerZ() + `<div class="kn">${gelb('Sichern', 'fach-sichern')}${k.id ? leise('Löschen', 'weg') : ''}</div>`,
  kapitel_liste: k => { const c = k.f.klasse, z = x => zeitraum(x, c), a = kapitelVon(c).sort((x, y) => (z(x)?.[0] || '9').localeCompare(z(y)?.[0] || '9')); return kopf('', 'Kapitel') + klassenWahl() + (a.length ? `<div class="kliste">${a.map(x => `<button data-tu="kapitel-auf" data-id="${esc(x.id)}"><b>${esc(x.kopf.titel)}</b><span>${z(x) ? `${dk(z(x)[0])} bis ${dk(z(x)[1])}` : 'Noch kein Zeitraum'}</span></button>`).join('')}</div>` : `<p class="hin">${c ? 'Noch keine Kapitel.' : 'Lege zuerst eine Klasse an.'}</p>`) + (c ? `<div class="kn">${gelb('Neues Kapitel', 'kapitel-neu')}</div>` : ''); },
  kapitel: k => kopf(k.id ? 'Bearbeiten' : 'Neu', 'Kapitel') + feld('titel', 'Name', 'Zum Beispiel: Potenzen und Wurzeln') + text('themen', 'Themen', 'Ein Lektionsthema pro Zeile') + klassen().filter(c => c.kopf.fach === k.f.fach).map(c => zeile(`<b style="color:${FARBEN[c.kopf.farbe]}">${esc(c.kopf.titel)}</b>`, `<div class="chips"><input class="datum" type="date" data-f="von ${esc(c.id)}" aria-label="${esc(c.kopf.titel)} von" value="${esc(k.f['von ' + c.id])}"><span>bis</span><input class="datum" type="date" data-f="bis ${esc(c.id)}" aria-label="${esc(c.kopf.titel)} bis" value="${esc(k.f['bis ' + c.id])}"></div>`)).join('') + fehlerZ() + `<div class="kn">${gelb('Sichern', 'kapitel-sichern')}${k.id ? leise('Löschen', 'weg') : ''}</div>`,
  einst: () => kopf('', 'Einstellungen') + zeile('Klassen', `<div class="chips">${klassen().map(k => `<button class="chip" style="--c:${FARBEN[k.kopf.farbe]}" data-tu="klasse-auf" data-id="${esc(k.id)}">${esc(k.kopf.titel)}</button>`).join('')}<button class="chip strich" data-tu="klasse-neu">Neue Klasse</button></div>`) + zeile('Fächer', `<div class="chips">${faecher().map(f => `<button class="chip" data-tu="fach-auf" data-id="${esc(f.id)}">${esc(f.kopf.titel)}</button>`).join('')}<button class="chip strich" data-tu="fach-neu">Neues Fach</button></div>`) + zeile('Kapitel', `<div class="chips"><button class="chip" data-tu="kapitel-liste">Ansehen und bearbeiten</button></div>`) + zeile('Blätter', `<p>${blaetterStand()}</p>`) + zeile('Daten', `<p>${esc(G.zugang.daten)}</p>`) + `<div class="kn">${leise('Jetzt abgleichen', 'gleiche')}${leise('Dieses Gerät abmelden', 'abmelden')}</div>`,
  frage: k => kopf('', esc(k.t)) + `<p class="hin">${esc(k.s)}</p><div class="kn">${gelb(esc(k.ja), 'ja')}${leise('Abbrechen', 'zurueck')}</div>`,
  material: k => {
    const l = S.hol(k.id), m = k.m; if (!l) return '';
    const n = mName(l, m), z = zustand(l, m), u = links(l, m), reiter = `<div class="reiter" style="--c:${farbe(l)}">${REI.map(x => `<button data-tu="material" data-id="${esc(l.id)}" data-m="${x}" aria-label="${mName(l, x)}" aria-pressed="${x === m}">${punkt(zustand(l, x))}</button>`).join('')}</div>`;
    let h = kopf(`${esc(kl(l).kopf.titel)}, ${esc(l.kopf.titel)}`, n, `<span style="--c:${farbe(l)}">${punkt(z === 'wartet' ? 'leer' : z)}</span>`);
    if (k.schau) return h + schau(k, l) + reiter;
    if (z === 'wartet') return h + `<p class="hin">Zuerst braucht es die Lektionsplanung.</p><div class="kn">${gelb('Zur Lektionsplanung', 'material', `data-id="${esc(l.id)}" data-m="planung"`)}</div>` + reiter;
    if (z === 'voll' && !k.um) { const w = REI.find(x => !da(l, x)); return h + (u.length ? `<div class="dateien">${u.map(x => `<div>${dateiKnopf(x, `<button class="weg" data-tu="loese" data-u="${esc(x)}" aria-label="Verknüpfung lösen">×</button>`)}</div>`).join('')}</div>` : `<p class="hin">${m === 'planung' ? 'Die Planung steht.' : 'Erledigt, ohne verknüpfte Datei.'}</p>`) + `<div class="kn">${w ? gelb('Weiter: ' + mName(l, w), 'material', `data-id="${esc(l.id)}" data-m="${w}"`) : gelb('Fertig', 'zu')}${leise('Ändern', 'um')}${leise(u.length ? 'Weitere Datei' : 'Datei verknüpfen', 'datei-wahl')}${u.length ? '' : leise('Wieder öffnen', 'offen')}</div>` + reiter; }
    const vo = VO[k.um ? 'um' : m === 'bild' ? n : m], w = vo.w;
    h += (vo.f || [['wu', 'Wünsche', 'Was ist dir wichtig?']]).map(x => text(...x)).join('');
    if (w) h += zeile(w[0], `<div class="chips">${w[1].map(o => chip('w', o, w[2] ? (k.f.w || w[1][0]) === o : (k.f.w || []).includes(o))).join('')}</div>`);
    h += zeile('Dateien', `<div class="chips">${k.dt.map((x, i) => `<button class="chip" data-tu="anhang-weg" data-i="${i}" aria-label="${esc(x.name)} entfernen">${esc(x.name)} ×</button>`).join('')}<label class="chip strich">Anhängen<input type="file" multiple id="anhang"></label></div>`);
    return h + `<div class="kn">${gelb('Chat starten', 'schau')}${k.um ? leise('Zurück', 'um') : m === 'planung' ? leise('Planung steht', 'steht') : leise('Datei verknüpfen', 'datei-wahl')}</div>` + reiter;
  },
  datei: k => { const l = S.hol(k.id), repo = fachVon(l).kopf.repo; return kopf(`${esc(kl(l).kopf.titel)}, ${esc(l.kopf.titel)}`, mName(l, k.m) + ' verknüpfen') + (repo ? `<input class="such" id="such" type="search" aria-label="Suchen" placeholder="Suchen" value="${esc(k.q)}" autocomplete="off"><div class="treffer" id="treffer">${treffer(k)}</div>` : `<p class="hin">Bei diesem Fach ist noch kein Material-Repo eingetragen.</p>`) + `<div class="kn">${repo ? '' : gelb('Fach öffnen', 'fach-auf', `data-id="${esc(kl(l).kopf.fach)}"`)}${leise('Ohne Datei abhaken', 'steht')}${leise('Zurück', 'zurueck')}</div>`; }
};
function blaetterStand() { const u = alleLinks().filter(liesGit), n = u.filter(x => B.offline(x)).length, f = [...B.fehler].filter(x => x[1] !== 'offline').map(x => x[0]); return (u.length ? `${n} von ${u.length} offline bereit` : 'Noch keine verknüpft') + (f.length ? `<br>Kein Zugriff auf ${esc(f.join(', '))}` : ''); }
function treffer(k) {
  const l = S.hol(k.id), repo = fachVon(l).kopf.repo, b = S.baeume[repo]; if (!b) return `<p class="hin">${B.fehler.has(repo) && B.fehler.get(repo) !== 'offline' ? 'Kein Zugriff auf ' + esc(repo) + '.' : 'Die Dateiliste ist noch nicht geladen.'}</p>`;
  const wo = s => nfc(s).toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue'), q = wo(k.q).split(/\s+/).filter(Boolean), ti = wo(l.kopf.titel).split(/[^a-z0-9]+/).filter(x => x.length > 3), re = MUSTER[k.m === 'bild' ? bildName(l) : k.m], schon = new Set(links(l, k.m));
  const r = b.dateien.map(([p]) => p).filter(p => /\.(pdf|pptx|docx|xlsx|html|md|key|ipynb)$/i.test(p) && !/(^|\/)(readme|claude)\.md$/i.test(p)).map(p => { const w = wo(p), n = w.split('/').pop(); return {p, ok: q.every(x => w.includes(x)), s: (re.test(nfc(p.split('/').pop())) ? 5 : 0) + ti.reduce((a, x) => a + (n.includes(x) ? 4 : w.includes(x) ? 2 : 0), 0) - (k.m === 'arbeitsblatt' && MUSTER.loesungen.test(nfc(n)) ? 5 : 0)}; }).filter(x => x.ok && !schon.has(gitUrl(repo, b.zweig, x.p))).sort((a, c) => c.s - a.s || a.p.localeCompare(c.p, 'de', {numeric: true}));
  return r.slice(0, 40).map(x => `<button data-tu="verknuepfe" data-u="${esc(gitUrl(repo, b.zweig, x.p))}"><b>${esc(nfc(x.p.split('/').pop()))}</b><small>${esc(nfc(x.p.split('/').slice(0, -1).join(' / ')))}</small></button>`).join('') || '<p class="hin">Nichts gefunden.</p>';
}
function auftrag(k, l) {
  const m = k.m, n = mName(l, m), art = m === 'bild' ? (n === 'Tafelbild' ? 'das' : 'die') : ART[m], f = k.f, wo = `«${l.kopf.titel}» für die ${kl(l).kopf.titel}`, dau = minu(l.kopf.ende) - minu(l.kopf.beginn), z = [];
  z.push(k.um ? `Überarbeite ${art} ${n} zu ${wo}.` : m === 'planung' ? `Plane die Lektion ${wo}. ${TL[wtag(l.kopf.datum)]}, ${dk(l.kopf.datum)}, ${dau} Minuten.` : `Erstelle ${art} ${n} zu ${wo} nach der Lektionsplanung.`);
  if (S.hol(l.kopf.kapitel)) z.push('Kapitel: ' + S.hol(l.kopf.kapitel).kopf.titel);
  const vo = VO[k.um ? 'um' : m === 'bild' ? n : m];
  for (const [x, t] of vo.f || [['wu', 'Wünsche']]) if ((f[x] || '').trim()) z.push(t + ': ' + f[x].trim());
  if (vo.w?.[2]) z.push('Kahoot: ' + (f.w && f.w !== 'Keines' ? f.w.replace('Am', 'am') : 'keines')); else if (vo.w && f.w?.length) z.push('Dazu: ' + f.w.join(', '));
  const alt = k.um ? links(l, m) : m === 'planung' ? [] : links(l, 'planung'); for (const u of alt) { const g = liesGit(u); if (g) z.push((k.um ? 'Bisher: ' : 'Planung: ') + g.pfad); }
  if (fachVon(l).kopf.repo) z.push('Material-Repo: ' + fachVon(l).kopf.repo.split('/').pop());
  if (k.pfade?.length) z.push('Dateien: ' + k.pfade.join(', '));
  return z.join('\n');
}
function schau(k, l) {
  const p = fachVon(l).kopf, ok = /^https:\/\/claude\.ai\//.test(p.projekt || '');
  return `<p class="hin">Neuer Chat im Projekt <b>${esc(p.projektname || p.titel || '')}</b></p><div class="auftrag" id="auftrag">${esc(auftrag(k, l)).replace(/\n/g, '<br>')}</div>` + (k.laedt ? `<p class="hin" role="status">${esc(k.laedt)}</p>` : `<div class="kn">${ok ? `<a class="gelb" data-tu="kopie" href="${esc(p.projekt)}" target="_blank" rel="noopener">Kopieren und Projekt öffnen</a>` : gelb('Kopieren', 'kopie')}${leise('Zurück', 'schau-zu')}</div><p class="hin klein" id="kopiert" role="status">${ok ? 'Der Text wird kopiert. Im Projekt fügst du ihn ein und sendest.' : 'Beim Fach ist noch kein Projekt-Link eingetragen.'}</p>`) + fehlerZ();
}

/* ---------- Meldung mit Rückgängig ---------- */
let mu; function melde(t, k, tu) { const e = $('#meldung'); clearTimeout(mu); e.innerHTML = `<div><span>${esc(t)}</span>${k ? `<button>${esc(k)}</button>` : ''}</div>`; if (k) $('button', e).onclick = () => { e.innerHTML = ''; tu(); }; mu = setTimeout(() => e.innerHTML = '', 7000); }

/* ---------- Blatt anzeigen ---------- */
let pdfjs;
async function oeffne(u) {
  const g = liesGit(u); if (!g) { window.open(u, '_blank', 'noopener'); return; }
  const name = nfc(g.pfad.split('/').pop()), pdf = /\.pdf$/i.test(name), z = V.blatt = {u, faktor: 1};
  const e = $('#blatt'); e.hidden = false; document.body.classList.add('sperre');
  e.innerHTML = `<header><button class="rund" data-tu="blatt-zu" aria-label="Schliessen">‹</button><b>${esc(name)}</b>${pdf ? '<button class="rund" data-tu="zoom" data-n="0.8" aria-label="Kleiner">−</button><button class="rund" data-tu="zoom" data-n="1.25" aria-label="Grösser">+</button>' : ''}</header><div class="seiten"><p class="hin">Lädt …</p></div>`; $('.rund', e).focus();
  try {
    const daten = await B.hol(u); if (V.blatt !== z) return;
    if (!pdf) { z.url = URL.createObjectURL(new Blob([daten])); $('.seiten', e).innerHTML = `<div class="kn"><a class="gelb" href="${z.url}" download="${esc(name)}">Herunterladen</a><a class="leise" href="${esc(u)}" target="_blank" rel="noopener">Auf GitHub ansehen</a></div>`; return; }
    if (!pdfjs) { pdfjs = await import('./pdf/pdf.min.mjs'); pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdf/pdf.worker.min.mjs', location.href).href; }
    z.doc = await pdfjs.getDocument({data: daten.slice(0), standardFontDataUrl: new URL('pdf/standard_fonts/', location.href).href, wasmUrl: new URL('pdf/wasm/', location.href).href, isEvalSupported: false}).promise;
    if (V.blatt === z) await seiten(z);
  } catch (x) { if (V.blatt === z) { console.error(x); $('.seiten', e).innerHTML = `<p class="hin">${x.art === 'offline' ? 'Dieses Blatt ist noch nicht auf dem Gerät. Öffne es einmal mit Internet.' : x.art === 'fehlt' ? 'Diese Datei gibt es im Repo nicht mehr.' : 'Das Blatt lässt sich gerade nicht öffnen.'}</p>`; } }
}
async function seiten(z) {
  z.waechter?.disconnect(); const box = $('#blatt .seiten'), s1 = await z.doc.getPage(1), v1 = s1.getViewport({scale: 1}); if (V.blatt !== z) return;
  const b = Math.min(box.clientWidth - 24, v1.width > v1.height ? 1300 : 900) * z.faktor; box.innerHTML = '';
  z.waechter = new IntersectionObserver(es => es.forEach(async x => {
    const c = x.target; if (!x.isIntersecting) { if (c.width > 1 && !c.arbeitet) { c.width = c.height = 1; c.fertig = 0; } return; }
    if (c.fertig || c.arbeitet) return; c.arbeitet = 1;
    try { const s = await z.doc.getPage(+c.dataset.s), v = s.getViewport({scale: 1}), r = Math.min(devicePixelRatio || 1, 2.5) * b / v.width, vp = s.getViewport({scale: Math.min(r, 4000 / Math.max(v.width, v.height))}); c.width = vp.width; c.height = vp.height; await s.render({canvasContext: c.getContext('2d'), viewport: vp}).promise; c.fertig = 1; } catch (e) { if (e?.name !== 'RenderingCancelledException') console.error(e); } c.arbeitet = 0;
  }), {root: box, rootMargin: '900px'});
  for (let i = 1; i <= z.doc.numPages; i++) { const v = i === 1 ? v1 : (await z.doc.getPage(i)).getViewport({scale: 1}); if (V.blatt !== z) return; const c = document.createElement('canvas'); c.width = c.height = 1; c.dataset.s = i; c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'Seite ' + i); c.style.cssText = `width:${b}px;height:${b * v.height / v.width}px`; box.append(c); z.waechter.observe(c); }
}
function blattZu() { const z = V.blatt; V.blatt = null; z?.waechter?.disconnect(); z?.doc?.loadingTask?.destroy?.(); if (z?.url) URL.revokeObjectURL(z.url); $('#blatt').hidden = true; $('#blatt').innerHTML = ''; document.body.classList.toggle('sperre', !!V.karte); $('.kk')?.focus(); }

/* ---------- Entwürfe der Vorlage bleiben auf dem Gerät ---------- */
const eKey = k => 'entwurf ' + k.id + ' ' + k.m + (k.um ? ' um' : '');
const entwurf = k => { try { return JSON.parse(localStorage.getItem(eKey(k))) || {}; } catch { return {}; } };
const merkeEntwurf = () => { const k = V.karte; if (k?.art === 'material') try { localStorage.setItem(eKey(k), JSON.stringify(k.f)); } catch {} };
const anhaenge = new Map();
const matKarte = (id, m, um) => { const k = {art: 'material', id, m, um, name: 'Material'}; k.f = entwurf(k); k.dt = anhaenge.get(eKey(k)) || []; karte(k); };
const dName = n => nfc(n).replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-').replace(/^\.+/, '') || 'datei';

const alleLinks = () => [...new Set(S.alle('lektion').flatMap(l => REI.flatMap(m => links(l, m))))];
let holt; async function holeBlaetter() { if (holt || !G.zugang || !navigator.onLine) return; holt = 1; try { await B.baeume(faecher().map(f => f.kopf.repo)); const t = $('#treffer'); if (t && V.karte?.art === 'datei') t.innerHTML = treffer(V.karte); await B.alle(alleLinks()); if (V.karte?.art === 'einst') nochmal(); } catch (e) { console.error(e); } holt = 0; }

/* ---------- Aktionen ---------- */
const neueLektion = (o = {}) => karte({art: 'lektion_neu', name: 'Neue Lektion', slot: o.slot, tag: o.tag, f: {klasse: '', titel: '', datum: heute() >= V.mo && heute() <= plus(V.mo, 4) ? heute() : V.mo, beginn: '08:00', ende: '09:35', jede: '', ...o.f}});
const zurueck = () => { const k = V.karte; k?.von ? karte(k.von) : karte(null); };
const T = {
  zu: () => karte(null), zurueck,
  blaettern: e => { const n = +e.dataset.n; V.frei = !n; V.mo = n ? plus(V.mo, n) : jetzt(); male(); $(`.leiste [data-n="${n}"]`)?.focus(); },
  bahn: (e, ev) => { if (ev.target !== e) return; const r = e.getBoundingClientRect(), von = +e.dataset.von, m = von + (ev.clientY - r.top) / r.height * (e.dataset.bis - von), b = LEKTIONEN.find(x => m <= minu(x[1])) || LEKTIONEN[3]; neueLektion({f: {datum: e.dataset.d, beginn: b[0], ende: b[1]}}); },
  neu: e => { const a = e.dataset.art, alt = V.karte?.f || {}, d = e.dataset.d || alt.datum; if (a === 'kapitel') return T['kapitel-liste'](); if (a === 'lektion') return neueLektion({f: {...(d ? {datum: d} : {}), klasse: alt.klasse || '', titel: alt.titel || ''}}); const h = heute(); karte({art: 'todo', name: 'Neu', f: {art: a, titel: alt.titel || '', klasse: alt.klasse || '', datum: d || (h >= V.mo && h <= plus(V.mo, 6) ? h : V.mo)}}); $('#f-titel')?.focus(); },
  wahl: e => { const k = V.karte, {n, w} = e.dataset; if (n === 'w' && !VO[k.um ? 'um' : k.m]?.w?.[2]) { const a = k.f.w || []; k.f.w = a.includes(w) ? a.filter(x => x !== w) : [...a, w]; } else { if (n === 'klasse' && k.f.klasse !== w) { delete k.f.kapitel; k.alleKapitel = 0; } k.f[n] = w; } k.fehler = ''; merkeEntwurf(); nochmal(); },
  slot: e => { const s = S.hol(e.dataset.id).kopf; neueLektion({slot: e.dataset.id, tag: e.dataset.d, f: {klasse: s.klasse, datum: e.dataset.d, beginn: s.beginn, ende: s.ende}}); if (!$('.themen')) $('#f-titel').focus(); },
  'slot-aus': () => { const {slot, tag: t} = V.karte, alt = S.hol(slot).kopf.ohne || ''; S.aendere(slot, {ohne: [...[].concat(alt || []), t].sort()}); karte(null); melde(`Am ${dk(t)} fällt die Lektion aus.`, 'Rückgängig', () => S.aendere(slot, {ohne: alt})); },
  'slot-weg': () => { const f = S.entferne(V.karte.slot); karte(null); melde('Aus dem Stundenplan genommen.', 'Rückgängig', () => S.zurueck(f)); },
  'lektion-sichern': () => {
    const k = V.karte, f = k.f, t = (f.titel || '').trim(), sag = x => { k.fehler = x; nochmal(); };
    if (!f.klasse) return sag('Wähle noch eine Klasse.'); if (!tag(f.datum)) return sag('Das Datum fehlt.');
    if (minu(f.beginn) == null || minu(f.ende) == null || minu(f.ende) <= minu(f.beginn)) return sag('Prüfe die Zeit.'); if (!t && !f.jede) return sag('Gib noch ein Thema ein.');
    const an = gewaehlt(f), mit = an.filter(x => themen(x).includes(t)); if (t && an.length > 1 && mit.length !== 1) return sag('Wähle noch das Kapitel.');
    const kap = mit[0] || an[0], fehlt = kap && t && !mit.length;
    if (k.id) { S.aendere(k.id, {...(kap || S.hol(k.id).kopf.kapitel ? {kapitel: kap?.id || ''} : {}), klasse: f.klasse, titel: t, datum: f.datum, beginn: f.beginn, ende: f.ende}); return karte({art: 'lektion', id: k.id, name: 'Lektion'}); }
    if (f.jede) S.neu('stunde', {titel: `${kl({kopf: f}).kopf.titel} ${TL[wtag(f.datum)]}`, klasse: f.klasse, tag: String(wtag(f.datum)), beginn: f.beginn, ende: f.ende, ab: montag(f.datum)}, `${kl({kopf: f}).kopf.titel} ${TK[wtag(f.datum)]} ${f.beginn}`);
    if (t) { const fach = S.hol(f.klasse)?.kopf.fach, vor = S.alle('lektion').filter(l => l.kopf.titel === t && kl(l).kopf.fach === fach && REI.some(m => da(l, m))).sort((a, b) => b.kopf.datum.localeCompare(a.kopf.datum))[0]; S.neu('lektion', {titel: t, ...(kap ? {kapitel: kap.id} : {}), klasse: f.klasse, datum: f.datum, beginn: f.beginn, ende: f.ende, ...(vor ? Object.fromEntries(REI.filter(m => da(vor, m)).map(m => [m, vor.kopf[m]])) : {})}, `${f.datum} ${kl({kopf: f}).kopf.titel} ${t}`); const m = vor ? `Material von ${kl(vor).kopf.titel} übernommen, weil das Thema gleich ist.` : '';
      if (fehlt) { S.aendere(kap.id, {themen: [...themen(kap), t]}); melde(`${m} «${t}» steht jetzt auch beim Kapitel.`.trim(), 'Nicht aufnehmen', () => { const x = S.hol(kap.id); if (x) S.aendere(x.id, {themen: themen(x).filter(y => y !== t)}); }); } else if (m) melde(m); }
    if (montag(f.datum) !== V.mo) { V.mo = montag(f.datum); V.frei = false; } karte(null); male();
  },
  lektion: e => karte({art: 'lektion', id: e.dataset.id, name: 'Lektion'}),
  'lektion-aendern': () => { const l = S.hol(V.karte.id); karte({art: 'lektion_aendern', id: l.id, name: 'Lektion bearbeiten', f: {...l.kopf, kapitel: S.hol(l.kopf.kapitel) ? l.kopf.kapitel : ''}}); },
  weg: () => { const id = V.karte.id, f = S.hol(id), n = f.typ === 'klasse' ? S.alle('lektion').concat(S.alle('stunde')).filter(l => l.kopf.klasse === id).length : f.typ === 'fach' ? klassen().concat(S.alle('kapitel')).filter(k => k.kopf.fach === id).length : 0; if (n) { V.karte.fehler = f.typ === 'klasse' ? 'Diese Klasse hat noch Lektionen. Lösche zuerst diese.' : 'Dieses Fach hat noch Klassen oder Kapitel.'; return nochmal(); } S.entferne(id); karte(null); melde('Gelöscht.', 'Rückgängig', () => S.zurueck(f)); },
  todo: e => { const t = S.hol(e.dataset.id); karte({art: 'todo', id: t.id, name: 'Todo', f: {klasse: '', ...t.kopf}}); },
  haken: e => { const t = S.hol(e.dataset.id); S.aendere(t.id, {erledigt: t.kopf.erledigt ? '' : 'ja'}); $(`.hk[data-id="${CSS.escape(t.id)}"]`)?.focus(); },
  'todo-sichern': () => { const k = V.karte, f = k.f, t = (f.titel || '').trim(); if (!t || !tag(f.datum)) { k.fehler = t ? 'Das Datum fehlt.' : 'Schreib noch, worum es geht.'; return nochmal(); } const x = {titel: t, art: f.art, klasse: f.klasse, datum: f.datum}; k.id ? S.aendere(k.id, x) : S.neu('todo', x, f.datum + ' ' + t); if (montag(f.datum) !== V.mo) { V.mo = montag(f.datum); V.frei = false; } karte(null); male(); },
  'klasse-neu': () => { const b = new Set(klassen().map(k => k.kopf.farbe)); karte({art: 'klasse', name: 'Neue Klasse', von: V.karte, f: {titel: '', fach: faecher().length === 1 ? faecher()[0].id : '', farbe: Object.keys(FARBEN).find(c => !b.has(c)) || 'rot'}}); $('#f-titel').focus(); },
  'klasse-auf': e => { const k = S.hol(e.dataset.id); karte({art: 'klasse', id: k.id, name: 'Klasse', von: V.karte, f: {...k.kopf}}); },
  'klasse-sichern': () => { const k = V.karte, f = k.f, t = (f.titel || '').trim(); if (!t || !f.fach) { k.fehler = t ? 'Wähle noch ein Fach.' : 'Gib noch einen Namen ein.'; return nochmal(); } const x = {titel: t, fach: f.fach, farbe: f.farbe}, id = k.id ? S.aendere(k.id, x).id : S.neu('klasse', x).id; if (k.von?.f) { if (k.von.f.klasse !== id) delete k.von.f.kapitel; k.von.f.klasse = id; } zurueck(); },
  'fach-neu': () => { karte({art: 'fach', name: 'Neues Fach', von: V.karte, f: {titel: '', repo: '', projektname: '', projekt: '', bild: 'Folien'}}); $('#f-titel').focus(); },
  'fach-auf': e => { const k = S.hol(e.dataset.id); karte({art: 'fach', id: k.id, name: 'Fach', von: V.karte, f: {repo: '', projektname: '', projekt: '', ...k.kopf}}); },
  'fach-sichern': () => {
    const k = V.karte, f = k.f, t = (f.titel || '').trim(), sag = x => { k.fehler = x; nochmal(); }; let r = (f.repo || '').trim().replace(/^https:\/\/github\.com\//, '').replace(/(\.git)?\/?$/, ''), p = (f.projekt || '').trim();
    if (r && !r.includes('/')) r = G.zugang.daten.split('/')[0] + '/' + r;
    if (!t) return sag('Gib noch einen Namen ein.'); if (r && !/^[\w.-]+\/[\w.-]+$/.test(r)) return sag('Das Repo schreibst du als name/repo.'); if (p && !/^https:\/\/claude\.ai\//.test(p)) return sag('Der Link beginnt mit https://claude.ai/');
    const x = {titel: t, repo: r, projektname: (f.projektname || '').trim(), projekt: p.replace(/\?.*$/, ''), bild: f.bild}, id = k.id ? S.aendere(k.id, x).id : S.neu('fach', x).id; if (k.von?.art === 'klasse') k.von.f.fach = id; zurueck(); holeBlaetter();
  },
  'kapitel-wahl': e => { V.karte.f.kapitel = e.dataset.w; V.karte.alleKapitel = 0; V.karte.fehler = ''; nochmal(); },
  'kapitel-alle': () => { V.karte.alleKapitel = 1; nochmal(); },
  'thema-wahl': e => { const k = V.karte; k.f.titel = e.dataset.w; k.f.kapitel = e.dataset.k; k.fehler = ''; nochmal(); },
  'kapitel-liste': () => { const k = V.karte; karte({art: 'kapitel_liste', name: 'Kapitel', von: k?.art === 'einst' ? k : null, f: {klasse: k?.f?.klasse || klassen()[0]?.id || ''}}); },
  'kapitel-neu': () => { const k = V.karte; karte({art: 'kapitel', name: 'Neues Kapitel', von: k, f: {titel: '', themen: '', fach: S.hol(k.f.klasse).kopf.fach}}); $('#f-titel').focus(); },
  'kapitel-auf': e => { const x = S.hol(e.dataset.id), f = {titel: x.kopf.titel, themen: themen(x).join('\n'), fach: x.kopf.fach}; for (const c of klassen()) { const z = zeitraum(x, c.id); if (z) [f['von ' + c.id], f['bis ' + c.id]] = z; } karte({art: 'kapitel', id: x.id, name: 'Kapitel', von: V.karte, f}); },
  'kapitel-sichern': () => {
    const k = V.karte, f = k.f, t = (f.titel || '').trim(), sag = x => { k.fehler = x; nochmal(); }, alt = k.id && S.hol(k.id), neu = [...new Set((f.themen || '').split('\n').map(x => x.trim()).filter(Boolean))], x = {titel: t, fach: f.fach, themen: neu};
    if (!t) return sag('Gib noch einen Namen ein.');
    for (const c of klassen().filter(c => c.kopf.fach === f.fach)) {
      const v = f['von ' + c.id] || '', b = f['bis ' + c.id] || '', n = c.kopf.titel; if (!v !== !b) return sag(`Bei ${n} fehlt noch ${v ? 'das Ende' : 'der Beginn'}.`); if (v > b) return sag(`Bei ${n} liegt das Ende vor dem Beginn.`);
      if (v || alt?.kopf[zFeld(c.id)]) x[zFeld(c.id)] = v ? `${v} bis ${b}` : '';
    }
    const vor = themen(alt), id = alt ? S.aendere(k.id, x).id : S.neu('kapitel', x, (S.hol(f.fach)?.kopf.titel || '') + ' ' + t).id;
    if (k.von?.art.startsWith('lektion')) k.von.f.kapitel = id; zurueck();
    const um = vor.length === neu.length ? vor.map((a, i) => [a, neu[i]]).filter(([a, b]) => !neu.includes(a) && !vor.includes(b)) : [], ls = um.length === 1 ? S.alle('lektion').filter(l => l.kopf.kapitel === id && l.kopf.titel === um[0][0]) : [];
    if (ls.length) melde(`«${um[0][0]}» ist schon eingeplant.`, 'Dort auch umbenennen', () => ls.forEach(l => S.aendere(l.id, {titel: um[0][1]})));
  },
  einst: () => karte({art: 'einst', name: 'Einstellungen', f: {}}),
  gleiche: () => { S.gleiche().then(() => { holeBlaetter(); melde(STAND[S.status] || 'Alles ist gespeichert.'); }); },
  abmelden: () => { const n = S.warten(); karte({art: 'frage', name: 'Abmelden', von: V.karte, t: 'Gerät abmelden?', s: n ? `Achtung: ${n === 1 ? 'Eine Änderung ist' : n + ' Änderungen sind'} noch nicht gespeichert und ${n === 1 ? 'geht' : 'gehen'} verloren.` : 'Deine Daten bleiben auf GitHub. Nur der Schlüssel und die Kopie auf diesem Gerät werden gelöscht.', ja: 'Abmelden', tu: async () => { await S.laeuft; await S.trenne(); for (const x of Object.keys(localStorage)) if (x.startsWith('entwurf ')) localStorage.removeItem(x); location.reload(); }}); },
  ja: () => V.karte.tu(),
  material: e => matKarte(e.dataset.id, e.dataset.m),
  um: () => matKarte(V.karte.id, V.karte.m, !V.karte.um),
  steht: () => { const {id, m} = V.karte; S.aendere(id, {[m]: 'ja'}); matKarte(id, m); },
  offen: () => { const {id, m} = V.karte; S.aendere(id, {[m]: ''}); matKarte(id, m); },
  'datei-wahl': () => { const k = V.karte; karte({art: 'datei', name: 'Datei verknüpfen', id: k.id, m: k.m, q: '', von: k}); holeBlaetter(); },
  verknuepfe: e => { const {id, m} = V.karte; S.aendere(id, {[m]: [...links(S.hol(id), m), e.dataset.u]}); matKarte(id, m); holeBlaetter(); },
  loese: e => { const {id, m} = V.karte, r = links(S.hol(id), m).filter(x => x !== e.dataset.u); S.aendere(id, {[m]: r.length ? r : ''}); matKarte(id, m); },
  oeffne: e => oeffne(e.dataset.u), 'blatt-zu': blattZu, zoom: e => { V.blatt.faktor = Math.max(.5, Math.min(3, V.blatt.faktor * e.dataset.n)); if (V.blatt.doc) seiten(V.blatt); },
  'anhang-weg': e => { V.karte.dt.splice(+e.dataset.i, 1); nochmal(); },
  schau: async () => {
    const k = V.karte, l = S.hol(k.id), repo = fachVon(l).kopf.repo; k.schau = 1; k.fehler = ''; k.pfade = [];
    if (k.dt.length && !repo) k.fehler = 'Ohne Material-Repo beim Fach kann ich keine Dateien ablegen. Hänge sie im Projekt an.';
    else if (k.dt.length) {
      for (const [i, d] of k.dt.entries()) {
        k.laedt = `Datei ${i + 1} von ${k.dt.length} wird abgelegt …`; if (V.karte === k) nochmal();
        try { const pfad = `eingang/${l.kopf.datum}_${kuerzel(kl(l).kopf.titel)}_${kuerzel(l.kopf.titel)}/${dName(d.name)}`; if (!d.liegt) { await G.schreibe(repo, pfad, new Uint8Array(await d.arrayBuffer()), await G.sha(repo, pfad), 'Eingang: ' + d.name); d.liegt = pfad; } k.pfade.push(d.liegt); }
        catch (e) { k.fehler = `«${d.name}» wurde nicht abgelegt${e.art === 'offline' ? ', weil du offline bist' : ''}. Hänge die Datei im Projekt an.`; }
      }
      k.laedt = '';
    }
    if (V.karte === k) nochmal();
  },
  'schau-zu': () => { V.karte.schau = 0; V.karte.fehler = ''; nochmal(); },
  kopie: () => { const s = x => { const e = $('#kopiert'); if (e) e.textContent = x; }; const t = auftrag(V.karte, S.hol(V.karte.id)); (navigator.clipboard?.writeText(t) ?? Promise.reject()).then(() => s('Kopiert. Im Projekt einfügen und senden.'), () => s('Kopieren ging nicht. Markiere den Text oben von Hand.')); return 'weiter'; },
  verbinde, 'verbinde-neu': () => { $('#haupt').innerHTML = anmelden(); }
};
document.addEventListener('click', ev => { if (ev.target.id === 'karte') return karte(null); const e = ev.target.closest('[data-tu]'); if (!e || e.disabled) return; const r = T[e.dataset.tu]?.(e, ev); if (r !== 'weiter' && e.tagName === 'A') ev.preventDefault(); });
document.addEventListener('input', ev => { const e = ev.target, k = V.karte; if (e.id === 'such') { k.q = e.value; $('#treffer').innerHTML = treffer(k); return; } if (!k || !e.dataset.f) return; k.f[e.dataset.f] = e.value; if (e.tagName === 'TEXTAREA') dehne(); if (e.dataset.f === 'beginn' && minu(e.value) != null) { const b = LEKTIONEN.find(x => x[0] === e.value), en = b ? b[1] : zeit(Math.min(minu(e.value) + 45, 1439)); k.f.ende = en; const x = $('[data-f=ende]'); if (x) x.value = en; } merkeEntwurf(); });
document.addEventListener('change', ev => { const e = ev.target, k = V.karte; if (e.id === 'anhang') { const zu = [...e.files].filter(x => x.size > 25e6); k.dt.push(...[...e.files].filter(x => x.size <= 25e6 && !k.dt.some(y => y.name === x.name))); anhaenge.set(eKey(k), k.dt); k.fehler = ''; nochmal(); if (zu.length) melde(`«${zu[0].name}» ist zu gross. Höchstens 25 MB.`); } else if (e.dataset.neu && tag(e.value)) nochmal(); });
document.addEventListener('keydown', ev => {
  if (ev.key === 'Escape') { if (V.blatt) blattZu(); else if (V.karte) zurueck(); return; }
  if (ev.key === 'Enter' && ev.target.tagName === 'INPUT' && ev.target.dataset.f) { ev.preventDefault(); $('#karte .kn .gelb')?.click(); return; }
  if (ev.key === 'Tab' && (V.karte || V.blatt)) { const w = V.blatt ? $('#blatt') : $('.kk'), a = [...w.querySelectorAll('button,a[href],input,textarea')].filter(x => x.offsetParent), i = a.indexOf(document.activeElement); if (a.length && (ev.shiftKey ? i <= 0 : i === a.length - 1)) { ev.preventDefault(); a[ev.shiftKey ? a.length - 1 : 0].focus(); } return; }
  if (!V.karte && !V.blatt && G.zugang && !/INPUT|TEXTAREA/.test(ev.target.tagName) && !ev.metaKey && !ev.ctrlKey && !ev.altKey) { if (ev.key === 'ArrowLeft') { V.frei = false; V.mo = plus(V.mo, -7); male(); } if (ev.key === 'ArrowRight') { V.frei = false; V.mo = plus(V.mo, 7); male(); } }
});

/* ---------- Anmelden ---------- */
const besitzer = () => /^([\w-]+)\.github\.io$/.exec(location.hostname)?.[1] || '';
const anmelden = (f = '', r = besitzer() ? besitzer() + '/' + (location.pathname.split('/')[1] || 'hub') + '-data' : '') => `<div class="an"><h1>Hub</h1><p>Deine Daten liegen in deinem privaten Repo. Dafür braucht dieses Gerät einmal einen Schlüssel von GitHub.</p><label for="a-repo">Daten-Repo</label><input id="a-repo" value="${esc(r)}" placeholder="name/hub-data" autocapitalize="off" spellcheck="false"><label for="a-token">Schlüssel</label><input id="a-token" type="password" placeholder="github_pat_…" autocomplete="off"><div class="kn"><button class="gelb" data-tu="verbinde">Verbinden</button><a class="leise" href="https://github.com/settings/personal-access-tokens/new?name=Hub&description=Schreibt+in+hub-data+und+liest+die+Material-Repos&expires_in=366&contents=write" target="_blank" rel="noopener">Schlüssel erstellen</a></div>${f ? `<p class="fehler" role="alert">${esc(f)}</p>` : ''}</div>`;
async function verbinde(e) {
  const r = $('#a-repo').value.trim().replace(/^https:\/\/github\.com\//, ''), t = $('#a-token').value.trim(), sag = x => { $('#haupt').innerHTML = anmelden(x, r); $('#a-token').value = t; };
  if (!/^[\w.-]+\/[\w.-]+$/.test(r)) return sag('Das Repo schreibst du als name/hub-data.'); if (!/^[\x21-\x7e]+$/.test(t)) return sag('Füge noch den Schlüssel ein.');
  e.disabled = true; e.textContent = 'Verbindet …'; G.zugang = {token: t, daten: r};
  try {
    const x = await G.ruf('/repos/' + r);
    if (!x.private) throw Object.assign(new Error(), {sag: 'Dieses Repo ist öffentlich. Wähle ein privates.'});
    if (x.permissions && !x.permissions.push) throw Object.assign(new Error(), {sag: 'Der Schlüssel darf hier nicht schreiben. Stelle «Contents» auf «Read and write».'});
    await lege('daten', 'zugang', G.zugang); navigator.storage?.persist?.(); los();
  } catch (x) { G.zugang = null; sag(x.sag || {offline: 'Keine Verbindung zu GitHub.', schluessel: 'Der Schlüssel stimmt nicht. Kopiere ihn nochmals ganz.', fehlt: 'Das Repo ist für diesen Schlüssel nicht sichtbar. Wähle es beim Erstellen unter «Repository access» aus.', recht: 'Der Schlüssel hat keinen Zugriff.'}[x.art] || 'GitHub antwortet nicht. Versuche es gleich nochmals.'); }
}
function los() {
  V.frei = true; V.mo = jetzt(); male(); let tagJetzt = heute();
  S.horcher = w => { if (w === 'status') return stand(); if (w === 'voll') return melde('Der Speicher auf diesem Gerät ist voll.'); if (V.frei && !V.karte) V.mo = jetzt(); const y = scrollY, a = document.activeElement?.closest?.('#haupt') ? document.activeElement : null; male(); scrollTo(0, y); if (a) $(`#haupt [data-tu="${a.dataset.tu}"]${a.dataset.id ? `[data-id="${CSS.escape(a.dataset.id)}"]` : ''}${a.dataset.m ? `[data-m="${a.dataset.m}"]` : ''}`)?.focus({preventScroll: true}); };
  const runde = () => { if (document.visibilityState !== 'visible') return; if (heute() !== tagJetzt) { tagJetzt = heute(); V.mo = jetzt(); male(); } S.gleiche().then(holeBlaetter); };
  document.addEventListener('visibilitychange', runde); addEventListener('online', runde); setInterval(runde, 90e3); runde();
}
(async () => {
  if ('serviceWorker' in navigator && location.protocol !== 'file:') { const alt = navigator.serviceWorker.controller; navigator.serviceWorker.addEventListener('controllerchange', () => { if (!alt) return; const n = () => V.karte || V.blatt ? setTimeout(n, 3000) : location.reload(); n(); }); navigator.serviceWorker.register('sw.js').catch(e => console.error(e)); }
  try { await S.start(); await B.start(); } catch (e) { console.error(e); $('#haupt').innerHTML = '<div class="an"><h1>Hub</h1><p>Dieser Browser erlaubt keinen Speicher auf dem Gerät. Im privaten Modus geht es nicht.</p></div>'; return; }
  G.zugang ? los() : $('#haupt').innerHTML = anmelden();
})();
