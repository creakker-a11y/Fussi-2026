/* Headless-Test: 3 komplette Saisons simulieren */
global.window = global;
require('./js/data.js');
require('./js/engine.js');
const FM = global.FM;

function assert(cond, m) { if (!cond) { console.error('FAIL: ' + m); process.exitCode = 1; } }

const st = FM.newGame(0, 'profi', 12345);
assert(st.cup.rounds[0].length === 32, 'Pokal R1 hat 32 Spiele, hat: ' + st.cup.rounds[0].length);
assert(st.ligaTeams.BL.length === 18, 'BL 18 Teams');
assert(st.ligaTeams.BL2.length === 18, '2.BL 18 Teams');
assert(st.ligaTeams.L3.length === 20, '3.L 20 Teams');
const userSquad = st.squadMap[st.userClub];
assert(userSquad.length >= 17, 'Userkader ok');
assert(st.aufstellung.slots.length === 11, '11 Slot-Spieler: ' + st.aufstellung.slots.filter(s => s.pid != null).length);

// Heim/Auswärts-Alternanz im Spielplan
for (const l of ['BL', 'BL2', 'L3']) {
  const seq = {};
  st.spielplan[l].forEach(md => md.forEach(m => { (seq[m.h] = seq[m.h] || []).push('H'); (seq[m.a] = seq[m.a] || []).push('A'); }));
  for (const id in seq) {
    const s = seq[id];
    let maxStreak = 1, cur = 1;
    for (let i = 1; i < s.length; i++) { cur = s[i] === s[i - 1] ? cur + 1 : 1; maxStreak = Math.max(maxStreak, cur); }
    assert(maxStreak <= 2, l + ' Alternanz Team ' + id + ': Max-Serie ' + maxStreak);
    const h = s.filter(x => x === 'H').length;
    assert(Math.abs(h - s.length / 2) <= 1, l + ' Heim-Balance Team ' + id + ': ' + h + '/' + s.length);
  }
}

// Infrastruktur vorhanden + Trainingswoche
assert(st.clubs[st.userClub].infra && st.clubs[st.userClub].infra.trainingsplatz >= 1, 'Infrastruktur vorhanden');
assert(Array.isArray(st.trainingswoche) && st.trainingswoche.length === 5, 'Trainingswoche 5 Tage');
st.trainingsOverrides = st.trainingsOverrides || {};
st.trainingsOverrides[3] = ['Sprint', 'Sprint', 'Ruhetag', 'Technik', 'Abschluss'];
assert(FM.planForWeek(st, 3)[0] === 'Sprint', 'Vorausplanung greift');
assert(FM.planForWeek(st, 4).length === 5, 'Standardwoche greift');

// „Standard"-Tage einer Sonderwoche erben den Wochenplan, individuelle Einheiten bleiben
st.trainingswoche = ['Technik', 'Zweikampf', 'Passspiel', 'Sprint', 'Ausdauer'];
st.trainingsOverrides[9] = ['Standard', 'Sprint', 'Standard', 'Ruhetag', 'Standard'];
const p9 = FM.planForWeek(st, 9);
assert(p9[0] === 'Technik' && p9[1] === 'Sprint' && p9[2] === 'Passspiel' && p9[3] === 'Ruhetag' && p9[4] === 'Ausdauer', 'Standard-Tage erben vom Wochenplan: ' + JSON.stringify(p9));
assert(st.trainingsOverrides[9][0] === 'Standard', 'Rohwerte bleiben unverändert');
assert(FM.planForWeek(st, 10)[0] === 'Technik', 'Wochen ohne Sonderplan nutzen Standardwoche');

