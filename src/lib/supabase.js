// Local data client. Talks to the SQLite API in /server (no Supabase anymore).
// Keeps the small slice of the supabase-js API the app uses, so components are unchanged:
//   supabase.from(t).select().eq().gte().lte().order().limit().single()
//   supabase.from(t).insert(v|[v]).select().single()
//   supabase.from(t).update(v).eq(...).select().single()
//   supabase.from(t).delete().eq(...)
//   supabase.channel(name).on('postgres_changes', {table}, cb).subscribe()   (same-tab change events)
//   supabase.auth.{getUser, signUp, signInWithPassword, signOut, onAuthStateChange}

const TOKEN_KEY = 'coldcall_token'
const getToken = () => localStorage.getItem(TOKEN_KEY)

async function api(path, body, method = 'POST') {
  const headers = { 'Content-Type': 'application/json' }
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`
  try {
    const res = await fetch(`/api${path}`, {
      method,
      headers,
      body: method === 'GET' ? undefined : JSON.stringify(body ?? {}),
    })
    const json = await res.json().catch(() => ({}))
    if (!res.ok) return { error: json.error || { message: `Request failed (${res.status})` } }
    return json
  } catch (err) {
    return { error: { message: err.message } }
  }
}

// ---------- change events (stand-in for Supabase realtime) ----------
const listeners = new Set() // { table, cb }
function notify(table, eventType) {
  for (const l of listeners) if (l.table === table || l.table === '*') l.cb({ eventType, table })
}

// ---------- query builder ----------
class Query {
  constructor(table) {
    this.q = { table, op: 'select', filters: [], order: [] }
    this._single = false
  }
  select() {
    if (this.q.op === 'select') return this
    this.q.returning = true // .insert()/.update() followed by .select()
    return this
  }
  insert(values) { this.q.op = 'insert'; this.q.values = values; return this }
  update(values) { this.q.op = 'update'; this.q.values = values; return this }
  delete() { this.q.op = 'delete'; return this }
  _f(op, col, val) { this.q.filters.push([col, op, val]); return this }
  eq(c, v) { return this._f('eq', c, v) }
  neq(c, v) { return this._f('neq', c, v) }
  gt(c, v) { return this._f('gt', c, v) }
  gte(c, v) { return this._f('gte', c, v) }
  lt(c, v) { return this._f('lt', c, v) }
  lte(c, v) { return this._f('lte', c, v) }
  order(cols, { ascending = true } = {}) {
    for (const c of cols.split(',')) this.q.order.push([c.trim(), ascending])
    return this
  }
  limit(n) { this.q.limit = n; return this }
  single() { this._single = true; if (this.q.op !== 'select') this.q.returning = true; return this }

  async _run() {
    const { data, error } = await api('/query', this.q)
    if (error) return { data: null, error }
    if (this.q.op !== 'select') notify(this.q.table, this.q.op.toUpperCase())
    if (!this._single) return { data, error: null }
    if (!Array.isArray(data) || data.length !== 1) {
      return { data: null, error: { message: `Expected 1 row, got ${data?.length ?? 0}` } }
    }
    return { data: data[0], error: null }
  }
  then(resolve, reject) { return this._run().then(resolve, reject) }
}

// ---------- auth ----------
const authListeners = new Set()
function emitAuth(event, user) {
  const session = user ? { user, access_token: getToken() } : null
  for (const cb of authListeners) cb(event, session)
}
async function startSession(path, credentials) {
  const { user, token, error } = await api(path, credentials)
  if (error) return { data: { user: null, session: null }, error }
  localStorage.setItem(TOKEN_KEY, token)
  emitAuth('SIGNED_IN', user)
  return { data: { user, session: { user, access_token: token } }, error: null }
}

export const supabase = {
  from: (table) => new Query(table),

  channel() {
    const subs = []
    const ch = {
      on(_type, filter, cb) { subs.push({ table: filter?.table || '*', cb }); return ch },
      subscribe(statusCb) {
        subs.forEach((s) => listeners.add(s))
        statusCb?.('SUBSCRIBED')
        return ch
      },
      _subs: subs,
    }
    return ch
  },
  removeChannel(ch) { ch?._subs?.forEach((s) => listeners.delete(s)) },

  auth: {
    async getUser() {
      if (!getToken()) return { data: { user: null }, error: null }
      const { user = null, error } = await api('/auth/me', null, 'GET')
      if (!user) localStorage.removeItem(TOKEN_KEY)
      return { data: { user }, error: error || null }
    },
    signUp: (creds) => startSession('/auth/signup', creds),
    signInWithPassword: (creds) => startSession('/auth/login', creds),
    async signOut() {
      await api('/auth/logout')
      localStorage.removeItem(TOKEN_KEY)
      emitAuth('SIGNED_OUT', null)
      return { error: null }
    },
    onAuthStateChange(cb) {
      authListeners.add(cb)
      return { data: { subscription: { unsubscribe: () => authListeners.delete(cb) } } }
    },
  },
}
