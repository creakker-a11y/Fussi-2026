const { JSDOM } = require('jsdom');
const dom = new JSDOM('<!DOCTYPE html><html><body><div id="app"></div></body></html>', { runScripts: 'outside-only', pretendToBeVisual: true });
const w = dom.window;
w.alert = () => {}; w.confirm = () => true;
global.alert = w.alert; global.confirm = w.confirm;
const intFns = [];
w.setInterval = fn => { intFns.push(fn); return intFns.length - 1; };
w.clearInterval = () => {};
global.setInterval = w.setInterval; global.clearInterval = w.clearInterval;
w.__tick = n => { for (let i = 0; i < n; i++) intFns.slice().forEach(f => { try { f(); } catch (e) { console.error('tick err', e.message); } }); };
w.localStorage = { _s: {}, setItem(k,v){this._s[k]=v;}, getItem(k){return this._s[k]||null;}, removeItem(k){delete this._s[k];} };
global.window = w; global.document = w.document;
require('./js/data.js'); require('./js/engine.js'); require('./js/ui.js');
const doc = w.document;

const buttons0 = doc.querySelectorAll('#clubpick button');
console.log('Startscreen-Vereine:', buttons0.length);
buttons0[0].click();
doc.getElementById('startbtn').click();
console.log('Verein:', doc.getElementById('meinverein') && doc.querySelector('#meinverein > div') ? doc.querySelector('#meinverein > div').textContent : 'FEHLT');
console.log('Tabs:', doc.querySelectorAll('#nav button').length);
for (const b of Array.from(doc.querySelectorAll('#nav button'))) b.click();
console.log('Tab-Wechsel ok');

doc.querySelectorAll('#nav button')[0].click();
const duell = doc.querySelector('.duell-mein');
const clubName = doc.getElementById('meinverein') && doc.querySelector('#meinverein > div') ? doc.querySelector('#meinverein > div').textContent : '';
const contentTxt = doc.querySelector('#content').textContent;
const terminOk = /Spieltermin/.test(contentTxt) && /noch 5 Tage/.test(contentTxt);
const dateOk = /Sa, \d{2}\. Aug\. \d{4}/.test(contentTxt);
console.log('Duell: mein Verein optisch abgehoben ok:', !!duell && duell.textContent.includes(clubName) ? 'ja' : 'NEIN');
console.log('Spieltermin mit Datum + Countdown ok:', terminOk && dateOk ? 'ja' : 'NEIN');
const mv = doc.getElementById('meinverein');
const mvOk = !!mv && mv.textContent.includes(clubName) && mv.textContent.includes('Konto') && mv.textContent.includes('Transferbudget') && mv.textContent.includes('Vertrauen');
const orderOk = contentTxt.indexOf('Nächster Spieltag') < contentTxt.indexOf('Mein Verein') && contentTxt.indexOf('Mein Verein') < contentTxt.indexOf('Nachrichten') && contentTxt.indexOf('Nachrichten') < contentTxt.indexOf('Verein & Vorstand');
const newsFirst = doc.querySelector('#content .grid2 .panel h2').textContent === 'Nachrichten';
const noBesteImDash = !contentTxt.includes('Beste Spieler') && !contentTxt.includes('Interne Torschützen');
console.log('Vereinsblock nach nächstem Spiel ok:', mvOk && orderOk ? 'ja' : 'NEIN');
console.log('Nachrichten an zweiter Stelle ok:', orderOk && newsFirst ? 'ja' : 'NEIN');
console.log('Beste Spieler/Torschützen nicht im Dashboard ok:', noBesteImDash ? 'ja' : 'NEIN');
console.log('Nextmatch-Zeile entfernt ok:', !doc.getElementById('nextmatch') ? 'ja' : 'NEIN');
const navFirst = doc.getElementById('app').firstElementChild.id === 'nav';
const firstPanel = doc.querySelector('#content .panel h2') ? doc.querySelector('#content .panel h2').textContent : '';
console.log('Tabs ganz oben + Nächster Spieltag direkt darunter ok:', navFirst && firstPanel === 'Nächster Spieltag' ? 'ja' : 'NEIN');
if (!(navFirst && firstPanel === 'Nächster Spieltag')) process.exit(1);
const content = doc.getElementById('content');
const endbarOk = !!doc.getElementById('savebtn') && !!doc.getElementById('quitbtn') && !!(content.compareDocumentPosition(doc.getElementById('savebtn')) & doc.DOCUMENT_POSITION_FOLLOWING);
console.log('Speichern/Karriere am Seitenende ok:', endbarOk ? 'ja' : 'NEIN');
if (!(duell && duell.textContent.includes(clubName) && terminOk && dateOk && mvOk && orderOk && endbarOk)) process.exit(1);

