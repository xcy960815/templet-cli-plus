import pc from 'picocolors'
import { checkNodeVersion, createProgram } from '@/program'

checkNodeVersion()

try {
  await createProgram().parseAsync(process.argv)
} catch (err: unknown) {
  if (err instanceof Error && err.name === 'ExitPromptError') {
    process.exit(0)
  }
  console.error(pc.red(err instanceof Error ? err.message : String(err)))
  process.exit(1)
}