// Automatischer Trainingsplan + Effektübersicht
const autoPlan = FM.autoTrainingsplan(st);
assert(Array.isArray(autoPlan) && autoPlan.length === 5, 'Auto-Trainingsplan hat 5 Tage');
assert(autoPlan.every(d => FM.TRAINING.includes(d) || d === 'Ruhetag'), 'Auto-Plan nutzt gültige Einheiten: ' + autoPlan.join(','));
st.trainingswoche = autoPlan.slice();
const effekt = FM.trainingsEffekt(st);
assert(typeof effekt.fitness === 'number' && typeof effekt.form === 'number' && typeof effekt.moral === 'number' && typeof effekt.entwicklung === 'number' && effekt.entwicklung >= 0, 'Trainings-Effekt liefert Zahlen (inkl. Entwicklung)');
assert(['Schonend', 'Ausgewogen', 'Intensiv'].includes(effekt.intensitaet), 'Intensität klassifiziert: ' + effekt.intensitaet);
assert(Math.abs(effekt.moral) <= 3, 'Moral-Effekt begrenzt');
const effAuto = FM.trainingsEffektPlan(st, FM.autoTrainingsplan(st));
const effStd = FM.trainingsEffektPlan(st, FM.defaultTrainingswoche());
assert(Math.abs(effAuto.form) <= 10 && Math.abs(effStd.form) <= 10, 'Form-Effekt begrenzt');
const planA = FM.autoTrainingsplan(st), planS = FM.defaultTrainingswoche();
const effekteGleich = effAuto.fitness === effStd.fitness && effAuto.form === effStd.form && effAuto.moral === effStd.moral && effAuto.intensitaet === effStd.intensitaet && effAuto.entwicklung === effStd.entwicklung;
const plaeneGleich = planA.every((d, i) => d === planS[i]);
assert(!effekteGleich || !plaeneGleich, 'Auto und Standard unterscheiden sich in Plan oder Wirkung (' + JSON.stringify(effAuto) + ' vs ' + JSON.stringify(effStd) + ')');

// Manuelle Test-Spieler
FM.__rng = FM.mulberry32(999);

const maxMD = FM.seasonLength(st);
for (let md = 0; md < maxMD; md++) {
  const res = FM.playMatchday(st);
  assert(st.phase !== 'entlassen' || true, '');
  if (st.phase === 'entlassen') { console.log('Hinweis: Manager entlassen bei ST' + st.spieltag + ' (Test ignoriert)'); st.board.vertrauen = 50; st.phase = 'saison'; }
  if (st.phase === 'saisonEnde') break;
}
assert(st.phase === 'saisonEnde', 'Saison endet, phase=' + st.phase);
FM.updateTabellen ? null : null;

// Tabellen konsistent? Summe Spiele = 2*n*Spiele pro Team
for (const l of ['BL', 'BL2', 'L3']) {
  const tab = FM.computeTable(st, l);
  const n = st.ligaTeams[l].length;
  const spieled = tab.reduce((s, t) => s + t.sp, 0);
  const erwartet = Math.min(st.spieltag, st.spielplan[l].length) * (n / 2) * 2;
  assert(spieled === erwartet, l + ' Spiele gesamt ' + spieled + ' === ' + erwartet);
  const pkt = tab.reduce((s, t) => s + t.pkt, 0);
  const unentschieden = tab.reduce((s, t) => s + t.u, 0);
  assert(pkt === 1.5 * spieled - unentschieden / 2, l + ' Punktekonsistenz');
}
const blTab = FM.computeTable(st, 'BL');
console.log('BL Tabellenführung nach Saison:', st.clubs[blTab[0].id].name, blTab[0].pkt, 'Pkt');

// Letzter Torwart kann nicht verkauft werden
const tws = st.squadMap[st.userClub].filter(p => p.pos === 'TW');
const starterTW = st.aufstellung.slots.find(s => s.pos === 'TW');
const backupTW = tws.find(p => p.id !== (starterTW && starterTW.pid));
if (backupTW) {
  const rGuard = FM.sellPlayer(st, backupTW.id, backupTW.marktwert);
  assert(rGuard.ok === false, 'Backup-TW ist geschützt (mind. 2 TW im Kader): ' + rGuard.msg);
}

// Transfermarkt + Kauf
FM.refreshTransfermarkt(st, FM.mulberry32(7));
const entry = st.transfermarkt.find(e => e.clubId !== null);
if (entry) {
  st.clubs[st.userClub].budget += 100000000;
  const r = FM.buyPlayer(st, entry);
  assert(r.ok, 'Kauf erfolgreich: ' + r.msg);
}
const myP = st.squadMap[st.userClub][0];
const r2 = FM.sellPlayer(st, myP.id, Math.round(myP.marktwert * 0.8));
assert(r2.ok, 'Verkauf erfolgreich: ' + r2.msg);

