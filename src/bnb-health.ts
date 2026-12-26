// BSC endpoint health — new BNB-specific substance for AgentMix-BNB
// (BNB Privacy Hackathon, Nym track). AgentMix (parent) has no chain
// concept at all; this module is the BNB layer's own safety logic.
//
// Why it exists: an agent that picks a BSC RPC by speed alone can be fed
// a stale or wrong-chain endpoint and act on old state. The rule here is
// the operator rule, encoded: an endpoint is only trusted when
//   1. it is on the allowlist (src/bnb.ts),
//   2. it answers chainId 56 (0x38),
//   3. its block height is within MAX_BLOCK_LAG of the median height of
//      the responding allowlisted endpoints (drops stale/forked nodes),
// and only then is latency allowed to rank the survivors.
// Fail-closed: if no endpoint is healthy, pickBestEndpoint throws.
// There is no "just use the fastest / just go direct" path.

import { BSC_CHAIN_ID, BSC_RPC_PRESETS, type BscRpcPreset } from './bnb.js';

/** Max blocks behind the median responder height before an endpoint is stale. */
export const MAX_BLOCK_LAG = 30;

export type EndpointVerdict =
  | 'HEALTHY'
  | 'STALE'
  | 'WRONG_CHAIN'
  | 'UNREACHABLE'
  | 'NOT_ALLOWLISTED';

export interface EndpointSample {
  /** Preset name, e.g. "dataseed1". */
  name: string;
  url: string;
  /** eth_chainId answer, or null when the probe failed. */
  chainId: number | null;
  /** eth_blockNumber answer, or null when the probe failed. */
  blockNumber: number | null;
  /** Round-trip of the probe in ms, or null when it failed. */
  latencyMs: number | null;
  /** Probe error message, when unreachable. */
  error?: string;
}

export interface ScoredEndpoint extends EndpointSample {
  verdict: EndpointVerdict;
  /** Blocks behind the median responder height (null if not measurable). */
  blockLag: number | null;
  /** Human-readable reason, safe to log in a receipt. */
  reason: string;
}

export interface HealthReport {
  chainId: number;
  maxBlockLag: number;
  /** Median block height across chain-correct responders (null if none). */
  medianBlock: number | null;
  endpoints: ScoredEndpoint[];
  /** Healthy endpoints, fastest first. Empty means: do not send traffic. */
  healthy: ScoredEndpoint[];
  /** Name of the endpoint an agent should use, or null (fail-closed). */
  recommended: string | null;
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[mid]
    : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

/**
 * Score probe samples from the allowlisted BSC endpoints.
 * Pure function: probing (mixnet or labelled direct) happens in the CLI,
 * the trust decision happens here and is unit-tested.
 */
export function scoreEndpoints(
  samples: EndpointSample[],
  maxBlockLag: number = MAX_BLOCK_LAG,
): HealthReport {
  const allowlisted = new Map(BSC_RPC_PRESETS.map((p) => [p.url, p]));
  const chainCorrect = samples.filter(
    (s) => allowlisted.has(s.url) && s.chainId === BSC_CHAIN_ID && s.blockNumber !== null,
  );
  const medianBlock = median(chainCorrect.map((s) => s.blockNumber as number));

  const endpoints: ScoredEndpoint[] = samples.map((s) => {
    if (!allowlisted.has(s.url)) {
      return { ...s, verdict: 'NOT_ALLOWLISTED', blockLag: null,
        reason: 'endpoint is not on the BSC allowlist — never dialled' };
    }
    if (s.chainId === null || s.blockNumber === null) {
      return { ...s, verdict: 'UNREACHABLE', blockLag: null,
        reason: s.error ? `probe failed: ${s.error}` : 'probe failed' };
    }
    if (s.chainId !== BSC_CHAIN_ID) {
      return { ...s, verdict: 'WRONG_CHAIN', blockLag: null,
        reason: `chainId ${s.chainId} != ${BSC_CHAIN_ID} (BSC mainnet)` };
    }
    const blockLag = medianBlock === null ? 0 : medianBlock - s.blockNumber;
    if (blockLag > maxBlockLag) {
      return { ...s, verdict: 'STALE', blockLag,
        reason: `${blockLag} blocks behind median ${medianBlock} (limit ${maxBlockLag}) — stale or forked` };
    }
    return { ...s, verdict: 'HEALTHY', blockLag,
      reason: `chainId ok, ${Math.abs(blockLag)} blocks from median` };
  });

  const healthy = endpoints
    .filter((e) => e.verdict === 'HEALTHY')
    .sort((a, b) => (a.latencyMs ?? Infinity) - (b.latencyMs ?? Infinity));

  return {
    chainId: BSC_CHAIN_ID,
    maxBlockLag,
    medianBlock,
    endpoints,
    healthy,
    recommended: healthy[0]?.name ?? null,
  };
}

/**
 * The endpoint an agent may use, or a thrown error. Fail-closed by
 * design: "no healthy allowlisted endpoint" must stop the agent, not
 * silently downgrade it to an unvetted or direct endpoint.
 */
export function pickBestEndpoint(report: HealthReport): BscRpcPreset {
  const best = report.healthy[0];
  if (!best) {
    const summary = report.endpoints
      .map((e) => `${e.name}=${e.verdict}`)
      .join(', ');
    throw new Error(
      `no healthy allowlisted BSC endpoint (${summary}) — refusing to route agent traffic`,
    );
  }
  const preset = BSC_RPC_PRESETS.find((p) => p.name === best.name);
  if (!preset) throw new Error(`healthy endpoint ${best.name} is not a known preset`);
  return preset;
}

/** One-line-per-endpoint receipt a judge/agent can audit. */
export function renderHealthReport(report: HealthReport): string {
  const lines = report.endpoints.map((e) => {
    const block = e.blockNumber === null ? 'block ?' : `block ${e.blockNumber}`;
    const lag = e.blockLag === null ? '' : ` lag ${e.blockLag}`;
    const lat = e.latencyMs === null ? '' : ` ${e.latencyMs} ms`;
    return `${e.name.padEnd(12)} ${e.verdict.padEnd(15)} ${block}${lag}${lat} — ${e.reason}`;
  });
  lines.push(
    report.recommended
      ? `recommended: ${report.recommended} (fastest healthy; median block ${report.medianBlock})`
      : 'recommended: NONE — fail-closed, do not send agent traffic',
  );
  return lines.join('\n');
}
