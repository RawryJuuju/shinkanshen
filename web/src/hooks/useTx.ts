import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { useConnection, useWaitForTransactionReceipt, useWriteContract } from 'wagmi'

export type TxStatus = 'idle' | 'signing' | 'confirming' | 'confirmed' | 'error'

/**
 * Wraps write + receipt tracking and refreshes every on-chain read once a tx
 * lands. Pending state is cleared when the wallet or network changes, so a
 * confirmation from another account can never be shown against the new one.
 */
export function useTx() {
  const queryClient = useQueryClient()
  const { address, chainId } = useConnection()
  const write = useWriteContract()
  const receipt = useWaitForTransactionReceipt({ hash: write.data })

  const reset = write.reset
  useEffect(() => {
    reset()
  }, [reset, address, chainId])

  useEffect(() => {
    if (receipt.isSuccess) void queryClient.invalidateQueries()
  }, [receipt.isSuccess, queryClient])

  const error = write.error ?? receipt.error ?? null
  let status: TxStatus = 'idle'
  if (write.isPending) status = 'signing'
  else if (receipt.isLoading) status = 'confirming'
  else if (receipt.isSuccess) status = 'confirmed'
  else if (error) status = 'error'

  return {
    send: write.mutate,
    hash: write.data,
    receipt: receipt.data,
    status,
    error,
    reset,
    busy: status === 'signing' || status === 'confirming',
  }
}
