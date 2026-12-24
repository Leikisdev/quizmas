import confetti from "canvas-confetti";
import { useEffect } from "react";
import type { LatLng, RevealView, ScreenView, TeamInfo } from "../../shared/types";
import { api, usePoll } from "../api";
import { ChoiceCards, FlyingBackground, Mascot, NumberLine, QuestionImage } from "../components/bits";
import { GeoReveal } from "../components/maps";
import { formatAnswer, formatNumber, formatPoints, imageUrl, teamName } from "../format";
import { s } from "../strings";

export function Screen() {
  const { data, error } = usePoll(() => api<ScreenView>("GET", "/api/screen"), 1500);
  if (!data) return <div className="tv center">{error ? s.somethingWrong(error.message) : s.loading}</div>;

  return (
    <div className="tv">
      {(data.phase === "lobby" || data.phase === "playing") && <FlyingBackground />}
      {data.phase === "lobby" && <Lobby teams={data.teams} />}
      {data.phase === "playing" && <Progress view={data} />}
      {data.phase === "reveal" && data.reveal && <Reveal view={data} reveal={data.reveal} />}
      {data.phase === "finished" && <Final view={data} />}
    </div>
  );
}

const Logo = ({ small }: { small?: boolean }) => (
  <img className={`tv-logo ${small ? "small" : ""}`} src={imageUrl("Bjelland_christmas.png")} alt="" />
);

function Lobby({ teams }: { teams: TeamInfo[] }) {
  return (
    <div className="tv-center">
      <Logo />
      <h1 className="tv-title">{s.homeTitle}</h1>
      <div className="tv-teams">
        {teams.map((t) => (
          <div key={t.id} className={`tv-team ${t.name ? "joined" : ""}`}>
            <Mascot file={t.mascot} size={180} />
            <h2>{t.name ? `${t.name} ${s.ready}` : s.waitingForTeams}</h2>
          </div>
        ))}
      </div>
    </div>
  );
}

