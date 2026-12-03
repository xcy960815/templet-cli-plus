import { execa } from 'execa'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { GIT_PROXY_ENV } from '@/lib/constants'
import { applyGitProxy, cloneRepo, extractRepoName, resolveProxy } from '@/lib/git'

vi.mock('execa', () => ({
  execa: vi.fn(),
}))

describe('extractRepoName', () => {
  it('parses HTTPS URLs with or without .git suffix', () => {
    expect(extractRepoName('https://github.com/user/my-repo.git')).toBe('my-repo')
    expect(extractRepoName('https://github.com/user/my-repo')).toBe('my-repo')
  })

  it('strips trailing slashes from URLs', () => {
    expect(extractRepoName('https://github.com/user/my-repo/')).toBe('my-repo')
  })

  it('parses SSH git URLs', () => {
    expect(extractRepoName('git@github.com:user/repo.git')).toBe('repo')
  })

  it('returns plain project names as-is', () => {
    expect(extractRepoName('my-app')).toBe('my-app')
  })

  it('throws on empty input', () => {
    expect(() => extractRepoName('')).toThrow('无法解析有效的仓库或项目名称')
    expect(() => extractRepoName('   ')).toThrow('无法解析有效的仓库或项目名称')
  })
})

describe('resolveProxy', () => {
  const envSnapshot = { ...process.env }

  afterEach(() => {
    process.env = { ...envSnapshot }
    vi.clearAllMocks()
  })

  it('prefers CLI proxy over environment variable', () => {
    process.env[GIT_PROXY_ENV] = 'https://env-proxy'
    expect(resolveProxy('https://cli-proxy')).toBe('https://cli-proxy')
  })

  it('reads proxy from TEMP_GIT_PROXY when CLI proxy is unset', () => {
    delete process.env[GIT_PROXY_ENV]
    process.env[GIT_PROXY_ENV] = 'https://env-proxy'
    expect(resolveProxy()).toBe('https://env-proxy')
  })

  it('returns undefined when neither CLI nor env proxy is set', () => {
    delete process.env[GIT_PROXY_ENV]
    expect(resolveProxy()).toBeUndefined()
    expect(resolveProxy('   ')).toBeUndefined()
  })
})

describe('applyGitProxy', () => {
  it('returns URL unchanged when proxy is absent', () => {
    const url = 'https://github.com/user/repo.git'
    expect(applyGitProxy(url)).toBe(url)
    expect(applyGitProxy(url, undefined)).toBe(url)
  })

  it('prefixes GitHub URLs and trims trailing slash on proxy', () => {
    const url = 'https://github.com/user/repo.git'
    expect(applyGitProxy(url, 'https://proxy.example/')).toBe(
      'https://proxy.example/https://github.com/user/repo.git'
    )
  })

  it('bypasses proxy for gitlab and gitee (case insensitive)', () => {
    expect(applyGitProxy('https://gitlab.com/user/repo.git', 'https://proxy/')).toBe(
      'https://gitlab.com/user/repo.git'
    )
    expect(applyGitProxy('https://Gitee.com/user/repo.git', 'https://proxy/')).toBe(
      'https://Gitee.com/user/repo.git'
    )
  })
})

describe('cloneRepo', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.clearAllMocks()
  })

  it('passes shallow clone, branch, proxied URL, and target directory to git', async () => {
    const execaMock = vi.mocked(execa)
    execaMock.mockResolvedValue({ exitCode: 0 } as Awaited<ReturnType<typeof execa>>)

    await cloneRepo('https://github.com/user/repo.git', 'my-target', {
      proxy: 'https://proxy.example/',
      shallow: true,
      branch: 'main',
    })

    expect(execaMock).toHaveBeenCalledTimes(1)
    const call = execaMock.mock.calls[0] as unknown as [string, string[], { stdio: 'inherit' }]
    expect(call[0]).toBe('git')
    expect(call[1]).toEqual([
      'clone',
      '--depth',
      '1',
      '-b',
      'main',
      'https://proxy.example/https://github.com/user/repo.git',
      'my-target',
    ])
    expect(call[2]).toEqual({ stdio: 'inherit' })
  })
})
