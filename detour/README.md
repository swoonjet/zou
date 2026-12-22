# Detour

Three tools for creatives that share one image library and one tray.
Built so far: **Collision**. Next: Current, then Constraint, then the tray.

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

Without a key the app uses The Met's free collection.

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
| `components/` | What you see on screen. |

`npm test` checks the map logic.
