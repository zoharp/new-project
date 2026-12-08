// Standalone server: serves the built app (dist/) and the /api routes on one port.
//   npm run build && npm start   ->  http://localhost:3000
// For development just use `npm run dev` (Vite mounts the same API as middleware).
import { createServer } from 'node:http'
import { createReadStream, existsSync, statSync } from 'node:fs'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'
import { apiHandler } from './api.js'
import { DB_PATH, getDb } from './db.js'

const DIST = fileURLToPath(new URL('../dist', import.meta.url))
const PORT = Number(process.env.PORT) || 3000
const TYPES = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json', '.woff2': 'font/woff2',
}

getDb()
createServer((req, res) => {
  if (req.url.startsWith('/api/')) return apiHandler(req, res)
  let file = normalize(join(DIST, decodeURIComponent(req.url.split('?')[0])))
  if (!file.startsWith(DIST) || !existsSync(file) || statSync(file).isDirectory()) {
    file = join(DIST, 'index.html') // SPA fallback
  }
  res.setHeader('Content-Type', TYPES[extname(file)] || 'application/octet-stream')
  createReadStream(file).pipe(res)
}).listen(PORT, () => {
  console.log(`Cold Call Guide on http://localhost:${PORT}  (db: ${DB_PATH})`)
})
