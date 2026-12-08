# Testing

**Version:** 0.4.0

## Developer tests (automated)
`npm test` (or `run_test.bat`) — Vitest. `npx vitest run` for a single pass.

[`tests/api.test.js`](tests/api.test.js) starts the real API (`server/api.js`) on a random port against a
**temporary** database — `data/coldcall.db` is never touched — and drives it both directly and through the
browser client `src/lib/supabase.js`, using the same calls the app's hooks and pages make.

| Area | What is checked |
|---|---|
| Database setup | Tables are created and the call script / handlers are seeded on first start. |
| Auth | Sign up, duplicate sign-up refused, case-insensitive email, wrong password refused, sign-out ends the session, short password refused. |
| Imported users | A Supabase user without a password sets it on first sign-in; afterwards only that password works. |
| Access | Data requests without a session get 401; `users`/`sessions`/unknown tables refused; unknown column names refused (no SQL injection through names); update/delete without a filter refused; CHECK constraints enforced. |
| Privacy of calls | Another user can't see, update or delete my call; `user_id` sent by the client is ignored. |
| Client — calls | Create → update (JSON array + boolean round-trip) → fetch → list (order/limit) → today's calls (gte/lte) → delete, as in `useCall.js`. |
| Client — auth | `signUp`, `getUser`, `signInWithPassword`, `signOut`, `onAuthStateChange` events. |
| Client — realtime | Script edits notify `channel().on('postgres_changes')` subscribers; `removeChannel` stops them (`useScripts.js`). |
| Client — admin | Step options insert and multi-column `order('step_id, display_order')` (`AdminPage.jsx`). |

Current result: **14 / 14 passing**.

## Manual test flow
[TEST_FLOW.md](TEST_FLOW.md) — end-to-end walk through sign-up, a full 7-step call, branching and post-call capture.

## Not covered yet
- React component tests and browser (Playwright) scripts.
- `npm start` standalone server (`server/index.js`) static file serving.