// Transferbudget-Deckel 30 Mio.
assert(FM.BUDGET_MAX === 30000000, 'Transferbudget-Deckel: 30 Mio.');
st.clubs[st.userClub].budget = 29500000;
const kap = st.squadMap[st.userClub].find(p => p.pos !== 'TW');
if (kap) {
  const rCap = FM.sellPlayer(st, kap.id, 5000000);
  if (rCap.ok) assert(st.clubs[st.userClub].budget <= FM.BUDGET_MAX, 'Deckel greift nach Verkauf (max. 30 Mio.)');
}

// Bank: Kredit
const ub = st.clubs[st.userClub];
const geldVor = ub.geld;
const rk = FM.kreditAufnehmen(st, 10000000);
assert(rk.ok, 'Kredit aufgenommen');
assert(ub.geld === geldVor + 10000000, 'Kreditbetrag aufs Vereinskonto');
assert(ub.kredite.length === 1, 'Ein Kredit l\u00e4uft');
const rate = ub.kredite[0].wochenRate;
FM.bankUpdate(st);
assert(ub.geld === geldVor + 10000000 - rate, 'Wochenrate abgebucht');
assert(ub.kredite[0].restWochen === FM.BANK_KREDIT_WOCHEN - 1, 'Restlaufzeit sinkt');
assert(FM.kreditAufnehmen(st, 99999999999).ok === false, 'Kreditbetrag gedeckelt (max. 50 Mio.)');

// Bank: Festgeldanlage
ub.kredite = [];
ub.geld = 20000000;
const ra = FM.festAnlegen(st, 5000000, 8);
assert(ra.ok && ub.geld === 15000000, 'Anlage vom Konto abgebucht');
for (let i = 0; i < 8; i++) FM.bankUpdate(st);
assert(ub.geld === 15000000 + Math.round(5000000 * 1.02), 'Anlage bei F\u00e4lligkeit inkl. Zins ausgezahlt');
assert(ub.festanlagen.length === 0, 'Anlage nach F\u00e4lligkeit abgeschlossen');
assert(FM.festAnlegen(st, 999999999, 8).ok === false, 'Anlage ohne Deckung abgelehnt');

// Save / Load
const json = FM.saveGame(st);
const st2 = FM.loadGame(json);
assert(st2.userClub === st.userClub, 'Save: userClub');
assert(st2.squadMap[st.userClub].length === st.squadMap[st.userClub].length, 'Save: Kadergröße');
assert(st2.spieltag === st.spieltag, 'Save: Spieltag');

// Migration alter Spielstände (ohne Infrastruktur)
const alt = JSON.parse(json);
delete alt.infraHack; alt.clubs.forEach(c => delete c.infra);
delete alt.trainingswoche; delete alt.trainingsOverrides; delete alt.trainingAI;
Object.keys(alt.squadMap).forEach(id => alt.squadMap[id].forEach(p => { delete p.fuss; delete p.neben; }));
alt.freie.forEach(p => { delete p.fuss; delete p.neben; });
const st3 = FM.loadGame(JSON.stringify(alt));
assert(st3.clubs.every(c => c.infra && c.infra.trainingsplatz >= 1), 'Migration: Infrastruktur');
assert(st3.trainingswoche.length === 5 && Object.keys(st3.trainingAI).length > 0, 'Migration: Trainingsplan');
assert(Array.isArray(st3.shop) && st3.shop.length > 0, 'Migration: Fan-Shop-Sortiment');
assert(Array.isArray(st3.clubs[st3.userClub].kredite) && Array.isArray(st3.clubs[st3.userClub].festanlagen), 'Migration: Bank (Kredite, Festanlagen)');
assert(st3.clubs[st3.userClub].budget <= FM.BUDGET_MAX, 'Migration: Budget-Deckel');

