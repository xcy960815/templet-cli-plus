import type { Command } from 'commander'
import { describe, expect, it } from 'vitest'
import { createProgram } from '@/program'
import { readCliPackageJson } from '@/lib/pkg'

const EXPECTED_COMMANDS = ['clone', 'create', 'help', 'init', 'kill', 'replace', 'update']

const CREATE_INIT_OPTIONS = [
  '--ts',
  '--router',
  '--pinia',
  '--lint',
  '--vitest',
  '--all',
  '--pm',
  '--git',
  '--yes',
] as const

function longOptions(command: Command): string[] {
  return command.options
    .map((option) => option.long)
    .filter((long): long is string => typeof long === 'string')
}

describe('createProgram', () => {
  it('registers all CLI commands and version option', () => {
    const program = createProgram()
    const pkg = readCliPackageJson()
    const commandNames = program.commands.map((command) => command.name()).sort()

    expect(commandNames).toEqual([...EXPECTED_COMMANDS].sort())
    expect(program.version()).toBe(pkg.version)
    expect(program.name()).toBe('temp')
  })

  it('mounts scaffold options on create and init commands', () => {
    const program = createProgram()

    for (const name of ['create', 'init'] as const) {
      const command = program.commands.find((cmd) => cmd.name() === name)
      expect(command).toBeDefined()
      const flags = longOptions(command as Command)
      for (const option of CREATE_INIT_OPTIONS) {
        expect(flags).toContain(option)
      }
    }
  })
})
