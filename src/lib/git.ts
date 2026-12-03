import { execa } from 'execa'
import { GIT_PROXY_ENV } from './constants.js'

export function extractRepoName(input: string): string {
  const trimmed = input.trim().replace(/\/+$/, '')
  const segment = trimmed.split(/[/:]/).pop() ?? ''
  const name = segment.replace(/\.git$/i, '')
  if (!name) {
    throw new Error('无法解析有效的仓库或项目名称')
  }
  return name
}

export function resolveProxy(cliProxy?: string): string | undefined {
  return (cliProxy ?? process.env[GIT_PROXY_ENV])?.trim() || undefined
}

export function applyGitProxy(url: string, proxy?: string): string {
  if (proxy && !/gitlab|gitee/i.test(url)) {
    return `${proxy.replace(/\/+$/, '')}/${url}`
  }
  return url
}

export async function cloneRepo(
  url: string,
  targetDir?: string,
  options?: { proxy?: string; shallow?: boolean; branch?: string }
): Promise<void> {
  const args = ['clone']
  if (options?.shallow) {
    args.push('--depth', '1')
  }
  if (options?.branch) {
    args.push('-b', options.branch)
  }
  args.push(applyGitProxy(url, resolveProxy(options?.proxy)))
  if (targetDir) {
    args.push(targetDir)
  }
  await execa('git', args, { stdio: 'inherit' })
}
