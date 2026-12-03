import { getTemplateList } from '@/lib/templates'
import { printKeyValueTable } from '@/lib/table'

export async function runListCommand(): Promise<void> {
  const templateList = await getTemplateList()
  const rows = Object.fromEntries(
    Object.entries(templateList).map(([name, item]) => [name, item.desc])
  )
  printKeyValueTable(rows, ['模板名称', '模板描述'])
}
