# Cold Call Guide Tool

**Version:** 0.4.0  
**Status:** In Development (v0.4.0: Local SQLite — Supabase removed)  
**Timeline:** 10 business days (2 weeks)  
**Team:** 1 Full-Stack Engineer  
**Repository:** https://github.com/zoharp/cold-call

---

## Project Overview

Interactive web-based cold call script guide for Orcanos sales reps. Helps navigate the 7-step founder cold call script, manage objection handling, and track call outcomes with professional formatting and real-time script editing.

**Stack:** React 18 + Vite + SQLite (`node:sqlite`, Node ≥ 22.5) + Tailwind CSS + React-Quill  
**Hosting:** Local — `npm run dev` (Vite serves the app + `/api`), or `npm run build && npm start`  
**Auth:** Local email/password (scrypt hashes + session tokens in SQLite)  
**TTS:** ElevenLabs (professional narration)  
**Text Editor:** React-Quill (rich text formatting)

---

## Current versions (update after every bump)
- **Frontend:** `0.4.0`
- **Backend:** `0.4.0` (local SQLite API in `server/`)

---

## Current Status — v0.4.0: Local SQLite (Supabase removed) ✅

- ✅ Data in `data/coldcall.db` (SQLite via `node:sqlite`); API in `server/`, served by Vite (`npm run dev`) or `npm start`
- ✅ Local email/password auth; per-user access to calls enforced in `server/api.js`
- ✅ `src/lib/supabase.js` is now a local client with the same call shape — components unchanged
- ✅ Script content exported from Supabase into `server/seed.json`; old call history intentionally not migrated

### Earlier: Phase 3.2 — Linear Step Progression + Branching Refactor ✅

### Phase 3.2 Changes ✅
- ✅ Added `next_step_id` field to call_scripts table
- ✅ Set linear progression: Step 1→2, 2→3, 3→4, etc.
- ✅ Removed dummy "Continue" options from step_options
- ✅ Admin panel: Added "Default Next Step" dropdown for each step
- ✅ Call screen: Uses next_step_id for linear progression, shows branching options only when they exist
- ✅ Support for unlimited steps (not just 7)

### All Features Implemented ✅

1. **Design Phase** ✅
   - ✅ Specification created (call_guide_spec.md)
   - ✅ Spec reviewed and approved (spec-review.md)
   - ✅ Implementation plan created (implementation-plan.md)
   - ✅ Plan validated (implementation-plan-review.md)
   - ✅ PDF scripts integrated (QA_Manager_Cold_Call_Scripts_Covaris.pdf)

2. **Infrastructure** ✅
   - ✅ Project scaffolded (Vite + React + Tailwind)
   - ✅ Supabase client configured
   - ✅ Git repository initialized
   - ✅ .env created with Supabase + ElevenLabs credentials

3. **Core Components** ✅
   - ✅ AuthContext (user state management)
   - ✅ CallContext (call state management)
   - ✅ useAuth hook (login/signup/logout)
   - ✅ useScripts hook (load scripts & handlers)
   - ✅ useCall hook (CRUD operations on calls)
   - ✅ ProtectedRoute component
   - ✅ Header component with Admin link
   - ✅ LoginForm & SignupForm components
   - ✅ Home page with prospect/company name capture
   - ✅ App.jsx with all routes
   - ✅ Tailwind CSS configuration

4. **Call Screen Components** ✅
   - ✅ CallScreen (main call interface with navigation + sidebar context)
   - ✅ ScriptDisplay (renders script, delivery tips, narration button with stop control)
   - ✅ Drawer (sidebar for help tips & resistance handlers)
   - ✅ BranchingScreen (Path A/B selection at Step 4)
   - ✅ PostCallCapture (end-of-call form with validation)
   - ✅ DecisionScreen (dynamic branching with step_options)

5. **Dashboard Components** ✅
   - ✅ Dashboard (metrics display)
   - ✅ MetricsCard (KPI cards)
   - ✅ CallHistory (call records table)
   - ✅ CallDetailModal (view/edit/delete calls)

