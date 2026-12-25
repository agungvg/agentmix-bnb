# AgentMix-BNB — Demo / Video Pitch Script + X Post Draft

Record **after** the live rerun in POC-REPORT §4 so every number on
screen is a fresh mixnet receipt. Target length: 2–3 minutes.
Format: screen recording, terminal large font, demo page on phone or
split-screen. No voiceover claims that aren't visible on screen.

## Shot list

| # | Time | Screen | Say |
|---|---|---|---|
| 1 | 0:00 | Demo page hero (mobile width) | "BNB agents poll RPC from one IP all day. That leaks who you are, what you watch, and when you act. AgentMix-BNB routes that traffic through the Nym mixnet — or not at all." |
| 2 | 0:20 | Terminal: `bnb presets` | "Four allowlisted BSC endpoints. Anything else is rejected in code — no random RPC from a web page." |
| 3 | 0:35 | `bnb agent-query --json` | "One agent cycle: block, gas, BNB price, balance, exit-IP proof. Every leg labelled mixnet. Coverage: six of six, one hundred percent." (point at coverage + exitIp) |
| 4 | 1:05 | `bnb compare --json` | "Same block direct and via mixnet. Exit IP is not my IP. Latency is about ten times direct — fine for polling agents, and we say so." |
| 5 | 1:30 | `audit --out examples/live-audit`, open the .md | "Leak audit: sealed network namespace, direct DNS and TCP must fail inside it. Leaked: zero. Inconclusive would fail the audit — it fails closed." |
| 6 | 1:55 | Kill the tunnel / unset binary, rerun `bnb block` | "And if the mixnet is down? It fails. There is no clearnet fallback to leak through." (show exit 1) |
| 7 | 2:15 | README architecture + NOTICE | "Built on my AgentMix router from the Nym Squad League, disclosed in NOTICE. The BNB layer is new for this hackathon. MIT, no keys held, three commands to try it." |
| 8 | 2:35 | Demo page footer / repo | "AgentMix-BNB. Your agent's traffic goes through the mixnet, or it does not go at all." |

## Recording checklist

- [ ] Live rerun receipts saved (`examples/live-*.json`, audit `leaked: 0`)
- [ ] Terminal font ≥ 16px, dark background, window ~120 cols
- [ ] No keys/seeds/IPs of personal machines on screen (exit IPs are fine)
- [ ] Demo page checked at phone width before recording
- [ ] Numbers spoken = numbers on screen, same run

## X post draft (post only on Lyso's tap, after live rerun + deploy)

```
Your BNB agent leaks its IP, timing and intent on every RPC call.

AgentMix-BNB routes BSC RPC + price/API traffic through the @nymproject
mixnet — fresh identity per task, no clearnet fallback, receipt for
every call, leak audit: leaked: 0.

Built for the BNB Privacy Hackathon, Nym track.
Code: <repo link>
Demo: <website link>
Video: <video link>
```

Alt short version:

```
BNB agent traffic → Nym mixnet → BSC RPC. No clearnet fallback.
Coverage receipt 5/5, audit leaked: 0, exit IP ≠ my IP.
AgentMix-BNB for the BNB Privacy Hackathon (Nym track): <links>
```
