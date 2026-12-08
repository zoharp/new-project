# Deployment (local)

**Version:** 0.4.0 — the app runs on your own machine. There is no cloud backend anymore (Supabase was
removed); Vercel alone can't host it because the API needs a Node process with a disk.

## Prerequisites
- **Node.js ≥ 22.5** (SQLite is built in — nothing else to install). Check with `node -v`.
- `.env` with `VITE_ELEVENLABS_API_KEY` (copy `.env.example`).

## Run for daily use
| Way | Command | Notes |
|---|---|---|
| Double-click | `run_dev.bat` | Frees port 3000, installs packages on first run, starts the app, opens the browser. |
| Dev server | `npm run dev` | http://localhost:3000 — Vite serves the UI **and** `/api`. |
| Built app | `npm run build` then `npm start` | One Node process serves `dist/` + `/api` on `PORT` (default 3000). |

First install: `npm install --legacy-peer-deps` (a pre-existing peer-version clash between
`@vitejs/plugin-react` 4 and Vite 8 makes plain `npm install` fail).

## First start
`data/coldcall.db` is created automatically and seeded (see SCHEMA.md → Seeding). Sign up on the login page,
or sign in with your old Supabase email if you imported your calls (the password you type the first time
becomes your password).

## Moving off Supabase (done 2026-12-07 — call history intentionally not migrated; kept for reference)
1. Stop the app.
2. `SUPABASE_EMAIL=… SUPABASE_PASSWORD=… npm run export:supabase` (PowerShell:
   `$env:SUPABASE_EMAIL="…"; $env:SUPABASE_PASSWORD="…"; npm run export:supabase`). Prints the row counts.
3. Delete `data/coldcall.db*` and start the app — it re-seeds from `data/supabase-export.json`.
4. Check the dashboard shows your calls, then remove `VITE_SUPABASE_*` from `.env` and close the Supabase project.

## Post-deployment check
- Sign in, start a call, go through a step, end the call and save the outcome — it appears on the dashboard.
- Admin → edit a script → the change shows on the call screen.
- `npm test` — 14 developer tests, all passing.

## Backup & rollback
- **Backup:** stop the app and copy `data/coldcall.db` (plus `-wal`/`-shm` if present).
- **Restore:** stop the app, put the copied file back.
- **Code rollback:** `git checkout v0.3.1` returns to the Supabase version (needs the Supabase project and
  `VITE_SUPABASE_*` in `.env`).
