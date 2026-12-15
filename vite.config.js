import { themeStyles } from './src/theme/palette.js'
import { benchDashboard } from './server/benchDashboard.js'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { execFile } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { promisify } from 'node:util'
import { join } from 'node:path'
import { pilotReport, pilotTurns } from './server/pilotTurns.js'
import { previewServer } from './server/reasoning.js'

// Dev only. Public snapshots never contain GPQA text or the idle Mac's telemetry.
function localDashboard() {
  return {
    name: 'qwentum-local-dashboard',
    configureServer(server) {
      const { root } = server.config
      const bench = benchDashboard(root)
      const preview = previewServer(root, server.httpServer)
      let sample,
        expires = 0
      // Vite indexes public files at startup. Supplements can arrive while a lane is running.
      server.middlewares.use(async (req, res, next) => {
        const path = req.url?.split('?')[0]
        if (req.method !== 'GET' || !/^\/dimension-gpqa-(?:temporal|focus)-v\d+\.json$/.test(path)) return next()
        try {
          const json = await readFile(join(root, 'public', path))
          res.setHeader('Cache-Control', 'no-store')
          res.setHeader('Content-Type', 'application/json')
          res.end(json)
        } catch {
          res.writeHead(404).end()
        }
      })
      server.middlewares.use('/__ultima', async (req, res) => {
        res.setHeader('Cache-Control', 'private, no-store')
        res.setHeader('Content-Type', 'application/json')
        if (
          (req.method !== 'GET' && !(req.method === 'POST' && req.url.startsWith('/bench/'))) ||
          !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress) ||
          !/^(?:127\.0\.0\.1|localhost|\[::1\])(?::\d+)?$/.test(req.headers.host ?? '') ||
          req.headers['sec-fetch-site'] !== 'same-origin' ||
          req.headers['x-qwentum'] !== 'dashboard'
        )
          return res.writeHead(403).end()
        try {
          if (req.url.startsWith('/bench/')) return await bench(req, res)
          if (req.url === '/reasoning' || req.url.startsWith('/history/')) return await preview(req, res)
          if (req.url === '/answer-key') {
            const file = join(root, '.bench-cache/unified-answers.json')
            res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
            return res.end(await readFile(file, 'utf8'))
          }
          if (req.url.startsWith('/original-turns/')) {
            res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
            return res.end(JSON.stringify(await pilotTurns(root, req.url)))
          }
          if (req.url === '/original-night') {
            return res.end(JSON.stringify(await pilotReport(root)))
          }
          if (req.url === '/charge') {
            const file = join(root, '.bench-cache/ultima-charge.json')
            const record = await readFile(file, 'utf8').catch((err) => {
              if (err.code === 'ENOENT') return 'null'
              throw err
            })
            return res.end(record)
          }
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
          const transfer = /^\/prompt\/((?:terminal|deepswe|nl2repo)-[\w.-]+)$/.exec(req.url)?.[1]
          if (transfer) {
            const file = join(root, '.bench-cache/transfer-v1/preview', transfer + '.json')
            return res.end(await readFile(file, 'utf8'))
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
  css: { postcss: { plugins: [themeStyles] } },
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
