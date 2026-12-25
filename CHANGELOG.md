# Changelog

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
