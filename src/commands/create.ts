import { existsSync } from 'node:fs'
import { rm } from 'node:fs/promises'
import path from 'node:path'
import { execa } from 'execa'
import pc from 'picocolors'
import {
  detectPackageManager,
  formatRunCommand,
  getInstallArgs,
  validatePackageManager,
  type PackageManager,
} from '@/lib/pm'
import { promptFolderConflict, promptScaffoldOptions, validateProjectName } from '@/lib/prompts'
import { scaffoldVueProject, type VueFeatures } from '@/lib/scaffold'

export interface CreateCommandOptions {
  ts?: boolean
  router?: boolean
  pinia?: boolean
  lint?: boolean
  vitest?: boolean
  all?: boolean
  pm?: string
  install?: boolean
  git?: boolean
  yes?: boolean
}

export function formatTimestampSuffix(projectName: string, now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  const date = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`
  const time = `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`
  return `${projectName}-${date}-${time}`
}

export async function runCreateCommand(
  projectName?: string,
  options: CreateCommandOptions = {}
): Promise<void> {
  if (projectName !== undefined) {
    const nameResult = validateProjectName(projectName)
    if (nameResult !== true) {
      throw new Error(nameResult)
    }
  }

  const validatedPm: PackageManager = options.pm
    ? validatePackageManager(options.pm)
    : detectPackageManager()

  const enableAll = Boolean(options.all)
  const defaultFeatures: VueFeatures = {
    ts: enableAll || Boolean(options.ts),
    router: enableAll || Boolean(options.router),
    pinia: enableAll || Boolean(options.pinia),
    lint: enableAll || Boolean(options.lint),
    vitest: enableAll || Boolean(options.vitest),
  }

  let targetName: string
  let features: VueFeatures
  let packageManager: PackageManager
  let initGit: boolean
  let installDeps: boolean

  if (options.yes) {
    targetName = projectName?.trim() || 'vue-project'
    features = defaultFeatures
    packageManager = validatedPm
    initGit = Boolean(options.git)
    installDeps = options.install !== false
  } else {
    const prompted = await promptScaffoldOptions({
      defaultProjectName: projectName?.trim(),
      needProjectName: !projectName,
      defaultFeatures,
      defaultPm: validatedPm,
      askGit: options.git === undefined,
      askInstall: options.install === undefined,
    })
    targetName = prompted.projectName
    features = prompted.features
    packageManager = prompted.packageManager
    initGit = options.git !== undefined ? Boolean(options.git) : prompted.initGit
    installDeps = options.install === false ? false : prompted.installDeps
  }

  const initialDir = path.resolve(process.cwd(), targetName)
  if (existsSync(initialDir)) {
    if (options.yes) {
      throw new Error(`目录 "${targetName}" 已存在`)
    }
    const action = await promptFolderConflict(targetName)
    if (action === 'delete') {
      await rm(initialDir, { recursive: true, force: true })
    } else if (action === 'rename') {
      targetName = formatTimestampSuffix(targetName)
    } else {
      console.log(pc.yellow('已取消创建'))
      return
    }
  }

  const resolvedDir = path.resolve(process.cwd(), targetName)
  scaffoldVueProject({
    projectName: targetName,
    targetDir: resolvedDir,
    features,
    packageManager,
  })

  if (initGit) {
    try {
      await execa('git', ['init'], { cwd: resolvedDir, stdio: 'pipe' })
    } catch {
      console.log(pc.yellow('Git 初始化失败，可稍后手动执行 git init'))
    }
  }

  if (installDeps) {
    try {
      await execa(packageManager, getInstallArgs(packageManager), {
        cwd: resolvedDir,
        stdio: 'inherit',
      })
    } catch {
      console.error(pc.red(`安装依赖失败，请手动进入目录执行安装命令`))
    }
  }

  console.log(pc.green(`  cd ${targetName}`))
  if (!installDeps) {
    console.log(pc.cyan(`  ${packageManager} ${getInstallArgs(packageManager).join(' ')}`))
  }
  console.log(pc.cyan(`  ${formatRunCommand(packageManager, 'dev')}`))
  if (features.ts) {
    console.log(pc.cyan(`  ${formatRunCommand(packageManager, 'typecheck')}`))
  }
  if (features.lint) {
    console.log(pc.cyan(`  ${formatRunCommand(packageManager, 'lint')}`))
  }
  if (features.vitest) {
    console.log(pc.cyan(`  ${formatRunCommand(packageManager, 'test:unit')}`))
  }
}
