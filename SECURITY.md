# Security

## Model
AgentMix-BNB routes network traffic; it holds no keys, signs nothing,
and broadcasts nothing. The exit provider sees the destination host
(not your IP); TLS protects content end to end. DNS is resolved by
the exit (SOCKS5h), never locally on the mixnet path.

## Fail-closed contract
If the tunnel/binary/gateway is unavailable, mixnet commands exit
non-zero after one fresh-identity retry. There is no silent direct
fallback. The single clearnet path (`--direct` / `bscRpcDirect`) is an
explicitly labelled comparison probe.

## Reporting
Found a leak path (any way agent traffic escapes the mixnet, or a
receipt that mislabels transport)? Please open a private security
advisory on the GitHub repo, or contact the maintainer via the repo
profile. Include the exact command and output. Do not include keys,
seeds, or personal IPs in reports.
