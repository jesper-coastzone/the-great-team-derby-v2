/*
 * tasks.js — opgavelogik.
 *  - Pengeopgaver (auto-rettet): Tip en 13'er, Tidslinje, Dyst
 *  - Auktionsøvelser: penge (host godkender succes) + performance (host indtaster resultat)
 *  - Kreative opgaver + puslespil: host godkender/scorer
 */
const cfg = require('../../config/gameConfig');
const { tip13Sets, tidslinjeSets, timelineEvents, dystQuestions } = require('../../config/tasks');
const mindpuzzle = require('../../config/mindpuzzleLevels');
const { uid, now, shuffle, pick } = require('./util');
const gs = require('./gameState');
const L = (game, da, en) => ((game.settings && game.settings.lang) === 'en' ? en : da);
const isEn = (game) => (game.settings && game.settings.lang) === 'en';
const econ = require('./economy');
const perf = require('./performance');

// ---------- cooldowns ----------
function setCooldown(team, key, seconds) { team.cooldowns[key] = now() + seconds * 1000; }
function onCooldown(team, key) { return (team.cooldowns[key] || 0) > now(); }
function ensureStatus(team, id) { if (!team.taskStatus[id]) team.taskStatus[id] = { completed: false, count: 0 }; return team.taskStatus[id]; }
function ensureDuels(game) { if (!game.duels) game.duels = []; return game.duels; }
// v3.15: seneste resultat pr. opgave — vises på KL'ens staldkort i host-konsollen
function noteResult(team, taskId, text) { const st = ensureStatus(team, taskId); st.lastResult = { at: now(), text }; }

// =========================================================
//  TIP EN 13'ER  (auto-rettet, roterende sæt)
// =========================================================
function getTip13(game, team) {
  if (!game.tasksUnlocked) return { ok: false, error: L(game, 'Opgaverne åbner, når træningen starter.', 'Tasks open when the training phase starts.') };
  const st = ensureStatus(team, 'tip13');
  if (onCooldown(team, 'tip13')) return { ok: false, error: L(game, 'Tip en 13\'er er på cooldown.', 'Lucky 13 is on cooldown.') };
  // v3.9: tema-sæt — julesæt er KUN med i jule-spil; klassiske spil er uændrede
  const eligible = tip13Sets.filter((s) => !s.theme || s.theme === (game.settings && game.settings.theme));
  const set = eligible[(st.count || 0) % eligible.length];
  st.currentSetId = set.id;
  return {
    ok: true,
    setId: set.id,
    questions: set.questions.map((q, i) => ({ i, q: isEn(game) && q.qEn ? q.qEn : q.q, options: isEn(game) && q.optionsEn ? q.optionsEn : q.options })),
  };
}

// Forandringskort kan gange en opgaves belønning op (fx Tidslinjen ×2)
function taskFactor(game, taskId) {
  return (game && game.taskMultipliers && game.taskMultipliers[taskId]) || 1;
}

function submitTip13(game, team, answers) {
  if (!game.tasksUnlocked) return { ok: false, error: L(game, 'Opgaverne åbner, når træningen starter.', 'Tasks open when the training phase starts.') };
  const st = ensureStatus(team, 'tip13');
  if (onCooldown(team, 'tip13')) return { ok: false, error: L(game, 'Tip en 13\'er er på cooldown.', 'Lucky 13 is on cooldown.') };
  const set = tip13Sets.find((s) => s.id === st.currentSetId) || tip13Sets[0];
  let correct = 0;
  set.questions.forEach((q, i) => { if (Number(answers[i]) === q.correct) correct += 1; });
  const reward = Math.round(correct * cfg.moneyTasks.tip13.rewardPerCorrect * taskFactor(game, 'tip13'));
  if (reward > 0) econ.addTransaction(game, team, reward, 'task', L(game, `Tip en 13'er: ${correct}/${set.questions.length} rigtige`, `Lucky 13: ${correct}/${set.questions.length} correct`));
  st.count = (st.count || 0) + 1;
  setCooldown(team, 'tip13', cfg.moneyTasks.tip13.cooldownSeconds);
  noteResult(team, 'tip13', `${correct}/${set.questions.length} rigtige${reward ? `, +${reward} ${cfg.currencyAbbr}` : ''}`);
  gs.logEvent(game, `${team.stableName} løste Tip en 13'er (${correct} rigtige, +${reward} ${cfg.currencyAbbr}).`);
  return { ok: true, correct, total: set.questions.length, reward };
}

