# NovaLabs — Web3 Smart Contract & dApp Portfolio

A portfolio of three complete, interactive Web3 applications with a unified portal entry, built with Solidity 0.8.24 and OpenZeppelin 5.1.

## Projects
| Project | Entry | Contracts | Core capabilities |
|---|---|---|---|
| **NovaStake** | `staking/` | StakingToken + StakingVault | ERC-20 staking, per-second streaming rewards, unstake / claim / exit, Synthetix-style reward accumulator |
| **TokenForge** | `tokenforge/` | LaunchToken + IDOPresale | Capped ERC-20, fixed-price IDO, hard cap / time window / pro-rata allocation / claim, tokenomics |
| **MintVault** | `mintvault/` | NFTCollection + NFTMarket | ERC-721 Enumerable, per-wallet mint limit, EIP-2981 royalties, escrow-style marketplace |

## Structure
```
index.html            Portal home (indexes the three apps)
portal.css            Portal styles
assets/theme.css      Shared design system (light / dark / system themes)
assets/shell.js       Shared theme toggle / wallet modal / toast
staking/              NovaStake front end
tokenforge/           TokenForge front end
mintvault/            MintVault front end
contracts/            6 Solidity contract sources
test/                 3 Foundry test files (20+ cases)
compile.js            solc-js compiler -> artifacts.json
verify_math.js        Reward math verification
foundry.toml          Foundry config
```

## Verification
- solc 0.8.24: all 6 contracts compile with zero errors
  - StakingToken 3626B / StakingVault 4852B / LaunchToken 4330B / IDOPresale 3317B / NFTCollection 8315B / NFTMarket 3023B
- `verify_math.js`: 7/7 reward math assertions pass
- Browser check: portal + all three front-end interaction flows pass; light / dark themes verified; no horizontal overflow

## Run locally
```bash
python -m http.server 18770
# open http://127.0.0.1:18770
```

## Compile contracts
```bash
NODE_PATH=<node_modules> node compile.js
```

## Foundry tests (requires forge)
```bash
forge install OpenZeppelin/openzeppelin-contracts@v5.1.0
forge test -vv
```

## Stack
OpenZeppelin 5.1, ReentrancyGuard, Pausable, Ownable, SafeERC20, CEI pattern, custom errors. EVM compatible.
