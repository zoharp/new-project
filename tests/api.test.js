// Developer tests for the local SQLite backend (server/) and the client in src/lib/supabase.js.
// Each run uses a fresh temporary database, so real data in data/coldcall.db is never touched.
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest'
import { createServer } from 'node:http'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const tmp = mkdtempSync(join(tmpdir(), 'coldcall-test-'))
process.env.COLDCALL_DB = join(tmp, 'test.db')

let server, base, supabase

// Minimal browser stand-ins for the client module.
const store = new Map()
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
}
const realFetch = globalThis.fetch
globalThis.fetch = (url, opts) => realFetch(url.startsWith('/') ? base + url : url, opts)

const post = (path, body, token) =>
  realFetch(`${base}/api${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  }).then(async (r) => ({ status: r.status, ...(await r.json()) }))

const signup = async (email, password = 'secret1') => (await post('/auth/signup', { email, password })).token

beforeAll(async () => {
  const { apiHandler } = await import('../server/api.js')
  server = createServer(apiHandler)
  await new Promise((r) => server.listen(0, r))
  base = `http://127.0.0.1:${server.address().port}`
  ;({ supabase } = await import('../src/lib/supabase.js'))
})

afterAll(async () => {
  await new Promise((r) => server.close(r))
  const { getDb } = await import('../server/db.js')
  getDb().close()
  rmSync(tmp, { recursive: true, force: true })
})

describe('database setup', () => {
  test('creates the schema and seeds the call script on first start', async () => {
    const token = await signup('seed@test.local')
    const res = await post('/query', { table: 'call_scripts', op: 'select', order: [['step_number', true]] }, token)
    expect(res.data.length).toBeGreaterThanOrEqual(7)
    expect(res.data[0].step_number).toBe(1)
    const handlers = await post('/query', { table: 'resistance_handlers', op: 'select' }, token)
    expect(handlers.data.length).toBeGreaterThanOrEqual(3)
  })
})

describe('auth', () => {
  test('sign up, sign in, wrong password, sign out', async () => {
    expect(await signup('auth@test.local', 'secret1')).toMatch(/^[0-9a-f]{64}$/)
    expect((await post('/auth/signup', { email: 'auth@test.local', password: 'secret1' })).error.message)
      .toBe('User already registered')

    const ok = await post('/auth/login', { email: 'AUTH@test.local', password: 'secret1' }) // email is case-insensitive
    expect(ok.user.email).toBe('auth@test.local')

    const bad = await post('/auth/login', { email: 'auth@test.local', password: 'wrong1' })
    expect(bad.status).toBe(400)
    expect(bad.error.message).toBe('Invalid login credentials')

    await post('/auth/logout', {}, ok.token)
    const me = await realFetch(`${base}/api/auth/me`, { headers: { Authorization: `Bearer ${ok.token}` } }).then((r) => r.json())
    expect(me.user).toBeNull()
  })

  test('rejects short passwords', async () => {
    const res = await post('/auth/signup', { email: 'short@test.local', password: '123' })
    expect(res.error.message).toMatch(/at least 6/)
  })

  test('a user imported from Supabase (no password) sets it on first sign-in', async () => {
    const { getDb } = await import('../server/db.js')
    getDb().prepare("INSERT INTO users (id, email) VALUES ('imported-1', 'old@test.local')").run()
    const first = await post('/auth/login', { email: 'old@test.local', password: 'chosen1' })
    expect(first.user.id).toBe('imported-1')
    expect((await post('/auth/login', { email: 'old@test.local', password: 'other1' })).status).toBe(400)
    expect((await post('/auth/login', { email: 'old@test.local', password: 'chosen1' })).user.id).toBe('imported-1')
  })

  test('data requests need a signed-in user', async () => {
    const res = await post('/query', { table: 'calls', op: 'select' })
    expect(res.status).toBe(401)
  })
})

describe('query API guards', () => {
  let token
  beforeAll(async () => { token = await signup('guard@test.local') })

  test('rejects unknown tables, including users and sessions', async () => {
    for (const table of ['users', 'sessions', 'nope']) {
      expect((await post('/query', { table, op: 'select' }, token)).error.message).toMatch(/Unknown table/)
    }
  })

  test('rejects unknown columns (no SQL injection through names)', async () => {
    const res = await post('/query', { table: 'calls', op: 'select', order: [['id; DROP TABLE calls', true]] }, token)
    expect(res.error.message).toMatch(/Unknown column/)
  })

  test('refuses update/delete without a filter', async () => {
    expect((await post('/query', { table: 'call_scripts', op: 'update', values: { goal: 'x' } }, token)).error.message)
      .toMatch(/without a filter/)
    expect((await post('/query', { table: 'call_scripts', op: 'delete' }, token)).error.message)
      .toMatch(/without a filter/)
  })

  test('enforces database constraints', async () => {
    const res = await post('/query', { table: 'calls', op: 'insert', values: { outcome: 'maybe' } }, token)
    expect(res.status).toBe(400)
    expect(res.error.message).toMatch(/CHECK constraint/)
  })
})

