# AgentMix-BNB — Proof-of-Concept Report

Build date: 2026-12-25 (WIB). Status: **local build + draft only** —
registered for the hackathon 2026-12-25; not yet submitted, pushed,
deployed or posted (each needs Lyso tap).

## 1. Track requirements — what is verified, what is not

Verified 2026-12-25 from the BNB Chain blog announcement
(https://www.bnbchain.org/en/blog/introducing-the-bnb-chain-privacy-hackathon-with-65-000-in-base-prizes)
and corroborating coverage (bsc.news, bscdaily.news):

- Hackathon runs online **15 Dec 2026 12:00 UTC – 15 Jan 2027 23:59 UTC**
  (16 Jan 2027 06:59 WIB), nine partner tracks, $65,000 base prizes.
- **Nym track: $10,000, "Network Privacy for Wallets, Apps and Agents"** —
  "Build a BNB Chain wallet, dApp or agent that routes its network
  traffic through the Nym mixnet, then demonstrate that the routing works."
- Every submission needs **4 links**: codebase, app website, X post
  introducing the product, video pitch. Registration/submission on HackQuest.
- Judging is per-track; for Nym it weighs **mixnet coverage and routing
  evidence** (BNB blog). BSCDaily's summary adds: network-flow coverage,
  evidence of correct routing, end-to-end functionality, use of the BNB
  ecosystem. Judging ends 22 Jan 2027 23:59 UTC.

**Unverified:** the Nym track detail page on HackQuest itself (full
brief, any extra evidence format, team/eligibility rules, whether
pre-existing code must be declared in a specific field) was not in the
fetched text. Check it in the signed-in browser before submitting;
this build already discloses its AgentMix origin in README/NOTICE/PITCH
so either answer is covered.

## 2. Criteria-coverage table

| Criterion | How this build answers it | Evidence |
|---|---|---|
| Mixnet / network-flow coverage | All agent legs (RPC reads, price API, exit proof) via mixnet; coverage receipt labels each leg; sole clearnet path is labelled comparison probe | `src/bnb.ts` `mixnetCoverage`, `bnb agent-query`, `test/bnb.test.ts` |
| Routing evidence | Exit-IP proof commands; per-call transport-labelled receipts; leak audit fail-closed | `check`, `bnb compare`, `audit`; parent live audit `leaked: 0`, exits 15.204.253.244 / 40.160.137.75 (AgentMix M2 §5/§5.1) |
| End-to-end functionality | CLI + library + demo page; live mixnet agent-query; 41 tests; tsc clean | block 141,319,739, coverage 5/5, exit 15.204.253.244, audit leaked: 0 (`examples/live-*.json`); `npm test` |
| BNB ecosystem fit | BSC allowlist + chainId 0x38 checks, BNB price leg, agent-cycle command shape | `src/bnb.ts`, `bnb presets` |
| Privacy impact | IP + timing pattern hidden; SOCKS5h DNS-by-exit; identity rotation | `src/socks.ts`, `--rotate` |
| UX / demo quality | One-command demo, mobile static page, copy buttons, readable receipts | `web/`, `assets/screenshot-demo.png` |
| Documentation | README, PITCH, this report, DEMO-SCRIPT, NOTICE, CONTRIBUTING, SECURITY, CHANGELOG, CI | repo root + `.github/workflows/ci.yml` |
| Honest limits | Latency, no-signing scope, origin disclosure — all stated up front | README §Limits, PITCH, §4 below |

## 3. Smoke results (real, 2026-12-25 ~08:09–08:11 WIB)

| Run | Result |
|---|---|
| `npm run build` + `tsc --noEmit` | clean |
| `npm test` (vitest) | **41 passed / 5 files** (12 new BNB tests + 29 reused AgentMix suites) |
| `bnb presets` | 4 allowlisted endpoints listed |
| `bnb block --direct --json` (dataseed1) | block **141,318,159**, chainId 56 (`0x38`), gas 0.05 gwei, HTTP 200 — `examples/smoke-direct-block.json` |
| `bnb block --direct --rpc publicnode` | block 141,318,169, chainId 56 — `examples/smoke-direct-block-publicnode.json` |
| `bnb block` (mixnet, binary not on PATH) | **exit 1**, ENOENT, one fresh-identity retry, **no direct fallback** — `examples/smoke-mixnet-attempt.txt` |
| `MIXAGENT_NYM_BIN=<m0 binary> bnb block` | binary runs (build 2026-11-24), nym-api reports 639 gateways, gateway websocket blocked by sandbox DNS proxy → **exit 1 after retry, fail-closed** — `examples/smoke-mixnet-block.stderr.txt` |
| `check --gateway-hostname mainnet-gateway1.nymte.ch` | same sandbox block, exit 1 — `examples/smoke-mixnet-check-fallback.txt` |
| Leftover processes | none |

Parent-project live evidence (AgentMix, InstaBox hermes-lab, 2026-11-30,
labelled as such everywhere): audit `leaked: 0` (all gating probes pass),
exit 15.204.253.244 ≠ direct 34.215.243.36, second exit 40.160.137.75 via
us-node3, mixnet TTFB mean ~2.00 s vs direct ~0.20 s (10 runs each).

## 4. Sandbox limitation (historical) and the rerun that closed it

This VM's DNS proxy intercepts outbound DNS/websockets, so the Nym
gateway connection cannot complete here — proven twice above, both
times fail-closed with zero clearnet fallback. Before submitting, run
once on a normal network (home connection or a box like hermes-lab):

```sh
export MIXAGENT_NYM_BIN=/path/to/nym-socks5-client
node dist/cli.js bnb agent-query --json > examples/live-agent-query.json
node dist/cli.js bnb compare --json     > examples/live-compare.json
node dist/cli.js audit --out examples/live-audit
node dist/cli.js check --json           > examples/live-check.json
```

Pass bar was met 2026-12-25 (§6): agent-query coverage 5/5 = 100%,
compare exit ≠ direct, audit `leaked: 0`. README/PITCH/demo numbers
use those receipts; video recorded from DEMO-SCRIPT.md.

## 5. Submission kit checklist (4 links)

| Link | State |
|---|---|
| Codebase | Local repo ready; push = Lyso tap (new repo or agentmix monorepo decision) |
| App website | `web/` static, deploy-ready; deploy = Lyso tap |
| X post | Draft in DEMO-SCRIPT.md; post = Lyso tap |
| Video pitch | `docs/demo.mp4` recorded (2:18, 1080p, TTS + captions); upload = Lyso tap |

## 6. Gap closed — fresh live receipt (2026-12-25)

Route: GitHub Actions, private repo `agungvg/agentmix-bnb-evidence`
(Lyso standing Actions final-gate rule). CI run 51700941305 success;
evidence run **51700944280 success**
(https://github.com/agungvg/agentmix-bnb-evidence/actions/runs/51700944280).
First evidence run 51700613194: receipts OK, audit leaked:0 but
sealed-namespace inconclusive (`unshare` uid_map blocked by runner
AppArmor userns restriction) — fixed in workflow
(`kernel.apparmor_restrict_unprivileged_userns=0`), rerun PASS.

Fresh receipts in `examples/live-*.json`: check exit 15.204.253.244 ≠
direct 172.170.45.175; agent-query block 141,319,739 chainId 56,
BNB $463.69, coverage 5/5=100%; compare direct 255ms vs mixnet
8,374ms exit≠direct; audit **leaked: 0 PASS** all gating probes.

Criteria table update: routing evidence + coverage now fresh BNB-specific
(not only parent AgentMix). Exceeds-standard additions: scripts/demo.sh
one-command reproduction, alternatives comparison, threat model,
roadmap milestones, PQ honest section (README/PITCH).