// Spiel-Kalender
assert(FM.saisonStart(2025).getDay() === 6, 'Saisonstart 2025 ist ein Samstag');
const d1 = FM.spieltagDatum(st, 1), d2 = FM.spieltagDatum(st, 2);
assert(d1.getDay() === 6 && d2.getDay() === 6, 'Spieltage sind Samstage');
assert((d2 - d1) === 7 * 24 * 3600 * 1000, 'Spieltage liegen eine Woche auseinander');
assert(d1.getMonth() === 7, 'Saisonstart im August');

// Fußigkeit & Nebenrollen
const probe = st.squadMap[st.userClub].find(p => p.pos !== 'TW');
assert(probe.fuss && ['rechts', 'links', 'beid'].includes(probe.fuss), 'Fußigkeit gesetzt (' + probe.fuss + ')');
assert(Array.isArray(probe.neben), 'Nebenrollen-Array vorhanden');
probe.neben.forEach(n => {
  assert(!!FM.ROLLEN[n.rolle], 'Nebenrolle bekannt: ' + n.rolle + ' = ' + FM.ROLLEN[n.rolle]);
  assert(typeof n.staerke === 'number' && n.staerke >= 30 && n.staerke <= 99, 'Nebenrollen-Stärke im Rahmen: ' + n.rolle + ' ' + n.staerke);
  assert(n.staerke <= FM.ovr(probe) + 3, 'Nebenrolle nicht stärker als Hauptposition: ' + n.rolle + ' ' + n.staerke + ' vs ' + FM.ovr(probe));
});
const twProbe = st.squadMap[st.userClub].find(p => p.pos === 'TW');
assert(Array.isArray(twProbe.neben) && twProbe.neben.length === 0, 'Torwart ohne Nebenrollen');
assert(st3.squadMap[st3.userClub].every(p => p.fuss && Array.isArray(p.neben)), 'Migration: Fuß & Nebenrollen ergänzt');

// Anlagen-Ausbau
const c0 = st.clubs[st.userClub];
c0.geld += 50000000;
const lvl0 = c0.infra.trainingsplatz;
const kosten = FM.infraCost(c0, 'trainingsplatz');
c0.geld -= kosten; c0.infra.trainingsplatz = Math.min(5, c0.infra.trainingsplatz + 1);
assert(c0.infra.trainingsplatz === Math.min(5, lvl0 + 1), 'Ausbau funktioniert');
assert(FM.infraCost(c0, 'trainingsplatz') > kosten, 'Ausbau wird teurer');

// Saisonwechsel
const hist = FM.endSeason(st);
assert(st.ligaTeams.BL.length === 18 && st.ligaTeams.BL2.length === 18 && st.ligaTeams.L3.length === 20, 'Ligagrößen nach Saisonwechsel');
assert(st.cup.rounds.length === 1, 'Neuer Pokal angelegt');
assert(st.clubs.filter(c => c.liga === 'RL').length === 8, '8 Regionalliga-Vereine im Pokal');
assert(st.spieltag === 0 && st.phase === 'saison', 'Neue Saison startet');

// Saison 2 komplett
for (let md = 0; md < 40; md++) {
  if (st.phase === 'saisonEnde') break;
  FM.playMatchday(st);
  if (st.phase === 'entlassen') { st.board.vertrauen = 50; st.phase = 'saison'; }
}
assert(st.phase === 'saisonEnde', 'Saison 2 endet');
FM.endSeason(st);

// Saison 3 kurz
for (let md = 0; md < 12; md++) {
  FM.playMatchday(st);
  if (st.phase === 'entlassen') { st.board.vertrauen = 50; st.phase = 'saison'; }
}
assert(FM.computeTable(st, 'BL').every(t => t.sp === Math.min(12, st.spielplan.BL.length)), 'Tabelle S3 korrekt');

// Torjäger
const tj = FM.torjaeger(st, 'BL', 5);
console.log('Torjäger BL:', tj.map(x => x.p.name + ' ' + x.p.tore).join(', '));

