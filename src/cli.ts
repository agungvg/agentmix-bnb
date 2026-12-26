#!/usr/bin/env node
// agentmix-bnb — BNB agent traffic through the Nym mixnet, fail-closed.
// Adapted from AgentMix's mixagent CLI (MIT, github.com/agungvg/agentmix);
// the `bnb` command family is new for the BNB Privacy Hackathon (Nym track).
// If the tunnel is down, mixnet commands fail. There is no clearnet
// fallback; `--direct` exists only as an explicitly labelled comparison.

import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import {
  DEFAULT_GATEWAY, DEFAULT_PROVIDER, parseRotateMode, type RotateMode,
} from './presets.js';
import { renderAuditJson, renderAuditMarkdown, runAudit } from './audit.js';
import { socksFetch } from './socks.js';
import {
  fetchDescribedNodes, findNodeByHostname, initIdentity, isPortOpen,
  newIdentityId, resolveBinary, startClient, stopClient, type RunningTunnel,
} from './tunnel.js';
import {
  BSC_RPC_PRESETS, bnbPriceViaMixnet, bscRpcDirect, bscRpcViaMixnet,
  decodeHead, getBscRpcPreset, hexToNumber, mixnetCoverage, weiHexToBnb,
  type BscRpcPreset, type CoverageEntry,
} from './bnb.js';
import {
  renderHealthReport, scoreEndpoints, type EndpointSample,
} from './bnb-health.js';

const VERSION = '0.2.0';
const DIRECT_IP_URL = 'https://checkip.amazonaws.com';

const USAGE = `agentmix-bnb ${VERSION} — BNB agent traffic through the Nym mixnet (no clearnet fallback)

BNB commands (mixnet by default; --direct = labelled comparison leg only):
  agentmix-bnb bnb presets [--json]                 allowlisted BSC RPC endpoints
  agentmix-bnb bnb block [--rpc dataseed1] [--json] chainId + block + gas via mixnet
  agentmix-bnb bnb balance <0xaddress> [--json]      BNB balance via mixnet
  agentmix-bnb bnb price [--json]                    BNB/USD via mixnet
  agentmix-bnb bnb agent-query [--address 0x..]      one agent cycle: block+gas+price(+balance), coverage receipt
  agentmix-bnb bnb compare [--rpc dataseed1]         direct vs mixnet: block, latency, exit IP, coverage
  agentmix-bnb bnb health [--json]                   probe all 4 allowlisted RPCs: chainId + block-lag vs median + latency, fail-closed pick

Routing proof (from AgentMix):
  agentmix-bnb check [--json]        direct IP (3 samples) vs mixnet exit IP
  agentmix-bnb audit [--out <prefix>] sealed-namespace leak audit (leaked: 0 = pass)
  agentmix-bnb fetch <url> [--json]  one fetch through the mixnet
  agentmix-bnb run -- <command...>   run a tool with ALL_PROXY=socks5h://127.0.0.1:1080

Options:
  --rpc <name>            ${BSC_RPC_PRESETS.map((r) => r.name).join(' | ')} (default dataseed1)
  --direct                comparison leg only — labelled direct:true in receipts
  --rotate per-call|per-task|off   mixnet identity rotation (default per-task)
  --gateway <ed25519> / --provider <NR> / --gateway-hostname <h> / --provider-hostname <h>
  --id <id>  --socks-port <n> (1080)  --timeout <ms> (120000)  --json

Env:
  MIXAGENT_NYM_BIN   path to nym-socks5-client (default: on PATH)
`;

export interface CliOptions {
  command: string;
  sub: string;
  positional: string[];
  rotate: RotateMode;
  json: boolean;
  direct: boolean;
  rpc: string;
  address?: string;
  gatewayEd?: string;
  provider?: string;
  gatewayHostname?: string;
  providerHostname?: string;
  id?: string;
  socksPort: number;
  timeoutMs: number;
  out?: string;
}

