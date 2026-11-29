import { describe, expect, it } from 'vitest'

import { aprPercent, perDay, perYear, poolRewardPerSecond, poolShare, shareOf } from './rewards'

const ETHER = 10n ** 18n

describe('perDay / perYear', () => {
  it('scales a per-second rate', () => {
    expect(perDay(1n)).toBe(86_400n)
    expect(perYear(1n)).toBe(31_536_000n)
    expect(perDay(ETHER)).toBe(86_400n * ETHER)
  })
})

describe('poolRewardPerSecond', () => {
  it('splits emissions by allocation points', () => {
    expect(poolRewardPerSecond(1_000n, 100n, 400n)).toBe(250n)
    expect(poolRewardPerSecond(1_000n, 300n, 400n)).toBe(750n)
  })

  it('returns zero while the farm has no allocation', () => {
    expect(poolRewardPerSecond(1_000n, 100n, 0n)).toBe(0n)
    expect(poolRewardPerSecond(1_000n, 0n, 400n)).toBe(0n)
  })
})

describe('poolShare', () => {
  it('reports a pool share of emissions in percent', () => {
    expect(poolShare(100n, 400n)).toBe(25)
    expect(poolShare(300n, 400n)).toBe(75)
    expect(poolShare(1n, 3n)).toBeCloseTo(33.3333, 4)
  })

  it('is zero for an empty farm', () => {
    expect(poolShare(0n, 0n)).toBe(0)
  })
})

describe('shareOf', () => {
  it('reports a position as a percentage of the pool', () => {
    expect(shareOf(50n, 200n)).toBe(25)
    expect(shareOf(1n, 8n)).toBe(12.5)
  })

  it('is undefined without a position or a pool', () => {
    expect(shareOf(undefined, 200n)).toBeUndefined()
    expect(shareOf(1n, 0n)).toBeUndefined()
  })
})

describe('aprPercent', () => {
  it('annualises a reward rate against the staked amount', () => {
    // 1 SHK/s on 1,000 SHK staked is 31,536,000 SHK per year: 315,360 %.
    expect(aprPercent(ETHER, 1_000n * ETHER)).toBeCloseTo(3_153_600, 0)
  })

  it('is undefined for an empty pool', () => {
    expect(aprPercent(ETHER, 0n)).toBeUndefined()
  })
})
