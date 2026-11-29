/**
 * Typed access to the Vite environment.
 *
 * `parseEnv` is pure so it can be unit tested; the module parses it once at
 * import time. Invalid values are collected as issues instead of thrown, so a
 * typo in a deployment's environment falls back to the chain's public RPC with
 * a visible warning rather than a blank page.
 */

export type EnvIssue = {
  variable: string
  message: string
  value: string
}

export type AppEnv = {
  /** BNB Smart Chain (chain 56) RPC override. */
  bscRpcUrl?: string
  /** BNB Smart Chain testnet (chain 97) RPC override. */
  bscTestnetRpcUrl?: string
  appName: string
  appVersion: string
  isDev: boolean
}

export type ParsedEnv = {
  env: AppEnv
  issues: EnvIssue[]
}

type EnvSource = Record<string, string | boolean | undefined>

const HTTP_URL = /^https?:\/\/\S+$/i

export function parseEnv(source: EnvSource, isDev = false): ParsedEnv {
  const issues: EnvIssue[] = []

  const readUrl = (variable: string): string | undefined => {
    const raw = source[variable]
    if (typeof raw !== 'string' || raw.trim() === '') return undefined
    const value = raw.trim()

    if (!HTTP_URL.test(value)) {
      issues.push({ variable, message: 'must be an absolute http(s) URL; ignoring it', value })
      return undefined
    }
    try {
      new URL(value)
    } catch {
      issues.push({ variable, message: 'is not a parseable URL; ignoring it', value })
      return undefined
    }
    return value
  }

  const version = source.VITE_APP_VERSION

  return {
    env: {
      bscRpcUrl: readUrl('VITE_BSC_RPC_URL'),
      bscTestnetRpcUrl: readUrl('VITE_BSC_TESTNET_RPC_URL'),
      appName: 'Shinkanshen',
      appVersion: typeof version === 'string' && version.trim() !== '' ? version.trim() : 'dev',
      isDev,
    },
    issues,
  }
}

const parsed = parseEnv(import.meta.env as EnvSource, Boolean(import.meta.env.DEV))

export const env = parsed.env
/** Configuration problems worth surfacing in the UI and the browser console. */
export const envIssues = parsed.issues
