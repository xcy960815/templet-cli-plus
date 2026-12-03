import { existsSync } from 'node:fs'
import { readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { execa } from 'execa'
import pc from 'picocolors'
import { NPM_REGISTRY } from '@/lib/constants'
import { cloneRepo } from '@/lib/git'
import { promptFolderConflict, promptProjectInfo, type ProjectAnswers } from '@/lib/prompts'
import { getTemplateList, type TemplateItem, type TemplateMap } from '@/lib/templates'
import { printKeyValueTable } from '@/lib/table'

function isPkgObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

export function formatTimestampSuffix(projectName: string, now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  const date = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`
  const time = `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`
  return `${projectName}-${date}-${time}`
}

export async function updateTargetPackageJson(
  projectDir: string,
  answers: ProjectAnswers
): Promise<void> {
  const pkgPath = path.join(projectDir, 'package.json')
  let raw: string
  try {
    raw = await readFile(pkgPath, 'utf8')
  } catch {
    return
  }
  const parsed: unknown = JSON.parse(raw)
  if (!isPkgObject(parsed)) {
    return
  }
  delete parsed.homepage
  delete parsed.bugs
  parsed.name = answers.projectName
  parsed.version = answers.version
  parsed.description = answers.description
  parsed.author = answers.author
  await writeFile(pkgPath, `${JSON.stringify(parsed, null, 2)}\n`)
}

function printTemplateTable(templateList: TemplateMap): void {
  const rows = Object.fromEntries(
    Object.entries(templateList).map(([name, item]) => [name, item.desc])
  )
  printKeyValueTable(rows, ['模板名称', '模板描述'])
}

function requireTemplate(templateName: string, templateList: TemplateMap): TemplateItem {
  const template = templateList[templateName]
  if (!template) {
    printTemplateTable(templateList)
    throw new Error(`模板 "${templateName}" 不存在`)
  }
  return template
}

async function scaffoldProject(
  template: TemplateItem,
  answers: ProjectAnswers,
  proxy?: string
): Promise<void> {
  let targetName = answers.projectName
  const targetDir = path.resolve(process.cwd(), targetName)
  if (existsSync(targetDir)) {
    const action = await promptFolderConflict(targetName)
    if (action === 'delete') {
      await rm(targetDir, { recursive: true, force: true })
    } else if (action === 'rename') {
      targetName = formatTimestampSuffix(targetName)
    } else {
      console.log(pc.yellow('已取消创建'))
      return
    }
  }

  const resolvedDir = path.resolve(process.cwd(), targetName)
  const [repoUrl, branch] = template.downloadUrl.split('#')
  await cloneRepo(repoUrl, targetName, { proxy, shallow: true, branch: branch || undefined })
  await rm(path.join(resolvedDir, '.git'), { recursive: true, force: true })
  await updateTargetPackageJson(resolvedDir, { ...answers, projectName: targetName })

  try {
    await execa('npm', ['install', '--registry', NPM_REGISTRY], {
      cwd: resolvedDir,
      stdio: 'inherit',
    })
  } catch {
    console.error(pc.red('安装依赖失败，请手动进入目录执行 npm install'))
  }
  console.log(`cd ${targetName}`)
  console.log('npm run dev')
}

export async function runInitCommand(options?: { proxy?: string }): Promise<void> {
  const templateList = await getTemplateList()
  const answers = await promptProjectInfo({ templates: Object.keys(templateList) })
  const template = requireTemplate(answers.templateName!, templateList)
  await scaffoldProject(template, answers, options?.proxy)
}

export async function runCreateCommand(
  templateName: string,
  projectName: string,
  options?: { proxy?: string }
): Promise<void> {
  const templateList = await getTemplateList()
  const template = requireTemplate(templateName, templateList)
  const answers = await promptProjectInfo({ defaultProjectName: projectName })
  await scaffoldProject(template, answers, options?.proxy)
}
