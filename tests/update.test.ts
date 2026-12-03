import { execa } from 'execa'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { NPM_REGISTRY } from '@/lib/constants'
import { readCliPackageJson } from '@/lib/pkg'
import { promptConfirmUpdate } from '@/lib/prompts'
import { fetchLatestVersion, runUpdateCommand } from '@/commands/update'

vi.mock('@/lib/pkg', () => ({
  readCliPackageJson: vi.fn(),
}))

vi.mock('@/lib/prompts', () => ({
  promptConfirmUpdate: vi.fn(),
}))

vi.mock('execa', () => ({
  execa: vi.fn(),
}))

describe('fetchLatestVersion', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    vi.clearAllMocks()
  })

  it('returns dist-tags.latest on success', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          new Response(JSON.stringify({ 'dist-tags': { latest: '3.2.1' } }), { status: 200 })
        )
    )

    await expect(fetchLatestVersion('templet-cli-plus')).resolves.toBe('3.2.1')
  })

  it('throws on non-200 response', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 404 })))

    await expect(fetchLatestVersion('templet-cli-plus')).rejects.toThrow('HTTP 404')
  })

  it('throws when latest tag is missing', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response(JSON.stringify({ 'dist-tags': {} }), { status: 200 }))
    )

    await expect(fetchLatestVersion('templet-cli-plus')).rejects.toThrow('缺少 latest 标签')
  })
})

describe('runUpdateCommand', () => {
  const pkg = { name: 'templet-cli-plus', version: '1.0.0' }

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    vi.clearAllMocks()
  })

  function stubNpmRegistry(latest: string): void {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          new Response(JSON.stringify({ 'dist-tags': { latest } }), { status: 200 })
        )
    )
  }

  it('does not prompt or install when already on the latest version', async () => {
    vi.mocked(readCliPackageJson).mockReturnValue(pkg)
    stubNpmRegistry('1.0.0')
    const promptMock = vi.mocked(promptConfirmUpdate)
    const execaMock = vi.mocked(execa)
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => undefined)

    await runUpdateCommand()

    expect(promptMock).not.toHaveBeenCalled()
    expect(execaMock).not.toHaveBeenCalled()
    logSpy.mockRestore()
  })

  it('does not install when user declines the update', async () => {
    vi.mocked(readCliPackageJson).mockReturnValue(pkg)
    stubNpmRegistry('2.0.0')
    vi.mocked(promptConfirmUpdate).mockResolvedValue(false)
    const execaMock = vi.mocked(execa)
    vi.spyOn(console, 'log').mockImplementation(() => undefined)

    await runUpdateCommand()

    expect(promptConfirmUpdate).toHaveBeenCalledWith(pkg.name)
    expect(execaMock).not.toHaveBeenCalled()
  })

  it('runs global npm install when user confirms a newer version', async () => {
    vi.mocked(readCliPackageJson).mockReturnValue(pkg)
    stubNpmRegistry('2.0.0')
    vi.mocked(promptConfirmUpdate).mockResolvedValue(true)
    const execaMock = vi.mocked(execa)
    execaMock.mockResolvedValue({ exitCode: 0 } as Awaited<ReturnType<typeof execa>>)
    vi.spyOn(console, 'log').mockImplementation(() => undefined)

    await runUpdateCommand()

    expect(execaMock).toHaveBeenCalledWith(
      'npm',
      ['install', '-g', 'templet-cli-plus@2.0.0', '--registry', NPM_REGISTRY],
      { stdio: 'pipe' }
    )
  })
})
