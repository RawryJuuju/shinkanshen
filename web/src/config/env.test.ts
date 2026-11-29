import { describe, expect, it } from 'vitest'

import { parseEnv } from './env'

describe('parseEnv', () => {
  it('defaults to the public endpoints when nothing is configured', () => {
    const { env, issues } = parseEnv({})
    expect(issues).toEqual([])
    expect(env.bscRpcUrl).toBeUndefined()
    expect(env.bscTestnetRpcUrl).toBeUndefined()
    expect(env.appVersion).toBe('dev')
  })

  it('keeps valid http(s) overrides', () => {
    const { env, issues } = parseEnv({
      VITE_BSC_RPC_URL: ' https://bsc.example/rpc ',
      VITE_BSC_TESTNET_RPC_URL: 'http://127.0.0.1:8545',
    })
    expect(issues).toEqual([])
    expect(env.bscRpcUrl).toBe('https://bsc.example/rpc')
    expect(env.bscTestnetRpcUrl).toBe('http://127.0.0.1:8545')
  })

  it('reports unusable overrides instead of failing the app', () => {
    const { env, issues } = parseEnv({ VITE_BSC_RPC_URL: 'bsc.example', VITE_BSC_TESTNET_RPC_URL: 'ftp://x' })
    expect(env.bscRpcUrl).toBeUndefined()
    expect(env.bscTestnetRpcUrl).toBeUndefined()
    expect(issues.map((issue) => issue.variable)).toEqual(['VITE_BSC_RPC_URL', 'VITE_BSC_TESTNET_RPC_URL'])
  })

  it('ignores blank values', () => {
    const { env, issues } = parseEnv({ VITE_BSC_RPC_URL: '   ' })
    expect(issues).toEqual([])
    expect(env.bscRpcUrl).toBeUndefined()
  })

  it('trims the build version', () => {
    expect(parseEnv({ VITE_APP_VERSION: ' 1.2.3 ' }).env.appVersion).toBe('1.2.3')
  })
})
