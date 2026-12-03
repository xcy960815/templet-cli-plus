import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execa } from 'execa'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { formatTimestampSuffix, runCreateCommand } from '@/commands/create'

vi.mock('execa', () => ({
  execa: vi.fn(),
}))

describe('formatTimestampSuffix', () => {
  it('formats project name with timestamp without spaces or colons', () => {
    const now = new Date('2024-06-15T14:30:45')
    expect(formatTimestampSuffix('app', now)).toBe('app-20240615-143045')
    expect(formatTimestampSuffix('app', now)).not.toMatch(/[\s:]/)
  })
})

describe('runCreateCommand', () => {
  let workDir: string

  beforeEach(() => {
    workDir = mkdtempSync(path.join(os.tmpdir(), 'create-cmd-'))
    vi.spyOn(process, 'cwd').mockReturnValue(workDir)
  })

  afterEach(() => {
    rmSync(workDir, { recursive: true, force: true })
    vi.restoreAllMocks()
    vi.mocked(execa).mockReset()
  })

  it('initializes git with -y --git --no-install via execa', async () => {
    vi.mocked(execa).mockResolvedValueOnce({ exitCode: 0 } as Awaited<ReturnType<typeof execa>>)

    await runCreateCommand('git-init-app', {
      yes: true,
      git: true,
      install: false,
    })

    const projectDir = path.join(workDir, 'git-init-app')
    expect(existsSync(projectDir)).toBe(true)
    expect(vi.mocked(execa)).toHaveBeenCalledTimes(1)
    expect(vi.mocked(execa)).toHaveBeenCalledWith('git', ['init'], {
      cwd: projectDir,
      stdio: 'pipe',
    })
  })

  it('scaffolds full project with -y --all --pm pnpm --no-install without calling execa', async () => {
    await runCreateCommand('my-vue-app', {
      yes: true,
      all: true,
      pm: 'pnpm',
      install: false,
    })

    const projectDir = path.join(workDir, 'my-vue-app')
    expect(existsSync(projectDir)).toBe(true)
    expect(existsSync(path.join(projectDir, 'package.json'))).toBe(true)
    expect(existsSync(path.join(projectDir, 'src/App.vue'))).toBe(true)

    const pkg = JSON.parse(readFileSync(path.join(projectDir, 'package.json'), 'utf-8')) as {
      name: string
    }
    expect(pkg.name).toBe('my-vue-app')
    expect(vi.mocked(execa)).not.toHaveBeenCalled()
  })

  it('throws when target directory already exists in -y mode', async () => {
    mkdirSync(path.join(workDir, 'duplicate-app'))
    await expect(runCreateCommand('duplicate-app', { yes: true })).rejects.toThrow(
      '目录 "duplicate-app" 已存在'
    )
  })

  it('throws for invalid project names', async () => {
    await expect(runCreateCommand('bad/name', { yes: true })).rejects.toThrow(
      '项目名称只能包含字母、数字、连字符和下划线'
    )
    await expect(runCreateCommand('""', { yes: true })).rejects.toThrow(
      '项目名称只能包含字母、数字、连字符和下划线'
    )
    await expect(runCreateCommand('', { yes: true })).rejects.toThrow('项目名称不能为空')
  })

  it('throws for unsupported --pm value', async () => {
    await expect(runCreateCommand('valid-name', { yes: true, pm: 'pip' })).rejects.toThrow(
      '不支持的包管理器: pip'
    )
  })
})
