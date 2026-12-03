import { NPM_REGISTRY } from './constants'

export type PackageManager = 'pnpm' | 'npm' | 'yarn' | 'bun'

export const PACKAGE_MANAGERS: readonly PackageManager[] = ['pnpm', 'npm', 'yarn', 'bun']

export function detectPackageManager(
  userAgent = process.env.npm_config_user_agent ?? ''
): PackageManager {
  const token = userAgent.split(' ')[0]?.split('/')[0]
  for (const pm of PACKAGE_MANAGERS) {
    if (pm === token) {
      return pm
    }
  }
  return 'pnpm'
}

export function validatePackageManager(input: string): PackageManager {
  for (const pm of PACKAGE_MANAGERS) {
    if (pm === input) {
      return pm
    }
  }
  throw new Error(`不支持的包管理器: ${input}（可选: ${PACKAGE_MANAGERS.join(', ')}）`)
}

export function getInstallArgs(pm: PackageManager): string[] {
  if (pm === 'bun') {
    return ['install']
  }
  return ['install', '--registry', NPM_REGISTRY]
}

export function formatRunCommand(pm: PackageManager, script: string): string {
  return pm === 'npm' || pm === 'bun' ? `${pm} run ${script}` : `${pm} ${script}`
}
