import { describe, expect, it } from 'vitest'
import { createProgram } from '@/program'
import { readCliPackageJson } from '@/lib/pkg'

describe('createProgram', () => {
  it('registers all CLI commands and version option', () => {
    const program = createProgram()
    const pkg = readCliPackageJson()
    const commandNames = program.commands.map((command) => command.name()).sort()

    expect(commandNames).toEqual(
      ['clone', 'create', 'help', 'init', 'kill', 'list', 'replace', 'update'].sort()
    )
    expect(program.version()).toBe(pkg.version)
    expect(program.name()).toBe('temp')
  })
})
