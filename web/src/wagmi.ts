import { bsc, bscTestnet, hardhat } from 'wagmi/chains'
import { createConfig } from 'wagmi'
import { injected } from 'wagmi/connectors'

import { chains, transportFor } from './config/chains'

export { chains }
export type { SupportedChainId } from './config/chains'

/**
 * One wagmi config for every supported network.
 *
 * - `transports` goes through `config/chains.ts`, which layers a `VITE_*_RPC_URL`
 *   override in front of the public endpoints with `fallback`.
 * - `batch.multicall` folds the dashboard's parallel reads into fewer RPC calls.
 * - `pollingInterval` is 4 s: BSC produces ~3 s blocks, so rewards look live
 *   without hammering the RPC.
 */
export const config = createConfig({
  chains,
  connectors: [injected()],
  transports: {
    [bsc.id]: transportFor(bsc.id),
    [bscTestnet.id]: transportFor(bscTestnet.id),
    [hardhat.id]: transportFor(hardhat.id),
  },
  batch: { multicall: true },
  pollingInterval: 4_000,
  ssr: false,
})

declare module 'wagmi' {
  interface Register {
    config: typeof config
  }
}
