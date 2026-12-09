/*
 * slides.js — den indbyggede præsentation (v3).
 * buildDeck(settings) genererer slide-listen ud fra FORMAT (2t/3t) og SPROG (da/en).
 *
 * v3-flow: Intro → Setup → Planlægning → [sæson: Træning → Paddock → Løb → Stilling] × N
 * → Vindercirklen. Sidste sæsons løb ER finalen (The Great Team Derby).
 * Øvelses-auktion, warm-up og pre-season-prøverunde er UDGÅET.
 */

const PHASES = {
  INTRO: 'intro',
  SETUP: 'setup',
  PRESEASON: 'preseason',
  PRESEASON_ROUND: 'preseason-round', // (v2-arv; bruges ikke i v3-deck)
  WARMUP: 'warmup',                   // (v2-arv)
  AUCTION_INTRO: 'auction-intro',     // (v2-arv)
  AUCTION: 'auction',                 // (v2-arv; jockey-auktionen kører i Paddocken)
  ROUND: 'round',
  PADDOCK_INTRO: 'paddock-intro',
  PADDOCK: 'paddock',
  RACE_INTRO: 'race-intro',
  RACE: 'race',
  LEADERBOARD: 'leaderboard',
  FINAL_READY: 'final-ready',
  FINAL_RACE: 'final-race',
  REVEAL: 'reveal',
};

// Sæsonnavne — finalen ligger ALTID i efteråret.
const SEASONS = {
  da: { 3: ['Forårssæsonen', 'Sommersæsonen', 'Efterårssæsonen'], 4: ['Vintersæsonen', 'Forårssæsonen', 'Sommersæsonen', 'Efterårssæsonen'] },
  en: { 3: ['Spring Season', 'Summer Season', 'Autumn Season'], 4: ['Winter Season', 'Spring Season', 'Summer Season', 'Autumn Season'] },
};
function seasonName(r, total, lang) {
  const L = SEASONS[lang] || SEASONS.da;
  const list = L[total] || L[3];
  return list[r - 1] || (lang === 'en' ? `Season ${r}` : `Sæson ${r}`);
}

// Slide-tekster pr. sprog (skærmtitler er deltager-vendte; hostHint er altid dansk).
const TXT = {
  da: {
    welcome: 'Velkommen', screenWelcome: 'CoastZone',
    program: 'Program', screenProgram: 'Dagens program',
    derby: 'The Great Team Derby',
    howToWin: 'Sådan vinder I', screenHowToWin: 'Sådan vinder I',
    gameFlow: 'Spillets gang', screenGameFlow: 'Spillets gang',
    setup: 'Skab jeres stald', readyCheck: 'Klar-tjek', screenReady: 'Er alle stalde klar?',
    planning: 'Planlægning', screenPlanning: 'Planlægning — læg jeres taktik',
    training: 'Træning', paddock: 'Paddocken', race: 'Løb',
    standings: 'Stillingen efter', screenStandings: 'Stillingen — løbspoint',
    finale: 'The Great Team Derby',
    circle: 'Vindercirklen', screenCircle: 'Vindercirklen', reveal: 'Den samlede vinder', screenReveal: 'Vinderen er…',
    debrief: 'Debrief', screenDebrief: 'Hvad skete der egentlig?',
  },
  en: {
    welcome: 'Welcome', screenWelcome: 'CoastZone',
    program: 'Programme', screenProgram: "Today's programme",
    derby: 'The Great Team Derby',
    howToWin: 'How to win', screenHowToWin: 'How to win',
    gameFlow: 'How the game works', screenGameFlow: 'How the game works',
    setup: 'Create your stable', readyCheck: 'Ready check', screenReady: 'Are all stables ready?',
    planning: 'Planning', screenPlanning: 'Planning — set your tactics',
    training: 'Training', paddock: 'The Paddock', race: 'Race',
    standings: 'Standings after', screenStandings: 'Standings — Race Points',
    finale: 'The Great Team Derby',
    circle: "The Winner's Circle", screenCircle: "The Winner's Circle", reveal: 'The overall winner', screenReveal: 'And the winner is…',
    debrief: 'Debrief', screenDebrief: 'What actually happened?',
  },
};

