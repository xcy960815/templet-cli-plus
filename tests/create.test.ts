import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { formatTimestampSuffix, runCreateCommand, updateTargetPackageJson } from '@/commands/create'
import { getTemplateList } from '@/lib/templates'

vi.mock('@/lib/templates', () => ({
  getTemplateList: vi.fn(),
}))

describe('formatTimestampSuffix', () => {
  it('formats project name with timestamp without spaces or colons', () => {
    const now = new Date('2024-06-15T14:30:45')
    expect(formatTimestampSuffix('app', now)).toBe('app-20240615-143045')
    expect(formatTimestampSuffix('app', now)).not.toMatch(/[\s:]/)
  })
})

describe('updateTargetPackageJson', () => {
  let projectDir: string

  afterEach(() => {
    if (projectDir) {
      rmSync(projectDir, { recursive: true, force: true })
    }
  })

  it('removes homepage and bugs and updates project metadata', async () => {
    projectDir = mkdtempSync(path.join(os.tmpdir(), 'create-pkg-'))
    writeFileSync(
      path.join(projectDir, 'package.json'),
      JSON.stringify(
        {
          name: 'old-name',
          version: '0.0.1',
          homepage: 'https://example.com',
          bugs: { url: 'https://example.com/issues' },
          description: 'old',
          author: 'old author',
        },
        null,
        2
      )
    )

    await updateTargetPackageJson(projectDir, {
      projectName: 'new-name',
      version: '2.0.0',
      description: 'new description',
      author: 'New Author',
    })

    const updated = JSON.parse(readFileSync(path.join(projectDir, 'package.json'), 'utf-8')) as {
      name: string
      version: string
      description: string
      author: string
      homepage?: string
      bugs?: unknown
    }
    expect(updated.name).toBe('new-name')
    expect(updated.version).toBe('2.0.0')
    expect(updated.description).toBe('new description')
    expect(updated.author).toBe('New Author')
    expect(updated.homepage).toBeUndefined()
    expect(updated.bugs).toBeUndefined()
  })
})

describe('runCreateCommand', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.clearAllMocks()
  })

  it('prints template table and throws when template name is missing', async () => {
    vi.mocked(getTemplateList).mockResolvedValue({
      vue: { desc: 'Vue template', downloadUrl: 'https://example.com/vue' },
    })
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => undefined)

    await expect(runCreateCommand('missing-template', 'my-app')).rejects.toThrow(
      '模板 "missing-template" 不存在'
    )
    expect(logSpy).toHaveBeenCalled()
    logSpy.mockRestore()
  })
})