export function parseArgs(argv: string[]): CliOptions {
  const o: CliOptions = {
    command: argv[0] ?? '', sub: '', positional: [], rotate: 'per-task',
    json: false, direct: false, rpc: 'dataseed1', socksPort: 1080, timeoutMs: 120_000,
  };
  let i = 1;
  if (o.command === 'bnb') { o.sub = argv[1] ?? ''; i = 2; }
  let afterDashDash = false;
  while (i < argv.length) {
    const a = argv[i];
    if (afterDashDash) { o.positional.push(a); i++; continue; }
    if (a === '--') { afterDashDash = true; i++; continue; }
    const flag = (name: string): string => {
      const v = argv[i + 1];
      if (v === undefined || v.startsWith('--')) throw new Error(`flag ${name} needs a value`);
      i += 2; return v;
    };
    if (a === '--json') { o.json = true; i++; }
    else if (a === '--direct') { o.direct = true; i++; }
    else if (a === '--rpc') o.rpc = flag('--rpc');
    else if (a === '--address') o.address = flag('--address');
    else if (a === '--rotate') o.rotate = parseRotateMode(flag('--rotate'));
    else if (a === '--gateway') o.gatewayEd = flag('--gateway');
    else if (a === '--provider') o.provider = flag('--provider');
    else if (a === '--gateway-hostname') o.gatewayHostname = flag('--gateway-hostname');
    else if (a === '--provider-hostname') o.providerHostname = flag('--provider-hostname');
    else if (a === '--out') o.out = flag('--out');
    else if (a === '--id') o.id = flag('--id');
    else if (a === '--socks-port') o.socksPort = parseInt(flag('--socks-port'), 10);
    else if (a === '--timeout') o.timeoutMs = parseInt(flag('--timeout'), 10);
    else if (a === '--help' || a === '-h') { o.command = 'help'; i++; }
    else if (a.startsWith('--')) throw new Error(`unknown flag ${a}`);
    else { o.positional.push(a); i++; }
  }
  return o;
}

async function directIpSamples(n = 3): Promise<string[]> {
  const out: string[] = [];
  for (let k = 0; k < n; k++) {
    try {
      const res = await fetch(DIRECT_IP_URL, { signal: AbortSignal.timeout(15_000) });
      if (res.ok) out.push((await res.text()).trim());
    } catch { /* one failed sample is not fatal */ }
  }
  return out;
}

interface TunnelHandle { tunnel: RunningTunnel; owned: boolean }

async function ensureTunnel(o: CliOptions, id: string): Promise<TunnelHandle> {
  if (await isPortOpen('127.0.0.1', o.socksPort)) {
    return { tunnel: { id: 'reused', port: o.socksPort, child: null }, owned: false };
  }
  let gatewayEd = o.gatewayEd;
  let provider = o.provider;
  if (o.providerHostname || o.gatewayHostname) {
    const nodes = await fetchDescribedNodes();
    if (o.providerHostname) {
      const node = findNodeByHostname(nodes, o.providerHostname);
      if (!node?.networkRequester) throw new Error(`exit provider hostname not found in feed: ${o.providerHostname}`);
      provider = node.networkRequester;
    }
    if (o.gatewayHostname) {
      const node = findNodeByHostname(nodes, o.gatewayHostname);
      if (!node?.ed25519) throw new Error(`gateway hostname not found in feed: ${o.gatewayHostname}`);
      gatewayEd = node.ed25519;
      if (!provider) {
        if (!node.networkRequester) throw new Error(`gateway ${o.gatewayHostname} has no network_requester — pass --provider`);
        provider = node.networkRequester;
      }
    }
  }
  const binary = resolveBinary();
  await initIdentity(binary, {
    id,
    gatewayEd: gatewayEd ?? DEFAULT_GATEWAY.ed25519,
    provider: provider ?? DEFAULT_PROVIDER.networkRequester,
  });
  const tunnel = await startClient(binary, { id, port: o.socksPort });
  return { tunnel, owned: true };
}

