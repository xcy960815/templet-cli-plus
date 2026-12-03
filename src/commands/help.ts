import { getCliBinName } from '@/lib/pkg'
import { printKeyValueTable } from '@/lib/table'

export function runHelpCommand(): void {
  const cli = getCliBinName()
  printKeyValueTable(
    {
      [`${cli} list`]: '查看所有模板列表',
      [`${cli} init`]: '交互式选择模板并创建项目',
      [`${cli} create <templateName> <projectName>`]: '通过指定模板创建项目',
      [`${cli} clone <url>`]: '克隆 Git 仓库',
      [`${cli} replace <url>`]: '批量替换子目录 Git 仓库的 origin 地址',
      [`${cli} kill <port>`]: '终止占用指定端口的进程',
      [`${cli} update`]: '更新 CLI 到最新版本',
      [`${cli} help`]: '显示帮助信息',
    },
    ['指令', '说明']
  )
}
