# Security

## Status

The contracts are **tested but not audited**. Treat any deployment as a
"do not risk more than you can lose" exercise until an independent review is done.

What exists today:

- 24 contract tests (`contracts/test/*.ts`) covering accounting, emission schedule,
  supply cap, fee-on-transfer deposits, emergency withdrawal and token rescue paths.
- 33 web unit tests for the pure logic (formatting, reward maths, routing, env parsing).
- CI gates: compile, tests, typecheck, oxlint, production build, EIP-170 size check.

What does **not** exist: an independent audit, a formal verification, a bug bounty, a
timelock on admin actions.

## Scope

| In scope | Out of scope |
| --- | --- |
| `contracts/contracts/ShinkanshenToken.sol` | PancakeSwap routers / LP tokens |
| `contracts/contracts/ShinkanshenFarm.sol` | The wallet extension |
| `contracts/ignition/**` (deployment parameters) | Public RPC providers |
| `web/src/**` (client-side only) | Anything off-chain that is not committed here |

The mock tokens (`MockBEP20`, `MockFeeOnTransferToken`) exist for local development only.
They have an open `mint` faucet and must never be deployed to a public network.

## Trust model

The farm is owned by a single address (transferable in two steps via `Ownable2Step`) and
the token by a single address. Admin powers, and what each one can and cannot do:

| Power | Can | Cannot |
| --- | --- | --- |
| `farm.add(allocPoint, token)` | Open a new pool, which starts earning from that block | Move existing stakes |
| `farm.set(pid, allocPoint)` | Change a pool's share of emissions; `0` retires it | Remove a stake token from the protected set, block withdrawals |
| `farm.setRewardPerSecond(rate)` | Change emissions from now on (≤ `MAX_REWARD_PER_SECOND`) | Rewrite rewards already accrued |
| `farm.recoverERC20(token, to, amount)` | Sweep tokens sent to the farm by mistake | Touch a pool token or the reward token |
| `token.setMinter(addr, bool)` | Authorise an additional minter | Exceed `MAX_SUPPLY` |
| `token.transferOwnership` / `farm.transferOwnership` | Hand over control (two-step) | Bypass the pending-owner acceptance |

There is **no pause switch** and **no timelock**. Both are deliberate omissions rather than
oversights: a pause could trap user funds, and a timelock is only meaningful once the owner
is a multisig. The intended production posture is a multisig owner (see DEPLOYMENT.md).

## Invariants a reviewer should check

1. `sum(userInfo[pid][*].amount) == poolInfo[pid].totalStaked` after any call.
2. `totalSupply() <= MAX_SUPPLY` after any call.
3. A user can always withdraw exactly `userInfo[pid][user].amount`, even when minting is
   impossible, when their pool is retired, or when the farm has no reward token left.
4. `recoverERC20` reverts for every token in `isPoolToken` and for the reward token.
5. No user entry point changes another user's `amount` or `rewardDebt`.

## Known behaviours (by design, not bugs)

- **Rounding dust.** `accRewardPerShare` divides by `totalStaked`, so each pool update can
  leave up to one wei of SHK in the farm. It is not recoverable (the reward token is
  protected) and is bounded by one wei per update.
- **`emergencyWithdraw` redistributes.** The escape hatch deliberately does not settle the
  pool, so it works even if minting is broken. The consequence is that the withdrawer's
  share of the elapsed window keeps accruing to the remaining stakers. Covered by a test.
- **Fee-on-transfer asymmetry.** A deposit credits what actually arrived, but a withdrawal
  sends the credited amount, so the exit fee is paid by the farm (i.e. by the remaining
  stakers of that pool). Pools for such tokens should carry a higher allocation to
  compensate, or simply not be opened.
- **`MAX_SUPPLY` closes emissions, not the farm.** Once the cap is reached, `_poolReward`
  returns 0 and `lastRewardTime` keeps advancing; deposits, withdrawals and harvests all
  remain functional.
- **Burned tokens re-open the cap.** `remainingMintableSupply` is `MAX_SUPPLY - totalSupply()`,
  so burning SHK makes that amount mintable again. This keeps the cap a cap on *supply*,
  not on cumulative emissions.
- **Batch view optimism.** `pendingRewards` evaluates each pool against the same remaining
  mintable supply, so near the cap the batch total can slightly exceed what settling pool
  by pool would pay.

## Client-side notes

- The app stores no keys. It uses an injected wallet and requests only the calls the UI shows.
- No analytics, no third-party fonts, no remote scripts: `web/public` plus the bundle is
  the whole attack surface.
- RPC overrides are validated as absolute `http(s)` URLs and surfaced in a banner when invalid.
- The UI formats token amounts from `bigint` without going through `Number`, so a display
  value can never be silently rounded up into an over-sized transaction.

## Reporting

This is a personal project, not a funded protocol. If you find something:

1. Do **not** open a public issue with a working exploit.
2. Open a private security advisory on the repository (Security → Report a vulnerability).
3. Include the affected commit, a description, and a reproduction (a failing test is ideal).

Please give a reasonable window to ship a fix before any public write-up.
