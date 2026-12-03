import { existsSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'
import { execa } from 'execa'
import pc from 'picocolors'
import { promptReplaceUrl, validateReplaceUrl } from '@/lib/prompts'

export function normalizeReplaceUrl(rawUrl: string): string {
  const validated = validateReplaceUrl(rawUrl)
  if (validated !== true) {
    throw new Error(validated)
  }
  const trimmed = rawUrl.trim()
  return trimmed.endsWith('/') ? trimmed : `${trimmed}/`
}

function listGitRepoDirs(cwd: string): string[] {
  return readdirSync(cwd).filter((name) => {
    if (name.startsWith('.')) {
      return false
    }
    const full = path.join(cwd, name)
    if (!statSync(full).isDirectory()) {
      return false
    }
    return existsSync(path.join(full, '.git'))
  })
}

export async function runReplaceCommand(originUrl: string): Promise<void> {
  const trimmed = originUrl.trim()
  const check = validateReplaceUrl(trimmed)
  let baseUrl: string
  if (check === true) {
    baseUrl = trimmed.endsWith('/') ? trimmed : `${trimmed}/`
  } else {
    console.log(pc.yellow(check))
    const prompted = (await promptReplaceUrl()).trim()
    baseUrl = prompted.endsWith('/') ? prompted : `${prompted}/`
  }

  const cwd = process.cwd()
  const folders = listGitRepoDirs(cwd)
  if (folders.length === 0) {
    throw new Error('当前目录下未找到任何 Git 仓库')
  }

  let success = 0
  let failed = 0
  for (const folder of folders) {
    const repoDir = path.join(cwd, folder)
    const current = await execa('git', ['remote', 'get-url', 'origin'], {
      cwd: repoDir,
      reject: false,
    })
    const newUrl = `${baseUrl}${folder}`
    const result =
      current.exitCode === 0
        ? await execa('git', ['remote', 'set-url', 'origin', newUrl], {
            cwd: repoDir,
            reject: false,
          })
        : await execa('git', ['remote', 'add', 'origin', newUrl], { cwd: repoDir, reject: false })
    if (result.exitCode === 0) {
      success += 1
      const prev = current.stdout.trim() || '(无)'
      console.log(`${folder}: ${prev} -> ${newUrl}`)
    } else {
      failed += 1
      console.log(pc.red(`${folder}: 更新失败`))
    }
  }

  console.log(`总计: ${folders.length}，成功: ${success}，失败: ${failed}`)
}
