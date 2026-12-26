// Copy buttons for the run commands. No tracking, no network calls.
document.querySelectorAll('[data-copy]').forEach((btn) => {
  btn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(btn.getAttribute('data-copy'));
      const old = btn.textContent;
      btn.textContent = 'Copied';
      setTimeout(() => { btn.textContent = old; }, 1400);
    } catch {
      btn.textContent = 'Select + copy';
    }
  });
});

// Endpoint-health demo scorer — mirrors src/bnb-health.ts on sample data.
const HEALTH_SAMPLES = {
  healthy: [
    { name: 'dataseed1', chainId: 56, block: 141601199, ms: 910 },
    { name: 'dataseed2', chainId: 56, block: 141601199, ms: 880 },
    { name: 'publicnode', chainId: 56, block: 141601208, ms: 640 },
    { name: 'bnbchain', chainId: 56, block: 141601200, ms: 760 },
  ],
  stale: [
    { name: 'dataseed1', chainId: 56, block: 141601199, ms: 910 },
    { name: 'dataseed2', chainId: 56, block: 141601200, ms: 880 },
    { name: 'publicnode', chainId: 56, block: 141600400, ms: 90 },
    { name: 'bnbchain', chainId: 56, block: 141601200, ms: 760 },
  ],
  wrongchain: [
    { name: 'dataseed1', chainId: 56, block: 141601199, ms: 910 },
    { name: 'dataseed2', chainId: 56, block: 141601200, ms: 880 },
    { name: 'publicnode', chainId: 97, block: 141601200, ms: 60 },
    { name: 'bnbchain', chainId: 56, block: 141601200, ms: 760 },
  ],
};
function scoreHealth(samples) {
  const ok = samples.filter((s) => s.chainId === 56).map((s) => s.block).sort((a, b) => a - b);
  const median = ok.length % 2 ? ok[(ok.length - 1) / 2] : Math.round((ok[ok.length / 2 - 1] + ok[ok.length / 2]) / 2);
  const rows = samples.map((s) => {
    let verdict = 'HEALTHY';
    if (s.chainId !== 56) verdict = 'WRONG_CHAIN';
    else if (median - s.block > 30) verdict = 'STALE';
    return { ...s, verdict, lag: median - s.block };
  });
  const healthy = rows.filter((r) => r.verdict === 'HEALTHY').sort((a, b) => a.ms - b.ms);
  return { median, rows, recommended: healthy[0]?.name ?? null };
}
const healthOut = document.getElementById('health-out');
function renderHealth(key) {
  if (!healthOut) return;
  const { median, rows, recommended } = scoreHealth(HEALTH_SAMPLES[key]);
  healthOut.innerHTML =
    '<div class="row head"><span>Endpoint (sample)</span><span>Verdict</span><span>Block · lag · latency</span></div>' +
    rows.map((r) => `<div class="row"><span>${r.name}</span><span class="mono">${r.verdict}</span>` +
      `<span class="mono">${r.block.toLocaleString('en-US')} · lag ${r.lag} · ${r.ms} ms</span></div>`).join('') +
    `<div class="row"><span><strong>Recommended</strong></span><span class="mono">${recommended ?? 'NONE — fail-closed'}</span>` +
    `<span class="mono">median block ${median.toLocaleString('en-US')}</span></div>`;
}
document.querySelectorAll('[data-health]').forEach((btn) => {
  btn.addEventListener('click', () => renderHealth(btn.getAttribute('data-health')));
});
renderHealth('stale');
