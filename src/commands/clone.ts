import { existsSync } from 'node:fs'
import path from 'node:path'
import { cloneRepo, extractRepoName } from '@/lib/git'

export async function runCloneCommand(url: string, options?: { proxy?: string }): Promise<void> {
  const trimmed = url.trim()
  if (!trimmed) {
    throw new Error('仓库地址不能为空')
  }
  const repoName = extractRepoName(trimmed)
  if (existsSync(path.resolve(process.cwd(), repoName))) {
    throw new Error(`目录 "${repoName}" 已存在，请更换目录或清理后重试`)
  }
  const started = Date.now()
  await cloneRepo(trimmed, undefined, { proxy: options?.proxy })
  const seconds = ((Date.now() - started) / 1000).toFixed(2)
  console.log(`克隆完成，耗时 ${seconds} 秒`)
}
