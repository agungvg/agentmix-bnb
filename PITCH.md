# AgentMix-BNB — Pitch

**BNB Privacy Hackathon · Nym track ($10,000) · "Network Privacy for
Wallets, Apps and Agents" · deadline 15 Jan 2027 23:59 UTC (16 Jan 06:59 WIB)**

## One line

AgentMix-BNB routes a BNB Chain agent's BSC RPC and price/API traffic
through the Nym mixnet — fresh identity per task, no clearnet fallback —
and hands the judge a receipt for every call plus a leak audit that
fails closed.

## Problem

BNB agents are always-on network clients polling RPC from one IP. The
chain is public, but the *pattern* is private information: which tokens
and contracts an agent watches, when it wakes, how it reacts to price.
Today that pattern is visible to the RPC provider and the wire. Wallets
got network-privacy tooling; headless BNB agents did not.

## Product

- **CLI + library** (TypeScript, MIT, zero runtime dependencies):
  `bnb agent-query` runs one realistic agent cycle — block, gas, BNB
  price, balance, exit-IP proof — 100% through the mixnet, with a
  coverage receipt labelling every leg.
- **`bnb compare`** puts direct vs mixnet side by side: same block,
  latency ratio, exit IP ≠ direct IP. The direct leg is explicitly
  labelled `direct: true`; it is a measuring instrument, never a fallback.
- **`audit`** — six probes, sealed network namespace, `leaked: 0` or it
  exits non-zero. Inconclusive counts as failure.
- **Allowlisted BSC RPC** (dataseed1/2, publicnode, bnbchain.org),
  chainId `0x38` sanity-checked; arbitrary endpoints rejected in code.
- **Demo page** (`web/`, static, mobile-first) with the receipts table
  and copy-paste run commands.

## Why it wins the Nym criteria

| Judging angle (see POC-REPORT for sources) | Evidence in this build |
|---|---|
| Mixnet coverage / network-flow coverage | Every agent leg routed; coverage receipt counts legs (live receipt 5/5 = 100% in `agent-query`); only clearnet path is the labelled comparison probe |
| Routing evidence | Exit-IP proof (`check`, `compare`), per-call receipts with transport labels, parent-project live audit `leaked: 0` + two distinct exits (15.204.253.244, 40.160.137.75) |
| End-to-end functionality | Working CLI + library, 41 tests, tsc clean, live mixnet agent-query block 141,319,739, coverage 5/5, exit 15.204.253.244, audit leaked: 0 (2026-12-25, GitHub Actions) |
| BNB ecosystem fit | BSC-specific presets/allowlist, chainId checks, BNB price leg, agent-cycle shape matching real BNB agent polling |
| Privacy impact | Hides operator IP + timing/size pattern of RPC/API calls; DNS resolved by exit; rotation spreads metadata across exits |
| UX / demo quality | One-command demo, mobile demo page, copy buttons, receipts a non-cryptographer judge can read |
| Documentation | README + NOTICE (origin disclosed) + POC-REPORT + DEMO-SCRIPT + CONTRIBUTING/SECURITY |
| Honest limits | Latency ~10× stated, no-signing scope stated, limits stated — nothing oversold |

## Go-to-market

1. **Hackathon → package:** publish `agentmix-bnb` (npm + GitHub) as the
   drop-in privacy transport for BNB agent frameworks; `bscRpcViaMixnet`
   is a two-line integration.
2. **First users:** BNB agent builders already polling public RPC —
   monitoring bots, quote agents, alert agents — where 2 s TTFB is fine
   and IP/pattern privacy is the feature.
3. **Distribution:** Nym + BNB builder channels, AgentMix's existing
   Squad League audience, demo video + X post from the submission kit.
4. **Roadmap:** WebSocket subscriptions over mixnet, per-token watchlist
   batching to cut call count, provider-health failover across the
   allowlist, wallet-side mode for dApp frontends.

## Honest limits (say them before the judge finds them)

- Latency: mixnet TTFB ~2.0 s vs ~0.2 s direct (measured, 10 runs).
  Not for latency-critical MEV.
- Scope: routes reads/API calls; holds no keys, signs nothing.
- Base: transport/audit reused from author's AgentMix (disclosed in
  NOTICE.md); BNB layer is new.
- Fresh BNB-via-mixnet receipt captured 2026-12-25 (block 141,319,739,
  coverage 5/5, audit leaked: 0); sandbox runs additionally prove
  fail-closed behaviour when the gateway is unreachable.

## Pitch deck outline (8 slides)

1. Title — logo, one line, track + prize.
2. The leak — one agent, one IP, every RPC call a tell (diagram).
3. Product — `agent-query` receipt screenshot, coverage 5/5.
4. Proof — audit `leaked: 0`, exit ≠ direct, rotation exits.
5. BNB fit — allowlist, chainId, price leg, agent cycle.
6. Demo — compare table direct vs mixnet, latency stated.
7. Market + roadmap — agent builders, package, WS next.
8. Ask / close — try it: 3 commands, MIT, no keys held.

## Post-quantum, honestly

Harvest-now-decrypt-later threatens recorded network metadata. Nym's
Lewes Protocol PQ key exchange is live in NymVPN Fast mode; mix-node +
Sphinx phases are next (nym.com/blog/lewes-protocol-post-quantum,
nym-post-quantum-roadmap). AgentMix-BNB inherits mixnet protections and
does not claim quantum-proof status itself — PQ-ready transport is a
roadmap item for when Nym exposes it in the socks5 client.

## Fresh evidence (2026-12-25)

GitHub Actions run 51700944280 (normal network): agent-query coverage
5/5=100%, block 141,319,739, exit 15.204.253.244 ≠ direct, audit
leaked: 0 PASS all gating probes. Receipts in examples/live-*.json.
One-command reproduction: scripts/demo.sh. Threat model, alternatives
comparison and roadmap milestones in README "Above the judging bar".
