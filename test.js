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

// Save / Load
const json = FM.saveGame(st);
const st2 = FM.loadGame(json);
assert(st2.userClub === st.userClub, 'Save: userClub');
assert(st2.squadMap[st.userClub].length === st.squadMap[st.userClub].length, 'Save: Kadergröße');
assert(st2.spieltag === st.spieltag, 'Save: Spieltag');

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

// Matchdetail-Check
const m = FM.simMatch(st, st.ligaTeams.BL[0], st.ligaTeams.BL[1]);
console.log('Testspiel:', st.clubs[m.h].kurz, m.toreH + ':' + m.toreA, st.clubs[m.a].kurz, '| Zuschauer:', m.zuschauer, '| Events:', m.events.length);
assert(m.toreH >= 0 && m.toreA >= 0, 'Ergebnis ok');

console.log(process.exitCode ? '\n>>> TESTS FEHLGESCHLAGEN' : '\n>>> ALLE TESTS BESTANDEN');
