import type { AnswerValue, FullQuestion, LatLng, QuestionScore, TeamId } from "../shared/types";
import { TEAM_IDS } from "../shared/types";

/** Questions the host judges by hand. */
export const isJudged = (q: FullQuestion) =>
  q.type === "text" || q.type === "list" || (q.type === "number" && q.mode === "exact");

/** Great-circle distance in km. */
export function haversineKm(a: LatLng, b: LatLng): number {
  const R = 6371;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** How far each team's answer is from the truth, for "closest" questions. Missing answers are left out. */
export function distances(
  q: FullQuestion,
  answers: Partial<Record<TeamId, AnswerValue>>,
): Partial<Record<TeamId, number>> {
  const out: Partial<Record<TeamId, number>> = {};
  for (const t of TEAM_IDS) {
    const a = answers[t];
    if (a === undefined) continue;
    if (q.type === "geo" && typeof a === "object" && !Array.isArray(a)) out[t] = haversineKm(a, q.answer);
    if (q.type === "number" && typeof a === "number") out[t] = Math.abs(a - q.answer);
  }
  return out;
}

/**
 * Points per team for one question.
 * - Judged questions: the host's verdict; a blank answer scores 0 without a verdict; otherwise null (pending).
 * - Choice questions: every team that picked the right option gets `points`.
 * - Closest questions: the closer team gets `points`; a tie gives both; no answer gives 0.
 */
export function scoreQuestion(
  q: FullQuestion,
  answers: Partial<Record<TeamId, AnswerValue>>,
  verdicts: Partial<Record<TeamId, number>>,
): QuestionScore {
  if (isJudged(q)) {
    const score = { a: null, b: null } as QuestionScore;
    for (const t of TEAM_IDS) {
      const v = verdicts[t];
      if (v !== undefined) score[t] = v;
      else if (isBlank(answers[t])) score[t] = 0;
    }
    return score;
  }

  const points = q.points ?? 1;
  if (q.type === "choice") {
    const score = { a: 0, b: 0 } as QuestionScore;
    for (const t of TEAM_IDS) if (answers[t] === q.answer) score[t] = points;
    return score;
  }

  const d = distances(q, answers);
  const best = Math.min(...TEAM_IDS.map((t) => d[t] ?? Infinity));
  const score = { a: 0, b: 0 } as QuestionScore;
  if (best === Infinity) return score;
  for (const t of TEAM_IDS) if (d[t] === best) score[t] = points;
  return score;
}

function isBlank(a: AnswerValue | undefined) {
  if (Array.isArray(a)) return a.every((x) => x.trim() === "");
  return a === undefined || (typeof a === "string" && a.trim() === "");
}

/** Sum of scores; pending (null) counts as 0. */
export function sumScores(scores: QuestionScore[]): Record<TeamId, number> {
  const totals = { a: 0, b: 0 } as Record<TeamId, number>;
  for (const s of scores) for (const t of TEAM_IDS) totals[t] += s[t] ?? 0;
  return totals;
}
