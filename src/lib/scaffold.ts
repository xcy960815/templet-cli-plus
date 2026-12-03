import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import path from 'node:path'
import { getCliRootDir } from './pkg'
import type { PackageManager } from './pm'
import { formatRunCommand, getInstallArgs } from './pm'

export interface VueFeatures {
  ts: boolean
  router: boolean
  pinia: boolean
  lint: boolean
  vitest: boolean
}

export interface ScaffoldOptions {
  projectName: string
  targetDir: string
  features: VueFeatures
  packageManager: PackageManager
}

const DEP_SORT_KEYS = new Set(['dependencies', 'devDependencies', 'peerDependencies'])

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

export function deepMergeJson(
  target: Record<string, unknown>,
  source: Record<string, unknown>
): Record<string, unknown> {
  const result: Record<string, unknown> = { ...target }
  for (const key of Object.keys(source)) {
    const sourceVal = source[key]
    const targetVal = result[key]
    if (DEP_SORT_KEYS.has(key)) {
      const left = isPlainObject(targetVal) ? targetVal : {}
      const right = isPlainObject(sourceVal) ? sourceVal : {}
      const merged: Record<string, unknown> = { ...left, ...right }
      const sorted: Record<string, unknown> = {}
      for (const depKey of Object.keys(merged).sort()) {
        sorted[depKey] = merged[depKey]
      }
      result[key] = sorted
    } else if (isPlainObject(targetVal) && isPlainObject(sourceVal)) {
      result[key] = deepMergeJson(targetVal, sourceVal)
    } else {
      result[key] = sourceVal
    }
  }
  return result
}

function readJsonObject(filePath: string): Record<string, unknown> {
  const parsed: unknown = JSON.parse(readFileSync(filePath, 'utf-8'))
  if (!isPlainObject(parsed)) {
    throw new Error(`${filePath} 不是有效的 JSON 对象`)
  }
  return parsed
}

function writeProjectFile(targetDir: string, relPath: string, content: string): void {
  const full = path.join(targetDir, relPath)
  mkdirSync(path.dirname(full), { recursive: true })
  writeFileSync(full, content.endsWith('\n') ? content : `${content}\n`)
}

export function renderTemplateDir(srcDir: string, destDir: string): void {
  for (const entry of readdirSync(srcDir)) {
    const srcPath = path.join(srcDir, entry)
    const destName = entry === '_gitignore' ? '.gitignore' : entry
    const destPath = path.join(destDir, destName)
    const entryStat = statSync(srcPath)
    if (entryStat.isDirectory()) {
      mkdirSync(destPath, { recursive: true })
      renderTemplateDir(srcPath, destPath)
    } else if (destName === 'package.json' && existsSync(destPath)) {
      const merged = deepMergeJson(readJsonObject(destPath), readJsonObject(srcPath))
      writeFileSync(destPath, `${JSON.stringify(merged, null, 2)}\n`)
    } else {
      copyFileSync(srcPath, destPath)
    }
  }
}

export function scaffoldVueProject(options: ScaffoldOptions): void {
  const { features } = options
  const templateRoot = path.join(getCliRootDir(), 'templates', 'vue3')
  mkdirSync(options.targetDir, { recursive: true })

  const layers = [
    path.join(templateRoot, 'base'),
    path.join(templateRoot, features.ts ? 'config/ts' : 'config/js'),
  ]
  if (features.router) {
    layers.push(path.join(templateRoot, 'config/router'))
  }
  if (features.pinia) {
    layers.push(path.join(templateRoot, 'config/pinia'))
  }
  if (features.lint) {
    layers.push(path.join(templateRoot, 'config/lint'))
    if (features.ts) {
      layers.push(path.join(templateRoot, 'config/lint-ts'))
    }
  }
  if (features.vitest) {
    layers.push(path.join(templateRoot, 'config/vitest'))
    if (features.ts) {
      layers.push(path.join(templateRoot, 'config/vitest-ts'))
    }
  }
  for (const layer of layers) {
    renderTemplateDir(layer, options.targetDir)
  }
  if (features.vitest && features.ts) {
    rmSync(path.join(options.targetDir, 'vitest.config.js'), { force: true })
  }

  const pkgPath = path.join(options.targetDir, 'package.json')
  const pkg = readJsonObject(pkgPath)
  pkg.name = options.projectName
  writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`)

  const ext = features.ts ? 'ts' : 'js'
  const pm = options.packageManager
  const installCmd = `${pm} ${getInstallArgs(pm).join(' ')}`
  const devCmd = formatRunCommand(pm, 'dev')
  const buildCmd = formatRunCommand(pm, 'build')
  const setupLang = features.ts ? ' lang="ts"' : ''

  writeProjectFile(
    options.targetDir,
    'index.html',
    `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${options.projectName}</title>
  </head>
  <body>
    <div id="app"></div>
    <script type="module" src="/src/main.${ext}"></script>
  </body>
</html>
`
  )

  const mainParts = ["import { createApp } from 'vue'", "import App from './App.vue'"]
  if (features.pinia) {
    mainParts.push("import { createPinia } from 'pinia'")
  }
  if (features.router) {
    mainParts.push("import router from './router'")
  }
  mainParts.push("import './assets/main.css'", '', 'const app = createApp(App)')
  if (features.pinia) {
    mainParts.push('app.use(createPinia())')
  }
  if (features.router) {
    mainParts.push('app.use(router)')
  }
  mainParts.push("app.mount('#app')", '')
  writeProjectFile(options.targetDir, `src/main.${ext}`, mainParts.join('\n'))

  const helloScript = features.ts
    ? `<script setup lang="ts">
defineProps<{ msg: string }>()
</script>`
    : `<script setup>
defineProps({
  msg: { type: String, required: true },
})
</script>`
  writeProjectFile(
    options.targetDir,
    'src/components/HelloWorld.vue',
    `${helloScript}

<template>
  <h1>{{ msg }}</h1>
</template>
`
  )

  if (features.pinia) {
    writeProjectFile(
      options.targetDir,
      `src/stores/counter.${ext}`,
      `import { computed, ref } from 'vue'
import { defineStore } from 'pinia'

export const useCounterStore = defineStore('counter', () => {
  const count = ref(0)
  const doubleCount = computed(() => count.value * 2)
  function increment() {
    count.value++
  }
  return { count, doubleCount, increment }
})
`
    )
  }

  if (features.router) {
    writeProjectFile(
      options.targetDir,
      `src/router/index.${ext}`,
      `import { createRouter, createWebHistory } from 'vue-router'
import HomeView from '../views/HomeView.vue'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'home',
      component: HomeView,
    },
    {
      path: '/about',
      name: 'about',
      component: () => import('../views/AboutView.vue'),
    },
  ],
})

