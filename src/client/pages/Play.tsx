import { useCallback, useEffect, useRef, useState } from "react";
import type { AnswerValue, LatLng, PublicQuestion, TeamId, TeamView } from "../../shared/types";
import { api, ApiError, usePoll } from "../api";
import { ChoiceCards, FlyingBackground, Mascot, QuestionImage } from "../components/bits";
import { GeoPicker } from "../components/maps";
import { formatNumber, imageUrl, mascotUrl, parseNumber } from "../format";
import { s } from "../strings";

export function Play({ team }: { team: TeamId }) {
  const { data, error, refresh } = usePoll(() => api<TeamView>("GET", `/api/team/${team}`), 2000);

  if (!data) return <div className="page center">{error ? s.somethingWrong(error.message) : s.loading}</div>;
  const me = data.teams.find((t) => t.id === team)!;

  if (data.phase === "lobby") {
    return (
      <>
        <FlyingBackground count={8} />
        {!me.name ? (
          <Setup team={team} view={data} onDone={refresh} />
        ) : (
          <div className="page center">
            <Mascot file={me.mascot} size={160} />
            <h1>{me.name}</h1>
            <p className="muted">{s.waitingForStart}</p>
          </div>
        )}
      </>
    );
  }

  if (data.phase === "playing" && !me.submitted) return <Quiz team={team} view={data} onSubmitted={refresh} />;

  return (
    <div className="page center">
      <Mascot file={me.mascot} size={160} />
      <h1>{s.submittedTitle}</h1>
      <p className="muted">{s.watchTv}</p>
    </div>
  );
}

// ---- Setup: name + mascot, set once ----

function Setup({ team, view, onDone }: { team: TeamId; view: TeamView; onDone: () => void }) {
  const [name, setName] = useState("");
  const [mascot, setMascot] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const taken = new Set(view.teams.filter((t) => t.id !== team && t.mascot).map((t) => t.mascot));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !mascot) return;
    setBusy(true);
    setError(null);
    try {
      await api("POST", `/api/team/${team}/setup`, { name, mascot });
      clearGeoTimers();
      onDone();
    } catch (err) {
      setError(err instanceof ApiError && err.message === "mascot taken" ? s.mascotTakenError : s.somethingWrong(String(err)));
      setMascot(null);
      onDone();
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="page setup" onSubmit={submit}>
      <div className="setup-brand">
        <img src={imageUrl("Bjelland_christmas.png")} alt="" />
        <span className="brand-title">{s.homeTitle}</span>
      </div>
      <h1>{s.setupTitle}</h1>
      <label className="field">
        <span>{s.teamNameLabel}</span>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder={s.teamNamePlaceholder} maxLength={40} autoFocus />
      </label>
      <div className="field">
        <span>{s.pickMascot}</span>
        <div className="mascot-grid">
          {view.mascots.map((m) => (
            <button
              type="button"
              key={m}
              className={`mascot-choice ${mascot === m ? "selected" : ""}`}
              disabled={taken.has(m)}
              onClick={() => setMascot(m)}
            >
              <img src={mascotUrl(m)} alt="" />
              <span className="mascot-name">{s.mascotNames[m] ?? m}</span>
              {taken.has(m) && <span className="taken">{s.mascotTaken}</span>}
            </button>
          ))}
        </div>
      </div>
      {error && <p className="error">{error}</p>}
      <button className="btn btn-primary btn-big" disabled={busy || !name.trim() || !mascot || taken.has(mascot)}>
        {s.confirmSetup}
      </button>
    </form>
  );
}

// ---- Answering ----

type SaveStatus = "idle" | "saving" | "saved" | "error";

/** Local answers that autosave to the server, debounced per question. */
function useAnswers(team: TeamId, initial: Record<string, AnswerValue>) {
  const [answers, setAnswers] = useState(initial);
  const [status, setStatus] = useState<SaveStatus>("idle");
  const pending = useRef(new Map<string, { value: AnswerValue | null; timer: ReturnType<typeof setTimeout> }>());

  const save = useCallback(
    async (questionId: string) => {
      const entry = pending.current.get(questionId);
      if (!entry) return;
      clearTimeout(entry.timer);
      pending.current.delete(questionId);
      setStatus("saving");
      try {
        await api("PUT", `/api/team/${team}/answer`, { questionId, value: entry.value });
        setStatus(pending.current.size ? "saving" : "saved");
      } catch {
        setStatus("error");
        // Retry unless a newer value has been queued meanwhile.
        if (!pending.current.has(questionId)) {
          pending.current.set(questionId, { value: entry.value, timer: setTimeout(() => save(questionId), 3000) });
        }
      }
    },
    [team],
  );

  const setAnswer = useCallback(
    (questionId: string, value: AnswerValue | null, debounceMs = 600) => {
      setAnswers((prev) => {
        const next = { ...prev };
        if (value === null) delete next[questionId];
        else next[questionId] = value;
        return next;
      });
      const existing = pending.current.get(questionId);
      if (existing) clearTimeout(existing.timer);
      pending.current.set(questionId, { value, timer: setTimeout(() => save(questionId), debounceMs) });
    },
    [save],
  );

  const flush = useCallback(async () => {
    await Promise.all([...pending.current.keys()].map(save));
    return pending.current.size === 0;
  }, [save]);

  return { answers, setAnswer, flush, status };
}

