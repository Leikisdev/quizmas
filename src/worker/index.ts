import { Hono } from "hono";
import quiz from "../../quiz";
import type {
  AnswerValue,
  FullQuestion,
  HostView,
  Phase,
  PublicQuestion,
  QuestionScore,
  RevealView,
  ScreenView,
  TeamId,
  TeamInfo,
  TeamView,
} from "../shared/types";
import { isTeamId, TEAM_IDS } from "../shared/types";
import { ensureSchema } from "./schema";
import { distances, isJudged, scoreQuestion, sumScores } from "./scoring";

type Bindings = { DB: D1Database; HOST_KEY?: string };
const app = new Hono<{ Bindings: Bindings }>();

app.use("/api/*", async (c, next) => {
  await ensureSchema(c.env.DB);
  await next();
});

// ---- Quiz content ----

const QUESTIONS: FullQuestion[] = quiz.rounds.flatMap((round) =>
  round.questions.map((q) => ({ ...q, roundTitle: round.title })),
).map((q, i) => ({ ...q, id: `q${i + 1}` }));
const BY_ID = new Map(QUESTIONS.map((q) => [q.id, q]));
const REVEAL_STEPS = QUESTIONS.length * 2; // per question: answers shown, then correct answer shown

function toPublic(q: FullQuestion): PublicQuestion {
  return {
    id: q.id,
    roundTitle: q.roundTitle,
    type: q.type,
    prompt: q.prompt,
    image: q.image,
    mode: q.type === "number" ? q.mode : undefined,
    unit: q.type === "number" ? q.unit : undefined,
    start: q.type === "geo" ? q.start : undefined,
    clues: q.type === "list" ? q.clues : undefined,
    options: q.type === "choice" ? q.options : undefined,
  };
}

// ---- Game state (loaded fresh from D1 on each request; it's tiny) ----

type Game = {
  phase: Phase;
  revealPos: number;
  teams: Partial<Record<TeamId, { name: string; mascot: string; submitted: boolean }>>;
  answers: Map<string, Partial<Record<TeamId, AnswerValue>>>;
  verdicts: Map<string, Partial<Record<TeamId, number>>>;
};

async function loadGame(db: D1Database): Promise<Game> {
  const [state, teams, answers, verdicts] = await db.batch([
    db.prepare("SELECT key, value FROM state"),
    db.prepare("SELECT team, name, mascot, submitted_at FROM teams"),
    db.prepare("SELECT team, question_id, value FROM answers"),
    db.prepare("SELECT team, question_id, points FROM verdicts"),
  ]);
  const kv = Object.fromEntries((state.results as { key: string; value: string }[]).map((r) => [r.key, r.value]));
  const game: Game = {
    phase: (kv.phase as Phase) ?? "lobby",
    revealPos: Number(kv.reveal_pos ?? 0),
    teams: {},
    answers: new Map(),
    verdicts: new Map(),
  };
  for (const r of teams.results as { team: TeamId; name: string; mascot: string; submitted_at: number | null }[]) {
    game.teams[r.team] = { name: r.name, mascot: r.mascot, submitted: r.submitted_at !== null };
  }
  for (const r of answers.results as { team: TeamId; question_id: string; value: string }[]) {
    const m = game.answers.get(r.question_id) ?? {};
    m[r.team] = JSON.parse(r.value);
    game.answers.set(r.question_id, m);
  }
  for (const r of verdicts.results as { team: TeamId; question_id: string; points: number }[]) {
    const m = game.verdicts.get(r.question_id) ?? {};
    m[r.team] = r.points;
    game.verdicts.set(r.question_id, m);
  }
  return game;
}

const setState = (db: D1Database, key: string, value: string | number) =>
  db
    .prepare("INSERT INTO state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value")
    .bind(key, String(value));

function teamInfos(game: Game): TeamInfo[] {
  return TEAM_IDS.map((id) => {
    const t = game.teams[id];
    const answered = QUESTIONS.filter((q) => game.answers.get(q.id)?.[id] !== undefined).length;
    return { id, name: t?.name ?? null, mascot: t?.mascot ?? null, answered, submitted: t?.submitted ?? false };
  });
}

function scores(game: Game): QuestionScore[] {
  return QUESTIONS.map((q) => scoreQuestion(q, game.answers.get(q.id) ?? {}, game.verdicts.get(q.id) ?? {}));
}

function revealView(game: Game): RevealView | undefined {
  if (game.phase !== "reveal") return undefined;
  const index = Math.floor(game.revealPos / 2);
  const q = QUESTIONS[index];
  if (!q) return undefined;
  const showAnswer = game.revealPos % 2 === 1;
  const teamAnswers = game.answers.get(q.id) ?? {};
  const view: RevealView = { index, total: QUESTIONS.length, showAnswer, question: toPublic(q), teamAnswers };
  if (showAnswer) {
    view.correct = q.answer;
    view.label = q.type === "geo" ? q.label : undefined;
    view.revealImage = q.revealImage;
    view.score = scoreQuestion(q, teamAnswers, game.verdicts.get(q.id) ?? {});
    if (!isJudged(q)) view.distance = distances(q, teamAnswers);
  }
  return view;
}

