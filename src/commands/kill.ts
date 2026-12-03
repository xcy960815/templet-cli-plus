import { platform } from 'node:os'
import { execa } from 'execa'
import ora from 'ora'
import pc from 'picocolors'

export interface ProcessInfo {
  processName: string
  pid: string
  user?: string
}

export function validatePort(port: string): number {
  if (!/^\d+$/.test(port)) {
    throw new Error(`无效的端口号: ${port}`)
  }
  const portNum = Number(port)
  if (portNum < 1 || portNum > 65535) {
    throw new Error(`无效的端口号: ${port}`)
  }
  return portNum
}

export function parseUnixLsof(output: string): ProcessInfo[] {
  const lines = output.trim().split('\n')
  const byPid = new Map<string, ProcessInfo>()
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim()
    if (!line) {
      continue
    }
    const parts = line.split(/\s+/)
    const pid = parts[1]
    if (!pid || byPid.has(pid)) {
      continue
    }
    byPid.set(pid, {
      processName: parts[0],
      pid,
      user: parts[2],
    })
  }
  return [...byPid.values()]
}

export function parseWindowsNetstat(output: string, port: string): ProcessInfo[] {
  const byPid = new Map<string, ProcessInfo>()
  for (const line of output.trim().split('\n')) {
    const parts = line.trim().split(/\s+/).filter(Boolean)
    if (parts[0]?.toUpperCase() !== 'TCP') {
      continue
    }
    const localPort = parts[1]?.split(':').pop()
    const foreignPort = parts[2]?.split(':').pop()
    const pid = parts[parts.length - 1]
    if (!pid || !/^\d+$/.test(pid)) {
      continue
    }
    if (localPort !== port && foreignPort !== port) {
      continue
    }
    if (!byPid.has(pid)) {
      byPid.set(pid, { processName: `PID-${pid}`, pid })
    }
  }
  return [...byPid.values()]
}

async function enrichWindowsProcessNames(processes: ProcessInfo[]): Promise<ProcessInfo[]> {
  const out: ProcessInfo[] = []
  for (const proc of processes) {
    const { stdout } = await execa('tasklist', ['/FI', `PID eq ${proc.pid}`, '/FO', 'CSV', '/NH'], {
      reject: false,
    })
    const match = stdout.trim().match(/^"([^"]+)"/)
    out.push({
      ...proc,
      processName: match?.[1] ?? proc.processName,
    })
  }
  return out
}

export async function runKillCommand(port: string): Promise<void> {
  const portNum = validatePort(port)
  const os = platform()
  if (os !== 'darwin' && os !== 'linux' && os !== 'win32') {
    throw new Error(`不支持的操作系统: ${os}`)
  }

  let processes: ProcessInfo[] = []
  if (os === 'win32') {
    const { stdout } = await execa('netstat', ['-ano', '-p', 'TCP'], { reject: false })
    processes = parseWindowsNetstat(stdout, String(portNum))
    processes = await enrichWindowsProcessNames(processes)
  } else {
    const { stdout } = await execa('lsof', ['-i', `:${portNum}`, '-P', '-n'], { reject: false })
    processes = parseUnixLsof(stdout)
  }

  if (processes.length === 0) {
    console.log(pc.yellow(`未找到占用端口 ${portNum} 的进程`))
    return
  }

  for (const proc of processes) {
    console.log(`${proc.processName} (PID: ${proc.pid})${proc.user ? `, ${proc.user}` : ''}`)
  }

  for (const proc of processes) {
    const spinner = ora(`正在终止 ${proc.processName} (PID: ${proc.pid})`).start()
    const result =
      os === 'win32'
        ? await execa('taskkill', ['/F', '/PID', proc.pid], { reject: false })
        : await execa('kill', [proc.pid], { reject: false })
    if (result.exitCode !== 0) {
      spinner.fail('终止失败')
      throw new Error(`终止进程 ${proc.processName} (PID: ${proc.pid}) 失败`)
    }
    spinner.succeed(`已终止 ${proc.processName} (PID: ${proc.pid})`)
  }
}