function Progress({ view }: { view: ScreenView }) {
  return (
    <div className="tv-center">
      <Logo />
      <h1 className="tv-title">{s.quizRunning}</h1>
      <div className="tv-progress">
        {view.teams.map((t) => (
          <div key={t.id} className="tv-progress-row">
            <Mascot file={t.mascot} size={100} />
            <div className="tv-progress-body">
              <h2>{teamName(t)}</h2>
              <div className="progress-bar tv-bar">
                <div style={{ width: `${(t.answered / view.totalQuestions) * 100}%` }} />
              </div>
              <p>{t.submitted ? s.submittedBadge : s.answered(t.answered, view.totalQuestions)}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Reveal({ view, reveal: r }: { view: ScreenView; reveal: RevealView }) {
  const q = r.question;
  const teams = view.teams;

  return (
    <div className="tv-reveal">
      <div className="tv-reveal-header">
        <div>
          <div className="question-meta tv-meta">
            {q.roundTitle} · {s.questionOf(r.index + 1, r.total)}
          </div>
          <h1 className="tv-prompt">{q.prompt}</h1>
        </div>
        <Logo small />
      </div>

      {q.type === "geo" ? (
        <div className="tv-geo">
          {q.image && <QuestionImage file={q.image} />}
          <GeoReveal
            pins={teams
              .filter((t) => r.teamAnswers[t.id] && t.mascot)
              .map((t) => ({ team: t.id, mascot: t.mascot!, at: r.teamAnswers[t.id] as LatLng }))}
            correct={r.showAnswer ? (r.correct as LatLng) : undefined}
          />
        </div>
      ) : q.type === "choice" ? (
        <ChoiceCards
          options={q.options ?? []}
          correct={r.showAnswer ? (r.correct as number) : undefined}
          marks={teams.map((t) => ({ mascot: t.mascot, option: r.teamAnswers[t.id] as number | undefined }))}
        />
      ) : (
        (r.revealImage ?? q.image) && (
          <div className="tv-image">
            <QuestionImage file={(r.revealImage ?? q.image)!} />
          </div>
        )
      )}

      <div className="tv-answers">
        {teams.map((t) => {
          const points = r.score?.[t.id];
          const distance = r.distance?.[t.id];
          return (
            <div key={t.id} className={`tv-answer ${r.showAnswer && points ? "scored" : ""}`}>
              <Mascot file={t.mascot} size={72} />
              <div>
                <div className="tv-answer-team">{teamName(t)}</div>
                <div className="tv-answer-value">
                  {q.type === "geo"
                    ? r.showAnswer && distance !== undefined
                      ? s.kmOff(formatNumber(distance, distance < 10 ? 1 : 0))
                      : formatAnswer(q, r.teamAnswers[t.id])
                    : formatAnswer(q, r.teamAnswers[t.id])}
                </div>
              </div>
              {r.showAnswer && (
                <div className="tv-points">{points === null ? "…" : `+${formatPoints(points ?? 0)}`}</div>
              )}
            </div>
          );
        })}
      </div>

      {r.showAnswer && (
        <div className="tv-correct">
          <span>{s.correctAnswer}: </span>
          <strong>
            {q.type === "geo" ? (r.label ?? "🎯") : formatAnswer(q, r.correct)}
          </strong>
          {r.score && Object.values(r.score).some((p) => p === null) && <div className="muted">{s.judging}</div>}
        </div>
      )}

      {r.showAnswer && q.type === "number" && typeof r.correct === "number" && (
        <NumberLine
          correct={r.correct}
          guesses={teams
            .filter((t) => typeof r.teamAnswers[t.id] === "number")
            .map((t) => ({ team: t.id, mascot: t.mascot, value: r.teamAnswers[t.id] as number }))}
        />
      )}

      <Scoreboard view={view} />
    </div>
  );
}

function Scoreboard({ view }: { view: ScreenView }) {
  return (
    <div className="scoreboard">
      {view.teams.map((t) => (
        <div key={t.id} className="scoreboard-team">
          <Mascot file={t.mascot} size={48} />
          <span>{teamName(t)}</span>
          <strong>{formatPoints(view.totals[t.id])}</strong>
        </div>
      ))}
    </div>
  );
}

function Final({ view }: { view: ScreenView }) {
  const [a, b] = view.teams;
  const tie = view.totals.a === view.totals.b;
  const ranked = [...view.teams].sort((x, y) => view.totals[y.id] - view.totals[x.id]);
  const winner = ranked[0];

  useEffect(() => {
    const end = Date.now() + 4000;
    const id = setInterval(() => {
      if (Date.now() > end) return clearInterval(id);
      confetti({ particleCount: 80, spread: 100, origin: { x: Math.random(), y: Math.random() * 0.4 } });
    }, 300);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="tv-center tv-final">
      <h2 className="muted">{tie ? s.tie : s.winner}</h2>
      {tie ? (
        <div className="tv-teams">
          {[a, b].map((t) => (
            <div key={t.id} className="tv-team joined">
              <Mascot file={t.mascot} size={200} />
              <h1>{teamName(t)}</h1>
              <p className="tv-final-score">{s.points(formatPoints(view.totals[t.id]))}</p>
            </div>
          ))}
        </div>
      ) : (
        <>
          <div className="tv-winner">
            <Mascot file={winner.mascot} size={280} />
            <h1>{teamName(winner)}</h1>
            <p className="tv-final-score">{s.points(formatPoints(view.totals[winner.id]))}</p>
          </div>
          <h2 className="muted">{s.loser}</h2>
          {ranked.slice(1).map((t) => (
            <div key={t.id} className="tv-runner-up">
              <Mascot file={t.mascot} size={90} />
              <span>{teamName(t)}</span>
              <strong>{s.points(formatPoints(view.totals[t.id]))}</strong>
            </div>
          ))}
        </>
      )}
    </div>
  );
}