// =========================================================
//  TIDSLINJEN v2  (auto-rettet — på holdets EGEN tablet)
// =========================================================
// Fælles pengeopgave: tabletten trækker 5 TILFÆLDIGE numre fra puljen med 40
// nummererede begivenheder. Begivenhedsteksterne hænger KUN på de fysiske ark
// i lokalet — holdet skal ud og finde numrene, tilbage og lægge dem i
// kronologisk rækkefølge. Årstal (facit) forlader aldrig serveren.
function getTidslinje(game, team) {
  if (!game.tasksUnlocked) return { ok: false, error: L(game, 'Opgaverne åbner, når træningen starter.', 'Tasks open when the training phase starts.') };
  const st = ensureStatus(team, 'tidslinje');
  const cdLeft = onCooldown(team, 'tidslinje') ? Math.ceil((team.cooldowns.tidslinje - now()) / 1000) : 0;
  const perDraw = cfg.moneyTasks.tidslinje.cardsPerDraw || 5;
  // Behold igangværende træk, indtil det er afleveret — ellers kan man fiske efter lette træk
  if (!st.currentDraw || !st.currentDraw.length) {
    st.currentDraw = shuffle(timelineEvents.map((e) => e.n)).slice(0, perDraw);
  }
  return {
    ok: true,
    cards: st.currentDraw.slice().sort((a, b) => a - b),
    nextReward: Math.round(((cfg.moneyTasks.tidslinje.rewardPerCorrectCard || 0) * perDraw + (cfg.moneyTasks.tidslinje.bonusAllCorrect || 0)) * taskFactor(game, 'tidslinje')), cooldownLeft: cdLeft,
    rewardPerCorrectCard: Math.round((cfg.moneyTasks.tidslinje.rewardPerCorrectCard || 0) * taskFactor(game, 'tidslinje')),
  };
}

function submitTidslinje(game, team, orderedNumbers) {
  if (!game.tasksUnlocked) return { ok: false, error: L(game, 'Opgaverne åbner, når træningen starter.', 'Tasks open when the training phase starts.') };
  if (onCooldown(team, 'tidslinje')) return { ok: false, error: L(game, 'Tidslinjen er på cooldown.', 'The Timeline is on cooldown.') };
  const st = ensureStatus(team, 'tidslinje');
  const draw = st.currentDraw || [];
  if (!draw.length) return { ok: false, error: L(game, 'Hent opgaven igen.', 'Fetch the task again.') };
  const submitted = (orderedNumbers || []).map(Number);
  if (submitted.length !== draw.length || submitted.some((n) => !draw.includes(n))) {
    return { ok: false, error: L(game, 'Angiv rækkefølgen af alle jeres kort.', 'Enter the order of all your cards.') };
  }
  const byN = new Map(timelineEvents.map((e) => [e.n, e]));
  const correctOrder = draw.slice().sort((a, b) => byN.get(a).year - byN.get(b).year);
  // v3.8: "tættest på" belønnes — tæl kort på rigtig plads og betal pr. kort + bonus for alt rigtigt
  const correctCount = submitted.reduce((acc, n, i) => acc + (n === correctOrder[i] ? 1 : 0), 0);
  const success = correctCount === correctOrder.length;
  st.count = (st.count || 0) + 1;
  st.currentDraw = null; // nyt tilfældigt træk næste gang — uanset udfald
  setCooldown(team, 'tidslinje', cfg.moneyTasks.tidslinje.cooldownSeconds);
  const tcfg = cfg.moneyTasks.tidslinje;
  let reward = Math.round(((tcfg.rewardPerCorrectCard || 0) * correctCount + (success ? tcfg.bonusAllCorrect || 0 : 0)) * taskFactor(game, 'tidslinje'));
  if (!reward && !success) reward = tcfg.rewardOnFail || 0;
  if (reward) econ.addTransaction(game, team, reward, 'task', L(game, `Tidslinjen: ${correctCount}/${correctOrder.length} rigtige`, `The Timeline: ${correctCount}/${correctOrder.length} correct`));
  noteResult(team, 'tidslinje', `${correctCount}/${correctOrder.length} på rigtig plads${reward ? `, +${reward} ${cfg.currencyAbbr}` : ''}`);
  gs.logEvent(game, `${team.stableName} forsøgte Tidslinjen (${correctCount}/${correctOrder.length} rigtige${reward ? `, +${reward} ${cfg.currencyAbbr}` : ''}).`);
  const res = { ok: true, success, reward, correctCount, total: correctOrder.length };
  if (success) {
    res.correctCards = correctOrder;
    res.correctLabels = correctOrder.map((n) => (isEn(game) && byN.get(n).labelEn) || byN.get(n).label);
  }
  return res;
}

// =========================================================
//  DYST  (hold mod hold, estimering, nærmeste vinder)
// =========================================================
function challengeDuel(game, fromTeam, toTeamId) {
  if (!game.tasksUnlocked) return { ok: false, error: L(game, 'Opgaverne åbner, når træningen starter.', 'Tasks open when the training phase starts.') };
  ensureDuels(game);
  if (onCooldown(fromTeam, 'dyst')) return { ok: false, error: L(game, 'Dyst er på cooldown.', 'The Duel is on cooldown.') };
  const toTeam = gs.getTeam(game, toTeamId);
  if (!toTeam) return { ok: false, error: L(game, 'Ukendt modstander.', 'Unknown opponent.') };
  if (toTeam.id === fromTeam.id) return { ok: false, error: L(game, 'I kan ikke udfordre jer selv.', 'You cannot challenge yourselves.') };
  const existing = game.duels.find((d) => ['pending', 'active'].includes(d.status) &&
    [d.fromTeamId, d.toTeamId].includes(fromTeam.id));
  if (existing) return { ok: false, error: L(game, 'I har allerede en aktiv dyst.', 'You already have an active duel.') };
  const duel = {
    id: uid('duel'), fromTeamId: fromTeam.id, toTeamId,
    fromStable: fromTeam.stableName, toStable: toTeam.stableName,
    status: 'pending', createdAt: now(),
    questions: [], answers: {}, winnerTeamId: null,
  };
  game.duels.unshift(duel);
  gs.logEvent(game, `${fromTeam.stableName} udfordrede ${toTeam.stableName} til dyst.`);
  return { ok: true, duel };
}

