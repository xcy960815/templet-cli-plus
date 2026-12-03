import { checkbox, confirm, input, select } from '@inquirer/prompts'
import pc from 'picocolors'
import type { PackageManager } from './pm'
import { PACKAGE_MANAGERS } from './pm'
import type { VueFeatures } from './scaffold'

export type FolderConflictAction = 'delete' | 'rename' | 'cancel'

export interface ScaffoldPromptInput {
  defaultProjectName?: string
  needProjectName: boolean
  defaultFeatures: VueFeatures
  defaultPm: PackageManager
  askGit: boolean
  askInstall: boolean
}

export interface ScaffoldPromptResult {
  projectName: string
  features: VueFeatures
  packageManager: PackageManager
  initGit: boolean
  installDeps: boolean
}

export function validateProjectName(inputValue: string): true | string {
  const trimmed = inputValue.trim()
  if (!trimmed) {
    return '项目名称不能为空'
  }
  if (trimmed.length > 50) {
    return '项目名称不能超过 50 个字符'
  }
  if (!/^[a-zA-Z0-9_-]+$/.test(trimmed)) {
    return '项目名称只能包含字母、数字、连字符和下划线'
  }
  return true
}

export function validateReplaceUrl(inputValue: string): true | string {
  const trimmed = inputValue.trim()
  if (!trimmed) {
    return '远程地址不能为空'
  }
  try {
    const url = new URL(trimmed)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      return '仅支持 http 或 https 协议'
    }
  } catch {
    return '请输入有效的 URL 地址'
  }
  return true
}

export async function promptScaffoldOptions(
  opts: ScaffoldPromptInput
): Promise<ScaffoldPromptResult> {
  let projectName = opts.defaultProjectName?.trim() || 'vue-project'
  if (opts.needProjectName) {
    projectName = (
      await input({
        message: pc.cyan('请输入项目名称:'),
        default: opts.defaultProjectName || 'vue-project',
        validate: validateProjectName,
      })
    ).trim()
  }

  const selected = await checkbox({
    message: pc.cyan('选择需要启用的功能特性:'),
    choices: [
      { name: 'TypeScript', value: 'ts', checked: opts.defaultFeatures.ts },
      { name: 'Vue Router', value: 'router', checked: opts.defaultFeatures.router },
      { name: 'Pinia（状态管理）', value: 'pinia', checked: opts.defaultFeatures.pinia },
      { name: 'ESLint + Prettier', value: 'lint', checked: opts.defaultFeatures.lint },
      { name: 'Vitest（单元测试）', value: 'vitest', checked: opts.defaultFeatures.vitest },
    ],
  })

  const features: VueFeatures = {
    ts: selected.includes('ts'),
    router: selected.includes('router'),
    pinia: selected.includes('pinia'),
    lint: selected.includes('lint'),
    vitest: selected.includes('vitest'),
  }

  const packageManager = await select<PackageManager>({
    message: pc.cyan('选择包管理器:'),
    default: opts.defaultPm,
    choices: PACKAGE_MANAGERS.map((value) => ({ name: value, value })),
  })

  const initGit = opts.askGit
    ? await confirm({
        message: pc.cyan('是否初始化 Git 仓库?'),
        default: false,
      })
    : true

  const installDeps = opts.askInstall
    ? await confirm({
        message: pc.cyan('是否立即安装依赖?'),
        default: true,
      })
    : false

  return { projectName, features, packageManager, initGit, installDeps }
}

export async function promptFolderConflict(folderName: string): Promise<FolderConflictAction> {
  return select<FolderConflictAction>({
    message: pc.red(`目录「${folderName}」已存在，如何处理？`),
    choices: [
      { name: '删除重名的文件夹', value: 'delete' },
      { name: '保留并创建带时间戳后缀的新文件夹', value: 'rename' },
      { name: '放弃创建', value: 'cancel' },
    ],
  })
}

export async function promptReplaceUrl(): Promise<string> {
  return (
    await input({
      message: pc.redBright('请输入正确的 GitHub 远程地址:'),
      validate: validateReplaceUrl,
    })
  ).trim()
}

export async function promptConfirmUpdate(cliName: string): Promise<boolean> {
  return confirm({
    message: pc.cyan(`是否要更新 ${pc.yellow(cliName)} 到最新版本?`),
    default: false,
  })
}
