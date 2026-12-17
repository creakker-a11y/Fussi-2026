# ⚽ Fußballmanager 2026

Ein deutscher Fußballmanager für die **1. Bundesliga, 2. Bundesliga und 3. Liga** (Saison 2025/26) im Stil der Klassiker **Anstoss** und **Bundesligamanager Hattrick**. Komplett offline als Browser-Spiel — keine Installation, kein Server, keine Anmeldung.

## Starten

Einfach `index.html` im Browser öffnen (Doppelklick genügt).

Alternativ mit einem kleinen lokalen Server:

```bash
cd fussballmanager
python3 -m http.server 8080
# dann http://localhost:8080 öffnen
```

## Features

- **56 echte Vereine** der Saison 2025/26 in drei Ligen (18/18/20) mit Spielstärken, Stadiongrößen und Fan-Basen
- **Vollsimulierte Ligen**: Spieltage mit Live-Ticker (Tore, Karten, Verletzungen, minute-genau), Ø ~3,4 Tore/Spiel, realistischer Heimvorteil
- **Kader-Management**: generierte Spieler mit 7 Attributen, Form, Fitness, Moral, Verletzungen, Sperren, Verträgen, Marktwerten und Potenzial
- **Taktik**: 7 Formationen (4-4-2, 4-2-3-1, 3-5-2, …), Verhaltensweise (Offensiv/Defensiv/Konter), Pressing, automatische Aufstellung, handvergebene Positionen
- **Tab „Aufstellung"**: eine integrierte Ansicht — oben die elf Startplätze, darunter der weitere Kader; Formation, Taktik und Pressing stehen über der Tabelle, darüber die **Spielfeld-Ansicht „Startelf auf einen Blick"** (horizontal wie am TV gedreht: Tor links, Sturm rechts, alle 11 ohne Scrollen; pro Karte nur Position, „M. Mustermann" und Stärke; Verletzte/Gesperrte rot markiert; Klick blendet die Attribute in der Karte ein (inkl. Nebenrollen mit Stärke, z. B. IV 78 · LA 72, und Fußigkeit als Fußabdruck — linker Fuß gespiegelt, bei beidfüßigen Spielern beide), × nimmt den Spieler aus der Elf); **Drag & Drop**: Spieler zwischen den Positionen tauschen, per Maus aus dem Kader auf eine Position ziehen, einen Startelf-Spieler direkt mit einem Kader-Spieler tauschen (Zeile in der Tabelle) oder ihn aus der Elf nehmen (auf die Tabelle ziehen); die Kader-Tabelle zeigt farbige Positions-Badges (TW, AB, MI, ST), darunter direkt die Tabelle des weiteren Kaders, dazu die **Gesamtstärke der Aufstellung** als große Zahl (mit TW/Abwehr/Mittelfeld/Sturm), die sich sofort bei jedem Wechsel der Formation oder jedem Spielertausch aktualisiert. Nach jedem Spieltag und jeder Pokalrunde springt das Spiel automatisch dorthin zurück
- **Training individuell pro Wochentag**: Standardwoche (Mo–Fr frei, Sa Spieltag, So Ruhetag) plus Vorausplanung für die kommenden Spieltage — jede Einheit wirkt einzeln auf Attribute und Fitness; **⚡ Automatisch** wählt die beste Intensität und die stärksten Programme für den Kader und trägt sie in die Vorausplanung ein; eine Übersicht mit großen Zahlen zeigt die erwartete Wirkung auf **Fitness, Form und Stimmung** je Woche sowie die Intensitätsstufe (Schonend/Ausgewogen/Intensiv)
- **Vereinsanlagen mit Ausbau** (Stufen 1–5): **Trainingsplatz** (Trainingseffekt, Fitness-Erholung, weniger Verletzungen), **Stadionumfeld** (Zuschauer, Fan-Wachstum), **Geschäftsbüro** (TV-/Sponsorengelder), **Fan Shop** (Merchandising) — Ausbau kostet Vereinsgeld, unterhält laufende Kosten; auch die KI-Vereine bauen aus
- **Spielplan mit echtem Heim/Auswärts-Wechsel**: keine Serie von Heim- oder Auswärtsspielen über zwei Spiele hinaus
- **Transfermarkt**: KI-Vereine setzen Spieler auf die Liste, ablösefreie Spieler, Verkauf mit eigener Ablöseforderung, Transferbudget getrennt vom Vereinskonto (Deckel: max. 30 Mio. €) — dazu rollierende Angebote aus **ausländischen Ligen** (Premier League, La Liga, Serie A, Ligue 1, Eredivisie) mit Vereinsname und Liga-Badge
- **Fan Shop mit eigenem Sortiment**: bis zu 10 Artikel (Trikot, Schal, Fahne, Mütze, …) mit Einkaufspreis und frei einstellbarem Verkaufspreis — der Gewinn pro Stück ist Verkaufspreis minus Einkauf; der Absatz reagiert auf den Preis, der Gewinn ist im Bereich **350–550 % Marge** maximal (Peak bei ca. 450 %), unter dem Einkaufspreis entsteht Verlust; Gewinne fließen wöchentlich aufs Vereinskonto und wachsen mit Fan-Anhang und Shop-Ausbau
- **Finanzen**: TV-Gelder nach Liga, echte Ticket-Einnahmen pro Heimspiel (Preis je Liga × Zuschauer), Merchandising und Fan-Shop-Erlöse, Gehälter, Personal, Anlagenkosten
- **Bank** (im Finanzen-Tab): Kontostand, Kredite mit Zins (8 % gesamt, 34 Wochen, wöchentliche Rate, max. 3 gleichzeitig) und Festgeldanlagen für feste Laufzeiten (8/16/34 Wochen mit 2/4,5/10 % Zins)
- **Vorstand**: Saisonziel je nach Verein und Schwierigkeit, Vertrauen, Entlassung bei dauerhaftem Misserfolg
- **DFB-Pokal** mit 64 Teams (inkl. fiktiver Regionalligisten) über die Saison
- **Auf- und Abstieg** wie in echt: direkte Auf-/Absteiger plus **Relegation** (Hin- und Rückspiel) zwischen 1./2. und 2./3. Liga
- **Saisonwechsel**: Spieler werden älter, entwickeln sich oder beenden Karrieren, Nachwuchs rückt nach, neue Regionalliga-Aufsteiger in der 3. Liga
- **Tabellen** mit Europapokal-/Relegations-/Abstiegszonen, Torjägerlisten, Spielplänen, Nachrichten
- **Speichern/Laden** lokal im Browser (Automatik nach jedem Spieltag)
- Drei Schwierigkeitsgrade: Amateur / Profi / Legende

## Technik

- Reines **HTML/CSS/JavaScript**, keine Abhängigkeiten, keine Build-Tools
- Engine (`js/engine.js`) ist DOM-frei und headless testbar
- Deterministischer Zufall (Seed-basiert) für reproduzierbare Tests

## Tests

```bash
npm install        # nur für den UI-Test (jsdom)
npm test           # Engine-Test: mehrere komplette Saisons headless
npm run test:ui    # UI-Smoke-Test über jsdom
```

## Projektstruktur

```
index.html          Einstiegspunkt
css/style.css       Dark-Theme-UI
js/data.js          Vereine, Ligen, Formations- und Namenpools
js/engine.js        Spiellogik: Simulation, Saison, Transfers, Finanzen
js/ui.js            Alle Bildschirme und der Live-Spieltag
test.js             Headless-Engine-Tests
uitest.js           jsdom-UI-Smoke-Test
```

## Hinweis zu den Daten

Die Vereine entsprechen dem Stand der Saison 2025/26. Kader und Spieler werden prozedural generiert (echte Spielerdaten wären aus Lizenzgründen und mangels Datenquelle nicht enthalten).