function respondDuel(game, team, duelId, accept) {
  ensureDuels(game);
  const duel = game.duels.find((d) => d.id === duelId);
  if (!duel) return { ok: false, error: L(game, 'Dysten findes ikke.', 'The duel does not exist.') };
  if (duel.toTeamId !== team.id) return { ok: false, error: L(game, 'Kun den udfordrede kan svare.', 'Only the challenged stable can respond.') };
  if (duel.status !== 'pending') return { ok: false, error: L(game, 'Dysten er ikke længere aktiv.', 'The duel is no longer active.') };
  if (!accept) { duel.status = 'declined'; return { ok: true, duel }; }
  const n = cfg.moneyTasks.dyst.questionsPerDuel;
  // v3.18: friske spørgsmål pr. spil — allerede brugte spørgsmål gentages først,
  // når hele puljen har været i spil (Betina 9/12: duel nr. 2 gentog duel nr. 1's)
  game.usedDystQ = game.usedDystQ || [];
  let freshIdx = dystQuestions.map((q, i) => i).filter((i) => !game.usedDystQ.includes(i));
  if (freshIdx.length < n) { game.usedDystQ = []; freshIdx = dystQuestions.map((q, i) => i); }
  const picked = shuffle(freshIdx).slice(0, n);
  picked.forEach((i) => game.usedDystQ.push(i));
  duel.questions = picked.map((i) => dystQuestions[i]).map((q) => ({ q: isEn(game) && q.qEn ? q.qEn : q.q, unit: (isEn(game) && q.unitEn) || q.unit, answer: q.answer }));
  duel.status = 'active';
  duel.answers = {};
  gs.logEvent(game, `Dyst mellem ${duel.fromStable} og ${duel.toStable} er i gang.`);
  return { ok: true, duel };
}

function submitDuel(game, team, duelId, answers) {
  if (!game.tasksUnlocked) return { ok: false, error: L(game, 'Opgaverne åbner, når træningen starter.', 'Tasks open when the training phase starts.') };
  const duel = (game.duels || []).find((d) => d.id === duelId);
  if (!duel) return { ok: false, error: L(game, 'Dysten findes ikke.', 'The duel does not exist.') };
  if (![duel.fromTeamId, duel.toTeamId].includes(team.id)) return { ok: false, error: L(game, 'I er ikke med i dysten.', 'You are not part of this duel.') };
  if (duel.status !== 'active') return { ok: false, error: L(game, 'Dysten er ikke aktiv.', 'The duel is not active.') };
  duel.answers[team.id] = answers.map(Number);
  // begge svaret?
  if (duel.answers[duel.fromTeamId] && duel.answers[duel.toTeamId]) resolveDuel(game, duel);
  return { ok: true, duel: sanitizeDuel(duel, team.id) };
}

function resolveDuel(game, duel) {
  const a = duel.answers[duel.fromTeamId];
  const b = duel.answers[duel.toTeamId];
  let winsA = 0, winsB = 0;
  duel.questions.forEach((q, i) => {
    const da = Math.abs((a[i] ?? Infinity) - q.answer);
    const db = Math.abs((b[i] ?? Infinity) - q.answer);
    if (da < db) winsA += 1; else if (db < da) winsB += 1;
  });
  const from = gs.getTeam(game, duel.fromTeamId);
  const to = gs.getTeam(game, duel.toTeamId);
  const cfgd = cfg.moneyTasks.dyst;
  let winner = null;
  if (winsA > winsB) winner = from; else if (winsB > winsA) winner = to;
  duel.winsA = winsA; duel.winsB = winsB;
  if (winner) {
    const loser = winner === from ? to : from;
    duel.winnerTeamId = winner.id;
    if (cfgd.rewardWinner) econ.addTransaction(game, winner, Math.round(cfgd.rewardWinner * taskFactor(game, 'dyst')), 'task', L(game, 'Vandt dyst', 'Won the duel'));
    if (cfgd.rewardLoser) econ.addTransaction(game, loser, cfgd.rewardLoser, 'task', L(game, 'Tabte dyst', 'Lost the duel'));
  }
  duel.status = 'resolved';
  setCooldown(from, 'dyst', cfgd.cooldownSeconds);
  setCooldown(to, 'dyst', cfgd.cooldownSeconds);
  if (from) noteResult(from, 'dyst', winner ? (winner === from ? `Vandt dysten mod ${duel.toStable} (${winsA}-${winsB})` : `Tabte dysten mod ${duel.toStable} (${winsA}-${winsB})`) : `Uafgjort mod ${duel.toStable} (${winsA}-${winsB})`);
  if (to) noteResult(to, 'dyst', winner ? (winner === to ? `Vandt dysten mod ${duel.fromStable} (${winsB}-${winsA})` : `Tabte dysten mod ${duel.fromStable} (${winsB}-${winsA})`) : `Uafgjort mod ${duel.fromStable} (${winsB}-${winsA})`);
  gs.logEvent(game, `Dyst afgjort: ${winner ? winner.stableName + ' vandt' : 'uafgjort'} (${winsA}-${winsB}).`);
}

