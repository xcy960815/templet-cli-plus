import { execa } from 'execa'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { parseUnixLsof, parseWindowsNetstat, runKillCommand, validatePort } from '@/commands/kill'

vi.mock('execa', () => ({
  execa: vi.fn(),
}))

vi.mock('node:os', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:os')>()
  return {
    ...actual,
    platform: vi.fn(),
  }
})

import { platform } from 'node:os'

describe('validatePort', () => {
  it('accepts valid port numbers', () => {
    expect(validatePort('8080')).toBe(8080)
    expect(validatePort('1')).toBe(1)
    expect(validatePort('65535')).toBe(65535)
  })

  it('rejects out-of-range and non-numeric ports', () => {
    expect(() => validatePort('0')).toThrow('无效的端口号: 0')
    expect(() => validatePort('65536')).toThrow('无效的端口号: 65536')
    expect(() => validatePort('abc')).toThrow('无效的端口号: abc')
    expect(() => validatePort('80;rm -rf')).toThrow('无效的端口号: 80;rm -rf')
  })
})

describe('parseUnixLsof', () => {
  it('parses multiple lines, skips header, and deduplicates by PID', () => {
    const output = `COMMAND   PID USER   FD   TYPE DEVICE SIZE/OFF NODE NAME
node    1001 alice   23u  IPv4 0x0      0t0  TCP *:8080 (LISTEN)
node    1001 alice   24u  IPv4 0x0      0t0  TCP *:8080 (LISTEN)
python  2002 bob     3u  IPv4 0x0      0t0  TCP *:8080 (LISTEN)
`
    const processes = parseUnixLsof(output)
    expect(processes).toHaveLength(2)
    expect(processes[0]).toEqual({ processName: 'node', pid: '1001', user: 'alice' })
    expect(processes[1]).toEqual({ processName: 'python', pid: '2002', user: 'bob' })
  })

  it('returns empty array for empty output', () => {
    expect(parseUnixLsof('')).toEqual([])
    expect(parseUnixLsof('COMMAND PID USER')).toEqual([])
  })
})

describe('parseWindowsNetstat', () => {
  it('matches IPv4 local and remote ports and deduplicates PIDs', () => {
    const output = `
  TCP    0.0.0.0:8080           0.0.0.0:0              LISTENING       4242
  TCP    127.0.0.1:8080         127.0.0.1:54321        ESTABLISHED     4242
  TCP    0.0.0.0:3000           0.0.0.0:0              LISTENING       9999
`
    const processes = parseWindowsNetstat(output, '8080')
    expect(processes).toHaveLength(1)
    expect(processes[0]).toEqual({ processName: 'PID-4242', pid: '4242' })
  })

  it('matches IPv6 listeners on [::]:port', () => {
    const output = `
  TCP    [::]:8080              [::]:0                 LISTENING       5151
`
    const processes = parseWindowsNetstat(output, '8080')
    expect(processes).toEqual([{ processName: 'PID-5151', pid: '5151' }])
  })
})

describe('runKillCommand', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.clearAllMocks()
  })

  it('returns without calling kill when no process uses the port', async () => {
    vi.mocked(platform).mockReturnValue('darwin')
    const execaMock = vi.mocked(execa)
    execaMock.mockResolvedValueOnce({
      stdout: 'COMMAND PID USER',
      exitCode: 0,
    } as Awaited<ReturnType<typeof execa>>)

    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => undefined)
    await runKillCommand('8080')

    expect(execaMock).toHaveBeenCalledTimes(1)
    expect(execaMock).toHaveBeenCalledWith('lsof', ['-i', ':8080', '-P', '-n'], { reject: false })
    expect(execaMock).not.toHaveBeenCalledWith('kill', expect.anything(), expect.anything())
    logSpy.mockRestore()
  })

  it('calls lsof and kill with expected arguments when processes are found', async () => {
    vi.mocked(platform).mockReturnValue('darwin')
    const execaMock = vi.mocked(execa)
    execaMock.mockResolvedValueOnce({
      stdout: 'COMMAND PID USER\nnode 4242 alice',
      exitCode: 0,
    } as Awaited<ReturnType<typeof execa>>)
    execaMock.mockResolvedValueOnce({
      exitCode: 0,
    } as Awaited<ReturnType<typeof execa>>)

    vi.spyOn(console, 'log').mockImplementation(() => undefined)

    await runKillCommand('8080')

    expect(execaMock).toHaveBeenNthCalledWith(1, 'lsof', ['-i', ':8080', '-P', '-n'], {
      reject: false,
    })
    expect(execaMock).toHaveBeenNthCalledWith(2, 'kill', ['4242'], { reject: false })
    const killCall = execaMock.mock.calls[1] as unknown as
      | [string, string[], { reject: false }]
      | undefined
    expect(killCall?.[2]).toBeDefined()
    expect(killCall?.[2]).not.toHaveProperty('shell', true)
  })

  it('throws when kill exits with non-zero code', async () => {
    vi.mocked(platform).mockReturnValue('darwin')
    const execaMock = vi.mocked(execa)
    execaMock.mockResolvedValueOnce({
      stdout: 'COMMAND PID USER\nnode 7777 alice',
      exitCode: 0,
    } as Awaited<ReturnType<typeof execa>>)
    execaMock.mockResolvedValueOnce({
      exitCode: 1,
    } as Awaited<ReturnType<typeof execa>>)

    vi.spyOn(console, 'log').mockImplementation(() => undefined)

    await expect(runKillCommand('8080')).rejects.toThrow('终止进程 node (PID: 7777) 失败')
  })
})
