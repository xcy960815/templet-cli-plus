import { execa } from 'execa'
import ora from 'ora'
import pc from 'picocolors'
import semver from 'semver'
import { NPM_REGISTRY, REQUEST_TIMEOUT_MS } from '@/lib/constants'
import { readCliPackageJson } from '@/lib/pkg'
import { promptConfirmUpdate } from '@/lib/prompts'

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

export async function fetchLatestVersion(pkgName: string): Promise<string> {
  const res = await fetch(`${NPM_REGISTRY}/${encodeURIComponent(pkgName)}`, {
    headers: { accept: 'application/vnd.npm.install-v1+json' },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  })
  if (!res.ok) {
    throw new Error(`查询 ${pkgName} 最新版本失败: HTTP ${res.status}`)
  }
  const body: unknown = await res.json()
  if (!isRecord(body)) {
    throw new Error(`查询 ${pkgName} 最新版本失败: 响应格式无效`)
  }
  const distTags = Reflect.get(body, 'dist-tags')
  if (!isRecord(distTags)) {
    throw new Error(`查询 ${pkgName} 最新版本失败: 缺少 dist-tags`)
  }
  const latest = Reflect.get(distTags, 'latest')
  if (typeof latest !== 'string' || !latest) {
    throw new Error(`查询 ${pkgName} 最新版本失败: 缺少 latest 标签`)
  }
  return latest
}

export async function runUpdateCommand(): Promise<void> {
  const pkg = readCliPackageJson()
  const spinner = ora('正在查询最新版本').start()
  let latest: string
  try {
    latest = await fetchLatestVersion(pkg.name)
    spinner.stop()
  } catch (error) {
    spinner.fail('查询失败')
    throw error
  }

  if (!semver.lt(pkg.version, latest)) {
    console.log(pc.green('当前已是最新版本'))
    return
  }

  console.log(`当前版本: ${pkg.version}`)
  console.log(`最新版本: ${latest}`)
  const confirmed = await promptConfirmUpdate(pkg.name)
  if (!confirmed) {
    return
  }

  const installSpinner = ora('正在更新').start()
  try {
    await execa('npm', ['install', '-g', `${pkg.name}@${latest}`, '--registry', NPM_REGISTRY], {
      stdio: 'pipe',
    })
    installSpinner.succeed('更新完成')
  } catch {
    installSpinner.fail('更新失败')
    throw new Error('全局安装失败，请手动执行 npm install -g')
  }
}