function sanitizeDuel(duel, forTeamId) {
  return {
    id: duel.id, status: duel.status,
    fromTeamId: duel.fromTeamId, toTeamId: duel.toTeamId,
    fromStable: duel.fromStable, toStable: duel.toStable,
    questions: duel.questions.map((q) => ({ q: q.q, unit: q.unit })), // skjul facit
    submitted: {
      [duel.fromTeamId]: !!(duel.answers && duel.answers[duel.fromTeamId]),
      [duel.toTeamId]: !!(duel.answers && duel.answers[duel.toTeamId]),
    },
    winnerTeamId: duel.winnerTeamId, winsA: duel.winsA, winsB: duel.winsB,
    // afsløret facit efter resolution
    reveal: duel.status === 'resolved' ? duel.questions.map((q) => q.answer) : null,
    // v3.2: begge staldes svar afsløres også — så man kan se, hvem der var tættest på
    answers: duel.status === 'resolved' ? duel.answers : null,
  };
}

function duelsForTeam(game, teamId) {
  return (game.duels || [])
    .filter((d) => [d.fromTeamId, d.toTeamId].includes(teamId) && ['pending', 'active', 'resolved'].includes(d.status))
    .slice(0, 5)
    .map((d) => sanitizeDuel(d, teamId));
}

// =========================================================
//  AUKTIONSØVELSER — officielle forsøg (host godkender)
// =========================================================
function requestExerciseAttempt(game, team, exerciseId, meta = {}) {
  if (!game.tasksUnlocked) return { ok: false, error: L(game, 'Opgaverne åbner, når træningen starter.', 'Tasks open when the training phase starts.') };
  // v3: FRIE STATIONER — alle stalde kan forsøge alle stationer (ingen ejerskab).
  // Involverings-reglen håndhæves fysisk af Løbslederen: hele stalden skal være samlet.
  const ex = gs.exerciseById(game, exerciseId);
  if (!ex) return { ok: false, error: L(game, 'Ukendt station.', 'Unknown station.') };
  if (onCooldown(team, exerciseId)) return { ok: false, error: L(game, 'Stationen er på cooldown.', 'The station is on cooldown.') };
  const st = ensureStatus(team, exerciseId);
  st.pending = true;
  st.pendingKind = ex.category === 'money' ? 'auction-money' : 'auction-performance';
  st.pendingMeta = { exerciseName: ex.name, category: ex.category, ...meta };
  gs.logEvent(game, `${team.stableName} bad om officielt forsøg: ${ex.name}.`);
  return { ok: true };
}

// =========================================================
//  MIND PUZZLE (Horse Academy) — auto-godkendelse på tablet
//  Kontrolspørgsmål genereres ud fra løsningen og kan kun
//  besvares, hvis holdet fysisk har bygget banen korrekt.
// =========================================================
const MP_PENALTY_SECONDS = (cfg.mindpuzzleAuto && cfg.mindpuzzleAuto.penaltyCooldownSeconds) || 60;
const MP_QUESTIONS_PER_CHECK = (cfg.mindpuzzleAuto && cfg.mindpuzzleAuto.questionsPerCheck) || 2;

function mpCurrentLevel(team) {
  const idx = team.mindPuzzleLevel || 0;
  return mindpuzzle.LEVELS[idx] || null;
}

function mpBuildQuestion(levelDef, q, game) {
  if (q.gate) {
    return {
      type: 'gate',
      text: L(game, 'Ved hvilket bogstav på banens kant står den røde bom?', 'At which letter on the edge of the board is the red bar?'),
      options: mindpuzzle.GATE_LETTERS.map((l) => ({ id: l, label: l })),
    };
  }
  // Farvemuligheder: farver der faktisk indgår i løsningen (kan ikke udelukkes
  // ud fra opgavekortet) — suppleret op til 4 hvis niveauet har få farver.
  const wrong = shuffle(levelDef.colors.filter((c) => c !== q.correct)).slice(0, 3);
  while (wrong.length < 3) {
    const extra = shuffle(Object.keys(mindpuzzle.COLOR_LABELS).filter((c) => c !== q.correct && !wrong.includes(c)))[0];
    wrong.push(extra);
  }
  const options = shuffle([q.correct, ...wrong]);
  return {
    type: 'color',
    text: L(game, `Hvilken forhindring står tættest på bogstavet ${q.letter} på jeres bane?`, `Which obstacle is closest to the letter ${q.letter} on your course?`),
    options: options.map((c) => ({ id: c, label: (isEn(game) ? mindpuzzle.COLOR_LABELS_EN : mindpuzzle.COLOR_LABELS)[c] })),
  };
}

