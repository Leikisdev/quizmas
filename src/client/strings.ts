// All user-facing text, in Norwegian.

import type { Phase, TeamId } from "../shared/types";

export const s = {
  appName: "Quizmas",
  defaultTeamName: (id: TeamId) => `Lag ${id.toUpperCase()}`,
  somethingWrong: (msg: string) => `Noe gikk galt: ${msg}`,
  loading: "Laster …",

  // Home
  homeTitle: "Quizmas 🎄",
  homeLinks: "Velg skjerm:",
  screenLink: "TV-skjerm",

  // Team setup
  setupTitle: "Velg lagnavn og maskot",
  teamNameLabel: "Lagnavn",
  teamNamePlaceholder: "F.eks. Nissebanden",
  pickMascot: "Velg maskot",
  mascotTaken: "Tatt",
  confirmSetup: "Vi er klare!",
  mascotTakenError: "Den maskoten ble nettopp tatt av det andre laget. Velg en annen!",
  waitingForStart: "Venter på at quizmasteren starter quizen …",

  // Team play
  answered: (a: number, n: number) => `${a} av ${n} besvart`,
  prev: "← Forrige",
  next: "Neste →",
  textPlaceholder: "Skriv svaret her …",
  numberPlaceholder: "Skriv et tall …",
  invalidNumber: "Det er ikke et gyldig tall",
  geoHint: "Klikk på kartet for å plassere maskoten deres.",
  geoPlaced: "Plassert! Klikk et annet sted for å flytte.",
  saving: "Lagrer …",
  saved: "Lagret ✓",
  saveFailed: "Kunne ikke lagre – prøver igjen …",
  submit: "Lever svar",
  submitConfirmTitle: "Levere svarene?",
  submitConfirmBody: (a: number, n: number) =>
    `Dere har besvart ${a} av ${n} spørsmål. Etter levering kan dere ikke endre svarene.`,
  cancel: "Avbryt",
  confirmSubmit: "Ja, lever!",
  submittedTitle: "Svarene er levert! 🎄",
  watchTv: "Følg med på TV-en.",

  // TV
  waitingForTeams: "Venter på lag …",
  ready: "er klare!",
  quizRunning: "Quizen er i gang!",
  submittedBadge: "Levert ✓",
  questionOf: (i: number, n: number) => `Spørsmål ${i} av ${n}`,
  correctAnswer: "Fasit",
  noAnswer: "(ikke besvart)",
  judging: "Dommeren vurderer …",
  pinPlaced: "📍 Nål plassert",
  kmOff: (km: string) => `${km} km unna`,
  winner: "Vinneren er …",
  tie: "Uavgjort!",
  points: (p: string) => `${p} poeng`,

  // Host
  hostTitle: "Quizmaster",
  missingKey: "Mangler nøkkel. Åpne lenken med ?k=… på slutten.",
  wrongKey: "Feil nøkkel.",
  phase: {
    lobby: "Lobby – lagene velger navn",
    playing: "Quizen pågår",
    reveal: "Avsløring",
    finished: "Ferdig",
  } satisfies Record<Phase, string>,
  notSetUp: "Ikke klar ennå",
  start: "Start quiz",
  startNeedsTeams: "Begge lag må velge navn og maskot først.",
  startReveal: "Start avsløring",
  revealNeedsSubmit: "Begge lag må levere før avsløringen.",
  showAnswer: "Vis fasit",
  nextQuestion: "Neste spørsmål",
  showResult: "Vis resultat 🏆",
  back: "Tilbake",
  stepAnswers: "TV viser lagenes svar",
  stepCorrect: "TV viser fasit og poeng",
  judgingTitle: (left: number) => (left < 0 ? "Retting" : left ? `Retting (${left} igjen)` : "Retting ✓"),
  judgingWaiting: "Rettingen åpner når et lag har levert.",
  setPoints: "Sett",
  clear: "Fjern",
  totals: "Poeng så langt (alt rettet)",
  reset: "Nullstill spillet",
  resetConfirm: "Nullstille hele spillet? Alle lag, svar og poeng slettes.",
  pendingWarning: "Ikke rettet ennå – teller 0 til du retter.",
};
