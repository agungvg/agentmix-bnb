#!/usr/bin/env bash
# One-command reproducible demo: build, test, live mixnet receipts.
set -euo pipefail
npm ci && npm run build && npm test
: "${MIXAGENT_NYM_BIN:?set MIXAGENT_NYM_BIN to official nym-socks5-client binary}"
node dist/cli.js bnb presets --json
node dist/cli.js check --json
node dist/cli.js bnb agent-query --json
node dist/cli.js bnb compare --json
node dist/cli.js audit --out examples/live-audit