doc.querySelectorAll('#nav button')[1].click();
const markBtn = doc.querySelector('[data-mark]');
if (markBtn) {
  const farbe1 = markBtn.className.includes('mdot-leer');
  markBtn.click();
  const farbe2 = doc.querySelector('[data-mark]').className.includes('mdot-gruen');
  doc.querySelector('[data-mark]').click();
  doc.querySelector('[data-mark]').click();
  const farbe4 = doc.querySelector('[data-mark]').className.includes('mdot-rot');
  doc.querySelector('[data-mark]').click();
  const farbe5 = doc.querySelector('[data-mark]').className.includes('mdot-leer');
  console.log('Markierungspunkt (3 Farben, Zyklus) ok:', farbe1 && farbe2 && farbe4 && farbe5 ? 'ja' : 'NEIN');
  if (!(farbe1 && farbe2 && farbe4 && farbe5)) process.exit(1);
} else { console.log('Markierungspunkt (3 Farben, Zyklus) ok: FEHLT'); process.exit(1); }
console.log('Verkaufen-Button entfernt ok:', !doc.querySelector('[data-sell]') ? 'ja' : 'NEIN');
const auto = doc.getElementById('auto'); if (auto) auto.click();
console.log('Auto-Aufstellung ok');
const gesamt1 = doc.querySelector('.gesamtstaerke div div:last-child') ? doc.querySelector('.gesamtstaerke div div:last-child').textContent : '?';
const formSel = doc.getElementById('formation');
if (formSel) {
  formSel.value = Object.keys(w.FM.FORMATIONEN)[Object.keys(w.FM.FORMATIONEN).length - 1];
  formSel.dispatchEvent(new w.Event('change'));
}
const gesamt2 = doc.querySelector('.gesamtstaerke div div:last-child') ? doc.querySelector('.gesamtstaerke div div:last-child').textContent : '?';
console.log('Gesamtstärke sichtbar & formationsabhängig:', gesamt1, '->', gesamt2, gesamt1 !== '?' ? 'ok' : 'FEHLT');
const karten = doc.querySelectorAll('.pitch-card').length;
const kartenLeer = doc.querySelectorAll('.pitch-card.leer').length;
console.log('Spielfeld-Ansicht: ' + karten + ' Karten (' + (karten - kartenLeer) + ' besetzt, ' + kartenLeer + ' leer)', karten === 11 ? 'ok' : 'FEHLER');
const fitBalken = doc.querySelectorAll('.fitbar span').length;
console.log('Fitness-Balken mit Zahl:', fitBalken, fitBalken === 11 ? 'ok' : 'FEHLER');
const ersteRolle = doc.querySelector('[data-dragpid] .posbadge');
console.log('Bank beginnt mit Torwart:', ersteRolle && ersteRolle.textContent === 'TW' ? 'ok' : 'FEHLER (' + (ersteRolle ? ersteRolle.textContent : '?') + ')');
const dndCards = doc.querySelectorAll('.pitch-card[data-pcard]');
if (dndCards.length >= 2) {
  const nameA = dndCards[0].querySelector('.n').textContent;
  const nameB = dndCards[1].querySelector('.n').textContent;
  const dt = { setData(k, v) { this._d = v; }, getData() { return this._d; } };
  const ev1 = new w.Event('dragstart'); ev1.dataTransfer = dt; dndCards[0].dispatchEvent(ev1);
  const ev2 = new w.Event('drop'); ev2.dataTransfer = dt; dndCards[1].dispatchEvent(ev2);
  const after = doc.querySelectorAll('.pitch-card[data-pcard]');
  console.log('Drag & Drop Tausch ok:', after[0].querySelector('.n').textContent === nameB, '(' + nameA + ' <-> ' + nameB + ')');
}
const dndBank = doc.querySelectorAll('[data-dragpid]');
const dndCardList = doc.querySelectorAll('.pitch-card[data-pcard]');
if (dndBank.length && dndCardList.length) {
  const bankName = dndBank[0].querySelector('td b').textContent;
  const nachBank = bankName.split(/\s+/).slice(1).join(' ');
  const dt2 = { setData(k, v) { this._d = v; }, getData() { return this._d; } };
  const b1 = new w.Event('dragstart'); b1.dataTransfer = dt2; dndBank[0].dispatchEvent(b1);
  const b2 = new w.Event('drop'); b2.dataTransfer = dt2; dndCardList[0].dispatchEvent(b2);
  const karte = doc.querySelector('.pitch-card[data-pcard] .n').textContent;
  console.log('Drag Bank -> Startelf ok:', karte.endsWith(nachBank), '(Bank: ' + bankName + ' -> Elf)');
  const cards3 = doc.querySelectorAll('.pitch-card[data-pcard]');
  const rows3 = doc.querySelectorAll('[data-dragpid]');
  const starterKurz = cards3[cards3.length - 1].querySelector('.n').textContent;
  const zielRow = rows3[0];
  const zielName = zielRow.querySelector('td b').textContent;
  const nachZiel = zielName.split(/\s+/).slice(1).join(' ');
  const dt3 = { setData(k, v) { this._d = v; }, getData() { return this._d; } };
  const s1 = new w.Event('dragstart'); s1.dataTransfer = dt3; cards3[cards3.length - 1].dispatchEvent(s1);
  const s2 = new w.Event('drop'); s2.dataTransfer = dt3; zielRow.dispatchEvent(s2);
  const twKarte = doc.querySelectorAll('.pitch-card[data-pcard] .n')[doc.querySelectorAll('.pitch-card[data-pcard]').length - 1].textContent;
  console.log('Drag Startelf -> Bank-Tausch ok:', twKarte.endsWith(nachZiel), '(TW-Karte: ' + starterKurz + ' <-> ' + zielName + ')');
}
const trTab = Array.from(doc.querySelectorAll('#nav button')).find(b => b.textContent === 'Training');
if (trTab) {
  trTab.click();
  const tauto = doc.getElementById('trainingauto');
  if (tauto) {
    tauto.click();
    const boxes = doc.querySelectorAll('.finbox').length;
    const firstSel = doc.querySelector('[data-week]');
    console.log('Auto-Trainingsplan ok:', boxes >= 4 && firstSel && firstSel.value !== 'Standard' ? 'ja' : 'NEIN', '| Effekt-Boxen:', boxes, '| Tag 1:', firstSel ? firstSel.value : '?');
    const tv = doc.getElementById('trainingsvergleich');
    const vergleichOk = !!tv && tv.textContent.includes('Automatisch') && tv.textContent.includes('Standard');
    console.log('Effekt-Vergleich Auto/Standard ok:', vergleichOk ? 'ja' : 'NEIN');
    if (!vergleichOk) process.exit(1);
    const tstd = doc.getElementById('trainingstandard');
    tstd.click();
    const firstTpl = doc.querySelector('[data-tpl]');
    const firstWeek = doc.querySelector('[data-week]');
    const stdOk = firstTpl && firstTpl.value === 'Ausgleich' && firstWeek && firstWeek.value === 'Standard' && doc.querySelectorAll('.finbox').length >= 4;
    console.log('Standard-Trainingsplan ok:', stdOk ? 'ja' : 'NEIN', '| Standardwoche Tag 1:', firstTpl ? firstTpl.value : '?', '| Vorausplanung Tag 1:', firstWeek ? firstWeek.value : '?');
    if (!stdOk) process.exit(1);
  }
  Array.from(doc.querySelectorAll('#nav button'))[1].click();
}
const attrBtn = doc.querySelector('[data-attr]');
if (attrBtn) {
  attrBtn.click();
  console.log('Attribute aufklappen ok:', !!doc.querySelector('.attrrow'));
  console.log('Fußabdruck ok:', !!doc.querySelector('.attrrow .fuss'));
  const neben = doc.querySelector('.neben');
  console.log('Nebenrollen in der Tabelle ok:', !!neben && /\d{2}/.test(neben.textContent));
  console.log('Nebenrollen nicht in Attributen ok:', !/Nebenrollen/.test((doc.querySelector('.attrrow') || {}).textContent || ''));
  if (!neben || !/\d{2}/.test(neben.textContent)) process.exit(1);
  attrBtn.click();
  console.log('Attribute zuklappen ok:', !doc.querySelector('.attrrow'));
}

