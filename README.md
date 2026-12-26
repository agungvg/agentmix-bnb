# AgentMix-BNB

<img src="assets/logo.svg" alt="AgentMix-BNB logo" width="72">

**Route a BNB Chain agent's network traffic through the Nym mixnet — no
clearnet fallback — and prove it with receipts.**

> The agent's traffic goes through the mixnet, or it does not go at all.

Built for the **BNB Privacy Hackathon, Nym track** — "Network Privacy for
Wallets, Apps and Agents" ($10,000). MIT. No server, no keys held, no wallet.

![Demo page](assets/screenshot-demo.png)

## Why

BNB agents and dApps poll BSC RPC and price APIs all day from one IP.
Every call leaks metadata: the operator's IP, which contracts/tokens the
agent watches, when it acts, and how often. On-chain privacy does not fix
network-level exposure — the RPC provider (and anyone watching the wire)
still sees the pattern. AgentMix-BNB is the missing router for headless
BNB agents: BSC JSON-RPC reads + price/API calls through the Nym mixnet,
fresh identity per task, fail-closed.

## Quick start

```sh
npm ci && npm run build && npm test     # 52 tests, deterministic, no network

# needs the official nym-socks5-client binary on PATH (or MIXAGENT_NYM_BIN)
node dist/cli.js bnb agent-query --json   # one agent cycle, 100% mixnet, coverage receipt
node dist/cli.js bnb compare --json       # direct vs mixnet: block, latency, exit IP
node dist/cli.js bnb health --json        # all 4 allowlisted RPCs: chainId + block-lag vs median, fail-closed pick
node dist/cli.js audit --out examples/audit   # leak audit, leaked: 0 = pass
node dist/cli.js bnb block --direct --json    # labelled direct comparison leg only
npm run demo:web                          # static demo page on http://127.0.0.1:4173
```

Node ≥ 20. `nym-socks5-client` v1.1.90+ (release `nym-binaries-v2026.23-jakarta`).

## Commands

| Command | What it does |
|---|---|
| `bnb presets` | The four allowlisted BSC RPC endpoints |
| `bnb block [--rpc name]` | chainId + block number + gas price via mixnet (`--direct` = labelled comparison) |
| `bnb balance <0x…>` | BNB balance via mixnet, exact wei→BNB |
| `bnb price` | BNB/USD price API via mixnet (no `--direct` leg, by design) |
| `bnb agent-query [--address 0x…]` | One realistic agent cycle: block+gas+price(+balance)+exit-IP proof, coverage receipt |
| `bnb compare` | Direct vs mixnet side by side: block delta, latency ratio, exit IP ≠ direct |
| `bnb health` | Probe all 4 allowlisted RPCs; trust = chainId 56 + block within 30 of median, latency ranks survivors only; exit 1 if none healthy (`src/bnb-health.ts`) |
| `check` | Direct IP (3 samples) vs mixnet exit IP |
| `audit [--out prefix]` | Six-probe leak audit, JSON + Markdown, `leaked: 0` = pass |
| `fetch <url>` / `run -- <cmd>` | Any URL / any `ALL_PROXY`-honouring tool through the mixnet |

Library use: `bscRpcViaMixnet`, `bnbPriceViaMixnet`, `mixnetCoverage`,
`runAudit`, `socksFetch` are exported from the package root (`src/index.ts`).

## Design decisions a judge can check in code

- **Allowlisted RPC, enforced.** Only dataseed1 / dataseed2 / publicnode /
  bnbchain.org can be dialled (`src/bnb.ts: assertAllowlistedRpc`); tests
  prove arbitrary endpoints throw. chainId must answer `0x38`.
- **Fail-closed, no fallback path.** Mixnet calls go through
  `src/socks.ts` (SOCKS5h — hostname resolved by the exit, never locally)
  or throw. The only clearnet code is `bscRpcDirect`, labelled
  `direct: true` in every receipt, used solely as the comparison leg.
