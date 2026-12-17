/* ============================================================
   Fußballmanager 2026 – Benutzeroberfläche
   ============================================================ */
(function () {
  'use strict';
  const FM = window.FM;
  const app = document.getElementById('app');
  let G = null;
  let tab = 'dashboard';
  let pick = { club: null, diff: 'profi' };
  let liveQueue = [], liveRes = null, liveMin = 0, liveTimer = null, liveDone = null;
  let tabelleLiga = 'BL';
  let transferFilter = { stMin: '', stMax: '', abMin: '', abMax: '' };
  const attrOffen = new Set();
  const markierungen = {};

  const $ = html => { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstChild; };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const eur = n => n.toLocaleString('de-DE') + ' €';
  const WOCHENTAG = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
  const MONAT = ['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sep.', 'Okt.', 'Nov.', 'Dez.'];
  const datumStr = d => `${WOCHENTAG[d.getDay()]}, ${String(d.getDate()).padStart(2, '0')}. ${MONAT[d.getMonth()]} ${d.getFullYear()}`;
  // Ingame-Kalender: Trainingswoche Mo–Fr, Spiel am Samstag. „Heute" ist der Montag der Woche des nächsten Spieltags.
  function spielTermin(st) {
    const spiel = FM.spieltagDatum(st, st.spieltag + 1);
    const heute = new Date(spiel);
    heute.setDate(heute.getDate() - 5);
    return { heute, spiel, tageBis: 5 };
  }
  const kurz = n => (n.length > 24 ? n.slice(0, 23) + '…' : n);

  function save() { try { localStorage.setItem('fm2026_save', FM.saveGame(G)); } catch (e) {} }
  function load() {
    try {
      const j = localStorage.getItem('fm2026_save');
      if (j) { G = FM.loadGame(j); FM.__rng = FM.mulberry32(Date.now() >>> 0); return true; }
    } catch (e) {}
    return false;
  }

  /* ---------------- Start ---------------- */
  function renderStart() {
    app.innerHTML = `
      <div class="start-hero">
        <h1>⚽ Fußballmanager 2026</h1>
        <p>1. Bundesliga · 2. Bundesliga · 3. Liga · DFB-Pokal · Relegation<br>
        Im Stil der Klassiker Anstoss &amp; Bundesligamanager Hattrick</p>
        <h2>Verein wählen</h2>
        <div class="clubpick" id="clubpick"></div>
        <div class="optrow">
          <label>Schwierigkeit:
            <select id="diffsel">
              <option value="amateur">Amateur (großzügig)</option>
              <option value="profi" selected>Profi</option>
              <option value="legende">Legende (gnadenlos)</option>
            </select>
          </label>
          <button class="primary" id="startbtn" disabled>Karriere starten</button>
          <button id="loadbtn">Spielstand laden</button>
        </div>
      </div>`;
    const cp = document.getElementById('clubpick');
    FM.VEREINE.forEach((v, i) => {
      const b = $(`<button><b>${esc(v[0])}</b><br><span class="lg">${esc(FM.LIGEN[v[2]].name)} · ${esc(v[5])}</span></button>`);
      b.onclick = () => {
        pick.club = i;
        cp.querySelectorAll('button').forEach(x => x.classList.remove('sel'));
        b.classList.add('sel');
        document.getElementById('startbtn').disabled = false;
      };
      cp.appendChild(b);
    });
    document.getElementById('diffsel').onchange = e => pick.diff = e.target.value;
    document.getElementById('startbtn').onclick = () => {
      G = FM.newGame(pick.club, pick.diff, (Date.now() ^ (Math.random() * 1e9)) >>> 0);
      FM.__rng = FM.mulberry32((Date.now() + 7) >>> 0);
      tab = 'dashboard';
      save();
      render();
    };
    document.getElementById('loadbtn').onclick = () => { if (!load()) alert('Kein Spielstand gefunden.'); else render(); };
  }

  /* ---------------- Hauptgerüst ---------------- */
  const TABS = [
    ['dashboard', 'Übersicht'], ['kader', 'Aufstellung'], ['taktik', 'Training'],
    ['anlagen', 'Büro'], ['fanshop', 'Fan Shop'], ['transfer', 'Transfermarkt'], ['tabelle', 'Tabellen'], ['spielplan', 'Spielplan'],
    ['pokal', 'Pokal'], ['statistik', 'Statistik'], ['finanzen', 'Finanzen']
  ];

  function render() {
    if (!G) return renderStart();
    if (G.phase === 'entlassen') return renderEntlassen();
    if (G.phase === 'saisonEnde') return renderSaisonEnde();
    app.innerHTML = `
      <div class="nav" id="nav"></div>
      <div class="matchday-bar">
        <button class="primary" id="playmd">▶ Spieltag spielen</button>
        <button id="quickmd">⏩ Schnellsimulation</button>
        <span class="next" id="flashmsg"></span>
      </div>
      <div id="content"></div>
      <div class="endbar">
        <button id="savebtn">💾 Speichern</button>
        <button class="danger" id="quitbtn">Karriere beenden</button>
      </div>
      <footer>Fußballmanager 2026 — Offline-Einzelspieler. Spielstand wird automatisch lokal gespeichert.</footer>`;
    const nav = document.getElementById('nav');
    TABS.forEach(([id, label]) => {
      const b = document.createElement('button');
      b.textContent = label;
      if (tab === id) b.classList.add('active');
      b.onclick = () => { tab = id; render(); };
      nav.appendChild(b);
    });
    document.getElementById('savebtn').onclick = () => { save(); flash('Spielstand gespeichert.'); };
    document.getElementById('quitbtn').onclick = () => {
      if (confirm('Karriere wirklich beenden? Der Spielstand wird gelöscht.')) {
        localStorage.removeItem('fm2026_save'); G = null; renderStart();
      }
    };
    document.getElementById('playmd').onclick = () => playMD(false);
    document.getElementById('quickmd').onclick = () => playMD(true);
    renderTab();
  }

  function flash(text) {
    const n = document.querySelector('#flashmsg');
    if (n) n.textContent = text;
    setTimeout(render, 900);
  }

  function aktPlatz() {
    const t = G.tabellen[G.clubs[G.userClub].liga];
    if (!t || !t.length) return '–';
    const r = t.findIndex(x => x.id === G.userClub) + 1;
    return r > 0 ? r : '–';
  }

  /* ---------------- Spieltag ---------------- */
  function playMD(quick) {
    const res = FM.playMatchday(G);
    save();
    const userMatches = [];
    const liga = G.clubs[G.userClub].liga;
    if (res.liga[liga]) {
      const um = res.liga[liga].find(r => r.h === G.userClub || r.a === G.userClub);
      if (um) userMatches.push(um);
    }
    if (res.cup) {
      const um = res.cup.find(r => r.h === G.userClub || r.a === G.userClub);
      if (um) userMatches.push(um);
    }
    if (quick || userMatches.length === 0) {
      tab = 'kader';
      render();
      showResults(res, userMatches);
      return;
    }
    liveQueue = userMatches;
    liveDone = () => { tab = 'kader'; render(); showResults(res, userMatches); };
    startLive();
  }

  function startLive() {
    liveRes = liveQueue.shift();
    liveMin = 0;
    const c = G.clubs[G.userClub];
    app.insertAdjacentHTML('beforeend', `<div class="modal-bg" id="livemodal"><div class="modal">
      <h2>${liveRes.h === G.userClub || liveRes.a === G.userClub ? esc(c.kurz) + ' live' : 'Live'}</h2>
      <div class="live-teams"><span>${esc(G.clubs[liveRes.h].name)}</span><span>${esc(G.clubs[liveRes.a].name)}</span></div>
      <div class="live-score" id="livescore">0 : 0</div>
      <div class="live-min" id="livemin">0'</div>
      <div class="live-events" id="liveevents"></div>
      <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:10px">
        <button id="livespeed">⏩ Schneller</button>
        <button class="primary" id="liveend" disabled>Weiter</button>
      </div>
    </div></div>`);
    let speed = 90;
    document.getElementById('livespeed').onclick = () => { speed = Math.max(15, speed / 3); };
    const finalMin = 94;
    liveTimer = setInterval(() => {
      liveMin++;
      const shown = liveRes.events.filter(e => e.min <= liveMin);
      const torEvents = shown.filter(e => e.typ === 'tor');
      const scoreH = torEvents.filter(e => e.team === liveRes.h).length;
      const scoreA = torEvents.filter(e => e.team === liveRes.a).length;
      document.getElementById('livescore').textContent = scoreH + ' : ' + scoreA;
      document.getElementById('livemin').textContent = liveMin + "'";
      const ev = shown[shown.length - 1];
      if (ev && ev.min === liveMin) {
        const d = document.createElement('div');
        const txt = ev.typ === 'tor' ? '⚽ TOR für ' + G.clubs[ev.team].kurz + '! ' + esc(ev.name) + (ev.assist ? ' (Vorlage: ' + esc(ev.assist) + ')' : '') + ' — ' + ev.stand
          : ev.typ === 'gelb' ? '🟨 Gelbe Karte: ' + esc(ev.name)
          : ev.typ === 'rot' ? '🟥 Rote Karte: ' + esc(ev.name)
          : '🚑 Verletzung: ' + esc(ev.name) + ' (' + ev.wochen + ' Wo.)';
        d.className = 'ev ' + ev.typ;
        d.innerHTML = `<span class="m">${ev.min}'</span> ${txt}`;
        const box = document.getElementById('liveevents');
        box.prepend(d);
      }
      if (liveMin >= finalMin) {
        clearInterval(liveTimer);
        document.getElementById('liveend').disabled = false;
        document.getElementById('livespeed').disabled = true;
      }
    }, speed);
    document.getElementById('liveend').onclick = () => {
      document.getElementById('livemodal').remove();
      if (liveQueue.length) startLive();
      else if (liveDone) liveDone();
    };
  }

  function showResults(res, userMatches) {
    const mine = new Set(userMatches.map(r => r.h + '-' + r.a));
    let html = `<div class="modal-bg"><div class="modal"><h2>Ergebnisse Spieltag ${G.spieltag}</h2>`;
    for (const l of ['BL', 'BL2', 'L3']) {
      if (!res.liga[l] || !res.liga[l].length) continue;
      html += `<h3>${esc(FM.LIGEN[l].name)}</h3><div class="results-list">`;
      res.liga[l].forEach(r => {
        const mine2 = r.h === G.userClub || r.a === G.userClub;
        html += `<div class="resline ${mine2 ? 'mine' : ''}"><span>${esc(G.clubs[r.h].kurz)}</span><span class="num">${r.toreH}:${r.toreA}</span><span>${esc(G.clubs[r.a].kurz)}</span></div>`;
      });
      html += `</div>`;
    }
    if (res.cup && res.cup.length) {
      html += `<h3>DFB-Pokal</h3><div class="results-list">`;
      res.cup.forEach(r => {
        const mine2 = r.h === G.userClub || r.a === G.userClub;
        html += `<div class="resline ${mine2 ? 'mine' : ''}"><span>${esc(G.clubs[r.h].kurz)}</span><span class="num">${r.toreH}:${r.toreA}${r.nachElfmeter ? ' i.E.' : ''}</span><span>${esc(G.clubs[r.a].kurz)}</span></div>`;
      });
      html += `</div>`;
    }
    html += `<div style="text-align:right;margin-top:14px"><button class="primary" onclick="this.closest('.modal-bg').remove()">Schließen</button></div></div></div>`;
    app.insertAdjacentHTML('beforeend', html);
  }

  /* ---------------- Tabs ---------------- */
  function renderTab() {
    const el = document.getElementById('content');
    if (!el) return;
    const fn = { dashboard: tabDashboard, kader: tabKader, taktik: tabTaktik, anlagen: tabAnlagen, fanshop: tabFanshop, transfer: tabTransfer, tabelle: tabTabelle, spielplan: tabSpielplan, pokal: tabPokal, statistik: tabStatistik, finanzen: tabFinanzen }[tab];
    el.innerHTML = '';
    fn(el);
  }

  function tabDashboard(el) {
    const c = G.clubs[G.userClub];
    const l = c.liga;
    const t = G.tabellen[l] || FM.computeTable(G, l);
    const rank = t.findIndex(x => x.id === G.userClub) + 1;
    const rows = G.spielplan[l];
    const m = G.spieltag < rows.length ? rows[G.spieltag].find(x => x.h === G.userClub || x.a === G.userClub) : null;
    const myTeam = FM.teamStrength(G, G.userClub, true);
    let geg = '';
    if (m) {
      const oid = m.h === G.userClub ? m.a : m.h;
      const o = FM.teamStrength(G, oid, false);
      const t2 = spielTermin(G);
      geg = `<div class="panel"><h2>Nächster Spieltag</h2>
        <div style="display:flex;gap:16px;align-items:stretch;flex-wrap:wrap">
          <div class="duell-mein" style="flex:1;min-width:250px;padding:12px 16px;border:2px solid var(--accent);border-radius:10px;background:rgba(55,214,122,.08)">
            <span class="badge">${m.h === G.userClub ? 'Heim' : 'Auswärts'}</span>
            <div style="font-size:18px;font-weight:800;color:var(--accent);margin-top:4px">${esc(G.clubs[G.userClub].name)}</div>
            <div style="color:var(--muted);font-size:13px">Teamstärke ${Math.round(myTeam.mi)} / Abwehr ${Math.round(myTeam.ab)} / Sturm ${Math.round(myTeam.st)}</div>
          </div>
          <div style="display:flex;align-items:center;font-size:22px;color:var(--muted)">vs</div>
          <div class="duell-gegner" style="flex:1;min-width:250px;padding:12px 16px;border:1px solid var(--line);border-radius:10px;background:var(--bg2)">
            <span class="badge">Gegner</span> <span class="badge">${m.h === G.userClub ? 'Gast' : 'Heim'}</span>
            <div style="font-size:18px;font-weight:800;margin-top:4px">${esc(G.clubs[oid].name)}</div>
            <div style="color:var(--muted);font-size:13px">Teamstärke ${Math.round(o.mi)} / Abwehr ${Math.round(o.ab)} / Sturm ${Math.round(o.st)}</div>
          </div>
        </div>
        <p style="margin:12px 0 0;color:var(--muted)">📅 Spieltermin: <b style="color:var(--gold)">${datumStr(t2.spiel)}, 15:30 Uhr</b> · heute ist ${datumStr(t2.heute)} · noch <b style="color:var(--txt)">${t2.tageBis} Tage</b> bis zum Spiel</p>
      </div>`;
    }
    const meinVerein = `<div class="panel mein-verein-panel" id="meinverein"><h2>Mein Verein</h2>
      <div style="font-size:22px;font-weight:800;color:var(--accent2)">${esc(c.name)}</div>
      <div style="color:var(--muted);font-size:13px;margin-bottom:10px">${esc(FM.LIGEN[c.liga].name)} · Saison ${G.saison}/${String(G.saison + 1).slice(2)} · Spieltag ${Math.min(G.spieltag + 1, rows.length)} von ${rows.length}</div>
      <div style="display:flex;gap:12px;flex-wrap:wrap">
        <div class="kpi"><div class="l">Konto</div><div class="v money">${eur(c.geld)}</div></div>
        <div class="kpi"><div class="l">Transferbudget</div><div class="v money">${eur(c.budget)}</div></div>
        <div class="kpi"><div class="l">Platz / Ziel</div><div class="v">${aktPlatz()} / ${G.board.ziel}</div></div>
        <div class="kpi"><div class="l">Vertrauen</div><div class="v ${G.board.vertrauen > 40 ? 'ok' : 'bad'}">${G.board.vertrauen}%</div></div>
      </div>
    </div>`;
    el.innerHTML = `
      ${geg}
      ${meinVerein}
      <div class="grid2">
        <div class="panel"><h2>Nachrichten</h2>
          <div style="max-height:260px;overflow-y:auto">
            ${G.nachrichten.slice(0, 12).map(n => `<div class="msg ${n.typ}">${esc(n.text)}<br><span class="d">${esc(n.tag)}</span></div>`).join('') || '<i>Keine Nachrichten.</i>'}
          </div>
        </div>
        <div class="panel"><h2>Verein &amp; Vorstand</h2>
          <table>
            <tr><td>Liga</td><td>${esc(FM.LIGEN[l].name)}</td></tr>
            <tr><td>Tabellenplatz</td><td><b>${rank || '–'}</b> von ${t.length}</td></tr>
            <tr><td>Saisonziel des Vorstands</td><td>Platz ${G.board.ziel} oder besser</td></tr>
            <tr><td>Vertrauen</td><td><span class="progress"><i style="width:${G.board.vertrauen}%;background:${G.board.vertrauen > 40 ? 'var(--accent)' : 'var(--danger)'}"></i></span> ${G.board.vertrauen}%</td></tr>
            <tr><td>Fans</td><td>${G.clubs[G.userClub].fans}/100</td></tr>
            <tr><td>Stadion</td><td>${G.clubs[G.userClub].kapazitaet.toLocaleString('de-DE')} Plätze</td></tr>
          </table>
        </div>
      </div>`;
  }

  function statusBadge(p) {
    if (p.verletzt > 0) return `<span class="badge b-verl">🚑 ${p.verletzt} Wo.</span>`;
    if (p.gesperrt > 0) return `<span class="badge b-gesp">🚫 ${p.gesperrt} Spielt.</span>`;
    return '';
  }

  function tabKader(el) {
    const A = G.aufstellung;
    const posOrder = { TW: 0, AB: 1, MI: 2, ST: 3 };
    const sq = G.squadMap[G.userClub].slice().sort((a, b) => (posOrder[a.pos] - posOrder[b.pos]) || (FM.ovr(b) - FM.ovr(a)));
    const sqOvr = G.squadMap[G.userClub].slice().sort((a, b) => FM.ovr(b) - FM.ovr(a));
    const strength = FM.teamStrength(G, G.userClub, true);
    const inElf = new Set(A.slots.filter(s => s.pid != null).map(s => s.pid));
    const bank = sq.filter(p => !inElf.has(p.id));
    const ATTR_NAMEN = { tempo: 'Tempo', abschluss: 'Abschluss', pass: 'Passspiel', zweikampf: 'Zweikampf', technik: 'Technik', kondition: 'Kondition' };
    const kurzname = name => {
      const t = String(name).trim().split(/\s+/);
      return t.length > 1 ? t[0][0] + '. ' + t.slice(1).join(' ') : name;
    };
    const fussHtml = p => {
      if (!p.fuss) return '';
      if (p.fuss === 'rechts') return '<span class="fuss" title="Rechtsfuß">🦶</span>';
      if (p.fuss === 'links') return '<span class="fuss fuss-l" title="Linksfuß">🦶</span>';
      return '<span class="fuss" title="Rechtsfuß (beidfüßig)">🦶</span><span class="fuss fuss-l" title="Linksfuß (beidfüßig)">🦶</span>';
    };
    const fussDetail = p => `<span class="attrdetail"><b>Fuß</b>${fussHtml(p)}</span>`;
    const nebenKurz = p => p.neben && p.neben.length ? `<span class="neben">${p.neben.map(n => `<span title="${esc(FM.ROLLEN[n.rolle] || n.rolle)}">${n.rolle}</span> <b>${n.staerke}</b>`).join(' · ')}</span>` : '';
    const gesamt = Math.round(strength.tw * 0.2 + strength.ab * 0.3 + strength.mi * 0.25 + strength.st * 0.25);
    const gesamtFarbe = gesamt >= 80 ? 'var(--accent)' : gesamt >= 65 ? 'var(--gold)' : 'var(--warn)';
    const pitchCard = s => {
      const i = A.slots.indexOf(s);
      const p = s.pid != null ? sqOvr.find(x => x.id === s.pid) : null;
      if (!p) return `<div class="pitch-card leer" data-slot="${i}" title="Spieler aus dem Kader hierher ziehen"><div class="r pos-${s.pos}">${esc(s.rolle)}</div><div class="n">— leer —</div><div class="o">—</div></div>`;
      const ausfall = p.verletzt > 0 || p.gesperrt > 0;
      const attrs = attrOffen.has(p.id)
        ? `<div class="pcard-attrs">${Object.keys(ATTR_NAMEN).map(k => `<span class="attrdetail"><b>${ATTR_NAMEN[k]}</b>${p.attrs[k]}</span>`).join('')}${fussDetail(p)}</div>`
        : '';
      const status = ausfall ? (p.verletzt > 0 ? ' 🚑' + p.verletzt : ' 🚫' + p.gesperrt) : '';
      const fitKlasse = p.fitness >= 75 ? 'hoch' : p.fitness >= 50 ? 'mittel' : 'tief';
      return `<div class="pitch-card ${ausfall ? 'ausfall' : ''}" data-pcard="${p.id}" data-slot="${i}" draggable="true" title="Ziehen: Spieler tauschen · Klicken: Attribute">
        <button class="pcard-out" data-out="${i}" title="Aus der Startelf nehmen">×</button>
        <div class="r pos-${s.pos}">${esc(s.rolle)}</div>
        <div class="n">${esc(kurzname(p.name))}</div>
        <div class="o"><b>${FM.ovr(p)}</b>${status}</div>
        <div class="fitbar" title="Fitness ${p.fitness}%"><div class="fitbar-fill ${fitKlasse}" style="width:${p.fitness}%"></div><span>${p.fitness}</span></div>
        ${attrs}
      </div>`;
    };
    const pitchSpalten = [
      ['TOR', A.slots.filter(s => s.pos === 'TW')],
      ['ABWEHR', A.slots.filter(s => s.pos === 'AB')],
      ['MITTELFELD', A.slots.filter(s => s.pos === 'MI')],
      ['STURM', A.slots.filter(s => s.pos === 'ST')]
    ];
    const zellen = p => `<td class="celrolle"><span class="posbadge pos-${p.pos}">${p.pos}</span></td><td class="num"><b>${FM.ovr(p)}</b></td><td>${nebenKurz(p) || '<span style="color:var(--muted)">—</span>'}</td><td class="num">${p.alter}</td>
      <td class="num">${formBar(p.form)}</td><td class="num">${fitBar(p.fitness)}</td>
      <td>${statusBadge(p)}</td>
      <td class="num">${eur(p.gehalt)}</td><td class="num">${p.vertrage} J.</td><td class="num">${eur(p.marktwert)}</td>`;
    const attrZeile = p => {
      if (!attrOffen.has(p.id)) return '';
      const a = p.attrs;
      return `<tr class="attrrow"><td colspan="12">
        <span class="attrdetail"><b>Tempo</b>${a.tempo}</span><span class="attrdetail"><b>Abschluss</b>${a.abschluss}</span><span class="attrdetail"><b>Passspiel</b>${a.pass}</span><span class="attrdetail"><b>Zweikampf</b>${a.zweikampf}</span><span class="attrdetail"><b>Technik</b>${a.technik}</span><span class="attrdetail"><b>Kondition</b>${a.kondition}</span>${fussDetail(p)}
      </td></tr>`;
    };
    const attrBtn = p => `<button data-attr="${p.id}" title="Attribute ein-/ausblenden">${attrOffen.has(p.id) ? '▲' : '▼'}</button>`;
    const aktionBank = p => `<td>${attrBtn(p)} <button class="mdot mdot-${markierungen[p.id] || 'leer'}" data-mark="${p.id}" title="Spieler markieren (Farbe wechseln)">●</button></td>`;
    el.innerHTML = `<div class="panel"><h2>Aufstellung &amp; Kader (${sq.length} Spieler, Startelf ${inElf.size})</h2>
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:10px">
        <label>Formation: <select id="formation">${Object.keys(FM.FORMATIONEN).map(f => `<option ${f === A.formation ? 'selected' : ''}>${f}</option>`).join('')}</select></label>
        <label>Taktik: <select id="taktik">${FM.TAKTIK.map(t => `<option ${t === A.taktik ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
        <label>Pressing: <select id="presse">${FM.PRESSE.map(t => `<option ${t === A.presse ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
        <button id="auto">Automatisch</button>
      </div>
      <div class="gesamtstaerke" style="display:flex;gap:26px;align-items:center;flex-wrap:wrap;margin-bottom:12px;padding:14px 18px;background:var(--bg2);border-radius:10px">
        <div><div style="font-size:12px;color:var(--muted);text-transform:uppercase;letter-spacing:1px">Gesamtstärke der Aufstellung</div>
          <div style="font-size:46px;font-weight:800;line-height:1.1;color:${gesamtFarbe}">${gesamt}</div></div>
        <div style="display:flex;gap:18px;flex-wrap:wrap;font-size:16px">
          <span>TW <b>${Math.round(strength.tw)}</b></span>
          <span>Abwehr <b>${Math.round(strength.ab)}</b></span>
          <span>Mittelfeld <b>${Math.round(strength.mi)}</b></span>
          <span>Sturm <b>${Math.round(strength.st)}</b></span>
          <span>Eingesetzt <b>${strength.n}</b></span>
        </div>
        <span style="color:var(--muted);font-size:13px">Aktualisiert sich sofort bei Formation, Tauschen und „Automatisch“.</span>
      </div>
      <h3>Startelf auf einen Blick</h3>
      <div class="pitch">
        ${pitchSpalten.map(([name, sl]) => `<div class="pitch-col"><div class="cl">${name}</div><div class="pitch-rows">${sl.map(pitchCard).join('')}</div></div>`).join('')}
      </div>
      <h3 style="margin-top:14px">Weiterer Kader (${bank.length} Spieler)</h3>
      <div class="tab-wrap"><table>
        <tr><th>Spieler</th><th class="celrolle">Rolle</th><th class="num">Stärke</th><th>Nebenrollen</th><th class="num">Alter</th><th class="num">Form</th><th class="num">Fitness</th><th>Status</th><th class="num">Gehalt/Wo</th><th class="num">Vertrag</th><th class="num">Marktwert</th><th></th></tr>
        ${bank.map(p => `<tr draggable="true" data-dragpid="${p.id}" title="Ziehen: Spieler auf eine Position im Spielfeld ziehen"><td><b>${esc(p.name)}</b> <span style="color:var(--muted)">${esc(p.nation)}</span></td>${zellen(p)}${aktionBank(p)}</tr>${attrZeile(p)}`).join('')}
      </table></div></div>`;
    el.querySelectorAll('[data-mark]').forEach(b => b.onclick = () => {
      const id = Number(b.dataset.mark);
      const reihenfolge = ['', 'gruen', 'gelb', 'rot'];
      markierungen[id] = reihenfolge[(reihenfolge.indexOf(markierungen[id] || '') + 1) % reihenfolge.length];
      renderTab();
    });
    el.querySelectorAll('[data-attr]').forEach(b => b.onclick = () => {
      const id = Number(b.dataset.attr);
      if (attrOffen.has(id)) attrOffen.delete(id); else attrOffen.add(id);
      renderTab();
    });
    el.querySelectorAll('[data-pcard]').forEach(c => c.onclick = () => {
      const id = Number(c.dataset.pcard);
      if (attrOffen.has(id)) attrOffen.delete(id); else attrOffen.add(id);
      renderTab();
    });
    el.querySelectorAll('[data-out]').forEach(b => b.onclick = e => {
      e.stopPropagation();
      A.slots[Number(b.dataset.out)].pid = null;
      save(); render();
    });
    const dragInfo = ev => { try { return JSON.parse(ev.dataTransfer.getData('text/plain')); } catch (err) { return null; } };
    el.querySelectorAll('[data-slot]').forEach(card => {
      card.addEventListener('dragstart', ev => {
        ev.dataTransfer.setData('text/plain', JSON.stringify({ type: 'start', pid: Number(card.dataset.pcard), slot: Number(card.dataset.slot) }));
        ev.dataTransfer.effectAllowed = 'move';
      });
      card.addEventListener('dragover', ev => { ev.preventDefault(); card.classList.add('dragover'); });
      card.addEventListener('dragleave', () => card.classList.remove('dragover'));
      card.addEventListener('drop', ev => {
        ev.preventDefault(); ev.stopPropagation();
        card.classList.remove('dragover');
        const d = dragInfo(ev);
        if (!d || d.pid == null) return;
        const i = Number(card.dataset.slot);
        const bisher = A.slots[i].pid;
        A.slots[i].pid = d.pid;
        if (d.type === 'start') A.slots[d.slot].pid = bisher != null ? bisher : null;
        save(); render();
      });
    });
    el.querySelectorAll('[data-dragpid]').forEach(tr => {
      tr.addEventListener('dragstart', ev => {
        ev.dataTransfer.setData('text/plain', JSON.stringify({ type: 'bank', pid: Number(tr.dataset.dragpid) }));
        ev.dataTransfer.effectAllowed = 'move';
      });
      tr.addEventListener('dragover', ev => { ev.preventDefault(); tr.classList.add('dragover'); });
      tr.addEventListener('dragleave', () => tr.classList.remove('dragover'));
      tr.addEventListener('drop', ev => {
        ev.preventDefault(); ev.stopPropagation();
        tr.classList.remove('dragover');
        const d = dragInfo(ev);
        if (!d || d.type !== 'start' || d.slot == null) return;
        A.slots[d.slot].pid = Number(tr.dataset.dragpid);
        save(); render();
      });
    });
    const pitchZone = el.querySelector('.pitch');
    if (pitchZone) {
      pitchZone.addEventListener('dragover', ev => { ev.preventDefault(); });
      pitchZone.addEventListener('drop', ev => {
        ev.preventDefault();
        const d = dragInfo(ev);
        if (!d || d.type !== 'bank' || d.pid == null) return;
        const frei = A.slots.find(s => s.pid == null);
        if (!frei) return;
        frei.pid = d.pid;
        save(); render();
      });
    }
    const bankZone = el.querySelector('.tab-wrap');
    if (bankZone) {
      bankZone.addEventListener('dragover', ev => { ev.preventDefault(); bankZone.classList.add('dragover'); });
      bankZone.addEventListener('dragleave', () => bankZone.classList.remove('dragover'));
      bankZone.addEventListener('drop', ev => {
        ev.preventDefault();
        bankZone.classList.remove('dragover');
        const d = dragInfo(ev);
        if (!d || d.type !== 'start') return;
        A.slots[d.slot].pid = null;
        save(); render();
      });
    }
    document.getElementById('formation').onchange = e => {
      G.aufstellung = FM.autoLineup(G, G.userClub, e.target.value);
      render();
    };
    document.getElementById('taktik').onchange = e => { A.taktik = e.target.value; save(); };
    document.getElementById('presse').onchange = e => { A.presse = e.target.value; save(); };
    document.getElementById('auto').onclick = () => {
      G.aufstellung = FM.autoLineup(G, G.userClub, A.formation);
      render();
    };
  }

  function formBar(f) {
    const col = f >= 65 ? 'var(--accent)' : f >= 40 ? 'var(--warn)' : 'var(--danger)';
    return `<span class="progress"><i style="width:${f}%;background:${col}"></i></span>`;
  }
  function fitBar(f) {
    const col = f >= 75 ? 'var(--accent)' : f >= 50 ? 'var(--warn)' : 'var(--danger)';
    return `<span class="progress"><i style="width:${f}%;background:${col}"></i></span>`;
  }

  function tabTaktik(el) {
    const effekt = FM.trainingsEffekt(G);
    const autoVorschau = FM.autoTrainingsplan(G);
    const autoEffekt = FM.trainingsEffektPlan(G, autoVorschau);
    const stdEffekt = FM.trainingsEffektPlan(G, FM.defaultTrainingswoche());
    const entwFmt = v => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(1).replace('.', ',');
    const effektZeile = e => `Fitness ${e.fitness >= 0 ? '+' : '−'}${Math.abs(e.fitness)} · Form ${e.form >= 0 ? '+' : e.form < 0 ? '−' : '±'}${Math.abs(e.form)} · Stimmung ${e.moral >= 0 ? '+' : e.moral < 0 ? '−' : '±'}${Math.abs(e.moral)} · Entwicklung ${entwFmt(e.entwicklung)} · ${e.intensitaet}`;
    el.innerHTML = `<div class="panel"><h2>Trainingswoche</h2>
      <h3 style="margin-top:0">Wirkung auf die Mannschaft (erwartet, Ø pro Spieler und Woche)</h3>
      <div style="display:flex;gap:18px;flex-wrap:wrap;align-items:stretch;margin-bottom:14px">
        <div class="finbox" style="flex:1;min-width:150px;text-align:center"><div class="l">Fitness</div><div class="v" style="font-size:34px;color:${effekt.fitness > 0 ? 'var(--accent)' : effekt.fitness < 0 ? 'var(--danger)' : 'var(--muted)'}">${effekt.fitness > 0 ? '+' : effekt.fitness < 0 ? '−' : '±'}${Math.abs(effekt.fitness)}</div><div class="s">Punkte / Woche</div></div>
        <div class="finbox" style="flex:1;min-width:150px;text-align:center"><div class="l">Form</div><div class="v" style="font-size:34px;color:${effekt.form > 0 ? 'var(--accent)' : effekt.form < 0 ? 'var(--danger)' : 'var(--muted)'}">${effekt.form > 0 ? '+' : effekt.form < 0 ? '−' : '±'}${Math.abs(effekt.form)}</div><div class="s">Punkte / Woche</div></div>
        <div class="finbox" style="flex:1;min-width:150px;text-align:center"><div class="l">Stimmung</div><div class="v" style="font-size:34px;color:${effekt.moral > 0 ? 'var(--accent)' : effekt.moral < 0 ? 'var(--danger)' : 'var(--muted)'}">${effekt.moral > 0 ? '+' : effekt.moral < 0 ? '−' : '±'}${Math.abs(effekt.moral)}</div><div class="s">Moral / Woche</div></div>
        <div class="finbox" style="flex:1;min-width:150px;text-align:center"><div class="l">Entwicklung</div><div class="v" style="font-size:34px;color:var(--accent2)">${entwFmt(effekt.entwicklung)}</div><div class="s">Attributpunkte / Woche (Kader)</div></div>
        <div class="finbox" style="flex:1;min-width:150px;text-align:center"><div class="l">Intensität</div><div class="v" style="font-size:24px;padding-top:6px">${esc(effekt.intensitaet)}</div><div class="s">des aktuellen Plans</div></div>
      </div>
      <div style="display:flex;gap:12px;flex-wrap:wrap;align-items:center;margin-bottom:10px">
        <button class="primary" id="trainingauto">⚡ Automatisch: optimalen Trainingsplan wählen</button>
        <button id="trainingstandard">↺ Standard-Trainingsplan</button>
        <span style="color:var(--muted);font-size:13px">Automatisch setzt die beste Intensität und die stärksten Programme für deinen Kader. Standard stellt die Ausgangswoche wieder her und löscht alle individuellen Vorausplanungen — die Wirkung oben passt sich jeweils sofort an.</span>
      </div>
      <div class="msg" id="trainingsvergleich" style="font-size:13px;margin-bottom:12px">
        <b>⚡ Automatisch</b> (${esc(autoVorschau.join(' · '))}): <b style="color:var(--accent)">${effektZeile(autoEffekt)}</b><br>
        <b>↺ Standard</b> (${esc(FM.defaultTrainingswoche().join(' · '))}): <b style="color:var(--gold)">${effektZeile(stdEffekt)}</b>
      </div>
      <p style="margin-bottom:10px;color:var(--muted)">Samstag ist Spieltag, Sonntag Ruhetag. Die Tage Montag–Freitag legst du individuell fest — auch für kommende Wochen im Voraus. Junge Spieler entwickeln sich schneller; ein besserer Trainingsplatz verstärkt jede Einheit.</p>
        <h3>Standardwoche (gilt für alle Wochen ohne Sonderplan)</h3>
        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:14px">
          ${['Mo', 'Di', 'Mi', 'Do', 'Fr'].map((d, i) => `<label>${d}: <select data-tpl="${i}">${trainOpts((G.trainingswoche || [])[i])}</select></label>`).join('')}
          <label>Sa: <b>Spieltag</b></label><label>So: <b>Ruhetag</b></label>
        </div>
        <h3>Im Voraus planen (kommende Spieltage)</h3>
        <p style="margin-bottom:8px;color:var(--muted)">„Standard" übernimmt automatisch den jeweiligen Tag aus der Standardwoche. Individuell gesetzte Einheiten bleiben erhalten und ändern keine anderen Tage.</p>
        <div class="tab-wrap"><table>
          <tr><th>Woche</th><th>Mo</th><th>Di</th><th>Mi</th><th>Do</th><th>Fr</th><th></th></tr>
          ${weekRows()}
        </table></div>
        <h3>Effektiver Plan dieser Woche</h3>
        <p>${FM.planForWeek(G, G.spieltag).map((d, i) => `<span class="badge ${d === 'Ruhetag' ? 'b-verl' : 'b-elo'}">${['Mo','Di','Mi','Do','Fr'][i]}: ${esc(d)}</span>`).join(' ')} <span class="badge">Sa: Spiel</span> <span class="badge">So: Ruhe</span></p>
      </div>`;
    document.getElementById('trainingauto').onclick = () => {
      const plan = FM.autoTrainingsplan(G);
      G.trainingswoche = plan.slice();
      G.trainingsOverrides = G.trainingsOverrides || {};
      const maxW = Math.min(G.spieltag + 4, FM.seasonLength(G) - 1);
      for (let w = G.spieltag; w <= maxW; w++) G.trainingsOverrides[w] = plan.slice();
      FM.msg(G, 'Automatischer Trainingsplan übernommen: ' + plan.join(' · ') + ' (Intensität: ' + FM.intensitaetVon(plan) + ').', 'info');
      save(); render();
    };
    document.getElementById('trainingstandard').onclick = () => {
      G.trainingswoche = FM.defaultTrainingswoche().slice();
      G.trainingsOverrides = {};
      FM.msg(G, 'Standard-Trainingsplan übernommen: ' + G.trainingswoche.join(' · ') + '. Alle individuellen Vorausplanungen wurden zurückgesetzt.', 'info');
      save(); render();
    };
    el.querySelectorAll('[data-tpl]').forEach(sel => sel.onchange = () => {
      G.trainingswoche = G.trainingswoche || [];
      G.trainingswoche[Number(sel.dataset.tpl)] = sel.value;
      save();
    });
    el.querySelectorAll('[data-week]').forEach(sel => sel.onchange = () => {
      const w = Number(sel.dataset.week), d = Number(sel.dataset.day);
      G.trainingsOverrides = G.trainingsOverrides || {};
      const row = G.trainingsOverrides[w] || ['Standard', 'Standard', 'Standard', 'Standard', 'Standard'];
      row[d] = sel.value;
      if (row.every(v => v === 'Standard')) delete G.trainingsOverrides[w];
      else G.trainingsOverrides[w] = row;
      save(); render();
    });
  }

  function trainOpts(sel) {
    return ['Standard', ...FM.TRAINING, 'Ruhetag'].map(o => `<option value="${o}" ${sel === o || (!sel && o === 'Standard') ? 'selected' : ''}>${o}</option>`).join('');
  }

  function weekRows() {
    let out = '';
    const maxW = Math.min(G.spieltag + 4, FM.seasonLength(G) - 1);
    for (let w = G.spieltag; w <= maxW; w++) {
      const raw = (G.trainingsOverrides && G.trainingsOverrides[w]) || null;
      out += `<tr><td><b>Spieltag ${w + 1}</b>${w === G.spieltag ? ' <span class="badge b-auf">aktuell</span>' : ''}</td>`;
      for (let d = 0; d < 5; d++) {
        const cur = raw && raw[d] && raw[d] !== 'Standard' ? raw[d] : 'Standard';
        out += `<td><select data-week="${w}" data-day="${d}">${['Standard', ...FM.TRAINING, 'Ruhetag'].map(o => `<option value="${o}" ${cur === o ? 'selected' : ''}>${o}</option>`).join('')}</select></td>`;
      }
      out += `<td></td></tr>`;
    }
    return out;
  }

  function tabAnlagen(el) {
    const c = G.clubs[G.userClub];
    const eff = FM.infraEffects(c);
    const kats = [
      ['trainingsplatz', 'Trainingsplatz', 'Verbessert die Wirkung jedes Trainingstags, beschleunigt die Fitness-Erholung und senkt das Verletzungsrisiko pro Spiel um 8 % pro Stufe (maximal 10 % pro Team und Spiel).'],
      ['stadionumfeld', 'Stadionumfeld', 'Mehr Zuschauer pro Heimspiel (+2 % Auslastung je Stufe) und stärkeres Fan-Wachstum am Saisonende.'],
      ['geschaeftsstelle', 'Geschäftsbüro', 'Professionelles Büro: +7 % TV- und Sponsoreneinnahmen pro Stufe.'],
      ['fanshop', 'Fan Shop', 'Steigert die Merchandising-Einnahmen um 30 % pro Stufe.']
    ];
    el.innerHTML = `<div class="panel"><h2>Vereinsanlagen</h2>
      <p style="margin-bottom:12px;color:var(--muted)">Vereinskonto: <b style="color:var(--gold)">${eur(c.geld)}</b> · Laufende Anlagenkosten: ${eur(eff.upkeep)} / Woche</p>
      <div class="grid2">
      ${kats.map(([k, name, desc]) => {
        const lvl = c.infra[k];
        const cost = FM.infraCost(c, k);
        const maxed = lvl >= 5;
        return `<div class="finbox">
          <div class="l">${esc(name)}</div>
          <div class="v">Stufe ${lvl} / 5 <span class="progress" style="width:90px"><i style="width:${lvl * 20}%;background:var(--accent)"></i></span></div>
          <div class="s" style="margin:6px 0">${esc(desc)}</div>
          ${maxed ? '<span class="badge b-elo">Vollausbau erreicht</span>' : `<button class="primary" data-upg="${k}" ${c.geld < cost ? 'disabled' : ''}>Ausbauen — ${eur(cost)}</button>`}
        </div>`;
      }).join('')}
      </div>
      <h3>Gesamtwirkung deiner Anlagen</h3>
      <table>
        <tr><td>Trainingseffekt</td><td class="num">×${eff.trainMult.toFixed(1)}</td></tr>
        <tr><td>Fitness-Erholung / Woche</td><td class="num">+${eff.fitBonus}</td></tr>
        <tr><td>Verletzungsrisiko</td><td class="num">×${(eff.injuryMult * 100).toFixed(0)} %</td></tr>
        <tr><td>Zuschauer-Bonus</td><td class="num">+${(eff.attendBonus * 100).toFixed(0)} %</td></tr>
        <tr><td>Merchandising</td><td class="num">×${eff.merchMult.toFixed(1)}</td></tr>
        <tr><td>TV &amp; Sponsoren</td><td class="num">×${eff.sponsorMult.toFixed(2)}</td></tr>
      </table>
    </div>`;
    el.querySelectorAll('[data-upg]').forEach(b => b.onclick = () => {
      const k = b.dataset.upg;
      const cost = FM.infraCost(c, k);
      if (c.geld < cost || c.infra[k] >= 5) return;
      c.geld -= cost;
      c.infra[k]++;
      FM.msg(G, 'Ausbau abgeschlossen: ' + FM.INFRA_NAMEN[k] + ' jetzt auf Stufe ' + c.infra[k] + '.', 'transfer');
      save();
      render();
    });
  }

  function tabFanshop(el) {
    const c = G.clubs[G.userClub];
    G.shop = G.shop || [];
    const lvl = c.infra.fanshop;
    const lw = c._letzteWoche || {};
    const menge = a => {
      const ek = FM.shopEk(a);
      const ideal = 5.5 * ek;
      const faktor = Math.pow(ideal / Math.max(1, a.preis), 9 / 7);
      return Math.min(2500, Math.round(c.fans * 1.5 * lvl * faktor));
    };
    const rest = FM.SHOP_ARTIKEL.filter(a => !G.shop.some(x => x.name === a.name));
    el.innerHTML = `<div class="panel"><h2>Fan Shop</h2>
      <div class="tab-wrap"><table>
        <tr><th>Artikel</th><th class="num">Einkauf (€)</th><th class="num">Verkaufspreis (€)</th><th class="num">Absatz / Woche</th><th class="num">Gewinn / Woche</th><th></th></tr>
        ${G.shop.map((a, i) => { const ek = FM.shopEk(a); const g = menge(a) * (a.preis - ek); return `<tr>
          <td><b>${esc(a.name)}</b></td>
          <td class="num">${eur(ek)}</td>
          <td class="num"><input type="number" min="1" step="1" value="${a.preis}" data-price="${i}" style="width:90px"></td>
          <td class="num">${menge(a)} Stk.</td>
          <td class="num"><b style="color:${g >= 0 ? 'var(--gold)' : 'var(--danger)'}">${g >= 0 ? '+' : ''}${eur(g)}</b></td>
          <td><button class="danger" data-del="${i}">Entfernen</button></td>
        </tr>`; }).join('') || '<tr><td colspan="6"><i>Kein Sortiment — nimm Artikel auf, um Gewinn zu erzielen.</i></td></tr>'}
      </table></div>
      ${G.shop.length >= FM.SHOP_MAX ? `<p style="margin-top:10px;color:var(--muted)">Maximum von ${FM.SHOP_MAX} Artikeln erreicht — entferne zuerst einen Artikel.</p>` : `
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:12px;align-items:center">
        <select id="shopnew">${rest.map(a => `<option value="${esc(a.name)}">${esc(a.name)} (üblich: ${a.preis} €)</option>`).join('') || '<option value="">Eigener Artikel</option>'}</select>
        <input id="shopcustom" type="text" placeholder="Eigener Artikelname" style="width:220px">
        <button class="primary" id="shopadd">Artikel aufnehmen</button>
      </div>`}
      <h3 style="margin-top:14px">Letzte Woche</h3>
      <div class="msg">Fan-Shop-Gewinn: <b style="color:var(--gold)">${(lw.shop || 0) >= 0 ? '+' : ''}${eur(lw.shop || 0)}</b> wöchentlich — wächst mit Fan-Anhang, Preisen und Ausbau des Fan Shops.</div>
    </div>`;
    el.querySelectorAll('[data-price]').forEach(inp => inp.onchange = () => {
      const a = G.shop[Number(inp.dataset.price)];
      if (!a) return;
      a.preis = Math.max(1, Math.round(Number(inp.value) || 1));
      save(); render();
    });
    el.querySelectorAll('[data-del]').forEach(b => b.onclick = () => {
      G.shop.splice(Number(b.dataset.del), 1);
      save(); render();
    });
    const addBtn = document.getElementById('shopadd');
    if (addBtn) addBtn.onclick = () => {
      if (G.shop.length >= FM.SHOP_MAX) return;
      const custom = document.getElementById('shopcustom').value.trim();
      const name = custom || document.getElementById('shopnew').value;
      if (!name || G.shop.some(x => x.name.toLowerCase() === name.toLowerCase())) { alert('Artikelname fehlt oder existiert bereits.'); return; }
      const preset = FM.SHOP_ARTIKEL.find(a => a.name === name);
      G.shop.push({ name, ek: preset ? preset.ek : 4, preis: preset ? preset.preis : 16 });
      save(); render();
    };
  }

  function tabTransfer(el) {
    const c = G.clubs[G.userClub];
    const markt = G.transfermarkt
      .map(e => ({ e, p: e.clubId != null ? G.squadMap[e.clubId].find(x => x.id === e.pid) : G.freie.find(x => x.id === e.pid) }))
      .filter(x => x.p)
      .sort((a, b) => (b.p.marktwert - a.p.marktwert));
    const imBand = (v, min, max) => (min === '' || v >= min) && (max === '' || v <= max);
    const gesamt = markt.length;
    const gefiltert = markt.filter(({ e, p }) =>
      imBand(FM.ovr(p), transferFilter.stMin === '' ? '' : Number(transferFilter.stMin), transferFilter.stMax === '' ? '' : Number(transferFilter.stMax)) &&
      imBand(e.preis || 0, transferFilter.abMin === '' ? '' : Math.round(Number(transferFilter.abMin) * 1e6), transferFilter.abMax === '' ? '' : Math.round(Number(transferFilter.abMax) * 1e6)));
    el.innerHTML = `<div class="panel"><h2>Transfermarkt</h2>
      <p style="margin-bottom:10px">Transferbudget: <b style="color:var(--gold)">${eur(c.budget)}</b> (max. 30 Mio. €) · Wechselperiode: ganzjährig (Wintertransfer-Stopp ab Spieltag 30)</p>
      <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:10px">
        <b>Filter:</b>
        <label style="display:flex;gap:4px;align-items:center">Stärke <input id="tfstmin" type="number" min="1" max="99" placeholder="ab" value="${transferFilter.stMin}" style="width:64px"> – <input id="tfstmax" type="number" min="1" max="99" placeholder="bis" value="${transferFilter.stMax}" style="width:64px"></label>
        <label style="display:flex;gap:4px;align-items:center">Ablöse <input id="tfabmin" type="number" min="0" step="0.5" placeholder="ab" value="${transferFilter.abMin}" style="width:76px"> – <input id="tfabmax" type="number" min="0" step="0.5" placeholder="bis" value="${transferFilter.abMax}" style="width:76px"> Mio. €</label>
        <button id="tfreset">Zurücksetzen</button>
        <span style="color:var(--muted)">${gefiltert.length} von ${gesamt} Spielern</span>
      </div>
      <div class="tab-wrap"><table>
        <tr><th>Name</th><th>Pos</th><th class="num">Alter</th><th class="num">Stärke</th><th class="num">Potenzial</th><th>Verein</th><th class="num">Ablöse</th><th class="num">Gehalt/Wo</th><th></th></tr>
        ${gefiltert.map(({ e, p }) => {
          const tooYoung = G.spieltag >= 30 && e.clubId != null;
          return `<tr><td><b>${esc(p.name)}</b> ${statusBadge(p)}</td><td>${p.pos}</td><td class="num">${p.alter}</td><td class="num"><b>${FM.ovr(p)}</b></td><td class="num">${Math.round(p.talent)}</td>
            <td>${e.ausland ? esc(e.ausland.verein) + ' <span class="badge">' + esc(e.ausland.liga) + '</span>' : (e.clubId != null ? esc(G.clubs[e.clubId].kurz) : '<span class="badge b-elo">ablösefrei</span>')}</td>
            <td class="num">${e.preis ? eur(e.preis) : '—'}</td><td class="num">${eur(p.gehalt)}</td>
            <td>${tooYoung ? '<i>winter</i>' : `<button class="primary" data-buy="${e.pid}">Kaufen</button>`}</td></tr>`;
        }).join('') || `<tr><td colspan="9"><i>${gesamt ? 'Kein Spieler entspricht dem Filter.' : 'Der Markt ist leer.'}</i></td></tr>`}
      </table></div></div>`;
    el.querySelectorAll('[data-buy]').forEach(b => b.onclick = () => {
      const entry = G.transfermarkt.find(e => e.pid === Number(b.dataset.buy));
      if (!entry) return;
      const r = FM.buyPlayer(G, entry);
      save();
      alert(r.msg);
      render();
    });
    const bindF = id => {
      const inp = document.getElementById(id);
      if (inp) inp.onchange = () => {
        transferFilter = { stMin: document.getElementById('tfstmin').value, stMax: document.getElementById('tfstmax').value, abMin: document.getElementById('tfabmin').value, abMax: document.getElementById('tfabmax').value };
        renderTab();
      };
    };
    ['tfstmin', 'tfstmax', 'tfabmin', 'tfabmax'].forEach(bindF);
    const rf = document.getElementById('tfreset');
    if (rf) rf.onclick = () => { transferFilter = { stMin: '', stMax: '', abMin: '', abMax: '' }; renderTab(); };
  }

  function tabTabelle(el) {
    el.innerHTML = `<div class="panel"><h2>Tabellen</h2>
      <div class="nav" id="lignesel">${['BL', 'BL2', 'L3'].map(l => `<button data-l="${l}" class="${l === tabelleLiga ? 'active' : ''}">${FM.LIGEN[l].name}</button>`).join('')}</div>
      <div id="ligatable"></div></div>`;
    el.querySelectorAll('[data-l]').forEach(b => b.onclick = () => { tabelleLiga = b.dataset.l; renderTab(); });
    const l = tabelleLiga;
    const t = G.tabellen[l] || FM.computeTable(G, l);
    const n = t.length;
    const zone = i => {
      i = i + 1;
      if (l === 'BL') return i <= 4 ? '<span class="badge b-auf">CL</span>' : i <= 6 ? '<span class="badge b-elo">EL</span>' : i === 16 ? '<span class="badge b-relo">RELO</span>' : i >= 17 ? '<span class="badge b-ab">AB</span>' : '';
      if (l === 'BL2') return i <= 2 ? '<span class="badge b-auf">AUF</span>' : i === 3 ? '<span class="badge b-elo">RELO</span>' : i === 16 ? '<span class="badge b-relo">RELO</span>' : i >= 17 ? '<span class="badge b-ab">AB</span>' : '';
      return i <= 2 ? '<span class="badge b-auf">AUF</span>' : i === 3 ? '<span class="badge b-elo">RELO</span>' : i >= n - 2 ? '<span class="badge b-ab">AB</span>' : '';
    };
    document.getElementById('ligatable').innerHTML = `<div class="tab-wrap"><table>
      <tr><th>#</th><th>Verein</th><th class="num">Sp</th><th class="num">S</th><th class="num">U</th><th class="num">N</th><th class="num">Tore</th><th class="num">Diff</th><th class="num">Pkt</th><th></th></tr>
      ${t.map((r, i) => `<tr class="${r.id === G.userClub ? 'hl' : ''}">
        <td class="num">${i + 1}</td><td><b>${esc(G.clubs[r.id].name)}</b></td>
        <td class="num">${r.sp}</td><td class="num">${r.s}</td><td class="num">${r.u}</td><td class="num">${r.n}</td>
        <td class="num">${r.tf}:${r.ta}</td><td class="num">${r.tf - r.ta > 0 ? '+' : ''}${r.tf - r.ta}</td>
        <td class="num"><b>${r.pkt}</b></td><td>${zone(i)}</td></tr>`).join('')}
    </table></div>`;
  }

  function tabSpielplan(el) {
    const l = G.clubs[G.userClub].liga;
    const rows = G.spielplan[l];
    let out = '';
    rows.forEach((md, i) => {
      const mine = md.find(x => x.h === G.userClub || x.a === G.userClub);
      const played = G.ergebnisse[l][i] && G.ergebnisse[l][i].length;
      const res = played ? G.ergebnisse[l][i].find(r => r.h === mine.h && r.a === mine.a) : null;
      const klasse = id => id === G.userClub ? ' style="color:var(--accent);font-weight:700"' : '';
      out += `<div class="resline ${mine.h === G.userClub || mine.a === G.userClub ? 'mine' : ''}" style="justify-content:space-between;border-bottom:1px solid var(--line)">
        <span class="num" style="width:40px;color:var(--muted)">${i + 1}.</span>
        <span style="flex:1"><span${klasse(mine.h)}>${esc(G.clubs[mine.h].name)}</span> — <span${klasse(mine.a)}>${esc(G.clubs[mine.a].name)}</span></span>
        <span class="num" style="width:60px"><b>${res ? res.toreH + ' : ' + res.toreA : played ? 'live' : '–'}</b></span>
      </div>`;
    });
    el.innerHTML = `<div class="panel"><h2>Spielplan ${esc(FM.LIGEN[l].name)}</h2><div class="tab-wrap">${out}</div></div>`;
  }

  function tabPokal(el) {
    const cup = G.cup;
    let out = '';
    cup.rounds.forEach((round, ri) => {
      out += `<h3>${esc(cup.rundennamen[ri] || 'Runde ' + (ri + 1))}</h3>`;
      round.forEach(m => {
        const done = m.gespielt;
        const mine = m.h === G.userClub || m.a === G.userClub;
        out += `<div class="resline ${mine ? 'mine' : ''}"><span>${esc(G.clubs[m.h].kurz)}</span><span class="num"><b>${done ? m.toreH + ' : ' + m.toreA + (m.nachElfmeter ? ' i.E.' : '') : '–'}</b></span><span>${esc(G.clubs[m.a].kurz)}</span></div>`;
      });
    });
    const alive = cup.rounds[cup.rounds.length - 1].some(m => m.h === G.userClub || m.a === G.userClub);
    el.innerHTML = `<div class="panel"><h2>DFB-Pokal ${alive ? '— du bist noch dabei!' : ''}</h2>
      <div class="tab-wrap" style="columns:2;column-gap:24px">${out}</div></div>`;
  }

  function tabStatistik(el) {
    const l = G.clubs[G.userClub].liga;
    const tj = FM.torjaeger(G, l, 15);
    const sq = G.squadMap[G.userClub].slice().sort((a, b) => b.tore - a.tore || b.assists - a.assists);
    const best = G.squadMap[G.userClub].slice().sort((a, b) => FM.ovr(b) - FM.ovr(a)).slice(0, 5);
    const topscorer = G.squadMap[G.userClub].slice().sort((a, b) => b.tore - a.tore).slice(0, 5);
    el.innerHTML = `<div class="grid2">
      <div class="panel"><h2>Torjäger ${esc(FM.LIGEN[l].name)}</h2><table>
        <tr><th>#</th><th>Spieler</th><th>Verein</th><th class="num">Tore</th><th class="num">Vorl.</th></tr>
        ${tj.map((x, i) => `<tr><td class="num">${i + 1}</td><td>${esc(x.p.name)}</td><td>${esc(G.clubs[x.id].kurz)}</td><td class="num"><b>${x.p.tore}</b></td><td class="num">${x.p.assists}</td></tr>`).join('')}
      </table></div>
      <div class="panel"><h2>Deine Zahlen</h2><table>
        <tr><th>Spieler</th><th class="num">Spiele</th><th class="num">Tore</th><th class="num">Vorl.</th><th class="num">Form</th></tr>
        ${sq.slice(0, 15).map(p => `<tr><td>${esc(p.name)}</td><td class="num">${p.spiele}</td><td class="num">${p.tore}</td><td class="num">${p.assists}</td><td class="num">${formBar(p.form)}</td></tr>`).join('')}
      </table></div></div>
      <div class="grid2">
        <div class="panel"><h2>Beste Spieler</h2><table>
          ${best.map(p => `<tr><td>${esc(p.name)}</td><td>${p.pos}</td><td class="num"><b>${FM.ovr(p)}</b></td></tr>`).join('')}
        </table></div>
        <div class="panel"><h2>Interne Torschützen</h2><table>
          ${topscorer.map(p => `<tr><td>${esc(p.name)}</td><td class="num">${p.tore} Tore / ${p.assists} Assists</td></tr>`).join('')}
        </table></div>
      </div>`;
  }

  function tabFinanzen(el) {
    const c = G.clubs[G.userClub];
    const lw = c._letzteWoche || { tv: 0, merch: 0, wages: c.gehaltSumme, staff: 0, infra: FM.infraEffects(c).upkeep, delta: 0 };
    el.innerHTML = `<div class="panel"><h2>Finanzen</h2>
      <div class="finance-kpis">
        <div class="finbox"><div class="l">Vereinskonto</div><div class="v ${c.geld >= 0 ? 'ok' : 'bad'}" style="color:${c.geld >= 0 ? 'var(--gold)' : 'var(--danger)'}">${eur(c.geld)}</div><div class="s">nach letzter Woche ${lw.delta >= 0 ? '+' : ''}${eur(lw.delta)}</div></div>
        <div class="finbox"><div class="l">Transferbudget</div><div class="v">${eur(c.budget)}</div><div class="s">separat vom Konto · max. 30 Mio. €</div></div>
        <div class="finbox"><div class="l">TV-Einnahmen / Woche</div><div class="v">+${eur(Math.round(c.tvEinnahmen / 34))}</div><div class="s">Jahresrate: ${eur(c.tvEinnahmen)}</div></div>
        <div class="finbox"><div class="l">Zuschauer &amp; Merch / Woche</div><div class="v">+${eur(lw.merch)}</div><div class="s">Fans: ${c.fans}/100</div></div>
        <div class="finbox"><div class="l">Gehälter / Woche</div><div class="v">−${eur(lw.wages)}</div><div class="s">${G.squadMap[G.userClub].length} Spieler</div></div>
        <div class="finbox"><div class="l">Staff &amp; Betrieb / Woche</div><div class="v">−${eur(lw.staff)}</div><div class="s">≈ 22 % der Gehälter</div></div>
        <div class="finbox"><div class="l">Anlagen &amp; Büro / Woche</div><div class="v">−${eur(lw.infra)}</div><div class="s">Trainingsplatz, Stadionumfeld, Büro, Fan Shop</div></div>
      </div>
      <h3>Bank</h3>
      <div class="msg">Kontostand: <b style="color:${c.geld >= 0 ? 'var(--gold)' : 'var(--danger)'}">${eur(c.geld)}</b>${c._bank ? ` · letzte Woche: Kredittilgung −${eur(c._bank.zinslast)}, Anlageertrag +${eur(c._bank.anlageErg)}` : ''}</div>
      <div style="display:flex;gap:18px;flex-wrap:wrap;margin-bottom:14px">
        <div class="tab-wrap" style="flex:1;min-width:360px">
          <h4 style="margin:10px 0 4px">Kredit aufnehmen</h4>
          <p style="color:var(--muted);font-size:13px">Zinssatz ${Math.round(FM.BANK_KREDIT_ZINS * 100)} % gesamt · Laufzeit ${FM.BANK_KREDIT_WOCHEN} Spieltage · wöchentliche Rate vom Vereinskonto · max. 3 Kredite gleichzeitig.</p>
          <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:6px">
            <label>Betrag (€): <input id="kreditbetrag" type="number" value="5000000" step="1000000" min="1000000" max="50000000" style="width:170px"></label>
            <button class="primary" id="kreditgo">Kredit aufnehmen</button>
          </div>
          <p id="kreditinfo" style="font-size:13px;margin-bottom:8px"></p>
          ${c.kredite && c.kredite.length ? `<table><tr><th>Restschuld</th><th>Wochenrate</th><th>Restlaufzeit</th></tr>${c.kredite.map(k => `<tr><td>${eur(k.restSchuld)}</td><td>${eur(k.wochenRate)}</td><td>${k.restWochen} Wo.</td></tr>`).join('')}</table>` : '<p style="color:var(--muted);font-size:13px">Keine laufenden Kredite.</p>'}
        </div>
        <div class="tab-wrap" style="flex:1;min-width:360px">
          <h4 style="margin:10px 0 4px">Geldanlage (fest)</h4>
          <p style="color:var(--muted);font-size:13px">Festgeld für feste Laufzeiten — das Geld steht bis zur Fälligkeit nicht zur Verfügung, Zinsen gibt es bei Auszahlung.</p>
          <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:6px">
            <label>Betrag (€): <input id="anlagebetrag" type="number" value="2000000" step="500000" min="100000" style="width:170px"></label>
            <label>Laufzeit: <select id="anlagelaufzeit">${FM.BANK_ANLAGEN.map(a => `<option value="${a.wochen}">${a.wochen} Wochen · ${(a.zins * 100).toLocaleString('de-DE')} %</option>`).join('')}</select></label>
            <button class="primary" id="anlagego">Anlegen</button>
          </div>
          <p id="anlageninfo" style="font-size:13px;margin-bottom:8px"></p>
          ${c.festanlagen && c.festanlagen.length ? `<table><tr><th>Betrag</th><th>Zins</th><th>Auszahlung</th><th>Restlaufzeit</th></tr>${c.festanlagen.map(a => `<tr><td>${eur(a.betrag)}</td><td>${(a.zins * 100).toLocaleString('de-DE')} %</td><td>${eur(Math.round(a.betrag * (1 + a.zins)))}</td><td>${a.restWochen} Wo.</td></tr>`).join('')}</table>` : '<p style="color:var(--muted);font-size:13px">Keine laufenden Anlagen.</p>'}
        </div>
      </div>
      <h3>Wirtschaftstipps</h3>
      <div class="msg">Mehr Fans = mehr Merchandising. Erfolge steigern die Fan-Zahl, Niederlagen senken sie.</div>
      <div class="msg">Gehaltsstruktur im Blick behalten: Übersteigt der Wochenverlust das Konto, greift der Vorstand ein.</div>
    </div>`;
    const kb = document.getElementById('kreditbetrag');
    const kreditInfo = () => {
      const b = Math.max(0, Number(kb.value) || 0);
      const rate = Math.ceil(b * (1 + FM.BANK_KREDIT_ZINS) / FM.BANK_KREDIT_WOCHEN / 1000) * 1000;
      document.getElementById('kreditinfo').textContent = b > 0 ? `Wochenrate: ${eur(rate)} · Gesamtrückzahlung: ${eur(rate * FM.BANK_KREDIT_WOCHEN)} · Zinslast: ${eur(rate * FM.BANK_KREDIT_WOCHEN - b)}` : 'Bitte gültigen Betrag eingeben.';
    };
    kb.oninput = kreditInfo;
    kreditInfo();
    document.getElementById('kreditgo').onclick = () => {
      const r = FM.kreditAufnehmen(G, Number(kb.value));
      if (!r.ok) { alert(r.msg); return; }
      save(); render();
    };
    const ab = document.getElementById('anlagebetrag'), al = document.getElementById('anlagelaufzeit');
    const anlagenInfo = () => {
      const b = Math.max(0, Number(ab.value) || 0);
      const a = FM.BANK_ANLAGEN.find(x => x.wochen === Number(al.value));
      document.getElementById('anlageninfo').textContent = b > 0 ? `Auszahlung bei Fälligkeit: ${eur(Math.round(b * (1 + a.zins)))} · Zinsertrag: ${eur(Math.round(b * a.zins))}` : 'Bitte gültigen Betrag eingeben.';
    };
    ab.oninput = anlagenInfo;
    al.onchange = anlagenInfo;
    anlagenInfo();
    document.getElementById('anlagego').onclick = () => {
      const r = FM.festAnlegen(G, Number(ab.value), Number(al.value));
      if (!r.ok) { alert(r.msg); return; }
      save(); render();
    };
  }

  /* ---------------- Saisonende ---------------- */
  function renderSaisonEnde() {
    const meister = G.meister || {};
    const relo = G.relegation || [];
    app.innerHTML = `
      <div class="panel"><h1>Saison ${G.saison} beendet 🏁</h1></div>
      <div class="grid3">
        ${['BL', 'BL2', 'L3'].map(l => `<div class="panel"><h2>${esc(FM.LIGEN[l].name)}</h2>
          <table>${(G.tabellen[l] || []).slice(0, 5).map((r, i) => `<tr class="${r.id === G.userClub ? 'hl' : ''}"><td class="num">${i + 1}.</td><td>${esc(G.clubs[r.id].name)}</td><td class="num"><b>${r.pkt}</b></td></tr>`).join('')}</table>
        </div>`).join('')}
      </div>
      <div class="panel"><h2>Meister</h2><p>🥇 ${esc((G.tabellen.BL && G.clubs[G.tabellen.BL[0].id].name) || '')} · 🥈 ${esc((G.tabellen.BL2 && G.clubs[G.tabellen.BL2[0].id].name) || '')} · 🥉 ${esc((G.tabellen.L3 && G.clubs[G.tabellen.L3[0].id].name) || '')}</p></div>
      <div class="panel"><h2>Relegation</h2>
        ${relo.length ? relo.map(r => `<div class="msg">${esc(r.beschr)}: ${esc(r.gegner[0])} vs ${esc(r.gegner[1])} — Hinspiel ${r.hin.toreH}:${r.hin.toreA}, Rückspiel ${r.rueck.toreH}:${r.rueck.toreA} → <b>${esc(r.siegerName)} setzt sich durch</b></div>`).join('') : '<i>Die Relegationsspiele werden beim Saisonabschluss ausgetragen.</i>'}
      </div>
      <div class="panel" style="text-align:center">
        <button class="primary" id="nextseason" style="font-size:16px;padding:12px 28px">Nächste Saison starten →</button>
      </div>`;
    document.getElementById('nextseason').onclick = () => {
      FM.endSeason(G);
      save();
      render();
      const relo = G.relegation || [];
      let html = `<div class="modal-bg"><div class="modal"><h2>Saisonabschluss ${G.saison - 1}</h2>`;
      html += `<p style="margin-bottom:10px">Meister: 🥇 <b>${esc(G.meister.BL)}</b> · 🥈 <b>${esc(G.meister.BL2)}</b> · 🥉 <b>${esc(G.meister.L3)}</b></p>`;
      relo.forEach(r => {
        html += `<div class="msg">${esc(r.beschr)}: ${esc(r.gegner[0])} vs ${esc(r.gegner[1])} (${r.hin.toreH}:${r.hin.toreA} / ${r.rueck.toreH}:${r.rueck.toreA}) → <b>${esc(r.siegerName)}</b></div>`;
      });
      html += `<p style="margin-top:10px;color:var(--muted)">Neue Saison ${G.saison} gestartet. Auf-/Absteiger siehe Tabellen.</p>
        <div style="text-align:right;margin-top:12px"><button class="primary" onclick="this.closest('.modal-bg').remove()">Weiter</button></div></div></div>`;
      app.insertAdjacentHTML('beforeend', html);
    };
  }

  function renderEntlassen() {
    app.innerHTML = `<div class="start-hero">
      <h1>🚪 Du wurdest entlassen</h1>
      <p>Der Vorstand von ${esc(G.clubs[G.userClub].name)} hat das Vertrauen verloren.<br>Erreichtes: Saison ${G.saison}, ${G.historie.length + 1} Saisons als Trainer.</p>
      <button class="primary" id="restart">Neue Karriere starten</button></div>`;
    document.getElementById('restart').onclick = () => { localStorage.removeItem('fm2026_save'); G = null; renderStart(); };
  }

  render();
})();
