import { Command } from 'commander'
import semver from 'semver'
import { runCloneCommand } from '@/commands/clone'
import { runCreateCommand, type CreateCommandOptions } from '@/commands/create'
import { runHelpCommand } from '@/commands/help'
import { runKillCommand } from '@/commands/kill'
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

type CreateCliOptions = CreateCommandOptions & { store?: boolean }

function withCreateOptions(cmd: Command): Command {
  return cmd
    .option('--ts', '启用 TypeScript')
    .option('--router', '启用 Vue Router')
    .option('--pinia', '启用 Pinia 状态管理')
    .option('--store', '同 --pinia，作为别名')
    .option('--lint', '启用 ESLint + Prettier')
    .option('--vitest', '启用 Vitest 单元测试')
    .option('--all', '启用全部特性')
    .option('--pm <manager>', '指定包管理器: pnpm/npm/yarn/bun')
    .option('--no-install', '跳过依赖安装')
    .option('--git', '初始化 Git 仓库')
    .option('-y, --yes', '跳过交互确认，直接使用参数与默认值')
}

export function createProgram(): Command {
  const pkg = readCliPackageJson()
  const program = new Command()
  program.name(getCliBinName(pkg)).version(pkg.version, '-v, --version').description(pkg.name)

  for (const [name, desc] of [
    ['create', '创建 Vue 3 项目'],
    ['init', '交互式创建 Vue 3 项目'],
  ] as const) {
    withCreateOptions(program.command(`${name} [projectName]`).description(desc)).action(
      async (projectName: string | undefined, opts: CreateCliOptions) => {
        await runCreateCommand(projectName, {
          ts: opts.ts,
          router: opts.router,
          pinia: Boolean(opts.pinia || opts.store),
          lint: opts.lint,
          vitest: opts.vitest,
          all: opts.all,
          pm: opts.pm,
          install: opts.install,
          git: opts.git,
          yes: opts.yes,
        })
      }
    )
  }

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
