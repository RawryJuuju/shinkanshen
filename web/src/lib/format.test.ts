import { describe, expect, it } from 'vitest'

import { errorMessage, formatAmount, formatCompact, formatPercent, parseAmount, shortAddress } from './format'

const ETHER = 10n ** 18n
const SUPPLY = 100_000_000n * ETHER

describe('formatAmount', () => {
  it('formats whole and fractional amounts with grouping', () => {
    expect(formatAmount(ETHER)).toBe('1')
    expect(formatAmount(1_234_567_890_000_000_000_000n)).toBe('1,234.5678')
    expect(formatAmount(1_500_000n, 6)).toBe('1.5')
    expect(formatAmount(0n)).toBe('0')
  })

  it('truncates instead of rounding, so it never overstates a balance', () => {
    expect(formatAmount(1_999_990_000_000_000_000n)).toBe('1.9999')
    expect(formatAmount(ETHER + 999_999n)).toBe('1')
  })

  it('keeps precision above the Number safe integer range', () => {
    expect(formatAmount(SUPPLY + 1n)).toBe('100,000,000')
    expect(formatAmount(123_456_789_012_345_678_901_234_567_890n)).toBe('123,456,789,012.3456')
  })

  it('marks dust as below the smallest displayed fraction', () => {
    expect(formatAmount(1n)).toBe('<0.0001')
    expect(formatAmount(100_000_000_000_000n)).toBe('0.0001')
  })

  it('handles negatives, zero fraction digits and missing values', () => {
    expect(formatAmount(-ETHER)).toBe('-1')
    expect(formatAmount(1_234_000_000_000_000_000_000n, 18, 0)).toBe('1,234')
    expect(formatAmount(undefined)).toBe('—')
  })
})

describe('formatCompact', () => {
  it('compacts large supplies', () => {
    expect(formatCompact(SUPPLY)).toBe('100M')
    expect(formatCompact(0n)).toBe('0')
    expect(formatCompact(undefined)).toBe('—')
  })
})

describe('formatPercent', () => {
  it('rounds to the requested digits and rejects non-finite input', () => {
    expect(formatPercent(12.3456)).toBe('12.35%')
    expect(formatPercent(50, 0)).toBe('50%')
    expect(formatPercent(undefined)).toBe('—')
    expect(formatPercent(Number.POSITIVE_INFINITY)).toBe('—')
  })
})

describe('parseAmount', () => {
  it('parses decimal input into wei', () => {
    expect(parseAmount('1.5', 18)).toBe(1_500_000_000_000_000_000n)
    expect(parseAmount(' 2 ', 6)).toBe(2_000_000n)
    expect(parseAmount('1,5', 18)).toBe(1_500_000_000_000_000_000n)
    expect(parseAmount('.5', 18)).toBe(500_000_000_000_000_000n)
  })

  it('rejects partial, negative or over-precise input', () => {
    expect(parseAmount('', 18)).toBeUndefined()
    expect(parseAmount('.', 18)).toBeUndefined()
    expect(parseAmount('abc', 18)).toBeUndefined()
    expect(parseAmount('-1', 18)).toBeUndefined()
    // 19 decimals: parseUnits would round this instead of rejecting it.
    expect(parseAmount('1.1234567890123456789', 18)).toBeUndefined()
  })

  it('tolerates a trailing separator while the user is still typing', () => {
    expect(parseAmount('1.', 18)).toBe(1_000_000_000_000_000_000n)
  })
})

describe('shortAddress', () => {
  it('keeps the head and tail', () => {
    expect(shortAddress('0x1234567890abcdef1234567890abcdef12345678')).toBe('0x1234…5678')
  })
})

describe('errorMessage', () => {
  it('translates wallet rejections', () => {
    expect(errorMessage(new Error('User rejected the request.'))).toBe('Transaction rejected in wallet.')
  })

  it('maps known contract errors to actionable copy', () => {
    expect(errorMessage(new Error('execution reverted: InsufficientStake(1, 0)'))).toBe(
      'You cannot unstake more than you have staked.',
    )
    expect(errorMessage(new Error('custom error MaxSupplyExceeded(1, 0)'))).toBe('The 100M SHK supply cap has been reached.')
  })

  it('falls back to the original message', () => {
    expect(errorMessage(new Error('boom'))).toBe('boom')
    expect(errorMessage('not an error')).toBe('Something went wrong.')
  })
})