export default router
`
    )

    let homeScript = "import HelloWorld from '../components/HelloWorld.vue'\n"
    if (features.pinia) {
      homeScript +=
        "import { useCounterStore } from '../stores/counter'\n\nconst counter = useCounterStore()\n"
    }
    const homePinia = features.pinia
      ? `
    <button type="button" @click="counter.increment()">count is {{ counter.count }}</button>`
      : ''
    writeProjectFile(
      options.targetDir,
      'src/views/HomeView.vue',
      `<script setup${setupLang}>
${homeScript}</script>

<template>
  <div>
    <HelloWorld msg="Vue 3 + Vite" />${homePinia}
  </div>
</template>
`
    )

    writeProjectFile(
      options.targetDir,
      'src/views/AboutView.vue',
      `<template>
  <div>
    <h1>About</h1>
    <p>这是一个使用 Vue 3 与 Vite 创建的项目。</p>
  </div>
</template>
`
    )

    writeProjectFile(
      options.targetDir,
      'src/App.vue',
      `<script setup${setupLang}>
import { RouterLink, RouterView } from 'vue-router'
</script>

<template>
  <nav>
    <RouterLink to="/">Home</RouterLink>
    |
    <RouterLink to="/about">About</RouterLink>
  </nav>
  <RouterView />
</template>
`
    )
  } else {
    let appScript = "import HelloWorld from './components/HelloWorld.vue'\n"
    if (features.pinia) {
      appScript +=
        "import { useCounterStore } from './stores/counter'\n\nconst counter = useCounterStore()\n"
    }
    const appPinia = features.pinia
      ? `
  <button type="button" @click="counter.increment()">count is {{ counter.count }}</button>`
      : ''
    writeProjectFile(
      options.targetDir,
      'src/App.vue',
      `<script setup${setupLang}>
${appScript}</script>

<template>
  <HelloWorld msg="Vue 3 + Vite" />${appPinia}
</template>
`
    )
  }

  if (features.vitest) {
    const specBody = `import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import HelloWorld from '../HelloWorld.vue'

describe('HelloWorld', () => {
  it('renders props.msg', () => {
    const wrapper = mount(HelloWorld, { props: { msg: 'Hello Vitest' } })
    expect(wrapper.text()).toContain('Hello Vitest')
  })
})
`
    writeProjectFile(options.targetDir, `src/components/__tests__/HelloWorld.spec.${ext}`, specBody)
  }

  const readmeParts = [
    `# ${options.projectName}`,
    '',
    '## 安装依赖',
    '',
    '```bash',
    installCmd,
    '```',
    '',
    '## 启动开发服务器',
    '',
    '```bash',
    devCmd,
    '```',
    '',
    '## 构建',
    '',
    '```bash',
    buildCmd,
    '```',
  ]
  if (features.ts) {
    readmeParts.push('', '## 类型检查', '', '```bash', formatRunCommand(pm, 'typecheck'), '```')
  }
  if (features.lint) {
    readmeParts.push('', '## 代码检查', '', '```bash', formatRunCommand(pm, 'lint'), '```')
  }
  if (features.vitest) {
    readmeParts.push('', '## 单元测试', '', '```bash', formatRunCommand(pm, 'test:unit'), '```')
  }
  writeProjectFile(options.targetDir, 'README.md', `${readmeParts.join('\n')}\n`)
}