// Hent nuværende niveau + friske kontrolspørgsmål (uden facit!)
// v2: FÆLLES pengeopgave — alle hold har adgang hele tiden (ingen ejerskabskrav).
function getMindPuzzle(game, team) {
  if (!game.tasksUnlocked) return { ok: false, error: L(game, 'Opgaverne åbner, når træningen starter.', 'Tasks open when the training phase starts.') };
  const levelDef = mpCurrentLevel(team);
  if (!levelDef) return { ok: true, done: true, totalLevels: mindpuzzle.LEVELS.length };
  const cdLeft = onCooldown(team, 'mindpuzzle') ? Math.ceil((team.cooldowns.mindpuzzle - now()) / 1000) : 0;

  // Træk tilfældige spørgsmål og gem de valgte indexer på holdet (server-side facit)
  const qIdx = shuffle(levelDef.questions.map((_, i) => i)).slice(0, MP_QUESTIONS_PER_CHECK);
  const st = ensureStatus(team, 'mindpuzzle');
  st.mpQuestionIdx = qIdx;

  return {
    ok: true,
    level: levelDef.level,
    totalLevels: mindpuzzle.LEVELS.length,
    tier: levelDef.tier,
    book: levelDef.book,
    image: `/assets/mindpuzzle/challenge-${String(levelDef.book).padStart(2, '0')}.jpg`,
    nextReward: Math.round((((cfg.moneyTasks.mindpuzzle && cfg.moneyTasks.mindpuzzle.rewardPerLevel) || 300)) * taskFactor(game, 'mindpuzzle')),
    cooldownLeft: cdLeft,
    questions: qIdx.map((i) => mpBuildQuestion(levelDef, levelDef.questions[i], game)),
  };
}

// Tjek svar. Rigtigt → belønning + næste niveau. Forkert → straf-cooldown.
function submitMindPuzzle(game, team, answers) {
  if (!game.tasksUnlocked) return { ok: false, error: L(game, 'Opgaverne åbner, når træningen starter.', 'Tasks open when the training phase starts.') };
  if (onCooldown(team, 'mindpuzzle')) return { ok: false, error: L(game, 'Mind Puzzle er på cooldown.', 'Mind Puzzle is on cooldown.') };
  const levelDef = mpCurrentLevel(team);
  if (!levelDef) return { ok: false, error: L(game, 'Alle niveauer er gennemført!', 'All levels are complete!') };
  const st = ensureStatus(team, 'mindpuzzle');
  const qIdx = st.mpQuestionIdx || [];
  if (!qIdx.length || !Array.isArray(answers) || answers.length !== qIdx.length) {
    return { ok: false, error: L(game, 'Hent spørgsmålene igen.', 'Fetch the questions again.') };
  }

  const allCorrect = qIdx.every((qi, i) => {
    const q = levelDef.questions[qi];
    return String(answers[i]) === String(q.correct);
  });
  st.mpQuestionIdx = null;

  if (!allCorrect) {
    setCooldown(team, 'mindpuzzle', MP_PENALTY_SECONDS);
    noteResult(team, 'mindpuzzle', `Niveau ${levelDef.level}: kontrol fejlede`);
    gs.logEvent(game, `${team.stableName}: Mind Puzzle niveau ${levelDef.level} — kontrol fejlede (${MP_PENALTY_SECONDS}s pause).`);
    return { ok: true, approved: false, penaltySeconds: MP_PENALTY_SECONDS };
  }

  const mpCfg = cfg.moneyTasks.mindpuzzle || {};
  const reward = Math.round((mpCfg.rewardPerLevel || 300) * taskFactor(game, 'mindpuzzle')); // fast belønning — banerne bliver sværere af sig selv
  econ.addTransaction(game, team, reward, 'task', L(game, `Mind Puzzle niveau ${levelDef.level} godkendt`, `Mind Puzzle level ${levelDef.level} approved`));
  team.mindPuzzleLevel = (team.mindPuzzleLevel || 0) + 1;
  setCooldown(team, 'mindpuzzle', mpCfg.cooldownSeconds || 300);
  noteResult(team, 'mindpuzzle', `Niveau ${levelDef.level} godkendt, +${reward} ${cfg.currencyAbbr}`);
  const done = team.mindPuzzleLevel >= mindpuzzle.LEVELS.length;
  gs.logEvent(game, `${team.stableName} løste Mind Puzzle niveau ${levelDef.level} (${levelDef.tier}) — auto-godkendt (+${reward} ${cfg.currencyAbbr})${done ? '. ALLE 20 NIVEAUER FULDFØRT!' : ''}`);
  return { ok: true, approved: true, reward, level: levelDef.level, done };
}

