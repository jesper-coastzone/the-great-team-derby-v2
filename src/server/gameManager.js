/*
 * gameManager.js — orkestrering: slide-skift, fase-hooks, join, timere.
 * Når host skifter slide, sætter vi fase + kontekst og forbereder auktion/løb automatisk,
 * så skærm og tablets følger med uden ekstra klik.
 */
const { PHASES } = require('../../config/slides');
const cfg = require('../../config/gameConfig');
const { now, clamp } = require('./util');
const gs = require('./gameState');
const auction = require('./auction');
const races = require('./races');
const trades = require('./trades');

function currentSlide(game) { return game.deck[game.activeSlideIndex]; }

function goToSlide(game, index) {
  index = clamp(index, 0, game.deck.length - 1);
  game.activeSlideIndex = index;
  game.screenMessageOverride = null;
  game.tabletModeOverride = null;
  game.preseasonFocus = null;
  const slide = currentSlide(game);
  game.currentPhase = slide.phase;
  if (slide.meta && slide.meta.round) game.currentRound = slide.meta.round;
  if (game.status === 'lobby' && slide.phase !== PHASES.INTRO) game.status = 'running';
  // Paddock-timeren lever kun på paddock-slidet
  if (slide.phase !== PHASES.PADDOCK) delete game.timers.paddock;
  enterPhase(game, slide);
  gs.logEvent(game, `Slide → ${slide.title}`);
  return { ok: true };
}

function enterPhase(game, slide) {
  // v3.14: opgaver låses på slides FØR første træning. v3.18 (Betina 9/12 aften):
  // på en TRÆNINGS-slide åbner opgaverne først, når hosten starter runde-timeren
  // for netop den sæson — "tiden sættes i gang". Øvrige faser efter træningsstart
  // beholder deres tilstand (åbne), så ingen fanges i Paddock/løb.
  const firstRound = game.deck.findIndex((s) => s.phase === PHASES.ROUND);
  if (firstRound >= 0 && game.activeSlideIndex < firstRound) game.tasksUnlocked = false;
  else if (slide.phase === PHASES.ROUND) game.tasksUnlocked = !!(game.timers.round && game.timers.round.forRound === game.currentRound);
  switch (slide.phase) {
    case PHASES.AUCTION: {
      const round = slide.meta.round;
      // Start ny auktion hvis der ikke allerede er en aktiv/afgjort for runden
      if (!game.auction || game.auction.round !== round || game.auction.status === 'resolved') {
        if (!(game.auction && game.auction.round === round)) auction.startAuction(game, round);
      }
      break;
    }
    case PHASES.RACE:
    case PHASES.FINAL_RACE: {
      const type = slide.meta && slide.meta.raceType === 'final' ? 'final' : 'normal';
      const race = gs.currentRace(game);
      if (!race || race.status === 'finished' || race.type !== type) {
        races.startRace(game, type, game.currentRound);
      }
      break;
    }
    case PHASES.WARMUP: {
      const race = gs.currentRace(game);
      if (!race || race.status === 'finished') races.startRace(game, 'normal', 0);
      break;
    }
    case PHASES.PADDOCK: {
      // v3.21 (B6, Betina): Paddocken åbner IKKE automatisk — hosten giver startskuddet
      // med host:openPaddock (samme mønster som runde-timeren). Odds vises som preview.
      races.computePaddockOdds(game);
      break;
    }
    default: break;
  }
}

function next(game) { return goToSlide(game, game.activeSlideIndex + 1); }
function prev(game) { return goToSlide(game, game.activeSlideIndex - 1); }

// ---------------- Join ----------------
function joinTeam(game, requestedTeamId) {
  if (requestedTeamId) {
    const t = gs.getTeam(game, requestedTeamId);
    if (t) {
      // v3.2: eksplicit staldvalg — ny tablet kan overtage/genoptage et eksisterende team
      if (!t.joined) gs.logEvent(game, `${t.stableName} tilsluttede sig.`);
      else gs.logEvent(game, `${t.stableName} fortsætter på en ny tablet.`);
      t.joined = true; t.connected = true; return { ok: true, team: t };
    }
    // v3.11: en skjult stald kan ikke joines
    const b = (game.benchedTeams || []).find((x) => x.id === requestedTeamId);
    if (b) return { ok: false, error: `${b.stableName} er skjult af løbslederen / ${b.stableName} is hidden by the race master.` };
  }
  const free = game.teams.find((t) => !t.joined);
  if (!free) return { ok: false, error: 'Alle stalde er optaget / All stables are taken.' };
  free.joined = true; free.connected = true;
  gs.logEvent(game, `${free.stableName} tilsluttede sig.`);
  return { ok: true, team: free };
}

