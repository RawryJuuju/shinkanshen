# Deployment

Covers deploying `ShinkanshenToken` + `ShinkanshenFarm` to BNB Smart Chain (testnet then
mainnet) and shipping the web app. Read [SECURITY.md](./SECURITY.md) first.

## 0. Pre-flight

| Item | Requirement |
| --- | --- |
| Toolchain | Node ≥ 22 (`.nvmrc` = 24), pnpm 10 |
| Deployer | A dedicated key with ~0.05 BNB for two deployments plus pool setup |
| Keystore | `BSC_PRIVATE_KEY` and `ETHERSCAN_API_KEY` in the Hardhat keystore, **never** in `.env` |
| Green build | `pnpm check` passes locally |
| Decisions | You have written down `initialSupply`, `rewardPerSecond`, `startTime`, `shkAllocPoint` |

```bash
cd contracts
npx hardhat keystore set BSC_PRIVATE_KEY
npx hardhat keystore set ETHERSCAN_API_KEY   # Etherscan v2 key; covers BscScan
```

Optional RPC overrides (public endpoints are used otherwise):

```bash
export BSC_RPC_URL=https://your-mainnet-rpc
export BSC_TESTNET_RPC_URL=https://your-testnet-rpc
```

## 1. Choose the parameters

`contracts/ignition/parameters/{bscTestnet,bsc}.json`. Bigints are strings with an `n` suffix.

| Parameter | Meaning | Shipped default |
| --- | --- | --- |
| `initialSupply` | SHK minted to the deployer at construction (must be ≤ 100M) | `1e25` = 10,000,000 SHK |
| `rewardPerSecond` | Emissions across all pools; max `1,000e18` per second | `0.25e18` (mainnet), `0.5e18` (testnet) |
| `startTime` | Unix seconds; `0` = start at deployment, future values defer emissions | `0n` |
| `shkAllocPoint` | Allocation points of pool 0 (SHK single staking) | `100n` |

Sanity maths before you commit:

```
daily emissions   = rewardPerSecond * 86,400
yearly emissions  = rewardPerSecond * 31,536,000
years of runway   = (100,000,000 - initialSupply) / yearly emissions
```

With the defaults: `0.25 SHK/s` → 21,600 SHK/day → 7.884M SHK/year, so the 90M still
mintable lasts ~11.4 years. Allocating `300` to an LP pool later makes pool 0 earn
`100/400 = 25 %` of every second's emissions.

> A `rewardPerSecond` that is too high is the single easiest way to burn the supply cap in
> days. `MAX_REWARD_PER_SECOND` (1,000 SHK/s) bounds it but is not a safety net.

## 2. Deploy to testnet

```bash
pnpm deploy:bscTestnet
```

This runs `hardhat ignition deploy` and then `scripts/export-web.ts --strict`, which writes
`web/src/contracts/deployments.json` (checksummed, sorted) and regenerates the ABIs. Commit
that file: it is how the web app discovers the network.

Verify both contracts on BscScan:

```bash
npx hardhat verify --network bscTestnet <tokenAddress> <deployerAddress> <initialSupply>
npx hardhat verify --network bscTestnet <farmAddress> <tokenAddress> <rewardPerSecond> <startTime> <deployerAddress>
```

Exercise it before mainnet:

1. `pnpm dev` against testnet (`web/.env` is not needed; pick BNB Testnet in the app), or add
   the testnet deployment locally.
2. Deposit, harvest, withdraw, `emergencyWithdraw`, and a retired-pool withdrawal.
3. Confirm the numbers in the UI match `pendingReward(pid, you)` by hand.

## 3. Deploy to mainnet

```bash
pnpm deploy:bsc
```

Same flow, `ignition/parameters/bsc.json`, chain 56. Deploy at a quiet moment: `startTime: 0`
means emissions begin in the deployment block, so any delay between deploy and the first
pool only wastes rewards if a pool already exists.

## 4. Open the farming pools

Pool 0 (SHK) is created by the module. Add LP pools from the owner account, e.g. the
PancakeSwap SHK/BNB LP token:

```bash
# from the contracts package, with the owner key in the keystore
npx hardhat console --network bsc
> const farm = await viem.getContractAt("ShinkanshenFarm", "<farmAddress>")
> await farm.write.add([300n, "<lpTokenAddress>"])
```

Notes:

- A token can only be added once (`DuplicatePoolToken`); allocation changes use `set(pid, points)`.
- `set(pid, 0)` retires a pool: emissions stop, stakes stay withdrawable. Do that before
  removing liquidity from an LP you no longer support.
- Adding or changing a pool settles every pool first, so nobody is retroactively diluted.

## 5. Hand over ownership

The intended production posture is a multisig (Safe on BSC) as owner of **both** contracts:

```bash
# from the current owner
> await token.write.transferOwnership(["<safeAddress>"])
> await farm.write.transferOwnership(["<safeAddress>"])
# from the Safe: accept both
> await token.write.acceptOwnership()
> await farm.write.acceptOwnership()
```

Until the Safe accepts, the deployer remains owner. `Ownable2Step` makes a typo in the
address recoverable: the current owner can simply transfer again.

## 6. Ship the web app

```bash
pnpm --filter @shinkanshen/web build      # → web/dist
```

Static hosting requirements:

- Serve `web/dist` at the domain root.
- SPA fallback: rewrite unknown paths to `index.html` (Netlify `_redirects`,
  Vercel `rewrites`, Cloudflare Pages automatic, nginx `try_files $uri /index.html`).
  Without it, `/app` returns 404 on a hard refresh.
- Set `VITE_BSC_RPC_URL` (and/or `VITE_BSC_TESTNET_RPC_URL`) at build time if you have a
  dedicated provider; otherwise the public endpoints are used with `fallback`.
- Set `VITE_APP_VERSION` to the commit SHA so the footer identifies the build.

CI builds the web app on every PR but does not deploy it; wire your host's Git integration to
the `master` branch.

## 7. Post-deploy checklist

- [ ] `deployments.json` contains the new chain id and both addresses are checksummed.
- [ ] The app lists the network first and the dashboard loads without the config banner.
- [ ] `rewardPerSecond`, `totalAllocPoint` and `startTime` match your written-down plan.
- [ ] Both contracts are verified on BscScan.
- [ ] Ownership transferred and accepted by the multisig.
- [ ] A test deposit/withdraw/harvest round-trip on a small amount.
- [ ] `pnpm size` is green (no contract near the EIP-170 limit).

## 8. Rollback

There is no proxy and no pause, so "rollback" means:

1. **Frontend only** — redeploy the previous `web/dist` artifact; the contracts are untouched.
2. **Parameter mistake** — `set(pid, 0)` to stop a pool's emissions, `setRewardPerSecond` to
   slow down or stop global emissions; both take effect going forward.
3. **Contract bug** — deploy a new farm with `rewardPerSecond = 0`, move users over by asking
   them to withdraw and re-deposit. The old farm keeps honouring withdrawals because
   `emergencyWithdraw` never depends on minting.