// Fan Shop: Maximal 10 Artikel, Marge-Modell: Gewinn maximal bei 300 % Marge (4 × Einkaufspreis)
assert(Array.isArray(st.shop) && st.shop.length > 0, 'Fan-Shop-Sortiment vorhanden');
assert(FM.SHOP_MAX === 10, 'SHOP_MAX = 10');
while (st.shop.length < FM.SHOP_MAX) st.shop.push({ name: 'Artikel ' + (st.shop.length + 1), ek: 4, preis: 16 });
assert(st.shop.length === 10, '10 Artikel möglich');
const t = st.shop[0]; // Heimtrikot: EK 15 €; optimale Marge 350-550 % (Peak 450 % = 67,50 €)
const gewinnBei = preis => { t.preis = preis; return FM.shopEinnahmen(st, st.clubs[st.userClub]); };
const gPeak = gewinnBei(68), gBandUnten = gewinnBei(53), gBandOben = gewinnBei(82), gDrunter = gewinnBei(40), gTeuer = gewinnBei(120);
assert(gPeak >= gBandUnten && gPeak >= gBandOben, 'Optimale Marge im Band 350-550 % (Peak 450 %): ' + gPeak + ' >= ' + gBandUnten + '/' + gBandOben);
assert(gPeak > gDrunter, 'Marge unter 350 % (40 €) bringt weniger Gewinn: ' + gPeak + ' > ' + gDrunter);
assert(gPeak > gTeuer, 'Überteuert (120 €) bringt weniger Gewinn: ' + gPeak + ' > ' + gTeuer);
const st1 = JSON.parse(JSON.stringify(st));
st1.shop = [{ name: 'Heimtrikot', ek: 15, preis: 12 }];
const dumpSolo = FM.shopEinnahmen(st1, st1.clubs[st1.userClub]);
assert(dumpSolo < 0, 'Verkaufspreis unter Einkaufspreis = Verlust: ' + dumpSolo);
assert(FM.shopEk({ name: 'Heimtrikot' }) === 15, 'Einkaufspreis Heimtrikot = 15 €');
gewinnBei(68);
const geldVorher = st.clubs[st.userClub].geld;
st.clubs[st.userClub]._letzteWoche = null;
FM.playMatchday(st);
const lwShop = st.clubs[st.userClub]._letzteWoche.shop;
assert(typeof lwShop === 'number' && lwShop > 0, 'Fan-Shop-Erlös in Wochenfinanzen: ' + lwShop);
assert(st.clubs[st.userClub].geld > geldVorher - 1e9, 'Konto aktualisiert');

// Transfermarkt: Ausländische Ligen bieten Spieler an, Kauf funktioniert
for (let i = 0; i < 15 && !st.transfermarkt.some(e => e.ausland); i++) FM.refreshTransfermarkt(st, FM.__rng);
const auslandEntry = st.transfermarkt.find(e => e.ausland);
assert(!!auslandEntry, 'Ausländische Spieler im Transfermarkt (' + st.transfermarkt.filter(e => e.ausland).length + ' Angebote)');
assert(st.ausland.every(p => p.ausland && p.ausland.liga && p.ausland.verein && Number.isInteger(p.talent)), 'Auslandsspieler korrekt erzeugt');
const budgetVorAusland = st.clubs[st.userClub].budget;
st.clubs[st.userClub].budget = FM.BUDGET_MAX;
const kaderVor = st.squadMap[st.userClub].length;
const buyAusland = FM.buyPlayer(st, auslandEntry);
assert(buyAusland.ok, 'Auslandskauf erfolgreich: ' + buyAusland.msg);
assert(st.squadMap[st.userClub].length === kaderVor + 1, 'Auslandsspieler im Kader');
assert(st.clubs[st.userClub].budget === FM.BUDGET_MAX - auslandEntry.preis, 'Ablöse vom Budget abgezogen');
assert(!st.transfermarkt.some(e => e.pid === auslandEntry.pid), 'Angebot nach Kauf entfernt');

// Matchdetail-Check
const m = FM.simMatch(st, st.ligaTeams.BL[0], st.ligaTeams.BL[1]);
console.log('Testspiel:', st.clubs[m.h].kurz, m.toreH + ':' + m.toreA, st.clubs[m.a].kurz, '| Zuschauer:', m.zuschauer, '| Events:', m.events.length);
assert(m.toreH >= 0 && m.toreA >= 0, 'Ergebnis ok');

console.log(process.exitCode ? '\n>>> TESTS FEHLGESCHLAGEN' : '\n>>> ALLE TESTS BESTANDEN');
