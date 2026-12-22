# Detour

Three tools for creatives that share one image library and one tray.
Built so far: **Collision**, **Current** and **Constraint**. Next: the shared tray.

## Run it on your computer

1. Install **Node.js** (the "LTS" button) from https://nodejs.org. You need version 22.13 or newer.
2. Open the Terminal app (on Windows: PowerShell) in this `detour` folder.
3. Paste this and press Enter. You only need it the first time:
   ```
   npm install
   ```
4. Paste this and press Enter:
   ```
   npm run dev
   ```
5. Open http://localhost:3000. To stop the app, press Ctrl+C in the terminal.

The first collision is slow because the image matching model (roughly 150 MB) downloads once.

## Connect Are.na

Without a key, searches use The Met's free collection only. Pasting a link to an Are.na image into
Current works without a key, and so does following the channels it sits in.

1. Upgrade to Premium at https://www.are.na/billing (Are.na only allows search for Premium accounts).
2. Go to https://www.are.na/settings/personal-access-tokens and create a token with **read** access.
3. In this folder, make a copy of `.env.example` and name the copy `.env.local`.
4. Open `.env.local` and paste the token straight after `ARENA_TOKEN=`. Put a website or email after `ARENA_CONTACT=`.
5. Stop the app and start it again.

Never share `.env.local` or paste the token into a chat.

## Where things are

| Path | What it does |
|---|---|
| `data/` | Everything the app saves: recipes, uploads, cache. Delete it to start fresh. |
| `lib/sources/` | One small file per image source. `source.ts` explains how to add one. |
| `lib/embed.ts` | Compares words and pictures. |
| `lib/place.ts`, `lib/layout.ts` | Decide where each image sits on the map. |
| `lib/look.ts` | Measures an image's colours and shape. |
| `lib/moves.ts` | Decides what counts as "same", and the labels on each step in Current. |
| `lib/drift.ts` | Finds the next steps in Current. |
| `lib/cards.ts` | The instructions Claude gets for writing cards, and the ready-made set. |
| `components/` | What you see on screen. |

## Connect Claude (for Constraint)

Without a key, Constraint deals from a small set of ready-made cards that aren't tuned to your brief.

1. Sign in at https://platform.claude.com. This is separate from a claude.ai subscription.
2. Add a little credit under Billing.
3. Go to https://platform.claude.com/settings/keys and create a key.
4. Paste it straight after `ANTHROPIC_API_KEY=` in `.env.local`, then stop and restart the app.

Your brief is sent to Claude to write the cards. The app itself keeps it only in your browser.

## Cosmos

Cosmos has no official API, and its terms forbid scrapers, so the app never fetches from it.
You can add images you saved yourself: on Current's first screen, paste the Cosmos link as the
source, then choose the images. They're credited to Cosmos and link back.

`npm test` checks the map, trail and card logic.
