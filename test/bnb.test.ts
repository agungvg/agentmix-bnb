import { describe, expect, it } from 'vitest';
import {
  BSC_RPC_PRESETS, assertAllowlistedRpc, buildJsonRpc, decodeHead,
  getBscRpcPreset, hexToNumber, mixnetCoverage, parseBnbPrice,
  parseJsonRpcResult, weiHexToBnb,
} from '../src/bnb.js';
import { parseArgs } from '../src/cli.js';

describe('BSC RPC allowlist', () => {
  it('has exactly the four allowlisted endpoints', () => {
    expect(BSC_RPC_PRESETS.map((r) => r.name)).toEqual(
      ['dataseed1', 'dataseed2', 'publicnode', 'bnbchain']);
    expect(BSC_RPC_PRESETS.map((r) => r.url)).toEqual([
      'https://bsc-dataseed1.binance.org',
      'https://bsc-dataseed2.binance.org',
      'https://bsc-rpc.publicnode.com',
      'https://bsc-dataseed.bnbchain.org',
    ]);
  });
  it('rejects non-allowlisted endpoints (no arbitrary RPC)', () => {
    expect(() => assertAllowlistedRpc('https://evil.example/rpc')).toThrow(/allowlist/);
    expect(() => getBscRpcPreset('random')).toThrow(/allowlisted/);
  });
});

describe('JSON-RPC shaping', () => {
  it('builds well-formed requests with unique ids', () => {
    const a = buildJsonRpc('eth_blockNumber');
    const b = buildJsonRpc('eth_chainId');
    expect(a.jsonrpc).toBe('2.0');
    expect(a.params).toEqual([]);
    expect(b.id).toBeGreaterThan(a.id);
  });
  it('parses results and throws on RPC errors / garbage', () => {
    expect(parseJsonRpcResult<string>('{"jsonrpc":"2.0","id":1,"result":"0x38"}')).toBe('0x38');
    expect(() => parseJsonRpcResult('{"error":{"code":-32601,"message":"nope"}}')).toThrow(/-32601/);
    expect(() => parseJsonRpcResult('not json')).toThrow(/non-JSON/);
    expect(() => parseJsonRpcResult('{"id":1}')).toThrow(/no result/);
  });
});

describe('decoding', () => {
  it('hex quantities', () => {
    expect(hexToNumber('0x38')).toBe(56);
    expect(() => hexToNumber('56')).toThrow(/hex/);
  });
  it('wei -> BNB exact, no float drift', () => {
    expect(weiHexToBnb('0x0')).toBe('0');
    expect(weiHexToBnb('0xde0b6b3a7640000')).toBe('1'); // 1e18 wei
    expect(weiHexToBnb('0x6f05b59d3b20000')).toBe('0.5');
    expect(weiHexToBnb('0x1')).toBe('0.000000000000000001');
  });
  it('head decode flags wrong chain', () => {
    const ok = decodeHead('0x38', '0x2a', '0x3b9aca00');
    expect(ok).toMatchObject({ chainId: 56, chainIdOk: true, blockNumber: 42, gasPriceGwei: '1' });
    expect(decodeHead('0x1', '0x2a', '0x0').chainIdOk).toBe(false);
  });
  it('price parse', () => {
    expect(parseBnbPrice('{"binancecoin":{"usd":612.34}}')).toBe(612.34);
    expect(() => parseBnbPrice('{"binancecoin":{}}')).toThrow(/binancecoin/);
  });
});

describe('mixnet coverage accounting', () => {
  it('counts routed vs direct legs', () => {
    expect(mixnetCoverage([
      { label: 'rpc', transport: 'mixnet' },
      { label: 'price', transport: 'mixnet' },
      { label: 'probe', transport: 'direct' },
    ])).toEqual({ total: 3, viaMixnet: 2, direct: 1, coveragePct: 66.7 });
    expect(mixnetCoverage([]).coveragePct).toBe(0);
  });
});

describe('CLI parsing', () => {
  it('bnb subcommands + flags', () => {
    const o = parseArgs(['bnb', 'agent-query', '--rpc', 'publicnode', '--json']);
    expect(o.command).toBe('bnb');
    expect(o.sub).toBe('agent-query');
    expect(o.rpc).toBe('publicnode');
    expect(o.json).toBe(true);
    expect(o.direct).toBe(false); // mixnet is the default, always
  });
  it('--direct is opt-in and explicit', () => {
    expect(parseArgs(['bnb', 'block', '--direct']).direct).toBe(true);
    expect(parseArgs(['bnb', 'block']).direct).toBe(false);
  });
  it('run passes command after --', () => {
    expect(parseArgs(['run', '--', 'curl', '-s', 'https://example.com']).positional)
      .toEqual(['curl', '-s', 'https://example.com']);
  });
});
