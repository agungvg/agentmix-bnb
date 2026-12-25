// BNB Chain layer for AgentMix-BNB (new code for the BNB Privacy Hackathon,
// Nym track). Routes a BNB agent's / dApp's network traffic — BSC JSON-RPC
// reads and price/API calls — through the Nym mixnet.
//
// Fail-closed contract, inherited from AgentMix: a mixnet call either goes
// through the SOCKS5 tunnel (src/socks.ts, hostname resolved by the exit)
// or it throws. There is no code path here that silently retries direct.
// The ONLY direct calls in this file are the explicitly-labelled comparison
// probes (`direct: true` in receipts) used to prove exit-IP / latency delta.

import { socksFetch } from './socks.js';

/** BSC mainnet chain id (0x38). Every RPC answer is sanity-checked. */
export const BSC_CHAIN_ID = 56;
export const BSC_CHAIN_ID_HEX = '0x38';

export interface BscRpcPreset {
  name: string;
  url: string;
  operator: string;
}

/**
 * Allowlisted public BSC RPC endpoints — the only four this project will
 * ever dial. Same allowlist the operator uses in production tooling:
 * chainId + block-height sanity before trusting an answer, never
 * speed alone, and never an endpoint copied from a random web page.
 */
export const BSC_RPC_PRESETS: BscRpcPreset[] = [
  { name: 'dataseed1', url: 'https://bsc-dataseed1.binance.org', operator: 'BNB Chain (Binance dataseed)' },
  { name: 'dataseed2', url: 'https://bsc-dataseed2.binance.org', operator: 'BNB Chain (Binance dataseed)' },
  { name: 'publicnode', url: 'https://bsc-rpc.publicnode.com', operator: 'PublicNode (Allnodes)' },
  { name: 'bnbchain', url: 'https://bsc-dataseed.bnbchain.org', operator: 'BNB Chain (bnbchain.org dataseed)' },
];

export function getBscRpcPreset(name: string): BscRpcPreset {
  const p = BSC_RPC_PRESETS.find((r) => r.name === name.toLowerCase());
  if (!p) {
    throw new Error(
      `unknown BSC RPC preset "${name}" (allowlisted: ${BSC_RPC_PRESETS.map((r) => r.name).join(', ')})`,
    );
  }
  return p;
}

/** Reject anything that is not on the allowlist — no arbitrary RPC URLs. */
export function assertAllowlistedRpc(url: string): BscRpcPreset {
  const p = BSC_RPC_PRESETS.find((r) => r.url === url.replace(/\/$/, ''));
  if (!p) throw new Error(`RPC endpoint not on the allowlist: ${url}`);
  return p;
}

export interface JsonRpcRequest {
  jsonrpc: '2.0';
  id: number;
  method: string;
  params: unknown[];
}

let nextId = 1;
export function buildJsonRpc(method: string, params: unknown[] = []): JsonRpcRequest {
  return { jsonrpc: '2.0', id: nextId++, method, params };
}

/** Parse a JSON-RPC response body; throws on RPC error or malformed body. */
export function parseJsonRpcResult<T = unknown>(body: string): T {
  let json: { result?: T; error?: { code?: number; message?: string } };
  try {
    json = JSON.parse(body);
  } catch {
    throw new Error(`RPC returned non-JSON body: ${body.slice(0, 120)}`);
  }
  if (json.error) {
    throw new Error(`RPC error ${json.error.code ?? ''}: ${json.error.message ?? 'unknown'}`);
  }
  if (!('result' in json)) throw new Error('RPC response has no result field');
  return json.result as T;
}

export function hexToNumber(hex: string): number {
  if (!/^0x[0-9a-fA-F]+$/.test(hex)) throw new Error(`not a hex quantity: ${hex}`);
  return parseInt(hex, 16);
}

/** Wei (hex) -> BNB decimal string, exact (BigInt, no float rounding). */
export function weiHexToBnb(hex: string): string {
  if (!/^0x[0-9a-fA-F]+$/.test(hex)) throw new Error(`not a hex quantity: ${hex}`);
  const wei = BigInt(hex);
  const whole = wei / 10n ** 18n;
  const frac = (wei % 10n ** 18n).toString().padStart(18, '0').replace(/0+$/, '');
  return frac ? `${whole}.${frac}` : `${whole}`;
}

export type Transport = 'mixnet' | 'direct';

export interface RpcReceipt<T = unknown> {
  transport: Transport;
  /** true only for the explicit comparison probe — never a fallback. */
  direct: boolean;
  rpc: string;
  rpcUrl: string;
  method: string;
  result: T;
  httpStatus: number;
  ttfbMs: number;
  totalMs: number;
  at: string;
}

export interface BnbCallOptions {
  socksHost?: string;
  socksPort?: number;
  timeoutMs?: number;
}

/**
 * One BSC JSON-RPC call through the Nym mixnet tunnel.
 * Throws if the tunnel is down — by design there is no direct retry.
 */
