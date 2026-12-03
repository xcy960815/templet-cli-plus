import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export interface CliPackageInfo {
  name: string
  version: string
  bin?: string | Record<string, string>
  engines?: { node?: string }
}

let cachedPkg: CliPackageInfo | undefined
let cachedCliRootDir: string | undefined

function findPackageJsonPath(): string {
  let dir = path.dirname(fileURLToPath(import.meta.url))
  for (;;) {
    const candidate = path.join(dir, 'package.json')
    if (existsSync(candidate)) {
      return candidate
    }
    const parent = path.dirname(dir)
    if (parent === dir) {
      break
    }
    dir = parent
  }
  throw new Error('无法找到 package.json')
}

export function getCliRootDir(): string {
  if (!cachedCliRootDir) {
    cachedCliRootDir = path.dirname(findPackageJsonPath())
  }
  return cachedCliRootDir
}

function parseCliPackageInfo(parsed: unknown): CliPackageInfo {
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('无法解析 package.json: 内容不是有效的 JSON 对象')
  }
  const name = Reflect.get(parsed, 'name')
  const version = Reflect.get(parsed, 'version')
  if (typeof name !== 'string' || typeof version !== 'string') {
    throw new Error('无法解析 package.json: 缺少有效的 name 或 version')
  }
  const info: CliPackageInfo = { name, version }
  const bin = Reflect.get(parsed, 'bin')
  if (typeof bin === 'string' && bin) {
    info.bin = bin
  } else if (bin !== null && typeof bin === 'object' && !Array.isArray(bin)) {
    const entries: Record<string, string> = {}
    for (const key of Object.keys(bin)) {
      const value = Reflect.get(bin, key)
      if (typeof value === 'string') {
        entries[key] = value
      }
    }
    if (Object.keys(entries).length > 0) {
      info.bin = entries
    }
  }
  const engines = Reflect.get(parsed, 'engines')
  if (engines !== null && typeof engines === 'object' && !Array.isArray(engines)) {
    const node = Reflect.get(engines, 'node')
    if (typeof node === 'string') {
      info.engines = { node }
    }
  }
  return info
}

export function readCliPackageJson(): CliPackageInfo {
  if (cachedPkg) {
    return cachedPkg
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(readFileSync(findPackageJsonPath(), 'utf-8'))
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    throw new Error(`无法读取 package.json: ${message}`)
  }
  cachedPkg = parseCliPackageInfo(parsed)
  return cachedPkg
}

export function getCliBinName(pkg = readCliPackageJson()): string {
  const { bin } = pkg
  if (typeof bin === 'string' && bin) {
    return bin
  }
  if (bin && typeof bin === 'object') {
    const keys = Object.keys(bin)
    if (keys.length > 0) {
      return keys[0]
    }
  }
  return 'temp'
}
