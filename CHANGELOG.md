# Changelog

## 0.2.0 — 2026-12-26 (local, unpublished)
- New: `src/bnb-health.ts` — BSC endpoint health scoring (chainId 56 +
  block-lag vs median of allowlisted responders, latency ranks only
  survivors, fail-closed pick) + `bnb health` CLI + 11 tests.
- New: `DIFFERENTIATION.md` — measured overlap vs parent AgentMix and
  what is new BNB substance.
- Web demo: endpoint-health panel. package.json homepage corrected to
  this repo.

## 0.1.0 — 2026-12-25
- BNB Privacy Hackathon (Nym track) build.
- New: `src/bnb.ts` — allowlisted BSC RPC presets, JSON-RPC via mixnet,
  BNB price leg, coverage accounting.
- New: `bnb presets|block|balance|price|agent-query|compare` CLI family.
- New: static demo page (`web/`), branding, README/PITCH/POC-REPORT/
  DEMO-SCRIPT/NOTICE, CI workflow.
- Reused (MIT, disclosed in NOTICE.md): AgentMix transport + audit core.
- Evidence: 41 tests pass, tsc clean, real BSC head read direct leg
  (block 141,318,159); mixnet fail-closed proven in sandbox; fresh
  mixnet receipt pending one run on a normal network (POC-REPORT §4).