export async function bscRpcViaMixnet<T = unknown>(
  preset: BscRpcPreset,
  method: string,
  params: unknown[] = [],
  o: BnbCallOptions = {},
): Promise<RpcReceipt<T>> {
  assertAllowlistedRpc(preset.url);
  const req = buildJsonRpc(method, params);
  const res = await socksFetch(preset.url, o.socksHost ?? '127.0.0.1', o.socksPort ?? 1080, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(req),
    timeoutMs: o.timeoutMs ?? 120_000,
  });
  if (res.status !== 200) throw new Error(`${preset.name} RPC HTTP ${res.status} via mixnet`);
  return {
    transport: 'mixnet', direct: false, rpc: preset.name, rpcUrl: preset.url,
    method, result: parseJsonRpcResult<T>(res.body.toString('utf8')),
    httpStatus: res.status, ttfbMs: res.ttfbMs, totalMs: res.totalMs,
    at: new Date().toISOString(),
  };
}

/**
 * The same call direct (clearnet). Exists ONLY as the labelled comparison
 * leg of `bnb compare` / smoke tests, so a judge can see the delta.
 * Agent traffic must use bscRpcViaMixnet.
 */
export async function bscRpcDirect<T = unknown>(
  preset: BscRpcPreset,
  method: string,
  params: unknown[] = [],
  o: BnbCallOptions = {},
): Promise<RpcReceipt<T>> {
  assertAllowlistedRpc(preset.url);
  const req = buildJsonRpc(method, params);
  const started = Date.now();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), o.timeoutMs ?? 30_000);
  try {
    const res = await fetch(preset.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req),
      signal: ctrl.signal,
    });
    const totalMs = Date.now() - started;
    if (!res.ok) throw new Error(`${preset.name} RPC HTTP ${res.status} direct`);
    return {
      transport: 'direct', direct: true, rpc: preset.name, rpcUrl: preset.url,
      method, result: parseJsonRpcResult<T>(await res.text()),
      httpStatus: res.status, ttfbMs: totalMs, totalMs,
      at: new Date().toISOString(),
    };
  } finally {
    clearTimeout(timer);
  }
}

export interface BscHead {
  chainId: number;
  chainIdOk: boolean;
  blockNumber: number;
  gasPriceWei: string;
  gasPriceGwei: string;
}

/** Decode + sanity-check the three head reads (chainId must be 0x38). */
export function decodeHead(chainIdHex: string, blockHex: string, gasHex: string): BscHead {
  const chainId = hexToNumber(chainIdHex);
  const gasWei = BigInt(gasHex);
  return {
    chainId,
    chainIdOk: chainId === BSC_CHAIN_ID,
    blockNumber: hexToNumber(blockHex),
    gasPriceWei: gasWei.toString(),
    gasPriceGwei: (Number(gasWei) / 1e9).toString(),
  };
}

export interface AgentQuery {
  kind: 'block' | 'balance' | 'gas' | 'price';
  /** Human one-liner an agent would log / act on. */
  summary: string;
  data: Record<string, unknown>;
}

/**
 * The queries a BNB trading / monitoring agent actually makes, shaped as
 * one call each. `price` reads BNB/USD from a public price API — the
 * second traffic class (off-chain API) that leaks agent intent today.
 */
export const PRICE_API_URL =
  'https://api.coingecko.com/api/v3/simple/price?ids=binancecoin&vs_currencies=usd';

export function parseBnbPrice(body: string): number {
  const json = JSON.parse(body) as { binancecoin?: { usd?: number } };
  const usd = json.binancecoin?.usd;
  if (typeof usd !== 'number' || !(usd > 0)) throw new Error('price API: no binancecoin.usd');
  return usd;
}

export async function bnbPriceViaMixnet(o: BnbCallOptions = {}): Promise<{
  transport: 'mixnet'; direct: false; usd: number; httpStatus: number;
  ttfbMs: number; totalMs: number; at: string;
}> {
  const res = await socksFetch(PRICE_API_URL, o.socksHost ?? '127.0.0.1', o.socksPort ?? 1080, {
    timeoutMs: o.timeoutMs ?? 120_000,
  });
  if (res.status !== 200) throw new Error(`price API HTTP ${res.status} via mixnet`);
  return {
    transport: 'mixnet', direct: false,
    usd: parseBnbPrice(res.body.toString('utf8')),
    httpStatus: res.status, ttfbMs: res.ttfbMs, totalMs: res.totalMs,
    at: new Date().toISOString(),
  };
}

/** Mixnet coverage accounting: what fraction of agent traffic is routed. */
export interface CoverageEntry { label: string; transport: Transport }
export function mixnetCoverage(entries: CoverageEntry[]): {
  total: number; viaMixnet: number; direct: number; coveragePct: number;
} {
  const viaMixnet = entries.filter((e) => e.transport === 'mixnet').length;
  const total = entries.length;
  return {
    total, viaMixnet, direct: total - viaMixnet,
    coveragePct: total === 0 ? 0 : Math.round((viaMixnet / total) * 1000) / 10,
  };
}
