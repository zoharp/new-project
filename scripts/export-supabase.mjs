// One-time export of the Supabase data before shutting the project down.
//
//   node scripts/export-supabase.mjs                      -> scripts, handlers, options
//   SUPABASE_EMAIL=you@x.com SUPABASE_PASSWORD=... node scripts/export-supabase.mjs
//                                                         -> + your call history (RLS needs a login)
//
// Reads VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY from .env. Writes:
//   data/supabase-export.json  (full export, git-ignored; imported into SQLite on first start)
//   server/seed.json           (script content only, committed; used for fresh installs)
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const env = Object.fromEntries(
  readFileSync('.env', 'utf8').split(/\r?\n/)
    .filter((l) => /^\s*[A-Z_]+=/.test(l))
    .map((l) => { const i = l.indexOf('='); return [l.slice(0, i).trim(), l.slice(i + 1).trim()] })
)
const URL = env.VITE_SUPABASE_URL
const KEY = env.VITE_SUPABASE_ANON_KEY
if (!URL || !KEY) throw new Error('VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY missing from .env')

let bearer = KEY
let me = null
if (process.env.SUPABASE_EMAIL) {
  const r = await fetch(`${URL}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: process.env.SUPABASE_EMAIL, password: process.env.SUPABASE_PASSWORD }),
  })
  const j = await r.json()
  if (!r.ok) throw new Error(`Supabase login failed: ${j.error_description || j.msg || r.status}`)
  bearer = j.access_token
  me = j.user
}

async function all(table) {
  const r = await fetch(`${URL}/rest/v1/${table}?select=*&order=id`, {
    headers: { apikey: KEY, Authorization: `Bearer ${bearer}` },
  })
  if (!r.ok) throw new Error(`${table}: ${r.status} ${await r.text()}`)
  return r.json()
}

const out = {
  exported_at: new Date().toISOString(),
  call_scripts: await all('call_scripts'),
  resistance_handlers: await all('resistance_handlers'),
  step_options: await all('step_options'),
  users: [],
  calls: [],
}
if (me) {
  out.calls = await all('calls')
  const ids = new Set([me.id, ...out.calls.map((c) => c.user_id)])
  out.users = [...ids].map((id) => ({ id, email: id === me.id ? me.email : `${id}@imported.local`, created_at: me.created_at }))
}

mkdirSync('data', { recursive: true })
writeFileSync('data/supabase-export.json', JSON.stringify(out, null, 2))
const { users, calls, exported_at, ...content } = out
writeFileSync('server/seed.json', JSON.stringify(content, null, 2) + '\n')

console.log(`call_scripts ${out.call_scripts.length}, resistance_handlers ${out.resistance_handlers.length}, ` +
  `step_options ${out.step_options.length}, calls ${out.calls.length}`)
if (!me) console.log('Calls not exported (no SUPABASE_EMAIL/SUPABASE_PASSWORD given).')