function setStableInfo(game, team, info) {
  if (info.stableName != null) team.stableName = String(info.stableName).slice(0, 40) || team.stableName;
  if (info.horseName != null) team.horseName = String(info.horseName).slice(0, 40);
  if (info.jockeyName != null) team.jockeyName = String(info.jockeyName).slice(0, 40);
  if (info.managerName != null) team.managerName = String(info.managerName).slice(0, 40); // staldansvarlig (v2.17)
  if (info.ready != null) team.ready = team.ready || !!info.ready; // v3.16: klar er endelig — kun host:editTeam kan fortryde
  return { ok: true };
}

// ---------------- Timere ----------------
function startRoundTimer(game, seconds) {
  const s = seconds || game.settings.roundLengthSeconds;
  game.timers.round = { endsAt: now() + s * 1000, length: s, forRound: game.currentRound }; // v3.18: timeren hører til sæsonen
  game.tasksUnlocked = true; // v3.18: opgaverne åbner, når tiden sættes i gang
  gs.logEvent(game, `Rundetimer startet (${Math.round(s / 60)} min) — opgaverne er åbne.`);
  return { ok: true };
}
function stopRoundTimer(game) { delete game.timers.round; return { ok: true }; }

// Paddocken: kort investeringsvindue før løbet (v2.13)
function startPaddockTimer(game, seconds) {
  const s = seconds || cfg.paddockSeconds || 180;
  game.timers.paddock = { endsAt: now() + s * 1000, length: s };
  gs.logEvent(game, `Paddocken er åben (${Math.round(s / 60)} min) — investering mulig.`);
  return { ok: true };
}
function stopPaddockTimer(game) { delete game.timers.paddock; gs.logEvent(game, 'Paddocken er lukket.'); return { ok: true }; }

// v3.21 (B6): hostens startskud — åbner Paddock-timeren OG sæsonens jockey-auktion
function openPaddock(game, seconds) {
  const slide = currentSlide(game);
  if (!slide || slide.phase !== PHASES.PADDOCK) return { ok: false, error: 'Paddocken kan kun åbnes på Paddock-slidet.' };
  if (game.timers.paddock && now() < game.timers.paddock.endsAt) return { ok: false, error: 'Paddocken er allerede åben.' };
  startPaddockTimer(game, seconds);
  races.computePaddockOdds(game);
  const ja = game.jockeyAuction;
  const round = game.currentRound || 1;
  if (!ja || ja.round !== round || ja.status === 'idle') {
    require('./jockeyAuction').openAuction(game, round);
  }
  gs.logEvent(game, '🏇 Hosten åbnede Paddocken — auktion, dagsform og odds er i gang.');
  return { ok: true };
}

// Må der investeres lige nu? (bruges af team:invest)
function paddockOpen(game) {
  if (game.currentPhase !== PHASES.PADDOCK) return false;
  if (game.timers.paddock && now() > game.timers.paddock.endsAt) return false;
  return true;
}

// Periodisk tick: udløb af handler + auto-luk auktion når tiden er gået.
function tick(game) {
  let changed = false;
  if (trades.expireTrades(game)) changed = true;
  if (game.timers.auction && now() > game.timers.auction.endsAt && game.auction && game.auction.status === 'open') {
    auction.closeAuction(game);
    changed = true;
  }
  // v3.10: interval-rul — luk slag-runden og auto-slå manglende slag, når vinduet udløber
  const race = gs.currentRace(game);
  if (race && race.rollingOpen && race.rollRoundEndsAt && now() >= race.rollRoundEndsAt) {
    if (races.advanceRollRound(game).ok) changed = true;
  }
  // v3.10: LIVE odds i Paddocken — genberegnes løbende (før: låst før jockeyer/boosts var på plads)
  if (game.timers.paddock && now() < game.timers.paddock.endsAt) {
    const before = JSON.stringify(game.paddockOdds || {});
    races.computePaddockOdds(game);
    if (JSON.stringify(game.paddockOdds) !== before) changed = true;
  }
  // v3.5: jockey-auktionen lukker automatisk FØR Paddocken, så tildelingerne kan ses inden væddemålene
  const jaCloseMs = (cfg.jockeyAuctionCloseBeforeSeconds || 0) * 1000;
  if (jaCloseMs && game.timers.paddock && game.jockeyAuction && game.jockeyAuction.status === 'open'
      && now() >= game.timers.paddock.endsAt - jaCloseMs) {
    require('./jockeyAuction').resolveAuction(game);
    gs.logEvent(game, '🏇 Jockey-auktionen lukkede automatisk — se tildelingerne og sæt jeres væddemål, før Paddocken lukker!');
    changed = true;
  }
  return changed;
}

module.exports = {
  goToSlide, next, prev, currentSlide, joinTeam, setStableInfo,
  startRoundTimer, stopRoundTimer, startPaddockTimer, stopPaddockTimer, openPaddock, paddockOpen, tick,
};
