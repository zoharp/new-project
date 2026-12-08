import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Local SQLite API (server/api.js) served by Vite itself, so `npm run dev` is the only thing to run.
const localApi = () => ({
  name: 'local-sqlite-api',
  async configureServer(server) {
    const { apiHandler } = await import('./server/api.js')
    server.middlewares.use('/api', apiHandler)
  },
  async configurePreviewServer(server) {
    const { apiHandler } = await import('./server/api.js')
    server.middlewares.use('/api', apiHandler)
  },
})

export default defineConfig({
  plugins: [react(), localApi()],
  server: {
    port: 3000,
    watch: { ignored: ['**/data/**'] },
  },
})