6. **Admin Panel** ✅
   - ✅ AdminPage (manage scripts, options, handlers, narration)
   - ✅ EditScriptModal (edit with rich text formatting)
   - ✅ EditOptionModal (edit with rich text formatting)
   - ✅ CreateOptionModal (create new step options with formatting)
   - ✅ CreateScriptModal (create new steps with full formatting)
   - ✅ EditHandlerModal (edit responses with formatting)
   - ✅ Dynamic Voice Selector (loads voices from ElevenLabs API)
   - ✅ Narration buttons with individual state management
   - ✅ Live database updates
   - ✅ Rich text formatting (bold, italic, underline, colors, highlights, lists, code blocks)

7. **Database** ✅
   - ✅ Schema: 5 tables (users, calls, call_scripts, resistance_handlers, step_options)
   - ✅ RLS policies for security
   - ✅ Indexes for performance
   - ✅ Seed data (7 scripts + 3 handlers from PDF)
   - ✅ Decision tree support (step_options)

8. **Pages** ✅
   - ✅ LoginPage (authentication)
   - ✅ Home (start call with prospect/company)
   - ✅ CallPage (main call interface)
   - ✅ DashboardPage (call analytics)
   - ✅ AdminPage (configuration & narration)

### Phase 3 Highlights ✅

- ✅ **Decision Tree System** — Flexible branching with step_options table
- ✅ **Dynamic Step Options** — Any step can have multiple options converging to same/different steps
- ✅ **Admin Option Management** — Create, edit, delete step options in-app
- ✅ **ElevenLabs TTS Integration** — Professional narration
- ✅ **Dynamic Voice Selector** — All available voices loaded from ElevenLabs API
- ✅ **Narration in App** — 🔊 button in admin and during calls with proper stop control
- ✅ **Individual Button States** — Only active voice button shows ⏹️, others show 🔊
- ✅ **Side Context Sidebar** — Previous/Next steps with full script text
- ✅ **Natural Text Wrapping** — Scripts display with proper formatting
- ✅ **7-Step Cold Call Flow** — Complete from introduction to close

### Phase 3.1 Highlights — Rich Text Editing ✅

- ✅ **Rich Text Editor** — React-Quill integration with professional formatting toolbar
- ✅ **Text Formatting** — Bold, italic, underline, strikethrough, code blocks, blockquotes
- ✅ **Visual Styling** — Headers (H1, H2), ordered/unordered lists, text colors, background highlights
- ✅ **Admin Editing** — All script and handler fields support rich formatting
- ✅ **Live Script Editing** — Edit scripts during calls with ✏️ button (green icon)
- ✅ **Create New Steps** — Add new steps to the call flow from admin panel
- ✅ **Toast Notifications** — On-screen feedback instead of popup alerts (success, error, warning)
- ✅ **HTML Rendering** — Formatted scripts display with proper styling and safety
- ✅ **Backward Compatible** — Plain text scripts still display correctly

---

## Admin Panel Features

The Admin Panel (`/admin`) allows editing all scripts, options, handlers, and configuring narration in real-time with rich text formatting.

### Voice Selection
- Dynamic dropdown showing all ElevenLabs voices
- Select any voice to use for narration
- Only the active voice button shows stop icon
- Settings saved to localStorage

### Edit Scripts
- View all 7 call steps
- Edit with rich text formatting: title, goal, script text, delivery tip, timers
- Formatting toolbar: bold, italic, underline, colors, highlights, lists, code blocks
- Changes saved immediately to database
- Live updates reflected in call screen

### Create New Steps
- ✅ **+ Create New Step** button in Scripts tab
- Auto-calculates next step number
- Full rich text editing support
- Includes Path A/B fields for step 4
- Immediately available for use in calls

### Manage Step Options
- View options for each step
- Create new options with label, content, next step
- Rich text formatting for option content
- Edit existing options with live updates
- Delete options
- Options can converge to same next step (decision tree)

### Edit Resistance Handlers
- View 3 resistance handler templates
- Edit with rich text formatting: title and response text
- Professional formatting for objection responses
- Changes saved immediately

