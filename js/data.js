/* ============================================================
   Fußballmanager 2026 – Daten (Saison 2025/26, 1. – 3. Liga)
   ============================================================ */
(function (root) {
  'use strict';
  const FM = root.FM = root.FM || {};

  /* -------- Ligen -------- */
  const LIGEN = {
    BL:  { id: 'BL',  name: '1. Bundesliga',     kurz: 'BL',  teams: 18, auf: 2, playoff: 1, abstieg: 0, abPlayoff: 2 },
    BL2: { id: 'BL2', name: '2. Bundesliga',     kurz: '2.BL', teams: 18, auf: 2, playoff: 1, abstieg: 2, abPlayoff: 1 },
    L3:  { id: 'L3',  name: '3. Liga',           kurz: '3.L', teams: 20, auf: 3, playoff: 0, abstieg: 3, abPlayoff: 0 }
  };

  /* -------- Vereine: [name, kurz, liga, staerke(0-100), stadion, stadt] -------- */
  const VEREINE = [
    // 1. Bundesliga
    ['FC Bayern München', 'FCB', 'BL', 92, 75000, 'München'],
    ['Bayer 04 Leverkusen', 'B04', 'BL', 86, 30210, 'Leverkusen'],
    ['Borussia Dortmund', 'BVB', 'BL', 87, 81365, 'Dortmund'],
    ['RB Leipzig', 'RBL', 'BL', 85, 47069, 'Leipzig'],
    ['Eintracht Frankfurt', 'SGE', 'BL', 83, 58000, 'Frankfurt'],
    ['VfB Stuttgart', 'VfB', 'BL', 82, 60449, 'Stuttgart'],
    ['SC Freiburg', 'SCF', 'BL', 78, 34700, 'Freiburg'],
    ['SV Werder Bremen', 'SVW', 'BL', 76, 42100, 'Bremen'],
    ['Borussia Mönchengladbach', 'BMG', 'BL', 77, 54022, 'Mönchengladbach'],
    ['VfL Wolfsburg', 'WOB', 'BL', 78, 30000, 'Wolfsburg'],
    ['1. FSV Mainz 05', 'M05', 'BL', 75, 33305, 'Mainz'],
    ['FC Augsburg', 'FCA', 'BL', 73, 30660, 'Augsburg'],
    ['TSG 1899 Hoffenheim', 'TSG', 'BL', 74, 30150, 'Sinsheim'],
    ['1. FC Union Berlin', 'FCU', 'BL', 74, 22012, 'Berlin'],
    ['FC St. Pauli', 'STP', 'BL', 72, 29546, 'Hamburg'],
    ['1. FC Heidenheim', 'FCH', 'BL', 70, 15000, 'Heidenheim'],
    ['Hamburger SV', 'HSV', 'BL', 74, 57000, 'Hamburg'],
    ['1. FC Köln', 'KOE', 'BL', 73, 50000, 'Köln'],
    // 2. Bundesliga
    ['FC Schalke 04', 'S04', 'BL2', 70, 62271, 'Gelsenkirchen'],
    ['Hertha BSC', 'BSC', 'BL2', 70, 74667, 'Berlin'],
    ['Fortuna Düsseldorf', 'F95', 'BL2', 65, 54600, 'Düsseldorf'],
    ['Hannover 96', 'H96', 'BL2', 66, 49000, 'Hannover'],
    ['Karlsruher SC', 'KSC', 'BL2', 62, 34302, 'Karlsruhe'],
    ['SC Paderborn 07', 'SCP', 'BL2', 61, 15000, 'Paderborn'],
    ['Holstein Kiel', 'KSV', 'BL2', 62, 15034, 'Kiel'],
    ['1. FC Nürnberg', 'FCN', 'BL2', 63, 50000, 'Nürnberg'],
    ['SV Darmstadt 98', 'SVD', 'BL2', 60, 17810, 'Darmstadt'],
    ['Eintracht Braunschweig', 'BTSV', 'BL2', 57, 23325, 'Braunschweig'],
    ['SC Preußen Münster', 'PRM', 'BL2', 56, 14300, 'Münster'],
    ['SpVgg Greuther Fürth', 'SGF', 'BL2', 57, 16626, 'Fürth'],
    ['1. FC Kaiserslautern', 'FCK', 'BL2', 63, 49780, 'Kaiserslautern'],
    ['SV Elversberg', 'SVE', 'BL2', 58, 10000, 'Elversberg'],
    ['VfL Bochum', 'VFL', 'BL2', 62, 26000, 'Bochum'],
    ['1. FC Magdeburg', 'FCM', 'BL2', 60, 30098, 'Magdeburg'],
    ['Arminia Bielefeld', 'DSC', 'BL2', 59, 26515, 'Bielefeld'],
    ['SG Dynamo Dresden', 'SGD', 'BL2', 60, 32066, 'Dresden'],
    // 3. Liga
    ['FC Energie Cottbus', 'FCE', 'L3', 52, 22528, 'Cottbus'],
    ['Rot-Weiss Essen', 'RWE', 'L3', 53, 20650, 'Essen'],
    ['1. FC Saarbrücken', 'FCS', 'L3', 51, 16003, 'Saarbrücken'],
    ['MSV Duisburg', 'MSV', 'L3', 52, 31500, 'Duisburg'],
    ['SV Wehen Wiesbaden', 'SVW-W', 'L3', 53, 17500, 'Wiesbaden'],
    ['Erzgebirge Aue', 'AUE', 'L3', 50, 16485, 'Aue'],
    ['FC Hansa Rostock', 'HRO', 'L3', 53, 29500, 'Rostock'],
    ['FC Viktoria Köln', 'VKN', 'L3', 50, 8300, 'Köln'],
    ['SC Verl', 'VER', 'L3', 47, 5001, 'Verl'],
    ['SSV Ulm 1846', 'ULM', 'L3', 52, 19500, 'Ulm'],
    ['SV Waldhof Mannheim', 'WAL', 'L3', 50, 25667, 'Mannheim'],
    ['FC Ingolstadt 04', 'FCI', 'L3', 52, 15000, 'Ingolstadt'],
    ['TSG Hoffenheim II', 'TSG2', 'L3', 46, 6800, 'Sinsheim'],
    ['VfB Stuttgart II', 'VFB2', 'L3', 46, 11000, 'Stuttgart'],
    ['TSV Havelse', 'HAV', 'L3', 40, 5000, 'Garbsen'],
    ['1. FC Schweinfurt 05', 'SCH', 'L3', 44, 10500, 'Schweinfurt'],
    ['Jahn Regensburg', 'JAH', 'L3', 52, 15100, 'Regensburg'],
    ['1. FC Lok Leipzig', 'LOK', 'L3', 46, 15000, 'Leipzig'],
    ['SV Sandhausen', 'SVS', 'L3', 48, 15414, 'Sandhausen'],
    ['SC Freiburg II', 'SCF2', 'L3', 45, 5000, 'Freiburg']
  ];

  /* -------- Namen -------- */
  const VN = ['Lukas','Jonas','Felix','Maximilian','Leon','Niklas','Tim','Florian','Julian','Kevin','Marcel','Pascal','Fabian','Daniel','Simon','Jan','Moritz','Erik','Paul','Nico','Tobias','Bennet','Lennart','Marius','Jannik','Robin','Sebastian','Christoph','Alexander','David','Marek','Tomas','Piotr','Luka','Ivan','Marko','Nikola','Milan','Emre','Kaan','Burak','Yusuf','Mehmet','Ilias','Karim','Youssef','Amine','Sofian','Moussa','Ibrahima','Cheick','Sadio','Kwasi','Emeka','Jann-Fiete','Arne','Nelson','Malik','Dario','Filippo','Ante','Lovro','Filip','Robert','Andreas','Thomas','Matthias','Stefan','Martin','Christian','Patrick','Christopher','Denis','Sergej','Dmitrij','Vladimir','László','Klaas','Hauke','Bent','Rocco','Luca','Matteo','Noah','Elias','Samuel','Jonathan','Joel','Til','Bruno','Enzo','Théo','Quentin','Adrian','Marco','Sandro','Nuno','Diogo','Hugo','Rafael','Gustavo','Facundo','Nicolás','Diego','Andrés','Mateus','Vinícius','Kenan','Rintaro','Takumi','Hyun-woo','Min-jae','Jae-sung'];
  const NN = ['Müller','Schmidt','Schneider','Fischer','Weber','Meyer','Wagner','Becker','Schulz','Hoffmann','Schäfer','Koch','Bauer','Richter','Klein','Wolf','Schröder','Neumann','Braun','Krüger','Hofmann','Lange','Zimmermann','Kruse','Hartmann','Lorenz','Krause','Vogt','Maier','Lehmann','Köhler','Herrmann','König','Walter','Huber','Kaiser','Fuchs','Peters','Lang','Scholz','Weiß','Jung','Hahn','Kempe','Vogel','Reimann','Tiedemann','Backhaus','Novak','Kowalski','Wojcik','Lewandowski','Zielinski','Petrov','Ivanov','Dimitrov','Horvat','Kovacic','Perisic','Jurić','Marić','Pavlović','Novaković','Yilmaz','Demir','Kaya','Aydın','Özdemir','Şahin','Çelik','Dogan','Bouhaddouz','El Idrissi','Ben Amor','Hakimi','Zaidi','Mbayo','Diallo','Traoré','Keita','Koné','Touré','Sissoko','Osei','Mensah','Nketiah','Okafor','Eze','Klose','Podolski','Gomez','Höwedes','Draum','Brenner','Waldmann','Steinmann','Ehlers','Brams','Heimeroth','Reinhardt','Kleinhansl','Groiss','Pfeiffer','Weinzierl','Neuhaus','Baumgart','Lindner','Gruber','Ebner','Steiner','Haas','Pichler','Aigner','Bauer','Brunner','Wagner','Fischer','Beier','König','Kuntz','Rudiger','Schuster','Simonis','Ziegler','Thiel','Brandt','Krämer','Neuendorf','Frederiksen','Jensen','Nielsen','Larsen','Olesen','Rossi','Ferrari','Esposito','Ricci','Moretti','Silva','Santos','Costa','Pereira','Fonseca','Mendes','García','Martín','López','Serrano','Vargas','Rojas','Molina','Nakamura','Tanaka','Sato','Kim','Park','Choi'];

  /* -------- Nationen (nur kosmetisch) -------- */
  const NATIONEN = ['Deutschland','Deutschland','Deutschland','Deutschland','Österreich','Schweiz','Polen','Tschechien','Kroatien','Serbien','Türkei','Frankreich','Spanien','Italien','Niederlande','Belgien','Dänemark','Brasilien','Argentinien','Japan','Korea Rep.','Senegal','Nigeria','Marokko','Algerien','Tunesien','Ghana','Portugal','Schweden','Norwegen','Ungarn','Rumänien','Slowakei','Slowenien','Bosnien','Ukraine'];

  /* -------- Attribute -------- */
  const ATTR = ['tempo','abschluss','pass','zweikampf','technik','kondition','torwart'];

  const FORMATIONEN = {
    '4-4-2':   { tw: 1, ab: 4, mi: 4, st: 2, abRollen: ['LV','IV','IV','RV'], miRollen: ['LM','ZM','ZM','RM'], stRollen: ['MS','MS'] },
    '4-4-2D':  { tw: 1, ab: 4, mi: 4, st: 2, abRollen: ['LV','IV','IV','RV'], miRollen: ['LM','DM','OM','RM'], stRollen: ['MS','MS'] },
    '4-3-3':   { tw: 1, ab: 4, mi: 3, st: 3, abRollen: ['LV','IV','IV','RV'], miRollen: ['ZM','ZM','ZM'], stRollen: ['LA','MS','RA'] },
    '4-2-3-1': { tw: 1, ab: 4, mi: 5, st: 1, abRollen: ['LV','IV','IV','RV'], miRollen: ['DM','DM','OM','OM','OM'], stRollen: ['MS'] },
    '3-5-2':   { tw: 1, ab: 3, mi: 5, st: 2, abRollen: ['IV','IV','IV'], miRollen: ['LM','ZM','DM','ZM','RM'], stRollen: ['MS','MS'] },
    '5-3-2':   { tw: 1, ab: 5, mi: 3, st: 2, abRollen: ['LV','IV','IV','IV','RV'], miRollen: ['ZM','ZM','ZM'], stRollen: ['MS','MS'] },
    '4-1-4-1': { tw: 1, ab: 4, mi: 4, st: 2, abRollen: ['LV','IV','IV','RV'], miRollen: ['DM','LM','ZM','RM'], stRollen: ['OM','MS'] }
  };
  const ROLLEN = {
    TW: 'Torwart', LV: 'Linksverteidiger', IV: 'Innenverteidiger', RV: 'Rechtsverteidiger',
    LM: 'Linkes Mittelfeld', ZM: 'Zentrales Mittelfeld', RM: 'Rechtes Mittelfeld',
    DM: 'Defensives Mittelfeld', OM: 'Offensives Mittelfeld',
    LA: 'Linksaußen', RA: 'Rechtsaußen', MS: 'Mittelstürmer'
  };
  const TAKTIK = ['Offensiv','Ausgewogen','Defensiv','Konterspiel'];
  const PRESSE = ['Ruhig','Mittig','Hoch'];
  const TRAINING = ['Ausgleich','Ausdauer','Zweikampf','Technik','Passspiel','Abschluss','Sprint'];

  FM.LIGEN = LIGEN;
  FM.VEREINE = VEREINE;
  FM.VN = VN;
  FM.NN = NN;
  FM.NATIONEN = NATIONEN;
  FM.ATTR = ATTR;
  // Ausländische Ligen als Transferquelle (bonus = Qualitätszuschlag bei der Spielergenerierung)
  const AUSLAND = [
    { liga: 'Premier League', land: 'England', bonus: 8, vereine: ['Manchester United', 'Liverpool FC', 'Arsenal FC', 'Chelsea FC', 'Tottenham Hotspur', 'Manchester City', 'Newcastle United', 'Aston Villa'] },
    { liga: 'La Liga', land: 'Spanien', bonus: 6, vereine: ['FC Barcelona', 'Real Madrid', 'Atlético Madrid', 'Sevilla FC', 'Real Sociedad', 'Athletic Bilbao', 'FC Villarreal', 'Real Betis'] },
    { liga: 'Serie A', land: 'Italien', bonus: 5, vereine: ['Juventus Turin', 'AC Mailand', 'Inter Mailand', 'SSC Neapel', 'AS Rom', 'Lazio Rom', 'Atalanta Bergamo', 'AC Florenz'] },
    { liga: 'Ligue 1', land: 'Frankreich', bonus: 4, vereine: ['Paris Saint-Germain', 'Olympique Marseille', 'Olympique Lyon', 'AS Monaco', 'LOSC Lille', 'Stade Rennais', 'OGC Nizza', 'RC Lens'] },
    { liga: 'Eredivisie', land: 'Niederlande', bonus: 1, vereine: ['Ajax Amsterdam', 'PSV Eindhoven', 'Feyenoord Rotterdam', 'AZ Alkmaar', 'FC Twente', 'FC Utrecht', 'Vitesse Arnheim', 'SC Heerenveen'] }
  ];

  FM.FORMATIONEN = FORMATIONEN;
  FM.AUSLAND = AUSLAND;
  FM.ROLLEN = ROLLEN;
  FM.TAKTIK = TAKTIK;
  FM.PRESSE = PRESSE;
  FM.TRAINING = TRAINING;
})(typeof window !== 'undefined' ? window : globalThis);
