import { getCliBinName } from '@/lib/pkg'
import { printKeyValueTable } from '@/lib/table'

export function runHelpCommand(): void {
  const cli = getCliBinName()
  printKeyValueTable(
    {
      [`${cli} init [projectName]`]:
        '交互式创建 Vue 3 项目（支持勾选 TS / Router / Pinia / ESLint / Vitest）',
      [`${cli} create [projectName]`]: '创建 Vue 3 项目（支持命令行参数直出）',
      [`${cli} clone <url>`]: '克隆 Git 仓库',
      [`${cli} replace <url>`]: '批量替换子目录 Git 仓库的 origin 地址',
      [`${cli} kill <port>`]: '终止占用指定端口的进程',
      [`${cli} update`]: '更新 CLI 到最新版本',
      [`${cli} help`]: '显示帮助信息',
    },
    ['指令', '说明']
  )
}
