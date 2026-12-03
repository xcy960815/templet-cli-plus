#!/usr/bin/env node

import { spawn, spawnSync } from 'node:child_process'

const run = (args) => {
  const res = spawnSync('pnpm', args, { stdio: 'inherit' })
  if (res.status !== 0) {
    process.exit(res.status ?? 1)
  }
}

run(['build'])
run(['link', '--global'])

let cleaned = false
const cleanup = () => {
  if (cleaned) return
  cleaned = true
  spawnSync('pnpm', ['remove', '--global', 'templet-cli-plus'], { stdio: 'inherit' })
}

const watcher = spawn('pnpm', ['exec', 'tsup', '--watch'], { stdio: 'inherit' })

const shutdown = () => {
  watcher.kill('SIGTERM')
  cleanup()
  process.exit(0)
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
watcher.on('exit', (code) => {
  cleanup()
  process.exit(code ?? 0)
})