// =========================================================
//  ALTID-TILGÆNGELIGE (puslespil + kreative) — team beder om godkendelse
// =========================================================
function requestTaskApproval(game, team, taskId) {
  if (!game.tasksUnlocked) return { ok: false, error: L(game, 'Opgaverne åbner, når træningen starter.', 'Tasks open when the training phase starts.') };
  const st = ensureStatus(team, taskId);
  if (st.completed && taskId === 'puzzle') return { ok: false, error: L(game, 'Puslespillet er allerede godkendt.', 'The puzzle is already approved.') };
  st.pending = true;
  st.pendingKind = 'always';
  gs.logEvent(game, `${team.stableName} bad om godkendelse: ${taskId}.`);
  return { ok: true };
}

// =========================================================
//  HOST-side: resolvér godkendelser
// =========================================================
function hostResolveApproval(game, teamId, taskId, approve, extra = {}) {
  const team = gs.getTeam(game, teamId);
  if (!team) return { ok: false, error: 'Ukendt hold.' };
  const st = ensureStatus(team, taskId);
  // v3.15: stations-godkendelse uden ventende anmodning afvises — et dobbeltklik må
  // ikke udbetale to gange og forringe den aftagende belønning (agent-review 9/12)
  if (approve && gs.exerciseById(game, taskId) && !st.pending) return { ok: false, error: 'Ingen ventende anmodning fra stalden.' };
  st.pending = false;
  const kind = st.pendingKind;
  st.pendingKind = null; st.pendingMeta = null;

  if (!approve) { gs.logEvent(game, `Host afviste ${taskId} for ${team.stableName}.`); return { ok: true, approved: false }; }

  const ex = gs.exerciseById(game, taskId);
  if (ex && ex.category === 'money') {
    const reward = gs.nextMoneyReward(ex, team); // v3: aftagende belønning PR. STALD
    econ.addTransaction(game, team, reward, 'exercise', `${(isEn(game) && ex.nameEn) || ex.name}: ${L(game, 'godkendt', 'approved')}`);
    ex.successCount += 1;
    team.stationSuccess = team.stationSuccess || {};
    team.stationSuccess[ex.id] = (team.stationSuccess[ex.id] || 0) + 1;
    if (ex.progressive) team.mindPuzzleLevel = (team.mindPuzzleLevel || 0) + 1;
    ex.resultHistory.push({ teamId: team.id, reward, at: now() });
    setCooldown(team, ex.id, ex.cooldownSeconds || cfg.auctionExerciseCooldownSeconds);
    noteResult(team, ex.id, `Godkendt, +${reward} ${cfg.currencyAbbr}`);
    gs.logEvent(game, `${team.stableName}: ${ex.name} godkendt (+${reward} ${cfg.currencyAbbr}).`);
    return { ok: true, approved: true, reward };
  }

  if (ex && ex.category !== 'money') {
    // performance: extra.level (pass/bronze/silver/gold) ELLER extra.value → level
    let level = extra.level;
    if (!level && extra.value != null) level = perf.scoreToLevel(ex, Number(extra.value));
    if (!level) return { ok: false, error: 'Angiv resultatniveau (pass/bronze/silver/gold).' };
    const points = perf.resultLevelToPoints(level);
    const which = ex.category === 'jockey' ? 'jockey' : 'horse';
    perf.addPerformancePoints(game, team, which, points);
    // Kontant udbetaling pr. medalje — balancerer performance mod penge-øvelser
    const payout = (cfg.performanceRewards || {})[level] || 0;
    if (payout) econ.addTransaction(game, team, payout, 'exercise', `${ex.name}: ${level}`);
    ex.resultHistory.push({ teamId: team.id, level, points, at: now() });
    setCooldown(team, ex.id, ex.cooldownSeconds || 60);
    noteResult(team, ex.id, `${level} (+${points} ${which}-point${payout ? `, +${payout} ${cfg.currencyAbbr}` : ''})`);
    gs.logEvent(game, `${team.stableName}: ${ex.name} = ${level} (+${points} ${which}-point${payout ? `, +${payout} ${cfg.currencyAbbr}` : ''}).`);
    return { ok: true, approved: true, level, points, payout };
  }

  // v3.1: Puslespil = DD efter procent samlet (600 pr. 25 % + 600 bonus ved 100 %)
  if (taskId === 'puzzle') {
    if (st.completed) return { ok: false, error: L(game, 'Puslespillet er allerede godkendt.', 'The puzzle is already approved.') };
    const pct = Math.max(0, Math.min(100, Math.round((extra.percent != null ? Number(extra.percent) : 100) / 25) * 25));
    if (!pct) return { ok: false, error: 'Angiv procent (25/50/75/100).' };
    const per25 = cfg.puzzle.rewardPer25 || 600;
    const payout = per25 * (pct / 25) + (pct === 100 ? (cfg.puzzle.rewardFullBonus || 600) : 0);
    st.completed = true;
    econ.addTransaction(game, team, payout, 'task', L(game, `Puslespil: ${pct} % samlet`, `Puzzle: ${pct}% built`));
    noteResult(team, 'puzzle', `${pct} % samlet, +${payout} ${cfg.currencyAbbr}`);
    gs.logEvent(game, `${team.stableName}: puslespil ${pct} % → +${payout} ${cfg.currencyAbbr}.`);
    return { ok: true, approved: true, percent: pct, payout };
  }
  // kreative — markér fuldført (kåring før finalen giver løbspoint-bonus)
  st.completed = true;
  // v3.1: "finaleklar" = pynt hest + staldskilt godkendt (mangler den, koster det slag i finalen)
  const ts = team.taskStatus || {};
  if ((ts.horseStyling && ts.horseStyling.completed) && (ts.stableSign && ts.stableSign.completed)) team.derbyLicense = true;
  noteResult(team, taskId, 'Markeret fuldført af løbsledelsen');
  gs.logEvent(game, `${team.stableName}: ${taskId} markeret fuldført.`);
  return { ok: true, approved: true };
}

