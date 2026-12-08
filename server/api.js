// Local REST API over SQLite. Mounted as Vite middleware (dev/preview) or by server/index.js.
//
//   POST /api/auth/signup  {email,password}   -> {user, token}
//   POST /api/auth/login   {email,password}   -> {user, token}
//   POST /api/auth/logout                     -> {}
//   GET  /api/auth/me                         -> {user|null}
//   POST /api/query  {table, op, filters, order, limit, values, returning}
//        -> {data} | {error}
//
// /api/query is the backend for src/lib/supabase.js (a small supabase-js lookalike).
import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto'
import { getDb } from './db.js'

const TABLES = {
  call_scripts: { json: [], bool: [] },
  resistance_handlers: { json: [], bool: [] },
  step_options: { json: [], bool: [] },
  calls: { json: ['objections_handled'], bool: ['recording_enabled'], ownedByUser: true, uuid: true },
}
const OPS = { eq: '=', neq: '!=', gt: '>', gte: '>=', lt: '<', lte: '<=' }

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status }
}

// ---------- helpers ----------
const now = () => new Date().toISOString()

function hashPassword(password) {
  const salt = randomBytes(16)
  return `${salt.toString('hex')}:${scryptSync(password, salt, 64).toString('hex')}`
}
function checkPassword(password, stored) {
  const [salt, hash] = stored.split(':')
  const a = Buffer.from(hash, 'hex')
  const b = scryptSync(password, Buffer.from(salt, 'hex'), 64)
  return a.length === b.length && timingSafeEqual(a, b)
}

function columnsOf(table) {
  return new Set(getDb().prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name))
}
function assertColumn(cols, name) {
  if (!cols.has(name)) throw new HttpError(400, `Unknown column "${name}"`)
  return name
}

function toDb(spec, row) {
  const out = {}
  for (const [k, v] of Object.entries(row)) {
    if (spec.json.includes(k)) out[k] = v == null ? null : JSON.stringify(v)
    else if (typeof v === 'boolean') out[k] = v ? 1 : 0
    else out[k] = v ?? null
  }
  return out
}
function fromDb(spec, row) {
  const out = { ...row }
  for (const k of spec.json) if (typeof out[k] === 'string') out[k] = JSON.parse(out[k])
  for (const k of spec.bool) if (k in out && out[k] != null) out[k] = !!out[k]
  return out
}

function userFromRequest(req) {
  const m = /^Bearer (.+)$/.exec(req.headers.authorization || '')
  if (!m) return null
  return getDb().prepare(
    'SELECT u.id, u.email, u.created_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?'
  ).get(m[1]) || null
}

function newSession(userId) {
  const token = randomBytes(32).toString('hex')
  getDb().prepare('INSERT INTO sessions (token, user_id) VALUES (?, ?)').run(token, userId)
  return token
}

async function readJson(req) {
  if (req.body !== undefined) return req.body
  let raw = ''
  for await (const chunk of req) raw += chunk
  return raw ? JSON.parse(raw) : {}
}

// ---------- auth ----------
function signup({ email, password }) {
  if (!email || !password) throw new HttpError(400, 'Email and password are required')
  if (password.length < 6) throw new HttpError(400, 'Password should be at least 6 characters')
  const db = getDb()
  const existing = db.prepare('SELECT * FROM users WHERE email = ?').get(email)
  let id
  if (existing) {
    // Users imported from Supabase have no local password yet: signing up claims the account.
    if (existing.password_hash) throw new HttpError(400, 'User already registered')
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(password), existing.id)
    id = existing.id
  } else {
    id = randomUUID()
    db.prepare('INSERT INTO users (id, email, password_hash) VALUES (?, ?, ?)').run(id, email, hashPassword(password))
  }
  const user = db.prepare('SELECT id, email, created_at FROM users WHERE id = ?').get(id)
  return { user, token: newSession(id) }
}

function login({ email, password }) {
  const db = getDb()
  const row = db.prepare('SELECT * FROM users WHERE email = ?').get(email || '')
  if (!row) throw new HttpError(400, 'Invalid login credentials')
  if (!row.password_hash) {
    // First local login of an imported Supabase user: this password becomes theirs.
    if (!password || password.length < 6) throw new HttpError(400, 'Password should be at least 6 characters')
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(password), row.id)
  } else if (!checkPassword(password || '', row.password_hash)) {
    throw new HttpError(400, 'Invalid login credentials')
  }
  return { user: { id: row.id, email: row.email, created_at: row.created_at }, token: newSession(row.id) }
}

