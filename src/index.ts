// AgentMix-BNB — public library surface.
// BNB layer (src/bnb.ts) is new; transport/audit modules are reused from
// AgentMix (MIT, github.com/agungvg/agentmix) — see NOTICE.md.
export {
  BSC_CHAIN_ID, BSC_CHAIN_ID_HEX, BSC_RPC_PRESETS, PRICE_API_URL,
  assertAllowlistedRpc, bnbPriceViaMixnet, bscRpcDirect, bscRpcViaMixnet,
  buildJsonRpc, decodeHead, getBscRpcPreset, hexToNumber, mixnetCoverage,
  parseBnbPrice, parseJsonRpcResult, weiHexToBnb,
} from './bnb.js';
export type {
  AgentQuery, BnbCallOptions, BscHead, BscRpcPreset, CoverageEntry,
  JsonRpcRequest, RpcReceipt, Transport,
} from './bnb.js';
export {
  MAX_BLOCK_LAG, pickBestEndpoint, renderHealthReport, scoreEndpoints,
} from './bnb-health.js';
export type {
  EndpointSample, EndpointVerdict, HealthReport, ScoredEndpoint,
} from './bnb-health.js';
export {
  DEFAULT_GATEWAY, DEFAULT_PROVIDER, FALLBACK_GATEWAY, LLM_PRESETS,
  NYM_NODES_FEED, getLlmPreset, parseRotateMode,
} from './presets.js';
export type { GatewayPreset, ExitProviderPreset, LlmPreset, RotateMode } from './presets.js';
export { socksFetch } from './socks.js';
export type { SocksResponse, SocksRequestOptions } from './socks.js';
export {
  buildInitArgs, buildRunArgs, clientConfigDir, fetchDescribedNodes,
  findNodeByHostname, initIdentity, isPortOpen, newIdentityId, resolveBinary,
  startClient, stopClient,
} from './tunnel.js';
export type { TunnelOptions, RunningTunnel, DescribedNode } from './tunnel.js';
export { chatCompletion } from './llm.js';
export type { ChatResult, ChatOptions } from './llm.js';
export {
  auditPassed, classifySealedProbe, parseSealedProbeOutput, renderAuditJson,
  renderAuditMarkdown, runAudit, WEBRTC_STUN_NA,
} from './audit.js';
export type {
  AuditReport, AuditProbeResult, AuditRunOptions, ProbeStatus, SealedProbeOutput,
} from './audit.js';
