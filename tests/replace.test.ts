import { execa } from 'execa'
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { normalizeReplaceUrl, runReplaceCommand } from '@/commands/replace'

vi.mock('execa', () => ({
  execa: vi.fn(),
}))

describe('normalizeReplaceUrl', () => {
  it('appends trailing slash when missing', () => {
    expect(normalizeReplaceUrl('https://github.com/org/')).toBe('https://github.com/org/')
    expect(normalizeReplaceUrl('https://github.com/org')).toBe('https://github.com/org/')
  })

  it('throws for invalid URLs', () => {
    expect(() => normalizeReplaceUrl('bad-url')).toThrow('请输入有效的 URL 地址')
  })
})

describe('runReplaceCommand', () => {
  let tmpDir: string
  let cwdSpy: ReturnType<typeof vi.spyOn> | undefined

  afterEach(() => {
    cwdSpy?.mockRestore()
    if (tmpDir) {
      rmSync(tmpDir, { recursive: true, force: true })
    }
    vi.restoreAllMocks()
    vi.clearAllMocks()
  })

  function layoutWorkspace(): void {
    tmpDir = mkdtempSync(path.join(os.tmpdir(), 'replace-test-'))
    cwdSpy = vi.spyOn(process, 'cwd').mockReturnValue(tmpDir)

    mkdirSync(path.join(tmpDir, 'normal'))
    mkdirSync(path.join(tmpDir, '.hidden'))
    mkdirSync(path.join(tmpDir, 'repo-a', '.git'), { recursive: true })
    mkdirSync(path.join(tmpDir, 'repo-b', '.git'), { recursive: true })
  }

  it('updates git remotes for visible repos and skips hidden or non-git folders', async () => {
    layoutWorkspace()
    const execaMock = vi.mocked(execa)

    execaMock.mockImplementation((async (
      cmd: string,
      args?: readonly string[],
      opts?: { cwd?: string; reject?: boolean }
    ) => {
      if (cmd !== 'git' || !args) {
        return { exitCode: 1, stdout: '', stderr: '' }
      }
      const cwd = opts?.cwd ?? ''
      if (args[0] === 'remote' && args[1] === 'get-url') {
        if (cwd.endsWith('repo-a')) {
          return { exitCode: 0, stdout: 'https://old.example/repo-a.git\n' }
        }
        return { exitCode: 1, stdout: '' }
      }
      if (args[0] === 'remote' && args[1] === 'set-url') {
        expect([...args]).toEqual(['remote', 'set-url', 'origin', 'https://github.com/org/repo-a'])
        return { exitCode: 0, stdout: '' }
      }
      if (args[0] === 'remote' && args[1] === 'add') {
        expect([...args]).toEqual(['remote', 'add', 'origin', 'https://github.com/org/repo-b'])
        return { exitCode: 0, stdout: '' }
      }
      return { exitCode: 0, stdout: '' }
    }) as unknown as typeof execa)

    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => undefined)

    await runReplaceCommand('https://github.com/org')

    const getUrlCalls = execaMock.mock.calls.filter((call) => {
      const tuple = call as unknown as [
        string,
        readonly string[] | undefined,
        { cwd?: string } | undefined,
      ]
      const args = tuple[1]
      return args?.[0] === 'remote' && args[1] === 'get-url'
    })
    expect(getUrlCalls).toHaveLength(2)
    expect(
      getUrlCalls
        .map((call) => {
          const tuple = call as unknown as [string, readonly string[], { cwd?: string } | undefined]
          return path.basename(tuple[2]?.cwd ?? '')
        })
        .sort()
    ).toEqual(['repo-a', 'repo-b'])
    logSpy.mockRestore()
  })

  it('throws when no git repositories exist in the working directory', async () => {
    tmpDir = mkdtempSync(path.join(os.tmpdir(), 'replace-empty-'))
    cwdSpy = vi.spyOn(process, 'cwd').mockReturnValue(tmpDir)
    mkdirSync(path.join(tmpDir, 'plain-dir'))

    await expect(runReplaceCommand('https://github.com/org/')).rejects.toThrow(
      '当前目录下未找到任何 Git 仓库'
    )
  })
})
