# Architecture Overview

## System Design

**Cold Call Guide** is a full-stack web application with:
- **Frontend:** React 18 + Vite + Tailwind CSS (SPA)
- **Backend:** Local Node API (`server/`) over SQLite (`data/coldcall.db`) — v0.4.0, replaced Supabase
- **TTS:** ElevenLabs API (professional narration)

---

## Component Hierarchy

```
App.jsx
├── AuthProvider
├── CallProvider
├── Header
└── Routes
    ├── /login → LoginPage
    ├── / → Home
    ├── /call/:callId → CallPage
    │   └── CallScreen
    │       ├── ScriptDisplay (with narration)
    │       ├── Drawer (help tips, handlers)
    │       └── SideContext (previous/next steps)
    ├── /call/:callId/branch → BranchingScreen
    ├── /call/:callId/decide → DecisionScreen
    ├── /call/:callId/capture → PostCallCapture
    ├── /dashboard → DashboardPage
    └── /admin → AdminPage
```

---

## Call Flow

1. User logs in via AuthContext
2. Creates call on Home page (captures prospect & company)
3. Navigates through 7 steps using CallScreen
4. At Step 3: Enters prospect answer in textarea
5. At Step 4: Selects Path A or B (BranchingScreen)
6. At decision steps: Selects from step_options (DecisionScreen)
7. After Step 7: Fills post-call form (PostCallCapture)
8. Call record saved with duration & outcome

---

## Backend (v0.4.0)

```
Browser ──fetch /api──▶ Vite dev server (npm run dev)   ─┐
                        or server/index.js (npm start)  ─┴▶ server/api.js ──▶ server/db.js ──▶ data/coldcall.db
```

- **`server/db.js`** — opens the SQLite file (`node:sqlite`, no native modules), creates the schema, seeds empty
  tables from `data/supabase-export.json` or `server/seed.json`.
- **`server/api.js`** — `/api/auth/signup|login|logout|me` and a generic `/api/query`
  (`{table, op, filters, order, limit, values, returning}`), with table whitelist, column checks against the
  schema and per-user scoping of `calls`.
- **`vite.config.js`** — a small plugin mounts `server/api.js` on `/api` in dev and preview, so one process runs
  everything. **`server/index.js`** does the same for a production build (serves `dist/` + `/api`).
- **`src/lib/supabase.js`** — browser client with the supabase-js call shape the app already used
  (`from().select().eq().gte().lte().order().limit().single()`, `insert/update/delete`, `auth.*`). The
  realtime `channel()` is replaced by same-tab change events fired after each write. Components were not changed.

---

## Data Management

### State Layers

**Global Context:**
- AuthContext (user & session)
- CallContext (current call & CRUD operations)

**Component State:**
- AdminPage: voice selection, button states
- CallScreen: current step, drawer visibility
- ScriptDisplay: narration button state
- DecisionScreen: loading, selected option

**LocalStorage:**
- Selected narration voice (persistent across sessions)

---

## ElevenLabs TTS Integration

```
User clicks 🔊 button
    ↓
Checks narrationVoice (from localStorage)
    ↓
Fetches available voices if not cached
    ↓
Makes POST request to ElevenLabs API
    ↓
Receives MP3 audio blob
    ↓
Creates Audio element & plays
    ↓
Only THIS button shows ⏹️ (others show 🔊)
```

---

## Decision Tree System

**step_options table enables:**
- Any step can have multiple options
- Options can converge to same next step
- Linear flow with branching points
- Full flexibility for custom call flows

Example:
```
Step 4 (Sales Pitch)
  ├── Option A: "They named a system" → Step 5
  └── Option B: "They use manual" → Step 5

Both lead to same next step (Step 5)
But each has different option_content
```

---

## Admin Panel Architecture

**Three main tabs:**

1. **Call Scripts** — Edit step content
   - Modals for edit
   - Narration preview buttons (🔊)
   - Live database updates

2. **Step Options** — Manage decision tree
   - Select step → view options
   - Create new options with branching
   - Edit/delete existing options

3. **Resistance Handlers** — Edit objection responses
   - Quick edit for each handler
   - Live updates

**Voice Selector:**
- Dynamically loads ElevenLabs voices on mount
- Dropdown populated from API
- Selected voice saved to localStorage
- Used for all narration in app

---

## Security Architecture

**Authentication:**
- Local email/password (scrypt hashes in SQLite)
- Session token in localStorage, sent as `Authorization: Bearer`
- Protected routes with AuthContext check

**Authorization:**
- Enforced in `server/api.js` (replaces Supabase RLS)
- Users can only access own calls
- Admin features available to all authenticated users

**Data Protection:**
- Local only; HTTPS needed before serving to other machines (see SECURITY.md)
- localStorage holds the narration voice ID and the session token
- API keys: ElevenLabs key is intentionally client-side (read-only, rate-limited)

---

## Performance Considerations

1. **State Caching** — useCall hook caches user's calls
2. **Lazy Loading** — Routes and components load on demand
3. **Code Splitting** — React Router enables route-based code splitting
4. **Audio Streaming** — ElevenLabs returns compressed MP3
5. **Debouncing** — Save operations debounced to prevent rapid requests

---

## Scalability

**Current Limits:**
- One user per session (no team features yet)
- 7 steps max (hard-coded in UI, but database supports any)
- Thousands of calls per user (single SQLite file, indexed by user + date)

**Future Enhancements:**
- Multi-user teams
- Unlimited custom steps
- Call analytics at scale
- Recording storage (third-party like S3)

