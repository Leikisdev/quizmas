import { useCallback, useRef, useState } from "react";
import type { AnswerValue, LatLng, PublicQuestion, TeamId, TeamView } from "../../shared/types";
import { api, ApiError, usePoll } from "../api";
import { Mascot, QuestionImage } from "../components/bits";
import { GeoPicker } from "../components/maps";
import { formatNumber, mascotUrl, parseNumber } from "../format";
import { s } from "../strings";

export function Play({ team }: { team: TeamId }) {
  const { data, error, refresh } = usePoll(() => api<TeamView>("GET", `/api/team/${team}`), 2000);

  if (!data) return <div className="page center">{error ? s.somethingWrong(error.message) : s.loading}</div>;
  const me = data.teams.find((t) => t.id === team)!;

  if (data.phase === "lobby") {
    if (!me.name) return <Setup team={team} view={data} onDone={refresh} />;
    return (
      <div className="page center">
        <Mascot file={me.mascot} size={160} />
        <h1>{me.name}</h1>
        <p className="muted">{s.waitingForStart}</p>
      </div>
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
        <QuestionInput key={q.id} q={q} value={answers[q.id]} mascot={me.mascot!} onChange={(v, d) => setAnswer(q.id, v, d)} />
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

const isAnswered = (v: AnswerValue | undefined) => v !== undefined && !(typeof v === "string" && !v.trim());

function QuestionInput({
  q,
  value,
  mascot,
  onChange,
}: {
  q: PublicQuestion;
  value: AnswerValue | undefined;
  mascot: string;
  onChange: (v: AnswerValue | null, debounceMs?: number) => void;
}) {
  if (q.type === "geo") {
    return (
      <div className="geo-layout">
        {q.image && <QuestionImage file={q.image} />}
        <div className="geo-map">
          <GeoPicker value={value as LatLng | undefined} start={q.start} mascot={mascot} onPick={(p) => onChange(p, 0)} />
          <p className="muted">{value ? s.geoPlaced : s.geoHint}</p>
        </div>
      </div>
    );
  }
  return (
    <div className="answer-layout">
      {q.image && <QuestionImage file={q.image} />}
      {q.type === "text" ? (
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