// ---------- generic query ----------
function runQuery(user, q) {
  const spec = TABLES[q.table]
  if (!spec) throw new HttpError(400, `Unknown table "${q.table}"`)
  const db = getDb()
  const cols = columnsOf(q.table)

  const where = []
  const params = []
  for (const [col, op, val] of q.filters || []) {
    if (!OPS[op]) throw new HttpError(400, `Unsupported filter "${op}"`)
    where.push(`${assertColumn(cols, col)} ${OPS[op]} ?`)
    params.push(typeof val === 'boolean' ? (val ? 1 : 0) : val)
  }
  if (spec.ownedByUser) { where.push('user_id = ?'); params.push(user.id) } // replaces Supabase RLS
  const whereSql = where.length ? ` WHERE ${where.join(' AND ')}` : ''

  const selectRows = (sql, p) => db.prepare(sql).all(...p).map((r) => fromDb(spec, r))

  switch (q.op) {
    case 'select': {
      const order = (q.order || []).map(([c, asc]) => `${assertColumn(cols, c)} ${asc === false ? 'DESC' : 'ASC'}`)
      let sql = `SELECT * FROM ${q.table}${whereSql}`
      if (order.length) sql += ` ORDER BY ${order.join(', ')}`
      if (Number.isInteger(q.limit)) sql += ` LIMIT ${q.limit}`
      return selectRows(sql, params)
    }
    case 'insert': {
      const rows = Array.isArray(q.values) ? q.values : [q.values]
      const inserted = []
      for (const raw of rows) {
        const row = toDb(spec, raw)
        if (spec.ownedByUser) row.user_id = user.id
        if (spec.uuid && !row.id) row.id = randomUUID()
        const keys = Object.keys(row).map((k) => assertColumn(cols, k))
        const info = db.prepare(
          `INSERT INTO ${q.table} (${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')})`
        ).run(...keys.map((k) => row[k]))
        const id = spec.uuid ? row.id : Number(info.lastInsertRowid)
        inserted.push(...selectRows(`SELECT * FROM ${q.table} WHERE id = ?`, [id]))
      }
      return q.returning ? inserted : null
    }
    case 'update': {
      if (!where.length) throw new HttpError(400, 'Update without a filter is not allowed')
      const row = toDb(spec, q.values || {})
      delete row.id
      if (spec.ownedByUser) delete row.user_id
      if (cols.has('updated_at') && !('updated_at' in row)) row.updated_at = now()
      const keys = Object.keys(row).map((k) => assertColumn(cols, k))
      if (!keys.length) throw new HttpError(400, 'Nothing to update')
      const ids = db.prepare(`SELECT id FROM ${q.table}${whereSql}`).all(...params).map((r) => r.id)
      db.prepare(`UPDATE ${q.table} SET ${keys.map((k) => `${k} = ?`).join(', ')}${whereSql}`)
        .run(...keys.map((k) => row[k]), ...params)
      if (!q.returning || !ids.length) return q.returning ? [] : null
      return selectRows(`SELECT * FROM ${q.table} WHERE id IN (${ids.map(() => '?').join(',')})`, ids)
    }
    case 'delete': {
      if (!where.length) throw new HttpError(400, 'Delete without a filter is not allowed')
      db.prepare(`DELETE FROM ${q.table}${whereSql}`).run(...params)
      return null
    }
    default:
      throw new HttpError(400, `Unsupported op "${q.op}"`)
  }
}

// ---------- HTTP handler ----------
function send(res, status, body) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json')
  res.end(JSON.stringify(body))
}

export async function apiHandler(req, res) {
  // Works both mounted at /api (connect strips the prefix) and standalone.
  const path = (req.originalUrl || req.url).split('?')[0].replace(/^\/api/, '')
  try {
    if (req.method === 'GET' && path === '/auth/me') return send(res, 200, { user: userFromRequest(req) })
    if (req.method !== 'POST') throw new HttpError(404, 'Not found')

    const body = await readJson(req)
    if (path === '/auth/signup') return send(res, 200, signup(body))
    if (path === '/auth/login') return send(res, 200, login(body))
    if (path === '/auth/logout') {
      const token = (req.headers.authorization || '').replace(/^Bearer /, '')
      getDb().prepare('DELETE FROM sessions WHERE token = ?').run(token)
      return send(res, 200, {})
    }
    if (path === '/query') {
      const user = userFromRequest(req)
      if (!user) throw new HttpError(401, 'Not signed in')
      return send(res, 200, { data: runQuery(user, body) })
    }
    throw new HttpError(404, 'Not found')
  } catch (err) {
    const status = err.status || (err.code === 'ERR_SQLITE_ERROR' ? 400 : 500)
    if (status === 500) console.error('[api]', err)
    send(res, status, { error: { message: err.message } })
  }
}