function buildDeck(settings) {
  const seasons = settings.totalRounds || 3;
  const lang = settings.lang === 'en' ? 'en' : 'da';
  const T = TXT[lang];
  const slides = [];
  const push = (s) => slides.push(s);

  // ---- Intro ----
  push({ kind: 'intro-coastzone', phase: PHASES.INTRO, title: T.welcome,
    screenTitle: T.screenWelcome, tabletMode: 'welcome',
    hostHint: 'Byd velkommen og introducér CoastZone kort.' });
  push({ kind: 'program', phase: PHASES.INTRO, title: T.program,
    screenTitle: T.screenProgram, tabletMode: 'welcome',
    hostHint: 'Gennemgå dagens program.' });
  push({ kind: 'derby-intro', phase: PHASES.INTRO, title: T.derby,
    screenTitle: T.derby, tabletMode: 'welcome',
    hostHint: 'Introducér universet: I er væddeløbsstalde. Tjen Derby Dollars, gør hesten klar — og vind løbspoint.' });
  push({ kind: 'how-to-win', phase: PHASES.INTRO, title: T.howToWin,
    screenTitle: T.screenHowToWin, tabletMode: 'welcome',
    hostHint: 'NYT VINDERKRITERIE: Flest LØBSPOINT vinder (Grand Prix-model). Placering i løbene giver point — finalen giver dobbelt. Derby Dollars er midlet, point er målet.' });
  push({ kind: 'game-flow', phase: PHASES.INTRO, title: T.gameFlow,
    screenTitle: T.screenGameFlow, tabletMode: 'welcome',
    hostHint: `Forklar sæson-loopet: Træning → Investering (Paddocken) → Løb. ${seasons} sæsoner i dag — sidste løb ER The Great Team Derby.` });

  // ---- Setup ----
  // v3.16: setup og klar-tjek er ÉN slide (Betina 9/12: fjollet med to) — skærmen
  // viser klar-tælleren, og en klar-melding er endelig (kun KL kan fortryde via staldkortet).
  push({ kind: 'stable-setup', phase: PHASES.SETUP, title: T.setup,
    screenTitle: T.setup, tabletMode: 'stable-setup',
    hostHint: 'Tablets åbner setup-formularen. Hold dukker op på skærmen — vent til klar-tælleren siger alle. Ret navne via staldkortet.' });

  // ---- Planlægning (m. host-styret fremhævning; ingen prøverunde) ----
  push({ kind: 'preseason-tasks', phase: PHASES.PRESEASON, title: T.planning,
    screenTitle: T.screenPlanning, tabletMode: 'pre-season',
    hostHint: 'FASE A — præsentation: gennemgå opgaver og stationer med fremhæv-knapperne. Tabletterne spejler kun gennemgangen; intet kan løses endnu.' });
  push({ kind: 'preseason-explore', phase: PHASES.PRESEASON,
    title: lang === 'en' ? 'Pre-season · explore & ask' : 'Pre-season · kig & spørg',
    screenTitle: lang === 'en' ? 'Explore the tablet — ask away!' : 'Kig tabletten igennem — spørg løs!',
    tabletMode: 'preseason-explore',
    hostHint: 'FASE B — udforsk: holdene kan nu bladre i alle faner og stille spørgsmål, men INTET kan løses — opgaverne låses først op, når du går videre til Træning.' });

  // ---- Sæsoner ----
  for (let r = 1; r <= seasons; r++) {
    const season = seasonName(r, seasons, lang);
    const isFinal = r === seasons;

    push({ kind: 'round', phase: PHASES.ROUND, title: `${T.training} · ${season}`,
      screenTitle: `${T.training} · ${season}`, tabletMode: 'round-dashboard', meta: { round: r },
      hostHint: 'Start rundetimer. Godkend opgaver undervejs. HUSK: hele stalden samlet ved officielle stationsforsøg. Investering åbner først i Paddocken.' });

    if (isFinal) {
      // v3.5: Den Kreative Kåring — eget punkt MELLEM sidste træning og finalens Paddock,
      // så DD-gevinsten kan bruges i Paddocken lige efter.
      push({ kind: 'creative-podium', phase: 'creative-podium', title: lang === 'en' ? 'The Creative Awards' : 'Den Kreative Kåring',
        screenTitle: lang === 'en' ? '🎨 The Creative Awards' : '🎨 Den Kreative Kåring', tabletMode: 'bank', meta: { round: r },
        hostHint: 'Lad staldene fremvise pyntet hest + staldskilt. Kår top 3 i panelet herunder (5/3/2 løbspoint + 3.000/2.000/1.200 DD) — pengene kan bruges i Paddocken om lidt.' });
    }

    if (r === 1) {
      push({ kind: 'paddock-intro', phase: PHASES.PADDOCK_INTRO, title: lang === 'en' ? 'The Paddock explained' : 'Paddocken forklaret',
        screenTitle: lang === 'en' ? 'The Paddock — how it works' : 'Paddocken — sådan virker den', tabletMode: 'welcome',
        hostHint: 'Forklar Paddocken: 1) Præmietavlen viser sæsonens løbspoint + DD-præmier. 2) Dagsform-boosts gælder KUN næste løb. 3) Odds-tavlen: ét væddemål pr. stald. Alt nulstilles efter løbet — hvert løb er sit eget løb.' });
    }

    push({ kind: 'paddock', phase: PHASES.PADDOCK, title: `${T.paddock} · ${season}`,
      screenTitle: `${T.paddock} · ${season}`, tabletMode: 'paddock', meta: { round: r, final: isFinal },
      hostHint: 'Paddock-timeren starter automatisk (3 min — kan forlænges herunder). Dagsform, stald-investering og væddemål. Investeringer gælder kun denne sæsons løb.' });

    if (r === 1) {
      push({ kind: 'race-intro', phase: PHASES.RACE_INTRO, title: lang === 'en' ? 'The race explained' : 'Løbet forklaret',
        screenTitle: lang === 'en' ? 'The race — how it works' : 'Løbet — sådan virker det', tabletMode: 'welcome',
        hostHint: 'Forklar løbet: 5 spurter pr. stald. Placeringen giver LØBSPOINT efter præmietavlen — dem vinder man på. Events og opløbsfight undervejs.' });
    }

    if (isFinal) {
      push({ kind: 'final-race', phase: PHASES.FINAL_RACE, title: T.finale,
        screenTitle: T.finale, tabletMode: 'final-race', meta: { round: r, raceType: 'final' },
        hostHint: 'FINALEN — point-tavlen giver dobbelt (20/14/10/6/4/2). Kør løbet, udbetal præmier. Herefter Vindercirklen.' });
    } else {
      push({ kind: 'race', phase: PHASES.RACE, title: `${T.race} · ${season}`,
        screenTitle: `${T.race} · ${season}`, tabletMode: 'race', meta: { round: r, raceType: 'normal' },
        hostHint: 'Åbn rolling → hold slår → afslut løb. Placeringspoint (10/7/5/3/2/1) og DD-præmier udbetales automatisk.' });
      push({ kind: 'leaderboard', phase: PHASES.LEADERBOARD, title: `${T.standings} ${season.toLowerCase()}`,
        screenTitle: T.screenStandings, tabletMode: 'bank', meta: { round: r },
        hostHint: 'Vis stillingen i LØBSPOINT (staldværdi er sekundær info).' });
    }
  }

  // ---- Vindercirklen (v3.3: ceremoni FØR vinderen afsløres — værn mod at trykke for tidligt) ----
  push({ kind: 'winners-circle', phase: PHASES.REVEAL, title: T.circle,
    screenTitle: T.screenCircle, tabletMode: 'bank',
    hostHint: 'CEREMONI — vinderen er IKKE afsløret endnu. Uddel diplomerne til de øvrige kategorier her (Team Spirit / De Kreative, 3t: De Forandringsparate) og byg spænding. Vinderen + slutstillingen kommer på NÆSTE slide.' });
  push({ kind: 'final-reveal', phase: PHASES.REVEAL, title: T.reveal,
    screenTitle: T.screenReveal, tabletMode: 'final-result',
    hostHint: 'Afslør den samlede vinder + hele slutstillingen i løbspoint. Ved pointlighed afgør systemet: bedste finaleplacering → seneste løb → Staldkassen. Vinder-diplomer: ét pr. medlem.' });
  push({ kind: 'debrief', phase: PHASES.REVEAL, title: T.debrief,
    screenTitle: T.screenDebrief, tabletMode: 'final-result',
    hostHint: 'Refleksion: Hvordan fordelte I roller? Hvornår ændrede I taktik? Hvad gjorde jer hurtigere som hold?' });

  return slides.map((s, i) => ({ index: i, id: `s${i}`, ...s }));
}

module.exports = { PHASES, buildDeck, seasonName };
