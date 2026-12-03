import { confirm, input, select } from '@inquirer/prompts'
import os from 'node:os'
import pc from 'picocolors'
import semver from 'semver'

export interface ProjectAnswers {
  templateName?: string
  projectName: string
  version: string
  description: string
  author: string
}

export type FolderConflictAction = 'delete' | 'rename' | 'cancel'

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

export function validateVersion(inputValue: string): true | string {
  const trimmed = inputValue.trim()
  if (!trimmed) {
    return '版本号不能为空'
  }
  if (semver.valid(trimmed) === null) {
    return '请输入有效的语义化版本号（例如：1.0.0）'
  }
  return true
}

export function validateAuthor(inputValue: string): true | string {
  const trimmed = inputValue.trim()
  if (!trimmed) {
    return '作者名称不能为空'
  }
  if (trimmed.length > 50) {
    return '作者名称不能超过 50 个字符'
  }
  if (!/^[\u4e00-\u9fa5a-zA-Z0-9_\s-]+$/.test(trimmed)) {
    return '作者名称只能包含中文、英文、数字、下划线、空格和连字符'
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

function defaultAuthor(): string {
  try {
    return os.userInfo().username || 'anonymous'
  } catch {
    return 'anonymous'
  }
}

export async function promptProjectInfo(options: {
  templates?: string[]
  defaultProjectName?: string
}): Promise<ProjectAnswers> {
  let templateName: string | undefined
  if (options.templates) {
    if (options.templates.length === 0) {
      throw new Error('未找到可用的模板列表')
    }
    templateName = await select({
      message: pc.cyan('请选择模版版本:'),
      choices: options.templates.map((name) => ({ name, value: name })),
    })
  }

  const projectName = await input({
    message: pc.cyan('请输入项目名称:'),
    default: options.defaultProjectName || 'project',
    validate: validateProjectName,
  })

  const version = await input({
    message: pc.cyan('请输入项目版本号:'),
    default: '1.0.0',
    validate: validateVersion,
  })

  const description = await input({
    message: pc.cyan('请输入项目描述:'),
  })

  const author = await input({
    message: pc.cyan('请输入项目作者名称:'),
    default: defaultAuthor(),
    validate: validateAuthor,
  })

  return {
    ...(templateName !== undefined ? { templateName } : {}),
    projectName: projectName.trim(),
    version: version.trim(),
    description,
    author: author.trim(),
  }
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