async function withTunnel<T>(o: CliOptions, fn: (port: number) => Promise<T>): Promise<T> {
  const id = o.rotate === 'off' ? (o.id ?? 'agentmix-bnb') : (o.id ?? newIdentityId('agentmix-bnb'));
  const { tunnel, owned } = await ensureTunnel(o, id);
  try {
    return await fn(tunnel.port);
  } finally {
    if (owned) await stopClient(tunnel);
  }
}

/** One fresh-identity retry on stall (nym#7400), then fail loudly. Never direct. */
async function withTunnelRetry<T>(o: CliOptions, fn: (port: number) => Promise<T>): Promise<T> {
  try {
    return await withTunnel(o, fn);
  } catch (e) {
    if (o.rotate === 'off') throw e;
    process.stderr.write(`mixnet call failed (${(e as Error).message}); retrying once on a fresh identity\n`);
    return await withTunnel({ ...o, id: newIdentityId('agentmix-bnb') }, fn);
  }
}

function print(o: CliOptions, human: string, data: unknown): void {
  console.log(o.json ? JSON.stringify(data, null, 2) : human);
}

async function headViaMixnet(o: CliOptions, preset: BscRpcPreset, port: number) {
  const opts = { socksPort: port, timeoutMs: o.timeoutMs };
  const chain = await bscRpcViaMixnet<string>(preset, 'eth_chainId', [], opts);
  const block = await bscRpcViaMixnet<string>(preset, 'eth_blockNumber', [], opts);
  const gas = await bscRpcViaMixnet<string>(preset, 'eth_gasPrice', [], opts);
  return { head: decodeHead(chain.result, block.result, gas.result), receipts: [chain, block, gas] };
}