### Live Editing During Calls
- ✏️ **Edit** button (green icon) in CallScreen
- Edit current step script while on the call
- Rich text formatting available
- Changes save immediately
- Script updates reflected in real-time

---

## Key Design Decisions

1. **State Management:** React Context (simple, effective)
2. **Database:** Local SQLite file `data/coldcall.db` (git-ignored). `server/api.js` enforces per-user access to `calls` (replaces Supabase RLS)
3. **Auth:** Local email/password
4. **Styling:** Tailwind CSS (utility-first)
5. **Routing:** React Router v6
6. **TTS:** ElevenLabs API (professional quality)
7. **Rich Text:** React-Quill (industry standard, lightweight)
8. **Branching:** Flexible decision tree via step_options table
9. **Notifications:** Toast system (non-blocking feedback)
10. **Error Handling:** Try/catch + toast notifications

---

## Environment Variables

`.env` only needs `VITE_ELEVENLABS_API_KEY`. Optional: `COLDCALL_DB` (database file path), `PORT` (for `npm start`).

## Local Database (SQLite) — replaced Supabase in v0.4.0

- **File:** `data/coldcall.db` — created on first start; back it up by copying the file (stop the app first).
- **Schema + seeding:** `server/db.js`. Empty tables are filled from `data/supabase-export.json` if present
  (full export incl. call history), otherwise from `server/seed.json` (script content, committed).
- **API:** `server/api.js` — `/api/auth/*` and a generic `/api/query` (whitelisted tables, columns checked
  against the schema, `calls` always scoped to the signed-in user).
- **Client:** `src/lib/supabase.js` keeps the supabase-js call shape (`from().select().eq()…`, `auth.*`,
  `channel()` as same-tab change events), so components did not change.
- **Users imported from Supabase** have no password locally: the first sign-in sets it.
- **Export from Supabase (one-time, before closing the project):**
  `SUPABASE_EMAIL=… SUPABASE_PASSWORD=… npm run export:supabase` — without credentials only scripts/handlers/options
  are exported (calls are behind RLS). Needs the old `VITE_SUPABASE_*` values in `.env`.

---

## Open work / known issues

- **Supabase retired (2026-12-07):** the old call history was not needed and was not migrated. Script content is in `server/seed.json`. The Supabase project can be closed; `scripts/export-supabase.mjs` is kept only for reference.
- `npm install` needs `--legacy-peer-deps` (`@vitejs/plugin-react` 4 vs Vite 8).
- Script HTML is rendered unsanitised (`ScriptDisplay.jsx`) — add DOMPurify before sharing the app.
- `QUICKSTART.md`, `SETUP_SUMMARY.md`, `orcanos-performance-test.md`, `backend/`, `frontend/`, `accounts.json`, `orcanos_performance.db` belong to a different project (Orcanos Performance Tool) left in this repo.
- `supabase/functions/tts` is unused.

## Documentation Files

- `CLAUDE.md` — This file (project overview)
- `SCHEMA.md` — Database schema documentation
- `ARCHITECTURE.md` — System architecture & components
- `SECURITY.md` — Security guidelines & RLS policies
- `DEPLOYMENT.md` — Deployment to Vercel
- `TESTING.md` — Testing strategy + what the developer tests cover
- `release_notes.json` — User-facing release notes
- `/design/call_guide_spec.md` — Original specification
- `/design/database-setup.md` — Executable SQL

---

## Quick Start

### 1. Install dependencies
```bash
npm install
```

### 2. Create .env file
```bash
cp .env.example .env
# Add the ElevenLabs key
```

### 3. Database
Nothing to do — `data/coldcall.db` is created and seeded on first start. Sign up on the login page.

### 4. Start dev server
```bash
npm run dev
# Open http://localhost:3000
```

### 5. Build for production
```bash
npm run build
```

---

## Next Steps

