/**
 * Single source of truth for the networks the app can talk to.
 *
 * A chain is listed when viem knows it; it is marked as *deployed* when
 * `web/src/contracts/deployments.json` has an entry for it. Deployed networks
 * are listed first so the app opens on a chain that actually has a farm.
 */
import { fallback, http, type Chain, type Transport } from 'viem'
import { bsc, bscTestnet, hardhat } from 'wagmi/chains'

import { deployedChainIds, getDeployment, type Deployment } from '../contracts'
import { env } from './env'

export type ChainEntry = {
  chain: Chain
  /** Farm + token addresses, when the contracts are deployed on this chain. */
  deployment?: Deployment
  /** True for the throwaway local Hardhat chain (31337). */
  isLocal: boolean
}

/** BNB Chain only supports legacy gas; viem derives fees per chain, so no overrides needed. */
const PUBLIC_RPC_URLS: Record<number, readonly string[]> = {
  [bsc.id]: ['https://bsc-dataseed.bnbchain.org', 'https://bsc-rpc.publicnode.com'],
  [bscTestnet.id]: ['https://bsc-testnet-rpc.publicnode.com', 'https://data-seed-prebsc-1-s1.bnbchain.org:8545'],
  [hardhat.id]: ['http://127.0.0.1:8545'],
}

const RPC_OVERRIDES: Record<number, string | undefined> = {
  [bsc.id]: env.bscRpcUrl,
  [bscTestnet.id]: env.bscTestnetRpcUrl,
  [hardhat.id]: 'http://127.0.0.1:8545',
}

// The local chain only exists on a developer machine, so production builds never offer it.
const allChains = [bsc, bscTestnet, ...(import.meta.env.DEV ? [hardhat] : [])] as const

function entryFor(chain: Chain): ChainEntry {
  return {
    chain,
    deployment: getDeployment(chain.id),
    isLocal: chain.id === hardhat.id,
  }
}

/** Deployed networks first, otherwise the declaration order above. */
export const chainEntries: ChainEntry[] = [...allChains]
  .map(entryFor)
  .sort((a, b) => Number(b.deployment !== undefined) - Number(a.deployment !== undefined))

export const chains = chainEntries.map((entry) => entry.chain) as unknown as typeof allChains

export type SupportedChainId = (typeof chains)[number]['id']

/** True when the farm is deployed on `chainId`. */
export function isDeployed(chainId: number): boolean {
  return deployedChainIds.includes(chainId)
}

/**
 * RPC transport for a chain: an explicit `VITE_*_RPC_URL` override first, then
 * the chain's public endpoints as fallbacks so one dead provider cannot take
 * the dashboard down.
 */
export function transportFor(chainId: number): Transport {
  const override = RPC_OVERRIDES[chainId]
  const publicUrls = PUBLIC_RPC_URLS[chainId] ?? []
  const urls = [...new Set([override, ...publicUrls].filter((url): url is string => Boolean(url)))]

  if (urls.length === 0) return http()
  const transports = urls.map((url) => http(url, { batch: true, retryCount: 2 }))
  return transports.length === 1 ? transports[0] : fallback(transports, { rank: false })
}