// v3.15: KL kan afbryde en hængende dyst — den reelle "fanget"-tilstand i koden:
// et hold med en pending/aktiv dyst kan ikke starte en ny (agent-review 9/12).
function hostCancelDuel(game, duelId) {
  const duel = (game.duels || []).find((d) => d.id === duelId);
  if (!duel) return { ok: false, error: 'Dysten findes ikke.' };
  if (!['pending', 'active'].includes(duel.status)) return { ok: false, error: 'Dysten er allerede afgjort.' };
  duel.status = 'cancelled';
  const from = gs.getTeam(game, duel.fromTeamId);
  const to = gs.getTeam(game, duel.toTeamId);
  for (const t of [from, to]) if (t) { delete t.cooldowns.dyst; noteResult(t, 'dyst', 'Dysten blev afbrudt af løbsledelsen'); }
  gs.logEvent(game, `Dysten mellem ${duel.fromStable} og ${duel.toStable} blev afbrudt af løbsledelsen.`);
  return { ok: true };
}

// =========================================================
//  v3.1: LØBSLEDER-TABLET — stationer godkendes på stedet
// =========================================================
// v3.19 (Betina): facitliste til host-konsollen — løsningerne på de auto-rettede
// opgaver, pr. stald. Sendes KUN til hosten (host:solutions kræver host-login).
function buildSolutions(game) {
  const en = isEn(game);
  const theme = game.settings && game.settings.theme;
  const eligible = tip13Sets.filter((s) => !s.theme || s.theme === theme);
  const byN = new Map(timelineEvents.map((e) => [e.n, e]));
  const colorLabels = en ? mindpuzzle.COLOR_LABELS_EN : mindpuzzle.COLOR_LABELS;
  const teams = game.teams.filter((t) => t.joined).map((t) => {
    const ts = t.taskStatus || {};
    const st13 = ts.tip13 || {};
    const set = tip13Sets.find((s) => s.id === st13.currentSetId) || eligible[(st13.count || 0) % eligible.length];
    const draw = ((ts.tidslinje || {}).currentDraw || []).slice();
    const tidslinje = draw.length
      ? draw.sort((a, b) => byN.get(a).year - byN.get(b).year).map((n) => ({ n, year: byN.get(n).year, label: (en && byN.get(n).labelEn) || byN.get(n).label }))
      : null;
    const levelDef = mpCurrentLevel(t);
    const mp = levelDef ? {
      level: levelDef.level, book: levelDef.book,
      answers: levelDef.questions.map((q) => q.gate
        ? (en ? `Red bar at letter ${q.correct}` : `Rød bom ved bogstav ${q.correct}`)
        : (en ? `Closest to ${q.letter}: ` : `Tættest på ${q.letter}: `) + (colorLabels[q.correct] || q.correct)),
    } : null;
    return {
      teamId: t.id, teamNumber: t.teamNumber, stableName: t.stableName,
      tip13: { setId: set.id, questions: set.questions.map((q) => ({ q: (en && q.qEn) || q.q, answer: ((en && q.optionsEn) || q.options)[q.correct] })) },
      tidslinje, mindpuzzle: mp,
    };
  });
  const duels = (game.duels || []).filter((d) => d.status === 'active' && d.questions && d.questions.length).map((d) => ({
    label: `${d.fromStable} vs. ${d.toStable}`,
    questions: d.questions.map((q) => ({ q: q.q, answer: q.answer, unit: q.unit || '' })),
  }));
  return { ok: true, teams, duels };
}