async function cmdBnb(o: CliOptions): Promise<number> {
  const preset = getBscRpcPreset(o.rpc);
  switch (o.sub) {
    case 'presets': {
      print(o, BSC_RPC_PRESETS.map((r) => `${r.name.padEnd(12)} ${r.url}  (${r.operator})`).join('\n'),
        { allowlistedRpc: BSC_RPC_PRESETS, chainId: 56 });
      return 0;
    }
    case 'block': {
      if (o.direct) {
        const chain = await bscRpcDirect<string>(preset, 'eth_chainId');
        const block = await bscRpcDirect<string>(preset, 'eth_blockNumber');
        const gas = await bscRpcDirect<string>(preset, 'eth_gasPrice');
        const head = decodeHead(chain.result, block.result, gas.result);
        print(o, `[direct comparison] BSC block ${head.blockNumber} chainId ${head.chainId} gas ${head.gasPriceGwei} gwei via ${preset.name}`,
          { transport: 'direct', direct: true, rpc: preset.name, head, receipts: [chain, block, gas] });
        return head.chainIdOk ? 0 : 1;
      }
      const { head, receipts } = await withTunnelRetry(o, (port) => headViaMixnet(o, preset, port));
      print(o, `[mixnet] BSC block ${head.blockNumber} chainId ${head.chainId} gas ${head.gasPriceGwei} gwei via ${preset.name} (TTFB ${receipts[1].ttfbMs} ms)`,
        { transport: 'mixnet', direct: false, rpc: preset.name, head, receipts });
      return head.chainIdOk ? 0 : 1;
    }
    case 'balance': {
      const address = o.positional[0] ?? o.address;
      if (!address || !/^0x[0-9a-fA-F]{40}$/.test(address)) throw new Error('bnb balance <0xaddress>');
      const run = async (port: number) =>
        bscRpcViaMixnet<string>(preset, 'eth_getBalance', [address, 'latest'], { socksPort: port, timeoutMs: o.timeoutMs });
      const r = o.direct
        ? await bscRpcDirect<string>(preset, 'eth_getBalance', [address, 'latest'])
        : await withTunnelRetry(o, run);
      const bnb = weiHexToBnb(r.result);
      print(o, `[${r.transport}] ${address} balance ${bnb} BNB via ${preset.name}`,
        { ...r, address, balanceBnb: bnb });
      return 0;
    }
    case 'price': {
      if (o.direct) throw new Error('bnb price has no --direct leg by design; use bnb compare for the labelled delta');
      const r = await withTunnelRetry(o, (port) => bnbPriceViaMixnet({ socksPort: port, timeoutMs: o.timeoutMs }));
      print(o, `[mixnet] BNB/USD ${r.usd} (TTFB ${r.ttfbMs} ms)`, r);
      return 0;
    }
    case 'agent-query': {
      // One realistic agent cycle, every leg through the mixnet, with a
      // coverage receipt a judge can audit line by line.
      const address = o.address ?? o.positional[0];
      const result = await withTunnelRetry(o, async (port) => {
        const { head, receipts } = await headViaMixnet(o, preset, port);
        const price = await bnbPriceViaMixnet({ socksPort: port, timeoutMs: o.timeoutMs });
        const entries: CoverageEntry[] = [
          { label: 'eth_chainId', transport: 'mixnet' },
          { label: 'eth_blockNumber', transport: 'mixnet' },
          { label: 'eth_gasPrice', transport: 'mixnet' },
          { label: 'bnb/usd price api', transport: 'mixnet' },
        ];
        let balanceBnb: string | null = null;
        if (address) {
          if (!/^0x[0-9a-fA-F]{40}$/.test(address)) throw new Error('--address must be 0x + 40 hex');
          const bal = await bscRpcViaMixnet<string>(preset, 'eth_getBalance', [address, 'latest'],
            { socksPort: port, timeoutMs: o.timeoutMs });
          balanceBnb = weiHexToBnb(bal.result);
          entries.push({ label: 'eth_getBalance', transport: 'mixnet' });
          receipts.push(bal);
        }
        let exitIp: string | null = null;
        try {
          const ip = await socksFetch(DIRECT_IP_URL, '127.0.0.1', port, { timeoutMs: 15_000 });
          exitIp = ip.body.toString('utf8').trim();
          entries.push({ label: 'exit-ip proof', transport: 'mixnet' });
        } catch { /* exit proof best-effort; RPC receipts stand */ }
        return { head, priceUsd: price.usd, balanceBnb, exitIp, receipts, coverage: mixnetCoverage(entries), entries };
      });
      print(o,
        `[mixnet] agent-query: block ${result.head.blockNumber}, gas ${result.head.gasPriceGwei} gwei, BNB $${result.priceUsd}` +
        `${result.balanceBnb !== null ? `, balance ${result.balanceBnb} BNB` : ''}, exit ${result.exitIp ?? '(unavailable)'}, ` +
        `coverage ${result.coverage.viaMixnet}/${result.coverage.total} (${result.coverage.coveragePct}%)`,
        { transport: 'mixnet', direct: false, rpc: preset.name, ...result });
      return result.head.chainIdOk ? 0 : 1;
    }
    case 'compare': {
      const directBlock = await bscRpcDirect<string>(preset, 'eth_blockNumber');
      const directIps = await directIpSamples(3);
      const mix = await withTunnelRetry(o, async (port) => {
        const block = await bscRpcViaMixnet<string>(preset, 'eth_blockNumber', [],
          { socksPort: port, timeoutMs: o.timeoutMs });
        const ip = await socksFetch(DIRECT_IP_URL, '127.0.0.1', port, { timeoutMs: o.timeoutMs });
        return { block, exitIp: ip.body.toString('utf8').trim(), exitTtfbMs: ip.ttfbMs };
      });
      const directNum = hexToNumber(directBlock.result);
      const mixNum = hexToNumber(mix.block.result);
      const report = {
        rpc: preset.name,
        direct: { blockNumber: directNum, totalMs: directBlock.totalMs, ips: directIps },
        mixnet: { blockNumber: mixNum, ttfbMs: mix.block.ttfbMs, totalMs: mix.block.totalMs, exitIp: mix.exitIp },
        blockDelta: Math.abs(mixNum - directNum),
        exitIpDiffersFromDirect: directIps.length > 0 && !directIps.includes(mix.exitIp),
        latencyRatio: Math.round((mix.block.totalMs / Math.max(1, directBlock.totalMs)) * 10) / 10,
        note: 'direct leg is an explicit comparison probe (direct:true), never a fallback',
      };
      print(o,
        `direct: block ${directNum} in ${directBlock.totalMs} ms, IP ${directIps.join(', ') || '(unavailable)'}\n` +
        `mixnet: block ${mixNum} in ${mix.block.totalMs} ms, exit IP ${mix.exitIp}\n` +
        `exit != direct: ${report.exitIpDiffersFromDirect ? 'YES' : 'NO — NOT PROVEN'}; latency x${report.latencyRatio}`,
        report);
      return report.exitIpDiffersFromDirect ? 0 : 1;
    }
    case 'health': {
      // Probe every allowlisted endpoint (chainId + block height), then let
      // the pure scorer decide trust: chainId 56 + block within lag of the
      // median first, latency only ranks survivors. Mixnet by default;
      // --direct is the labelled comparison leg. Exit 1 when nothing is
      // healthy — the agent must stop, not downgrade.
      const probe = async (p: BscRpcPreset, port: number | null): Promise<EndpointSample> => {
        const started = Date.now();
        try {
          const call = <T,>(method: string) => port === null
            ? bscRpcDirect<T>(p, method)
            : bscRpcViaMixnet<T>(p, method, [], { socksPort: port, timeoutMs: o.timeoutMs });
          const chain = await call<string>('eth_chainId');
          const block = await call<string>('eth_blockNumber');
          return {
            name: p.name, url: p.url,
            chainId: hexToNumber(chain.result),
            blockNumber: hexToNumber(block.result),
            latencyMs: Date.now() - started,
          };
        } catch (e) {
          return {
            name: p.name, url: p.url, chainId: null, blockNumber: null,
            latencyMs: null, error: (e as Error).message,
          };
        }
      };
      const samples = o.direct
        ? await Promise.all(BSC_RPC_PRESETS.map((p) => probe(p, null)))
        : await withTunnelRetry(o, async (port) => {
            const out: EndpointSample[] = [];
            for (const p of BSC_RPC_PRESETS) out.push(await probe(p, port));
            return out;
          });
      const report = scoreEndpoints(samples);
      print(o,
        `[${o.direct ? 'direct comparison' : 'mixnet'}] BSC endpoint health\n${renderHealthReport(report)}`,
        { transport: o.direct ? 'direct' : 'mixnet', direct: o.direct, ...report });
      return report.recommended ? 0 : 1;
    }
    default:
      console.error(`unknown bnb subcommand "${o.sub}"\n${USAGE}`);
      return 2;
  }
}

