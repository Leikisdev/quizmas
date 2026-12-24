### Christmas quiz time

Family Christmas quiz: two teams on laptops, the host on a phone, the reveal on the TV. See [PLAN.md](PLAN.md) for the design.

## Pages

| Page | Who |
|---|---|
| `/play/a`, `/play/b` | Team laptops |
| `/host?k=<HOST_KEY>` | Host (phone) |
| `/screen` | TV |

## Writing the quiz

Edit [`quiz.ts`](quiz.ts). Images go in `public/images/` (refer to them as `image: "geo/bryggen.jpg"`), mascots in `public/mascots/` and the list in `quiz.ts`.
Question ids are numbered by position, so **reset the game after reordering questions**.

## Run locally

```sh
npm install
npm run dev          # http://localhost:5173, also on your LAN for testing with real devices
npm test             # scoring tests
```

The local host key is set in `.dev.vars` (`HOST_KEY=dev`), so open `/host?k=dev`.
The database creates its own tables on first request. Local data lives in `.cloudflare/state/`.

## Deploy

```sh
npx cf auth login                                         # once
npm run deploy                                            # build + deploy; D1 is created on first deploy
npx cf workers secrets update HOST_KEY --worker quizmas   # once; pick any word, e.g. nisse-gløgg-2026
```

Then open `https://quizmas.<your-subdomain>.workers.dev/host?k=<your key>` on your phone.

Before the real game, press **Nullstill spillet** on the host page.
