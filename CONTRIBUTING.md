# Contributing

Thanks for looking. This is a small, dependency-free TypeScript project.

## Setup
```sh
npm ci && npm run build && npm test
```
Node >= 20. Live mixnet runs need the official `nym-socks5-client`
binary on PATH or `MIXAGENT_NYM_BIN` set.

## Rules that are not negotiable
- **Fail-closed.** No code path may fall back to a direct connection.
  The only clearnet code is the labelled comparison probe
  (`bscRpcDirect`, receipts carry `direct: true`).
- **Allowlist only.** New BSC endpoints need a named operator and a
  test; arbitrary RPC URLs stay rejected.
- **Receipts stay honest.** Transport labels, latency and coverage
  numbers come from real runs, dated. Never edit a receipt by hand.
- **Tests first.** `npm test` + `tsc --noEmit` green before any PR.

## Style
Strict TypeScript, no runtime dependencies, comments explain *why*.
Keep the demo page dependency-free static HTML/CSS/JS.
