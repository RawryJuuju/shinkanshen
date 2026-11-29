/**
 * Farm reward maths, kept away from presentation.
 *
 * All inputs are on-chain integers (wei). Percentages leave this module as
 * plain numbers because the UI formats them; nothing here rounds the raw
 * bigint amounts that are used for balances.
 */

export const SECONDS_PER_DAY = 86_400n
export const SECONDS_PER_YEAR = 31_536_000n

/** Emissions for one pool over a day, pro rata to its allocation points. */
export function perDay(perSecond: bigint): bigint {
  return perSecond * SECONDS_PER_DAY
}

export function perYear(perSecond: bigint): bigint {
  return perSecond * SECONDS_PER_YEAR
}

/** SHK per second routed to a pool, or 0 while the farm has no allocation. */
export function poolRewardPerSecond(rewardPerSecond: bigint, allocPoint: bigint, totalAllocPoint: bigint): bigint {
  return totalAllocPoint === 0n ? 0n : (rewardPerSecond * allocPoint) / totalAllocPoint
}

/** A value as a percentage of a total, with 4 decimal places of precision. */
function percentOf(part: bigint, total: bigint): number {
  return Number((part * 1_000_000n) / total) / 10_000
}

/** A pool's share of total emissions, in percent. */
export function poolShare(allocPoint: bigint, totalAllocPoint: bigint): number {
  return totalAllocPoint === 0n ? 0 : percentOf(allocPoint, totalAllocPoint)
}

/** `amount` as a percentage of `total`, or undefined when the total is empty. */
export function shareOf(amount: bigint | undefined, total: bigint): number | undefined {
  if (amount === undefined || total === 0n) return undefined
  return percentOf(amount, total)
}

/**
 * APR in percent, assuming one SHK is worth one staked token. Only meaningful
 * when the stake and the reward are the same asset, so callers must not show it
 * for LP pools.
 */
export function aprPercent(poolRewardPerSec: bigint, totalStaked: bigint): number | undefined {
  if (totalStaked === 0n) return undefined
  return Number((poolRewardPerSec * SECONDS_PER_YEAR * 10_000n) / totalStaked) / 100
}