- [x] Phase 3: Admin Panel + Decision Tree + Narration ✅ COMPLETE
- [x] Phase 3.1: Rich Text Editing + Live Script Editing ✅ COMPLETE
- [x] Phase 4: ~~RLS Policies~~ — replaced by local SQLite (v0.4.0)
- [ ] Phase 5: Code review & polish
- [x] Phase 6: Automated tests — `tests/api.test.js` (14, backend + client); component/browser tests still open
- [x] Phase 7: ~~Vercel~~ — local deployment (`run_dev.bat` / `npm start`), see DEPLOYMENT.md
- [ ] Phase 8: QA & launch

---

## Project Structure

```
cold-call/
├── src/
│   ├── components/
│   │   ├── Auth/ (LoginForm, SignupForm)
│   │   ├── Call/ (CallScreen, ScriptDisplay, Drawer, BranchingScreen, PostCallCapture, DecisionScreen)
│   │   ├── Dashboard/ (Dashboard, MetricsCard, CallHistory, CallDetailModal)
│   │   ├── Editor/ (RichTextEditor)
│   │   ├── Toast/ (ToastContainer)
│   │   └── Layout/ (Header, ProtectedRoute)
│   ├── context/ (AuthContext, CallContext, ToastContext)
│   ├── hooks/ (useAuth, useCall, useScripts, useToast)
│   ├── lib/ (supabase.js — local API client, supabase-js-compatible)
│   ├── pages/ (LoginPage, Home, CallPage, DashboardPage, AdminPage)
│   ├── App.jsx
│   ├── main.jsx
│   └── index.css
├── server/ (db.js schema+seed, api.js REST API, index.js standalone server, seed.json)
├── data/ (coldcall.db, supabase-export.json — git-ignored)
├── supabase/ (legacy, unused)
├── tests/ (api.test.js)
├── scripts/ (export-supabase.mjs)
│   └── functions/
│       └── tts/ (disabled - using client-side ElevenLabs)
├── design/
│   ├── call_guide_spec.md
│   ├── implementation-plan.md
│   └── database-setup.md
├── .env.example
├── package.json
├── vite.config.js
├── tailwind.config.js
├── index.html
├── CLAUDE.md
├── SCHEMA.md
├── ARCHITECTURE.md
├── SECURITY.md
├── DEPLOYMENT.md
└── TESTING.md
```

---

## Version History

### v0.4.0 (Current)
- ✅ Supabase removed — data in a local SQLite file (`data/coldcall.db`), API served by Vite / `npm start`
- ✅ Local email/password login; Supabase users claim their account on first sign-in
- ✅ `npm run export:supabase` one-time export (scripts, handlers, options, and call history with login)
- ✅ `@supabase/supabase-js` dependency dropped
- ✅ `run_dev.bat` frees only port 3000 (no longer kills all Node processes); installs with `--legacy-peer-deps`
- ✅ Real SECURITY / DEPLOYMENT / TESTING docs; SCHEMA rewritten for SQLite

### v0.3.1
- ✅ Linear step progression with `next_step_id` field
- ✅ Removed confusing dummy "Continue" options
- ✅ Admin panel: "Default Next Step" dropdown for each step
- ✅ Branching logic: Options only show when they exist
- ✅ Support for unlimited steps (Step 1-9+)
- ✅ Cleaner UI separation: Scripts vs. Branching Options

### v0.3.0
- ✅ Rich text editing with React-Quill (bold, italic, underline, colors, highlights, lists, code)
- ✅ Live script editing during calls (✏️ button)
- ✅ Create new steps from admin panel
- ✅ Toast notifications (success, error, warning)
- ✅ HTML content rendering with safety
- ✅ Backward compatible with plain text

### v0.2.0
- ✅ Decision tree system with step_options
- ✅ Admin panel for full configuration
- ✅ ElevenLabs TTS integration
- ✅ Dynamic voice selector
- ✅ All 7 steps complete

### v0.1.0 (Initial)
- Core components and auth
- Database setup
- Basic call flow

---

**Last Updated:** 2026-12-07  
**Project Lead:** Claude AI  
**Repository:** https://github.com/zoharp/cold-call
