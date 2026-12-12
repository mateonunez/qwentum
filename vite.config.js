import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { execFile } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { promisify } from 'node:util'
import { join } from 'node:path'

// Dev only. Public snapshots never contain GPQA text or the idle Mac's telemetry.
function localDashboard() {
  return {
    name: 'qwentum-local-dashboard',
    configureServer(server) {
      const { root } = server.config
      let sample,
        expires = 0
      server.middlewares.use('/__ultima', async (req, res) => {
        res.setHeader('Cache-Control', 'private, no-store')
        res.setHeader('Content-Type', 'application/json')
        if (
          req.method !== 'GET' ||
          !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress) ||
          !/^(?:127\.0\.0\.1|localhost|\[::1\])(?::\d+)?$/.test(req.headers.host ?? '') ||
          req.headers['sec-fetch-site'] !== 'same-origin' ||
          req.headers['x-qwentum'] !== 'dashboard'
        )
          return res.writeHead(403).end()
        try {
          if (req.url === '/system' && process.platform === 'darwin') {
            if (Date.now() >= expires) {
              expires = Date.now() + 5000
              sample = promisify(execFile)(
                '/usr/bin/python3',
                ['-I', '-B', join(root, 'benchmark/system_sample.py')],
                { timeout: 3500 },
              )
            }
            return res.end((await sample).stdout)
          }
          const id = /^\/prompt\/(E\d+)$/.exec(req.url)?.[1]
          if (id) {
            const data = JSON.parse(await readFile(join(root, '.bench-cache/unified-prompts.json'), 'utf8'))
            if (data.prompts[id])
              return res.end(JSON.stringify({ plan: data.plan, prompt: data.prompts[id] }))
          }
          res.writeHead(404).end()
        } catch {
          res.writeHead(503).end()
        }
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), localDashboard()],
  server: {
    // The dashboard polls atomic snapshots without reloading the laboratory.
    watch: {
      ignored: [
        '**/public/confirmation*.json',
        '**/public/selective-replay.json',
        '**/public/spectral*.json',
        '**/public/dimension-*.json',
        '**/benchmark/confirmation*.json',
        '**/public/efficiency.json',
        '**/benchmark/efficiency-plan.json',
        '**/public/trajectories.json',
        '**/benchmark/trajectory-plan.json',
        '**/public/margins.json',
        '**/public/high.json',
        '**/public/bounded.json',
        '**/benchmark/margin-scores.json',
        '**/.bench-cache/**',
        '**/public/gpqa.json',
        '**/benchmark/gpqa-scores.json',
      ],
    },
    fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.bench-cache/**'] },
  },
})
