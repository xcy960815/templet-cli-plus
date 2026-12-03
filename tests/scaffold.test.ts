import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { deepMergeJson, scaffoldVueProject } from '@/lib/scaffold'

describe('deepMergeJson', () => {
  it('deep merges nested objects without mutating inputs', () => {
    const target = {
      name: 'app',
      config: { vite: { port: 5173 }, extra: true },
      dependencies: { zod: '^3.0.0', axios: '^1.0.0' },
    }
    const source = {
      version: '1.0.0',
      config: { vite: { strict: true } },
      dependencies: { vue: '^3.0.0' },
    }

    const merged = deepMergeJson(target, source)

    expect(merged).toEqual({
      name: 'app',
      version: '1.0.0',
      config: { vite: { port: 5173, strict: true }, extra: true },
      dependencies: { axios: '^1.0.0', vue: '^3.0.0', zod: '^3.0.0' },
    })
    expect(target.config).toEqual({ vite: { port: 5173 }, extra: true })
    expect(source.config).toEqual({ vite: { strict: true } })
    expect(Object.keys(merged.dependencies as Record<string, unknown>)).toEqual([
      'axios',
      'vue',
      'zod',
    ])
  })

  it('sorts devDependencies keys alphabetically when merging', () => {
    const target = { devDependencies: { zebra: '1', alpha: '2' } }
    const source = { devDependencies: { middle: '3' } }
    const merged = deepMergeJson(target, source)
    expect(Object.keys(merged.devDependencies as Record<string, unknown>)).toEqual([
      'alpha',
      'middle',
      'zebra',
    ])
  })

  it('overrides arrays and primitive values from source', () => {
    const target = { items: [1, 2], enabled: true, meta: { keep: 1 } }
    const source = { items: [3], enabled: false, meta: 'replaced' }
    const merged = deepMergeJson(target, source)
    expect(merged).toEqual({ items: [3], enabled: false, meta: 'replaced' })
    expect(target.items).toEqual([1, 2])
    expect(target.meta).toEqual({ keep: 1 })
  })
})

describe('scaffoldVueProject', () => {
  let projectDir: string

  afterEach(() => {
    if (projectDir) {
      rmSync(projectDir, { recursive: true, force: true })
    }
  })

  function scaffoldInTemp(
    projectName: string,
    features: {
      ts: boolean
      router: boolean
      pinia: boolean
      lint: boolean
      vitest: boolean
    }
  ): void {
    projectDir = mkdtempSync(path.join(os.tmpdir(), 'scaffold-vue-'))
    scaffoldVueProject({
      projectName,
      targetDir: projectDir,
      features,
      packageManager: 'pnpm',
    })
  }

  describe('combination A — minimal JavaScript', () => {
    it('scaffolds base JS project without optional features', () => {
      scaffoldInTemp('minimal-js', {
        ts: false,
        router: false,
        pinia: false,
        lint: false,
        vitest: false,
      })

      expect(existsSync(path.join(projectDir, 'vite.config.js'))).toBe(true)
      expect(existsSync(path.join(projectDir, 'src/main.js'))).toBe(true)
      expect(existsSync(path.join(projectDir, 'src/App.vue'))).toBe(true)
      expect(existsSync(path.join(projectDir, 'src/components/HelloWorld.vue'))).toBe(true)
      expect(existsSync(path.join(projectDir, '.gitignore'))).toBe(true)
      expect(existsSync(path.join(projectDir, '_gitignore'))).toBe(false)
      expect(existsSync(path.join(projectDir, 'tsconfig.json'))).toBe(false)
      expect(existsSync(path.join(projectDir, 'src/router'))).toBe(false)
      expect(existsSync(path.join(projectDir, 'src/stores'))).toBe(false)
      expect(existsSync(path.join(projectDir, 'src/components/__tests__'))).toBe(false)

      const pkg = JSON.parse(readFileSync(path.join(projectDir, 'package.json'), 'utf-8')) as {
        name: string
      }
      expect(pkg.name).toBe('minimal-js')
    })
  })

  describe('combination B — full TypeScript stack', () => {
    it('scaffolds all enabled TypeScript features', () => {
      scaffoldInTemp('full-ts', {
        ts: true,
        router: true,
        pinia: true,
        lint: true,
        vitest: true,
      })

      expect(existsSync(path.join(projectDir, 'tsconfig.json'))).toBe(true)
      expect(existsSync(path.join(projectDir, 'env.d.ts'))).toBe(true)
      expect(existsSync(path.join(projectDir, 'vite.config.ts'))).toBe(true)
      expect(existsSync(path.join(projectDir, 'vitest.config.ts'))).toBe(true)
      expect(existsSync(path.join(projectDir, 'vitest.config.js'))).toBe(false)
      expect(existsSync(path.join(projectDir, '.prettierrc.json'))).toBe(true)
      expect(existsSync(path.join(projectDir, 'src/router/index.ts'))).toBe(true)
      expect(existsSync(path.join(projectDir, 'src/stores/counter.ts'))).toBe(true)
      expect(existsSync(path.join(projectDir, 'src/views/HomeView.vue'))).toBe(true)
      expect(existsSync(path.join(projectDir, 'src/views/AboutView.vue'))).toBe(true)
      expect(existsSync(path.join(projectDir, 'src/components/__tests__/HelloWorld.spec.ts'))).toBe(
        true
      )

      const eslint = readFileSync(path.join(projectDir, 'eslint.config.mjs'), 'utf-8')
      expect(eslint).toContain('typescript-eslint')

      const mainTs = readFileSync(path.join(projectDir, 'src/main.ts'), 'utf-8')
      expect(mainTs).toContain('createPinia')
      expect(mainTs).toContain('router')

      const pkg = JSON.parse(readFileSync(path.join(projectDir, 'package.json'), 'utf-8')) as {
        name: string
        dependencies: Record<string, string>
        devDependencies: Record<string, string>
        scripts: Record<string, string>
      }
      expect(pkg.name).toBe('full-ts')
      expect(pkg.scripts).toHaveProperty('dev')
      expect(pkg.scripts).toHaveProperty('build')
      expect(pkg.scripts).toHaveProperty('typecheck')
      expect(pkg.scripts).toHaveProperty('lint')
      expect(pkg.scripts).toHaveProperty('test:unit')
      expect(typeof pkg.dependencies.vue).toBe('string')
      expect(typeof pkg.dependencies['vue-router']).toBe('string')
      expect(typeof pkg.dependencies.pinia).toBe('string')
      expect(Object.keys(pkg.dependencies)).toEqual(['pinia', 'vue', 'vue-router'])
      expect(pkg.devDependencies).toHaveProperty('vue-tsc')
      expect(pkg.devDependencies).toHaveProperty('eslint')
      expect(pkg.devDependencies).toHaveProperty('vitest')
    })
  })

  describe('combination C — JavaScript with other features', () => {
    it('scaffolds JS entry and feature configs without TypeScript', () => {
      scaffoldInTemp('js-features', {
        ts: false,
        router: true,
        pinia: true,
        lint: true,
        vitest: true,
      })

      expect(existsSync(path.join(projectDir, 'src/main.js'))).toBe(true)
      expect(existsSync(path.join(projectDir, 'vitest.config.js'))).toBe(true)
      expect(existsSync(path.join(projectDir, 'src/router/index.js'))).toBe(true)
      expect(existsSync(path.join(projectDir, 'src/stores/counter.js'))).toBe(true)

      const eslint = readFileSync(path.join(projectDir, 'eslint.config.mjs'), 'utf-8')
      expect(eslint).not.toContain('typescript-eslint')
    })
  })
})
