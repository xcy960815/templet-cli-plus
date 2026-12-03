#!/usr/bin/env node

const ua = [process.env.npm_execpath, process.env.npm_config_user_agent].filter(Boolean).join(' ')

if (!ua.includes('pnpm') && (ua.includes('npm') || ua.includes('yarn'))) {
  console.error('此项目必须使用 pnpm 作为包管理器。')
  console.error('请使用: pnpm install')
  process.exit(1)
}
