/* ============================================================
   Fußballmanager 2026 – Spiel-Engine
   ============================================================ */
(function (root) {
  'use strict';
  const FM = root.FM = root.FM || {};
  const D = FM;

  /* ---------------- RNG ---------------- */
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  /* ---------------- Hilfsfunktionen ---------------- */
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rint = (rng, a, b) => a + Math.floor(rng() * (b - a + 1));
  const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];
  const gauss = (rng, mu, sd) => {
    let u = 0, v = 0;
    while (u === 0) u = rng();
    while (v === 0) v = rng();
    return mu + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };

  function ovr(p) {
    const a = p.attrs;
    if (p.pos === 'TW') return Math.round(0.82 * a.torwart + 0.10 * a.kondition + 0.08 * a.technik);
    if (p.pos === 'AB') return Math.round(0.30 * a.zweikampf + 0.24 * a.tempo + 0.14 * a.pass + 0.14 * a.technik + 0.18 * a.kondition);
    if (p.pos === 'MI') return Math.round(0.28 * a.pass + 0.20 * a.technik + 0.15 * a.tempo + 0.15 * a.zweikampf + 0.12 * a.kondition + 0.10 * a.abschluss);
    return Math.round(0.35 * a.abschluss + 0.20 * a.technik + 0.20 * a.tempo + 0.15 * a.pass + 0.10 * a.kondition);
  }

  function marktwert(p) {
    const o = ovr(p);
    let base = Math.pow(o / 100, 6.2) * 70000000;
    let af;
    const age = p.alter;
    if (age <= 21) af = 1.25; else if (age <= 25) af = 1.35; else if (age <= 29) af = 1.0;
    else if (age <= 32) af = 0.55; else if (age <= 34) af = 0.3; else af = 0.12;
    return Math.max(25000, Math.round(base * af / 10000) * 10000);
  }

  function gehaltVon(wert) { return Math.max(800, Math.round(wert / 130 / 50) * 50); }

  /* ---------------- Fußigkeit & Nebenrollen ---------------- */
  const LINKSROLLEN = ['LV', 'LM', 'LA'];
  const RECHTSROLLEN = ['RV', 'RM', 'RA'];

  function fussAuswahl(rng) {
    const x = rng();
    return x < 0.62 ? 'rechts' : x < 0.9 ? 'links' : 'beid';
  }

  function genNeben(rng, pos, o, fuss) {
    if (pos === 'TW') return [];
    const pools = { AB: ['IV', 'LV', 'RV', 'DM'], MI: ['ZM', 'DM', 'OM', 'LM', 'RM', 'LA', 'RA'], ST: ['MS', 'LA', 'RA', 'OM'] };
    const pool = pools[pos].slice();
    const x = rng();
    const n = x < 0.15 ? 0 : x < 0.65 ? 1 : 2;
    const out = [];
    for (let i = 0; i < n && pool.length; i++) {
      const idx = Math.floor(rng() * pool.length);
      const rolle = pool.splice(idx, 1)[0];
      let s = o - rint(rng, 3, 10);
      if (fuss === 'beid' || (fuss === 'links' && LINKSROLLEN.includes(rolle)) || (fuss === 'rechts' && RECHTSROLLEN.includes(rolle))) s += 3;
      out.push({ rolle, staerke: clamp(Math.round(s), 30, 99) });
    }
    return out;
  }

  /* ---------------- Spielergenerierung ---------------- */
  let playerSeq = 1;
  function genPlayer(rng, targetOvr, pos, minAge, maxAge) {
    const alter = rint(rng, minAge, maxAge);
    const attrs = {};
    const t = Math.round(clamp(gauss(rng, targetOvr, 5), 30, 97));
    for (const a of D.ATTR) {
      if (a === 'torwart') { attrs[a] = pos === 'TW' ? clamp(Math.round(t + gauss(rng, 0, 3)), 20, 99) : rint(rng, 5, 25); continue; }
      attrs[a] = clamp(Math.round(t + gauss(rng, 0, 7)), 20, 99);
    }
    if (pos !== 'TW' && pos !== 'ST') attrs.abschluss = clamp(attrs.abschluss - rint(rng, 3, 12), 20, 99);
    if (pos === 'AB') attrs.zweikampf = clamp(attrs.zweikampf + rint(rng, 0, 6), 20, 99);
    if (pos === 'ST') attrs.abschluss = clamp(attrs.abschluss + rint(rng, 0, 6), 20, 99);
    const p = {
      id: playerSeq++,
      name: pick(rng, D.VN) + ' ' + pick(rng, D.NN),
      nation: pick(rng, D.NATIONEN),
      pos, alter, attrs,
      form: rint(rng, 40, 60),
      fitness: 100,
      moral: rint(rng, 50, 70),
      verletzt: 0,
      gesperrt: 0,
      gelbSaison: 0,
      vertrage: rint(rng, 1, 4),
      tore: 0, assists: 0, spiele: 0, gelb: 0, rot: 0,
      talent: clamp(Math.round(t + gauss(rng, 6, 6)), t, 99),
      transferliste: false
    };
    p.fuss = fussAuswahl(rng);
    p.neben = genNeben(rng, pos, ovr(p), p.fuss);
    p.marktwert = marktwert(p);
    p.gehalt = gehaltVon(p.marktwert);
    return p;
  }

  function genSquad(rng, strength, n) {
    const squad = [];
    const posPlan = [];
    posPlan.push('TW', 'TW');
    for (let i = 0; i < Math.ceil((n - 4) * 0.35); i++) posPlan.push('AB');
    for (let i = 0; i < Math.ceil((n - 4) * 0.35); i++) posPlan.push('MI');
    while (posPlan.length < n) posPlan.push('ST');
    posPlan.forEach((pos, i) => {
      const q = strength + (i < 11 ? 3 : -2) + gauss(rng, 0, 4);
      squad.push(genPlayer(rng, clamp(q, 30, 94), pos, i < 2 ? 28 : 17, 36));
    });
    return squad;
  }

  /* ---------------- Spielplan (Kreisverfahren) ---------------- */
  // Ordnet Heimrecht so zu, dass jede Mannschaft möglichst streng abwechselnd
  // Heim- und Auswärtsspiele hat.
  function orientAlternately(plan) {
    const last = new Map();
    plan.forEach((md, r) => {
      md.forEach(m => {
        const la = last.get(m.h), lb = last.get(m.a);
        const preferAH = la !== 'H', preferBH = lb !== 'H';
        let homeIsA;
        if (preferAH && !preferBH) homeIsA = true;
        else if (!preferAH && preferBH) homeIsA = false;
        else if (preferAH && preferBH) homeIsA = (r % 2 === 0);
        else homeIsA = (r % 2 === 1);
        if (!homeIsA) { const t = m.h; m.h = m.a; m.a = t; }
        last.set(m.h, 'H'); last.set(m.a, 'A');
      });
    });
    return plan;
  }

  function roundRobin(ids) {
    const teams = ids.slice();
    if (teams.length % 2) teams.push(null);
    const n = teams.length, rounds = n - 1, half = n / 2;
    let arr = teams.slice();
    const plan = [];
    for (let r = 0; r < rounds; r++) {
      const md = [];
      for (let i = 0; i < half; i++) {
        const h = arr[i], a = arr[n - 1 - i];
        if (h != null && a != null) {
          if ((r + i) % 2 === 0) md.push({ h, a }); else md.push({ h: a, a: h });
        }
      }
      plan.push(md);
      arr.splice(1, 0, arr.pop());
    }
    // Rückrunde mit vertauschtem Heimrecht
    const hin = plan.map(md => md.map(m => ({ h: m.h, a: m.a })));
    const rueck = hin.map(md => md.map(m => ({ h: m.a, a: m.h })));
    return orientAlternately(plan.concat(rueck));
  }

  /* ---------------- Neues Spiel ---------------- */
  const DIFF = {
    amateur: { label: 'Amateur', budgetF: 1.6, zielBonus: 3, gehaltF: 1.2 },
    profi:   { label: 'Profi',   budgetF: 1.0, zielBonus: 1, gehaltF: 1.0 },
    legende: { label: 'Legende', budgetF: 0.7, zielBonus: -1, gehaltF: 0.9 }
  };

  const INFRA_KATEGORIEN = ['trainingsplatz', 'stadionumfeld', 'geschaeftsstelle', 'fanshop'];
  const INFRA_NAMEN = { trainingsplatz: 'Trainingsplatz', stadionumfeld: 'Stadionumfeld', geschaeftsstelle: 'Geschäftsbüro', fanshop: 'Fan Shop' };

  function defaultInfra(liga, rng) {
    const base = { BL: [4, 3, 3, 3], BL2: [3, 2, 2, 2], L3: [2, 1, 1, 1], RL: [1, 1, 1, 1] }[liga] || [1, 1, 1, 1];
    const infra = {};
    INFRA_KATEGORIEN.forEach((k, i) => infra[k] = clamp(base[i] + rint(rng, -1, 1), 1, 5));
    return infra;
  }

  function infraCost(club, cat) {
    const faktor = { trainingsplatz: 0.10, stadionumfeld: 0.15, geschaeftsstelle: 0.06, fanshop: 0.05 }[cat] || 0.1;
    return Math.round(club.tvEinnahmen * faktor * (0.7 + 0.5 * club.infra[cat]) / 10000) * 10000;
  }

  function infraEffects(club) {
    const i = club.infra || { trainingsplatz: 1, stadionumfeld: 1, geschaeftsstelle: 1, fanshop: 1 };
    return {
      trainMult: 1 + 0.2 * (i.trainingsplatz - 1),
      fitBonus: 2 * (i.trainingsplatz - 1),
      injuryMult: 1 - 0.08 * (i.trainingsplatz - 1),
      attendBonus: 0.02 * (i.stadionumfeld - 1),
      fanGrowth: i.stadionumfeld - 1,
      merchMult: 1 + 0.3 * (i.fanshop - 1),
      sponsorMult: 1 + 0.07 * (i.geschaeftsstelle - 1),
      upkeep: Math.round(1200 * (i.trainingsplatz + i.stadionumfeld + i.geschaeftsstelle + i.fanshop) * (club.liga === 'BL' ? 2.5 : club.liga === 'BL2' ? 1.4 : 1))
    };
  }

  function defaultTrainingswoche() { return ['Ausgleich', 'Technik', 'Zweikampf', 'Ausdauer', 'Sprint']; }

  /* ---------------- Bank ---------------- */
  const BUDGET_MAX = 30000000;
  const BANK_KREDIT_ZINS = 0.08;
  const BANK_KREDIT_WOCHEN = 34;
  const BANK_ANLAGEN = [
    { wochen: 8, zins: 0.02 },
    { wochen: 16, zins: 0.045 },
    { wochen: 34, zins: 0.10 }
  ];

  function clampBudget(c) { c.budget = clamp(Math.round(c.budget), 0, BUDGET_MAX); }

  function kreditAufnehmen(st, betrag) {
    const c = st.clubs[st.userClub];
    c.kredite = c.kredite || [];
    betrag = Math.round(Number(betrag) || 0);
    if (betrag <= 0) return { ok: false, msg: 'Ung\u00fcltiger Kreditbetrag.' };
    if (betrag > 50000000) return { ok: false, msg: 'Maximal 50.000.000 \u20ac pro Kredit.' };
    if (c.kredite.length >= 3) return { ok: false, msg: 'Es laufen bereits drei Kredite \u2014 tilge zuerst einen.' };
    const rate = Math.ceil(betrag * (1 + BANK_KREDIT_ZINS) / BANK_KREDIT_WOCHEN / 1000) * 1000;
    c.kredite.push({ betrag, zinssatz: BANK_KREDIT_ZINS, wochen: BANK_KREDIT_WOCHEN, restWochen: BANK_KREDIT_WOCHEN, wochenRate: rate, restSchuld: rate * BANK_KREDIT_WOCHEN });
    c.geld += betrag;
    const t = 'Kredit \u00fcber ' + betrag.toLocaleString('de-DE') + ' \u20ac aufgenommen. R\u00fcckzahlung: ' + rate.toLocaleString('de-DE') + ' \u20ac pro Woche (' + Math.round(BANK_KREDIT_ZINS * 100) + ' % Zins, ' + BANK_KREDIT_WOCHEN + ' Wochen).';
    msg(st, t, 'warnung');
    return { ok: true, msg: t };
  }

  function festAnlegen(st, betrag, wochen) {
    const c = st.clubs[st.userClub];
    c.festanlagen = c.festanlagen || [];
    const angebot = BANK_ANLAGEN.find(a => a.wochen === wochen);
    if (!angebot) return { ok: false, msg: 'Unbekannte Laufzeit.' };
    betrag = Math.round(Number(betrag) || 0);
    if (betrag <= 0) return { ok: false, msg: 'Ung\u00fcltiger Anlagebetrag.' };
    if (betrag > c.geld) return { ok: false, msg: 'Nicht genug Geld auf dem Vereinskonto.' };
    c.geld -= betrag;
    c.festanlagen.push({ betrag, wochen, zins: angebot.zins, restWochen: wochen });
    const t = 'Festgeldanlage \u00fcber ' + betrag.toLocaleString('de-DE') + ' \u20ac f\u00fcr ' + wochen + ' Wochen zu ' + (angebot.zins * 100).toLocaleString('de-DE') + ' % abgeschlossen. Auszahlung bei F\u00e4lligkeit: ' + Math.round(betrag * (1 + angebot.zins)).toLocaleString('de-DE') + ' \u20ac.';
    msg(st, t, 'info');
    return { ok: true, msg: t };
  }

  function bankUpdate(st) {
    const c = st.clubs[st.userClub];
    c.kredite = c.kredite || [];
    c.festanlagen = c.festanlagen || [];
    let zinslast = 0, anlageErg = 0;
    c.kredite = c.kredite.filter(k => {
      c.geld -= k.wochenRate;
      zinslast += k.wochenRate;
      k.restSchuld -= k.wochenRate;
      k.restWochen--;
      return k.restWochen > 0 && k.restSchuld > 0;
    });
    c.festanlagen = c.festanlagen.filter(a => {
      a.restWochen--;
      if (a.restWochen <= 0) {
        const aus = Math.round(a.betrag * (1 + a.zins));
        c.geld += aus;
        anlageErg += aus - a.betrag;
        msg(st, 'Festgeldanlage f\u00e4llig: ' + aus.toLocaleString('de-DE') + ' \u20ac (davon ' + (aus - a.betrag).toLocaleString('de-DE') + ' \u20ac Zinsen) dem Vereinskonto gutgeschrieben.', 'info');
        return false;
      }
      return true;
    });
    c._bank = { zinslast, anlageErg };
  }

  /* ---------------- Fan Shop ---------------- */
  const SHOP_MAX = 10;
  // ek = Einkaufspreis; preis = üblicher Verkaufspreis mit ca. 450 % Marge (Optimum im Zielband 350-550 %).
  const SHOP_ARTIKEL = [
    { name: 'Heimtrikot', ek: 15, preis: 68 },
    { name: 'Auswärtstrikot', ek: 14, preis: 63 },
    { name: 'Schal', ek: 5, preis: 23 },
    { name: 'Fahne', ek: 6, preis: 27 },
    { name: 'Mütze', ek: 4, preis: 18 },
    { name: 'Fanhoodie', ek: 12, preis: 54 },
    { name: 'Tasse', ek: 2, preis: 9 },
    { name: 'Wimpel', ek: 2, preis: 9 },
    { name: 'Pin-Set', ek: 1, preis: 5 },
    { name: 'Plüsch-Maskottchen', ek: 6, preis: 27 }
  ];

  function defaultShop() {
    return ['Heimtrikot', 'Auswärtstrikot', 'Schal', 'Fahne', 'Mütze', 'Tasse'].map(name => { const b = SHOP_ARTIKEL.find(a => a.name === name); return { name, ek: b.ek, preis: b.preis }; });
  }

  // Einkaufspreis eines Shop-Artikels (bekannte Artikel aus der Liste, eigene: über a.ek bzw. 25 % des Preises).
  function shopEk(a) {
    const basis = SHOP_ARTIKEL.find(x => x.name === a.name);
    if (basis) return basis.ek;
    if (a.ek) return Math.max(1, Math.round(a.ek));
    return Math.max(1, Math.round((a.preis || 4) / 4));
  }

  // Wöchentlicher Fan-Shop-Gewinn: Marge (Verkaufspreis minus Einkaufspreis) × Absatz.
  // Der Gewinn ist bei 450 % Marge (4,5 × EK) maximal — der optimale Bereich
  // (nahezu gleicher Gewinn) liegt bei 350-550 % Marge. Dumpingpreise (unter EK)
  // fahren Verlust, überzogene Preise bremsen den Absatz überproportional.
  function shopEinnahmen(st, c) {
    const shop = st.shop || [];
    const lvl = ((c.infra || {}).fanshop) || 1;
    let sum = 0;
    for (const a of shop) {
      const ek = shopEk(a);
      const ideal = 5.5 * ek;
      const faktor = Math.pow(ideal / Math.max(1, a.preis), 9 / 7);
      const menge = Math.min(2500, Math.round(c.fans * 1.5 * lvl * faktor));
      sum += menge * (a.preis - ek);
    }
    return Math.round(sum);
  }

  // Liefert den aufgelösten Wochenplan: individuell gesetzte Einheiten bleiben,
  // alle „Standard"-Tage erben den Fokus aus der Standardwoche.
  function planForWeek(st, week) {
    const tpl = st.trainingswoche || defaultTrainingswoche();
    const ov = (st.trainingsOverrides || {})[week];
    if (!ov) return tpl.slice(0, 5);
    return ov.map((v, i) => (v && v !== 'Standard') ? v : (tpl[i] || 'Ausgleich'));
  }

  function intensitaetVon(plan) {
    const harte = plan.filter(d => !['Ausgleich', 'Ruhetag', 'Ausdauer'].includes(d)).length;
    return harte >= 4 ? 'Intensiv' : harte >= 3 ? 'Ausgewogen' : 'Schonend';
  }

  // Wählt den passenden Trainingsplan: Fokus auf den Einheiten mit dem höchsten
  // Entwicklungswert (junge Spieler + schwache Attribute), Intensität nach Fitness.
  function autoTrainingsplan(st) {
    const sq = st.squadMap[st.userClub].filter(p => p.verletzt <= 0);
    const fitAvg = sq.length ? sq.reduce((s, p) => s + p.fitness, 0) / sq.length : 100;
    const ATTR_VON = { Ausdauer: 'kondition', Zweikampf: 'zweikampf', Technik: 'technik', Passspiel: 'pass', Abschluss: 'abschluss', Sprint: 'tempo' };
    const wert = [];
    for (const f of D.TRAINING) {
      const attr = ATTR_VON[f];
      if (!attr) continue;
      wert.push({ f, w: sq.reduce((s, p) => {
        const ageF = p.alter <= 23 ? 1 : p.alter <= 29 ? 0.55 : 0.25;
        return s + (99 - p.attrs[attr]) / 99 * ageF;
      }, 0) });
    }
    wert.sort((a, b) => b.w - a.w);
    const r = wert.map(x => x.f);
    if (fitAvg < 60) return [r[0], 'Ausgleich', r[1], 'Ausgleich', 'Ruhetag'];
    if (fitAvg < 78) return [r[0], r[1], 'Ausgleich', r[2], 'Ausgleich'];
    return [r[0], r[1], r[2], r[3], 'Ausgleich'];
  }

  // Erwartete Wirkung eines Wochenplans auf die Mannschaft (Ø pro Spieler/Woche).
  function effektVonPlan(st, plan) {
    plan = plan.slice(0, 5);
    const c = st.clubs[st.userClub];
    const sq = st.squadMap[st.userClub];
    const fitBonus = 2 * (((c.infra || {}).trainingsplatz || 1) - 1);
    const trainGain = plan.reduce((s, d) => s + (d === 'Ausdauer' ? 4 : d === 'Ausgleich' ? 2 : d === 'Ruhetag' ? 6 : 0), 0);
    const fitness = Math.round(trainGain + 24 + fitBonus + 4 - 20);
    const fitAvg = sq.length ? sq.reduce((s, p) => s + p.fitness, 0) / sq.length : 50;
    const fitNeu = Math.min(100, fitAvg + fitness);
    const formAvg = sq.length ? sq.reduce((s, p) => s + p.form, 0) / sq.length : 50;
    const harte = plan.filter(d => !['Ausgleich', 'Ruhetag', 'Ausdauer'].includes(d)).length;
    const hartBalance = harte <= 1 ? 3 : harte === 2 ? 2 : harte === 3 ? 0 : harte === 4 ? -2 : -4;
    const form = clamp(Math.round(0.28 * (60 + (fitNeu - 70) * 0.5 - formAvg)) + hartBalance + (plan.includes('Ruhetag') ? 1 : 0), -10, 10);
    let moral = 0;
    if (plan.includes('Ruhetag')) moral += 1;
    if (fitNeu >= 82) moral += 2; else if (fitNeu >= 70) moral += 1; else moral -= 1;
    if (harte >= 5) moral -= 2; else if (harte >= 4) moral -= 1;
    const ATTR_VON = { Ausdauer: 'kondition', Zweikampf: 'zweikampf', Technik: 'technik', Passspiel: 'pass', Abschluss: 'abschluss', Sprint: 'tempo' };
    const mult = 1 + 0.2 * (((c.infra || {}).trainingsplatz || 1) - 1);
    const ageF = p => p.alter <= 23 ? 1 : p.alter <= 29 ? 0.55 : 0.25;
    let entwicklung = 0;
    for (const d of plan) {
      const attr = ATTR_VON[d];
      if (!attr) continue;
      const gap = sq.length ? sq.reduce((s, p) => s + (99 - p.attrs[attr]) / 99 * ageF(p), 0) / sq.length : 0;
      entwicklung += 0.035 * mult * gap;
    }
    entwicklung = Math.round(entwicklung * sq.length * 100) / 100;
    return { fitness, form, moral: clamp(moral, -3, 3), entwicklung, intensitaet: intensitaetVon(plan) };
  }

  function trainingsEffekt(st) { return effektVonPlan(st, planForWeek(st, st.spieltag)); }

  function trainingsEffektPlan(st, plan) { return effektVonPlan(st, plan); }

  function newGame(clubId, difficulty, seed) {
    const rng = mulberry32(seed);
    const clubs = [];
    D.VEREINE.forEach((v, i) => {
      clubs.push({
        id: i, name: v[0], kurz: v[1], liga: v[2], staerke: v[3],
        kapazitaet: v[4], stadt: v[5],
        geld: 0, budget: 0, fans: clamp(v[3] + rint(rng, -8, 8), 30, 98), moral: 60,
        trainer: clamp(v[3] + gauss(rng, -3, 5), 30, 95),
        isUser: false, fake: false
      });
    });
    const ligaTeamIds = { BL: [], BL2: [], L3: [] };
    clubs.forEach(c => { c.infra = defaultInfra(c.liga, rng); ligaTeamIds[c.liga].push(c.id); });
    const squadMap = {};
    ligaTeamIds.BL.forEach(id => squadMap[id] = genSquad(rng, clubs[id].staerke, 23));
    ligaTeamIds.BL2.forEach(id => squadMap[id] = genSquad(rng, clubs[id].staerke, 21));
    ligaTeamIds.L3.forEach(id => squadMap[id] = genSquad(rng, clubs[id].staerke, 19));
    // Vereinsfinanzen
    const tv = { BL: 45000000, BL2: 9000000, L3: 1500000 };
    clubs.forEach(c => {
      const wg = squadMap[c.id].reduce((s, p) => s + p.gehalt, 0);
      c.gehaltSumme = wg;
      c.tvEinnahmen = tv[c.liga];
      c.geld = Math.round((tv[c.liga] * 0.5 + c.kapazitaet * 2) / 10000) * 10000;
      c.budget = Math.min(Math.round(tv[c.liga] * (c.liga === 'BL' ? 2.2 : c.liga === 'BL2' ? 2.2 : 1.2) / 10000) * 10000, BUDGET_MAX);
    });
    // Freie Spieler
    const freie = [];
    for (let i = 0; i < 50; i++) {
      const p = genPlayer(rng, 35 + rng() * 35, pick(rng, ['TW', 'AB', 'AB', 'MI', 'MI', 'ST']), 18, 36);
      p.verein = null; p.gehalt = gehaltVon(p.marktwert);
      freie.push(p);
    }

    const st = {
      version: 5, seed, saison: 2025, spieltag: 0, phase: 'saison',
      difficulty, rngState: null, nextPid: playerSeq,
      userClub: clubId,
      clubs, squadMap, freie,
      ligaTeams: ligaTeamIds,
      spielplan: {}, ergebnisse: {},
      cup: null,
      aufstellung: null,
      training: 'Ausgleich',
      trainingswoche: defaultTrainingswoche(),
      trainingsOverrides: {},
      trainingAI: {},
      shop: defaultShop(),
      transfermarkt: [],
      ausland: [],
      nachrichten: [],
      historie: [],
      tabellen: {}
    };
    ['BL', 'BL2', 'L3'].forEach(l => ligaTeamIds[l].forEach(id => {
      st.trainingAI[id] = D.TRAINING[Math.floor(rng() * D.TRAINING.length)];
    }));
    // Spielpläne
    ['BL', 'BL2', 'L3'].forEach(l => {
      st.spielplan[l] = roundRobin(ligaTeamIds[l]);
      st.ergebnisse[l] = st.spielplan[l].map(() => []);
    });
    // User-Verein & Aufstellung
    const uc = clubs[clubId];
    uc.isUser = true;
    const diff = DIFF[difficulty];
    uc.budget = Math.min(Math.round(uc.budget * diff.budgetF / 10000) * 10000, BUDGET_MAX);
    st.board = { ziel: boardZiel(st), vertrauen: 60 };
    st.aufstellung = autoLineup(st, clubId, '4-4-2');
    st.cup = initCup(st, rng);
    refreshTransfermarkt(st, rng);
    FM.__rng = rng;
    return st;
  }

  function boardZiel(st) {
    const c = st.clubs[st.userClub];
    const t = [...st.ligaTeams[c.liga]];
    t.sort((a, b) => st.clubs[b].staerke - st.clubs[a].staerke);
    let r = t.indexOf(st.userClub) + 1;
    r -= DIFF[st.difficulty].zielBonus;
    return clamp(r, 1, st.ligaTeams[c.liga].length);
  }
  FM.boardZiel = boardZiel;

  /* ---------------- Aufstellung ---------------- */
  function slotFit(p, pos) {
    if (p.pos === pos) return 100;
    if (p.pos === 'TW' || pos === 'TW') return 0;
    const ord = ['AB', 'MI', 'ST'];
    return 80 - Math.abs(ord.indexOf(p.pos) - ord.indexOf(pos)) * 18;
  }
  FM.slotFit = slotFit;

  function autoLineup(st, clubId, formation) {
    const F = D.FORMATIONEN[formation] || D.FORMATIONEN['4-4-2'];
    const squad = bestSquad(st, clubId);
    const slots = [];
    const used = new Set();
    const add = (pos, rollen) => {
      for (let i = 0; i < rollen.length; i++) {
        let best = null, bs = -Infinity;
        for (const p of squad) {
          if (used.has(p.id)) continue;
          const s = slotFit(p, pos) * (0.55 + ovr(p) / 200) - (p.verletzt > 0 ? 1000 : 0) - (p.gesperrt > 0 ? 1000 : 0);
          if (s > bs) { bs = s; best = p; }
        }
        if (best) { used.add(best.id); slots.push({ pos, rolle: rollen[i], pid: best.id }); }
        else slots.push({ pos, rolle: rollen[i], pid: null });
      }
    };
    add('TW', ['TW']);
    add('AB', F.abRollen);
    add('MI', F.miRollen);
    add('ST', F.stRollen);
    return { formation: D.FORMATIONEN[formation] ? formation : '4-4-2', slots, taktik: 'Ausgewogen', presse: 'Mittig', standard: 50 };
  }

  function bestSquad(st, clubId) {
    return st.squadMap[clubId].filter(p => true)
      .sort((a, b) => ovr(b) - ovr(a));
  }

  /* ---------------- Teamstärken ---------------- */
  function teamStrength(st, clubId, isUser) {
    const lineup = isUser ? st.aufstellung : aiLineup(st, clubId);
    const squad = st.squadMap[clubId];
    const byId = new Map(squad.map(p => [p.id, p]));
    const groups = { TW: [], AB: [], MI: [], ST: [] };
    const used = new Set();
    for (const s of lineup.slots) {
      let p = s.pid != null ? byId.get(s.pid) : null;
      if (p && (p.verletzt > 0 || p.gesperrt > 0)) p = null;
      if (p) { used.add(p.id); groups[s.pos].push(p); }
    }
    // Ausfälle automatisch ersetzen
    for (const pos of ['TW', 'AB', 'MI', 'ST']) {
      while (groups[pos].length < lineup.slots.filter(s => s.pos === pos).length) {
        let best = null, bs = -Infinity;
        for (const p of squad) {
          if (used.has(p.id) || p.verletzt > 0 || p.gesperrt > 0) continue;
          const s = slotFit(p, pos) * (0.55 + ovr(p) / 200);
          if (s > bs) { bs = s; best = p; }
        }
        if (!best) break;
        used.add(best.id);
        groups[pos].push(best);
      }
    }
    const eff = p => {
      let v = ovr(p);
      if (p.verletzt > 0 || p.gesperrt > 0) return 5;
      v *= (0.75 + 0.25 * p.fitness / 100);
      v *= (0.85 + 0.15 * p.form / 50);
      v *= (0.9 + 0.1 * p.moral / 100);
      return v;
    };
    const avg = arr => arr.length ? arr.reduce((s, p) => s + eff(p), 0) / arr.length : 40;
    let tw = groups.TW.length ? eff(groups.TW[0]) : 30;
    return {
      tw, ab: avg(groups.AB), mi: avg(groups.MI), st: avg(groups.ST),
      lineup, groups,
      n: groups.TW.length + groups.AB.length + groups.MI.length + groups.ST.length
    };
  }

  function aiLineup(st, clubId) {
    const c = st.clubs[clubId];
    const key = clubId + '_' + st.spieltag;
    if (c._lastL && c._lastKey === key) return c._lastL;
    const forms = Object.keys(D.FORMATIONEN);
    const f = forms[Math.floor(FM.__rng() * forms.length)];
    const l = autoLineup(st, clubId, f);
    l.taktik = D.TAKTIK[Math.floor(FM.__rng() * 3)];
    l.presse = D.PRESSE[Math.floor(FM.__rng() * 3)];
    c._lastL = l; c._lastKey = key;
    return l;
  }

  /* ---------------- Match-Simulation ---------------- */
  function simMatch(st, homeId, awayId, opts) {
    const rng = mulberry32((st.seed ^ (homeId * 7349 + awayId * 911 + st.saison * 31 + st.spieltag * 1013)) >>> 0);
    const H = teamStrength(st, homeId, homeId === st.userClub);
    const A = teamStrength(st, awayId, awayId === st.userClub);
    const isUserMatch = homeId === st.userClub || awayId === st.userClub;
    const events = [];
    const tacMod = t => t === 'Offensiv' ? { atk: 1.12, def: 0.92, mid: 1.0 }
      : t === 'Defensiv' ? { atk: 0.88, def: 1.12, mid: 1.0 }
      : t === 'Konterspiel' ? { atk: 1.05, def: 1.05, mid: 0.9 } : { atk: 1, def: 1, mid: 1 };
    const th = tacMod(H.lineup.taktik), ta = tacMod(A.lineup.taktik);
    const midH = H.mi * th.mid * 1.06, midA = A.mi * ta.mid;
    const share = Math.pow(midH, 2.2) / (Math.pow(midH, 2.2) + Math.pow(midA, 2.2));
    const base = 10 + rng() * 6;
    let chH = base * share, chA = base * (1 - share);
    const atkH = (H.st * 0.55 + H.mi * 0.45) * th.atk;
    const atkA = (A.st * 0.55 + A.mi * 0.45) * ta.atk;
    const defH = (H.ab * 0.75 + H.tw * 0.25) * th.def;
    const defA = (A.ab * 0.75 + A.tw * 0.25) * ta.def;
    const conv = (atk, def) => clamp(0.42 * atk / (atk + def * 0.95), 0.10, 0.45);

    // Spielerpools: aufgelöste Aufstellungsgruppen (inkl. automatischem Ausfall-Ersatz)
    const PH = H.groups, PA = A.groups;
    function scorer(T, g) {
      const all = g.AB.concat(g.MI, g.ST);
      if (!all.length) return null;
      const w = all.map(p => {
        let x = p.attrs.abschluss + p.attrs.technik / 2;
        if (p.pos === 'ST') x *= 2.2; else if (p.pos === 'MI') x *= 1.1; else x *= 0.35;
        x *= (0.7 + 0.3 * p.form / 50);
        return x;
      });
      let sum = w.reduce((a, b) => a + b, 0), r = rng() * sum;
      for (let i = 0; i < all.length; i++) { r -= w[i]; if (r <= 0) return all[i]; }
      return all[all.length - 1];
    }
    function assister(T, g, notId) {
      const all = g.MI.concat(g.ST, g.AB).filter(p => p.id !== notId);
      if (!all.length) return null;
      const w = all.map(p => p.attrs.pass + p.attrs.technik + (p.pos === 'MI' ? 20 : 0));
      let sum = w.reduce((a, b) => a + b, 0), r = rng() * sum;
      for (let i = 0; i < all.length; i++) { r -= w[i]; if (r <= 0) return all[i]; }
      return all[0];
    }
    function cardPlayer(g) {
      const all = g.AB.concat(g.MI);
      if (!all.length) return null;
      const w = all.map(p => 100 - p.attrs.technik * 0.4 + (p.pos === 'AB' ? 15 : 0));
      let sum = w.reduce((a, b) => a + b, 0), r = rng() * sum;
      for (let i = 0; i < all.length; i++) { r -= w[i]; if (r <= 0) return all[i]; }
      return all[0];
    }

    let goalsH = 0, goalsA = 0;
    // Verletzungsrisiko pro Team und Spiel: max. 10 %, Trainingsplatz senkt es
    const LH = ((st.clubs[homeId].infra || {}).trainingsplatz) || 1;
    const LA = ((st.clubs[awayId].infra || {}).trainingsplatz) || 1;
    const pInjH = Math.min(0.10, 0.10 * (1 - 0.08 * (LH - 1)));
    const pInjA = Math.min(0.10, 0.10 * (1 - 0.08 * (LA - 1)));
    const chances = [];
    for (let i = 0; i < Math.round(chH); i++) chances.push({ t: 'H' });
    for (let i = 0; i < Math.round(chA); i++) chances.push({ t: 'A' });
    chances.sort(() => rng() - 0.5);
    const pConvH = conv(atkH, defA), pConvA = conv(atkA, defH);
    let yellH = 0, yellA = 0;
    for (const ch of chances) {
      const min = rint(rng, 1, 93);
      const home = ch.t === 'H';
      const g = home ? PH : PA, T = home ? H : A, opp = home ? A : H;
      if (rng() < (home ? pConvH : pConvA)) {
        const sc = scorer(T, g);
        if (!sc) continue;
        sc.tore++;
        const as = rng() < 0.62 ? assister(T, g, sc.id) : null;
        if (as) as.assists++;
        if (home) goalsH++; else goalsA++;
        events.push({ min, typ: 'tor', team: home ? homeId : awayId, pid: sc.id, name: sc.name, assist: as ? as.name : null, stand: (goalsH) + ':' + (goalsA) });
      }
      // Karten
      if (rng() < 0.16) {
        const cp = cardPlayer(g);
        if (cp) {
          if (rng() < 0.05) {
            cp.rot++; cp.gesperrt += rint(rng, 1, 3);
            events.push({ min, typ: 'rot', team: home ? homeId : awayId, pid: cp.id, name: cp.name });
          } else {
            cp.gelb++; cp.gelbSaison++;
            if (cp.gelbSaison % 5 === 0) cp.gesperrt += 1;
            events.push({ min, typ: 'gelb', team: home ? homeId : awayId, pid: cp.id, name: cp.name });
          }
        }
      }
    }
    // Verletzungen: höchstens eine pro Team und Spiel, Risiko maximal 10 %
    for (const [g, cid, pInj] of [[PH, homeId, pInjH], [PA, awayId, pInjA]]) {
      if (rng() < pInj) {
        const all = g.TW.concat(g.AB, g.MI, g.ST);
        if (all.length) {
          const ip = all[Math.floor(rng() * all.length)];
          ip.verletzt = rint(rng, 1, 8);
          events.push({ min: rint(rng, 1, 93), typ: 'verl', team: cid, pid: ip.id, name: ip.name, wochen: ip.verletzt });
        }
      }
    }
    events.sort((a, b) => a.min - b.min);
    // Fitness & Form & Ratings
    const updTeam = (T, g, scored, conced) => {
      for (const pos of ['TW', 'AB', 'MI', 'ST']) for (const p of g[pos]) {
        p.fitness = clamp(p.fitness - rint(rng, 14, 26) + (T.lineup.taktik === 'Defensiv' ? 2 : 0), 15, 100);
        let perf = 6 + (scored - conced) * 0.25 + (pos === 'ST' ? scored * 0.3 : pos === 'AB' ? -conced * 0.2 + 0.4 : 0) + gauss(rng, 0, 0.8);
        perf = clamp(perf, 1, 10);
        p.form = clamp(Math.round(0.72 * p.form + 0.28 * perf * 10), 5, 99);
        p.spiele++;
      }
    };
    updTeam(H, PH, goalsH, goalsA, true);
    updTeam(A, PA, goalsA, goalsH, false);
    // Zuschauer / Moral
    const hc = st.clubs[homeId];
    const res = { h: homeId, a: awayId, toreH: goalsH, toreA: goalsA, events, zuschauer: 0 };
    const aus = clamp(0.45 + hc.fans / 160 + (goalsH - goalsA) * 0.01 + ((hc.infra || {}).stadionumfeld || 1) * 0.02 - 0.02 + gauss(rng, 0, 0.06), 0.3, 1);
    res.zuschauer = Math.min(hc.kapazitaet, Math.round(hc.kapazitaet * aus));
    res.einnahmen = Math.round(res.zuschauer * (hc.liga === 'BL' ? 45 : hc.liga === 'BL2' ? 25 : 15) * 0.62);
    // Moral
    st.clubs[homeId].moral = clamp(st.clubs[homeId].moral + (goalsH > goalsA ? 4 : goalsH === goalsA ? 0 : -4), 5, 100);
    st.clubs[awayId].moral = clamp(st.clubs[awayId].moral + (goalsA > goalsH ? 4 : goalsA === goalsH ? 0 : -4), 5, 100);
    return res;
  }

  /* ---------------- Tabelle ---------------- */
  function computeTable(st, liga) {
    const teams = st.ligaTeams[liga].slice();
    const tab = {};
    teams.forEach(id => tab[id] = { id, sp: 0, s: 0, u: 0, n: 0, tf: 0, ta: 0, pkt: 0 });
    const rows = st.spielplan[liga];
    for (let md = 0; md < st.spieltag && md < rows.length; md++) {
      for (const m of rows[md]) {
        const res = st.ergebnisse[liga][md].find(r => r.h === m.h && r.a === m.a);
        if (!res) continue;
        const th = tab[m.h], ta = tab[m.a];
        th.sp++; ta.sp++;
        th.tf += res.toreH; th.ta += res.toreA;
        ta.tf += res.toreA; ta.ta += res.toreH;
        if (res.toreH > res.toreA) { th.s++; th.pkt += 3; ta.n++; }
        else if (res.toreH < res.toreA) { ta.s++; ta.pkt += 3; th.n++; }
        else { th.u++; ta.u++; th.pkt++; ta.pkt++; }
      }
    }
    return Object.values(tab).sort((a, b) =>
      b.pkt - a.pkt || (b.tf - b.ta) - (a.tf - a.ta) || b.tf - a.tf || a.id - b.id);
  }
  FM.computeTable = computeTable;

  /* ---------------- Pokal ---------------- */
  function initCup(st, rng) {
    const real = [];
    ['BL', 'BL2', 'L3'].forEach(l => st.ligaTeams[l].forEach(id => real.push(id)));
    const fakes = [];
    for (let i = 0; i < 8; i++) {
      const id = 56 + i;
      st.clubs.push({
        id, name: 'Regionalliga ' + ['Nord', 'West', 'Südwest', 'Bayern'][i % 4] + ' Auswahl ' + (Math.floor(i / 4) + 1),
        kurz: 'RL' + (i + 1), liga: 'RL', staerke: 38, kapazitaet: 6000, stadt: '–',
        geld: 200000, budget: 200000, fans: 30, moral: 55, trainer: 40, isUser: false, fake: true,
        gehaltSumme: 10000, tvEinnahmen: 50000
      });
      st.squadMap[id] = genSquad(rng, 38, 17);
      fakes.push(id);
    }
    const all = real.concat(fakes);
    for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1));[all[i], all[j]] = [all[j], all[i]]; }
    const first = [];
    for (let i = 0; i < all.length; i += 2) first.push({ h: all[i], a: all[i + 1], gespielt: false, toreH: 0, toreA: 0, runde: 'Runde 1' });
    return { teams: all, rounds: [first], runde: 0, rundennamen: ['Runde 1', 'Runde 2', 'Achtelfinale', 'Viertelfinale', 'Halbfinale', 'Finale'] };
  }

  function cupNextRound(st, rng) {
    const cup = st.cup;
    const prev = cup.rounds[cup.rounds.length - 1];
    const winners = prev.map(m => m.toreH === m.toreA
      ? (m.verlH != null ? m.verlH : (m.toreH + m.verlH === null ? m.h : (m.sieger != null ? m.sieger : m.h)))
      : (m.toreH > m.toreA ? m.h : m.a));
    if (winners.length === 1) return null;
    const name = cup.rundennamen[cup.rounds.length] || 'Runde';
    const pairs = [];
    for (let i = 0; i < winners.length; i += 2) pairs.push({ h: winners[i], a: winners[i + 1], gespielt: false, toreH: 0, toreA: 0, runde: name });
    cup.rounds.push(pairs);
    return pairs;
  }

  /* ---------------- Transfermarkt ---------------- */
  function refreshTransfermarkt(st, rng) {
    const markt = [];
    // Abgebene Spieler von KI-Vereinen
    for (const l of ['BL', 'BL2', 'L3']) for (const id of st.ligaTeams[l]) {
      if (id === st.userClub) continue;
      for (const p of st.squadMap[id]) {
        if (rng() < 0.012) { p.transferliste = true; markt.push({ pid: p.id, clubId: id, preis: Math.round(p.marktwert * (0.85 + rng() * 0.5) / 10000) * 10000 }); }
        else if (p.transferliste && rng() < 0.3) p.transferliste = false;
      }
    }
    for (const p of st.freie) markt.push({ pid: p.id, clubId: null, preis: 0 });
    // Ausländische Profis: rollierender Pool (Zulauf pro Aktualisierung, Abgänge wandern zurück)
    if (!Array.isArray(st.ausland)) st.ausland = [];
    st.ausland = st.ausland.filter(() => rng() >= 0.1);
    while (st.ausland.length < 12 && rng() < 0.8) {
      const liga = D.AUSLAND[Math.floor(rng() * D.AUSLAND.length)];
      const verein = liga.vereine[Math.floor(rng() * liga.vereine.length)];
      const pos = pick(rng, ['TW', 'AB', 'AB', 'MI', 'MI', 'ST']);
      const alter = rint(rng, 18, 33);
      const p = genPlayer(rng, clamp(42 + rng() * 32 + liga.bonus, 40, 94), pos, alter, alter);
      p.verein = null;
      p.nation = rng() < 0.5 ? liga.land : p.nation;
      p.ausland = { liga: liga.liga, land: liga.land, verein };
      p.mktpreis = Math.round(p.marktwert * (0.85 + rng() * 0.5) / 10000) * 10000;
      st.ausland.push(p);
    }
    for (const p of st.ausland) markt.push({ pid: p.id, clubId: null, ausland: p.ausland, preis: p.mktpreis });
    st.transfermarkt = markt;
  }

  function buyPlayer(st, entry) {
    const uc = st.clubs[st.userClub];
    const seller = entry.clubId != null ? st.clubs[entry.clubId] : null;
    let p = null, from = null;
    if (seller) {
      const idx = st.squadMap[entry.clubId].findIndex(x => x.id === entry.pid);
      if (idx < 0) return { ok: false, msg: 'Spieler nicht mehr verfügbar.' };
      p = st.squadMap[entry.clubId][idx];
      if (entry.preis > uc.budget) return { ok: false, msg: 'Nicht genug Transferbudget.' };
      uc.budget -= entry.preis; uc.geld -= 0;
      seller.budget += entry.preis;
      st.squadMap[entry.clubId].splice(idx, 1);
      from = seller.name;
    } else if (entry.ausland) {
      if (!Array.isArray(st.ausland)) st.ausland = [];
      const idx = st.ausland.findIndex(x => x.id === entry.pid);
      if (idx < 0) return { ok: false, msg: 'Spieler nicht mehr verfügbar.' };
      p = st.ausland[idx];
      if (entry.preis > uc.budget) return { ok: false, msg: 'Nicht genug Transferbudget.' };
      uc.budget -= entry.preis; uc.geld -= 0;
      st.ausland.splice(idx, 1);
      from = entry.ausland.verein + ' (' + entry.ausland.liga + ')';
    } else {
      const idx = st.freie.findIndex(x => x.id === entry.pid);
      if (idx < 0) return { ok: false, msg: 'Spieler nicht mehr verfügbar.' };
      p = st.freie[idx];
      st.freie.splice(idx, 1);
      from = 'vereinslos';
    }
    p.verein = st.userClub;
    p.transferliste = false;
    p.vertrage = rint(FM.__rng, 2, 4);
    p.gehalt = Math.round(p.gehalt * DIFF[st.difficulty].gehaltF);
    st.squadMap[st.userClub].push(p);
    st.transfermarkt = st.transfermarkt.filter(e => !(e.pid === p.id));
    msg(st, 'Neuzugang: ' + p.name + (from !== 'vereinslos' ? ' kommt von ' + from : ' (ablösefrei)') + '.', 'transfer');
    return { ok: true, msg: p.name + ' verpflichtet!' };
  }

  function sellPlayer(st, pid, preis) {
    const uc = st.clubs[st.userClub];
    const sq = st.squadMap[st.userClub];
    const idx = sq.findIndex(p => p.id === pid);
    if (idx < 0) return { ok: false, msg: 'Spieler nicht im Kader.' };
    const p = sq[idx];
    if (sq.length <= 16) return { ok: false, msg: 'Kader wäre zu klein (mind. 17 Spieler).' };
    if (p.pos === 'TW' && sq.filter(x => x.pos === 'TW').length <= 2) {
      return { ok: false, msg: 'Der Kader braucht mindestens zwei Torwarte — verpflichte zuerst einen neuen Keeper.' };
    }
    // KI-Käufer finden
    const buyers = ['BL', 'BL2', 'L3'].flatMap(l => st.ligaTeams[l]).filter(id => id !== st.userClub);
    const buyer = buyers[Math.floor(FM.__rng() * buyers.length)];
    const fee = Math.round(preis / 10000) * 10000;
    uc.budget = Math.min(BUDGET_MAX, uc.budget + fee);
    sq.splice(idx, 1);
    st.squadMap[buyer].push(p);
    p.verein = buyer;
    st.transfermarkt = st.transfermarkt.filter(e => e.pid !== p.id);
    msg(st, 'Abgang: ' + p.name + ' wechselt zu ' + st.clubs[buyer].name + ' (' + fee.toLocaleString('de-DE') + ' €).', 'transfer');
    return { ok: true, msg: p.name + ' verkauft.' };
  }

  /* ---------------- Nachrichten ---------------- */
  function msg(st, text, typ) {
    st.nachrichten.unshift({ tag: tagStr(st), text, typ: typ || 'info' });
    if (st.nachrichten.length > 60) st.nachrichten.pop();
  }
  function tagStr(st) { return 'S' + st.saison + ' · ST' + st.spieltag; }

  /* ---------------- Spiel-Kalender ---------------- */
  // Saisonstart: erster Samstag ab dem 10. August des Saisonjahres
  function saisonStart(saison) {
    const d = new Date(saison, 7, 10);
    d.setDate(d.getDate() + ((6 - d.getDay() + 7) % 7));
    return d;
  }

  // Datum des Spieltags n (1-basiert): Spieltage sind samstags, eine Woche auseinander
  function spieltagDatum(st, n) {
    const d = saisonStart(st.saison);
    d.setDate(d.getDate() + (Math.max(0, n) - 1) * 7);
    return d;
  }

  /* ---------------- Spieltag abspielen ---------------- */
  const CUP_AT = [2, 7, 12, 17, 22, 26]; // nach diesen Ligaspieltagen

  function dayTraining(st, p, focus, mult) {
    if (p.verletzt > 0) return;
    if (focus === 'Ruhetag') { p.fitness = clamp(p.fitness + 6, 0, 100); return; }
    let attr = null;
    if (focus === 'Ausdauer') attr = 'kondition';
    else if (focus === 'Zweikampf') attr = 'zweikampf';
    else if (focus === 'Technik') attr = 'technik';
    else if (focus === 'Passspiel') attr = 'pass';
    else if (focus === 'Abschluss') attr = 'abschluss';
    else if (focus === 'Sprint') attr = 'tempo';
    const ageF = p.alter <= 23 ? 1 : p.alter <= 29 ? 0.55 : 0.25;
    if (attr && FM.__rng() < 0.035 * mult * ageF) p.attrs[attr] = clamp(p.attrs[attr] + 1, 20, 99);
    p.fitness = clamp(p.fitness + (focus === 'Ausdauer' ? 4 : focus === 'Ausgleich' ? 2 : 0), 0, 100);
    p.marktwert = marktwert(p);
  }

  function preMatchTraining(st) {
    for (const l of ['BL', 'BL2', 'L3']) for (const id of st.ligaTeams[l]) {
      const c = st.clubs[id];
      const mult = 1 + 0.2 * (((c.infra || {}).trainingsplatz || 1) - 1);
      let days;
      if (id === st.userClub) days = planForWeek(st, st.spieltag).slice(0, 5);
      else { const f = st.trainingAI[id] || 'Ausgleich'; days = [f, f, f, f, f]; }
      for (const p of st.squadMap[id]) for (const d of days) dayTraining(st, p, d, mult);
    }
  }

  function postMatchRecovery(st) {
    for (const l of ['BL', 'BL2', 'L3']) for (const id of st.ligaTeams[l]) {
      const c = st.clubs[id];
      const fitBonus = 2 * (((c.infra || {}).trainingsplatz || 1) - 1);
      for (const p of st.squadMap[id]) {
        if (p.verletzt > 0) p.verletzt--;
        if (p.gesperrt > 0) p.gesperrt--;
        p.fitness = clamp(p.fitness + rint(FM.__rng, 20, 28) + fitBonus + 4, 0, 100);
      }
    }
  }

  function playMatchday(st) {
    const rng = FM.__rng;
    preMatchTraining(st);
    const results = { liga: {}, cup: null };
    // Liga
    for (const l of ['BL', 'BL2', 'L3']) {
      const rows = st.spielplan[l];
      if (st.spieltag >= rows.length) continue;
      const res = [];
      for (const m of rows[st.spieltag]) {
        if (m.h === null) continue;
        const r = simMatch(st, m.h, m.a);
        st.clubs[m.h].geld += r.einnahmen || 0;
        st.ergebnisse[l][st.spieltag].push(r);
        res.push(r);
      }
      results.liga[l] = res;
    }
    // Pokal nach bestimmten Spieltagen
    if (CUP_AT.includes(st.spieltag) && st.cup) {
      const cup = st.cup;
      const cur = cup.rounds[cup.rounds.length - 1];
      const played = [];
      for (const m of cur) {
        if (m.gespielt) continue;
        const r = simMatch(st, m.h, m.a);
        st.clubs[m.h].geld += r.einnahmen || 0;
        m.toreH = r.toreH; m.toreA = r.toreA; m.gespielt = true;
        if (r.toreH === r.toreA) {
          m.sieger = rng() < 0.5 ? m.h : m.a;
          m.nachElfmeter = true;
        }
        played.push(r);
      }
      results.cup = played;
      if (cur.every(m => m.gespielt)) {
        if (cup.rounds.length < 6 && cur.length > 1) cupNextRound(st, rng);
      }
    }
    // Gehälter & Finanzen (wöchentlich)
    finances(st);
    // Erholung nach dem Spiel, Verletzungen/Gelbsperren abklingen
    postMatchRecovery(st);
    st.spieltag++;
    if (FM.__rng() < 0.18) refreshTransfermarkt(st, FM.__rng);
    updateTabellen(st);
    checkBoard(st);
    if (st.spieltag >= seasonLength(st)) {
      st.phase = 'saisonEnde';
    }
    return results;
  }

  function seasonLength(st) {
    return Math.max(...['BL', 'BL2', 'L3'].map(l => st.spielplan[l].length));
  }
  FM.seasonLength = seasonLength;
  FM.saisonStart = saisonStart;
  FM.spieltagDatum = spieltagDatum;

  function finances(st) {
    for (const l of ['BL', 'BL2', 'L3']) {
      for (const id of st.ligaTeams[l]) {
        const c = st.clubs[id];
        const sq = st.squadMap[id];
        const wages = sq.reduce((s, p) => s + p.gehalt, 0);
        c.gehaltSumme = wages;
        const eff = infraEffects(c);
        const merch = Math.round(c.fans * (c.liga === 'BL' ? 22000 : c.liga === 'BL2' ? 5500 : 4500) * eff.merchMult);
        const shop = id === st.userClub ? shopEinnahmen(st, c) : 0;
        const staff = Math.round(wages * 0.22);
        const tv = Math.round(c.tvEinnahmen * eff.sponsorMult / 34);
        let delta = tv + merch + shop - wages - staff - eff.upkeep;
        c.geld += delta;
        c._letzteWoche = { tv, merch, shop, wages, staff, infra: eff.upkeep, delta };
        if (id === st.userClub) bankUpdate(st);
        if (c.geld < 0) {
          c.geld += Math.max(0, c.budget); c.budget = 0;
          if (c.geld < 0) msg(st, c.name + ' ist zahlungsunfähig!', 'warnung');
        }
      }
    }
  }

  function updateTabellen(st) {
    for (const l of ['BL', 'BL2', 'L3']) st.tabellen[l] = computeTable(st, l);
  }

  function checkBoard(st) {
    const tab = st.tabellen[st.clubs[st.userClub].liga];
    if (!tab) return;
    const rank = tab.findIndex(t => t.id === st.userClub) + 1;
    const ziel = st.board.ziel;
    const lt = st.spieltag / seasonLength(st);
    if (lt < 0.1) return;
    let d = 0;
    if (rank < ziel) d = +1.2; else if (rank > ziel + 2) d = -1.4; else if (rank > ziel) d = -0.4;
    st.board.vertrauen = clamp(st.board.vertrauen + d, 0, 100);
    if (st.board.vertrauen <= 0) st.phase = 'entlassen';
  }

  /* ---------------- Saisonende / Auf- und Abstieg ---------------- */
  function endSeason(st) {
    const rng = FM.__rng;
    const hist = [];
    for (const l of ['BL', 'BL2', 'L3']) {
      const tab = st.tabellen[l];
      hist.push({ liga: l, tabelle: tab.map(t => ({ id: t.id, pkt: t.pkt, tf: t.tf, ta: ta_(st, l, t) })) });
    }
    function ta_(st, l, t) { return t.tf - t.ta; }
    const auf = {}, ab = {}, relo = [];
    const tBL = st.tabellen.BL, t2 = st.tabellen.BL2, t3 = st.tabellen.L3;
    // Meister etc.
    st.meister = { BL: st.clubs[tBL[0].id].name, BL2: st.clubs[t2[0].id].name, L3: st.clubs[t3[0].id].name };
    // Relegation: BL16 vs 2.BL3, 2.BL16 vs 3.L3
    relo.push({ h: tBL[15].id, a: t2[2].id, beschr: 'Relegation 1. BL', liga: 'BL' });
    relo.push({ h: t2[15].id, a: t3[2].id, beschr: 'Relegation 2. BL', liga: 'BL2' });
    // Playoffs (Hin+Rück)
    st.relegation = relo.map(r => {
      const m1 = simMatch(st, r.h, r.a);
      const m2 = simMatch(st, r.a, r.h);
      const agg1 = m1.toreH - m1.toreA, agg2 = m2.toreA - m2.toreH;
      let sieger, siegerName;
      if (agg1 + agg2 > 0) sieger = r.h;
      else if (agg1 + agg2 < 0) sieger = r.a;
      else sieger = rng() < 0.5 ? r.h : r.a;
      return { beschr: r.beschr, hin: m1, rueck: m2, sieger, siegerName: st.clubs[sieger].name, gegner: [st.clubs[r.h].name, st.clubs[r.a].name] };
    });
    // Ligazugehörigkeit neu
    // Direkt: 2.BL Platz 1-2 auf, 17-18 ab; 3.Liga Platz 1-2 auf, 18-20 ab (in Regionalliga, wird ersetzt)
    const moves = [];
    moves.push({ id: t2[0].id, to: 'BL' }); moves.push({ id: t2[1].id, to: 'BL' });
    moves.push({ id: tBL[16].id, to: 'BL2' }); moves.push({ id: tBL[17].id, to: 'BL2' });
    moves.push({ id: t3[0].id, to: 'BL2' }); moves.push({ id: t3[1].id, to: 'BL2' });
    moves.push({ id: t2[16].id, to: 'L3' }); moves.push({ id: t2[17].id, to: 'L3' });
    // Relegationssieger wechseln die Liga, Verlierer die andere
    const relo1 = st.relegation[0], relo2 = st.relegation[1];
    if (relo1.sieger === t2[2].id) { moves.push({ id: t2[2].id, to: 'BL' }); moves.push({ id: tBL[15].id, to: 'BL2' }); }
    if (relo2.sieger === t3[2].id) { moves.push({ id: t3[2].id, to: 'BL2' }); moves.push({ id: t2[15].id, to: 'L3' }); }
    // 3.Liga Absteiger -> fiktive Regionalliga-Vereine ersetzen
    const ab3 = [t3[17].id, t3[18].id, t3[19].id];
    for (const m of moves) { st.clubs[m.id].liga = m.to; }
    st.ligaTeams = { BL: [], BL2: [], L3: [] };
    for (const c of st.clubs) if (c.liga !== 'RL') st.ligaTeams[c.liga].push(c.id);
    // 3 abgestiegene L3-Clubs durch neue ersetzen
    ab3.forEach((id, i) => {
      const c = st.clubs[id];
      c.name = 'Aufsteiger Regionalliga ' + (i + 1) + ' ' + (st.saison + 1);
      c.kurz = 'AU' + (i + 1); c.staerke = 40 + rint(rng, 0, 6); c.liga = 'L3';
      c.kapazitaet = rint(rng, 5000, 15000);
      st.squadMap[id] = genSquad(rng, c.staerke, 19);
    });
    // Pokal neu (alte fiktive Regionalliga-Vereine entfernen)
    st.clubs = st.clubs.filter(c => c.liga !== 'RL');
    for (const k of Object.keys(st.squadMap)) if (Number(k) >= 56) delete st.squadMap[k];
    st.cup = initCup(st, rng);
    // Spielerentwicklung, Alter, Ruhestand, Verträge, Youth
    for (const l of ['BL', 'BL2', 'L3']) for (const id of st.ligaTeams[l]) {
      const sq = st.squadMap[id];
      for (const p of sq.slice()) {
        p.alter++;
        p.gelbSaison = 0; p.gelb = 0; p.rot = 0; p.tore = 0; p.assists = 0; p.spiele = 0; p.verletzt = 0; p.gesperrt = 0;
        const growth = p.alter <= 23 ? rint(rng, 0, 4) : p.alter <= 29 ? rint(rng, 0, 2) : -rint(rng, 1, 4);
        for (const a of D.ATTR) {
          if (a === 'torwart') continue;
          p.attrs[a] = clamp(p.attrs[a] + growth + rint(rng, -1, 1), 20, 99);
        }
        p.marktwert = marktwert(p);
        p.vertrage--;
        if (p.vertrage <= 0 && id !== st.userClub) p.vertrage = rint(rng, 1, 3);
        if (p.alter >= 34 && rng() < 0.35 || p.alter >= 38) {
          sq.splice(sq.indexOf(p), 1);
          st.freie = st.freie.filter(x => x.id !== p.id);
        }
      }
      // Youth
      const nYouth = 2 + (rng() < 0.5 ? 1 : 0);
      for (let i = 0; i < nYouth; i++) sq.push(genPlayer(rng, st.clubs[id].staerke - 14, pick(rng, ['TW', 'AB', 'MI', 'ST']), 16, 18));
      const su = (st.clubs[id].infra || {}).stadionumfeld || 1;
      st.clubs[id].fans = clamp(st.clubs[id].fans + su - 1 + (id === st.userClub ? 0 : rint(rng, -3, 3)), 20, 99);
      if (id !== st.userClub && rng() < 0.4) {
        const k = INFRA_KATEGORIEN[Math.floor(rng() * INFRA_KATEGORIEN.length)];
        st.clubs[id].infra[k] = clamp(st.clubs[id].infra[k] + 1, 1, 5);
      }
    }
    // Freie Spieler erneuern
    st.freie = st.freie.filter(p => p.alter < 37);
    for (let i = 0; i < 12; i++) {
      const p = genPlayer(rng, 35 + rng() * 35, pick(rng, ['TW', 'AB', 'MI', 'ST']), 18, 30);
      p.verein = null; st.freie.push(p);
    }
    // Saison hochzählen, Pläne neu
    st.saison++;
    st.spieltag = 0; st.phase = 'saison';
    ['BL', 'BL2', 'L3'].forEach(l => {
      st.spielplan[l] = roundRobin(st.ligaTeams[l]);
      st.ergebnisse[l] = st.spielplan[l].map(() => []);
    });
    st.userClub = st.clubs[st.userClub].id;
    if (!st.ligaTeams[st.clubs[st.userClub].liga].includes(st.userClub)) {
      // sollte nicht passieren
    }
    st.board.ziel = boardZiel(st);
    st.aufstellung = autoLineup(st, st.userClub, st.aufstellung.formation);
    refreshTransfermarkt(st, rng);
    updateTabellen(st);
    finances(st);
    return hist;
  }

  /* ---------------- Torjägerliste ---------------- */
  function torjaeger(st, liga, n) {
    const ids = st.ligaTeams[liga];
    const list = [];
    for (const id of ids) for (const p of st.squadMap[id]) {
      if (p.tore > 0) list.push({ p, id });
    }
    return list.sort((a, b) => b.p.tore - a.p.tore || b.p.assists - a.p.assists).slice(0, n || 15);
  }
  FM.torjaeger = torjaeger;

  /* ---------------- Save / Load ---------------- */
  function saveGame(st) {
    st.rngState = null;
    return JSON.stringify(st);
  }
  function loadGame(json) {
    const st = JSON.parse(json);
    playerSeq = st.nextPid;
    migrateState(st);
    return st;
  }

  function migrateState(st) {
    for (const c of st.clubs) {
      if (!c.infra) c.infra = { trainingsplatz: 1, stadionumfeld: 1, geschaeftsstelle: 1, fanshop: 1 };
    }
    if (!st.shop) st.shop = defaultShop();
    if (!Array.isArray(st.ausland)) st.ausland = [];
    for (const a of st.shop) { if (!a.ek) { const b = SHOP_ARTIKEL.find(x => x.name === a.name); a.ek = b ? b.ek : Math.max(1, Math.round((a.preis || 4) / 4)); } }
    if (!st.trainingswoche) st.trainingswoche = defaultTrainingswoche();
    if (!st.trainingsOverrides) st.trainingsOverrides = {};
    if (!st.trainingAI) {
      st.trainingAI = {};
      const rng = mulberry32((st.seed ^ 0x9e3779b9) >>> 0);
      for (const l of ['BL', 'BL2', 'L3']) for (const id of st.ligaTeams[l]) {
        st.trainingAI[id] = D.TRAINING[Math.floor(rng() * D.TRAINING.length)];
      }
    }
    const uc = st.clubs[st.userClub];
    if (!uc.kredite) uc.kredite = [];
    if (!uc.festanlagen) uc.festanlagen = [];
    if (uc.budget > BUDGET_MAX) uc.budget = BUDGET_MAX;
    const fussMig = p => {
      if (p.fuss && Array.isArray(p.neben)) return;
      const r = mulberry32((st.seed ^ (p.id * 2654435761)) >>> 0);
      p.fuss = p.fuss || fussAuswahl(r);
      p.neben = Array.isArray(p.neben) ? p.neben : genNeben(r, p.pos, ovr(p), p.fuss);
    };
    const talentRund = p => { if (typeof p.talent === 'number') p.talent = Math.round(p.talent); };
    for (const id of Object.keys(st.squadMap || {})) st.squadMap[id].forEach(p => { fussMig(p); talentRund(p); });
    (st.freie || []).forEach(p => { fussMig(p); talentRund(p); });
    st.version = 5;
  }

  FM.newGame = newGame;
  FM.simMatch = simMatch;
  FM.orientAlternately = orientAlternately;
  FM.autoLineup = autoLineup;
  FM.teamStrength = teamStrength;
  FM.ovr = ovr;
  FM.marktwert = marktwert;
  FM.refreshTransfermarkt = refreshTransfermarkt;
  FM.planForWeek = planForWeek;
  FM.defaultTrainingswoche = defaultTrainingswoche;
  FM.autoTrainingsplan = autoTrainingsplan;
  FM.trainingsEffekt = trainingsEffekt;
  FM.trainingsEffektPlan = trainingsEffektPlan;
  FM.intensitaetVon = intensitaetVon;
  FM.infraCost = infraCost;
  FM.infraEffects = infraEffects;
  FM.INFRA_KATEGORIEN = INFRA_KATEGORIEN;
  FM.INFRA_NAMEN = INFRA_NAMEN;
  FM.SHOP_ARTIKEL = SHOP_ARTIKEL;
  FM.SHOP_MAX = SHOP_MAX;
  FM.shopEinnahmen = shopEinnahmen;
  FM.shopEk = shopEk;
  FM.BUDGET_MAX = BUDGET_MAX;
  FM.BANK_KREDIT_ZINS = BANK_KREDIT_ZINS;
  FM.BANK_KREDIT_WOCHEN = BANK_KREDIT_WOCHEN;
  FM.BANK_ANLAGEN = BANK_ANLAGEN;
  FM.kreditAufnehmen = kreditAufnehmen;
  FM.festAnlegen = festAnlegen;
  FM.bankUpdate = bankUpdate;
  FM.buyPlayer = buyPlayer;
  FM.sellPlayer = sellPlayer;
  FM.playMatchday = playMatchday;
  FM.endSeason = endSeason;
  FM.saveGame = saveGame;
  FM.loadGame = loadGame;
  FM.msg = msg;
  FM.mulberry32 = mulberry32;
  FM.DIFF = DIFF;
})(typeof window !== 'undefined' ? window : globalThis);
