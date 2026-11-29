/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Optional BNB Smart Chain RPC override (chain 56). */
  readonly VITE_BSC_RPC_URL?: string
  /** Optional BNB Smart Chain testnet RPC override (chain 97). */
  readonly VITE_BSC_TESTNET_RPC_URL?: string
  /** Build identifier shown in the footer; defaults to "dev". */
  readonly VITE_APP_VERSION?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