describe('calls are private to their owner', () => {
  test("another user can't see, change or delete my call", async () => {
    const mine = await signup('owner@test.local')
    const theirs = await signup('other@test.local')
    const created = await post('/query', {
      table: 'calls', op: 'insert', returning: true,
      values: { user_id: 'someone-else', prospect_name: 'Dana' }, // user_id is always overwritten
    }, mine)
    const call = created.data[0]
    const me = await realFetch(`${base}/api/auth/me`, { headers: { Authorization: `Bearer ${mine}` } }).then((r) => r.json())
    expect(call.user_id).toBe(me.user.id)

    expect((await post('/query', { table: 'calls', op: 'select' }, theirs)).data).toEqual([])
    await post('/query', { table: 'calls', op: 'update', values: { outcome: 'booked' }, filters: [['id', 'eq', call.id]] }, theirs)
    await post('/query', { table: 'calls', op: 'delete', filters: [['id', 'eq', call.id]] }, theirs)

    const after = await post('/query', { table: 'calls', op: 'select', filters: [['id', 'eq', call.id]] }, mine)
    expect(after.data).toHaveLength(1)
    expect(after.data[0].outcome).toBe('pending')
  })
})

describe('client (src/lib/supabase.js) — the calls the app makes', () => {
  beforeEach(async () => { await supabase.auth.signOut() })

  test('auth: signUp, getUser, onAuthStateChange, signOut', async () => {
    const events = []
    const { data: { subscription } } = supabase.auth.onAuthStateChange((e) => events.push(e))
    const { data, error } = await supabase.auth.signUp({ email: 'client@test.local', password: 'secret1' })
    expect(error).toBeNull()
    expect(data.user.email).toBe('client@test.local')
    expect((await supabase.auth.getUser()).data.user.email).toBe('client@test.local')
    await supabase.auth.signOut()
    expect((await supabase.auth.getUser()).data.user).toBeNull()
    expect(events).toEqual(['SIGNED_IN', 'SIGNED_OUT'])
    subscription.unsubscribe()

    const bad = await supabase.auth.signInWithPassword({ email: 'client@test.local', password: 'nope12' })
    expect(bad.error.message).toBe('Invalid login credentials')
  })

  test('call lifecycle as used by useCall.js', async () => {
    const { data: { user } } = await supabase.auth.signInWithPassword({ email: 'client@test.local', password: 'secret1' })

    // createCall
    const { data: call, error } = await supabase.from('calls')
      .insert({ user_id: user.id, prospect_name: 'Lee', company_name: 'Acme', outcome: 'pending', call_started_at: new Date().toISOString() })
      .select().single()
    expect(error).toBeNull()
    expect(call.company_name).toBe('Acme')
    expect(call.recording_enabled).toBe(false)

    // updateCall (JSON array + boolean round-trip)
    const { data: updated } = await supabase.from('calls')
      .update({ outcome: 'booked', objections_handled: ['busy', 'send_info'], recording_enabled: true })
      .eq('id', call.id).select().single()
    expect(updated.outcome).toBe('booked')
    expect(updated.objections_handled).toEqual(['busy', 'send_info'])
    expect(updated.recording_enabled).toBe(true)

    // fetchCall
    expect((await supabase.from('calls').select('*').eq('id', call.id).single()).data.id).toBe(call.id)

    // fetchUserCalls / fetchTodaysCalls
    const all = await supabase.from('calls').select('*').eq('user_id', user.id).order('call_date', { ascending: false }).limit(50)
    expect(all.data).toHaveLength(1)
    const today = new Date().toISOString().split('T')[0]
    const todays = await supabase.from('calls').select('*').eq('user_id', user.id)
      .gte('call_date', `${today}T00:00:00`).lte('call_date', `${today}T23:59:59`)
    expect(todays.data).toHaveLength(1)

    // deleteCall
    expect((await supabase.from('calls').delete().eq('id', call.id)).error).toBeNull()
    const gone = await supabase.from('calls').select('*').eq('id', call.id).single()
    expect(gone.error.message).toMatch(/Expected 1 row/)
  })

  test('admin edits notify realtime subscribers (useScripts.js)', async () => {
    await supabase.auth.signInWithPassword({ email: 'client@test.local', password: 'secret1' })
    const seen = []
    const ch = supabase.channel('call_scripts_changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'call_scripts' }, (p) => seen.push(p.eventType))
      .subscribe()

    const { data: scripts } = await supabase.from('call_scripts').select('*').order('step_number', { ascending: true })
    const s = scripts[0]
    await supabase.from('call_scripts').update({ goal: 'Edited goal' }).eq('id', s.id)
    expect((await supabase.from('call_scripts').select('*').eq('id', s.id).single()).data.goal).toBe('Edited goal')
    expect(seen).toEqual(['UPDATE'])

    supabase.removeChannel(ch)
    await supabase.from('call_scripts').update({ goal: s.goal }).eq('id', s.id)
    expect(seen).toEqual(['UPDATE']) // no events after removeChannel
  })

  test('step options: multi-column order and create (AdminPage.jsx)', async () => {
    await supabase.auth.signInWithPassword({ email: 'client@test.local', password: 'secret1' })
    const { data: scripts } = await supabase.from('call_scripts').select('*').order('step_number')
    const stepId = scripts[1].id
    await supabase.from('step_options').insert({ step_id: stepId, option_label: 'B', option_content: 'b', display_order: 1 })
    await supabase.from('step_options').insert({ step_id: stepId, option_label: 'A', option_content: 'a', display_order: 0 })
    const { data } = await supabase.from('step_options').select('*').eq('step_id', stepId).order('step_id, display_order')
    expect(data.map((o) => o.option_label)).toEqual(['A', 'B'])
  })
})
