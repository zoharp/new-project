# Database Schema

## Overview

Cold Call Guide uses a PostgreSQL database (Supabase) with 5 tables:
1. **users** — Authenticated users
2. **calls** — Call records and progress
3. **call_scripts** — 7-step cold call scripts
4. **step_options** — Branching options for decision tree
5. **resistance_handlers** — Objection responses

All tables have Row-Level Security (RLS) policies.

---

## Tables

### users
```sql
CREATE TABLE users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT UNIQUE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```
- **id:** Supabase auth user ID
- **email:** User's email address
- **created_at:** Account creation timestamp

### calls
```sql
CREATE TABLE calls (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  prospect_name TEXT,
  company_name TEXT,
  current_step INTEGER DEFAULT 1,
  path_taken VARCHAR(1), -- 'A' or 'B' (legacy, for Step 4)
  system_named TEXT, -- Optional system name from branching
  prospect_answer TEXT, -- Step 3 answer
  call_started_at TIMESTAMP WITH TIME ZONE,
  call_ended_at TIMESTAMP WITH TIME ZONE,
  outcome TEXT, -- interested, not interested, callback, etc.
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

**Indexes:**
- `idx_calls_user_id` — Speed up user's call lookups
- `idx_calls_created_at` — Speed up time-based queries

**RLS Policies:**
- Users can only SELECT/INSERT/UPDATE/DELETE their own calls
- Row-level filter: `auth.uid() = user_id`

### call_scripts
```sql
CREATE TABLE call_scripts (
  id SERIAL PRIMARY KEY,
  step_number INTEGER UNIQUE NOT NULL, -- 1-9+
  step_title TEXT NOT NULL,
  goal TEXT,
  script_text TEXT,
  delivery_tip TEXT,
  timer_seconds_min INTEGER,
  timer_seconds_max INTEGER,
  path_a_content TEXT, -- Legacy: Path A for Step 4
  path_b_content TEXT, -- Legacy: Path B for Step 4
  next_step_id INTEGER REFERENCES call_scripts(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

**Notes:**
- Admin-only table (no RLS needed, all users see same scripts)
- Supports unlimited steps (not just 7)
- **next_step_id:** Default linear progression (e.g., Step 1 → Step 2)
- **path_a_content/path_b_content:** Legacy, kept for Step 4 branching
- Modern branching uses step_options table instead
- If step has options, options override next_step_id

### step_options
```sql
CREATE TABLE step_options (
  id SERIAL PRIMARY KEY,
  step_id INTEGER NOT NULL REFERENCES call_scripts(id) ON DELETE CASCADE,
  option_label TEXT NOT NULL,
  option_content TEXT NOT NULL,
  next_step_id INTEGER REFERENCES call_scripts(id) ON DELETE SET NULL,
  display_order INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

**Purpose:** Enables flexible decision tree branching
- **step_id:** Which step has this option
- **option_label:** What user sees (e.g., "They said yes")
- **option_content:** Script text for this choice
- **next_step_id:** Where this option leads (NULL = end call)
- **display_order:** Render order for multiple options

**Examples:**
- Step 4 has 2 options: Path A, Path B (both → Step 5)
- Step 6 could have 3 options with different outcomes
- Options can converge (multiple options to same next_step)

**Index:**
- `idx_step_options_step_id` — Speed up step lookup

### resistance_handlers
```sql
CREATE TABLE resistance_handlers (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  response_text TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

**Notes:**
- 3 handlers for common objections
- Available during calls via Drawer component
- Admin-only table (all users see same handlers)

---

## Relationships

```
users (1) ──── (N) calls
  ↓
  └─→ calls.user_id → users.id

call_scripts (1) ──── (N) step_options
  ├─→ step_options.step_id → call_scripts.id
  └─→ step_options.next_step_id → call_scripts.id (circular)

calls
  └─→ calls.current_step (implicit ref to step_number in call_scripts)
```

---

## RLS Policies

### users table
```sql
CREATE POLICY "Users can read own record"
  ON users FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Users can update own record"
  ON users FOR UPDATE
  USING (auth.uid() = id);
```

### calls table
```sql
CREATE POLICY "Users can read own calls"
  ON calls FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own calls"
  ON calls FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own calls"
  ON calls FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own calls"
  ON calls FOR DELETE
  USING (auth.uid() = user_id);
```

### call_scripts & resistance_handlers
- No RLS needed (same content for all users)
- Enable SELECT for anon role

### step_options
- No RLS needed (same options for all users)
- Enable SELECT for anon role

---

## Seed Data

### Inserted by database-setup.md

**call_scripts** (7 rows):
1. Authority Intro
2. Permission to Continue
3. Situation Questions
4. Sales Pitch
5. Value Proof
6. Closing Techniques
7. Follow-Up Planning

**resistance_handlers** (3 rows):
1. No Time Now
2. No Budget
3. Already Using Solution

**step_options** (2 rows - branching only):
- Step 4: Path A (→ Step 5)
- Step 4: Path B (→ Step 5)
- **Note:** Linear progression (1→2, 2→3, etc.) now uses `next_step_id` field in call_scripts table, not options

---

## Query Patterns

### Get user's calls
```sql
SELECT * FROM calls 
WHERE user_id = {user_id}
ORDER BY created_at DESC;
```

### Get step by number
```sql
SELECT * FROM call_scripts 
WHERE step_number = {n};
```

### Get options for step
```sql
SELECT * FROM step_options 
WHERE step_id = {step_id}
ORDER BY display_order;
```

### Get call duration
```sql
SELECT EXTRACT(EPOCH FROM (call_ended_at - call_started_at)) as duration_seconds
FROM calls
WHERE id = {call_id};
```

---

## Migrations

None required for Phase 1. All tables created by `database-setup.md`.

Future migrations planned for:
- User preferences (voice, language)
- Team/organization support
- Call analytics summary table

