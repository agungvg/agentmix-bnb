# NOTICE — origin and attribution

AgentMix-BNB is built for the **BNB Privacy Hackathon, Nym track**
("Network Privacy for Wallets, Apps and Agents", $10,000; 15 Dec 2026 –
15 Jan 2027, submissions close 15 Jan 2027 23:59 UTC).

**Pre-existing base, disclosed honestly:** the transport and audit core is
reused from **AgentMix**, the author's earlier Nym Squad League project
(MIT, https://github.com/agungvg/agentmix, v0.2.0). Copied modules, same
author, same MIT licence:

| Module | Origin |
|---|---|
| `src/socks.ts` | AgentMix — dependency-free SOCKS5 client |
| `src/tunnel.ts` | AgentMix — `nym-socks5-client` lifecycle |
| `src/presets.ts` | AgentMix — gateway/provider/LLM presets |
| `src/audit.ts` | AgentMix — sealed-namespace leak audit |
| `src/llm.ts` | AgentMix — LLM call over the tunnel |
| `test/{socks,tunnel,presets,audit}.test.ts` | AgentMix test suites |
| `src/cli.ts` | Adapted from AgentMix `mixagent` CLI; `bnb` family is new |

**New for this hackathon:** `src/bnb.ts` (allowlisted BSC RPC presets,
JSON-RPC over mixnet, BNB price leg, coverage accounting), the
`bnb block|balance|price|agent-query|compare|presets` CLI family,
`test/bnb.test.ts`, the demo website (`web/`), branding, and all
hackathon documentation (README/PITCH/POC-REPORT/DEMO-SCRIPT).

Live mixnet evidence cited from AgentMix (M0–M2, 2026-11-30, InstaBox
hermes-lab) is labelled as parent-project evidence wherever it appears.
It is never presented as a fresh AgentMix-BNB run.