/** Totals the TV may show: only what has been revealed. */
function revealedTotals(game: Game) {
  const all = scores(game);
  if (game.phase === "finished") return sumScores(all);
  if (game.phase !== "reveal") return { a: 0, b: 0 };
  const shown = Math.floor(game.revealPos / 2) + (game.revealPos % 2); // include current question once its answer is shown
  return sumScores(all.slice(0, shown));
}

// ---- Validation ----

function parseAnswer(q: FullQuestion, v: unknown): AnswerValue | null | undefined {
  if (v === null) return null;
  if (q.type === "text") return typeof v === "string" && v.length <= 500 ? v : undefined;
  if (q.type === "number") return typeof v === "number" && Number.isFinite(v) ? v : undefined;
  if (q.type === "choice") return Number.isInteger(v) && (v as number) >= 0 && (v as number) < q.options.length ? (v as number) : undefined;
  if (q.type === "list") {
    const ok = Array.isArray(v) && v.length === q.clues.length && v.every((x) => typeof x === "string" && x.length <= 500);
    return ok ? (v as string[]) : undefined;
  }
  if (typeof v === "object" && v && "lat" in v && "lng" in v) {
    const { lat, lng } = v as { lat: unknown; lng: unknown };
    if (typeof lat === "number" && typeof lng === "number" && Math.abs(lat) <= 90 && Number.isFinite(lng)) {
      return { lat, lng };
    }
  }
  return undefined;
}

const err = (message: string) => ({ error: message });

// ---- Team API ----

app.get("/api/team/:team", async (c) => {
  const team = c.req.param("team");
  if (!isTeamId(team)) return c.json(err("unknown team"), 404);
  const game = await loadGame(c.env.DB);
  const answers: Record<string, AnswerValue> = {};
  for (const [qid, m] of game.answers) if (m[team] !== undefined) answers[qid] = m[team];
  const view: TeamView = {
    phase: game.phase,
    mascots: quiz.mascots,
    teams: teamInfos(game),
    questions: QUESTIONS.map(toPublic),
    answers,
  };
  return c.json(view);
});

app.post("/api/team/:team/setup", async (c) => {
  const team = c.req.param("team");
  if (!isTeamId(team)) return c.json(err("unknown team"), 404);
  const { name, mascot } = await c.req.json<{ name?: unknown; mascot?: unknown }>();
  const trimmed = typeof name === "string" ? name.trim() : "";
  if (!trimmed || trimmed.length > 40) return c.json(err("invalid name"), 400);
  if (typeof mascot !== "string" || !quiz.mascots.includes(mascot)) return c.json(err("invalid mascot"), 400);

  const game = await loadGame(c.env.DB);
  if (game.phase !== "lobby") return c.json(err("game already started"), 409);
  if (game.teams[team]) return c.json(err("team already set up"), 409);
  try {
    await c.env.DB.prepare("INSERT INTO teams (team, name, mascot) VALUES (?, ?, ?)").bind(team, trimmed, mascot).run();
  } catch {
    // UNIQUE(mascot) or PK(team) – someone got there first
    return c.json(err("mascot taken"), 409);
  }
  return c.json({ ok: true });
});

