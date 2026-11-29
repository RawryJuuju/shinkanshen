# Shinkanshen

**Token staking & yield farming DApp for the BNB Smart Chain (BEP-20) ecosystem.**

Stake SHK or PancakeSwap LP tokens into Shinkanshen pools and earn SHK every second. Rewards are minted on demand by the farm, split across pools by allocation points, and hard-capped at 100M SHK.

```
contracts/   Solidity 0.8.34 · Hardhat 3 · OpenZeppelin 5 · Ignition deployments · node:test + viem
web/         React 19 · Vite 8 · wagmi 3 · viem · TanStack Query · Tailwind 4
scripts/     dev-local.mjs — one-command local stack (Hardhat node → deploy → Vite)
```

## Quick start (local)

Requirements: Node ≥ 22 (`.nvmrc` pins 24) and pnpm 10.

```bash
pnpm install
pnpm check        # typecheck + lint + tests + build, the same gates CI runs
pnpm dev:local    # Hardhat node (3 s blocks) → deploy → Vite on http://localhost:5173
```

`pnpm dev:local` deploys SHK, the farm and two mock pools (Cake-LP and USDT), then writes the addresses to `web/src/contracts/deployments.json`. To use the UI with MetaMask:

1. Add the Hardhat network (RPC `http://127.0.0.1:8545`, chain id `31337`) — the in-app network selector can prompt this for you.
2. Import Hardhat account #0 (private key printed by the node; it holds 10M SHK and the mock tokens), or use the per-pool **Faucet** button to mint test tokens.
3. Pick a pool, approve, stake, and watch rewards accrue every block.

Run the pieces separately if you prefer: `pnpm chain`, then `pnpm deploy:local`, then `pnpm dev`.

## Website

The web app serves two routes from a single bundle:

| Route | Content |
| --- | --- |
| `/` | Landing site: animated hero, features, how-it-works, tokenomics, a live departures board of pools, FAQ. Live numbers are read straight from the farm on the selected network. |
| `/app` | Staking dashboard: connect wallet, stake, unstake, harvest, emergency withdraw. |

Anything else renders a real 404 page — the router no longer falls back to `/` for unknown paths. Routing is client-side, so static hosts need an SPA fallback that rewrites unknown paths to `index.html` (Netlify `_redirects`, Vercel `rewrites`; Cloudflare Pages does this automatically). Fonts are self-hosted via `@fontsource-variable`, and every animation respects `prefers-reduced-motion`.

### Web configuration

All configuration lives in `web/src/config/` and is validated at startup:

| Variable | Purpose |
| --- | --- |
| `VITE_BSC_RPC_URL` | Optional BNB Smart Chain RPC override (chain 56). |
| `VITE_BSC_TESTNET_RPC_URL` | Optional testnet RPC override (chain 97). |
| `VITE_APP_VERSION` | Build id shown in the site footer; CI sets it to the commit SHA. |

Unset means "use the public endpoints", which are tried in order through viem's `fallback`, so one dead provider cannot take the dashboard down. Invalid values are never applied silently: they are collected and shown in a dismissible banner at the top of the app and logged to the console. `web/src/contracts/deployments.json` is validated the same way — malformed entries are ignored and reported rather than crashing the page.

## Contracts

| Contract | Purpose |
| --- | --- |
| `ShinkanshenToken` (SHK) | BEP-20 reward token: ERC-20 + `getOwner()`, EIP-2612 permit, burnable, `Ownable2Step`. Minting is restricted to owner-approved minters and capped at `MAX_SUPPLY = 100,000,000 SHK`. |
| `ShinkanshenFarm` | MasterChef-style farm. The owner adds BEP-20 stake tokens as pools with allocation points; users `deposit` / `withdraw` / `harvest` / `emergencyWithdraw`. Rewards accrue per second and are minted on pool updates. |
| `mocks/MockBEP20`, `mocks/MockFeeOnTransferToken` | Local-development and test tokens with an open `mint` faucet. **Never deploy on BSC.** |

Design notes for the farm:

- **Time based**, not block based, so emissions are predictable on BSC's ~3 s blocks (`rewardPerSecond`, bounded by `MAX_REWARD_PER_SECOND`).
- Each pool tracks `totalStaked` instead of `balanceOf(this)`, so SHK can be both a stake token (pool 0) and the reward token, and stray transfers cannot distort accounting.
- Deposits credit the amount actually received, so fee-on-transfer tokens are safe.
- `pendingRewards(account)` returns claimable SHK for **every** pool in one call; the dashboard uses it instead of one `pendingReward` call per pool.
- `add` / `set` / `setRewardPerSecond` settle all pools first, so parameter changes only apply going forward; setting a pool's allocation to 0 retires it while leaving stakes withdrawable.
- Emissions stop cleanly at `MAX_SUPPLY`; when nothing is mintable, rewards are simply 0 and deposits/withdrawals keep working.
- `emergencyWithdraw` never touches reward accounting, `recoverERC20` can never move stake or reward tokens, and all user entry points are `nonReentrant`.
- Integer division leaves rounding dust in the farm; it is bounded by one wei per pool update and cannot be swept (the reward token is protected).

`docs`-level detail lives in [ARCHITECTURE.md](./ARCHITECTURE.md); the trust model and known behaviours are in [SECURITY.md](./SECURITY.md).

## Deploying to BNB Smart Chain

Secrets live in the Hardhat keystore, never in files:

```bash
cd contracts
npx hardhat keystore set BSC_PRIVATE_KEY      # deployer / farm owner
npx hardhat keystore set ETHERSCAN_API_KEY    # Etherscan v2 key (covers BscScan) — only needed for verification
```

Then follow [DEPLOYMENT.md](./DEPLOYMENT.md). Short version:

```bash
# 1. tune ignition/parameters/bscTestnet.json (initialSupply, rewardPerSecond, startTime, shkAllocPoint)
pnpm deploy:bscTestnet     # or pnpm deploy:bsc
# 2. verify the two contracts with BscScan
# 3. add farming pools afterwards from the owner account, e.g. farm.add(300, <lpToken>)
# 4. hand ownership to a multisig (transferOwnership + acceptOwnership)
```

Deployment writes the new addresses into `web/src/contracts/deployments.json` (EIP-55 checksummed, chains sorted) and the app automatically lists the network. `--strict` on the deploy scripts fails the run when the export produced nothing, so a silent "deployed but the UI does not see it" cannot happen.

RPC endpoints default to public BNB Chain nodes; override with `BSC_RPC_URL` / `BSC_TESTNET_RPC_URL` (contracts) and `VITE_BSC_RPC_URL` / `VITE_BSC_TESTNET_RPC_URL` (web). See the `.env.example` files.

## Scripts

| Command | What it does |
| --- | --- |
| `pnpm check` | Everything CI runs: typecheck, lint, contract + web tests, build. |
| `pnpm test` | Contract suite (`contracts/test/*.ts`) then the web unit suite (`web/src/**/*.test.ts`). |
| `pnpm typecheck` | `hardhat build && tsc --noEmit` for contracts, `tsc -b` for web. |
| `pnpm lint` | oxlint over the web app. |
| `pnpm size` | Fails when a contract's runtime bytecode exceeds the EIP-170 24 KB limit. |
| `pnpm build` | Compile contracts and build the web app. |
| `pnpm export:web` | Re-export ABIs + deployment addresses into `web/src/contracts/`. |
| `pnpm dev:local` | Full local stack. `PORT` / `HOST` override the dev server bind. |

## CI

`.github/workflows/ci.yml` runs three jobs on pushes to `master`/`main` and on every pull request:

- **contracts** — compile, test, typecheck, EIP-170 size guard.
- **web** — lint, unit tests, typecheck, production build.
- **integration** — `pnpm install --frozen-lockfile`, `pnpm build`, `pnpm export:web`, proving the workspace graph and the ABI export still work together.

## Security

The contracts are tested but **unaudited**. Mock tokens have an open faucet and must never be deployed to a public network. Review parameters (`rewardPerSecond`, allocation points, `startTime`) carefully before a mainnet deployment and consider transferring ownership of the token and farm to a multisig. See [SECURITY.md](./SECURITY.md) for the trust model and reporting process.

## License

[MIT](./LICENSE)
