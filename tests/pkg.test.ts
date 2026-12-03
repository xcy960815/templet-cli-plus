import { describe, expect, it } from 'vitest'
import { getCliBinName, readCliPackageJson, type CliPackageInfo } from '@/lib/pkg'
import semver from 'semver'

describe('readCliPackageJson', () => {
  it('returns real package name, version, and engines.node', () => {
    const pkg = readCliPackageJson()
    expect(pkg.name).toBe('templet-cli-plus')
    expect(typeof pkg.version).toBe('string')
    expect(pkg.version.length).toBeGreaterThan(0)
    expect(semver.valid(pkg.version)).not.toBeNull()
    expect(pkg.engines?.node).toBe('>=20.0.0')
  })
})

describe('getCliBinName', () => {
  it('reads default bin name from package config', () => {
    expect(getCliBinName()).toBe('temp')
  })

  it('returns custom string bin from passed package info', () => {
    const info: CliPackageInfo = { name: 'x', version: '1.0.0', bin: 'custom' }
    expect(getCliBinName(info)).toBe('custom')
  })

  it('falls back to temp when bin is missing', () => {
    const info: CliPackageInfo = { name: 'x', version: '1.0.0' }
    expect(getCliBinName(info)).toBe('temp')
  })
})
