import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { BENCH_ROOT, kb, readInstalledVersions } from './lib/resolve.mjs';
import { runBundleBenchmarks } from './bench-bundles.mjs';
import { runRuntimeBenchmarks } from './bench-runtime.mjs';

function getArg(flag, fallback) {
  const idx = process.argv.indexOf(flag);
  return idx >= 0 && process.argv[idx + 1] ? process.argv[idx + 1] : fallback;
}

const label = getArg('--label', 'baseline');
const categoryFilter = getArg('--category', 'all');
const timeoutMs = Number(getArg('--timeout-ms', '120000')) || 120000;

const totalMemGb = Math.round((os.totalmem() / (1024 ** 3)) * 10) / 10;

console.log('====================================================================');
console.log(`  LYRA UI HEAD-TO-HEAD COMPETITOR BENCHMARK SUITE (${label})`);
console.log(`  Platform: ${process.platform}-${process.arch} | CPUs: ${os.cpus().length} | RAM: ${totalMemGb} GiB | Node: ${process.version}`);
console.log('====================================================================');

const bundleReport = process.argv.includes('--no-bundles')
  ? { versions: readInstalledVersions(), bundles: [] }
  : await runBundleBenchmarks();
const runtimeReport = await runRuntimeBenchmarks({ categoryFilter, timeoutMs });

const combined = {
  label,
  timestamp: new Date().toISOString(),
  environment: {
    platform: process.platform,
    arch: process.arch,
    cpus: os.cpus().length,
    totalMemGb,
    nodeVersion: process.version,
    browserVersion: runtimeReport.browserVersion,
    graphics: runtimeReport.graphics,
    renderer: runtimeReport.renderer,
  },
  runs: runtimeReport.runs,
  versions: bundleReport.versions,
  bundles: bundleReport.bundles,
  scenarios: runtimeReport.scenarios,
};

const resultsDir = path.join(BENCH_ROOT, 'results');
fs.mkdirSync(resultsDir, { recursive: true });
const jsonPath = path.join(resultsDir, `competitors-${label}.json`);
fs.writeFileSync(jsonPath, JSON.stringify(combined, null, 2));

/* --------------------- Generate Markdown Report --------------------- */
function fmtMs(v) {
  return v == null || Number.isNaN(v) ? '—' : `${Number(v).toFixed(1)}`;
}

function fmtSize(s) {
  if (!s || s.rawBytes === 0) return '0';
  return `${kb(s.gzipBytes)} / ${kb(s.brotliBytes)}`;
}

const CATEGORIES = [
  { key: 'core-ui', title: '1. Core UI Primitives (Button, Input, Dialog, 5-Tag Kit)' },
  { key: 'charts', title: '2. Charts & Sparklines (10k Bar, 50k Line Stream, 500 Sparklines)' },
  { key: 'data-grids', title: '3. Data Grids & Tables (10k×20 & 50k×20 Virtual Scroll + Sort + Filter)' },
  { key: 'virtual-lists', title: '4. Virtual Lists (100k Rows Mount + Rapid Scroll + Source Swap)' },
  { key: 'graphs', title: '5. Large Graphs (10k Nodes / 20k Edges Render + Pan/Zoom + Hover)' },
  { key: 'components', title: '6. Components (one workload per component with a counterpart)' },
  { key: 'chart-types', title: '7. Chart Types (pie to box plot)' },
];