app.put("/api/team/:team/answer", async (c) => {
  const team = c.req.param("team");
  if (!isTeamId(team)) return c.json(err("unknown team"), 404);
  const { questionId, value } = await c.req.json<{ questionId?: string; value?: unknown }>();
  const q = questionId ? BY_ID.get(questionId) : undefined;
  if (!q) return c.json(err("unknown question"), 400);
  const parsed = parseAnswer(q, value);
  if (parsed === undefined) return c.json(err("invalid answer"), 400);

  const game = await loadGame(c.env.DB);
  if (game.phase !== "playing") return c.json(err("not playing"), 409);
  if (!game.teams[team] || game.teams[team].submitted) return c.json(err("answers locked"), 409);

  const db = c.env.DB;
  if (parsed === null) {
    await db.prepare("DELETE FROM answers WHERE team = ? AND question_id = ?").bind(team, q.id).run();
  } else {
    await db
      .prepare(
        `INSERT INTO answers (team, question_id, value, updated_at) VALUES (?, ?, ?, ?)
         ON CONFLICT(team, question_id) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
      )
      .bind(team, q.id, JSON.stringify(parsed), Date.now())
      .run();
  }
  return c.json({ ok: true });
});

app.post("/api/team/:team/submit", async (c) => {
  const team = c.req.param("team");
  if (!isTeamId(team)) return c.json(err("unknown team"), 404);
  const game = await loadGame(c.env.DB);
  if (game.phase !== "playing") return c.json(err("not playing"), 409);
  await c.env.DB.prepare("UPDATE teams SET submitted_at = ? WHERE team = ? AND submitted_at IS NULL")
    .bind(Date.now(), team)
    .run();
  return c.json({ ok: true });
});

// ---- TV screen API (public: only shows what has been revealed) ----

app.get("/api/screen", async (c) => {
  const game = await loadGame(c.env.DB);
  const view: ScreenView = {
    phase: game.phase,
    totalQuestions: QUESTIONS.length,
    teams: teamInfos(game),
    totals: revealedTotals(game),
    reveal: revealView(game),
  };
  return c.json(view);
});

// ---- Host API (needs HOST_KEY) ----

app.use("/api/host/*", async (c, next) => {
  const key = c.env.HOST_KEY;
  if (!key || c.req.header("x-host-key") !== key) return c.json(err("wrong host key"), 401);
  await next();
});

app.get("/api/host/state", async (c) => {
  const game = await loadGame(c.env.DB);
  const all = scores(game);
  const view: HostView = {
    phase: game.phase,
    teams: teamInfos(game),
    questions: QUESTIONS.map((q, i) => ({
      ...q,
      answers: game.answers.get(q.id) ?? {},
      score: all[i],
      judged: isJudged(q),
    })),
    totals: sumScores(all),
    revealPos: game.revealPos,
    reveal: revealView(game),
  };
  return c.json(view);
});

app.post("/api/host/start", async (c) => {
  const game = await loadGame(c.env.DB);
  if (game.phase !== "lobby") return c.json(err("not in lobby"), 409);
  if (!TEAM_IDS.every((t) => game.teams[t])) return c.json(err("both teams must pick a name and mascot"), 409);
  await setState(c.env.DB, "phase", "playing").run();
  return c.json({ ok: true });
});

app.post("/api/host/reveal", async (c) => {
  const game = await loadGame(c.env.DB);
  if (game.phase !== "playing") return c.json(err("not playing"), 409);
  if (!TEAM_IDS.every((t) => game.teams[t]?.submitted)) return c.json(err("both teams must submit first"), 409);
  await c.env.DB.batch([setState(c.env.DB, "phase", "reveal"), setState(c.env.DB, "reveal_pos", 0)]);
  return c.json({ ok: true });
});

app.post("/api/host/next", async (c) => {
  const game = await loadGame(c.env.DB);
  if (game.phase !== "reveal") return c.json(err("not revealing"), 409);
  const pos = game.revealPos + 1;
  await (pos >= REVEAL_STEPS ? setState(c.env.DB, "phase", "finished") : setState(c.env.DB, "reveal_pos", pos)).run();
  return c.json({ ok: true });
});

app.post("/api/host/prev", async (c) => {
  const game = await loadGame(c.env.DB);
  if (game.phase === "finished") {
    await c.env.DB.batch([setState(c.env.DB, "phase", "reveal"), setState(c.env.DB, "reveal_pos", REVEAL_STEPS - 1)]);
  } else if (game.phase === "reveal" && game.revealPos > 0) {
    await setState(c.env.DB, "reveal_pos", game.revealPos - 1).run();
  } else {
    return c.json(err("nothing to go back to"), 409);
  }
  return c.json({ ok: true });
});

app.put("/api/host/verdict", async (c) => {
  const { team, questionId, points } = await c.req.json<{ team?: unknown; questionId?: string; points?: unknown }>();
  if (!isTeamId(team)) return c.json(err("unknown team"), 400);
  const q = questionId ? BY_ID.get(questionId) : undefined;
  if (!q || !isJudged(q)) return c.json(err("not a judged question"), 400);
  if (points !== null && (typeof points !== "number" || !Number.isFinite(points))) {
    return c.json(err("invalid points"), 400);
  }
  const game = await loadGame(c.env.DB);
  if (!game.teams[team]?.submitted) return c.json(err("team has not submitted yet"), 409);

  const db = c.env.DB;
  if (points === null) {
    await db.prepare("DELETE FROM verdicts WHERE team = ? AND question_id = ?").bind(team, q.id).run();
  } else {
    await db
      .prepare(
        `INSERT INTO verdicts (team, question_id, points) VALUES (?, ?, ?)
         ON CONFLICT(team, question_id) DO UPDATE SET points = excluded.points`,
      )
      .bind(team, q.id, points)
      .run();
  }
  return c.json({ ok: true });
});

app.post("/api/host/reset", async (c) => {
  const db = c.env.DB;
  await db.batch(["teams", "answers", "verdicts", "state"].map((t) => db.prepare(`DELETE FROM ${t}`)));
  return c.json({ ok: true });
});

app.all("/api/*", (c) => c.json(err("not found"), 404));

export default app;
