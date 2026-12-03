import { readFileSync, statSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import ora from 'ora'
import pc from 'picocolors'
import { REQUEST_TIMEOUT_MS, TEMPLATE_CACHE_TTL_MS, TEMPLATE_SOURCES } from './constants'

export interface TemplateItem {
  desc: string
  downloadUrl: string
}

export type TemplateMap = Record<string, TemplateItem>

export interface GetTemplateListOptions {
  silent?: boolean
  cacheFile?: string
  cacheTtlMs?: number
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function readCache(cacheFile: string, cacheTtlMs: number): TemplateMap | undefined {
  try {
    const { mtimeMs } = statSync(cacheFile)
    if (Date.now() - mtimeMs >= cacheTtlMs) {
      return undefined
    }
    const data: unknown = JSON.parse(readFileSync(cacheFile, 'utf-8'))
    if (!isRecord(data)) {
      return undefined
    }
    return data as TemplateMap
  } catch {
    return undefined
  }
}

function writeCache(cacheFile: string, data: TemplateMap): void {
  try {
    writeFileSync(cacheFile, JSON.stringify(data, null, 2))
  } catch {
    // 写缓存失败不影响主流程
  }
}

export async function getTemplateList(options?: GetTemplateListOptions): Promise<TemplateMap> {
  const cacheFile = options?.cacheFile ?? path.join(os.tmpdir(), 'templet-cli-plus-templates.json')
  const cacheTtlMs = options?.cacheTtlMs ?? TEMPLATE_CACHE_TTL_MS
  const spinner = options?.silent ? undefined : ora(pc.cyan('正在查询模板配置...')).start()

  const cached = readCache(cacheFile, cacheTtlMs)
  if (cached) {
    spinner?.succeed(pc.green('模板配置已就绪（使用缓存）'))
    return cached
  }

  for (const source of TEMPLATE_SOURCES) {
    try {
      const res = await fetch(source.url, {
        headers: { accept: 'application/json' },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      })
      if (!res.ok) {
        spinner?.warn(pc.yellow(`${source.label} 响应异常（${res.status}），尝试下一备用源…`))
        continue
      }
      const data: unknown = await res.json()
      if (!isRecord(data)) {
        spinner?.warn(pc.yellow(`${source.label} 返回内容无效，尝试下一备用源…`))
        continue
      }
      writeCache(cacheFile, data as TemplateMap)
      spinner?.succeed(pc.green(`模板配置已就绪（${source.label}）`))
      return data as TemplateMap
    } catch {
      spinner?.warn(pc.yellow(`${source.label} 无法连接，尝试下一备用源…`))
    }
  }

  spinner?.fail(pc.red('无法获取模板列表，所有备用源均不可用'))
  throw new Error('无法获取模板列表，所有备用源均不可用')
}