function Quiz({ team, view, onSubmitted }: { team: TeamId; view: TeamView; onSubmitted: () => void }) {
  const { questions } = view;
  const me = view.teams.find((t) => t.id === team)!;
  const { answers, setAnswer, flush, status } = useAnswers(team, view.answers);
  const [index, setIndex] = useState(0);
  const [confirming, setConfirming] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const q = questions[index];
  const answeredCount = questions.filter((x) => isAnswered(answers[x.id])).length;

  async function submit() {
    setSubmitError(null);
    if (!(await flush())) return setSubmitError(s.saveFailed);
    try {
      await api("POST", `/api/team/${team}/submit`);
      onSubmitted();
    } catch (err) {
      setSubmitError(s.somethingWrong(String(err)));
    }
  }

  // Group question numbers by round for the navigator.
  const rounds: { title: string; items: { q: PublicQuestion; i: number }[] }[] = [];
  questions.forEach((x, i) => {
    const last = rounds[rounds.length - 1];
    if (last?.title === x.roundTitle) last.items.push({ q: x, i });
    else rounds.push({ title: x.roundTitle, items: [{ q: x, i }] });
  });

  return (
    <div className="quiz">
      <header className="quiz-header">
        <div className="team-badge">
          <Mascot file={me.mascot} size={44} />
          <strong>{me.name}</strong>
        </div>
        <div className="progress">
          <div className="progress-bar">
            <div style={{ width: `${(answeredCount / questions.length) * 100}%` }} />
          </div>
          <span>{s.answered(answeredCount, questions.length)}</span>
        </div>
        <span className={`save-status ${status}`}>
          {status === "saving" ? s.saving : status === "saved" ? s.saved : status === "error" ? s.saveFailed : ""}
        </span>
        <button className="btn btn-primary" onClick={() => setConfirming(true)}>
          {s.submit}
        </button>
      </header>

      <nav className="question-nav">
        {rounds.map((r) => (
          <div key={r.title + r.items[0].i} className="question-nav-round">
            <span>{r.title}</span>
            <div>
              {r.items.map(({ q: x, i }) => (
                <button
                  key={x.id}
                  className={`nav-dot ${i === index ? "current" : ""} ${isAnswered(answers[x.id]) ? "done" : ""}`}
                  onClick={() => setIndex(i)}
                >
                  {i + 1}
                </button>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <main className={`question-card type-${q.type}`}>
        <div className="question-meta">
          {q.roundTitle} · {index + 1}/{questions.length}
        </div>
        <h2 className="question-prompt">{q.prompt}</h2>
        <QuestionInput key={q.id} team={team} q={q} value={answers[q.id]} mascot={me.mascot!} onChange={(v, d) => setAnswer(q.id, v, d)} />
      </main>

      <footer className="quiz-footer">
        <button className="btn" disabled={index === 0} onClick={() => setIndex(index - 1)}>
          {s.prev}
        </button>
        <button className="btn" disabled={index === questions.length - 1} onClick={() => setIndex(index + 1)}>
          {s.next}
        </button>
      </footer>

      {confirming && (
        <div className="modal-backdrop">
          <div className="modal">
            <h2>{s.submitConfirmTitle}</h2>
            <p>{s.submitConfirmBody(answeredCount, questions.length)}</p>
            {submitError && <p className="error">{submitError}</p>}
            <div className="modal-actions">
              <button className="btn" onClick={() => setConfirming(false)}>
                {s.cancel}
              </button>
              <button className="btn btn-primary" onClick={submit}>
                {s.confirmSubmit}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const isAnswered = (v: AnswerValue | undefined) =>
  v !== undefined && !(typeof v === "string" && !v.trim()) && !(Array.isArray(v) && v.every((x) => !x.trim()));

function QuestionInput({
  team,
  q,
  value,
  mascot,
  onChange,
}: {
  team: TeamId;
  q: PublicQuestion;
  value: AnswerValue | undefined;
  mascot: string;
  onChange: (v: AnswerValue | null, debounceMs?: number) => void;
}) {
  if (q.type === "geo") {
    return <GeoQuestion team={team} q={q} value={value as LatLng | undefined} mascot={mascot} onChange={onChange} />;
  }
  if (q.type === "choice") {
    return <ChoiceCards options={q.options ?? []} selected={value as number | undefined} onPick={(i) => onChange(i, 0)} />;
  }
  return (
    <div className="answer-layout">
      {q.image && <QuestionImage file={q.image} />}
      {q.type === "list" ? (
        <ListInputs clues={q.clues ?? []} value={value as string[] | undefined} onChange={onChange} />
      ) : q.type === "text" ? (
        <textarea
          className="answer-input"
          value={(value as string | undefined) ?? ""}
          placeholder={s.textPlaceholder}
          rows={2}
          autoFocus
          onChange={(e) => onChange(e.target.value || null)}
        />
      ) : (
        <NumberInput value={value as number | undefined} unit={q.unit} onChange={onChange} />
      )}
    </div>
  );
}

// ---- Geo: 2-minute limit per location ----

const GEO_SECONDS = 120;
const GEO_TIMER_PREFIX = "quizmas-geo-start:";

/** Forget all geo start times; called when a team sets up for a new game. */
function clearGeoTimers() {
  for (const k of Object.keys(localStorage)) if (k.startsWith(GEO_TIMER_PREFIX)) localStorage.removeItem(k);
}

/**
 * Seconds left on a geo question. The clock starts the first time the team opens the question and is
 * kept in localStorage, so navigating away and back (or reloading) doesn't restart it.
 */
function useGeoTimeLeft(team: TeamId, questionId: string) {
  const [startedAt] = useState(() => {
    const key = `${GEO_TIMER_PREFIX}${team}:${questionId}`;
    const stored = Number(localStorage.getItem(key));
    if (stored) return stored;
    const now = Date.now();
    localStorage.setItem(key, String(now));
    return now;
  });
  const [now, setNow] = useState(Date.now);
  const left = Math.max(0, Math.ceil(GEO_SECONDS - (now - startedAt) / 1000));
  useEffect(() => {
    if (left === 0) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [left === 0]);
  return left;
}

function GeoQuestion({
  team,
  q,
  value,
  mascot,
  onChange,
}: {
  team: TeamId;
  q: PublicQuestion;
  value: LatLng | undefined;
  mascot: string;
  onChange: (v: AnswerValue | null, debounceMs?: number) => void;
}) {
  const left = useGeoTimeLeft(team, q.id);
  const timeUp = left === 0;
  const clock = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
  return (
    <div className="geo-layout">
      {q.image && <QuestionImage file={q.image} />}
      <div className="geo-map">
        <div className={`geo-timer ${timeUp ? "up" : left <= 15 ? "low" : ""}`}>{timeUp ? s.geoTimeUp : s.geoTimeLeft(clock)}</div>
        <GeoPicker value={value} start={q.start} mascot={mascot} onPick={timeUp ? undefined : (p) => onChange(p, 0)} />
        {!timeUp && <p className="muted">{value ? s.geoPlaced : s.geoHint}</p>}
      </div>
    </div>
  );
}

function ListInputs({ clues, value, onChange }: { clues: string[]; value?: string[]; onChange: (v: string[] | null) => void }) {
  const set = (i: number, text: string) => {
    const next = clues.map((_, j) => (j === i ? text : (value?.[j] ?? "")));
    onChange(next.some((x) => x.trim()) ? next : null);
  };
  return (
    <ol className="list-inputs">
      {clues.map((clue, i) => (
        <li key={i}>
          <label>
            <span className="list-clue">{clue}</span>
            <input className="answer-input" value={value?.[i] ?? ""} autoFocus={i === 0} onChange={(e) => set(i, e.target.value)} />
          </label>
        </li>
      ))}
    </ol>
  );
}

function NumberInput({ value, unit, onChange }: { value?: number; unit?: string; onChange: (v: number | null) => void }) {
  const [raw, setRaw] = useState(value === undefined ? "" : formatNumber(value, 10));
  const invalid = Number.isNaN(parseNumber(raw));
  function change(next: string) {
    setRaw(next);
    const parsed = parseNumber(next);
    if (!Number.isNaN(parsed)) onChange(parsed);
  }
  return (
    <div>
      <div className="number-input">
        <input
          className="answer-input"
          inputMode="decimal"
          value={raw}
          placeholder={s.numberPlaceholder}
          autoFocus
          onChange={(e) => change(e.target.value)}
        />
        {unit && <span className="unit">{unit}</span>}
      </div>
      {invalid && <p className="error">{s.invalidNumber}</p>}
    </div>
  );
}
