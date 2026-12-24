import type { AnswerValue, PublicQuestion, TeamId, TeamInfo } from "../shared/types";
import { s } from "./strings";

/** Norwegian number formatting; no thousands separator below 10 000 so years read as "1973". */
export function formatNumber(n: number, maxDecimals = 2): string {
  return n.toLocaleString("nb-NO", { maximumFractionDigits: maxDecimals, useGrouping: Math.abs(n) >= 10000 });
}

export const formatPoints = (p: number) => formatNumber(p);

export function formatAnswer(q: Pick<PublicQuestion, "type" | "unit" | "options">, v: AnswerValue | undefined): string {
  if (v === undefined || (typeof v === "string" && !v.trim())) return s.noAnswer;
  if (q.type === "choice" && typeof v === "number") return q.options?.[v]?.text ?? "?";
  if (typeof v === "string") return v;
  if (Array.isArray(v)) return v.map((x, i) => `${i + 1}. ${x.trim() || "–"}`).join("\n");
  if (typeof v === "number") return q.unit ? `${formatNumber(v)} ${q.unit}` : formatNumber(v);
  return s.pinPlaced;
}

/** Accepts "3,5", "3.5", "1 000". Returns null for empty, NaN for garbage. */
export function parseNumber(raw: string): number | null {
  const cleaned = raw.replace(/[\s\u00a0]/g, "").replace(",", ".");
  if (cleaned === "") return null;
  return /^-?\d*\.?\d+$/.test(cleaned) ? Number(cleaned) : NaN;
}

export const teamName = (t: TeamInfo) => t.name ?? s.defaultTeamName(t.id);
export const mascotUrl = (file: string) => `/mascots/${file}`;
export const imageUrl = (file: string) => `/images/${file}`;
export const otherTeam = (t: TeamId): TeamId => (t === "a" ? "b" : "a");
