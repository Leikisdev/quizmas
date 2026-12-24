// Types shared by the Worker and the client. Nothing in here may contain answers.

export type TeamId = "a" | "b";
export const TEAM_IDS: readonly TeamId[] = ["a", "b"];
export const isTeamId = (v: unknown): v is TeamId => v === "a" || v === "b";

export type Phase = "lobby" | "playing" | "reveal" | "finished";

export type LatLng = { lat: number; lng: number };
export type MapView = LatLng & { zoom: number };

// ---- Authoring types (used in quiz.ts) ----

type QuestionBase = {
  prompt: string;
  /** Path under public/images/, e.g. "geo/bryggen.jpg". */
  image?: string;
  /** Shown on the TV instead of `image` once the correct answer is revealed. */
  revealImage?: string;
  /** Points for auto-scored questions (default 1). For judged questions it sets the quick-buttons on the host screen. */
  points?: number;
};

export type TextQuestion = QuestionBase & { type: "text"; answer: string };
export type NumberQuestion = QuestionBase & {
  type: "number";
  /** exact: the host judges. closest: the closer team gets the points automatically. */
  mode: "exact" | "closest";
  answer: number;
  unit?: string;
};
export type GeoQuestion = QuestionBase & {
  type: "geo";
  answer: LatLng;
  /** Shown on the TV at reveal, e.g. "Bryggen, Bergen". */
  label?: string;
  /** Map start view for the teams. Defaults to the whole world. */
  start?: MapView;
};

/** Several short answers on one page, one input per clue. The host judges; answer[i] belongs to clues[i]. */
export type ListQuestion = QuestionBase & { type: "list"; clues: string[]; answer: string[] };

/** One card in a choice question: an image (path under public/images/) or a big emoji, with text below. */
export type ChoiceOption = { text: string; image?: string; emoji?: string };
/** Pick one card. answer is the index (0-based) of the correct option; right answer gets `points` automatically. */
export type ChoiceQuestion = QuestionBase & { type: "choice"; options: ChoiceOption[]; answer: number };

export type Question = TextQuestion | NumberQuestion | GeoQuestion | ListQuestion | ChoiceQuestion;
export type Round = { title: string; questions: Question[] };
export type Quiz = {
  /** File names under public/mascots/. */
  mascots: string[];
  rounds: Round[];
};

// ---- Runtime shapes ----

/** A question with an id and its round, as the Worker sees it (includes the answer). */
export type FullQuestion = Question & { id: string; roundTitle: string };

/** A question as sent to teams: no answer, no label. */
export type PublicQuestion = {
  id: string;
  roundTitle: string;
  type: Question["type"];
  prompt: string;
  image?: string;
  mode?: NumberQuestion["mode"];
  unit?: string;
  start?: MapView;
  clues?: string[];
  options?: ChoiceOption[];
};

export type AnswerValue = string | number | LatLng | string[];

export type TeamInfo = {
  id: TeamId;
  name: string | null;
  mascot: string | null;
  answered: number;
  submitted: boolean;
};

/** Points per team for one question. null = not judged yet. */
export type QuestionScore = Record<TeamId, number | null>;

export type TeamView = {
  phase: Phase;
  mascots: string[];
  teams: TeamInfo[];
  questions: PublicQuestion[];
  answers: Record<string, AnswerValue>;
};

export type RevealView = {
  index: number;
  total: number;
  /** false = question + team answers; true = also correct answer + points. */
  showAnswer: boolean;
  question: PublicQuestion;
  teamAnswers: Partial<Record<TeamId, AnswerValue>>;
  correct?: AnswerValue;
  label?: string;
  revealImage?: string;
  score?: QuestionScore;
  /** Distance in km (geo) or absolute difference (number), for display. */
  distance?: Partial<Record<TeamId, number>>;
};

export type ScreenView = {
  phase: Phase;
  totalQuestions: number;
  teams: TeamInfo[];
  /** Running totals: everything revealed so far (or everything, when finished). */
  totals: Record<TeamId, number>;
  reveal?: RevealView;
};

export type HostQuestion = FullQuestion & {
  answers: Partial<Record<TeamId, AnswerValue>>;
  /** Points per team: verdict for judged questions, auto score otherwise. */
  score: QuestionScore;
  judged: boolean;
};

export type HostView = {
  phase: Phase;
  teams: TeamInfo[];
  questions: HostQuestion[];
  totals: Record<TeamId, number>;
  revealPos: number;
  reveal?: RevealView;
};
