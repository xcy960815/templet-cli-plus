import Table from 'cli-table3'

export function renderKeyValueTable(
  rows: Record<string, string>,
  headers: [string, string]
): string {
  const table = new Table({ head: headers })
  for (const [key, value] of Object.entries(rows)) {
    table.push([key, value])
  }
  return table.toString()
}

export function printKeyValueTable(rows: Record<string, string>, headers: [string, string]): void {
  console.log(renderKeyValueTable(rows, headers))
}
