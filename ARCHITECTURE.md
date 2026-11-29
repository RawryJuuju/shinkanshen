# Architecture

## 1. Runtime picture

Shinkanshen has no backend and no indexer. The web app is a static bundle that talks
straight to BNB Smart Chain through the user's wallet and one or more RPC endpoints:

```
browser (static bundle)
   │  reads  ──────────────► RPC (VITE_* override → public endpoints, fallback)
   │  writes ──────────────► wallet (injected) ──► farm / token contracts
   ▼
web/src/contracts/deployments.json  ← written by contracts/scripts/export-web.ts
```

Everything the UI shows is derived from `eth_call`s against two contracts. There is
nothing to keep in sync and nothing to deploy besides static files.

## 2. Repository topology

```
contracts/                Hardhat 3 package (@shinkanshen/contracts)
  contracts/*.sol          ShinkanshenToken, ShinkanshenFarm, mocks
  test/*.ts                node:test + viem integration tests
  ignition/                deployment modules + per-network parameters
  scripts/export-web.ts    ABIs + addresses → web/src/contracts/
  scripts/check-size.ts    EIP-170 guard
web/                      Vite app (@shinkanshen/web)
  src/config/              env + chain registry (single source of truth)
  src/contracts/           generated ABIs, validated deployment map
  src/hooks/               wagmi reads (useFarm) and writes (useTx)
  src/lib/                 pure helpers: format, rewards, routes
  src/components/, pages/  UI
scripts/dev-local.mjs      node → deploy → vite, for one-command local dev
```

The two packages are independent: `web` never imports from `contracts` at build time.
The only coupling is the generated `web/src/contracts/{abis.ts,deployments.json}`, which
keeps a deployable web build reproducible without a Solidity toolchain.

## 3. Contract model

### State

| Where | What |
| --- | --- |
| `ShinkanshenToken` | `totalSupply`, `MAX_SUPPLY`, `isMinter[address]`, `owner`/`pendingOwner` |
| `ShinkanshenFarm` | `rewardPerSecond`, `startTime` (immutable), `totalAllocPoint`, `poolInfo[]`, `userInfo[pid][user]`, `isPoolToken[token]` |

`ShinkanshenFarm` is not proxied and not upgradable. A behaviour change means a new
deployment; the old farm keeps working so users can always withdraw.

### Accounting

Rewards are time based. For pool `p`:

```
poolRate(p)   = rewardPerSecond * allocPoint(p) / totalAllocPoint
reward(p)     = min(poolRate(p) * (now - lastRewardTime(p)), remainingMintableSupply())
accReward(p) += reward(p) * 1e18 / totalStaked(p)          // only when totalStaked > 0
pending(u,p)  = user.amount(u,p) * accReward(p) / 1e18 - rewardDebt(u,p)
```

`updatePool` mints `reward(p)` to the farm and folds it into `accRewardPerShare`.
`deposit`, `withdraw` and `harvest` settle the pool first, pay `pending`, then reset
`rewardDebt` against the new stake, so a user's claim is always exactly what accrued.

### Why `totalStaked` and not `balanceOf(this)`

SHK is both the reward token and the stake token of pool 0. With `balanceOf` accounting a
stray transfer would change everyone's share, and the reward reserve minted into the farm
would be indistinguishable from user stake. Per-pool `totalStaked` makes the two separate:
a user can only ever withdraw what they deposited.

### Invariants

1. `sum(user.amount) == pool.totalStaked` for every pool, at all times.
2. `token.totalSupply() <= MAX_SUPPLY`, so emissions stop exactly at the cap.
3. `recoverERC20` can never touch a pool token or the reward token.
4. Stake and reward tokens are only moved by `deposit` (in), `withdraw` / `emergencyWithdraw` (out) and reward payouts.
5. `startTime` and `rewardToken` never change after construction.

## 4. Web layers

Data flows in one direction only:

```
config/env.ts ──► config/chains.ts ──► wagmi.ts ──► hooks/useFarm.ts ──► components
                                     └► hooks/useTx.ts  ──► components
contracts/index.ts (validated deployments) ──► config/chains.ts
```

| Module | Responsibility |
| --- | --- |
| `config/env.ts` | Parses `VITE_*` into a typed `AppEnv`; collects problems instead of throwing. |
| `config/chains.ts` | Chain list (deployed networks first), RPC transport with `fallback`, `isDeployed()`. |
| `contracts/index.ts` | Validates `deployments.json`, normalises to EIP-55, exposes `getDeployment`. |
| `wagmi.ts` | One wagmi config: injected connector, multicall batching, 4 s polling. |
| `hooks/useFarm.ts` | Read hooks: pool overview, token metadata, position, wallet totals. |
| `hooks/useTx.ts` | Write + receipt tracking; clears pending state when the account or chain changes. |
| `lib/format.ts`, `lib/rewards.ts` | Exact bigint formatting and reward maths, unit tested. |
| `lib/routes.ts`, `router.ts` | Pure route matching + `history` based navigation. |
| `components/ConfigNotice.tsx` | Surfaces config problems to the person who can fix them. |
| `components/ErrorBoundary.tsx` | Keeps a render error local instead of blanking the page. |

### Transaction flow

1. `PoolCard` parses the input with `parseAmount` (rejecting over-precise input instead of letting viem round it).
2. `useTx().send` submits through wagmi; `status` moves `signing → confirming → confirmed | error`.
3. On confirmation, `useTx` invalidates every query, so balances and pending rewards refresh once.
4. `TxStatus` renders the state, a BscScan link, and a human-readable error via `errorMessage`.

### Configuration failures

Two classes of problem are treated differently:

- **Recoverable** (bad RPC override, malformed deployment entry): reported in `ConfigNotice`, the app keeps working with public defaults.
- **Fatal** (a render error): caught by `ErrorBoundary`, which shows the message and offers a reload.

## 5. Decisions worth knowing

| Decision | Reason |
| --- | --- |
| No router dependency | Two routes; `lib/routes.ts` is ~40 lines, fully unit tested, zero bytes of vendor code. |
| No proxy / upgradability | Simpler trust model for a farm that holds user stake; new logic ships as a new farm. |
| Time-based emissions | BSC block times vary; per-second accounting is predictable and easy to audit. |
| Batch `pendingRewards` view | Turns N `eth_call`s per refresh into one, which matters on public RPCs. |
| Injected connector only | WalletConnect needs a project id and a hosted relay; add it in `wagmi.ts` when required. |
| Polling, not WebSockets | Public BSC endpoints are unreliable over `eth_subscribe`; 4 s polling is predictable. |
| Exact bigint formatting | `Number(formatUnits(...))` loses precision above 2^53, i.e. below 100M tokens with 18 decimals. |

## 6. Known limitations

- No historical data: the UI shows current state only. APY history would need an indexer or subgraph.
- One farm per chain per deployment; pools are added by the owner, there is no pool factory.
- `pendingRewards` evaluates every pool against the same remaining mintable supply, so near the
  100M cap the batch total can be marginally optimistic compared to settling pool by pool.
- The web bundle contains no analytics and no external fonts; everything ships from the same origin.
