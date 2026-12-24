# Quizmas: notes for agents

A family Christmas quiz played once, on Christmas Eve (24 Dec 2026). There are two teams on laptops, a host on a phone, and a TV for the waiting screen and the reveal. [PLAN.md](PLAN.md) is the design spec and [README.md](README.md) covers running and deploying.

## Ground rules

- **Keep it simple.** This runs for one evening. Choose the smallest change that works, and skip extra safeguards, abstractions, migrations and "just in case" code.
- **UI text is Norwegian; code and comments are English.** Put user-facing strings in `src/client/strings.ts` (the `s` object), not inline in components.
- **Answers never reach the teams.** Only the Worker imports `quiz.ts`. Team responses carry `PublicQuestion` (no `answer` or `label`). The TV gets the correct answer only when the reveal reaches that question. Keep it this way whenever you add a field.
- **Question ids are positional** (`q1`, `q2`, … across all rounds, in order). Reordering or inserting questions changes the ids of stored answers, so the game must be reset afterwards (host page → *Nullstill spillet*).

## Commands

```sh
npm run dev     # Vite + local Workers runtime + local D1, listening on the LAN
npm test        # Vitest; covers scoring only (src/worker/scoring.test.ts)
npx tsc -p tsconfig.worker.json --noEmit && npx tsc -p tsconfig.app.json --noEmit   # type-check both halves
npm run deploy  # build + deploy to *.workers.dev
```

- The local host key is in `.dev.vars` (`HOST_KEY=dev`), so open `/host?k=dev`. Local D1 data lives in `.cloudflare/state/`.
- The user often has `npm run dev` running with a game in progress. Read-only `GET`s against it are fine. Don't post setup, answers, start or reset to it without asking, because that changes their game state.

## Architecture

```
quiz.ts ──► src/worker/index.ts (Hono on a Cloudflare Worker) ◄──► D1
                 │  /api/team/:team/*   /api/screen   /api/host/* (x-host-key)
                 ▼
   React SPA (src/client), every page polls its endpoint every ~2 s
     /play/a, /play/b → Play.tsx    /host → Host.tsx    /screen → Screen.tsx
```

- **One Worker** serves the static SPA and `/api/*` (`runWorkerFirst` in `cloudflare.config.ts`). There is no CORS and there are no WebSockets: clients poll with `usePoll` (`src/client/api.ts`).
- **Config** is in `cloudflare.config.ts`, not `wrangler.jsonc` (the Cloudflare Vite plugin v2 doesn't read it). The bindings are `DB` (D1) and `HOST_KEY` (secret).
- **No migrations.** `src/worker/schema.ts` runs `CREATE TABLE IF NOT EXISTS` on the first request. A schema change means editing that file and resetting the local state, or adding a column by hand.
- **State is loaded fresh from D1 on every request** (`loadGame`, a single `db.batch`). The tables are `teams`, `answers` (value stored as JSON), `verdicts` (host-given points) and `state` (`phase`, `reveal_pos`).
- **Phases** run `lobby → playing → reveal → finished` and only the host moves them along. During the reveal, `revealPos` takes two steps per question: even means the teams' answers are shown, odd means the correct answer and points are shown too.
- **Scoring** is in `src/worker/scoring.ts`. *Judged* questions (`text`, `list`, `number` with `mode: "exact"`) use the host's verdicts, and a blank answer automatically scores 0. *Auto* questions (`number` with `mode: "closest"`, `geo`) give `points` to the closer team, and a tie gives both teams the points. `choice` questions give `points` to every team that picked the right card.

## File map

| Path | What's there |
|---|---|
| `quiz.ts` | Quiz content: mascots, rounds, questions with answers. The header comment documents the question types. |
| `src/shared/types.ts` | All types shared by Worker and client: authoring types (`Question` union), `PublicQuestion`, `AnswerValue`, and the view shapes each endpoint returns (`TeamView`, `ScreenView`, `HostView`, `RevealView`). Start here. |
| `src/worker/index.ts` | Every API route, `toPublic` (strips answers), `parseAnswer` (validates incoming answers per type), `revealView`, totals. |
| `src/worker/scoring.ts` | `isJudged`, `distances`, `scoreQuestion`, `sumScores`. |
| `src/worker/schema.ts` | Table definitions, created on first request. |
| `src/client/main.tsx` | Tiny path-based router. |
| `src/client/pages/Play.tsx` | Team page: setup (name + mascot), question navigation, debounced autosave (`useAnswers`), per-type inputs (`QuestionInput`), final submit. |
| `src/client/pages/Host.tsx` | Host phone page: start, progress, judging (`JudgeCard`/`JudgeRow`), reveal stepping, reset. |
| `src/client/pages/Screen.tsx` | TV: lobby, progress, reveal, scoreboard, final screen with confetti. |
| `src/client/components/` | `bits.tsx` (Mascot, QuestionImage, NumberLine), `maps.tsx` (Leaflet `GeoPicker` and `GeoReveal`). |
| `src/client/format.ts` | `formatAnswer`, number parsing and formatting (nb-NO), URL helpers. |
| `src/client/strings.ts` | All Norwegian UI text. |
| `public/mascots/`, `public/images/` | Mascot SVGs; question images (referenced as `image: "geo/foo.jpg"`). |

## Adding a question type

Adding one touches these places (the `list` type is a worked example):

1. `src/shared/types.ts`: add the authoring type to the `Question` union, any team-visible fields to `PublicQuestion`, and the answer's shape to `AnswerValue`.
2. `src/worker/index.ts`: copy the team-visible fields in `toPublic` and validate the value in `parseAnswer`.
3. `src/worker/scoring.ts`: decide judged or auto in `isJudged`, update `isBlank` if the value isn't a string, and update `distances` if the type is auto-scored.
4. `src/client/pages/Play.tsx`: add the input in `QuestionInput` and update `isAnswered`.
5. `src/client/format.ts` (`formatAnswer`) and `formatCorrect` in `Host.tsx`: these show the answer on the host phone and the TV.
6. Document the type in the header comment of `quiz.ts`.

`#root` has `white-space: pre-line`, so a `\n` in a prompt or formatted answer renders as a line break.

## Verifying changes

- Type-check both projects (the command above). `tsconfig.app.json` covers `src/client` + `src/shared`, and `tsconfig.worker.json` covers `src/worker` + `src/shared` + `quiz.ts`.
- Run `npm test` when you touch scoring.
- Apart from scoring there are no tests. UI changes are checked by a manual dry run in the browser.