doc.querySelectorAll('#nav button')[5].click();
const buy = doc.querySelector('[data-buy]');
console.log('Markt-Eintrag vorhanden:', !!buy);
if (buy) { w.alert = m => console.log('alert:', m); buy.click(); }

doc.querySelectorAll('#nav button')[0].click();
for (let i = 0; i < 6; i++) {
  const q = doc.getElementById('quickmd'); if (!q) break; q.click();
  const c = doc.querySelector('.modal-bg .primary'); if (c) c.click();
}
console.log('6 Spieltage quicksim ok');
const activeTab = doc.querySelector('#nav button.active');
console.log('Aktiver Tab nach Spieltag (sollte Aufstellung sein):', activeTab ? activeTab.textContent : '?');

const tmTab = Array.from(doc.querySelectorAll('#nav button')).find(b => b.textContent === 'Transfermarkt');
if (tmTab) {
  tmTab.click();
  const alle = Array.from(doc.querySelectorAll('[data-buy]')).length;
  const stmin = doc.getElementById('tfstmin');
  stmin.value = '99'; stmin.onchange();
  const gefiltert = Array.from(doc.querySelectorAll('[data-buy]')).length;
  console.log('Transfermarkt-Filter ok:', gefiltert <= alle && doc.getElementById('tfstmin').value === '99' ? 'ja' : 'NEIN', '(' + alle + ' -> ' + gefiltert + ')');
  doc.getElementById('tfreset').click();
  const zurueck = Array.from(doc.querySelectorAll('[data-buy]')).length;
  console.log('Transfermarkt-Filter-Reset ok:', zurueck === alle ? 'ja' : 'NEIN');
  Array.from(doc.querySelectorAll('#nav button')).find(b => b.textContent === 'Übersicht').click();
}

