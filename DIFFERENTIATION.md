# AgentMix-BNB vs AgentMix — differentiation audit (2026-12-26)

Honest answer to "is this just a copy of AgentMix?": **the transport
engine is reused and disclosed; the BNB product layer is new.** Same
author, MIT, origin stated in README/NOTICE/PITCH/submission draft
since the first build — nothing here was hidden from judges.

## Measured overlap

Method: line-level `difflib` similarity per same-named text file,
local repos, 2026-12-26.

| File | Similarity | Note |
|---|---|---|
| `src/presets.ts` | 100% | identical — gateway/provider presets |
| `src/audit.ts` | 98.9% | leak-audit core reused |
| `src/socks.ts` | 94.7% | SOCKS5 client reused |
| `src/llm.ts` | 86.5% | LLM leg kept as secondary traffic class |
| `src/tunnel.ts` | 86.0% | nym-socks5-client lifecycle reused |
| `src/cli.ts` | 29.9% | adapted; `bnb` command family is new |
| `src/index.ts` | 31.3% | BNB exports are new |
| `README.md` | 20.4% | different product, docs, evidence |

Similarity-weighted, ~62% of AgentMix-BNB's `src/` lines trace to the
parent engine; ~20% is BNB-only code (`src/bnb.ts` +
`src/bnb-health.ts`), the rest is adapted CLI/index glue. Tests mirror
this: 29 reused suites + 23 BNB-specific tests (12 `bnb` + 11
`bnb-health`) = 52 passing.

## What is actually different

| Dimension | AgentMix (Nym Squad League) | AgentMix-BNB (BNB Privacy, Nym track) |
|---|---|---|
| User | AI agent calling LLM APIs | BNB agent/dApp polling BSC RPC + price APIs |
| Protected traffic | LLM chat completions | BSC JSON-RPC reads, BNB/USD price leg |
| Chain awareness | none | chainId 56 enforced on every head read |
| Endpoint policy | provider presets, any URL fetch | 4-endpoint allowlist; non-allowlisted RPC refused in code |
| Endpoint trust | n/a | `bnb health`: block-lag vs median of responders, stale (>30 blocks) and wrong-chain rejected, latency ranks survivors only, fail-closed pick |
| Receipts | exit-IP proof, leak audit | per-call transport-labelled receipts, mixnet coverage %, direct-vs-mixnet compare, health report |
| CLI | `check/audit/fetch/run` + LLM | `bnb presets/block/balance/price/agent-query/compare/health` + routing proof |
| Live evidence | Gemini PONG via mixnet, 2-exit rotation, `leaked: 0` | BSC block 141,319,739 via mixnet (exit 15.204.253.244), coverage 5/5, health 4/4 HEALTHY (direct leg, 2026-12-26) |
| Demo | docs page | BNB-branded demo site with coverage + endpoint-health panels |

## Why reuse is legitimate here

1. Same author, MIT license, origin disclosed in four places before
   judging (README "Origin, disclosed", NOTICE.md module map, PITCH,
   submission draft).
2. The hackathon asks for network privacy for BNB wallets/apps/agents;
   the new work is the BNB layer that makes the engine usable for that:
   allowlist, chain checks, health scoring, coverage receipts.
3. Parent evidence is always labelled "parent-project" and never
   presented as a fresh BNB run; BNB receipts stand on their own
   (`examples/live-*.json`).

## Remaining copy-paste risk, stated plainly

- A judge who only diffs `src/` will see a familiar engine. The
  defence is disclosure + the BNB layer + BNB-specific evidence, not
  pretending the engine is new.
- `src/llm.ts` + LLM presets are the weakest fit in this repo (parent
  baggage). They are kept as a labelled secondary traffic class; if
  judges push, removing them costs little.
- Branding is sibling-style by design (AgentMix → AgentMix-BNB);
  the BNB demo/README lead with BSC RPC, not LLM routing.
