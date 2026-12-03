import { describe, expect, it } from 'vitest'
import {
  detectPackageManager,
  formatRunCommand,
  getInstallArgs,
  validatePackageManager,
} from '@/lib/pm'
import { NPM_REGISTRY } from '@/lib/constants'

describe('detectPackageManager', () => {
  it('detects pnpm, npm, yarn, and bun from user agent strings', () => {
    expect(detectPackageManager('pnpm/8.15.0 npm/? node/v20.0.0')).toBe('pnpm')
    expect(detectPackageManager('npm/10.0.0 node/v20.0.0')).toBe('npm')
    expect(detectPackageManager('yarn/1.22.0 npm/? node/v20.0.0')).toBe('yarn')
    expect(detectPackageManager('bun/1.1.0')).toBe('bun')
  })

  it('falls back to pnpm for unknown or empty user agent', () => {
    expect(detectPackageManager('')).toBe('pnpm')
    expect(detectPackageManager('pip/24.0.0')).toBe('pnpm')
    expect(detectPackageManager('unknown/1.0.0')).toBe('pnpm')
  })
})

describe('validatePackageManager', () => {
  it('accepts all supported package managers', () => {
    expect(validatePackageManager('pnpm')).toBe('pnpm')
    expect(validatePackageManager('npm')).toBe('npm')
    expect(validatePackageManager('yarn')).toBe('yarn')
    expect(validatePackageManager('bun')).toBe('bun')
  })

  it('throws for unsupported package manager strings', () => {
    expect(() => validatePackageManager('pip')).toThrow('不支持的包管理器: pip')
    expect(() => validatePackageManager('deno')).toThrow('不支持的包管理器: deno')
  })
})

describe('getInstallArgs', () => {
  it('returns install only for bun', () => {
    expect(getInstallArgs('bun')).toEqual(['install'])
  })

  it('returns install with registry for pnpm, npm, and yarn', () => {
    expect(getInstallArgs('pnpm')).toEqual(['install', '--registry', NPM_REGISTRY])
    expect(getInstallArgs('npm')).toEqual(['install', '--registry', NPM_REGISTRY])
    expect(getInstallArgs('yarn')).toEqual(['install', '--registry', NPM_REGISTRY])
  })
})

describe('formatRunCommand', () => {
  it('includes run for npm and bun', () => {
    expect(formatRunCommand('npm', 'dev')).toBe('npm run dev')
    expect(formatRunCommand('bun', 'build')).toBe('bun run build')
  })

  it('omits run for pnpm and yarn', () => {
    expect(formatRunCommand('pnpm', 'dev')).toBe('pnpm dev')
    expect(formatRunCommand('yarn', 'lint')).toBe('yarn lint')
  })
})