const fsTab = Array.from(doc.querySelectorAll('#nav button')).find(b => b.textContent === 'Fan Shop');
if (fsTab) {
  fsTab.click();
  const before = doc.querySelectorAll('[data-del]').length;
  const add = doc.getElementById('shopadd');
  if (add) { add.click(); }
  console.log('Fan Shop Artikel:', before, '->', doc.querySelectorAll('[data-del]').length);
  const priceInp = doc.querySelector('[data-price]');
  if (priceInp) { priceInp.value = '99'; priceInp.onchange(); }
  console.log('Preisänderung ok:', doc.querySelector('[data-price]') ? 'ja' : 'nein');
}

const finTab = Array.from(doc.querySelectorAll('#nav button')).find(b => b.textContent === 'Finanzen');
if (finTab) {
  finTab.click();
  let bankOk = false, anlageOk = false;
  if (doc.getElementById('kreditgo')) {
    const kontostand = Array.from(doc.querySelectorAll('.finbox')).find(b => b.textContent.includes('Vereinskonto'));
    const geldVor = Number(kontostand.querySelector('.v').textContent.replace(/[^\d]/g, ''));
    doc.getElementById('kreditbetrag').value = '5000000';
    doc.getElementById('kreditgo').click();
    bankOk = !!Array.from(doc.querySelectorAll('table tr')).find(r => r.textContent.includes('Restschuld'));
    const kontostand2 = Array.from(doc.querySelectorAll('.finbox')).find(b => b.textContent.includes('Vereinskonto'));
    const geldNach = Number(kontostand2.querySelector('.v').textContent.replace(/[^\d]/g, ''));
    bankOk = bankOk && geldNach === geldVor + 5000000;
    doc.getElementById('anlagebetrag').value = '1000000';
    doc.getElementById('anlagelaufzeit').value = '8';
    doc.getElementById('anlagego').click();
    anlageOk = !!Array.from(doc.querySelectorAll('table tr')).find(r => r.textContent.includes('Auszahlung'));
  }
  console.log('Bank: Kredit ok:', bankOk ? 'ja' : 'NEIN', '| Festgeldanlage ok:', anlageOk ? 'ja' : 'NEIN');
  if (!bankOk || !anlageOk) process.exit(1);
}

const live = doc.getElementById('playmd');
if (live) {
  live.click();
  console.log('Live-Modal offen:', !!doc.getElementById('livemodal'));
  w.__tick(120);
  const end = doc.getElementById('liveend');
  console.log('Live beendet, Weiter aktiv:', end && !end.disabled);
  if (end) end.click();
  const c2 = doc.querySelector('.modal-bg .primary'); if (c2) c2.click();
}

for (let i = 0; i < 45; i++) {
  const q = doc.getElementById('quickmd'); if (!q) break; q.click();
  const c = doc.querySelector('.modal-bg .primary'); if (c) c.click();
  if (doc.getElementById('nextseason')) break;
}
console.log('Saisonende-Screen:', !!doc.getElementById('nextseason'));
if (doc.getElementById('nextseason')) doc.getElementById('nextseason').click();
console.log('Neue Saison:', doc.querySelector('.topbar .meta') ? doc.querySelector('.topbar .meta').textContent.trim() : '?');
console.log('>>> UI-SMOKE-TEST FERTIG');
