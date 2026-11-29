import { BaseError, formatUnits, parseUnits } from 'viem'

export { aprPercent, perDay, perYear, poolRewardPerSecond, poolShare, shareOf } from './rewards'

const GROUP_SEPARATOR = /(\d)(?=(\d{3})+(?!\d))/g

function groupDigits(digits: string): string {
  return digits.replace(GROUP_SEPARATOR, '$1,')
}

function smallestDisplayable(maxFractionDigits: number): string {
  return `0.${'0'.repeat(Math.max(0, maxFractionDigits - 1))}1`
}

/**
 * Format a wei amount exactly, without going through `Number`.
 *
 * `Number(formatUnits(x))` silently loses precision above 2^53, which is well
 * below a 100M-supply token, so the integer part is grouped as a string and the
 * fraction is truncated instead of rounded.
 */
export function formatAmount(value: bigint | undefined, decimals = 18, maxFractionDigits = 4): string {
  if (value === undefined) return '—'

  const negative = value < 0n
  const absolute = negative ? -value : value
  const exact = formatUnits(absolute, decimals)
  const [whole = '0', fraction = ''] = exact.split('.')
  const sign = negative ? '-' : ''
  const fractionDigits = Math.max(0, maxFractionDigits)

  const kept = fraction.slice(0, fractionDigits).replace(/0+$/, '')
  if (fractionDigits > 0 && absolute !== 0n && whole === '0' && kept === '') {
    return `${sign}<${smallestDisplayable(fractionDigits)}`
  }

  return `${sign}${groupDigits(whole)}${kept ? `.${kept}` : ''}`
}

/** Compact notation for large headline numbers ("12.3M"). */
export function formatCompact(value: bigint | undefined, decimals = 18): string {
  if (value === undefined) return '—'
  return new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 }).format(
    Number(formatUnits(value, decimals)),
  )
}

export function formatPercent(value: number | undefined, digits = 2): string {
  if (value === undefined || !Number.isFinite(value)) return '—'
  return `${new Intl.NumberFormat('en-US', { maximumFractionDigits: digits }).format(value)}%`
}

/**
 * Parse user input into wei, or undefined while the input is not a valid amount.
 *
 * More fraction digits than the token supports is rejected rather than passed to
 * `parseUnits`, which rounds the excess — rounding up would ask the wallet for one
 * wei more than the user typed.
 */
export function parseAmount(input: string, decimals: number): bigint | undefined {
  const trimmed = input.trim().replace(',', '.')
  if (trimmed === '' || trimmed === '.' || !/^\d*\.?\d*$/.test(trimmed)) return undefined

  const fraction = trimmed.split('.')[1] ?? ''
  if (fraction.length > decimals) return undefined

  const normalized = trimmed.startsWith('.') ? `0${trimmed}` : trimmed
  try {
    return parseUnits(normalized, decimals)
  } catch {
    // Trailing separators and values that do not fit in a uint256.
    return undefined
  }
}

export function shortAddress(address: string): string {
  return `${address.slice(0, 6)}…${address.slice(-4)}`
}

const CONTRACT_ERROR_HINTS: ReadonlyArray<[pattern: RegExp, message: string]> = [
  [/InsufficientStake/i, 'You cannot unstake more than you have staked.'],
  [/ZeroAmount/i, 'Enter an amount greater than zero.'],
  [/InvalidPool/i, 'That pool does not exist on this farm.'],
  [/RewardRateTooHigh/i, 'The requested emission rate is above the farm limit.'],
  [/MaxSupplyExceeded/i, 'The 100M SHK supply cap has been reached.'],
  [/ProtectedToken/i, 'Stake and reward tokens cannot be recovered from the farm.'],
  [/DuplicatePoolToken/i, 'That token is already used by another pool.'],
  [/OwnableUnauthorizedAccount/i, 'Only the farm owner can do that.'],
  [/insufficient funds/i, 'Not enough BNB in the connected wallet to pay for gas.'],
]

/**
 * Turn a wallet/RPC error into one sentence a user can act on.
 * Custom errors are matched by name because viem surfaces them as revert data.
 */
export function errorMessage(error: unknown): string {
  const message =
    error instanceof BaseError
      ? [error.shortMessage, error.message].filter(Boolean).join(' ')
      : error instanceof Error
        ? error.message
        : ''

  if (/user rejected|user denied|rejected the request/i.test(message)) return 'Transaction rejected in wallet.'

  for (const [pattern, hint] of CONTRACT_ERROR_HINTS) {
    if (pattern.test(message)) return hint
  }

  if (error instanceof BaseError) return error.shortMessage
  if (error instanceof Error) return error.message
  return 'Something went wrong.'
}