async function cmdCheck(o: CliOptions): Promise<number> {
  const direct = await directIpSamples(3);
  const exit = await withTunnelRetry(o, async (port) => {
    const res = await socksFetch(DIRECT_IP_URL, '127.0.0.1', port, { timeoutMs: o.timeoutMs });
    return { ip: res.body.toString('utf8').trim(), ttfbMs: res.ttfbMs, totalMs: res.totalMs, status: res.status };
  });
  const different = direct.length > 0 && !direct.includes(exit.ip);
  const report = {
    directIp: direct, exitIp: exit.ip, exitIpDiffersFromDirect: different,
    gateway: o.gatewayEd ?? DEFAULT_GATEWAY.hostname,
    provider: o.providerHostname ?? (o.provider ? '(explicit --provider)' : DEFAULT_PROVIDER.hostname),
    ttfbMs: exit.ttfbMs, totalMs: exit.totalMs, status: exit.status,
  };
  print(o,
    `direct IP (3 samples): ${direct.join(', ') || '(unavailable)'}\n` +
    `exit IP via mixnet:     ${exit.ip} (HTTP ${exit.status}, TTFB ${exit.ttfbMs} ms)\n` +
    `exit != direct:         ${different ? 'YES — routed through the mixnet' : 'NO — NOT PROVEN'}`,
    report);
  return different ? 0 : 1;
}