- **Rotation + one retry.** Fresh identity per task/call; a stall retries
  once on a fresh identity (nym#7400), then fails loudly.
- **Coverage is a number.** `agent-query` receipts label every leg, so
  mixnet coverage (live receipt: 5/5 = 100%) is auditable, not asserted.
- **Leak audit.** Sealed network namespace (`unshare -Urn`): direct DNS +
  TCP must fail inside it; no-fallback, DNS-via-mixnet, IP-leak probes;
  inconclusive = fail. Method credited to apeir's `nymleak`.

## Architecture

```mermaid
flowchart LR
  A[BNB agent / dApp] -->|bscRpcViaMixnet / CLI| B[AgentMix-BNB]
  B -->|SOCKS5h, hostname to exit| C[nym-socks5-client<br/>fresh identity]
  C --> D[Nym mixnet]
  D --> E[Exit provider]
  E --> F[BSC RPC allowlisted<br/>dataseed1/2 · publicnode · bnbchain]
  E --> G[Price / API]
  B --> H[Receipts + coverage + leak audit]
```

## Evidence (real, dated)

| Check | Result | Where |
|---|---|---|
| BSC head direct leg, 2026-12-25 08:09 WIB | block **141,318,159**, chainId 56, gas 0.05 gwei | `examples/smoke-direct-block.json` |
| Second RPC agrees | publicnode block 141,318,169 | `examples/smoke-direct-block-publicnode.json` |
| Fail-closed, binary missing | exit 1, ENOENT, no direct retry | `examples/smoke-mixnet-attempt.txt` |
| Fail-closed, gateway unreachable from build sandbox | exit 1 after 1 fresh-identity retry | `examples/smoke-mixnet-block.stderr.txt` |
| Tests | 52 passed / 6 files, `tsc` clean | `npm test` |
| Endpoint health, direct comparison leg, 2026-12-26 | 4/4 HEALTHY, median block 141,601,200, lag ≤1 behind | `examples/live-health-direct.json` |
| Parent-project live mixnet audit (AgentMix, 2026-11-30) | `leaked: 0`, exit 15.204.253.244 ≠ direct 34.215.243.36 | AgentMix M2-REPORT §5 |
| Parent-project rotation | 2nd exit 40.160.137.75 (us-node3) | AgentMix M2-REPORT §5.1 |
| Parent-project latency | mixnet TTFB ~2.00 s vs direct ~0.20 s (10 runs each) | AgentMix M2-REPORT §5 |

The fresh BNB-through-mixnet receipt was captured 2026-12-25 on a
normal network (GitHub Actions) — see "Fresh live receipt" below and
`examples/live-*.json`. The sandbox fail-closed rows above remain as
fail-closed evidence, not as an open gap.

![CLI receipt](assets/screenshot-receipt.png)

## Origin, disclosed

Transport/audit core reused from the author's **AgentMix** (Nym Squad
League, MIT, github.com/agungvg/agentmix). The BNB layer, CLI family,
coverage receipts, demo site and docs are new for this hackathon.
Full mapping in [`NOTICE.md`](NOTICE.md); measured overlap and the
point-by-point difference table are in
[`DIFFERENTIATION.md`](DIFFERENTIATION.md).

### How this differs from AgentMix

| | AgentMix (parent) | AgentMix-BNB (this repo) |
|---|---|---|
| Traffic protected | LLM API calls | BSC JSON-RPC reads + BNB price/API |
| Chain awareness | none | chainId 56 enforced, block-height sanity |
| Endpoint policy | any provider preset | 4-endpoint BSC allowlist, everything else refused |
| Endpoint trust | n/a | `bnb health`: block-lag vs median, stale/wrong-chain rejected, fail-closed pick |
| Receipts | exit-IP + leak audit | per-call transport receipts + mixnet coverage % + health report |
| Commands | `check/audit/fetch/run/llm` | `bnb presets/block/balance/price/agent-query/compare/health` + routing proof |
| Evidence | LLM PONG via mixnet, rotation | BSC block 141,319,739 via mixnet, coverage 5/5, health 4/4 |

