import { describe, expect, it } from 'vitest';
import {
  MAX_BLOCK_LAG, pickBestEndpoint, renderHealthReport, scoreEndpoints,
  type EndpointSample,
} from '../src/bnb-health.js';
import { BSC_RPC_PRESETS } from '../src/bnb.js';

const url = (name: string) => BSC_RPC_PRESETS.find((p) => p.name === name)!.url;
const sample = (name: string, over: Partial<EndpointSample> = {}): EndpointSample => ({
  name, url: url(name), chainId: 56, blockNumber: 141_319_797, latencyMs: 800, ...over,
});

describe('scoreEndpoints (BSC endpoint health)', () => {
  it('marks chain-correct, in-sync endpoints HEALTHY and ranks by latency', () => {
    const report = scoreEndpoints([
      sample('dataseed1', { latencyMs: 900 }),
      sample('publicnode', { latencyMs: 400, blockNumber: 141_319_799 }),
      sample('dataseed2', { latencyMs: 700, blockNumber: 141_319_798 }),
    ]);
    expect(report.healthy.map((e) => e.name)).toEqual(['publicnode', 'dataseed2', 'dataseed1']);
    expect(report.recommended).toBe('publicnode');
    expect(report.medianBlock).toBe(141_319_798);
  });

  it('rejects a stale endpoint even when it is the fastest', () => {
    const report = scoreEndpoints([
      sample('dataseed1', { latencyMs: 2000 }),
      sample('publicnode', { latencyMs: 50, blockNumber: 141_319_797 - MAX_BLOCK_LAG - 500 }),
      sample('dataseed2', { latencyMs: 2100 }),
    ]);
    const stale = report.endpoints.find((e) => e.name === 'publicnode')!;
    expect(stale.verdict).toBe('STALE');
    expect(report.recommended).toBe('dataseed1');
  });

  it('rejects wrong-chain answers (chainId != 56)', () => {
    const report = scoreEndpoints([
      sample('dataseed1'),
      sample('bnbchain', { chainId: 97, latencyMs: 10 }),
    ]);
    expect(report.endpoints.find((e) => e.name === 'bnbchain')!.verdict).toBe('WRONG_CHAIN');
    expect(report.recommended).toBe('dataseed1');
  });

  it('marks failed probes UNREACHABLE with the error in the reason', () => {
    const report = scoreEndpoints([
      sample('dataseed1', { chainId: null, blockNumber: null, latencyMs: null, error: 'tunnel down' }),
      sample('publicnode'),
    ]);
    const dead = report.endpoints.find((e) => e.name === 'dataseed1')!;
    expect(dead.verdict).toBe('UNREACHABLE');
    expect(dead.reason).toContain('tunnel down');
  });

  it('never trusts a non-allowlisted endpoint, however healthy it looks', () => {
    const report = scoreEndpoints([
      { name: 'evil', url: 'https://rpc.example.com', chainId: 56, blockNumber: 141_319_797, latencyMs: 1 },
      sample('dataseed1'),
    ]);
    expect(report.endpoints[0].verdict).toBe('NOT_ALLOWLISTED');
    expect(report.recommended).toBe('dataseed1');
  });

  it('median ignores wrong-chain heights so one liar cannot shift the bar', () => {
    const report = scoreEndpoints([
      sample('dataseed1', { blockNumber: 1000 }),
      sample('dataseed2', { blockNumber: 1002 }),
      sample('bnbchain', { chainId: 1, blockNumber: 999_999_999 }),
    ]);
    expect(report.medianBlock).toBe(1001);
    expect(report.healthy).toHaveLength(2);
  });
});

describe('pickBestEndpoint (fail-closed)', () => {
  it('returns the recommended allowlisted preset', () => {
    const report = scoreEndpoints([sample('publicnode', { latencyMs: 300 }), sample('dataseed1')]);
    expect(pickBestEndpoint(report).name).toBe('publicnode');
  });

  it('throws when nothing is healthy — no direct/unvetted fallback', () => {
    const report = scoreEndpoints([
      sample('dataseed1', { chainId: null, blockNumber: null, latencyMs: null, error: 'down' }),
      sample('publicnode', { chainId: 97 }),
    ]);
    expect(report.recommended).toBeNull();
    expect(() => pickBestEndpoint(report)).toThrow(/refusing to route/);
  });

  it('throws on an empty sample set', () => {
    expect(() => pickBestEndpoint(scoreEndpoints([]))).toThrow(/no healthy/);
  });
});

describe('renderHealthReport', () => {
  it('renders verdicts and the recommendation as an auditable receipt', () => {
    const text = renderHealthReport(scoreEndpoints([sample('dataseed1'), sample('publicnode', { latencyMs: 300 })]));
    expect(text).toContain('HEALTHY');
    expect(text).toContain('recommended: publicnode');
  });

  it('says fail-closed when there is no recommendation', () => {
    const text = renderHealthReport(scoreEndpoints([]));
    expect(text).toContain('fail-closed');
  });
});
