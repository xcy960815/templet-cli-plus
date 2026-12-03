import { mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { TEMPLATE_SOURCES } from '@/lib/constants'
import { getTemplateList, type TemplateMap } from '@/lib/templates'

const sampleTemplates: TemplateMap = {
  vue3: {
    desc: 'Vue 3 template',
    downloadUrl: 'https://github.com/example/vue#master',
  },
}

describe('getTemplateList', () => {
  let cacheDir: string
  let cacheFile: string

  afterEach(() => {
    if (cacheDir) {
      rmSync(cacheDir, { recursive: true, force: true })
    }
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    vi.clearAllMocks()
  })

  function freshCachePath(): string {
    cacheDir = mkdtempSync(path.join(os.tmpdir(), 'templates-test-'))
    cacheFile = path.join(cacheDir, 'template-cache.json')
    return cacheFile
  }

  it('returns cached data without calling fetch when cache is fresh', async () => {
    const file = freshCachePath()
    writeFileSync(file, JSON.stringify(sampleTemplates, null, 2))
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)

    const result = await getTemplateList({ silent: true, cacheFile: file, cacheTtlMs: 60_000 })

    expect(result).toEqual(sampleTemplates)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('fetches and updates cache when cache is expired', async () => {
    const file = freshCachePath()
    writeFileSync(file, JSON.stringify({ stale: { desc: 'old', downloadUrl: 'u' } }, null, 2))
    const expired = new Date(Date.now() - 60 * 60 * 1000)
    utimesSync(file, expired, expired)

    const remote: TemplateMap = {
      react: { desc: 'React', downloadUrl: 'https://example.com/r' },
    }
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(remote), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    )
    vi.stubGlobal('fetch', fetchMock)

    const result = await getTemplateList({ silent: true, cacheFile: file, cacheTtlMs: 60_000 })

    expect(fetchMock).toHaveBeenCalled()
    expect(result).toEqual(remote)
    const onDisk = JSON.parse(readFileSync(file, 'utf-8')) as TemplateMap
    expect(onDisk).toEqual(remote)
  })

  it('fetches when cacheTtlMs is zero', async () => {
    const file = freshCachePath()
    writeFileSync(file, JSON.stringify(sampleTemplates, null, 2))
    const expired = new Date(Date.now() - 1000)
    utimesSync(file, expired, expired)

    const remote: TemplateMap = {
      nuxt: { desc: 'Nuxt', downloadUrl: 'https://example.com/n' },
    }
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(remote), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    )
    vi.stubGlobal('fetch', fetchMock)

    const result = await getTemplateList({ silent: true, cacheFile: file, cacheTtlMs: 0 })

    expect(fetchMock).toHaveBeenCalled()
    expect(result).toEqual(remote)
  })

  it('falls back across sources until one succeeds', async () => {
    const file = freshCachePath()
    const [first, second, third] = TEMPLATE_SOURCES

    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url === first.url) {
        return new Response(null, { status: 500 })
      }
      if (url === second.url) {
        return new Response('[]', {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      }
      if (url === third.url) {
        return new Response(JSON.stringify(sampleTemplates), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      }
      return new Response(null, { status: 404 })
    })
    vi.stubGlobal('fetch', fetchMock)

    const result = await getTemplateList({ silent: true, cacheFile: file, cacheTtlMs: 0 })

    expect(result).toEqual(sampleTemplates)
    expect(fetchMock).toHaveBeenCalledTimes(3)
    const onDisk = JSON.parse(readFileSync(file, 'utf-8')) as TemplateMap
    expect(onDisk).toEqual(sampleTemplates)
  })

  it('throws when all sources fail', async () => {
    const file = freshCachePath()
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(null, { status: 503, statusText: 'Unavailable' }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(getTemplateList({ silent: true, cacheFile: file, cacheTtlMs: 0 })).rejects.toThrow(
      '无法获取模板列表，所有备用源均不可用'
    )
    expect(fetchMock).toHaveBeenCalledTimes(TEMPLATE_SOURCES.length)
  })
})
