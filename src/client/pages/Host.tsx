import { useState } from "react";
import type { HostQuestion, HostView, TeamId, TeamInfo } from "../../shared/types";
import { api, ApiError, usePoll } from "../api";
import { Mascot } from "../components/bits";
import { formatAnswer, formatNumber, formatPoints, teamName } from "../format";
import { s } from "../strings";

export function Host() {
  const key = new URLSearchParams(location.search).get("k") ?? "";
  const { data, error, refresh } = usePoll(() => api<HostView>("GET", "/api/host/state", undefined, key), 2000);
  const [actionError, setActionError] = useState<string | null>(null);

  if (!key) return <div className="page center">{s.missingKey}</div>;
  if (error instanceof ApiError && error.status === 401) return <div className="page center">{s.wrongKey}</div>;
  if (!data) return <div className="page center">{error ? s.somethingWrong(error.message) : s.loading}</div>;

  const act = async (method: string, path: string, body?: unknown) => {
    setActionError(null);
    try {
      await api(method, path, body, key);
    } catch (e) {
      setActionError(s.somethingWrong((e as Error).message));
    }
    await refresh();
  };

  const bothReady = data.teams.every((t) => t.name);
  const bothSubmitted = data.teams.every((t) => t.submitted);
  const submittedTeams = data.teams.filter((t) => t.submitted);
  const judged = data.questions.filter((q) => q.judged);
  const judgingLeft = judged.reduce((n, q) => n + submittedTeams.filter((t) => q.score[t.id] === null).length, 0);

  return (
    <div className="host">
      <h1>{s.hostTitle}</h1>
      <p className="phase-label">{s.phase[data.phase]}</p>

      <section className="host-teams">
        {data.teams.map((t) => (
          <div key={t.id} className="host-team">
            <Mascot file={t.mascot} size={40} />
            <div>
              <strong>{t.name ?? s.notSetUp}</strong>
              <div className="muted">
                {s.answered(t.answered, data.questions.length)} {t.submitted && `· ${s.submittedBadge}`}
              </div>
            </div>
            <span className="host-total">{formatPoints(data.totals[t.id])}</span>
          </div>
        ))}
      </section>

      {actionError && <p className="error">{actionError}</p>}

      {data.phase === "lobby" && (
        <section>
          <button className="btn btn-primary btn-big" disabled={!bothReady} onClick={() => act("POST", "/api/host/start")}>
            {s.start}
          </button>
          {!bothReady && <p className="muted">{s.startNeedsTeams}</p>}
        </section>
      )}

      {data.phase === "playing" && (
        <section>
          <button
            className="btn btn-primary btn-big"
            disabled={!bothSubmitted}
            onClick={() => act("POST", "/api/host/reveal")}
          >
            {s.startReveal}
          </button>
          {!bothSubmitted && <p className="muted">{s.revealNeedsSubmit}</p>}
        </section>
      )}

      {data.phase === "reveal" && data.reveal && (
        <RevealControl view={data} act={act} />
      )}

      {data.phase === "finished" && (
        <section>
          <button className="btn" onClick={() => act("POST", "/api/host/prev")}>
            {s.back}
          </button>
        </section>
      )}

      {data.phase !== "lobby" && (
        <details className="judging" open={data.phase === "playing"}>
          <summary>{submittedTeams.length ? s.judgingTitle(judgingLeft) : s.judgingTitle(-1)}</summary>
          {submittedTeams.length === 0 ? (
            <p className="muted">{s.judgingWaiting}</p>
          ) : (
            judged.map((q) => (
              <JudgeCard key={q.id} q={q} teams={submittedTeams} act={act} number={data.questions.indexOf(q) + 1} />
            ))
          )}
        </details>
      )}

      <section className="danger-zone">
        <button
          className="btn btn-danger"
          onClick={() => confirm(s.resetConfirm) && act("POST", "/api/host/reset")}
        >
          {s.reset}
        </button>
      </section>
    </div>
  );
}

type Act = (method: string, path: string, body?: unknown) => Promise<void>;

