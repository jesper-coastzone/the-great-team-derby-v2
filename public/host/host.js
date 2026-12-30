/* host.js — game master-konsol: præsentationsstyring, godkendelser, teams, races, debug. */
(function () {
  const { el, clear, sd, money, toast, check } = TG;
  const root = document.getElementById('root');
  let S = null; const ORIGIN = location.origin;
  // Multi-spil: hvilken spilkode konsollen viser lige nu, og om vi er i opret-flowet.
  const ui = { creating: false, expectCode: TG.load('tg_host_code') || null };

  // (Re)bootstrap ved hver forbindelse: log ind med gemt kodeord, gen-join spillet.
  function bootstrap() {
    const pw = TG.load('tg_host_pw');
    if (!pw) { if (!S) loginForm(); return; }
    TG.emit('host:login', { password: pw }).then((r) => {
      if (!r.ok) { TG.del('tg_host_pw'); loginForm(); return; }
      if (S) { // genforbindelse midt i et spil — gen-join lydløst
        const code = TG.load('tg_host_code');
        if (code) TG.emit('join', { role: 'host', code });
        return;
      }
      chooseGame(); // v3.2: frisk sideindlæsning — fortsæt eksisterende spil eller opret nyt
    });
  }
  TG.socket.on('connect', bootstrap);
  if (TG.socket.connected) bootstrap();

  TG.onState((st) => {
    if (ui.creating) return; // opret-formularen er åben — ignorér state-pushes
    if (ui.expectCode && st.code !== ui.expectCode) return; // state fra et andet spil
    S = st; render();
  });

  function loginForm() {
    clear(root);
    const wrap = el('div', { style: 'max-width:420px;margin:12vh auto;padding:20px' });
    const card = el('div.card');
    card.appendChild(el('div', { style: 'width:48px;height:48px;margin-bottom:10px', html: TG.motif.compass('#B8A993') }));
    card.appendChild(el('div.eyebrow', { text: 'Host · login' }));
    card.appendChild(el('h1', { text: 'The Great Team Derby', style: 'font-size:30px;margin:6px 0 16px' }));
    const inp = el('input', { type: 'password', placeholder: 'Kodeord', style: 'font-size:18px' });
    const btn = el('button.btn.gold.block.lg', { text: 'Log ind', style: 'margin-top:10px' });
    const go = () => TG.emit('host:login', { password: inp.value }).then((r) => { if (!r.ok) return check(r); TG.save('tg_host_pw', inp.value); chooseGame(); });
    btn.addEventListener('click', go);
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
    card.appendChild(el('label.field', {}, [inp])); card.appendChild(btn);
    wrap.appendChild(card); root.appendChild(wrap);
  }

  // ---------- VÆLG SPIL (v3.2) ----------
  // Fortsæt et eksisterende spil (fx oprettet dagen før, eller fra en maskine der løb tør for strøm) — eller opret et nyt.
  function chooseGame() {
    TG.emit('host:listGames').then((r) => {
      if (!r.ok) return check(r);
      const games = r.games || [];
      if (!games.length) { createForm(); return; }
      clear(root);
      const wrap = el('div', { style: 'max-width:640px;margin:6vh auto;padding:20px' });
      const card = el('div.card');
      card.appendChild(el('div.eyebrow', { text: 'Host · vælg spil' }));
      card.appendChild(el('h1', { text: 'Fortsæt et spil — eller opret et nyt', style: 'font-size:26px;margin:6px 0 16px' }));
      const nyBtn = el('button.btn.gold.block.lg', { text: '➕ Opret nyt spil' });
      nyBtn.addEventListener('click', () => createForm());
      card.appendChild(nyBtn);
      card.appendChild(el('p.muted', { style: 'margin:16px 0 8px;font-size:13px', text: 'Eksisterende spil (nyeste først) — alt er intakt, når du fortsætter:' }));
      const saved = TG.load('tg_host_code');
      games.forEach((g) => {
        const row = el('button', { style: 'display:flex;align-items:center;gap:12px;width:100%;text-align:left;background:#fff;border:2px solid ' + (g.code === saved ? 'var(--gold)' : 'var(--line)') + ';border-radius:12px;padding:10px 14px;margin-bottom:8px;cursor:pointer;font:inherit' });
        const d = new Date(g.createdAt);
        const dato = d.toLocaleDateString('da-DK', { day: 'numeric', month: 'short' }) + ' kl. ' + d.toLocaleTimeString('da-DK', { hour: '2-digit', minute: '2-digit' });
        const info = el('span', { style: 'flex:1;min-width:0' });
        info.appendChild(el('b', { text: g.eventName + ' · ' + g.code + (g.code === saved ? ' — senest brugt på denne maskine' : ''), style: 'display:block;color:var(--navy)' }));
        info.appendChild(el('span', { style: 'font-size:12px;color:#5b6b7d', text: 'Oprettet ' + dato + ' · ' + g.teamsJoined + '/' + g.numTeams + ' stalde · ' + (g.lang || 'da').toUpperCase() + (g.slideTitle ? ' · ' + g.slideTitle : '') }));
        row.appendChild(info);
        row.appendChild(el('span.chip.gold', { text: 'Fortsæt →' }));
        row.addEventListener('click', () => {
          ui.expectCode = g.code; ui.creating = false;
          TG.emit('join', { role: 'host', code: g.code }).then((j) => {
            if (!j.ok) return check(j);
            TG.save('tg_host_code', g.code);
          });
        });
        card.appendChild(row);
      });
      wrap.appendChild(card); root.appendChild(wrap);
    });
  }

  // ---------- CREATE ----------
  function createForm() {
    clear(root);
    const wrap = el('div', { style: 'max-width:640px;margin:6vh auto;padding:20px' });
    const card = el('div.card');
    card.appendChild(el('div.eyebrow', { text: 'Host · nyt spil' }));
    card.appendChild(el('h1', { text: 'Opret The Great Team Derby', style: 'margin:6px 0 18px' }));
    const f = {};
    const txt = (lbl, key, val, type) => { const i = el('input', { type: type || 'text', value: val }); f[key] = i; return el('label.field', {}, [el('span.lbl', { text: lbl }), i]); };
    card.appendChild(txt('Event / kundenavn', 'eventName', 'The Great Team Derby'));
    const PROG = {
      da: 'Velkomst\nIntroduktion\nSkab jeres stald\nPre-season\nSæson 1: Træning · Paddock · Løb\nSæson 2: Træning · Paddock · Løb\nSæson 3: Træning · Paddock · FINALEN\nVindercirklen & diplomer',
      en: "Welcome\nIntroduction\nCreate your stable\nPre-season\nSeason 1: Training · Paddock · Race\nSeason 2: Training · Paddock · Race\nSeason 3: Training · Paddock · THE FINAL\nWinner's Circle & diplomas",
    };
    const prog = el('textarea', { rows: '8' }); prog.value = PROG.da; f.program = prog;
    card.appendChild(el('label.field', {}, [el('span.lbl', { text: 'Program (én linje pr. punkt)' }), prog]));
    const row = el('div.grid', { style: 'grid-template-columns:1fr 1fr' });
    row.appendChild(txt('Antal hold', 'numTeams', '6', 'number'));
    // v3: format bestemmer antal sæsoner (2t = 3 sæsoner · 3t = 4 sæsoner + forandringskort)
    const fmtSel = el('select'); [['2t', '2 timer (3 sæsoner)'], ['3t', '3 timer (4 sæsoner + forandringskort)']].forEach(([v, l]) => { const o = el('option', { text: l }); o.value = v; fmtSel.appendChild(o); }); f.format = fmtSel;
    row.appendChild(el('label.field', {}, [el('span.lbl', { text: 'Format' }), fmtSel]));
    const langSel = el('select'); [['da', 'Dansk'], ['en', 'English']].forEach(([v, l]) => { const o = el('option', { text: l }); o.value = v; langSel.appendChild(o); }); f.lang = langSel;
    // Skift standardprogram med sproget (kun hvis feltet ikke er redigeret manuelt)
    langSel.addEventListener('change', () => { if (prog.value === PROG.da || prog.value === PROG.en) prog.value = PROG[langSel.value]; });
    row.appendChild(el('label.field', {}, [el('span.lbl', { text: 'Sprog (deltagere)' }), langSel]));
    // v3.4: digital eller fysisk spilleplade — fysisk = banen vises IKKE på storskærmen (kun kommentator)
    const boardSel = el('select'); [['digital', 'Digital (banen på storskærmen)'], ['fysisk', 'Fysisk plade (kun kommentator på skærmen)']].forEach(([v, l]) => { const o = el('option', { text: l }); o.value = v; boardSel.appendChild(o); }); f.board = boardSel;
    row.appendChild(el('label.field', {}, [el('span.lbl', { text: 'Spilleplade' }), boardSel]));
    // v3.9: juletema — The Great Christmas Derby (kun kosmetik; klassisk er default)
    const themeSel = el('select'); [['classic', 'Klassisk'], ['jul', '🎄 Jul (The Great Christmas Derby)']].forEach(([v, l]) => { const o = el('option', { text: l }); o.value = v; themeSel.appendChild(o); }); f.theme = themeSel;
    row.appendChild(el('label.field', {}, [el('span.lbl', { text: 'Tema' }), themeSel]));
    row.appendChild(txt('Rundelængde (min)', 'roundMin', '20', 'number'));
    // v3.10: interval-rul — sekunder pr. slag-runde (alle stalde slår slag N i samme vindue)
    row.appendChild(txt('Sek. pr. slag-runde i løb', 'rollInterval', '20', 'number'));
    row.appendChild(txt('Antal bots (0-3)', 'numBots', '0', 'number'));
    card.appendChild(row);
    const btn = el('button.btn.gold.block.lg', { text: 'Opret spil' });
    btn.addEventListener('click', () => {
      const settings = {
        eventName: f.eventName.value, programItems: prog.value.split('\n').map((s) => s.trim()).filter(Boolean),
        numTeams: Number(f.numTeams.value),
        format: f.format.value, lang: f.lang.value,
        roundLengthSeconds: Number(f.roundMin.value) * 60,
        numBots: Number(f.numBots.value) || 0,
        physicalBoard: f.board.value === 'fysisk',
        theme: f.theme.value,
        rollIntervalSeconds: Number(f.rollInterval.value) || 20,
      };
      TG.emit('host:createGame', settings).then((r) => {
        if (r.ok) { TG.save('tg_host_code', r.code); ui.expectCode = r.code; ui.creating = false; toast('Spil oprettet: ' + r.code, 'ok'); }
        else check(r);
      });
    });
    card.appendChild(btn);
    // Kom man hertil fra et aktivt spil, kan man fortryde og gå tilbage.
    if (ui.creating && S) {
      const back = el('button.btn.ghost.block', { text: '← Tilbage til ' + (ui.expectCode || 'aktivt spil'), style: 'margin-top:8px' });
      back.addEventListener('click', () => { ui.creating = false; render(); });
      card.appendChild(back);
    } else {
      // v3.2: kom man fra vælg spil-skærmen, kan man gå tilbage og fortsætte et eksisterende
      const back = el('button.btn.ghost.block', { text: '← Fortsæt et eksisterende spil i stedet', style: 'margin-top:8px' });
      back.addEventListener('click', () => chooseGame());
      card.appendChild(back);
    }
    wrap.appendChild(card);
    root.appendChild(wrap);
  }

  // ---------- CONSOLE ----------
  function render() {
    if (!S) return;
    const sy = window.scrollY; // v3.10: bevar scroll — konsollen hoppede en linje op ved hvert state-push
    clear(root);
    root.appendChild(hostbar());
    // v3.21 (R2): live miniature af storskærmen — hosten kan altid se, hvad salen ser
    if (window.__scrPrev && S && S.code) {
      const pw = el('div', { style: 'margin:8px 0;border:2px solid var(--navy);border-radius:12px;overflow:hidden;background:#000' });
      pw.appendChild(el('iframe', { src: `${ORIGIN}/screen?code=${S.code}`, style: 'width:100%;height:320px;border:0;pointer-events:none', tabindex: '-1', title: 'Storskærms-preview' }));
      root.appendChild(pw);
    }
    root.appendChild(tabbar()); // v3.15: to faner — Afvikling / Opsætning & ekstra
    const wrap = el('div.wrap');
    wrap.appendChild(leftCol());
    wrap.appendChild(rightCol());
    root.appendChild(wrap);
    if (window.__openTeamId) root.appendChild(teamCard()); // v3.15: staldkortet overlever re-renders
    if (sy) window.scrollTo(0, sy);
  }

  // v3.15: fanebar — slide-styringen (leftCol) er altid synlig; kun højre kolonne filtreres.
  // Fanen gemmes i window.__hostTab (samme mønster som __rankOpen — overlever state-pushes).
  function tabbar() {
    const bar = el('div', { style: 'display:flex;gap:8px;margin:10px 0 2px' });
    const pend = (S.pendingApprovals || []).length;
    [['run', '🏇 Afvikling' + (pend ? ` · 🔔 ${pend}` : '')], ['setup', '⚙️ Opsætning & ekstra']].forEach(([id, label]) => {
      const active = (window.__hostTab || 'run') === id;
      const b = el('button.btn.sm' + (active ? '.gold' : '.ghost'), { text: label });
      if (!active) b.addEventListener('click', () => { window.__hostTab = id; render(); });
      bar.appendChild(b);
    });
    return bar;
  }

  // v3.15: KL-staldkortet — ét sted at redde et fanget hold (godkend, nulstil, afbryd dyst, giv DD)
  function teamCard() {
    const t = S.teams.find((x) => x.id === window.__openTeamId);
    if (!t) { window.__openTeamId = null; return el('div'); }
    const ht = (S.hostTeams || []).find((x) => x.id === t.id) || { cooldowns: {}, taskStatus: {} };
    const labelFor = (id) => { const ex = ((S.auction || {}).exercises || []).find((e) => e.id === id); return ex ? ex.name : ({ tip13: "Tip en 13'er", tidslinje: 'Tidslinjen', dyst: 'Dysten', mindpuzzle: 'Træningsbanen' })[id] || taskLabel(id); };
    const ov = el('div', { style: 'position:fixed;inset:0;background:rgba(3,15,25,.45);z-index:60;display:flex;align-items:flex-start;justify-content:center;padding:4vh 2vw;overflow:auto' });
    ov.addEventListener('click', (e) => { if (e.target === ov) { window.__openTeamId = null; render(); } });
    const card = el('div.card', { style: 'max-width:640px;width:100%;max-height:88vh;overflow:auto' });

    const head = el('div.row.between');
    head.appendChild(el('div', { style: 'display:flex;gap:10px;align-items:center' }, [
      el('div.badge', { style: `background:${t.color.hex};width:30px;height:30px;font-size:15px`, text: String(t.teamNumber) }),
      el('div', {}, [el('b', { text: t.stableName, style: 'font-size:17px' }), el('div.mini', { text: `${t.connected ? '🟢 online' : '🔴 offline'} · ${money(t.cash)} kontant · ${Math.round(t.racePoints || 0)} løbspoint${t.derbyLicense ? ' · 🎫 licens' : ''}` })]),
    ]));
    const close = el('button.btn.sm.ghost', { text: '✕ Luk' });
    close.addEventListener('click', () => { window.__openTeamId = null; render(); });
    head.appendChild(close);
    card.appendChild(head);

    // 1) Ventende godkendelser for netop denne stald (samme kontroller som Godkendelser-panelet)
    const myPend = (S.pendingApprovals || []).filter((p) => p.teamId === t.id);
    if (myPend.length) {
      card.appendChild(el('h3', { text: '🔒 Venter på jeres godkendelse', style: 'margin-top:12px' }));
      myPend.forEach((p) => {
        const box = el('div.approve');
        box.appendChild(el('div', {}, [el('b', { text: p.meta.exerciseName || labelFor(p.taskId) })]));
        if (p.kind === 'auction-performance') {
          const sel = el('select', { style: 'margin:6px 0' });
          ['pass', 'bronze', 'silver', 'gold'].forEach((l) => sel.appendChild(el('option', { value: l, text: l })));
          const ap = el('button.btn.sm.turf', { text: 'Godkend resultat' });
          ap.addEventListener('click', () => TG.emit('host:approve', { teamId: t.id, taskId: p.taskId, approve: true, extra: { level: sel.value } }).then(check));
          box.appendChild(el('div.row', {}, [sel, ap]));
        } else if (p.taskId === 'puzzle') {
          const sel = el('select', { style: 'margin:6px 0' });
          [['25', '25 %'], ['50', '50 %'], ['75', '75 %'], ['100', '100 %']].forEach(([v, l]) => { const o = el('option', { value: v, text: l }); if (v === '100') o.selected = true; sel.appendChild(o); });
          const ap = el('button.btn.sm.turf', { text: 'Godkend %' });
          ap.addEventListener('click', () => TG.emit('host:approve', { teamId: t.id, taskId: p.taskId, approve: true, extra: { percent: Number(sel.value) } }).then(check));
          box.appendChild(el('div.row', {}, [sel, ap]));
        } else {
          const ap = el('button.btn.sm.turf', { text: 'Godkend' });
          ap.addEventListener('click', () => TG.emit('host:approve', { teamId: t.id, taskId: p.taskId, approve: true }).then(check));
          box.appendChild(el('div.row', { style: 'margin-top:6px' }, [ap]));
        }
        card.appendChild(box);
      });
    }

    // 2) Aktive ventetider (cooldowns) — det hyppigste "fanget"-scenarie
    const now0 = Date.now();
    const cds = Object.entries(ht.cooldowns || {}).filter(([, until]) => until > now0);
    if (cds.length) {
      card.appendChild(el('h3', { text: '⏳ Ventetider', style: 'margin-top:12px' }));
      cds.forEach(([taskId, until]) => {
        const secs = Math.ceil((until - now0) / 1000);
        const row = el('div.row', { style: 'gap:8px;align-items:center;margin:4px 0' });
        row.appendChild(el('span', { style: 'flex:1', text: `${labelFor(taskId)} — ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')} tilbage` }));
        const b = el('button.btn.sm.gold', { text: 'Nulstil' });
        b.addEventListener('click', () => TG.emit('host:clearCooldown', { teamId: t.id, taskId }).then(check));
        row.appendChild(b);
        card.appendChild(row);
      });
    }

    // 3) Hængende dyst — kan blokere holdet helt
    (S.hostDuels || []).filter((d) => [d.fromTeamId, d.toTeamId].includes(t.id)).forEach((d) => {
      const row = el('div.row', { style: 'gap:8px;align-items:center;margin:8px 0' });
      row.appendChild(el('span', { style: 'flex:1', text: `⚔️ ${d.status === 'pending' ? 'Ubesvaret' : 'Igangværende'} dyst: ${d.fromStable} mod ${d.toStable}` }));
      const b = el('button.btn.sm.ghost', { text: 'Afbryd dysten (ingen taber penge)' });
      b.addEventListener('click', () => { if (confirm('Afbryd dysten? Begge stalde kan straks starte en ny.')) TG.emit('host:cancelDuel', { duelId: d.id }).then(check); });
      row.appendChild(b);
      card.appendChild(row);
    });

    // 4) Seneste svar & resultater
    card.appendChild(el('h3', { text: '📋 Seneste svar & resultater', style: 'margin-top:12px' }));
    const results = Object.entries(ht.taskStatus || {}).filter(([, s]) => s.lastResult).sort((a, b) => b[1].lastResult.at - a[1].lastResult.at).slice(0, 6);
    if (!results.length) card.appendChild(el('p.mini', { text: 'Ingen registrerede resultater endnu.' }));
    results.forEach(([taskId, s]) => {
      const d = new Date(s.lastResult.at);
      card.appendChild(el('div.mini', { style: 'margin:3px 0', text: `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')} · ${labelFor(taskId)}: ${s.lastResult.text}` }));
    });

    // 5) Manuel godkendelse (kreative + puslespil) — og NULSTIL en godkendelse (v3.21, R2)
    card.appendChild(el('h3', { text: '✅ Godkend / nulstil', style: 'margin-top:12px' }));
    [['horseStyling', 'Pynt hest (foto)'], ['stableSign', 'Staldskilt (foto)']].forEach(([id, label]) => {
      const st = (ht.taskStatus || {})[id] || {};
      const row = el('div.row', { style: 'gap:8px;align-items:center;margin:4px 0' });
      row.appendChild(el('span', { style: 'flex:1', text: `${st.completed ? '✅' : '⬜'} ${label}` }));
      if (!st.completed) {
        const b = el('button.btn.sm.turf', { text: 'Markér godkendt' });
        b.addEventListener('click', () => TG.emit('host:approve', { teamId: t.id, taskId: id, approve: true }).then(check));
        row.appendChild(b);
      } else {
        const r = el('button.btn.sm.ghost', { text: '↺ Nulstil' });
        r.addEventListener('click', () => { if (confirm(label + ': nulstil godkendelsen? (Udbetalte DD justeres med "Giv Derby Dollars".)')) TG.emit('host:resetTask', { teamId: t.id, taskId: id }).then(check); });
        row.appendChild(r);
      }
      card.appendChild(row);
    });
    const pz = (ht.taskStatus || {}).puzzle || {};
    const pzRow = el('div.row', { style: 'gap:8px;align-items:center;margin:4px 0' });
    pzRow.appendChild(el('span', { style: 'flex:1', text: `${pz.completed ? '✅' : '⬜'} Puslespil` }));
    if (pz.completed) {
      const r0 = el('button.btn.sm.ghost', { text: '↺ Nulstil' });
      r0.addEventListener('click', () => { if (confirm('Puslespil: nulstil godkendelsen? (Udbetalte DD justeres med "Giv Derby Dollars".)')) TG.emit('host:resetTask', { teamId: t.id, taskId: 'puzzle' }).then(check); });
      pzRow.appendChild(r0);
    }
    if (!pz.completed) {
      const sel = el('select');
      [['25', '25 %'], ['50', '50 %'], ['75', '75 %'], ['100', '100 %']].forEach(([v, l]) => { const o = el('option', { value: v, text: l }); if (v === '100') o.selected = true; sel.appendChild(o); });
      const b = el('button.btn.sm.turf', { text: 'Godkend %' });
      b.addEventListener('click', () => TG.emit('host:approve', { teamId: t.id, taskId: 'puzzle', approve: true, extra: { percent: Number(sel.value) } }).then(check));
      pzRow.appendChild(sel); pzRow.appendChild(b);
    }
    card.appendChild(pzRow);

    // 6) Giv Derby Dollars — med grund, så loggen og holdets tablet forklarer sig selv
    card.appendChild(el('h3', { text: '💰 Giv Derby Dollars', style: 'margin-top:12px' }));
    const reason = el('select', { style: 'margin:4px 0' });
    ['Teknisk uheld', 'Bonus fra løbsledelsen', 'Rettelse'].forEach((r) => reason.appendChild(el('option', { value: r, text: r })));
    card.appendChild(reason);
    const quick = el('div.row', { style: 'gap:8px;flex-wrap:wrap' });
    [500, 1000, 2000].forEach((a) => {
      const b = el('button.btn.sm.gold', { text: '+' + a });
      b.addEventListener('click', () => TG.emit('host:addMoney', { teamId: t.id, amount: a, reason: reason.value }).then(check));
      quick.appendChild(b);
    });
    const inp = el('input', { type: 'number', placeholder: '± beløb', style: 'width:100px' });
    const give2 = el('button.btn.sm.turf', { text: 'Giv' });
    give2.addEventListener('click', () => { const a = Math.round(Number(inp.value) || 0); if (a) TG.emit('host:addMoney', { teamId: t.id, amount: a, reason: reason.value }).then((r) => { if (r.ok) inp.value = ''; check(r); }); });
    quick.appendChild(inp); quick.appendChild(give2);
    card.appendChild(quick);

    // 7) Diskret: ret navn/tal + skjul stald
    const foot = el('div.row', { style: 'gap:8px;margin-top:14px' });
    const nm = el('button.btn.sm.ghost', { text: '✎ Ret navn/beløb/point' });
    nm.addEventListener('click', () => editTeam(t));
    const hd = el('button.btn.sm.ghost', { text: '⏸ Skjul stald' });
    hd.addEventListener('click', () => { if (confirm(`Skjul ${t.stableName}? Stalden udgår af løb, odds og stillinger — kan vises igen.`)) { window.__openTeamId = null; TG.emit('host:benchTeam', { teamId: t.id }).then(check); } });
    foot.appendChild(nm); foot.appendChild(hd);
    card.appendChild(foot);

    ov.appendChild(card);
    return ov;
  }

  function hostbar() {
    const b = el('div.hostbar');
    b.appendChild(el('div', { style: 'width:34px;height:34px', html: TG.motif.compass('#B8A993') }));
    b.appendChild(el('div', {}, [el('div', { style: 'font-size:11px;letter-spacing:2px;opacity:.7', text: 'SPILKODE' }), el('div.code', { text: S.code })]));
    // v3.14: skærm-linket er en knap, der åbner storskærmen i et nyt vindue (Betina 9/12)
    // v3.21 (R2): + live preview af storskærmen direkte i konsollen
    const pv = el('button', { text: window.__scrPrev ? '👁 Skjul preview' : '👁 Skærm-preview', style: 'background:var(--gold);color:#1c1c1c;padding:6px 12px;border-radius:8px;border:none;font-weight:700;margin-right:10px;cursor:pointer;font:inherit' });
    pv.addEventListener('click', () => { window.__scrPrev = !window.__scrPrev; render(); });
    const urls = el('div.urls', {}, [
      pv,
      el('a', { href: `${ORIGIN}/screen?code=${S.code}`, target: '_blank', rel: 'noopener', text: `🖥 Åbn storskærmen (${S.code})`, style: 'display:inline-block;background:var(--navy);color:#fff;padding:6px 12px;border-radius:8px;text-decoration:none;font-weight:700;margin-right:10px' }),
      el('span', { text: `Tablet: ${ORIGIN}/team` }),
    ]);
    b.appendChild(urls);
    return b;
  }

  function leftCol() {
    const col = el('div.col');
    // Præsentationsstyring
    const pres = el('div.card.sec');
    const sb = el('div.slidebar');
    const prev = el('button.btn.ghost', { text: '‹ Forrige' }); prev.addEventListener('click', () => TG.emit('host:prev'));
    const next = el('button.btn.lg', { text: 'Næste ›' }); next.addEventListener('click', () => TG.emit('host:next'));
    sb.appendChild(prev);
    sb.appendChild(el('div.now', {}, [el('div.mini', { text: `Slide ${S.slide.index + 1}/${S.slide.total} · ${S.phase}` }), el('div.t', { text: S.slide.title })]));
    sb.appendChild(next);
    pres.appendChild(sb);
    if (S.slide.hostHint) pres.appendChild(el('p.mini', { style: 'margin-top:6px', text: '💡 ' + S.slide.hostHint }));
    // deck jump
    const deck = el('div.deck-list', { style: 'margin-top:10px' });
    (S.deck || []).forEach((d) => { const item = el('div.d' + (d.index === S.slide.index ? '.active' : ''), {}, [el('span.mini', { text: (d.index + 1) + '.' }), el('span', { text: d.title })]); item.addEventListener('click', () => TG.emit('host:goto', { index: d.index })); deck.appendChild(item); });
    pres.appendChild(deck);
    // v3.14: listen følger med — den aktive slide holdes synlig uden at scrolle selv
    setTimeout(() => { const a = deck.querySelector('.d.active'); if (a) a.scrollIntoView({ block: 'nearest' }); }, 0);
    col.appendChild(pres);

    // Fase-specifikke handlinger
    col.appendChild(phaseActions());
    // v3.18: Vindercirklens klik-kåring — afslør 3., 2. og 1. pladsen ét klik ad gangen
    if (S.slide && S.slide.kind === 'winners-circle') {
      const pc = el('div.card.sec');
      pc.appendChild(el('h3', { text: '🏆 Podie-kåring' }));
      pc.appendChild(el('p.mini', { text: 'Afslør placeringerne på storskærmen én ad gangen — byg spændingen op.' }));
      const pr = S.podiumReveal || 0;
      const row = el('div.row.wrap', { style: 'gap:8px' });
      [[1, '🥉 Afslør 3. pladsen'], [2, '🥈 Afslør 2. pladsen'], [3, '🥇 Afslør VINDEREN']].forEach(([step, label]) => {
        const done = pr >= step;
        const b = el('button.btn.sm' + (done ? '.ghost' : '.gold'), { text: done ? label.replace('Afslør', '✓') : label });
        if (!done && pr === step - 1) b.addEventListener('click', () => TG.emit('host:podiumReveal', { step }).then(check));
        else b.disabled = true;
        row.appendChild(b);
      });
      const rst = el('button.btn.sm.ghost', { text: '↺ Nulstil' });
      rst.addEventListener('click', () => TG.emit('host:podiumReveal', { step: 0 }).then(check));
      row.appendChild(rst);
      pc.appendChild(row);
      col.appendChild(pc);
    }
    return col;
  }

  function phaseActions() {
    const c = el('div.card.sec');
    c.appendChild(el('h3', { text: 'Handlinger for denne fase' }));
    const box = el('div.col');
    const kind = S.slide.kind; const phase = S.phase;
    const btn = (label, ev, payload, cls) => { const b = el('button.btn' + (cls || ''), { text: label }); b.addEventListener('click', () => TG.emit(ev, payload).then(check)); return b; };

    // v3.5: kåringen har sin egen slide MELLEM sidste træning og finalens Paddock.
    // Panelet vises dér — og som rød advarsel i finalens Paddock, hvis den blev glemt.
    const finalPaddock = (phase === 'paddock' || phase === 'paddock-intro') && S.currentRound === S.totalRounds;
    if ((phase === 'creative-podium' || finalPaddock) && !S.creativePodiumDone) {
      const pod = el('div.card', { style: 'border:2px solid var(--gold);padding:10px;margin-bottom:10px' });
      if (finalPaddock) pod.appendChild(el('div', { style: 'background:#8a1f1f;color:#fff;font-weight:800;padding:6px 10px;border-radius:8px;margin-bottom:8px', text: '⚠️ Kåringen er IKKE uddelt endnu — gør det NU, så staldene kan bruge pengene i denne Paddock!' }));
      pod.appendChild(el('b', { text: '🎨 Kreativ kåring — top 3 (5/3/2 løbspoint + 3.000/2.000/1.200 DD)' }));
      pod.appendChild(el('p.mini', { text: 'Pynt hest + staldskilt. Uddel FØR finalens Paddock, så pengene kan bruges — kan kun gøres én gang.' }));
      const sels = [1, 2, 3].map((i) => {
        const sel = el('select', { style: 'margin:4px 6px 4px 0' });
        sel.appendChild(el('option', { value: '', text: i + '. plads — vælg stald' }));
        (S.teams || []).filter((t) => t.joined).forEach((t) => sel.appendChild(el('option', { value: t.id, text: t.teamNumber + ' · ' + t.stableName })));
        pod.appendChild(sel); return sel;
      });
      const go = el('button.btn.sm.gold', { text: 'Uddel kåringen' });
      go.addEventListener('click', () => {
        const ids = sels.map((x) => x.value).filter(Boolean);
        if (!ids.length) return toast('Vælg mindst 1. pladsen', 'err');
        if (!confirm('Uddel kåringen (5/3/2 løbspoint + 3.000/2.000/1.200 DD)? Kan kun gøres én gang.')) return;
        TG.emit('host:creativePodium', { teamIds: sels.map((x) => x.value) }).then(check);
      });
      pod.appendChild(go);
      box.appendChild(pod);
    }
    if (phase === 'warmup') {
      // Automatisk warm-up: scriptet løb der ender uafgjort — ingen præmier
      box.appendChild(btn('▶ Afspil warm-up løb (automatisk)', 'host:autoWarmup', {}, '.gold'));
      box.appendChild(btn(S.warmupPaid ? '✓ Startkapital udbetalt' : 'Udbetal startkapital til alle', 'host:payWarmup', {}, '.gold'));
      box.appendChild(raceControls());
    } else if (phase === 'auction') {
      const a = S.auction;
      const row = el('div.row.wrap');
      row.appendChild(btn('Start/genåbn auktion', 'host:startAuction', {}, '.turf'));
      row.appendChild(btn('Luk for bud', 'host:closeAuction', {}));
      row.appendChild(btn('Afgør auktion', 'host:resolveAuction', {}, '.gold'));
      box.appendChild(row);
      box.appendChild(el('div.mini', { text: 'Status: ' + (a ? a.status : 'ingen') }));
      box.appendChild(bidTable());
    } else if (phase === 'round' || phase === 'preseason-round') {
      const row = el('div.row.wrap');
      if (phase === 'preseason-round') row.appendChild(btn('Start prøverunde (10 min)', 'host:startRoundTimer', { seconds: 600 }, '.gold'));
      row.appendChild(btn('Start rundetimer', 'host:startRoundTimer', {}, '.turf'));
      row.appendChild(btn('Stop timer', 'host:stopRoundTimer', {}));
      box.appendChild(row);
      if (S.timers && S.timers.round) {
        // Timer-visning + løbende justering af rundetiden
        const timerRow = el('div.row.wrap', { style: 'align-items:center;gap:8px' });
        timerRow.appendChild(el('div.big-num', { style: 'font-size:32px;color:var(--navy)', text: TG.countdown(S.timers.round.endsAt), 'data-endsat': S.timers.round.endsAt }));
        [[-60, '−1 min'], [60, '+1 min'], [300, '+5 min']].forEach(([d, l]) => {
          const x = el('button.btn.sm.ghost', { text: l });
          x.addEventListener('click', () => TG.emit('host:adjustRoundTimer', { deltaSeconds: d }).then(check));
          timerRow.appendChild(x);
        });
        box.appendChild(timerRow);
      }
    } else if (phase === 'paddock') {
      // v3.21 (B6): Paddocken åbner IKKE selv — hosten giver startskuddet her
      if (!S.paddockOpen) {
        const openBtn = el('button.btn.gold.lg', { text: '🏇 Åbn Paddocken — startskud til auktion, dagsform & odds' });
        openBtn.addEventListener('click', () => TG.emit('host:openPaddock', {}).then(check));
        box.appendChild(openBtn);
        box.appendChild(el('p.mini', { text: 'Staldene ser "Paddocken åbner om lidt", til du trykker. Jockeyauktionen lukker automatisk 1 min. før Paddocken.' }));
      }
      const row = el('div.row.wrap');
      row.appendChild(btn('Genstart Paddock (3 min)', 'host:startPaddockTimer', {}, '.gold'));
      row.appendChild(btn('+1 min', 'host:adjustPaddockTimer', { deltaSeconds: 60 }, '.turf'));
      row.appendChild(btn('+2 min', 'host:adjustPaddockTimer', { deltaSeconds: 120 }, '.turf'));
      row.appendChild(btn('−1 min', 'host:adjustPaddockTimer', { deltaSeconds: -60 }, '.ghost'));
      row.appendChild(btn('Luk Paddocken nu', 'host:stopPaddockTimer', {}, '.burgundy'));
      box.appendChild(row);
      // v3 etape 2: jockey-auktionen
      const ja = S.jockeyAuction || { status: 'idle' };
      const jaRow = el('div.row.wrap', { style: 'margin-top:8px' });
      if (ja.status === 'open') {
        jaRow.appendChild(btn('🔨 Afgør jockey-auktionen (alle får én)', 'host:resolveJockeyAuction', {}, '.gold'));
        const bidCount = (ja.jockeys || []).filter((j) => j.topBid).length;
        jaRow.appendChild(el('span.mini', { text: `Bud på ${bidCount} af ${(ja.jockeys || []).length} jockeyer — stalde uden vundet bud får rest til mindstepris.` }));
      } else if (ja.status === 'resolved') {
        jaRow.appendChild(el('span.mini', { text: '🏇 Jockey-auktionen er afgjort: ' + (ja.jockeys || []).filter((j) => j.winner).map((j) => `${j.name} → ${j.winner.stableName}`).join(' · ') }));
        jaRow.appendChild(btn('Genåbn auktionen', 'host:openJockeyAuction', {}, '.ghost'));
      }
      box.appendChild(jaRow);
      if (S.timers && S.timers.paddock) {
        box.appendChild(el('div.big-num', { style: 'font-size:32px;color:var(--navy)', text: TG.countdown(S.timers.paddock.endsAt), 'data-endsat': S.timers.paddock.endsAt }));
        box.appendChild(el('div.mini', { text: 'Kun mens timeren kører, kan staldene investere og vædde. Gå videre til løbet, når vinduet er lukket.' }));
      } else {
        box.appendChild(el('div.mini', { text: 'Paddocken er lukket — staldene kan ikke investere.' }));
      }
      // Odds-tavlens væddemål (v2.16)
      const bets = S.raceBets || [];
      if (bets.length) {
        const nameOf = (id) => (S.teams.find((t) => t.id === id) || {});
        box.appendChild(el('div.mini', { style: 'margin-top:6px', text: '🎫 ' + bets.map((b) => {
          const from = nameOf(b.bettorId).stableName || '?';
          const to = nameOf(b.targetTeamId);
          return `${from} → ${to.horseName || to.stableName} (${b.amount} DD · ${b.odds}x)`;
        }).join(' · ') }));
      }
    } else if (phase === 'race' || phase === 'final-race') {
      box.appendChild(raceControls());
    } else if (phase === 'final-ready') {
      box.appendChild(creativePanel());
      box.appendChild(btn('Giv alle Derby-licens', 'host:grantAllLicenses', {}, '.ghost'));
    } else if (phase === 'preseason' && kind === 'preseason-tasks') {
      // Punkt-for-punkt gennemgang (v2.14): fremhæv det du taler om — tablets/skærm følger med
      box.appendChild(el('p.mini', { text: 'Gennemgå ét punkt ad gangen — tablets og storskærm fremhæver det valgte. Tryk igen for at fjerne fremhævningen.' }));
      const off = (S.disabled && S.disabled.moneyTasks) || [];
      const steps = [['tip13', "1 · Tip en 13'er"], ['tidslinje', '2 · Tidslinjen'], ['mindpuzzle', '3 · Mind Puzzle'], ['dyst', '4 · Dysten'], ['stationer', '5 · Stationerne'], ['faste', '6 · De faste opgaver']]
        .filter(([k]) => k === 'faste' || k === 'stationer' || !off.includes(k));
      const row = el('div.row.wrap', { style: 'gap:6px' });
      steps.forEach(([k, l]) => {
        const active = S.preseasonFocus === k;
        const b = el('button.btn.sm' + (active ? '.gold' : '.ghost'), { text: l });
        b.addEventListener('click', () => TG.emit('host:setPreseasonFocus', { step: active ? null : k }).then(check));
        row.appendChild(b);
      });
      box.appendChild(row);
    } else if (phase === 'setup') {
      box.appendChild(el('p.mini', { text: 'Tablets viser setup-formularen. Ret evt. navne i hold-panelet →' }));
    } else {
      box.appendChild(el('p.mini', { text: 'Ingen særlige handlinger — brug Næste for at føre gæsterne gennem præsentationen.' }));
    }
    c.appendChild(box);
    return c;
  }

  function raceControls() {
    const race = S.race;
    const wrap = el('div.col');
    const type = S.slide.kind === 'final-race' ? 'final' : 'normal';
    const row = el('div.row.wrap');
    const b = (l, ev, p, cls) => { const x = el('button.btn' + (cls || ''), { text: l }); x.addEventListener('click', () => TG.emit(ev, p).then(check)); return x; };
    // v3.21 (B2, Betina): KUN to knapper — start+rolling i ét klik, og afslut & udbetal.
    const startAll = el('button.btn.turf', { text: '▶ Start løb & åbn rolling' });
    startAll.addEventListener('click', () => TG.emit('host:startRace', { type }).then((r) => { check(r); TG.emit('host:openRolling', {}).then(check); }));
    row.appendChild(startAll);
    const finish = el('button.btn.burgundy', { text: 'Afslut løb & udbetal' });
    finish.addEventListener('click', () => {
      if (!confirm('Afslut løbet og udbetal løbspoint + præmier?\n\nDette kan IKKE fortrydes. Tjek slag-status først — har alle stalde brugt deres slag?')) return;
      TG.emit('host:finishRace', {}).then(check);
    });
    row.appendChild(finish);
    wrap.appendChild(row);
    if (race) {
      // v3.10: interval-rul — slag-runde-status + spring frem
      const rrRow = el('div.row.wrap', { style: 'align-items:center;gap:8px' });
      rrRow.appendChild(el('div.mini', { text: `Status: ${race.status} · rolling ${race.rollingOpen ? 'ÅBEN' : 'lukket'} · ${race.finishMode ? 'først forbi felt ' + (race.trackGoal || 25) + ' vinder (runder til nogen er i mål)' : race.rollsPerTeam + ' slag i fælles slag-runder'}` }));
      if (race.rollingOpen && race.rollRound) {
        rrRow.appendChild(el('span.chip.gold', { text: race.finishMode ? (race.finishedRound != null ? '🏁 Målrunden er spillet — afslut løbet' : `Slag-runde ${race.rollRound}`) : `Slag-runde ${race.rollRound}/${race.rollsPerTeam}` }));
        if (race.rollRoundEndsAt) rrRow.appendChild(el('span.chip', {}, [el('span', { text: 'lukker om ' }), el('span', { 'data-endsat': String(race.rollRoundEndsAt), text: TG.countdown(race.rollRoundEndsAt) })]));
        const skip = el('button.btn.sm.gold', { text: '⏭ Næste slag-runde nu' });
        skip.addEventListener('click', () => TG.emit('host:nextRollRound', {}).then(check));
        rrRow.appendChild(skip);
      }
      wrap.appendChild(rrRow);

      // Publikumsfavorit: engangsboost — brug det til drama eller til at hjælpe et hold bagud.
      const favRow = el('div.row.wrap', { style: 'margin-top:6px;align-items:center' });
      const favSel = el('select', { style: 'flex:1;min-width:140px' });
      favSel.appendChild(el('option', { value: '', text: 'Publikumsfavorit…' }));
      S.teams.filter((t) => t.joined).forEach((t) => { const o = el('option', { value: t.id, text: t.stableName }); if (race.favoriteTeamId === t.id) o.selected = true; favSel.appendChild(o); });
      const favBtn = el('button.btn.sm.gold', { text: '📣 Udpeg' });
      favBtn.addEventListener('click', () => TG.emit('host:setFavorite', { teamId: favSel.value || null }).then(check));
      favRow.appendChild(favSel); favRow.appendChild(favBtn);
      if (race.favoriteTeamId) favRow.appendChild(el('span.mini', { text: race.favoriteUsed ? '(boost brugt)' : '(boost klar)' }));
      wrap.appendChild(favRow);

      // Slag-status pr. hold + manuelt slag
      const man = el('div.row.wrap', { style: 'margin-top:6px' });
      S.teams.forEach((t) => {
        const prog = (race.progress || {})[t.id] || { used: 0, allowed: race.rollsPerTeam };
        const pos = race.positions[t.id] != null ? race.positions[t.id] : 0;
        const x = el('button.btn.sm.ghost', { text: `🎲 ${t.stableName} · ${prog.used}/${prog.allowed} slag · pos ${pos}` });
        x.addEventListener('click', () => TG.emit('host:rollFor', { teamId: t.id }).then(check));
        man.appendChild(x);
      });
      wrap.appendChild(el('details', { open: 'true' }, [el('summary', { text: 'Slag-status / slå manuelt' }), man]));

      // Seneste hændelser
      if (race.feed && race.feed.length) {
        const feed = el('div', { style: 'margin-top:6px' });
        race.feed.slice(-4).reverse().forEach((f) => feed.appendChild(el('div.mini', { text: f.text })));
        wrap.appendChild(feed);
      }
    }
    return wrap;
  }

  function bidTable() {
    const a = S.auction; if (!a || !a.bids || !a.bids.length) return el('div.mini', { text: 'Ingen bud endnu.' });
    const box = el('div', { style: 'margin-top:8px' });
    const byEx = {};
    a.bids.forEach((bid) => { (byEx[bid.exerciseId] = byEx[bid.exerciseId] || []).push(bid); });
    a.exercises.forEach((ex) => {
      const bids = (byEx[ex.id] || []).sort((x, y) => y.amount - x.amount);
      if (!bids.length) return;
      const row = el('div', { style: 'padding:4px 0;border-bottom:1px dashed var(--line)' });
      row.appendChild(el('b', { text: ex.name }));
      bids.forEach((bd) => row.appendChild(el('div.mini', { text: `  ${teamName(bd.teamId)}: ${sd(bd.amount)}` })));
      box.appendChild(row);
    });
    return box;
  }

  function creativePanel() {
    const c = el('div.col');
    c.appendChild(el('div.mini', { text: 'Kreativ showcase — giv bonus (staldværdi) pr. hold. Brug knapperne som niveauer: OK 300 · Flot 500 · Vildt 800.' }));
    const give = (t, amount) => TG.emit('host:creativeBonus', { teamId: t.id, taskId: 'creative', amount }).then((r) => { check(r); if (r.ok) toast(`${t.stableName}: +${money(amount)} SD bonus`, 'ok'); });
    S.teams.filter((t) => t.joined).forEach((t) => {
      const row = el('div.row', { style: 'gap:6px;align-items:center;flex-wrap:wrap' });
      row.appendChild(el('span', { style: 'flex:1;min-width:110px;font-size:13px', text: t.stableName }));
      [300, 500, 800].forEach((a) => { const b = el('button.btn.sm.ghost', { text: String(a) }); b.addEventListener('click', () => give(t, a)); row.appendChild(b); });
      const inp = el('input', { type: 'number', placeholder: 'SD', style: 'width:80px' });
      const b = el('button.btn.sm.gold', { text: 'Giv' }); b.addEventListener('click', () => give(t, Number(inp.value || 0)));
      row.appendChild(inp); row.appendChild(b); c.appendChild(row);
    });
    return c;
  }

  // v3.14: stillingen backend — så hosten kan se den samlede score før kåring/vindercirkel
  // uden at røbe noget på storskærmen (Betina 9/12, pkt. 8).
  function rankingPanel() {
    const c = el('div.card.sec');
    const open = !!window.__rankOpen;
    const head = el('div.row.between', { style: 'cursor:pointer' }, [
      el('h3', { text: '🏆 Stillingen (kun på din skærm)' }),
      el('span.mini', { text: open ? 'Skjul ▲' : 'Vis ▼' }),
    ]);
    head.addEventListener('click', () => { window.__rankOpen = !open; render(); });
    c.appendChild(head);
    if (open) {
      (S.ranking || []).forEach((r) => {
        const line = el('div.teamline');
        line.appendChild(el('b', { text: r.place + '.', style: 'width:22px;flex:none' }));
        line.appendChild(el('span', { style: `width:12px;height:12px;border-radius:50%;flex:none;background:${(r.color && r.color.hex) || '#999'}` }));
        line.appendChild(el('div', { style: 'flex:1' }, [el('b', { text: r.stableName })]));
        line.appendChild(el('span.mini', { text: `${r.racePoints} point · ${money(r.cash)}` }));
        c.appendChild(line);
      });
    }
    return c;
  }

  // ---------- RIGHT ----------
  function rightCol() {
    const col = el('div.col');
    // v3.15: fane-filter — Afvikling viser kun det, KL bruger under pres
    if ((window.__hostTab || 'run') === 'run') {
      col.appendChild(approvalsPanel());
      col.appendChild(stationsPanel()); // v3.19 (Betina): godkend stationer uden løbsleder-tablet
      col.appendChild(facitPanel());    // v3.19 (Betina): facitliste
      col.appendChild(rankingPanel());
      col.appendChild(teamsPanel());
      return col;
    }
    col.appendChild(tradesPanel());
    col.appendChild(changeCardsPanel());
    col.appendChild(exercisesPanel());
    col.appendChild(botPanel());
    col.appendChild(soundPanel());
    col.appendChild(gamesPanel());
    col.appendChild(toolsPanel());
    col.appendChild(logPanel());
    return col;
  }

  // ---------- MULTI-SPIL: opret nyt, se liste, skift ----------
  function gamesPanel() {
    const c = el('div.card.sec');
    const head = el('div.row.between');
    head.appendChild(el('h3', { text: 'Spil (' + (S ? S.code : '—') + ')' }));
    const newBtn = el('button.btn.sm.gold', { text: '➕ Nyt spil' });
    newBtn.addEventListener('click', () => { ui.creating = true; createForm(); });
    head.appendChild(newBtn);
    c.appendChild(head);
    c.appendChild(el('p.mini', { text: 'Kør flere events samme dag — hvert spil har sin egen kode. Skærm og tablets følger den kode, de er forbundet til.' }));
    const box = el('div');
    const load = el('button.btn.sm.ghost', { text: 'Vis alle spil på serveren' });
    load.addEventListener('click', () => TG.emit('host:listGames').then((r) => {
      if (!r.ok) return check(r);
      clear(box);
      if (!r.games.length) box.appendChild(el('p.mini', { text: 'Ingen aktive spil.' }));
      r.games.forEach((g) => {
        const row = el('div.row.between', { style: 'padding:5px 0;border-bottom:1px dashed var(--line);align-items:center;gap:6px' });
        row.appendChild(el('span.mini', { style: 'flex:1', html: `<b>${g.code}</b> · ${g.eventName}<br>${g.teamsJoined}/${g.numTeams} hold · fase: ${g.phase}${g.round ? ' · runde ' + g.round : ''}` }));
        if (S && g.code === S.code) row.appendChild(el('span.chip.turf', { text: 'Aktivt' }));
        else { const b = el('button.btn.sm', { text: 'Skift til' }); b.addEventListener('click', () => switchGame(g.code)); row.appendChild(b); }
        box.appendChild(row);
      });
    }));
    c.appendChild(load);
    c.appendChild(box);
    return c;
  }

  function switchGame(code) {
    TG.emit('join', { role: 'host', code }).then((r) => {
      if (!r.ok) return check(r);
      TG.save('tg_host_code', code);
      ui.expectCode = code;
      toast('Skiftet til spil ' + code, 'ok');
    });
  }

  function approvalsPanel() {
    const n = (S.pendingApprovals || []).length;
    const c = el('div.card.sec');
    if (n) c.style.cssText = 'border:2px solid var(--gold);box-shadow:0 0 0 3px rgba(201,162,39,.2)';
    c.appendChild(el('h3', { text: 'Godkendelser (' + n + ')' + (n ? ' ⚠️' : '') }));
    if (!n) { c.appendChild(el('p.mini', { text: 'Ingen ventende godkendelser.' })); return c; }
    S.pendingApprovals.forEach((p) => {
      const box = el('div.approve');
      box.appendChild(el('div', {}, [el('b', { text: p.stableName }), el('span', { text: ' — ' + (p.meta.exerciseName || taskLabel(p.taskId)) })]));
      if (p.kind === 'auction-performance') {
        const sel = el('select', { style: 'margin:6px 0' });
        ['pass', 'bronze', 'silver', 'gold'].forEach((l) => sel.appendChild(el('option', { value: l, text: l })));
        const ap = el('button.btn.sm.turf', { text: 'Godkend resultat' }); ap.addEventListener('click', () => TG.emit('host:approve', { teamId: p.teamId, taskId: p.taskId, approve: true, extra: { level: sel.value } }).then(check));
        const rj = el('button.btn.sm.ghost', { text: 'Afvis' }); rj.addEventListener('click', () => TG.emit('host:approve', { teamId: p.teamId, taskId: p.taskId, approve: false }));
        box.appendChild(el('div.row', {}, [sel, ap, rj]));
      } else if (p.taskId === 'puzzle') {
        // v3.1: vurdér hvor stor en andel af puslespillet der er samlet
        const sel = el('select', { style: 'margin:6px 0' });
        [['25', '25 % → 600 DD'], ['50', '50 % → 1.200 DD'], ['75', '75 % → 1.800 DD'], ['100', '100 % → 3.000 DD (inkl. bonus)']].forEach(([v, l]) => { const o = el('option', { value: v, text: l }); if (v === '100') o.selected = true; sel.appendChild(o); });
        const ap = el('button.btn.sm.turf', { text: 'Godkend %' }); ap.addEventListener('click', () => TG.emit('host:approve', { teamId: p.teamId, taskId: p.taskId, approve: true, extra: { percent: Number(sel.value) } }).then(check));
        const rj = el('button.btn.sm.ghost', { text: 'Afvis' }); rj.addEventListener('click', () => TG.emit('host:approve', { teamId: p.teamId, taskId: p.taskId, approve: false }));
        box.appendChild(el('div.row', {}, [sel, ap, rj]));
      } else {
        const ap = el('button.btn.sm.turf', { text: 'Godkend' }); ap.addEventListener('click', () => TG.emit('host:approve', { teamId: p.teamId, taskId: p.taskId, approve: true }).then(check));
        const rj = el('button.btn.sm.ghost', { text: 'Afvis' }); rj.addEventListener('click', () => TG.emit('host:approve', { teamId: p.teamId, taskId: p.taskId, approve: false }));
        box.appendChild(el('div.row', { style: 'margin-top:6px' }, [ap, rj]));
      }
      c.appendChild(box);
    });
    return c;
  }

  // ---------- v3.19 (Betina): stationer godkendes direkte i host-konsollen ----------
  function refreshStations() { TG.emit('station:overview').then((r) => { if (r && r.ok) { r.__at = Date.now(); window.__stOV = r; render(); } }); }
  function stationsPanel() {
    const c = el('div.card.sec');
    const head = el('div.row.between');
    head.appendChild(el('h3', { text: '🏅 Stationer — godkend' }));
    const tgl = el('button.btn.sm' + (window.__stOpen ? '.gold' : '.ghost'), { text: window.__stOpen ? 'Skjul' : 'Vis' });
    tgl.addEventListener('click', () => { window.__stOpen = !window.__stOpen; if (window.__stOpen) refreshStations(); render(); });
    head.appendChild(tgl);
    c.appendChild(head);
    if (!window.__stOpen) { c.appendChild(el('p.mini', { text: 'Bestået/dumpet på de frie stationer — samme funktion som løbsleder-tabletten.' })); return c; }
    const ov = window.__stOV;
    if (!ov) { c.appendChild(el('p.mini', { text: 'Henter…' })); return c; }
    if (Date.now() - (ov.__at || 0) > 8000) refreshStations(); // hold cooldowns friske
    const sel = el('div.row', { style: 'flex-wrap:wrap;gap:6px;margin:6px 0' });
    ov.stations.forEach((s) => {
      const active = window.__stSel === s.id;
      const b = el('button.btn.sm' + (active ? '.gold' : '.ghost'), { text: s.name });
      b.addEventListener('click', () => { window.__stSel = active ? null : s.id; render(); });
      sel.appendChild(b);
    });
    c.appendChild(sel);
    const sid = window.__stSel;
    if (!sid) { c.appendChild(el('p.mini', { text: 'Vælg en station for at se staldene.' })); return c; }
    if (!ov.tasksUnlocked) c.appendChild(el('p.mini', { text: '⏳ Stationerne er låst, til runde-timeren startes.' }));
    ov.teams.forEach((t) => {
      const m = (ov.matrix[t.id] || {})[sid] || {};
      const row = el('div.row.between', { style: 'padding:5px 0;border-bottom:1px dashed var(--line);gap:8px' });
      row.appendChild(el('span', { style: 'min-width:0' }, [
        el('b', { text: t.teamNumber + '. ' + t.stableName }),
        el('span.mini', { text: m.cooldownLeft ? ' · cooldown ' + Math.ceil(m.cooldownLeft / 60) + ' min' : ' · næste: ' + (m.nextReward || 0) + ' DD · ' + (m.successes || 0) + ' succeser' }),
      ]));
      const act = el('span', { style: 'display:flex;gap:6px;flex:none' });
      const pass = el('button.btn.sm.turf', { text: '✓ Bestået' });
      const fail = el('button.btn.sm.ghost', { text: 'Dumpet' });
      if (m.cooldownLeft) { pass.disabled = true; fail.disabled = true; }
      pass.addEventListener('click', () => { if (!confirm(t.stableName + ' — BESTÅET? (+' + (m.nextReward || 0) + ' DD)')) return; TG.emit('station:resolve', { teamId: t.id, exerciseId: sid, passed: true }).then((r) => { if (!r.ok) toast(r.error, 'err'); else toast('+' + r.payout + ' DD til ' + t.stableName, 'ok'); refreshStations(); }); });
      fail.addEventListener('click', () => { if (!confirm(t.stableName + ' — dumpet? (cooldown starter, ingen penge)')) return; TG.emit('station:resolve', { teamId: t.id, exerciseId: sid, passed: false }).then((r) => { if (!r.ok) toast(r.error, 'err'); else toast('Cooldown startet', 'ok'); refreshStations(); }); });
      act.appendChild(pass); act.appendChild(fail);
      row.appendChild(act);
      c.appendChild(row);
    });
    return c;
  }

  // ---------- v3.19 (Betina): facitliste — løsningerne på de auto-rettede opgaver ----------
  function refreshFacit() { TG.emit('host:solutions').then((r) => { if (r && r.ok) { window.__facit = r; render(); } else if (r && r.error) toast(r.error, 'err'); }); }
  function facitPanel() {
    const c = el('div.card.sec');
    const head = el('div.row.between');
    head.appendChild(el('h3', { text: '📖 Facitliste' }));
    const right = el('span', { style: 'display:flex;gap:6px' });
    if (window.__facitOpen) { const upd = el('button.btn.sm.ghost', { text: '↻' }); upd.addEventListener('click', refreshFacit); right.appendChild(upd); }
    const tgl = el('button.btn.sm' + (window.__facitOpen ? '.gold' : '.ghost'), { text: window.__facitOpen ? 'Skjul' : 'Vis' });
    tgl.addEventListener('click', () => { window.__facitOpen = !window.__facitOpen; if (window.__facitOpen) refreshFacit(); render(); });
    right.appendChild(tgl);
    head.appendChild(right);
    c.appendChild(head);
    if (!window.__facitOpen) { c.appendChild(el('p.mini', { text: "Svar på Tip en 13'er, Tidslinjen, Dysten og Træningsbanen — pr. stald. Vises aldrig på storskærmen." })); return c; }
    const F = window.__facit;
    if (!F) { c.appendChild(el('p.mini', { text: 'Henter…' })); return c; }
    if ((F.duels || []).length) {
      const box = el('div', { style: 'background:#fff;border:1px solid var(--line);border-radius:10px;padding:6px 10px;margin:6px 0' });
      box.appendChild(el('b', { text: '⚔️ Aktive dyster' }));
      F.duels.forEach((d) => {
        box.appendChild(el('div.mini', { style: 'font-weight:700;margin-top:4px', text: d.label }));
        d.questions.forEach((q, i) => box.appendChild(el('div.mini', { text: (i + 1) + '. ' + q.q + ' → ' + q.answer + (q.unit ? ' ' + q.unit : '') })));
      });
      c.appendChild(box);
    }
    (F.teams || []).forEach((ft) => {
      const d = el('details', { style: 'margin:6px 0;background:#fff;border:1px solid var(--line);border-radius:10px;padding:6px 10px' });
      if ((window.__facitOpenTeams || {})[ft.teamId]) d.open = true;
      d.addEventListener('toggle', () => { (window.__facitOpenTeams = window.__facitOpenTeams || {})[ft.teamId] = d.open; });
      d.appendChild(el('summary', { style: 'cursor:pointer;font-weight:700', text: ft.teamNumber + '. ' + ft.stableName }));
      d.appendChild(el('div.mini', { style: 'margin-top:6px;font-weight:700', text: "🎯 Tip en 13'er — sæt " + ft.tip13.setId }));
      ft.tip13.questions.forEach((q, i) => d.appendChild(el('div.mini', { text: (i + 1) + '. ' + q.q + ' → ' + q.answer })));
      d.appendChild(el('div.mini', { style: 'margin-top:6px;font-weight:700', text: '🕰️ Tidslinjen — holdets træk i rigtig rækkefølge' }));
      if (ft.tidslinje) ft.tidslinje.forEach((e2, i) => d.appendChild(el('div.mini', { text: (i + 1) + '. kort nr. ' + e2.n + ' · ' + e2.year + ' — ' + e2.label })));
      else d.appendChild(el('div.mini', { text: 'Intet aktivt træk lige nu — tryk ↻ når holdet har trukket.' }));
      if (ft.mindpuzzle) {
        d.appendChild(el('div.mini', { style: 'margin-top:6px;font-weight:700', text: '🧠 Træningsbanen — niveau ' + ft.mindpuzzle.level + ' (challenge ' + ft.mindpuzzle.book + ' i hæftet)' }));
        ft.mindpuzzle.answers.forEach((a) => d.appendChild(el('div.mini', { text: a })));
      }
      c.appendChild(d);
    });
    return c;
  }

  function teamsPanel() {
    const c = el('div.card.sec');
    const online = S.teams.filter((t) => t.joined && t.connected).length;
    const joined = S.teams.filter((t) => t.joined).length;
    c.appendChild(el('div.row.between', {}, [el('h3', { text: `Stalde (${joined})` }), el('span.mini', { text: `${online}/${joined} online` })]));
    S.teams.forEach((t) => {
      const line = el('div.teamline');
      const dot = el('span', { title: t.connected ? 'Online' : 'Offline', style: `width:10px;height:10px;border-radius:50%;flex:none;background:${t.joined ? (t.connected ? '#2E7D4F' : '#6F191E') : 'var(--line)'}` });
      line.appendChild(dot);
      line.appendChild(el('div.badge', { style: `background:${t.color.hex};width:28px;height:28px;font-size:14px`, text: String(t.teamNumber) }));
      const info = el('div', {}, [el('b', { text: t.stableName + (t.managerName ? ` · 👤 ${t.managerName}` : '') }), el('div.mini', { text: `${money(t.cash)} kontant · total ${money(t.totalValue)} · H${t.horseLevel}/J${t.jockeyLevel}${t.derbyLicense ? ' · 🎫' : ''}` })]);
      line.appendChild(info);
      // v3.15: fanget-radar — 🔒 venter på godkendelse · ⚠️ ingen indtjening længe
      const ht = (S.hostTeams || []).find((x) => x.id === t.id);
      if ((S.pendingApprovals || []).some((p) => p.teamId === t.id)) {
        line.appendChild(el('span', { text: '🔒', title: 'Venter på godkendelse' }));
      } else if (S.tasksUnlocked && ht) {
        const mins = ht.lastTxAt ? Math.floor((Date.now() - ht.lastTxAt) / 60000) : null;
        if (mins === null || mins >= 10) line.appendChild(el('span', { text: '⚠️', title: mins === null ? 'Endnu ingen indtjening' : `Ingen indtjening i ${mins} min` }));
      }
      line.appendChild(t.ready ? el('span.chip.turf', { text: 'Klar' }) : el('span.chip', { text: t.joined ? '—' : 'Ledig' }));
      const edit = el('button.btn.sm.ghost', { text: '✎' }); edit.addEventListener('click', (e) => { e.stopPropagation(); editTeam(t); }); line.appendChild(edit);
      // v3.11: skjul stald — fx hvis der kom færre deltagere end oprettede stalde
      const hide = el('button.btn.sm.ghost', { text: '⏸', title: 'Skjul stald (deltager ikke)' });
      hide.addEventListener('click', (e) => { e.stopPropagation(); if (confirm(`Skjul ${t.stableName}? Stalden udgår af løb, odds, auktion og stillinger — den kan vises igen her.`)) TG.emit('host:benchTeam', { teamId: t.id }).then(check); });
      line.appendChild(hide);
      // v3.15: hele linjen åbner staldkortet
      line.style.cursor = 'pointer';
      line.title = 'Åbn staldkortet';
      line.addEventListener('click', () => { window.__openTeamId = t.id; render(); });
      c.appendChild(line);
    });
    // v3.11: skjulte stalde — kan vises igen
    (S.benchedTeams || []).forEach((t) => {
      const line = el('div.teamline', { style: 'opacity:.55' });
      line.appendChild(el('div.badge', { style: `background:${t.color.hex};width:28px;height:28px;font-size:14px`, text: String(t.teamNumber) }));
      line.appendChild(el('div', { style: 'flex:1' }, [el('b', { text: t.stableName }), el('div.mini', { text: 'Skjult — deltager ikke' })]));
      const show = el('button.btn.sm.ghost', { text: '👁 Vis igen' });
      show.addEventListener('click', () => TG.emit('host:unbenchTeam', { teamId: t.id }).then(check));
      line.appendChild(show);
      c.appendChild(line);
    });
    return c;
  }

  function editTeam(t) {
    const name = prompt('Staldnavn', t.stableName); if (name == null) return;
    const cash = prompt('Staldkassen (DD)', t.cash); if (cash == null) return;
    const rp = prompt('Løbspoint (ret kun ved fejl — påvirker slutstillingen)', t.racePoints != null ? t.racePoints : 0); if (rp == null) return;
    TG.emit('host:editTeam', { teamId: t.id, fields: { stableName: name, cash: Number(cash), racePoints: Number(rp) } }).then(check);
  }

  function tradesPanel() {
    const c = el('div.card.sec');
    const active = (S.trades || []).filter((t) => t.status === 'pending');
    c.appendChild(el('h3', { text: 'Byttehandler (' + active.length + ' aktive)' }));
    if (!active.length) c.appendChild(el('p.mini', { text: 'Ingen aktive handler.' }));
    active.forEach((t) => {
      const row = el('div.row.between', { style: 'padding:5px 0;border-bottom:1px dashed var(--line)' });
      row.appendChild(el('span.mini', { text: `${t.fromStable} → ${t.toStable}: ${t.offeredName}↔${t.requestedName}${t.extraPayment ? ' +' + money(t.extraPayment) : ''}` }));
      const b = el('button.btn.sm.ghost', { text: 'Annullér' }); b.addEventListener('click', () => TG.emit('host:cancelTrade', { tradeId: t.id })); row.appendChild(b);
      c.appendChild(row);
    });
    return c;
  }

  // Forandringskort: uventede hændelser der træner forandringsparathed
  function changeCardsPanel() {
    const c = el('div.card.sec');
    const active = S.activeChangeCard;
    c.appendChild(el('h3', { text: '🃏 Forandringskort' + (active ? ' — AKTIVT' : '') }));
    c.appendChild(el('p.mini', { text: 'Spil et kort, når holdene skal rystes ud af planen — kortet afsløres dramatisk på storskærmen. AUTO-kort ændrer selv spillet; MANUEL-kort håndhæves af instruktørerne.' }));

    if (active) {
      const box = el('div', { style: 'background:var(--navy);color:var(--on-navy);border-radius:12px;padding:10px 12px;margin:8px 0' });
      box.appendChild(el('div', { style: 'font-weight:800;font-size:15px', text: `${active.emoji} ${active.title}` }));
      box.appendChild(el('div', { style: 'font-size:12px;opacity:.85;margin:4px 0 8px', text: active.text }));
      const end = el('button.btn.sm.gold', { text: 'Afslut kort (rul effekter tilbage)' });
      end.addEventListener('click', () => TG.emit('host:endChangeCard').then(check));
      box.appendChild(end);
      c.appendChild(box);
    }

    const det = el('details');
    det.appendChild(el('summary', { text: active ? 'Kortbunken (afslut det aktive kort først)' : 'Kortbunken — vælg og spil' }));
    const list = el('div.col', { style: 'margin-top:8px' });
    (S.changeCards || []).forEach((card) => {
      const row = el('div', { style: 'padding:7px 0;border-bottom:1px dashed var(--line)' });
      const top = el('div.row.between', { style: 'align-items:center' });
      top.appendChild(el('b', { text: `${card.emoji} ${card.title}` }));
      const right = el('div.row', { style: 'gap:6px;align-items:center' });
      right.appendChild(el('span.chip' + (card.manual ? '.gold' : '.turf'), { style: 'font-size:10px', text: card.manual ? 'MANUEL' : 'AUTO' }));
      const play = el('button.btn.sm', { text: 'Spil', disabled: active ? 'true' : null });
      play.addEventListener('click', () => TG.emit('host:playChangeCard', { cardId: card.id }).then(check));
      right.appendChild(play);
      top.appendChild(right);
      row.appendChild(top);
      row.appendChild(el('div.mini', { style: 'margin-top:2px', text: card.hostHint }));
      list.appendChild(row);
    });
    det.appendChild(list);
    c.appendChild(det);
    return c;
  }

  // Øvelses-oversigt: skjul øvelser/opgaver hvis grejet mangler, eller der er for få hold
  function exercisesPanel() {
    const c = el('div.card.sec');
    const offTasks = (S.disabled && S.disabled.moneyTasks) || [];
    const exercises = (S.auction && S.auction.exercises) || [];
    const hiddenCount = exercises.filter((e) => e.hidden).length + offTasks.length;
    c.appendChild(el('h3', { text: '🧰 Øvelser & opgaver' + (hiddenCount ? ` (${hiddenCount} skjult)` : '') }));
    c.appendChild(el('p.mini', { text: 'Skjul en øvelse, hvis grejet mangler, eller der er for få hold. Skjulte øvelser forsvinder fra auktion, auktionshus og tablets.' }));

    const catLabel = { money: 'Penge', jockey: 'Jockey', horse: 'Hest' };
    c.appendChild(el('p.mini', { style: 'margin-top:8px;font-weight:700;letter-spacing:1px;text-transform:uppercase', text: 'Auktionsøvelser' }));
    exercises.forEach((ex) => {
      const row = el('div.row.between', { style: 'padding:5px 0;border-bottom:1px dashed var(--line);align-items:center' + (ex.hidden ? ';opacity:.55' : '') });
      const info = el('div', {}, [
        el('b', { text: ex.name + (ex.hidden ? ' · skjult' : '') }),
        el('div.mini', { text: catLabel[ex.category] || ex.category }),
      ]);
      row.appendChild(info);
      const right = el('div.row', { style: 'gap:6px;align-items:center' });
      if (ex.currentOwnerTeamId) right.appendChild(el('span.mini', { text: 'Ejer: ' + teamName(ex.currentOwnerTeamId) }));
      const b = el('button.btn.sm' + (ex.hidden ? '' : '.ghost'), { text: ex.hidden ? 'Vis igen' : 'Skjul', disabled: (!ex.hidden && ex.currentOwnerTeamId) ? 'true' : null, title: ex.currentOwnerTeamId ? 'Ejede øvelser kan ikke skjules' : '' });
      b.addEventListener('click', () => TG.emit('host:toggleExercise', { exerciseId: ex.id, hidden: !ex.hidden }).then(check));
      right.appendChild(b);
      row.appendChild(right);
      c.appendChild(row);
    });

    c.appendChild(el('p.mini', { style: 'margin-top:10px;font-weight:700;letter-spacing:1px;text-transform:uppercase', text: 'Pengeopgaver på tabletten' }));
    [['tip13', 'Tip en 13\'er', 'Ren digital quiz'], ['tidslinje', 'Tidslinjen', 'Kræver de ophængte kort'], ['mindpuzzle', 'Mind Puzzle', 'Kræver spilleplader'], ['dyst', 'Dysten', 'Kræver mindst 2 aktive stalde']].forEach(([id, name, hint]) => {
      const hidden = offTasks.includes(id);
      const row = el('div.row.between', { style: 'padding:5px 0;border-bottom:1px dashed var(--line);align-items:center' + (hidden ? ';opacity:.55' : '') });
      row.appendChild(el('div', {}, [el('b', { text: name + (hidden ? ' · skjult' : '') }), el('div.mini', { text: hint })]));
      const b = el('button.btn.sm' + (hidden ? '' : '.ghost'), { text: hidden ? 'Vis igen' : 'Skjul' });
      b.addEventListener('click', () => TG.emit('host:toggleMoneyTask', { taskId: id, hidden: !hidden }).then(check));
      row.appendChild(b);
      c.appendChild(row);
    });
    return c;
  }

  // Lyd på storskærmen: musik-toggles + dansk TTS-speaker
  // Bot-styring (v2.13): skru op/ned for botternes tempo — live, midt i spillet.
  function botPanel() {
    const bots = (S.teams || []).filter((t) => t.isBot);
    if (!bots.length) return el('div');
    const c = el('div.card.sec');
    c.appendChild(el('h3', { text: '🤖 Bot-niveau' }));
    const cur = S.botFactor != null ? S.botFactor : 1;
    const row = el('div.row.wrap', { style: 'gap:6px' });
    [[0, 'Sluk'], [0.5, 'Svag'], [0.75, 'Rolig'], [1, 'Normal'], [1.25, 'Stærk']].forEach(([f, label]) => {
      const active = Math.abs(cur - f) < 0.01;
      const b = el('button.btn.sm' + (active ? '.gold' : '.ghost'), { text: label + ' (' + Math.round(f * 100) + '%)' });
      b.addEventListener('click', () => TG.emit('host:setBotLevel', { factor: f }).then(check));
      row.appendChild(b);
    });
    c.appendChild(row);
    c.appendChild(el('p.mini', { style: 'margin-top:6px', text: `Gælder ${bots.length} bot-stald${bots.length > 1 ? 'e' : ''}s indtjening i runderne — virker med det samme. Brug det til at sikre, at de rigtige spillere er med i toppen.` }));
    return c;
  }

  function soundPanel() {
    const c = el('div.card.sec');
    c.appendChild(el('h3', { text: '🔊 Lyd på storskærmen' }));
    const snd = S.sound || {};
    const defs = [
      ['roundMusic', 'Rundemusik', 'Stemningsmusik i runderne (kræver runde.mp3)'],
      ['raceMusic', 'Løbsmusik', 'Champagnegalop under løbene (kræver loeb.mp3)'],
      ['tts', 'Speaker', 'Dansk oplæsning af løbets highlights'],
    ];
    defs.forEach(([key, label, hint]) => {
      const on = !!snd[key];
      const row = el('div.row.between', { style: 'padding:6px 0;border-bottom:1px dashed var(--line);align-items:center' });
      row.appendChild(el('div', {}, [el('b', { text: label }), el('div.mini', { text: hint })]));
      const b = el('button.btn.sm' + (on ? '' : '.ghost'), { text: on ? 'Til' : 'Fra' });
      b.addEventListener('click', () => TG.emit('host:setSound', { [key]: !on }).then(check));
      row.appendChild(b);
      c.appendChild(row);
    });
    c.appendChild(el('p.mini', { style: 'margin-top:6px', text: 'Musikfiler lægges i public/assets/audio/ som runde.mp3 og loeb.mp3. Første gang skal der trykkes på lyd-knappen på selve storskærmen.' }));
    return c;
  }

  function toolsPanel() {
    const c = el('div.card.sec');
    c.appendChild(el('details', {}, [el('summary', { text: '🔧 Test- og debugværktøjer' })]));
    const det = c.querySelector('details');
    const body = el('div.col', { style: 'margin-top:8px' });
    const b = (l, fn, cls) => { const x = el('button.btn.sm' + (cls || '.ghost'), { text: l }); x.addEventListener('click', fn); return x; };
    const row1 = el('div.row.wrap');
    row1.appendChild(b('Opret fake-hold', () => TG.emit('host:fakeTeams').then(check)));
    row1.appendChild(b('+1.000 SD til alle', () => TG.emit('host:addMoneyAll', { amount: 1000 }).then(check)));
    row1.appendChild(b('Giv alle licens', () => TG.emit('host:grantAllLicenses').then(check)));
    row1.appendChild(b('Simulér løb', () => TG.emit('host:simulateRace').then(check)));
    body.appendChild(row1);
    const row2 = el('div.row.wrap');
    row2.appendChild(b('Eksportér JSON', () => TG.emit('host:export').then((r) => { if (r.ok) { const blob = new Blob([r.json], { type: 'application/json' }); const a = el('a', { href: URL.createObjectURL(blob), download: 'team-galoppen-' + S.code + '.json' }); a.click(); } })));
    row2.appendChild(b('Nulstil spil', () => { if (confirm('Nulstil hele spillet?')) TG.emit('host:reset').then(check); }, '.red'));
    body.appendChild(row2);
    const qr = el('div.center', { style: 'margin-top:10px' }); qr.appendChild(el('img', { src: '/qr.png?data=' + encodeURIComponent(ORIGIN + '/team'), style: 'width:130px' })); qr.appendChild(el('div.mini', { text: 'Tablet-join QR' }));
    body.appendChild(qr);
    det.appendChild(body);
    return c;
  }

  function logPanel() {
    const c = el('div.card.sec');
    c.appendChild(el('h3', { text: 'Log' }));
    const log = el('div.log');
    (S.log || []).forEach((l) => log.appendChild(el('div', { text: l.message })));
    c.appendChild(log);
    return c;
  }

  function teamName(id) { const t = S.teams.find((x) => x.id === id); return t ? t.stableName : '—'; }
  function taskLabel(id) { return ({ puzzle: 'Puslespil', horseStyling: 'Pynt hest', stableSign: 'Staldskilt' })[id] || id; }

  setInterval(() => { document.querySelectorAll('[data-endsat]').forEach((n) => { n.textContent = TG.countdown(Number(n.getAttribute('data-endsat'))); }); }, 500);
})();
