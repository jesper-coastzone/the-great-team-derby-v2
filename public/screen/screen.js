/* screen.js — den indbyggede præsentation. Renderer den aktuelle slide styret af host. */
(function () {
  const { el, clear, sd, money } = TG;
  const root = document.getElementById('root');
  let S = null; const base = location.origin;
  const TX = (da, en) => (S && S.lang === 'en' ? en : da);

  // join
  const q = new URLSearchParams(location.search);
  const code = q.get('code') || TG.load('tg_screen_code');
  if (code) TG.join('screen', { code: code.toUpperCase() }).then((r) => { if (r.ok) TG.save('tg_screen_code', r.code); else askCode(); });
  else askCode();

  function askCode() {
    clear(root);
    const w = el('div.stage'); const c = el('div.content.center');
    c.appendChild(el('div.eyebrow', { text: 'Storskærm' }));
    c.appendChild(el('h1', { text: 'Indtast spilkode' }));
    const inp = el('input', { type: 'text', style: 'max-width:400px;text-align:center;font-size:2vw;letter-spacing:6px;text-transform:uppercase;margin:2vh auto' });
    const b = el('button.btn.lg', { text: 'Forbind' });
    b.addEventListener('click', () => TG.join('screen', { code: inp.value.trim().toUpperCase() }).then((r) => { if (r.ok) TG.save('tg_screen_code', r.code); else TG.toast(r.error, 'err'); }));
    c.appendChild(inp); c.appendChild(b); w.appendChild(c); root.appendChild(w);
  }

  TG.onState((st) => { S = st; render(); });

  function render() {
    if (!S) return;
    ensureSnow(S.theme === 'jul'); // v3.9: juletema — stille snefald over alle slides
    changeCardFx(); // Forandringskort: afsløring + banner (kører uafhængigt af slide)
    // Løbs-slides opdateres in-place, så hestene glider i stedet for at hoppe.
    if (['warmup-race', 'race', 'final-race'].includes(S.slide.kind) && S.race && !S.screenMessageOverride) {
      const existing = document.getElementById('raceStage');
      if (existing && existing.getAttribute('data-race-id') === S.race.id) { updateRace(); return; }
    }
    clear(root);
    const stage = el('div.stage');
    const motif = TG.tintedAsset('hest-silhuet', '#B8A993', { style: 'width:100%;height:100%' }); // v3.21 (R12): Katjas hest i hjørnet
    stage.appendChild(el('div.corner-motif', {}, [motif]));
    stage.appendChild(brandbar());
    if (S.activeChangeCard) stage.appendChild(changeBanner());
    const content = el('div.content');
    content.appendChild(slideContent());
    stage.appendChild(content);
    root.appendChild(stage);
    if (document.getElementById('raceStage')) updateRace();
    fitContent(content); // v3.14: skaler indhold der ikke kan være på skærmen
  }

  // v3.14/v3.19: auto-fit — slides med meget indhold skaleres ned, så ALT altid er med.
  // v3.19 (Betina): målingen sker nu med indholdet TOP-justeret. Før blev der målt
  // centreret, så overløb opad ikke taltes med — derfor blev slides stadig klippet.
  function fitSize(c) {
    try {
      c.style.transform = '';
      c.style.transformOrigin = 'top center';
      c.style.justifyContent = 'flex-start';
      const s = Math.min(1, c.clientHeight / c.scrollHeight, c.clientWidth / c.scrollWidth);
      if (s < 0.995) c.style.transform = `scale(${s.toFixed(3)})`;
      else c.style.justifyContent = '';
    } catch (e) { /* ignore */ }
  }
  function fitContent(content) {
    requestAnimationFrame(() => fitSize(content));
    // v3.20: fonte/billeder der lander SENT (langsomt net i lokalet) gør indholdet
    // højere EFTER målingen — derfor måles igen, når de er klar, + faste sikkerhedsnet.
    [450, 1500, 4000].forEach((ms) => setTimeout(() => fitSize(content), ms));
    try {
      content.querySelectorAll('img').forEach((im) => { if (!im.complete) im.addEventListener('load', () => fitSize(content), { once: true }); });
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => fitSize(content));
    } catch (e) { /* ignore */ }
    if (!window.__fitResize) { window.__fitResize = true; window.addEventListener('resize', () => { const c = document.querySelector('.content'); if (c) requestAnimationFrame(() => fitSize(c)); }); }
  }

  // ---- Forandringskort på storskærmen ----
  function changeBanner() {
    return el('div', {
      style: 'display:flex;align-items:center;gap:1vw;background:var(--burgundy);color:#fff;border-radius:12px;padding:.5vw 1.2vw;margin:.6vh 0;font-weight:700;font-size:1.25vw;box-shadow:var(--shadow)',
    }, [
      el('span', { style: 'font-size:1.7vw', text: S.activeChangeCard.emoji }),
      el('span', { text: 'FORANDRINGSKORT: ' + S.activeChangeCard.title + ' — ' + S.activeChangeCard.text }),
    ]);
  }
  function changeCardFx() {
    const cc = S.activeChangeCard;
    const key = cc ? cc.id + ':' + cc.playedAt : null;
    if (!cc || window.__ccKey === key) { if (!cc) window.__ccKey = null; return; }
    window.__ccKey = key;
    // Fuldskærms-afsløring i ~9 sekunder
    const ov = el('div', { style: 'position:fixed;inset:0;z-index:70;display:grid;place-items:center;background:rgba(2,30,48,.88)' });
    const card = el('div', { style: 'background:var(--cream);border:6px solid var(--gold);border-radius:24px;padding:3vw 4vw;max-width:60vw;text-align:center;box-shadow:0 30px 80px rgba(0,0,0,.5)' });
    card.appendChild(el('div', { style: 'font-size:1.1vw;letter-spacing:4px;text-transform:uppercase;color:var(--burgundy);font-weight:800', text: '🃏 Forandringskort' }));
    card.appendChild(el('div', { style: 'font-size:5vw;margin:.8vh 0', text: cc.emoji }));
    card.appendChild(el('div', { style: 'font-family:var(--font-display);font-weight:800;font-size:3vw;color:var(--navy);line-height:1.05', text: cc.title }));
    card.appendChild(el('div', { style: 'font-size:1.5vw;color:var(--text-dim);margin-top:1.2vh;line-height:1.5', text: cc.text }));
    ov.appendChild(card);
    document.body.appendChild(ov);
    card.animate([{ transform: 'scale(.6) rotate(-4deg)', opacity: 0 }, { transform: 'scale(1.04) rotate(1deg)', opacity: 1, offset: .6 }, { transform: 'scale(1) rotate(0)', opacity: 1 }], { duration: 700, easing: 'cubic-bezier(.2,.9,.3,1.2)' });
    try { if (SND.unlocked && S.sound && S.sound.tts) speak('Forandringskort! ' + cc.title + '. ' + cc.text); } catch (e) { /* lyd ikke aktiveret */ }
    setTimeout(() => { ov.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 500 }).onfinish = () => ov.remove(); }, 9000);
  }

  function brandbar() {
    const b = el('div.brandbar');
    b.appendChild(el('img', { src: TG.assetURL('logo'), alt: 'The Great Team Derby', style: 'height:3.4vw;width:auto' }));
    // Vis kun tekst ved siden af logoet, hvis eventet har eget kundenavn
    if (S.eventName && S.eventName !== 'The Great Team Derby') b.appendChild(el('div.eyebrow', { text: S.eventName + ' · CoastZone' }));
    // v3.18: spilkoden vises først fra setup-sliden — tabletterne er logget ind under introen (Betina)
    const showCode = ['stable-setup', 'ready-check'].includes(S.slide.kind);
    if (showCode) b.appendChild(el('div.code', {}, [el('div.lbl', { text: TX('Spilkode', 'Game code') }), el('div.val', { text: S.code })]));
    return b;
  }

  // v3.18: spillets navn følger temaet — juleudgaven hedder The Great Christmas Derby overalt
  function DERBY() { return S.theme === 'jul' ? 'The Great Christmas Derby' : 'The Great Team Derby'; }

  function slideContent() {
    if (S.screenMessageOverride) return el('div.center', {}, [el('h1', { text: S.screenMessageOverride })]);
    switch (S.slide.kind) {
      case 'intro-coastzone': return intro();
      case 'program': return program();
      case 'derby-intro': return derbyIntro();
      case 'how-to-win': return howToWin();
      case 'game-flow': return gameFlow();
      case 'stable-setup': return stableSetup();
      case 'ready-check': return readyCheck();
      case 'pre-season': case 'preseason-tasks': return preseason();
      case 'preseason-round': return preseasonRound();
      case 'auction-intro': return auctionIntro();
      case 'warmup-race': return raceTrack('Warm-up løb');
      case 'auction': return auction();
      case 'round': return round();
      case 'paddock-intro': return explainCards(TX('Paddocken — sådan virker den', 'The Paddock — how it works'), TX('Nyt element · følg med her', 'New element · follow along here'), [
        [TX('🏇', '🏇'), TX('Jockeyauktionen', 'The Jockey Auction'), TX('Byd på dagens jockeyer — ÉN til hver stald. Ridtpengene betales af Staldkassen og gælder kun sæsonens løb.', "Bid on the day's jockeys — ONE per stable. The riding fee is paid from the Stable Fund and covers this season's race only.")],
        ['🏆', TX('Præmietavlen', 'The prize board'), TX('Før hvert løb ser I dagens præmier: Derby Dollars til placeringerne — de udbetales automatisk lige efter løbet. Så ved I, hvad der er værd at kæmpe for.', "Before every race you see the day's prizes: Derby Dollars per placement — paid out automatically right after the race.")],
        [S.theme === 'jul' ? '🥮' : '🥕', TX('Dagsform', 'Race-day form'), S.theme === 'jul'
          ? TX('Køb æbleskiver, gløgg & pep-talk eller julestjernefoder til hesten. Virker KUN i det næste løb.', 'Buy æbleskiver, gløgg & pep talk or Christmas star feed for the horse. Works ONLY in the next race.')
          : TX('Køb gulerødder, pep-talk eller stjernefoder til hesten. Virker KUN i det næste løb.', 'Buy carrots, a pep talk or star feed for the horse. Works ONLY in the next race.')],
        ['💰', TX('Oddstavlen', 'The odds board'), TX('Sæt ét væddemål på den hest, I tror vinder — også jeres egen. Rammer I rigtigt, får I indsats × odds.', 'Place one bet on the horse you think will win — including your own. Guess right and you get stake × odds.')],
      ], TX('⏱ Sådan med tiden: Løbslederen åbner Paddocken — jockeyauktionen lukker FØRST, derefter er der tid til dagsform og væddemål, til uret rammer 0.', '⏱ About time: the host opens the Paddock — the jockey auction closes FIRST, then there is time for race-day form and bets until the clock hits 0.'))
      case 'race-intro': return explainCards(TX('Løbet — sådan virker det', 'The Race — how it works'), TX('Nyt element · følg med her', 'New element · follow along here'), [
        ['🎲', TX('Løbets gang', 'How the race runs'), S.theme === 'jul'
          ? TX('Alle stalde slår terningen i fælles slag-runder — og løbet kører, til mindst én stald er FORBI felt 25. Runden spilles færdig, og stalden længst fremme vinder. Jockey og gløgg & pep-talk løfter terningens BUND, hest og æbleskiver løfter TOPPEN.', 'All stables roll in shared roll rounds — and the race runs until at least one stable is PAST space 25. The round is completed, and the stable furthest ahead wins. The jockey and gløgg & pep talk lift the BOTTOM of the dice, æbleskiver lift the TOP.')
          : TX('Alle stalde slår terningen i fælles slag-runder — og løbet kører, til mindst én stald er FORBI felt 25. Runden spilles færdig, og stalden længst fremme vinder. Jockey og pep-talk løfter terningens BUND, hest og gulerødder løfter TOPPEN.', 'All stables roll in shared roll rounds — and the race runs until at least one stable is PAST space 25. The round is completed, and the stable furthest ahead wins. The jockey and pep talk lift the BOTTOM of the dice, carrots lift the TOP.')],
        ['⚡', TX('Alt kan ske', 'Anything can happen'), TX('Dyrlægetjek, vind og publikum rammer tilfældigt — og heste langt bagud får en opløbsfight-bonus.', 'Vet checks, wind and the crowd strike at random — and horses far behind get a home-stretch bonus.')],
        ['🏆', TX('Vinderen af løbet', 'The race winner'), TX('Top 3 vinder dagens største præmier i Derby Dollars — og placeringerne giver LØBSPOINT: flest til vinderen. Væddemål udbetales lige efter løbet.', "Top 3 win the day's biggest Derby Dollar prizes — and placements earn RACE POINTS: most to the winner. Bets pay out right after the race.")],
      ], TX('Gør jer klar — hestene føres til start!', 'Get ready — the horses are being led to the start!'))
      case 'paddock': return paddock();
      case 'race': return raceTrack(S.slide.screenTitle);
      case 'leaderboard': return leaderboard(TX('Stillingen — løbspoint', 'Standings — Race Points'));
      case 'derby-readiness': return readiness();
      case 'final-race': return raceTrack(DERBY());
      case 'creative-podium': return creativePodiumSlide();
      case 'winners-circle': return winnersCircle();
      case 'final-reveal': return reveal();
      case 'debrief': return debrief();
      default: return el('div', {}, [el('h1', { text: S.slide.screenTitle })]);
    }
  }

  // ---- intro slides ----
  function intro() {
    // v3.21 (R13): mere indbydende velkomst — hero-hest, store chips, og CoastZones RIGTIGE logo i hjørnet
    const c = el('div', { style: 'display:flex;align-items:center;gap:4vw' });
    const left = el('div', { style: 'flex:1.3' });
    left.appendChild(el('div.eyebrow', { text: TX('Velkommen til', 'Welcome to') }));
    left.appendChild(el('h1', { text: DERBY(), style: 'font-size:6.6vw;line-height:1.02' }));
    const chips = el('div', { style: 'display:flex;gap:1vw;margin-top:2.4vh;flex-wrap:wrap' });
    [TX('🏇 Samarbejde', '🏇 Teamwork'), TX('🎯 Strategi', '🎯 Strategy'), TX('🏆 Løbspoint', '🏆 Race Points'), S.theme === 'jul' ? TX('🎄 Julestemning', '🎄 Christmas spirit') : TX('⚡ Fuld fart', '⚡ Full speed')].forEach((t) =>
      chips.appendChild(el('span', { style: 'background:#fff;border:2px solid var(--gold);border-radius:999px;padding:.7vw 1.5vw;font-weight:800;font-size:1.5vw;box-shadow:var(--shadow)', text: t })));
    left.appendChild(chips);
    c.appendChild(left);
    const hero = el('div', { style: 'flex:1;display:flex;justify-content:center' });
    hero.appendChild(TG.tintedAsset('hest-silhuet', 'var(--navy)', { style: 'width:26vw;height:26vw' }));
    c.appendChild(hero);
    c.appendChild(el('div', { style: 'position:fixed;right:4.5vw;bottom:4vh;background:var(--navy);border-radius:12px;padding:.7vw 1.3vw;box-shadow:var(--shadow)' }, [
      el('img', { src: '/assets/coastzone-logo-hvid.png', alt: 'CoastZone', style: 'height:2.4vw;width:auto;display:block' }),
    ]));
    return c;
  }
  function derbyIntro() {
    const row = el('div', { style: 'display:flex;align-items:center;gap:3vw' });
    const c = el('div', { style: 'flex:1' });
    c.appendChild(el('div.eyebrow', { text: TX('Dagens dyst', "Today's contest") }));
    c.appendChild(el('img', { src: TG.assetURL('logo'), alt: 'The Great Team Derby', style: 'width:34vw;max-width:100%;margin:1vh 0' }));
    c.appendChild(el('p.lead', { text: TX('Samarbejde, strategi og forandringsparathed. Træn, invester og vind løbspoint — også når planen vælter.', 'Teamwork, strategy and adaptability. Train, invest and win Race Points — even when the plan falls apart.') }));
    row.appendChild(c);
    // v3.1: staldparade — hver stald med egen farve og eget nummer (før: statisk grafik)
    // v3.19: ved mange stalde → 3 kolonner, så paraden ikke vokser ud af skærmen
    const cols = S.teams.length > 8 ? 3 : 2;
    const parade = el('div', { style: `width:${cols === 3 ? 40 : 34}vw;display:grid;grid-template-columns:repeat(${cols},1fr);gap:1vw;align-content:center` });
    S.teams.forEach((t) => {
      const box = el('div', { style: `background:#fff;border:2px solid ${t.color.hex};border-radius:1vw;padding:1.2vw;text-align:center;box-shadow:0 4px 14px rgba(2,30,48,.12)` });
      box.appendChild(el('div', { style: `width:3.4vw;height:3.4vw;line-height:3.4vw;border-radius:50%;background:${t.color.hex};color:#fff;font-weight:800;font-size:1.7vw;margin:0 auto .5vw;font-family:var(--font-num,inherit)`, text: String(t.teamNumber) }));
      box.appendChild(el('div', { style: `font-size:3.2vw;color:${t.color.hex}`, text: '🏇' }));
      box.appendChild(el('div', { style: 'font-size:1.1vw;font-weight:700;color:var(--navy);margin-top:.3vw;white-space:nowrap;overflow:hidden;text-overflow:ellipsis', text: t.joined ? t.stableName : TX('Stald', 'Stable') + ' ' + t.teamNumber }));
      parade.appendChild(box);
    });
    row.appendChild(parade);
    return row;
  }
  function program() {
    const c = el('div');
    c.appendChild(el('h1', { text: TX('Dagens program', "Today's programme"), style: 'font-size:4.5vw' }));
    const list = el('div', { style: 'margin-top:2vh' });
    (S.programItems || []).forEach((p, i) => { const row = el('div.row', { style: 'font-size:2vw;padding:.8vh 0;border-bottom:1px solid var(--line)' }, [el('span.num', { style: 'color:var(--gold);width:2.5vw', text: String(i + 1) }), el('span', { text: p })]); list.appendChild(row); });
    c.appendChild(list);
    return c;
  }
  function howToWin() {
    const c = el('div');
    c.appendChild(el('h1', { text: TX('Sådan vinder I', 'How to win'), style: 'font-size:5vw' }));
    const steps = [TX('Tjen Derby Dollars på opgaver og stationer', 'Earn Derby Dollars on tasks and stations'), TX('Brug dem klogt i Paddocken før hvert løb', 'Spend them wisely in the Paddock before every race'), TX('Placeringen i løbet giver LØBSPOINT', 'Your finishing position earns RACE POINTS'), TX(`Finalen — ${DERBY()} — giver dobbelt`, `The final — ${DERBY()} — pays double`)];
    const list = el('div', { style: 'margin-top:1vh' });
    steps.forEach((s, i) => list.appendChild(el('div.row', { style: 'font-size:2vw;padding:.6vh 0' }, [el('span.num', { style: 'color:var(--gold);width:2.5vw', text: String(i + 1) }), el('span', { text: s })])));
    c.appendChild(list);
    c.appendChild(el('p.lead', { style: 'margin-top:2vh', html: TX('Stalden med flest <b>løbspoint</b> vinder. Derby Dollars er midlet — point er målet. Og pas på staldens samlede <b>staldværdi</b>: den giver bonus-løbspoint efter finalen og afgør uafgjort.', 'The stable with the most <b>Race Points</b> wins. Derby Dollars are the means — points are the goal. And mind your total <b>stable value</b>: it earns bonus Race Points after the final and breaks ties.') }));
    return c;
  }
  function gameFlow() {
    const c = el('div');
    c.appendChild(el('h1', { text: TX('Spillets gang', 'How the game flows'), style: 'font-size:4.6vw;margin-bottom:2.2vh' }));
    const steps = [
      { t: TX('Træning', 'Training'), d: TX('Løs opgaver og stationer · tjen Derby Dollars', 'Solve tasks and stations · earn Derby Dollars'), icon: 'hestesko', color: '#2A4B3B' }, // v3.21 (R14): nyt ikon
      { t: TX('Paddocken', 'The Paddock'), d: TX('Jockeyauktion · dagsform · oddstavlen', 'Jockey auction · race-day form · the odds board'), icon: 'hammer-auktion', color: '#B8A993' },
      { t: TX('Løbet', 'The Race'), d: TX('Først i mål — placeringen giver løbspoint', 'First home — placement earns Race Points'), icon: 'maalflag', color: '#6F191E' },
    ];
    const loop = el('div', { style: 'display:flex;align-items:stretch;gap:.8vw' });
    steps.forEach((s, i) => {
      const card = el('div', { style: `flex:1;background:#fff;border-radius:18px;border-top:.55vh solid ${s.color};box-shadow:var(--shadow);padding:1.5vw 1.2vw;text-align:center` });
      card.appendChild(el('div', { style: 'width:5.6vw;height:5.6vw;margin:0 auto .8vh', html: TG.assetTag(s.icon) }));
      card.appendChild(el('div', { style: 'font-family:var(--font-display);font-weight:800;font-size:1.9vw;color:var(--navy)', text: (i + 1) + '. ' + s.t }));
      card.appendChild(el('div', { style: 'font-size:1.15vw;color:var(--text-dim);margin-top:.3vh', text: s.d }));
      loop.appendChild(card);
      if (i < steps.length - 1) loop.appendChild(el('div', { style: 'align-self:center;color:var(--gold);font-size:2.6vw;font-weight:800', text: '→' }));
    });
    c.appendChild(loop);
    const bottom = el('div', { style: 'display:flex;align-items:center;gap:1.4vw;margin-top:2.4vh' });
    bottom.appendChild(el('div', { style: 'background:#fff;border:1px solid var(--line);border-radius:999px;padding:.7vw 1.4vw;font-size:1.35vw;font-weight:700;box-shadow:var(--shadow);white-space:nowrap', text: TX('🔁 Gentages hver sæson', '🔁 Repeats every season') }));
    const fin = el('div', { style: 'flex:1;background:var(--navy);color:#fff;border-radius:18px;padding:1.1vw 1.5vw;display:flex;align-items:center;gap:1.2vw;box-shadow:var(--shadow-lg)' });
    fin.appendChild(el('div', { style: 'width:4vw;height:4vw;flex:none', html: TG.assetTag('pokal') }));
    fin.appendChild(el('div', {}, [
      el('div', { style: 'font-family:var(--font-display);font-weight:800;font-size:1.8vw', text: TX(`Sidste sæson: ${DERBY()}`, `Last season: ${DERBY()}`) }),
      el('div', { style: 'font-size:1.15vw;opacity:.85', text: TX('Løbspointene fordobles i finalen — der er altid plads til comeback', 'Race Points are doubled in the final — there is always room for a comeback') }),
    ]));
    bottom.appendChild(fin);
    c.appendChild(bottom);
    return c;
  }
  // v2.14: pre-season-gennemgang — kun det der findes i prøverunden,
  // synkroniseret med hostens fremhævning (S.preseasonFocus).
  function preseason() {
    if (window.__psTourTimer) { clearInterval(window.__psTourTimer); window.__psTourTimer = null; }
    const off = (S.disabled && S.disabled.moneyTasks) || [];
    const items = [
      { k: 'tip13', emoji: '❓', name: TX("Tip en 13'er", 'Lucky 13'), desc: TX('13 hurtige spørgsmål på tabletten', '13 quick questions on the tablet'), reward: TX('100 DD pr. rigtigt svar', '100 DD per correct answer') },
      { k: 'tidslinje', emoji: '🕰️', name: TX('Tidslinjen', 'The Timeline'), desc: TX('8 tavler med kort hænger rundt omkring — find jeres numre, og sæt dem i kronologisk rækkefølge', 'Eight boards with cards hang around you — find your numbers and set them in chronological order'), reward: TX('150 DD pr. rigtig placering + 250 bonus', '150 DD per correct position + 250 bonus') },
      { k: 'mindpuzzle', emoji: '🧠', name: TX('Træningsbanen', 'The Training Course'), desc: TX('Byg banen på spillepladen efter opgavekortet — for hvert niveau stiger sværhedsgraden', 'Build the course on the game board from the task card — the difficulty rises with every level'), reward: TX('300 DD pr. niveau', '300 DD per level') }, // v3.21 (B10)
      { k: 'dyst', emoji: '⚔️', name: TX('Dysten', 'The Duel'), desc: TX('Udfordr en anden stald til duel — tættest på svaret, bedst af 3', 'Challenge another stable to a duel — closest answer, best of 3'), reward: TX('500 DD til vinderen', '500 DD to the winner') },
      { k: 'stationer', emoji: '🏅', name: TX('Stationerne', 'The Stations'), desc: TX('Seks frie stationer — HELE stalden samlet ved hvert officielt forsøg. Præmien falder 10 % for hver bestået', 'Six free stations — the WHOLE stable gathered for each official attempt. The prize drops 10% with every success'), reward: TX('Op til 2.500 DD pr. succes', 'Up to 2,500 DD per success') },
      { k: 'faste', emoji: '🏠', name: TX('Staldopgaverne', 'The Stable Tasks'), desc: TX('· Puslespillet — DD efter procent · Pynt hesten · Design staldskiltet — aflevér FOTOS til Den Kreative Kåring', '· The puzzle — DD by percentage · Style the horse · Design the sign — hand in PHOTOS for the Creative Awards'), reward: TX('Åbner når sæsonen starter', 'Open when the season starts') }, // v3.21 (B10/B3)
    ].filter((it) => it.k === 'faste' || it.k === 'stationer' || !off.includes(it.k));
    const f = S.preseasonFocus;
    const wrap = el('div');
    wrap.appendChild(el('div.eyebrow', { text: TX('Planlægning · det her møder I i Træningen', 'Planning · this is what awaits you in the Training') }));
    wrap.appendChild(el('h2', { text: TX('Sådan tjener I Derby Dollars', 'How to earn Derby Dollars'), style: 'margin-bottom:1.6vh' }));
    const grid = el('div', { style: 'display:grid;grid-template-columns:repeat(' + Math.min(items.length, 6) + ',1fr);gap:1vw;align-items:stretch' });
    items.forEach((it) => {
      const focused = f === it.k; const dimmed = f && !focused;
      const card = el('div', { style: 'background:#fff;border:1px solid var(--line);border-radius:16px;padding:1.4vw 1.1vw;display:flex;flex-direction:column;gap:.7vh;transition:all .35s;'
        + (focused ? 'transform:scale(1.06);box-shadow:0 0 0 .35vw var(--gold), 0 18px 44px rgba(201,162,39,.35);' : '')
        + (dimmed ? 'opacity:.28;filter:grayscale(.5);' : '') });
      if (focused) card.appendChild(el('div', { style: 'font-size:.9vw;font-weight:800;letter-spacing:2px;text-transform:uppercase;color:var(--gold)', text: TX('👉 Lige nu', '👉 Right now') }));
      card.appendChild(el('div', { style: 'font-size:3vw;line-height:1', text: it.emoji }));
      card.appendChild(el('div', { style: 'font-family:var(--font-display);font-weight:800;font-size:1.5vw;color:var(--navy)', text: it.name }));
      card.appendChild(el('div', { style: 'font-size:1.02vw;color:var(--text-dim);flex:1', text: it.desc }));
      card.appendChild(el('div', { style: 'font-family:var(--font-num);font-weight:800;font-size:1.1vw;color:var(--turf)', text: it.reward }));
      grid.appendChild(card);
    });
    wrap.appendChild(grid);
    wrap.appendChild(el('p.lead', { style: 'margin-top:2.2vh', text: TX('Følg med på tabletten — her fremhæves opgaven.', 'Follow along on the tablet — the task is highlighted there.') })); // v3.21 (R15)
    return wrap;
  }

  function __psOldTour() {
    const PS_CSS = '.ps-wrap{display:flex;gap:2.4vw;align-items:stretch}.ps-tablet{flex:1.1;background:#1c1c1e;border-radius:26px;padding:1vw;box-shadow:0 22px 50px rgba(0,0,0,.35)}.ps-screen{background:var(--cream);border-radius:16px;height:100%;display:flex;flex-direction:column;overflow:hidden}.ps-top{background:var(--navy);color:#fff;padding:.7vw 1vw;display:flex;align-items:center;gap:.7vw}.ps-top .b{width:2vw;height:2vw;border-radius:50%;background:var(--burgundy);display:flex;align-items:center;justify-content:center;font-weight:800;font-size:1vw}.ps-top .nm{font-family:var(--font-display);font-weight:800;font-size:1.2vw}.ps-top .m{margin-left:auto;text-align:right;font-size:.75vw;opacity:.85}.ps-top .m b{display:block;font-size:1.05vw;font-family:var(--font-num)}.ps-body{flex:1;padding:1vw;display:flex;flex-direction:column;gap:.7vw}.ps-body .bt{font-family:var(--font-display);font-weight:800;font-size:1.7vw;color:var(--navy)}.ps-skel{background:#fff;border:1px solid var(--line);border-radius:12px;padding:.8vw;display:flex;flex-direction:column;gap:.45vw}.ps-skel i{display:block;height:.7vw;border-radius:99px;background:#e7e0cc}.ps-skel i.w60{width:60%}.ps-skel i.w85{width:85%}.ps-skel .btn{height:1.7vw;border-radius:8px;background:var(--gold);opacity:.85}.ps-nav{display:flex;background:#fff;border-top:1px solid var(--line)}.ps-nav div{flex:1;text-align:center;padding:.65vw .2vw;font-size:.78vw;font-weight:700;color:var(--text-dim);border-top:3px solid transparent;transition:all .3s;cursor:pointer;white-space:nowrap}.ps-nav div.on{color:var(--navy);border-top-color:var(--gold);background:var(--cream)}.ps-panel{flex:1;background:var(--navy);color:var(--on-navy);border-radius:20px;padding:2vw;display:flex;flex-direction:column;justify-content:center;box-shadow:var(--shadow-lg)}.ps-panel .pe{font-size:1vw;letter-spacing:3px;text-transform:uppercase;color:var(--gold-soft);font-weight:700;margin-bottom:1vh}.ps-panel .pt{font-family:var(--font-display);font-size:2.7vw;line-height:1.05;margin-bottom:1.4vh}.ps-panel .pd{font-size:1.45vw;line-height:1.55;opacity:.93}.ps-dots{display:flex;gap:.6vw;margin-top:2.4vh}.ps-dots i{width:.9vw;height:.9vw;border-radius:50%;background:rgba(255,255,255,.28);transition:background .3s}.ps-dots i.on{background:var(--gold)}';
    const tabs = [
      { label: 'Opgaver', title: 'Opgaver', eyebrow: 'Fane 1 af 7', desc: 'Puslespillet, der giver jeres Derby-licens, og de kreative opgaver ligger her. Kald hosten, når I vil have noget godkendt.' },
      { label: 'Min øvelse', title: 'Min øvelse', eyebrow: 'Fane 2 af 7', desc: 'Den auktionsøvelse I ejer. Kald instruktøren til et officielt forsøg — succes giver kontanter eller point til hest og jockey.' },
      { label: 'Penge', title: 'Pengeopgaver', eyebrow: 'Fane 3 af 7', desc: 'Tip en 13\'er, Tidslinjen (find de nummererede kort i lokalet), Dysten og Mind Puzzle giver hurtige Derby Dollars. Der er cooldown — så fordel jer, og hav altid noget i gang.' },
      { label: 'Byt', title: 'Byttehandel', eyebrow: 'Fane 4 af 7', desc: 'Byt jeres øvelse med en anden stald — evt. med penge oveni. Begge stalde skal acceptere handlen.' },
      { label: 'Auktionshus', title: 'Auktionshus', eyebrow: 'Fane 5 af 7', desc: 'Fortrudt jeres køb? Byt til en ledig øvelse mod et fast gebyr på 100 SD.' },
      { label: 'Invester', title: 'Investering', eyebrow: 'Fane 6 af 7', desc: 'Hesten løfter terningens TOP, jockeyen løfter BUNDEN, stalden er sikker værdi. Max ét køb pr. mulighed — vælg klogt.' },
      { label: 'Staldkontoret', title: 'Staldkontoret', eyebrow: 'Fane 7 af 7', desc: 'Staldkassen og stillingen i løbspoint. Husk: flest løbspoint vinder — Derby Dollars er kun midlet.' },
    ];
    const wrap = el('div');
    wrap.appendChild(el('style', { html: PS_CSS }));
    wrap.appendChild(el('div.eyebrow', { text: 'Pre-season · sådan ser jeres tablet ud' }));
    wrap.appendChild(el('h2', { text: 'Én skærm — syv faner', style: 'margin-bottom:2vh' }));
    const row = el('div.ps-wrap');
    // Tablet-mockup
    const tablet = el('div.ps-tablet');
    const screen = el('div.ps-screen');
    const top = el('div.ps-top');
    top.appendChild(el('div.b', { text: '3' }));
    top.appendChild(el('div.nm', { text: 'Jeres stald' }));
    top.appendChild(el('div.m', {}, [el('span', { text: 'KONTANT' }), el('b', { text: '4.500 SD' })]));
    top.appendChild(el('div.m', {}, [el('span', { text: 'STALDVÆRDI' }), el('b', { text: '8.200 SD' })]));
    screen.appendChild(top);
    const body = el('div.ps-body');
    body.appendChild(el('div.bt#psBodyTitle'));
    const skel1 = el('div.ps-skel', {}, [el('i.w60'), el('i.w85'), el('i.w60'), el('div.btn')]);
    const skel2 = el('div.ps-skel', {}, [el('i.w85'), el('i.w60')]);
    body.appendChild(skel1); body.appendChild(skel2);
    screen.appendChild(body);
    const nav = el('div.ps-nav#psNav');
    tabs.forEach((t, i) => { const b = el('div', { text: t.label, 'data-ps': String(i) }); b.addEventListener('click', () => setPsStep(i)); nav.appendChild(b); });
    screen.appendChild(nav);
    tablet.appendChild(screen);
    // Forklarings-panel
    const panel = el('div.ps-panel');
    panel.appendChild(el('div.pe#psEye'));
    panel.appendChild(el('div.pt#psTitle'));
    panel.appendChild(el('div.pd#psDesc'));
    const dots = el('div.ps-dots#psDots');
    tabs.forEach(() => dots.appendChild(el('i')));
    panel.appendChild(dots);
    row.appendChild(tablet); row.appendChild(panel);
    wrap.appendChild(row);
    window.__psStations = tabs; window.__psStep = 0;
    setTimeout(() => setPsStep(0), 0);
    window.__psTourTimer = setInterval(() => {
      if (!document.getElementById('psNav')) { clearInterval(window.__psTourTimer); window.__psTourTimer = null; return; }
      setPsStep((window.__psStep + 1) % tabs.length);
    }, 8500);
    return wrap;
  }

  function setPsStep(i) {
    const tabs = window.__psStations; if (!tabs) return;
    window.__psStep = i;
    document.querySelectorAll('#psNav div').forEach((n) => n.classList.toggle('on', Number(n.getAttribute('data-ps')) === i));
    const s = tabs[i];
    const eye = document.getElementById('psEye'); const ti = document.getElementById('psTitle'); const de = document.getElementById('psDesc'); const bt = document.getElementById('psBodyTitle');
    if (eye) eye.textContent = s.eyebrow; if (ti) ti.textContent = s.title; if (de) de.textContent = s.desc; if (bt) bt.textContent = s.title;
    document.querySelectorAll('#psDots i').forEach((d, di) => d.classList.toggle('on', di === i));
  }

  function hammerSvg() { return '<svg viewBox="0 0 64 64" width="100%" height="100%"><rect x="8" y="44" width="48" height="7" rx="2" fill="#6F191E"/><rect x="30" y="12" width="9" height="26" rx="3" transform="rotate(40 34 25)" fill="#6F191E"/><rect x="18" y="18" width="22" height="10" rx="3" transform="rotate(40 29 23)" fill="#6F191E"/></svg>'; }
  function puzzleSvg() { return '<svg viewBox="0 0 64 64" width="100%" height="100%"><rect x="12" y="12" width="18" height="18" rx="3" fill="#B8A993"/><rect x="34" y="12" width="18" height="18" rx="3" fill="#032F4A"/><rect x="12" y="34" width="18" height="18" rx="3" fill="#032F4A"/><rect x="34" y="34" width="18" height="18" rx="3" fill="#B8A993"/></svg>'; }
  function chartSvg() { return '<svg viewBox="0 0 64 64" width="100%" height="100%"><rect x="12" y="34" width="9" height="18" rx="2" fill="#2A4B3B"/><rect x="27" y="24" width="9" height="28" rx="2" fill="#2A4B3B"/><rect x="42" y="14" width="9" height="38" rx="2" fill="#2A4B3B"/></svg>'; }
  function flagSvg() { return '<svg viewBox="0 0 64 64" width="100%" height="100%"><rect x="14" y="10" width="4" height="44" fill="#032F4A"/><path d="M18 12 h30 v20 h-30 z" fill="#032F4A"/><path d="M18 12 h10 v10 h-10 z M38 12 h10 v10 h-10 z M28 22 h10 v10 h-10 z" fill="#E9DCC8"/></svg>'; }

  // ---- pre-season prøverunde: timer + kontant-kapløb ----
  function preseasonRound() {
    const c = el('div');
    const t = S.timers && S.timers.round ? TG.countdown(S.timers.round.endsAt) : null;
    c.appendChild(el('div.row.between', {}, [el('h1', { text: 'Pre-season er i gang!', style: 'font-size:4.6vw' }), t ? el('div.big-num', { text: t, 'data-endsat': S.timers.round.endsAt }) : null]));
    c.appendChild(el('p.lead', { text: 'Prøverunden: Løs pengeopgaverne på tabletten — Tip en 13\'er, Tidslinjen, Dysten og Mind Puzzle. Alt hvad I tjener, tæller med!' }));
    const box = el('div', { style: 'margin-top:2vh' });
    box.appendChild(el('div.eyebrow', { text: 'Hvem tjener mest?' }));
    const ranked = [...S.teams].filter((x) => x.joined).sort((a, b) => b.cash - a.cash);
    ranked.slice(0, 8).forEach((r, i) => box.appendChild(el('div.row.between', { style: 'font-size:1.9vw;padding:.6vh 0;border-bottom:1px solid var(--line)' }, [
      el('span', { html: `<b style="color:var(--gold)">${i + 1}.</b> ${r.stableName}` }),
      el('span.num', { text: sd(r.cash) }),
    ])));
    c.appendChild(box);
    return c;
  }

  // ---- auktionen forklaret (efter warm-up) ----
  function auctionIntro() {
    const c = el('div');
    c.appendChild(el('h1', { text: 'Auktionen — sådan virker den', style: 'font-size:4.2vw;margin-bottom:1.8vh' }));
    const steps = [
      { t: 'Byd fra tabletten', d: 'Alle stalde byder samtidig på de 6 specialøvelser', icon: 'hammer-auktion', color: '#6F191E' },
      { t: 'Højeste bud vinder', d: 'Max én øvelse pr. stald — vælg med omhu', icon: 'pokal', color: '#B8A993' },
      { t: 'Øvelsen arbejder for jer', d: 'Giver Derby Dollars eller hest/jockey-point hele sæsonen', icon: 'penge', color: '#2A4B3B' },
      { t: 'Fortrudt? Byt!', d: 'Byt med en anden stald — eller i auktionshuset for 100 DD', icon: 'hestesko', color: '#6F191E' },
    ];
    const row = el('div', { style: 'display:flex;gap:.8vw;align-items:stretch' });
    steps.forEach((s, i) => {
      const card = el('div', { style: `flex:1;background:#fff;border-radius:18px;border-top:.55vh solid ${s.color};box-shadow:var(--shadow);padding:1.4vw 1.1vw;text-align:center` });
      card.appendChild(el('div', { style: 'width:4.6vw;height:4.6vw;margin:0 auto .8vh', html: TG.assetTag(s.icon) }));
      card.appendChild(el('div', { style: 'font-family:var(--font-display);font-weight:800;font-size:1.7vw;color:var(--navy)', text: (i + 1) + '. ' + s.t }));
      card.appendChild(el('div', { style: 'font-size:1.1vw;color:var(--text-dim);margin-top:.3vh', text: s.d }));
      row.appendChild(card);
    });
    c.appendChild(row);
    // De 6 øvelser
    const exRow = el('div', { style: 'display:flex;gap:.7vw;margin-top:2vh;flex-wrap:wrap' });
    (S.auction.exercises || []).forEach((ex) => {
      exRow.appendChild(el('div', { style: 'background:#fff;border:1px solid var(--line);border-radius:999px;padding:.5vw 1.2vw;font-weight:700;font-size:1.2vw;box-shadow:var(--shadow)', text: ex.name }));
    });
    c.appendChild(exRow);
    return c;
  }

  // ---- setup / ready ----
  function stableSetup() {
    const c = el('div');
    // v3.16: klar-tjek bor nu på denne slide (den separate klar-tjek-slide udgik)
    const ready = S.teams.filter((t) => t.ready).length; const joined = S.teams.filter((t) => t.joined).length;
    c.appendChild(el('div.row.between', {}, [
      el('h2', { text: TX('Skab jeres stald', 'Create your stable') }),
      el('h2', { text: `${TX('Klar', 'Ready')}: ${ready}/${joined || S.teams.length} ✓`, style: ready && ready === joined ? 'color:var(--turf)' : '' }),
    ]));
    const grid = el('div.teamgrid', { style: 'grid-template-columns:repeat(3,1fr);margin-top:1.4vh' });
    S.teams.forEach((t) => grid.appendChild(teamCard(t)));
    c.appendChild(grid);
    return c;
  }
  function teamCard(t) {
    const card = el('div.teamcard');
    card.appendChild(el('div.badge', { style: `background:${t.color.hex}`, text: String(t.teamNumber) }));
    const info = el('div', { style: 'flex:1' });
    info.appendChild(el('div.tn', { text: t.joined ? t.stableName : TX('Ledig plads', 'Open slot') }));
    // v3.21 (F11): staldansvarlig i stedet for jockeyen (den er ikke købt endnu) — og ingen tom streg
    const subParts = [t.horseName, t.managerName ? '👤 ' + t.managerName : null].filter(Boolean);
    info.appendChild(el('div.sub', { text: t.joined ? (subParts.join(' · ') || TX('Udfylder navnene…', 'Filling in the names…')) : TX('Venter på tablet', 'Waiting for tablet') }));
    card.appendChild(info);
    if (t.ready) card.appendChild(el('span.chip.turf', { text: TX('✓ Klar', '✓ Ready') }));
    return card;
  }
  function readyCheck() {
    const c = el('div');
    const ready = S.teams.filter((t) => t.ready).length; const joined = S.teams.filter((t) => t.joined).length;
    c.appendChild(el('h2', { text: `${TX('Er alle stalde klar?', 'Are all stables ready?')} (${ready}/${joined})` }));
    const grid = el('div.teamgrid', { style: 'margin-top:1vh' });
    S.teams.filter((t) => t.joined).forEach((t) => grid.appendChild(teamCard(t)));
    c.appendChild(grid);
    return c;
  }

  // ---- auction ----
  function auction() {
    const a = S.auction; const c = el('div');
    const cd = a.endsAt ? TG.countdown(a.endsAt) : '';
    c.appendChild(el('div.row.between', {}, [el('h2', { text: a.status === 'resolved' ? 'Auktionen er afgjort' : a.status === 'closed' ? 'Auktionen er lukket' : a.status === 'open' ? 'Auktionen er åben' : 'Auktionen åbner snart' }), cd ? el('div.big-num', { style: 'font-size:4vw', text: cd, 'data-endsat': a.endsAt }) : null]));
    if (a.status === 'resolved') {
      const list = el('div', { style: 'margin-top:1vh' });
      (a.results || []).forEach((r) => list.appendChild(el('div.reveal-row', {}, [el('span.num', { text: '' }), el('span', { text: r.stableName + ' → ' + r.exerciseName }), el('span.num', { text: sd(r.amount) })])));
      c.appendChild(list); return c;
    }
    // Regler — synlige for alle under hele auktionen
    const rules = el('div', { style: 'display:flex;gap:.8vw;margin:.8vh 0 1.2vh;flex-wrap:wrap' });
    ['📱 Byd fra tabletten — nyt bud erstatter jeres gamle', '🏆 Højeste bud vinder · max én øvelse pr. stald', '💸 Køber I en ejet øvelse, får sælgeren 50% af buddet', '🔁 Fortryd med "Fjern bud" indtil auktionen lukker'].forEach((t) => rules.appendChild(el('div', { style: 'background:#fff;border:1px solid var(--line);border-radius:999px;padding:.45vw 1vw;font-size:1.02vw;font-weight:600;box-shadow:var(--shadow)', text: t })));
    c.appendChild(rules);
    const topByEx = {}; (a.topBids || []).forEach((b) => { topByEx[b.exerciseId] = b; });
    const grid = el('div.teamgrid', { style: 'grid-template-columns:repeat(4,1fr);margin-top:.4vh' });
    a.exercises.forEach((ex) => {
      const card = el('div.card', { style: 'display:flex;flex-direction:column;gap:.4vw' });
      card.appendChild(el('div', { class: 'cat ' + ex.category, style: 'font-size:1.1vw;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:var(--gold)', text: ex.name }));
      card.appendChild(el('div', { style: 'font-size:.95vw;color:var(--text-dim);min-height:2.6vw', text: ex.short }));
      const top = topByEx[ex.id];
      const bidBox = el('div', { style: 'margin-top:auto;padding-top:.4vw;border-top:1px solid var(--line)' });
      if (top) {
        bidBox.appendChild(el('div', { style: 'font-size:.8vw;letter-spacing:1px;text-transform:uppercase;color:var(--text-faint)', text: 'Højeste bud' }));
        bidBox.appendChild(el('div.big-num', { style: 'font-size:2.4vw;color:var(--burgundy);line-height:1.1', text: sd(top.amount) }));
        bidBox.appendChild(el('div.row', { style: 'align-items:center;gap:.5vw;font-size:1.1vw;font-weight:700' }, [
          el('span', { style: `display:inline-block;width:1vw;height:1vw;border-radius:50%;background:${teamColor(top.teamId)}` }),
          el('span', { text: teamName(top.teamId) }),
        ]));
      } else {
        bidBox.appendChild(el('div', { style: 'font-size:1.1vw;color:var(--text-faint);font-style:italic', text: TX('Ingen bud endnu', 'No bids yet') }));
      }
      card.appendChild(bidBox);
      if (ex.currentOwnerTeamId) card.appendChild(el('span.chip', { style: 'align-self:flex-start;font-size:.8vw', text: 'Ejer nu: ' + teamName(ex.currentOwnerTeamId) }));
      grid.appendChild(card);
    });
    c.appendChild(grid);
    return c;
  }

  // ---- round ----
  function round() {
    const c = el('div');
    const t = S.timers && S.timers.round ? TG.countdown(S.timers.round.endsAt) : null;
    c.appendChild(el('div.row.between', {}, [el('h1', { text: S.slide.screenTitle, style: 'font-size:4.2vw' }), t ? el('div.big-num', { text: t, 'data-endsat': S.timers.round.endsAt }) : null]));
    c.appendChild(el('p.lead', { style: 'margin:.2vh 0 .8vh', text: TX('Løs opgaver og fyld Staldkassen — Paddocken venter før løbet.', 'Solve tasks and fill the Stable Fund — the Paddock awaits before the race.') }));
    c.appendChild(stableOverview());
    return c;
  }

  // v2.17: generisk forklarings-slide til nye elementer (facilitator-princippet:
  // alt nyt præsenteres på storskærmen, FØR det bruges første gang)
  function explainCards(title, eyebrow, items, footer) {
    const c = el('div');
    c.appendChild(el('div.eyebrow', { text: eyebrow }));
    c.appendChild(el('h2', { text: title, style: 'margin-bottom:2.2vh' }));
    const grid = el('div', { style: 'display:grid;grid-template-columns:repeat(3,1fr);gap:1.4vw' });
    items.forEach(([emoji, head, body]) => {
      const card = el('div', { style: 'background:#fff;border:1px solid var(--line);border-radius:18px;padding:1.8vw;display:flex;flex-direction:column;gap:1vh' });
      card.appendChild(el('div', { style: 'font-size:3.4vw;line-height:1', text: emoji }));
      card.appendChild(el('div', { style: 'font-family:var(--font-display);font-weight:800;font-size:1.7vw;color:var(--navy)', text: head }));
      card.appendChild(el('div', { style: 'font-size:1.15vw;color:var(--text-dim);line-height:1.5', text: body }));
      grid.appendChild(card);
    });
    c.appendChild(grid);
    if (footer) c.appendChild(el('p.lead', { style: 'margin-top:2.6vh;font-weight:700', text: footer }));
    return c;
  }

  // Paddocken (v2.13): investeringsvinduet før løbet — stor nedtælling + stald-overblik.
  function paddock() {
    const c = el('div');
    const t = S.timers && S.timers.paddock;
    const open = t && t.endsAt > (TG.now ? TG.now() : Date.now());
    const preOpen = !open && !S.paddockOpen; // v3.21 (B6): venter på hostens startskud
    c.appendChild(el('div.row.between', {}, [
      el('h1', { text: S.slide.screenTitle, style: 'font-size:4.2vw' }),
      open ? el('div.big-num', { text: TG.countdown(t.endsAt), 'data-endsat': t.endsAt, style: 'color:var(--gold)' }) : el('div.big-num', { text: preOpen ? '🏇' : TX('LUKKET', 'CLOSED') }),
    ]));
    c.appendChild(el('p.lead', { style: 'margin:.2vh 0 .8vh', text: open
      ? TX('Paddocken er åben! Hyr en jockey, køb dagsform og sæt jeres væddemål — vinduet lukker, når tiden er gået.', 'The Paddock is open! Hire a jockey, buy race-day form and place your bets — the window closes when time runs out.')
      : preOpen
        ? TX('Paddocken åbner om lidt — løbslederen giver startskuddet!', 'The Paddock opens in a moment — the host fires the starting gun!')
        : TX('Paddocken er lukket — hestene føres til start!', 'The Paddock is closed — the horses are being led to the start!') }));
    // v3.5: auktionens egen deadline — jockeyerne fordeles FØR væddemålene lukker
    const jja = S.jockeyAuction || {};
    if (open && jja.status === 'open' && jja.closesAt) {
      const arow = el('div.chip.gold', { style: 'font-size:1.7vw;padding:.5vw 1.3vw;margin:.2vh 0 .6vh;font-weight:800' });
      arow.appendChild(el('span', { text: TX('🏇 Jockeyauktionen lukker om ', '🏇 The jockey auction closes in ') }));
      arow.appendChild(el('span', { 'data-endsat': String(jja.closesAt), text: TG.countdown(jja.closesAt) }));
      arow.appendChild(el('span', { text: TX(' — derefter er der tid til væddemål', ' — then it is betting time') }));
      c.appendChild(arow);
    } else if (open && jja.status === 'resolved') {
      c.appendChild(el('div.chip.turf', { style: 'font-size:1.7vw;padding:.5vw 1.3vw;margin:.2vh 0 .6vh;font-weight:800', text: TX('✅ Jockeyerne er fundet — sæt jeres væddemål, før Paddocken lukker!', '✅ The jockeys are set — place your bets before the Paddock closes!') }));
    }
    // v2.16: Præmietavle + odds-tavle side om side
    const boards = el('div', { style: 'display:grid;grid-template-columns:1fr 1.4fr;gap:1vw;margin:.6vh 0' });
    const pv = S.nextRacePrizes;
    if (pv) {
      const pb = el('div', { style: 'background:#fff;border:1px solid var(--line);border-radius:14px;padding:1vw' });
      pb.appendChild(el('div', { style: 'font-family:var(--font-display);font-weight:800;font-size:1.4vw;color:var(--navy)', text: pv.isFinal ? TX('🏆 Finalens præmier', "🏆 The final's prizes") : TX('🏆 Dagens præmier', "🏆 Today's prizes") }));
      Object.entries(pv.prizes).filter(([k]) => k !== 'default').slice(0, 4).forEach(([place, amt]) => {
        pb.appendChild(el('div', { style: 'display:flex;justify-content:space-between;font-size:1.05vw;padding:.25vh 0', html: `<span>${place}${TX('. plads', '. place')}</span><b>${Number(amt).toLocaleString('da-DK')} DD</b>` }));
      });
      pb.appendChild(el('div', { style: 'margin-top:.5vh;font-size:.9vw;color:var(--text-dim)', text: TX('Udbetales automatisk lige efter løbet', 'Paid out automatically right after the race') })); // v3.21 (B7): fordoblingen udgik
      boards.appendChild(pb);
    }
    if (S.paddockOdds) {
      const ob = el('div', { style: 'background:var(--navy);color:var(--on-navy);border-radius:14px;padding:1vw' });
      ob.appendChild(el('div', { style: 'font-family:var(--font-display);font-weight:800;font-size:1.4vw;color:var(--gold)', text: TX('🎫 Oddstavlen', '🎫 The odds board') }));
      const grid = el('div', { style: 'display:grid;grid-template-columns:1fr 1fr;gap:.2vh 1.4vw;margin-top:.4vh' });
      S.teams.forEach((t) => {
        const odds = S.paddockOdds[t.id]; if (odds == null) return;
        const backers = (S.raceBets || []).filter((b) => b.targetTeamId === t.id).length;
        grid.appendChild(el('div', { style: 'display:flex;justify-content:space-between;font-size:1vw;padding:.15vh 0;border-bottom:1px dashed rgba(255,255,255,.15)', html: `<span>${t.horseName || t.stableName}${backers ? ' 🎫×' + backers : ''}</span><b style="color:var(--gold)">${odds}x</b>` }));
      });
      ob.appendChild(grid);
      ob.appendChild(el('div', { style: 'font-size:.85vw;opacity:.8;margin-top:.4vh', text: TX('Sæt jeres væddemål på tabletten — ét pr. stald pr. løb.', 'Place your bets on the tablet — one per stable per race.') }));
      boards.appendChild(ob);
    }
    if (boards.children.length) c.appendChild(boards);
    c.appendChild(jockeyBoard());
    // v3.2: stald-oversigten i bunden fjernet — den var klemt og overflødig ved mange hold
    return c;
  }

  // v3 etape 2: Jockey-tavlen på storskærmen — live bud + tildeling
  function jockeyBoard() {
    const ja = S.jockeyAuction;
    if (!ja || ja.status === 'idle' || !(ja.jockeys || []).length) return el('span');
    const box = el('div', { style: 'background:#fff;border:2px solid var(--burgundy);border-radius:14px;padding:1vw;margin:.6vh 0' });
    box.appendChild(el('div.row.between', {}, [
      el('div', { style: 'font-family:var(--font-display);font-weight:800;font-size:1.5vw;color:var(--burgundy)', text: TX('🏇 Jockeyauktionen — én til hver stald', '🏇 The Jockey Auction — one per stable') }),
      el('div', { style: 'font-size:1vw;font-weight:800;color:var(--navy)', text: ja.status === 'open' ? TX('ÅBEN BUDRUNDE', 'OPEN BIDDING') : TX('AFGJORT', 'SETTLED') }),
    ]));
    const many = (ja.jockeys || []).length > 6; // v3.10: 7+ jockeyer → 4 kolonner og kompakte celler, så alle er på skærmen
    const grid = el('div', { style: `display:grid;grid-template-columns:repeat(${many ? 4 : 3},1fr);gap:.5vw;margin-top:.5vh` });
    ja.jockeys.forEach((j) => {
      const w = j.winner;
      const cell = el('div', { style: `border:1.5px solid ${w ? 'var(--gold)' : 'var(--line)'};border-radius:10px;padding:.5vw` });
      cell.appendChild(el('div', { style: `font-weight:800;font-size:${many ? '.95vw' : '1.1vw'};color:var(--navy)`, text: `${j.emoji || '🏇'} ${j.name}` }));
      cell.appendChild(el('div', { style: `font-size:${many ? '.8vw' : '.9vw'};color:var(--text-dim)`, text: `🎲 ${j.dice.min}–${j.dice.max} · min. ${j.minPrice} DD` }));
      if (w) {
        cell.appendChild(el('div', { style: 'font-size:.95vw;font-weight:800;color:var(--burgundy);margin-top:.2vh', text: `→ ${w.stableName} (${Number(w.amount).toLocaleString('da-DK')} DD${w.atMinPrice ? TX(' · mindstepris', ' · minimum price') : ''})` }));
      } else if (j.topBid) {
        const bidder = (S.teams || []).find((t) => t.id === j.topBid.teamId) || {};
        cell.appendChild(el('div', { style: 'font-size:.95vw;font-weight:800;color:var(--turf);margin-top:.2vh', text: `${TX('Højeste bud', 'Top bid')}: ${Number(j.topBid.amount).toLocaleString('da-DK')} DD (${bidder.stableName || '?'})` }));
      } else {
        cell.appendChild(el('div', { style: 'font-size:.9vw;font-style:italic;color:var(--text-faint);margin-top:.2vh', text: TX('Ingen bud endnu', 'No bids yet') }));
      }
      grid.appendChild(cell);
    });
    box.appendChild(grid);
    return box;
  }

  // Stald-overblik i runderne: udvikling pr. stald i stedet for ren ranking.
  // Bedste hest = publikumsfavorit (får fan-boost i løbet). FLIP-animation ved overhaling.
  const ovPrev = { tops: {}, places: {} };
  function bestHorseTeamId() {
    const sorted = [...S.teams].sort((a, b) => (b.horseValue - a.horseValue) || (b.horseLevel - a.horseLevel));
    if (!sorted.length) return null;
    // Kun en favorit når én hest reelt er bedst (ikke ved dødt løb, fx i pre-season).
    if (sorted.length > 1 && sorted[0].horseValue === sorted[1].horseValue && sorted[0].horseLevel === sorted[1].horseLevel) return null;
    return sorted[0].id;
  }
  function stableOverview() {
    const ranked = S.ranking || [];
    const favId = bestHorseTeamId();
    const cols = ranked.length <= 4 ? ranked.length || 1 : Math.ceil(ranked.length / 2);
    const grid = el('div', { style: `display:grid;grid-template-columns:repeat(${Math.min(4, Math.max(2, cols))},1fr);gap:.9vw;margin-top:.6vh` });
    ranked.forEach((r) => {
      const team = S.teams.find((x) => x.id === r.teamId) || {};
      grid.appendChild(ovCard(r, team, r.teamId === favId));
    });
    requestAnimationFrame(() => animateOvertakes(grid));
    return grid;
  }
  function ovRow(icon, label, value) {
    return el('div.row.between', { style: 'font-size:1.05vw;padding:.28vh 0;border-bottom:1px dashed var(--line)' }, [
      el('span', { style: 'color:var(--text-dim)', text: `${icon} ${label}` }),
      el('span.num', { style: 'font-weight:700', text: value }),
    ]);
  }
  function ovCard(r, team, isFav) {
    const card = el('div.card', {
      'data-ov-team': r.teamId,
      style: `position:relative;display:flex;flex-direction:column;gap:.2vw;padding:.9vw 1vw;border-top:.4vw solid ${r.color ? r.color.hex : 'var(--navy)'}` + (isFav ? ';box-shadow:0 0 0 3px var(--gold), var(--shadow)' : ''),
    });
    // Header: placering + staldnavn (+ favorit-badge)
    const head = el('div.row', { style: 'align-items:center;gap:.5vw' }, [
      el('span', { style: `display:flex;align-items:center;justify-content:center;width:1.9vw;height:1.9vw;border-radius:50%;background:${r.color ? r.color.hex : 'var(--navy)'};color:#fff;font-weight:800;font-size:1vw`, text: String(r.place) }),
      el('span', { style: 'font-weight:800;font-size:1.25vw;white-space:nowrap;overflow:hidden;text-overflow:ellipsis', text: r.stableName }),
    ]);
    card.appendChild(head);
    if (isFav) card.appendChild(el('div', { style: 'font-size:.85vw;font-weight:800;color:var(--burgundy);letter-spacing:.5px', text: TX('📣 PUBLIKUMSFAVORIT — bedste hest, fan-boost i løbet', '📣 CROWD FAVOURITE — best horse, fan boost in the race') }));
    // Udvikling: hest / jockey / stald / kontant
    const dice = team.dice ? ` · 🎲 ${team.dice.min}–${team.dice.max}` : '';
    card.appendChild(ovRow('🐎', team.horseName || TX('Hest', 'Horse'), sd(r.horseValue)));
    card.appendChild(ovRow('🏇', team.jockey ? `${team.jockey.name}` : TX('Ingen jockey', 'No jockey'), team.jockey ? `🎲 ${team.dice.min}–${team.dice.max}` : '—'));
    card.appendChild(ovRow('🏠', TX('Stald', 'Stable'), sd(r.stableValue)));
    card.appendChild(ovRow('💰', TX('Staldkassen', 'Stable Fund'), sd(r.cash)));
    card.appendChild(ovRow('💼', TX('Staldværdi', 'Stable value'), sd(r.totalValue)));
    const foot = el('div.row.between', { style: 'margin-top:auto;padding-top:.35vh;align-items:baseline' }, [
      el('span', { style: 'font-size:.8vw;letter-spacing:1px;text-transform:uppercase;color:var(--text-faint)', text: TX('Løbspoint', 'Race Points') + dice }),
      el('span.num', { style: 'font-size:1.7vw;font-weight:800;color:var(--burgundy)', text: (r.racePoints || 0) + ' p' }),
    ]);
    card.appendChild(foot);
    return card;
  }
  function animateOvertakes(grid) {
    const newTops = {}; const newPlaces = {};
    (S.ranking || []).forEach((r) => { newPlaces[r.teamId] = r.place; });
    grid.querySelectorAll('[data-ov-team]').forEach((card) => {
      const id = card.getAttribute('data-ov-team');
      const rect = card.getBoundingClientRect();
      newTops[id] = { top: rect.top, left: rect.left };
      const prev = ovPrev.tops[id];
      if (prev) {
        const dx = prev.left - rect.left; const dy = prev.top - rect.top;
        if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
          card.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'translate(0,0)' }], { duration: 700, easing: 'cubic-bezier(.2,.9,.3,1.1)' });
          const prevPlace = ovPrev.places[id];
          if (prevPlace != null && newPlaces[id] < prevPlace) {
            const flash = el('div', { style: 'position:absolute;top:-1.1vw;right:.6vw;background:var(--gold);color:#fff;font-weight:800;font-size:.95vw;padding:.2vw .7vw;border-radius:999px;box-shadow:var(--shadow);z-index:3', text: TX('🏇 Overhaling!', '🏇 Overtake!') });
            card.appendChild(flash);
            flash.animate([{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'scale(1.08)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 450 });
            setTimeout(() => { flash.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400 }).onfinish = () => flash.remove(); }, 2600);
          }
        }
      }
    });
    ovPrev.tops = newTops; ovPrev.places = newPlaces;
  }

  // ---- juletema (v3.9): snefald + nissehue — ren kosmetik ----
  function ensureSnow(on) {
    let ov = document.getElementById('snowOv');
    if (!on) { if (ov) ov.remove(); return; }
    if (ov) return;
    ov = el('div', { style: 'position:fixed;inset:0;pointer-events:none;z-index:6;overflow:hidden' });
    ov.id = 'snowOv';
    for (let i = 0; i < 34; i++) {
      const s = el('span', { text: '❄' });
      s.style.cssText = `position:absolute;top:-4vh;left:${Math.random() * 100}vw;font-size:${10 + Math.random() * 16}px;color:rgba(255,255,255,.9);text-shadow:0 0 5px rgba(3,47,74,.35);animation:snowfall ${8 + Math.random() * 10}s linear ${Math.random() * 10}s infinite;`;
      ov.appendChild(s);
    }
    document.body.appendChild(ov);
  }
  const SANTA_HAT = '<svg viewBox="0 0 24 16" style="position:absolute;top:-46%;left:6%;width:72%;height:62%;transform:rotate(-14deg)"><path d="M3 12 Q10 0 20 5" fill="#B3121B" stroke="#8d0e15" stroke-width=".6"/><circle cx="20.6" cy="4.6" r="2.4" fill="#fff"/><rect x="1.4" y="10.8" width="13.6" height="3.6" rx="1.8" fill="#fff"/></svg>';

  // ---- race track (v2: levende løb med feed, events og konfetti) ----
  function raceTrack(title) {
    const race = S.race;
    const c = el('div', { style: 'display:flex;flex-direction:column;height:100%' });
    if (!race) { c.appendChild(el('h2', { text: title })); c.appendChild(el('p.lead', { text: TX('Klargør løb…', 'Preparing race…') })); return c; }
    c.id = 'raceStage';
    c.setAttribute('data-race-id', race.id);
    c.appendChild(el('div.row.between', {}, [el('h2', { text: title }), el('span.chip#raceChip', { text: '' })]));
    // v3.4: fysisk spilleplade — banen tegnes ikke; kommentator-feed + slag-status ER skærmen
    if (S.physicalBoard) {
      c.appendChild(el('div#physGrid', { style: 'display:grid;grid-template-columns:repeat(auto-fit,minmax(15vw,1fr));gap:.8vw;margin:1vh 0' }));
      c.appendChild(el('div.feedbar#raceFeed', { style: 'flex:1;font-size:1.7vw;line-height:1.55' }));
      c.appendChild(el('div#racePodium', { style: 'min-height:5vh' }));
      c.appendChild(el('div.race-banner#raceBanner'));
      return c;
    }
    const L = race.trackLength || 25;
    const marks = [5, 10, 15, 20, 25];
    const TAGW = 10; // vw — navnezone før banen
    const sw = segW(L);
    const trackWrap = el('div.track-wrap');
    const dist = el('div.dist-row', { style: `margin-left:${TAGW}vw` });
    marks.forEach((m) => dist.appendChild(el('span', { style: `left:${cellPct(m, L)}%`, text: String(m) })));
    trackWrap.appendChild(dist);
    const track = el('div.track', { style: S.teams.length > 7 ? 'gap:.35vh' : null });
    // v3.8: banehøjden skalerer med antal stalde, så ALLE baner altid er på skærmen
    // (fast 6.2vh-højde skubbede de nederste baner ud af billedet ved 8+ stalde).
    const nTeams = S.teams.length;
    const laneH = Math.min(7.2, Math.max(3.2, 68 / nTeams)); // v3.21: mere plads uden log-bjælken
    const horseH = Math.min(5, laneH * 0.92); // v3.21 (R18): større, tydeligere heste
    const xmas = S.theme === 'jul'; // v3.9: vinterbane + nissehuer
    // v3.21 (R18/F4): hvert 5. felt FARVES (ingen midterstreger), startboks FØR startstregen,
    // og et gyldent MÅLFELT efter mållinjen, så hestene kommer helt i mål.
    const cellLine = xmas ? 'rgba(3,47,74,.16)' : 'rgba(255,255,255,.22)';
    const tintCol = xmas ? 'rgba(3,47,74,.10)' : 'rgba(255,255,255,.14)';
    let tints = `linear-gradient(90deg, rgba(0,0,0,.14) 0% ${sw.toFixed(3)}%`;
    for (let m = 5; m <= L; m += 5) tints += `, transparent ${(m * sw).toFixed(3)}% ${(m * sw).toFixed(3)}%, ${tintCol} ${(m * sw).toFixed(3)}% ${((m + 1) * sw).toFixed(3)}%`;
    tints += `, transparent ${((L + 1) * sw).toFixed(3)}% ${((L + 1) * sw).toFixed(3)}%, rgba(201,162,39,.30) ${((L + 1) * sw).toFixed(3)}% 100%)`;
    S.teams.forEach((t) => {
      const laneStyle = `height:${laneH.toFixed(2)}vh` + (xmas ? ';background:#E7F0F7;border-color:#AFC9D9' : '');
      const lane = el('div.lane', { 'data-lane': t.id, style: laneStyle });
      lane.appendChild(el('div.tag', { text: laneLabel(t), style: (nTeams > 7 ? 'font-size:1.4vh;' : '') + (xmas ? 'color:#032F4A;text-shadow:none' : '') || null }));
      const dots = el('div.dots');
      const prog = (race.progress || {})[t.id] || { used: 0, allowed: race.rollsPerTeam };
      if (!race.finishMode) for (let i = 0; i < prog.allowed; i++) dots.appendChild(el('i'));
      lane.appendChild(dots);
      const course = el('div.course', { style: `left:${TAGW}vw;background-image:linear-gradient(90deg,${cellLine} 0 2px,transparent 2px), ${tints};background-size:${sw.toFixed(4)}% 100%, 100% 100%` });
      course.appendChild(el('div.startline', { style: `left:${sw.toFixed(3)}%` }));
      course.appendChild(el('div.finish', { style: `left:${((L + 1) * sw).toFixed(3)}%;right:auto` }));
      course.appendChild(el('div.roll-bubble', { style: `font-size:${Math.max(1.6, laneH * 0.42).toFixed(2)}vh` }));
      course.appendChild(el('span.overdist', { style: `position:absolute;right:.4vw;top:50%;transform:translateY(-50%);font-weight:800;z-index:4;display:none;font-size:${Math.max(1.8, laneH * 0.5).toFixed(2)}vh;color:${xmas ? '#032F4A' : '#fff'};text-shadow:0 1px 3px rgba(0,0,0,.35)` })); // felter OVER mål
      const horse = el('div.horse', { style: `width:${horseH.toFixed(2)}vh;height:${horseH.toFixed(2)}vh;margin-left:-${(horseH / 2).toFixed(2)}vh` });
      const sil = TG.tintedAsset('hest-markoer-silhuet', t.color.hex, { style: 'width:100%;height:100%;filter:drop-shadow(0 0 .25vh rgba(255,255,255,.95)) drop-shadow(0 .15vh .3vh rgba(0,0,0,.45))' }); // v3.21 (R18): tydeligere heste
      sil.classList.add('silhouette');
      horse.appendChild(sil);
      if (xmas) horse.appendChild(el('span', { html: SANTA_HAT }));
      course.appendChild(horse);
      lane.appendChild(course);
      track.appendChild(lane);
    });
    trackWrap.appendChild(track);
    const portal = el('div.goal-portal', { style: `left:calc(${TAGW}vw + (100% - ${TAGW}vw)*${(((L + 1) * sw) / 100).toFixed(4)});right:auto` });
    portal.appendChild(el('div.beam'));
    portal.appendChild(el('div.sign', { text: TX('MÅL', 'FINISH') }));
    trackWrap.appendChild(portal);
    c.appendChild(trackWrap);
    // v3.21 (R18): den blå log-bjælke udgik — alt sker på banen
    c.appendChild(el('div#racePodium', { style: 'min-height:5vh' }));
    c.appendChild(el('div.race-banner#raceBanner'));
    return c;
  }

  function laneLabel(t) {
    const fav = S.race && S.race.favoriteTeamId === t.id ? ' 📣' : '';
    const turn = S.race && S.race.rollingOpen && S.race.turnTeamId === t.id ? ' 🎲' : '';
    // v3.21 (F6): nummeret bliver stående, også når stalden har fået eget navn
    const plain = (S.lang === 'en' ? 'Stable ' : 'Stald ') + t.teamNumber;
    const name = t.stableName === plain ? t.stableName : t.teamNumber + ' · ' + t.stableName;
    return name + fav + turn;
  }

  // v3.21: banen består af L+2 segmenter — STARTBOKS (0), felt 1..L og MÅLFELT (L+1).
  function segW(trackLength) { return 100 / ((trackLength || 25) + 2); }
  function cellPct(pos, trackLength) { return (pos + 0.5) * segW(trackLength); } // midten af segmentet
  function pctFor(pos, trackLength) {
    const L = trackLength || 25;
    if (pos <= 0) return cellPct(0, L);     // (R18) hesten starter i boksen FØR startstregen
    if (pos > L) return cellPct(L + 1, L);  // (F4) i mål: hele vejen ind i MÅLFELTET
    return cellPct(pos, L);
  }

  function updateRace() {
    const race = S.race; if (!race) return;
    const chip = document.getElementById('raceChip');
    if (chip) {
      chip.className = 'chip' + (race.rollingOpen ? ' turf' : '');
      chip.id = 'raceChip';
      // v3.10: interval-rul — vis slag-runde + vindues-nedtælling
      if (race.rollingOpen && race.rollRound) {
        chip.innerHTML = '';
        chip.appendChild(el('span', { text: race.finishMode
          ? (race.finishedRound != null ? `🏁 ${TX('Målrunden er spillet!', 'The final round is complete!')}` : `🎲 ${TX('Slag-runde', 'Roll round')} ${race.rollRound} · ${TX('først forbi felt', 'first past space')} ${race.trackGoal || 25}`)
          : `🎲 ${TX('Slag-runde', 'Roll round')} ${race.rollRound}/${race.rollsPerTeam}` })); // v3.17
        if (race.rollRoundEndsAt) { chip.appendChild(el('span', { text: ' · ' })); chip.appendChild(el('span', { 'data-endsat': String(race.rollRoundEndsAt), text: TG.countdown(race.rollRoundEndsAt) })); }
      } else {
        chip.textContent = race.status === 'finished' ? TX('Afsluttet', 'Finished') : TX('Afventer start', 'Awaiting start');
      }
    }
    // v3.4: fysisk spilleplade — status-kort pr. stald (slag, felt, seneste) i stedet for banen
    const pg = document.getElementById('physGrid');
    if (pg) {
      pg.innerHTML = '';
      S.teams.forEach((t) => {
        const prog = (race.progress || {})[t.id] || { used: 0, allowed: race.rollsPerTeam };
        const pos = race.positions[t.id] || 0;
        const last = t.race && t.race.lastRoll ? '+' + t.race.lastRoll : '—';
        const box = el('div', { style: `background:#fff;border:2px solid ${teamColor(t.id)};border-radius:.8vw;padding:.7vw 1vw` });
        box.appendChild(el('div', { style: 'font-weight:800;font-size:1.25vw;white-space:nowrap;overflow:hidden;text-overflow:ellipsis', text: laneLabel(t) }));
        box.appendChild(el('div', { style: 'font-size:1.05vw;color:var(--text-dim)', text: TX('Slag ', 'Rolls ') + prog.used + (race.finishMode ? '' : '/' + prog.allowed) + ' · ' + TX('felt ', 'space ') + pos + ' · ' + TX('seneste ', 'last ') + last }));
        pg.appendChild(box);
      });
    }
    S.teams.forEach((t) => {
      const lane = document.querySelector(`[data-lane="${t.id}"]`); if (!lane) return;
      const pos = race.positions[t.id] || 0;
      const pct = pctFor(pos, race.trackLength);
      const horse = lane.querySelector('.horse');
      const bubble = lane.querySelector('.roll-bubble');
      if (horse) horse.style.left = pct + '%';
      lane.classList.toggle('galloping', !!race.rollingOpen && race.status !== 'finished');
      const tag = lane.querySelector('.tag'); if (tag) tag.textContent = laneLabel(t);
      // v3.21 (F4): i mål — vis KUN hvor mange felter hesten er over (flag og slag udgår)
      const od = lane.querySelector('.overdist');
      if (od) { if (pos > race.trackLength) { od.textContent = '+' + (pos - race.trackLength); od.style.display = 'block'; } else { od.style.display = 'none'; } }
      const prog = (race.progress || {})[t.id];
      if (prog) lane.querySelectorAll('.dots i').forEach((d, i) => d.classList.toggle('used', i < prog.used));
      const lastRoll = t.race && t.race.lastRoll;
      if (bubble) {
        bubble.style.left = pct + '%';
        if (lastRoll && pos <= race.trackLength) { bubble.textContent = '+' + lastRoll; bubble.classList.add('show'); } // v3.21 (F4): slaget skjules i mål
        else bubble.classList.remove('show');
      }
    });
    // feed (nyeste øverst)
    const feedEl = document.getElementById('raceFeed');
    const feed = race.feed || [];
    if (feedEl) {
      feedEl.innerHTML = '';
      feed.slice(-4).reverse().forEach((f) => feedEl.appendChild(el('div.fe', { text: f.text })));
      if (!feed.length) feedEl.appendChild(el('div.fe', { text: TX('Hestene står klar i boksene…', 'The horses are ready in the gates…') }));
    }
    // banner ved nye events
    const key = race.id + ':' + feed.length;
    if (window.__raceFeedKey !== key) {
      window.__raceFeedKey = key;
      const last = feed[feed.length - 1];
      if (last && (last.kind === 'event' || last.kind === 'favorite' || last.kind === 'finish')) showBanner(bannerText(last));
    }
    // resultater + konfetti
    const podium = document.getElementById('racePodium');
    if (podium) {
      podium.innerHTML = '';
      if (race.results && race.results.length) {
        // v3.4: gør mere ud af resultatet — podium m. point, Bookmakerens udbetalinger og (finale) Den Gyldne Staldkasse
        const row = el('div.row', { style: 'gap:1.4vw;margin-top:1vh;justify-content:center;flex-wrap:wrap' });
        race.results.slice(0, 3).forEach((r) => row.appendChild(el('div.chip.gold', { style: 'font-size:1.4vw;padding:.6vw 1.2vw', text: `${['🥇', '🥈', '🥉'][r.place - 1] || r.place + '.'} ${r.stableName}${r.deadHeat ? TX(' (dødt løb)', ' (dead heat)') : ''} · +${money(r.prize)} DD · +${r.points || 0} ${TX('point', 'pts')}` })));
        podium.appendChild(row);
        if ((race.settledBets || []).length) {
          const br = el('div.row', { style: 'gap:.9vw;margin-top:.8vh;justify-content:center;flex-wrap:wrap' });
          br.appendChild(el('span', { style: 'font-size:1.2vw;font-weight:800', text: S.theme === 'jul' ? TX('🎫 Julebookmakeren betaler ud:', '🎫 The Christmas bookmaker pays out:') : TX('🎫 Bookmakeren betaler ud:', '🎫 The bookmaker pays out:') }));
          race.settledBets.forEach((b) => br.appendChild(el('span.chip', { style: `font-size:1.1vw;padding:.4vw .9vw;${b.won ? 'border-color:#1d7a3c;color:#1d7a3c;font-weight:700' : 'opacity:.75'}`, text: `${b.stableName}: ${money(b.amount)} ${TX('på', 'on')} ${b.horseName} ${b.won ? '→ +' + money(b.payout) : TX('→ tabt', '→ lost')}` })));
          podium.appendChild(br);
        }
        if (race.cashBonus && race.cashBonus.length) {
          const cr = el('div.row', { style: 'gap:.9vw;margin-top:.8vh;justify-content:center;flex-wrap:wrap' });
          cr.appendChild(el('span', { style: 'font-size:1.2vw;font-weight:800', text: S.theme === 'jul' ? TX('💰 Den Gyldne Julekasse — Staldkasserne giver løbspoint:', '💰 The Golden Christmas Chest — the Stable Funds earn Race Points:') : TX('💰 Den Gyldne Staldkasse — Staldkasserne giver løbspoint:', '💰 The Golden Stable Fund — the Stable Funds earn Race Points:') }));
          race.cashBonus.forEach((cb) => cr.appendChild(el('span.chip', { style: 'font-size:1.1vw;padding:.4vw .9vw', text: `${cb.place}. ${cb.stableName} (${money(cb.cash)}) → +${cb.points} p` })));
          podium.appendChild(cr);
        }
        if (window.__confettiRace !== race.id) { window.__confettiRace = race.id; confetti(); }
      }
    }
  }

  function bannerText(f) {
    if (f.kind === 'finish') return f.text;
    if (f.kind === 'favorite') return TX('📣 Publikumsfavorit: ', '📣 Crowd favourite: ') + f.stableName + '!';
    if (f.event) return `${f.event.emoji || ''} ${f.event.label}! ${f.stableName} ${f.event.effect > 0 ? '+' : ''}${f.event.effect}`;
    return f.text;
  }

  let bannerTimer = null;
  function showBanner(text) {
    const b = document.getElementById('raceBanner'); if (!b) return;
    b.textContent = text;
    b.classList.add('show');
    if (bannerTimer) clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => b.classList.remove('show'), 2600);
  }

  function confetti() {
    const xmas = S && S.theme === 'jul';
    const colors = xmas ? ['#FFFFFF', '#EAF2F7', '#B8A993', '#DCE9F2', '#FFFFFF', '#9FBFD4'] : ['#B8A993', '#6F191E', '#032F4A', '#2A4B3B', '#6F191E', '#E9DCC8'];
    for (let i = 0; i < 90; i++) {
      const p = el('div.confetti');
      const size = 6 + Math.random() * 9;
      p.style.cssText += `left:${Math.random() * 100}vw;width:${size}px;height:${xmas ? size : size * 0.45}px;background:${colors[i % colors.length]};animation-duration:${2.4 + Math.random() * 2.4}s;animation-delay:${Math.random() * 1.4}s;border-radius:${xmas ? '50%' : '2px'};`;
      document.body.appendChild(p);
      setTimeout(() => p.remove(), 7000);
    }
  }

  // ---- leaderboard ----
  function leaderboard(title) {
    const c = el('div');
    c.appendChild(el('h1', { text: title, style: 'font-size:5vw' }));
    const box = el('div', { style: 'margin-top:1vh' });
    (S.ranking || []).forEach((r) => {
      box.appendChild(el('div.lb-row', {}, [
        el('div.badge', { style: `background:${r.color.hex}`, text: String(r.place) }),
        el('span', { text: r.stableName }),
        el('span.num', { html: `<b>${r.racePoints || 0} p</b> <span style="opacity:.55;font-size:.6em">· ${sd(r.totalValue)}</span>` }),
      ]));
    });
    c.appendChild(box);
    return c;
  }

  // ---- readiness ----
  function readiness() {
    const c = el('div');
    c.appendChild(el('h2', { text: TX(`Klar til ${DERBY()}`, `Ready for ${DERBY()}`) }));
    const grid = el('div.teamgrid', { style: 'margin-top:1vh' });
    S.teams.filter((t) => t.joined).forEach((t) => {
      const card = el('div.teamcard');
      card.appendChild(el('div.badge', { style: `background:${t.color.hex}`, text: String(t.teamNumber) }));
      card.appendChild(el('div', { style: 'flex:1' }, [el('div.tn', { text: t.stableName }), el('div.sub', { text: TX('Total ', 'Total ') + sd(t.totalValue) })]));
      card.appendChild(t.derbyLicense ? el('span.chip.turf', { text: TX('✓ Licens', '✓ Licence') }) : el('span.chip.red', { text: TX('Ingen licens', 'No licence') }));
      grid.appendChild(card);
    });
    c.appendChild(grid);
    return c;
  }

  // ---- Den Kreative Kåring (v3.5): eget punkt mellem sidste træning og finalens Paddock ----
  function creativePodiumSlide() {
    const c = el('div', { style: 'display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;text-align:center' });
    c.appendChild(el('div.eyebrow', { text: DERBY() })); // v3.18: følger temaet
    c.appendChild(el('h1', { text: TX('🎨 Den Kreative Kåring', '🎨 The Creative Awards'), style: 'font-size:5vw' }));
    const cp = S.creativePodium;
    if (!cp || !cp.length) {
      // v3.21 (B3): staldenes egne FOTOS af hest + skilt — kåringen sker ud fra galleriet
      const withPhotos = S.teams.filter((t) => t.joined && (t.photoHest || t.photoSkilt));
      c.appendChild(el('p.lead', { style: 'font-size:1.9vw;max-width:70vw;margin-top:.6vh', text: withPhotos.length
        ? TX('Staldenes egne billeder af hest og staldskilt! Løbsledelsen kårer de 3 mest kreative — alle der har afleveret, har fået løbspoint, og top 3 får bonus + Derby Dollars til Paddocken.', 'The stables\' own photos of horse and sign! The crew crowns the 3 most creative — everyone who submitted earned Race Points, and top 3 get a bonus + Derby Dollars for the Paddock.')
        : TX('Tag billeder af jeres pyntede hest og staldskilt på tabletten — de dukker op her på skærmen til kåringen!', 'Take photos of your styled horse and stable sign on the tablet — they appear here for the awards!') }));
      if (withPhotos.length) {
        const cols = Math.min(withPhotos.length, withPhotos.length > 8 ? 5 : 4);
        const gal = el('div', { style: `display:grid;grid-template-columns:repeat(${cols},1fr);gap:.8vw;margin-top:1.6vh;width:92vw` });
        withPhotos.forEach((t) => {
          const tile = el('div', { style: `background:#fff;border:.25vw solid ${t.color.hex};border-radius:1vw;padding:.4vw;box-shadow:var(--shadow)` });
          const imgs = el('div', { style: 'display:flex;gap:.3vw' });
          [['hest', t.photoHest], ['skilt', t.photoSkilt]].forEach(([kind, has]) => {
            if (has) imgs.appendChild(el('img', { src: `/api/creative-photo?code=${S.code}&team=${t.id}&kind=${kind}`, style: 'flex:1;min-width:0;height:9.5vw;object-fit:cover;border-radius:.6vw' }));
          });
          tile.appendChild(imgs);
          tile.appendChild(el('div', { style: 'font-weight:800;font-size:1vw;color:var(--navy);margin-top:.3vw;white-space:nowrap;overflow:hidden;text-overflow:ellipsis', text: t.teamNumber + ' · ' + t.stableName }));
          gal.appendChild(tile);
        });
        c.appendChild(gal);
      } else {
        const parade = el('div', { style: 'display:flex;gap:1vw;justify-content:center;margin-top:2.5vh;flex-wrap:wrap;max-width:80vw' });
        S.teams.forEach((t) => parade.appendChild(el('div.chip', { style: `border:2px solid ${t.color.hex};font-size:1.3vw;padding:.5vw 1.1vw`, text: '📷 ' + t.stableName })));
        c.appendChild(parade);
      }
    } else {
      const row = el('div.row', { style: 'gap:1.4vw;margin-top:2vh;justify-content:center;flex-wrap:wrap' });
      cp.forEach((p) => row.appendChild(el('div.chip.gold', { style: 'font-size:1.8vw;padding:.8vw 1.5vw;font-weight:800', text: `${['🥇', '🥈', '🥉'][p.place - 1] || p.place + '.'} ${p.stableName} · +${p.points} ${TX('point', 'pts')} · +${money(p.cash)} DD` })));
      c.appendChild(row);
      c.appendChild(el('p.lead', { style: 'font-size:1.9vw;margin-top:2vh', text: TX('Tillykke! Pengene står i Staldkassen — brug dem klogt i Paddocken!', 'Congratulations! The money is in your Stable Fund — spend it wisely in the Paddock!') }));
      if (window.__confettiCreative !== S.code) { window.__confettiCreative = S.code; setTimeout(confetti, 300); }
    }
    return c;
  }

  // v3.19: fælles podie — Vindercirklen OG afsløringen bruger samme opstilling (Betina)
  function podiumEl(rank, pr, hs, w) {
    const podium = el('div', { style: 'display:flex;align-items:flex-end;gap:1.6vw;justify-content:center;margin-top:2vh' });
    // klassisk podie-opstilling: 2 · 1 · 3
    [[1, 2, '🥈', hs[0]], [0, 3, '🥇', hs[1]], [2, 1, '🥉', hs[2]]].forEach(([idx, step, medal, h]) => {
      const revealed = pr >= step;
      const r = rank[idx];
      const box = el('div', { style: `width:${w};display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:.6vh` });
      box.appendChild(el('div', { style: 'font-size:2.6vw', text: medal }));
      box.appendChild(el('div', { style: `font-family:var(--font-display);font-weight:800;font-size:${revealed ? '1.8vw' : '2.6vw'};color:var(--navy);min-height:2.6vw;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:${w}`, text: revealed && r ? r.stableName : '?' }));
      if (revealed && r) box.appendChild(el('div.mini', { style: 'font-size:1.2vw', text: (r.racePoints || 0) + TX(' løbspoint', ' Race Points') }));
      const col = el('div', { style: `width:100%;height:${h}vh;background:${revealed && r ? r.color.hex : 'var(--line)'};border-radius:.8vw .8vw 0 0;display:flex;align-items:flex-start;justify-content:center;padding-top:.8vh;color:#fff;font-weight:800;font-size:2.2vw;font-family:var(--font-num,inherit);transition:background .6s`, text: String(idx + 1) });
      box.appendChild(col);
      podium.appendChild(box);
    });
    return podium;
  }

  // ---- Vindercirklen (v3.3): ceremoni-slide FØR vinderen afsløres — røber ingen placeringer ----
  function winnersCircle() {
    // v3.18 (Betina): pokal-teksten udgik — siden ER podiet. Hosten afslører
    // 3., 2. og 1. pladsen ét klik ad gangen (S.podiumReveal 0-3).
    const c = el('div', { style: 'display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;text-align:center' });
    c.appendChild(el('div.eyebrow', { text: DERBY() }));
    c.appendChild(el('h1', { text: TX('Vindercirklen', "The Winner's Circle"), style: 'font-size:4.4vw' }));
    // v3.21 (F14): beskåret og blandet ind i baggrunden — 'POKAL'-teksten og den hvide kasse er væk
    const pk = el('div', { style: 'width:9vw;height:7.4vw;margin:.8vh auto;overflow:hidden' });
    pk.appendChild(TG.assetImg('pokal', { style: 'width:100%;height:128%;object-fit:cover;object-position:center 8%;mix-blend-mode:multiply' }));
    c.appendChild(pk);
    const pr = S.podiumReveal || 0;
    const rank = S.ranking || [];
    c.appendChild(podiumEl(rank, pr, [18, 23, 15], '16vw'));
    if (pr >= 3 && window.__podiumConfetti !== S.code) { window.__podiumConfetti = S.code; setTimeout(confetti, 300); }
    return c;
  }

  // ---- final reveal (v2: guld-spotlight + konfetti) ----
  function reveal() {
    const winner = (S.ranking || [])[0];
    const c = el('div.winner-hero');
    if (!winner) return el('h1', { text: TX('Afsløring', 'The reveal') });
    const spot = el('div.spotlight');
    const horse = TG.tintedAsset('hest-silhuet', winner.color ? winner.color.hex : '#6F191E', { style: 'width:100%;height:100%' });
    const hw = el('div.heroH'); hw.appendChild(horse); spot.appendChild(hw);
    const pk = el('div.pokal', { style: 'overflow:hidden' }); pk.appendChild(TG.assetImg('pokal', { style: 'width:100%;height:126%;object-fit:cover;object-position:center 8%;mix-blend-mode:multiply' })); spot.appendChild(pk); // v3.21 (F14)
    c.appendChild(spot);
    c.appendChild(el('div.eyebrow', { text: TX(`Vinderen af ${DERBY()}`, `The winner of ${DERBY()}`) }));
    // v3.20 (Betina): vindernavn + "0 løbspoint"-teksten udgik — podiet ER afsløringen
    // og starter lige under "Vinderen af ..."-linjen, så der er luft til det hele.
    c.appendChild(podiumEl(S.ranking || [], 3, [14, 18, 11], '15vw'));
    const rest = (S.ranking || []).slice(3);
    if (rest.length) {
      const lb = el('div', { style: 'display:grid;grid-template-columns:repeat(auto-fit,minmax(20vw,1fr));gap:.4vw 1.6vw;margin:1.4vh auto 0;width:min(76vw,100%);text-align:left' });
      rest.forEach((r) => lb.appendChild(el('div.row.between', { style: 'font-size:1.45vw;padding:.35vh .9vw;background:#fff;border-radius:.5vw;border:1px solid var(--line)' }, [
        el('span', {}, [el('b', { text: r.place + '.' }), el('span', { style: `display:inline-block;width:.9vw;height:.9vw;border-radius:50%;background:${r.color ? r.color.hex : '#999'};margin:0 .5vw` }), el('span', { text: r.stableName })]),
        el('b.num', { text: (r.racePoints || 0) + ' p' }),
      ])));
      c.appendChild(lb);
    }
    if (window.__confettiReveal !== S.code) { window.__confettiReveal = S.code; setTimeout(confetti, 400); }
    return c;
  }

  // ---- debrief (refleksion med auto-data) ----
  function debrief() {
    const c = el('div');
    c.appendChild(el('div.eyebrow', { text: 'Debrief' }));
    c.appendChild(el('h2', { text: TX('Hvad skete der egentlig?', 'What actually happened?') }));
    const stats = S.debrief || [];
    const grid = el('div', { style: 'display:grid;grid-template-columns:repeat(auto-fit,minmax(18vw,1fr));gap:1vw;margin-top:1.5vh' });
    stats.forEach((s) => {
      const card = el('div.card', { style: 'padding:1vw' });
      card.appendChild(el('div.row', { style: 'align-items:center;gap:.6vw;margin-bottom:.6vh' }, [
        el('span', { style: `display:inline-block;width:1.2vw;height:1.2vw;border-radius:50%;background:${s.color.hex}` }),
        el('b', { style: 'font-size:1.3vw', text: s.stableName }),
      ]));
      [['Højeste bud', s.biggestBid], ['Byttehandler', s.trades], ['Investeret', s.invested], ['Tjent på opgaver', s.earnedTasks], ['Løbspræmier', s.racePrizes]].forEach(([k, v]) => {
        card.appendChild(el('div.row.between', { style: 'font-size:1vw;padding:.25vh 0;border-bottom:1px dashed var(--line)' }, [el('span', { style: 'color:var(--text-dim)', text: k }), el('span.num', { text: typeof v === 'number' && k !== 'Byttehandler' ? money(v) : String(v) })]));
      });
      grid.appendChild(card);
    });
    c.appendChild(grid);
    const qs = el('div', { style: 'margin-top:2.5vh' });
    qs.appendChild(el('div.eyebrow', { text: TX('Tal om det ved bordene', 'Talk about it at the tables') }));
    ['Hvem traf beslutningerne ved auktionen — og hvordan?', 'Hvornår ændrede I strategi — og hvad udløste det?', 'Da noget uventet væltede jeres plan — holdt I fast, eller lagde I om? Og hvad afgjorde det?', 'Hvad ville I gøre anderledes, hvis runde 1 kom igen?'].forEach((q, i) => {
      qs.appendChild(el('div.row', { style: 'font-size:1.7vw;padding:.6vh 0;gap:1vw' }, [el('span', { style: 'color:var(--gold);font-weight:800', text: String(i + 1) + '.' }), el('span', { text: q })]));
    });
    c.appendChild(qs);
    return c;
  }

  function teamName(id) { const t = S.teams.find((x) => x.id === id); return t ? t.stableName : '—'; }
  function teamColor(id) { const t = S.teams.find((x) => x.id === id); return t && t.color ? t.color.hex : 'var(--navy)'; }

  // ---- Lyd: musik + dansk TTS-speaker (styres af host via S.sound) ----
  const SND = { unlocked: false, players: {} };
  function sndPlayer(key, src) {
    if (!SND.players[key]) {
      const a = new Audio(src);
      a.loop = true; a.volume = 0.45;
      a.addEventListener('error', () => { a.broken = true; });
      SND.players[key] = a;
    }
    return SND.players[key];
  }
  function sndToggle(a, want) {
    if (!a || a.broken) return;
    if (want && a.paused) a.play().catch(() => { a.broken = true; });
    else if (!want && !a.paused) a.pause();
  }
  function syncSound() {
    if (!S) return;
    const snd = S.sound || {};
    const anyOn = snd.roundMusic || snd.raceMusic || snd.tts;
    let btn = document.getElementById('sndUnlock');
    if (anyOn && !SND.unlocked) {
      if (!btn) {
        btn = el('button#sndUnlock', { text: '🔊 Aktivér lyd', style: 'position:fixed;bottom:18px;right:18px;z-index:80;background:var(--navy);color:var(--on-navy);border:2px solid var(--gold);border-radius:999px;padding:12px 22px;font-size:16px;font-weight:700;cursor:pointer;box-shadow:var(--shadow-lg)' });
        btn.addEventListener('click', () => {
          SND.unlocked = true;
          // Lås både musik og TTS op med brugerens klik (browser-krav)
          Object.entries({ round: '/assets/audio/runde.mp3', race: '/assets/audio/loeb.mp3' }).forEach(([k, src]) => {
            const a = sndPlayer(k, src);
            a.play().then(() => a.pause()).catch(() => {});
          });
          if ('speechSynthesis' in window) { const u = new SpeechSynthesisUtterance(''); u.lang = 'da-DK'; speechSynthesis.speak(u); }
          btn.remove();
          syncSound();
        });
        document.body.appendChild(btn);
      }
    } else if (btn) btn.remove();
    if (!SND.unlocked) return;
    const kind = S.slide.kind;
    const inRace = ['warmup-race', 'race', 'final-race'].includes(kind) && S.race && S.race.status !== 'finished';
    const inRound = ['round', 'preseason-round'].includes(S.phase);
    sndToggle(sndPlayer('round', '/assets/audio/runde.mp3'), !!snd.roundMusic && inRound && !inRace);
    sndToggle(sndPlayer('race', '/assets/audio/loeb.mp3'), !!snd.raceMusic && inRace);
  }
  function speak(text) {
    if (!('speechSynthesis' in window)) return;
    const clean = String(text).replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '').replace(/\s+/g, ' ').trim();
    if (!clean) return;
    if (speechSynthesis.pending && speechSynthesis.speaking) return; // undgå kø-ophobning ved hurtige slag
    const u = new SpeechSynthesisUtterance(clean);
    u.lang = 'da-DK'; u.rate = 1.06; u.pitch = 1.02;
    const voice = speechSynthesis.getVoices().find((v) => v.lang && v.lang.toLowerCase().startsWith('da'));
    if (voice) u.voice = voice;
    speechSynthesis.speak(u);
  }
  function ttsRaceFeed() {
    if (!SND.unlocked || !S || !S.sound || !S.sound.tts || !S.race) return;
    const feed = S.race.feed || [];
    if (window.__ttsRace !== S.race.id) { window.__ttsRace = S.race.id; window.__ttsCount = feed.length ? feed.length - 1 : 0; }
    while (window.__ttsCount < feed.length) { speak(feed[window.__ttsCount].text); window.__ttsCount++; }
  }
  // Hooks: kør lyd-sync ved hver state-opdatering
  TG.onState(() => { syncSound(); ttsRaceFeed(); });

  // opdater countdowns hvert sekund
  setInterval(() => { document.querySelectorAll('[data-endsat]').forEach((n) => { n.textContent = TG.countdown(Number(n.getAttribute('data-endsat'))); }); }, 500);
})();
