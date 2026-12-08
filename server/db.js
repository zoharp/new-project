// Local SQLite database (replaces Supabase Postgres).
// Uses Node's built-in node:sqlite (Node 22.5+), so no native modules to build.
import { DatabaseSync } from 'node:sqlite'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
export const DB_PATH = process.env.COLDCALL_DB || join(ROOT, 'data', 'coldcall.db')
const SEED_PATH = join(ROOT, 'server', 'seed.json')
const EXPORT_PATH = join(ROOT, 'data', 'supabase-export.json')

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT,              -- NULL for users imported from Supabase: first login sets it
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS call_scripts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  step_number INTEGER NOT NULL UNIQUE,
  step_title TEXT NOT NULL,
  goal TEXT NOT NULL,
  script_text TEXT NOT NULL,
  timer_seconds_min INTEGER,
  timer_seconds_max INTEGER,
  delivery_tip TEXT,
  path_a_content TEXT,
  path_b_content TEXT,
  next_step_id INTEGER REFERENCES call_scripts(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS resistance_handlers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  handler_key TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  response_text TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS step_options (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  step_id INTEGER NOT NULL REFERENCES call_scripts(id) ON DELETE CASCADE,
  option_label TEXT NOT NULL,
  option_content TEXT NOT NULL,
  next_step_id INTEGER REFERENCES call_scripts(id) ON DELETE SET NULL,
  display_order INTEGER DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_step_options_step_id ON step_options(step_id);

CREATE TABLE IF NOT EXISTS calls (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  prospect_name TEXT,
  company_name TEXT,
  call_date TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  call_started_at TEXT,
  call_ended_at TEXT,
  call_duration_seconds INTEGER,
  path_taken TEXT CHECK (path_taken IN ('A','B')),
  system_named TEXT,
  objections_handled TEXT,         -- JSON array of handler keys
  outcome TEXT NOT NULL DEFAULT 'pending'
    CHECK (outcome IN ('booked','follow_up','not_interested','pending')),
  outcome_notes TEXT,
  recording_enabled INTEGER DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_calls_user_date ON calls(user_id, call_date DESC);
`

function insertRows(db, table, rows) {
  if (!rows?.length) return
  const cols = Object.keys(rows[0])
  const stmt = db.prepare(
    `INSERT INTO ${table} (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`
  )
  for (const r of rows) {
    stmt.run(...cols.map((c) => {
      const v = r[c]
      if (Array.isArray(v)) return JSON.stringify(v)
      if (typeof v === 'boolean') return v ? 1 : 0
      return v ?? null
    }))
  }
}

const count = (db, table) => db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get().n

// Fill empty tables: prefer a full Supabase export (data/supabase-export.json),
// fall back to the committed script content (server/seed.json).
function seed(db) {
  const src = existsSync(EXPORT_PATH) ? EXPORT_PATH : existsSync(SEED_PATH) ? SEED_PATH : null
  if (!src) return
  const data = JSON.parse(readFileSync(src, 'utf8'))

  db.exec('PRAGMA foreign_keys = OFF; BEGIN')
  try {
    if (count(db, 'call_scripts') === 0) {
      insertRows(db, 'call_scripts', data.call_scripts)
      insertRows(db, 'resistance_handlers', data.resistance_handlers)
      insertRows(db, 'step_options', data.step_options)
    }
    if (count(db, 'users') === 0 && data.users?.length) {
      insertRows(db, 'users', data.users.map(({ id, email, created_at }) => ({ id, email, created_at })))
    }
    if (count(db, 'calls') === 0 && data.calls?.length) {
      insertRows(db, 'calls', data.calls)
    }
    db.exec('COMMIT')
  } catch (err) {
    db.exec('ROLLBACK')
    throw err
  } finally {
    db.exec('PRAGMA foreign_keys = ON')
  }
}

let db
export function getDb() {
  if (db) return db
  mkdirSync(dirname(DB_PATH), { recursive: true })
  db = new DatabaseSync(DB_PATH)
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;')
  db.exec(SCHEMA)
  seed(db)
  return db
}
