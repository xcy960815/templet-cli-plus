import { Command } from 'commander'
import semver from 'semver'
import { runCloneCommand } from '@/commands/clone'
import { runCreateCommand, runInitCommand } from '@/commands/create'
import { runHelpCommand } from '@/commands/help'
import { runKillCommand } from '@/commands/kill'
import { runListCommand } from '@/commands/list'
import { runReplaceCommand } from '@/commands/replace'
import { runUpdateCommand } from '@/commands/update'
import { getCliBinName, readCliPackageJson } from '@/lib/pkg'

export function checkNodeVersion(): void {
  const { engines } = readCliPackageJson()
  const required = engines?.node
  if (!required) {
    return
  }
  const current = process.versions.node
  if (!semver.satisfies(current, required, { includePrerelease: true })) {
    throw new Error(`当前 Node.js 版本为 ${current}，需要 ${required}`)
  }
}

export function createProgram(): Command {
  const pkg = readCliPackageJson()
  const program = new Command()
  program.name(getCliBinName(pkg)).version(pkg.version, '-v, --version').description(pkg.name)

  program
    .command('create <templateName> <projectName>')
    .description('通过指定模板创建项目')
    .option('-p, --proxy <url>', 'Git 代理地址')
    .action(async (templateName: string, projectName: string, opts: { proxy?: string }) => {
      await runCreateCommand(templateName, projectName, { proxy: opts.proxy })
    })

  program
    .command('init')
    .description('交互式选择模板并创建项目')
    .option('-p, --proxy <url>', 'Git 代理地址')
    .action(async (opts: { proxy?: string }) => {
      await runInitCommand({ proxy: opts.proxy })
    })

  program.command('list').description('查看所有模板列表').action(runListCommand)

  program
    .command('clone <url>')
    .description('克隆 Git 仓库')
    .option('-p, --proxy <url>', 'Git 代理地址')
    .action(async (url: string, opts: { proxy?: string }) => {
      await runCloneCommand(url, { proxy: opts.proxy })
    })

  program
    .command('replace <url>')
    .description('批量替换子目录 Git 仓库的 origin 地址')
    .action(async (url: string) => {
      await runReplaceCommand(url)
    })

  program
    .command('kill <port>')
    .description('终止占用指定端口的进程')
    .action(async (port: string) => {
      await runKillCommand(port)
    })

  program.command('update').description('更新 CLI 到最新版本').action(runUpdateCommand)

  program.command('help').description('显示帮助信息').action(runHelpCommand)

  return program
}
