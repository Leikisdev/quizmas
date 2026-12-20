# Quizmas: plan

Family Christmas quiz, played on Christmas Eve 2026 (24 Dec). Keep it simple: no overengineering.

## Format
- Self-paced, **two teams**, same room, same evening, **one laptop per team**.
- Host (not playing) uses **phone** as a remote. **TV** shows waiting screen and reveal.
- Both teams get the same questions.

## Pages
| Route | Device | Auth |
|---|---|---|
| `/play/a`, `/play/b` | Team laptops | none |
| `/host?k=HOST_KEY` | Host phone (mobile-first) | `HOST_KEY` secret |
| `/screen` | TV | none (only shows what's been revealed) |

UI text in **Norwegian** (all strings in `strings.ts`); code in English.

## Game phases (host-controlled)
1. **lobby**: teams pick name + mascot (set once, no editing; mascot taken by the other team is greyed out). TV shows teams/mascots as they join.
2. **playing**: host presses Start; both teams start at once. TV shows each team's progress (`14/25 besvart`).
3. **reveal**: only possible once **both teams have submitted**. Host steps question by question from phone.
4. **finished**: winner's mascot + both teams' names, mascots and scores, confetti.

Host has a **Reset game** button (with confirm) that wipes state back to lobby.

## Team play
- Free navigation between questions, progress bar.
- Answers **autosave** to backend (upsert); editable until the team presses **final submit**, which locks them.
- No time limits.

## Question types and scoring
| Type | Scoring |
|---|---|
| `text` | Host judges, any points (quick 0 / ½ / 1 + custom value) |
| `number`, `mode: "exact"` | Host judges, any points |
| `number`, `mode: "closest"` | Auto: closer team gets 1; tie = both get 1 |
| `geo` | Auto: closer pin gets 1; tie = both get 1 |

- Optional `image` on any question. No audio.
- Optional per-question `points` (default 1) for auto-scored questions.
- **Judging:** pre-judge any time after a team has submitted, or judge live during the reveal; unjudged questions are judged when the reveal reaches them. Judging UI shows the correct answer next to each team's answer.

## Geo round
- Photo left, Leaflet + OpenStreetMap map (labels on) right; click to place the team's mascot as a pin, click again to move it.
- Default start view: whole world; optional per-question `start: { lat, lng, zoom }`.
- Reveal: fit both pins + true location, lines to answer, distance in km, point to the closer team.

## Reveal per question on TV
Question → both teams' answers → correct answer → points (live-judged if needed) → running score.
- number: both guesses + true value on a number line
- geo: map as above
- text: both answers + correct answer + verdict

## Content
`quiz.ts` (type-checked) holds teams' mascot list, rounds and questions with answers. Images in `public/`, mascots (4–5, square, transparent) in `public/mascots/`.
Answers live **server-side only**: the team API never returns them, and `/screen` only gets them as the reveal reaches each question.

## Stack
- React + TypeScript + Vite frontend, Leaflet (`react-leaflet`).
- One Cloudflare Worker (Hono) serving static assets + `/api/*`. No CORS.
- **D1** for state. Clients poll every ~2 s (no WebSockets). The Worker creates its tables on first request (`src/worker/schema.ts`), so there are no migrations to run.
- Config in `cloudflare.config.ts` (the Cloudflare Vite plugin v2 no longer reads `wrangler.jsonc`).
- Deploy: `npm run deploy` (`vite build && cf deploy --prebuilt`) to `*.workers.dev`. No CI.
- Local: `npm run dev` (Vite + Workers runtime, local D1); `HOST_KEY` in `.dev.vars`.

```sql
answers  (team, question_id, value, updated_at)  -- PK (team, question_id)
teams    (team, name, mascot, submitted_at)
verdicts (team, question_id, points)
state    (key, value)  -- phase, reveal position
```

## Testing
Vitest for **scoring only** (distance, closest + ties, summing partial points). Everything else: dry run.

## Timeline
| Day | Goal |
|---|---|
| 20–21 Dec | Skeleton playable end to end: Worker, D1, team setup, text/number, host progress, deploy |
| 22 Dec | Geo, TV reveal, live judging, final screen |
| 23 Dec | Dry run on real hardware + home Wi-Fi; styling + mascots |
| 23–24 Dec | Real questions in `quiz.ts`, deploy, reset |

## Stretch goals
- Per-round breakdown on final screen
- Fun stats (closest geo guess, biggest miss)
