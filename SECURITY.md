# Security

**Version:** 0.4.0 — local-only app (SQLite on the user's machine). Not designed to be exposed to the internet.

## Authentication
- Local email/password accounts in the `users` table. Passwords are hashed with **scrypt** (16-byte random salt,
  64-byte key) and compared in constant time. Minimum length: 6 characters.
- Signing in creates a random 256-bit **session token** (`sessions` table). The browser keeps it in
  `localStorage` (`coldcall_token`) and sends it as `Authorization: Bearer …`. Sign-out deletes the session.
  Sessions don't expire.
- **Imported Supabase users** have no password hash; whoever signs in first with that email sets the password.
  Acceptable on a single-user local install; don't expose the server to other machines before those accounts
  are claimed.

## Authorization (replaces Supabase RLS)
Enforced in `server/api.js`:
- Every `/api/query` request needs a valid session (401 otherwise).
- Only `call_scripts`, `resistance_handlers`, `step_options` and `calls` are reachable; `users` and `sessions` are not.
- `calls` are always filtered by, and stamped with, the signed-in user's id — users can't read, change or
  delete each other's calls, and can't create calls for someone else.
- Scripts, handlers and options are shared: every signed-in user can edit them (same as before).

## Injection
- Table names are whitelisted; every column name in filters, ordering and values is checked against the live
  schema (`PRAGMA table_info`) before it goes into SQL. All values are bound parameters.
- Update and delete without a filter are refused.
- Script HTML is rendered with `dangerouslySetInnerHTML` in `ScriptDisplay.jsx` **without sanitisation**. Only
  signed-in users can edit scripts, so on a local single-user install this is low risk; add DOMPurify before
  sharing the app with anyone else.

## Network exposure
- `npm run dev` / `run_dev.bat` serve on `localhost:3000`. `npm start` listens on all interfaces on `PORT`
  (default 3000) — keep it behind the local firewall.
- No HTTPS: fine on localhost; required if this is ever served to other machines.

## Secrets
- `.env` holds `VITE_ELEVENLABS_API_KEY`. It is a `VITE_` variable, so it is visible in the browser — intended
  for a local tool; move TTS behind the server before any shared deployment.
- `VITE_SUPABASE_*` are only needed for the one-time `npm run export:supabase`; remove them afterwards.
- `data/` (database + Supabase export with call history) is git-ignored.

## Data protection
- All call data stays on the local disk in `data/coldcall.db`. Back it up by copying the file with the app stopped.