function stationOverview(game) {
  const en = (game.settings && game.settings.lang) === 'en';
  const hidden = (game.disabled && game.disabled.exercises) || [];
  const stations = (game.auctionExercisePool || []).filter((e) => e.category === 'money' && !hidden.includes(e.id))
    .map((e) => ({ id: e.id, name: (en && e.nameEn) || e.name, short: (en && e.shortEn) || e.short }));
  const teams = game.teams.filter((t) => t.joined).map((t) => ({ id: t.id, stableName: t.stableName, teamNumber: t.teamNumber, color: t.color }));
  const matrix = {};
  game.teams.forEach((t) => {
    matrix[t.id] = {};
    stations.forEach((s) => {
      const ex = game.auctionExercisePool.find((e) => e.id === s.id);
      // v3.2: samme tæller som teamets tablet (gs.nextMoneyReward) — team.stationSuccess
      const count = (t.stationSuccess || {})[s.id] || 0;
      const r = ex.reward || {};
      const next = r.decreasePercent ? Math.max(r.min || 0, Math.round(((r.start || 0) * Math.pow(1 - r.decreasePercent / 100, count)) / 10) * 10) : Math.max(r.min || 0, (r.start || 0) - count * (r.decreasePerSuccess || 0)); // v3.4: -10 % pr. succes
      const cdLeft = onCooldown(t, s.id) ? Math.ceil((t.cooldowns[s.id] - now()) / 1000) : 0;
      matrix[t.id][s.id] = { nextReward: next, cooldownLeft: cdLeft, successes: count };
    });
  });
  // v3.2: puslespillets status pr. stald — godkendes på løbslederens tablet
  const puzzle = {};
  game.teams.forEach((t) => {
    const st = (t.taskStatus || {}).puzzle || {};
    puzzle[t.id] = { pending: !!st.pending, completed: !!st.completed };
  });
  // v3.8: runde-nedtælling med til løbslederens tablet, så den kan følges udenfor
  const roundTimer = game.timers && game.timers.round ? { endsAt: game.timers.round.endsAt } : null;
  return { ok: true, now: Date.now(), stations, teams, matrix, puzzle, tasksUnlocked: !!game.tasksUnlocked, roundTimer, currentRound: game.currentRound || 0, phase: game.currentPhase || null }; // v3.21 (F2): serverklokke med
}

function resolveStationAttempt(game, teamId, exerciseId, passed) {
  if (!game.tasksUnlocked) return { ok: false, error: L(game, 'Opgaverne åbner, når træningen starter.', 'Tasks open when the training phase starts.') };
  const team = gs.getTeam(game, teamId);
  if (!team) return { ok: false, error: 'Ukendt stald.' };
  const ex = (game.auctionExercisePool || []).find((e) => e.id === exerciseId);
  if (!ex) return { ok: false, error: 'Ukendt station.' };
  if (onCooldown(team, exerciseId)) {
    const left = Math.ceil((team.cooldowns[exerciseId] - now()) / 1000);
    return { ok: false, error: L(game, `${team.stableName} har cooldown (${left}s tilbage).`, `${team.stableName} is on cooldown (${left}s left).`) };
  }
  setCooldown(team, exerciseId, ex.cooldownSeconds || 300);
  if (!passed) {
    gs.logEvent(game, `${team.stableName}: ${ex.name} — ikke bestået (cooldown startet).`);
    return { ok: true, passed: false };
  }
  // v3.2: brug team.stationSuccess som fælles tæller (samme som teamets tablet-visning)
  team.stationSuccess = team.stationSuccess || {};
  const count = team.stationSuccess[exerciseId] || 0;
  const r = ex.reward || {};
  const payout = r.decreasePercent ? Math.max(r.min || 0, Math.round(((r.start || 0) * Math.pow(1 - r.decreasePercent / 100, count)) / 10) * 10) : Math.max(r.min || 0, (r.start || 0) - count * (r.decreasePerSuccess || 0)); // v3.4: -10 % pr. succes
  team.stationSuccess[exerciseId] = count + 1;
  ex.successCount = (ex.successCount || 0) + 1;
  econ.addTransaction(game, team, payout, 'exercise', L(game, `${ex.name}: bestået`, `${(game.settings.lang === 'en' && ex.nameEn) || ex.name}: passed`));
  gs.logEvent(game, `${team.stableName}: ${ex.name} bestået (+${payout} ${cfg.currencyAbbr}).`);
  return { ok: true, passed: true, payout };
}

// Host giver kreativ bonus (showcase)
function setCreativeBonus(game, teamId, taskId, amount) {
  const team = gs.getTeam(game, teamId);
  if (!team) return { ok: false, error: 'Ukendt hold.' };
  amount = Math.round(amount) || 0;
  if (cfg.creative.bonusAsStableValue) team.stableValue += amount;
  else econ.addTransaction(game, team, amount, 'creative', L(game, 'Kreativ bonus', 'Creative bonus'));
  gs.logEvent(game, `${team.stableName} fik kreativ bonus (+${amount}) for ${taskId}.`);
  return { ok: true };
}

module.exports = {
  onCooldown, setCooldown,
  getTip13, submitTip13, getTidslinje, submitTidslinje,
  challengeDuel, respondDuel, submitDuel, duelsForTeam,
  requestExerciseAttempt, requestTaskApproval, hostResolveApproval, setCreativeBonus, hostCancelDuel,
  stationOverview, resolveStationAttempt, buildSolutions,
  getMindPuzzle, submitMindPuzzle,
};
