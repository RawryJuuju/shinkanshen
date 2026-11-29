import { getAddress, isAddress, type Address } from 'viem'

import deploymentsJson from './deployments.json'

export { mockBep20Abi, shinkanshenFarmAbi, shinkanshenTokenAbi } from './abis'

export type Deployment = {
  token: Address
  farm: Address
}

/** Problems found while reading `deployments.json`; surfaced by the config banner. */
export const deploymentIssues: string[] = []

const deployments: Record<number, Deployment> = {}

const isAddressString = (value: unknown): value is Address => typeof value === 'string' && isAddress(value)

for (const [key, value] of Object.entries(deploymentsJson as Record<string, unknown>)) {
  const chainId = Number(key)
  if (!Number.isSafeInteger(chainId) || chainId <= 0) {
    deploymentIssues.push(`deployments.json: "${key}" is not a positive chain id`)
    continue
  }

  const record = value as { token?: unknown; farm?: unknown } | null
  if (!isAddressString(record?.token) || !isAddressString(record?.farm)) {
    deploymentIssues.push(`deployments.json: chain ${chainId} needs valid "token" and "farm" addresses`)
    continue
  }

  // Normalise to EIP-55 so comparisons against wallet/on-chain values are consistent.
  deployments[chainId] = { token: getAddress(record.token), farm: getAddress(record.farm) }
}

if (deploymentIssues.length > 0) {
  console.warn(`[contracts] ignoring malformed deployments:\n${deploymentIssues.join('\n')}`)
}

export function getDeployment(chainId: number | undefined): Deployment | undefined {
  return chainId === undefined ? undefined : deployments[chainId]
}

/** Chain ids with a deployment, ordered by chain id. */
export const deployedChainIds: number[] = Object.keys(deployments)
  .map(Number)
  .sort((a, b) => a - b)