function RevealControl({ view, act }: { view: HostView; act: Act }) {
  const r = view.reveal!;
  const q = view.questions[r.index];
  const last = r.index === r.total - 1;
  const nextLabel = !r.showAnswer ? s.showAnswer : last ? s.showResult : s.nextQuestion;
  const pending = q.judged && view.teams.some((t) => q.score[t.id] === null);

  return (
    <section className="reveal-control">
      <div className="question-meta">
        {q.roundTitle} · {s.questionOf(r.index + 1, r.total)}
      </div>
      <h2>{q.prompt}</h2>
      <p className="muted">{r.showAnswer ? s.stepCorrect : s.stepAnswers}</p>
      <p>
        <strong>{s.correctAnswer}:</strong> {formatCorrect(q)}
      </p>
      {q.judged ? (
        <JudgeCard q={q} teams={view.teams} act={act} />
      ) : (
        <ul className="plain">
          {view.teams.map((t) => (
            <li key={t.id}>
              {teamName(t)}: {formatAnswer(q, q.answers[t.id])} → {formatPoints(q.score[t.id] ?? 0)}
            </li>
          ))}
        </ul>
      )}
      {r.showAnswer && pending && <p className="warning">{s.pendingWarning}</p>}
      <div className="reveal-buttons">
        <button className="btn" disabled={view.revealPos === 0} onClick={() => act("POST", "/api/host/prev")}>
          {s.prev}
        </button>
        <button className="btn btn-primary btn-big" onClick={() => act("POST", "/api/host/next")}>
          {nextLabel}
        </button>
      </div>
    </section>
  );
}

function formatCorrect(q: HostQuestion) {
  if (q.type === "geo") return q.label ?? `${q.answer.lat.toFixed(4)}, ${q.answer.lng.toFixed(4)}`;
  if (q.type === "number") return q.unit ? `${formatNumber(q.answer)} ${q.unit}` : formatNumber(q.answer);
  if (q.type === "list" || q.type === "choice") return formatAnswer(q, q.answer);
  return q.answer;
}

function JudgeCard({ q, teams, act, number }: { q: HostQuestion; teams: TeamInfo[]; act: Act; number?: number }) {
  return (
    <div className="judge-card">
      {number !== undefined && (
        <div className="judge-question">
          <strong>{number}.</strong> {q.prompt}
          <div className="muted">
            {s.correctAnswer}: {formatCorrect(q)}
          </div>
        </div>
      )}
      {teams.map((t) => (
        <JudgeRow key={t.id} q={q} team={t} act={act} />
      ))}
    </div>
  );
}

function JudgeRow({ q, team, act }: { q: HostQuestion; team: TeamInfo; act: Act }) {
  const max = q.points ?? 1;
  const current = q.score[team.id];
  const [custom, setCustom] = useState("");
  const set = (points: number | null) => act("PUT", "/api/host/verdict", { team: team.id as TeamId, questionId: q.id, points });
  const options = [0, max / 2, max];

  return (
    <div className={`judge-row ${current === null ? "pending" : ""}`}>
      <div className="judge-answer">
        <Mascot file={team.mascot} size={28} />
        <span>{formatAnswer(q, q.answers[team.id])}</span>
      </div>
      <div className="judge-buttons">
        {options.map((p) => (
          <button key={p} className={`btn btn-small ${current === p ? "selected" : ""}`} onClick={() => set(p)}>
            {formatPoints(p)}
          </button>
        ))}
        <input
          className="judge-custom"
          inputMode="decimal"
          placeholder="…"
          value={custom}
          onChange={(e) => setCustom(e.target.value)}
        />
        <button
          className="btn btn-small"
          disabled={!custom.trim() || Number.isNaN(Number(custom.replace(",", ".")))}
          onClick={() => {
            set(Number(custom.replace(",", ".")));
            setCustom("");
          }}
        >
          {s.setPoints}
        </button>
        {current !== null && !options.includes(current) && (
          <span className="badge">{formatPoints(current)}</span>
        )}
      </div>
    </div>
  );
}