async function cmdAudit(o: CliOptions): Promise<number> {
  const report = await runAudit({
    version: VERSION,
    gateway: o.gatewayEd ?? DEFAULT_GATEWAY.hostname,
    provider: o.providerHostname ?? (o.provider ? '(explicit --provider)' : DEFAULT_PROVIDER.hostname),
    socksPort: o.socksPort, timeoutMs: o.timeoutMs, llm: null,
    withTunnel: <T>(fn: (port: number) => Promise<T>) => withTunnel({ ...o, rotate: 'per-task' }, fn),
  });
  const prefix = o.out ?? 'audit';
  writeFileSync(`${prefix}.json`, renderAuditJson(report));
  writeFileSync(`${prefix}.md`, renderAuditMarkdown(report));
  print(o,
    `leaked: ${report.leaked} (gating inconclusive: ${report.inconclusive}) verdict: ${report.passed ? 'PASS' : 'FAIL'}\n` +
    `report: ${prefix}.json + ${prefix}.md\n` +
    report.probes.map((p) => `  ${p.name}: ${p.status}`).join('\n'),
    JSON.parse(renderAuditJson(report)));
  return report.passed ? 0 : 1;
}

async function cmdFetch(o: CliOptions): Promise<number> {
  const url = o.positional[0];
  if (!url) throw new Error('agentmix-bnb fetch <url>');
  const res = await withTunnelRetry(o, (port) =>
    socksFetch(url, '127.0.0.1', port, { timeoutMs: o.timeoutMs }));
  const body = res.body.toString('utf8');
  print(o, `HTTP ${res.status} TTFB ${res.ttfbMs} ms total ${res.totalMs} ms\n${body}`,
    { url, transport: 'mixnet', direct: false, status: res.status, body, ttfbMs: res.ttfbMs, totalMs: res.totalMs });
  return res.status >= 200 && res.status < 300 ? 0 : 1;
}

async function cmdRun(o: CliOptions): Promise<number> {
  if (o.positional.length === 0) throw new Error('agentmix-bnb run -- <command...>');
  const id = o.rotate === 'off' ? (o.id ?? 'agentmix-bnb') : (o.id ?? newIdentityId('agentmix-bnb'));
  const { tunnel, owned } = await ensureTunnel(o, id);
  try {
    const env = { ...process.env, ALL_PROXY: `socks5h://127.0.0.1:${tunnel.port}`, all_proxy: `socks5h://127.0.0.1:${tunnel.port}` };
    return await new Promise<number>((resolve, reject) => {
      const child = spawn(o.positional[0], o.positional.slice(1), { stdio: 'inherit', env });
      child.on('error', reject);
      child.on('close', (c) => resolve(c ?? 1));
    });
  } finally {
    if (owned) await stopClient(tunnel);
  }
}

async function main(): Promise<number> {
  const o = parseArgs(process.argv.slice(2));
  try {
    switch (o.command) {
      case 'bnb': return await cmdBnb(o);
      case 'check': return await cmdCheck(o);
      case 'audit': return await cmdAudit(o);
      case 'fetch': return await cmdFetch(o);
      case 'run': return await cmdRun(o);
      case 'help': case '--help': case '-h': case '':
        console.log(USAGE); return 0;
      default:
        console.error(`unknown command "${o.command}"\n${USAGE}`); return 2;
    }
  } catch (e) {
    console.error(`agentmix-bnb: ${(e as Error).message}`);
    return 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().then((code) => { process.exit(code); });
}