const lines = [];
lines.push(`# Head-to-Head Competitor Benchmark Report (\`${label}\`)`);
lines.push('');
lines.push(`- **Generated:** ${combined.timestamp}`);
lines.push(`- **Environment:** ${combined.environment.platform}-${combined.environment.arch} (${combined.environment.cpus} vCPUs, ${combined.environment.totalMemGb} GiB RAM, Node ${combined.environment.nodeVersion})`);
lines.push(`- **Runs:** median of ${combined.runs} per scenario, shuffled order; Chromium ${combined.environment.browserVersion}; ${combined.environment.graphics} graphics (${combined.environment.renderer})`);
lines.push(`- **Methodology:** Production minified ESM via \`esbuild\` (gzip-9 & brotli-11, JS + CSS reported separately); headless Chromium CDP (\`Performance.getMetrics\`, explicit \`HeapProfiler.collectGarbage\` before/after, Cycle 1 & Cycle 2 retention, 1440×900 viewport, identical seeded datasets). Stress time includes the scripted 60 Hz frames, so close results often share that floor; CPU time (main-thread tasks over import, mount and stress) separates them. TanStack entries are headless: they exclude the interface a full grid ships.`);
lines.push('');
lines.push('## Pinned Package Versions');
lines.push('');
lines.push('| Package | Version |');
lines.push('| --- | --- |');
for (const [pkg, ver] of Object.entries(combined.versions)) {
  lines.push(`| \`${pkg}\` | \`${ver}\` |`);
}
lines.push('');

for (const cat of CATEGORIES) {
  lines.push(`## ${cat.title}`);
  lines.push('');

  const catBundles = combined.bundles.filter(b => b.category === cat.key);
  if (catBundles.length > 0) {
    lines.push('### Bundle Size (KiB — minified ESM, gzip-9 / brotli-11)');
    lines.push('');
    lines.push('| Entry | Scope | JS Raw | JS gz / br | CSS gz / br | Total gz / br | First load gz / br | Amortized / comp (gz) | Modules |');
    lines.push('| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |');
    for (const b of catBundles) {
      if (b.error) {
        lines.push(`| ${b.label} | ${b.scope} | ERROR | ${b.error} | — | — | — | — | — |`);
        continue;
      }
      const amort = b.amortizedPerComponent ? `${kb(b.amortizedPerComponent.totalGzipBytes)} KiB` : '—';
      lines.push(
        `| ${b.label} | \`${b.scope}\` | ${kb(b.js.rawBytes)} KiB | ${fmtSize(b.js)} | ${fmtSize(b.css)} | **${fmtSize(b.total)}** | ${fmtSize(b.initial)} | ${amort} | ${b.moduleCount} |`,
      );
    }
    lines.push('');
  }

  const catScenarios = combined.scenarios.filter(s => s.category === cat.key);
  const workloads = [...new Set(catScenarios.map(s => s.workload))];
  for (const wl of workloads) {
    const rows = catScenarios.filter(s => s.workload === wl);
    lines.push(`### Runtime: \`${wl}\``);
    lines.push('');
    lines.push('| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |');
    lines.push('| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |');
    const range = (r, key) => r.spread?.[key] ? ` (${r.spread[key].map(fmtMs).join('–')})` : '';
    for (const r of rows) {
      if (r.fatalError) {
        lines.push(`| ${r.library} | FAILED | ${r.fatalError.replace(/\|/g, '/').slice(0, 80)} | — | — | — | — | — | — | — | — | — | ${r.errors?.length ?? 0} |`);
        continue;
      }
      const frm = `${fmtMs(r.frames?.p95Ms)} / ${fmtMs(r.frames?.p99Ms)}`;
      const retain = `${Number(r.firstCycleRetainedMb ?? 0).toFixed(2)} / ${Number(r.retainedMb ?? 0).toFixed(2)}`;
      lines.push(
        `| ${r.library} | ${fmtMs(r.importMs)} | ${fmtMs(r.mountMs)} | **${fmtMs(r.stressMs)}**${range(r, 'stressMs')} | ${fmtMs(r.taskDurationMs)}${range(r, 'taskDurationMs')} | ${fmtMs(r.scriptDurationMs)} | ${fmtMs(r.layoutDurationMs)} (${r.layoutCount}) | ${fmtMs(r.recalcStyleDurationMs)} | ${frm} | ${Number(r.heapPeakMb).toFixed(1)} | ${retain} | ${r.nodesPeak} | ${r.errors.length} |`,
      );
    }
    lines.push('');
  }
}

const mdPath = path.join(resultsDir, `competitors-${label}.md`);
fs.writeFileSync(mdPath, lines.join('\n'));

console.log(`\nSaved JSON -> ${jsonPath}`);
console.log(`Saved Markdown -> ${mdPath}`);