## Limits

- Latency ~10× direct: right for polling/quotes/monitoring, not MEV.
- Routes traffic; holds no keys, signs/broadcasts nothing.
- Exit provider sees destination (not your IP); TLS protects content.
- `run` only routes tools that honour `ALL_PROXY`.

## Docs

[`PITCH.md`](PITCH.md) · [`POC-REPORT.md`](POC-REPORT.md) ·
[`DEMO-SCRIPT.md`](DEMO-SCRIPT.md) · [`CONTRIBUTING.md`](CONTRIBUTING.md) ·
[`SECURITY.md`](SECURITY.md) · [`CHANGELOG.md`](CHANGELOG.md)

## Post-quantum (honest status)

Harvest-now-decrypt-later is a real threat to network metadata: traffic
recorded today could be decrypted later by a cryptographically relevant
quantum computer. Nym is addressing this in phases — the **Lewes
Protocol** post-quantum key exchange is live in NymVPN's Fast mode, with
mix-node and Sphinx packet phases next on their roadmap
([nym.com/blog/lewes-protocol-post-quantum](https://nym.com/blog/lewes-protocol-post-quantum),
[nym-post-quantum-roadmap](https://nym.com/blog/nym-post-quantum-roadmap)).

AgentMix-BNB **inherits** whatever protection the mixnet transport
provides; we do **not** claim to be quantum-proof ourselves, and the
SOCKS5 client path used here does not yet expose Lewes PQ key exchange.
Roadmap: adopt PQ-ready transport as soon as Nym exposes it in the
socks5 client, and re-run the leak audit + receipts against it.

## Fresh live receipt (2026-12-25, GitHub Actions, normal network)

Run: https://github.com/agungvg/agentmix-bnb-evidence/actions/runs/51700944280
(private evidence repo; receipts committed in `examples/live-*.json`)

- `check`: direct 172.170.45.175 ×3 vs mixnet exit **15.204.253.244**, differs ✓
- `bnb agent-query`: block **141,319,739**, chainId 56 ✓, gas 0.05 gwei,
  BNB $463.69, coverage **5/5 = 100% mixnet, 0 direct**
- `bnb compare`: direct block 141,319,779 (255 ms) vs mixnet 141,319,797
  (8,374 ms), exit ≠ direct ✓ — latency ratio stated, not hidden
- `audit`: **leaked: 0, verdict PASS**, all gating probes pass incl.
  sealed-namespace (dns EAI_AGAIN, tcp ENETUNREACH inside namespace)

## Above the judging bar

- **One-command reproduction:** `MIXAGENT_NYM_BIN=./nym-socks5-client bash scripts/demo.sh`
  rebuilds, retests, and re-runs every live receipt above.
- **Evidence, not screenshots:** every claim maps to a JSON receipt in
  `examples/` with timestamps, transport labels and coverage counts.
- **Vs alternatives:** a VPN hides IP from RPC but centralizes trust and
  gives no per-call receipt; Tor adds latency without mixnet cover
  traffic/timing protection; direct RPC leaks IP+pattern. AgentMix-BNB:
  decentralized mixnet, fresh identity per task, fail-closed, auditable.
- **Threat model:** protects operator IP, watchlist pattern, timing/size
  metadata vs RPC provider + wire observer. Does not protect: exit sees
  destination (TLS protects content), global passive adversary with
  long-term correlation, compromised host, on-chain address linkage.
- **Roadmap milestones:** M1 (done) CLI+library+receipts+audit; M2
  WebSocket subscriptions over mixnet; M3 watchlist batching + provider
  failover across allowlist; M4 PQ-ready transport when Nym exposes
  Lewes in socks5 client; M5 wallet/dApp frontend mode.
