import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { BENCH_ROOT, kb, readInstalledVersions } from './lib/resolve.mjs';

function getArg(flag, fallback) {
  const idx = process.argv.indexOf(flag);
  return idx >= 0 && process.argv[idx + 1] ? process.argv[idx + 1] : fallback;
}

const label = getArg('--label', 'baseline');
const categoryFilter = getArg('--category', 'all');
const timeoutMs = Number(getArg('--timeout-ms', '120000')) || 120000;

const totalMemGb = Math.round((os.totalmem() / (1024 ** 3)) * 10) / 10;
const usableCpus = os.availableParallelism();
/** `--join a.json,b.json` measures nothing: it joins reports of single categories into one report. */
const joinFiles = getArg('--join', '').split(',').filter(Boolean);

console.log('====================================================================');
console.log(`  LYRA UI HEAD-TO-HEAD COMPETITOR BENCHMARK SUITE (${label})`);
console.log(`  Platform: ${process.platform}-${process.arch} | CPUs: ${os.cpus().length} | RAM: ${totalMemGb} GiB | Node: ${process.version}`);
console.log('====================================================================');

const combined = joinFiles.length ? joinReports(joinFiles) : await measure();

async function measure() {
  const { runBundleBenchmarks } = await import('./bench-bundles.mjs');
  const { runRuntimeBenchmarks } = await import('./bench-runtime.mjs');
  const bundleReport = process.argv.includes('--no-bundles')
    ? { versions: readInstalledVersions(), bundles: [] }
    : await runBundleBenchmarks();
  if (process.argv.includes('--no-runtime')) return { label, timestamp: new Date().toISOString(), ...bundleReport, scenarios: [] };
  const runtimeReport = await runRuntimeBenchmarks({ categoryFilter, timeoutMs });
  return {
    label,
    timestamp: new Date().toISOString(),
    environment: {
      platform: process.platform,
      arch: process.arch,
      cpuModel: os.cpus()[0]?.model.trim(),
      cpus: os.cpus().length,
      usableCpus,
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
}

/** Parts of one report: the same machine, browser, library versions and number of runs, and no scenario twice. */
function joinReports(files) {
  const parts = files.map(file => JSON.parse(fs.readFileSync(file, 'utf8')));
  const measured = parts.filter(part => part.scenarios.length > 0);
  if (measured.length === 0) throw new Error('--join needs at least one report with scenarios');
  const [first] = measured;
  const same = (list, read) => list.every(part => JSON.stringify(read(part)) === JSON.stringify(read(first)));
  if (!same(parts, part => part.versions) || !same(measured, part => [part.environment, part.runs])) {
    throw new Error('--join needs reports with the same environment, versions and runs');
  }
  const scenarios = measured.flatMap(part => part.scenarios);
  if (new Set(scenarios.map(row => row.id)).size !== scenarios.length) throw new Error('--join found a scenario twice');
  return { ...first, label, timestamp: parts.map(part => part.timestamp).sort().at(-1), bundles: parts.flatMap(part => part.bundles), scenarios };
}

const resultsDir = path.join(BENCH_ROOT, 'results');
fs.mkdirSync(resultsDir, { recursive: true });
const jsonPath = path.join(resultsDir, `competitors-${label}.json`);
fs.writeFileSync(jsonPath, JSON.stringify(combined, null, 2));

if (combined.scenarios.length === 0) {
  console.log(`Saved JSON -> ${jsonPath}`);
  process.exit(0);
}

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
  { key: 'data-grids', title: '3. Data Grids & Tables (10k×20 & 50k×20 Virtual Scroll + Sort + Filter, Page of 100×20)' },
  { key: 'virtual-lists', title: '4. Virtual Lists (100k Rows Mount + Rapid Scroll + Source Swap)' },
  { key: 'graphs', title: '5. Large Graphs (10k Nodes / 20k Edges Render + Pan/Zoom + Hover)' },
  { key: 'components', title: '6. Components (one workload per component with a counterpart)' },
  { key: 'chart-types', title: '7. Chart Types (pie to box plot)' },
];

/** What a reader must know to compare the libraries of a workload. */
const WORKLOAD_NOTES = {
  'grid-10k-x20': [
    'The libraries do not do the same work here. `table-page-100x20` compares them on the same page.',
    '`lr-table` has no row virtualization: it shows pages of 100 full rows, turns four pages and searches the text of all columns, while the others keep only the rows near the visible ones and filter one column.',
    '`lr-data-grid` also leaves out the columns outside the box and draws 11 of the 20 columns at first, as RevoGrid does; TanStack draws all 20.',
    'The TanStack entry is headless: it has no resize handles, filter controls, keyboard handling or cell roles.',
    'The mount of RevoGrid ends with its first cells. Until Lyra UI 38.4.0 it contained a fixed wait of 60 ms instead.',
  ],
  'table-page-100x20': [
    'Every library shows a page of 100 rows with all 20 columns of 130 px. After the mount and after each of the 33 steps the harness checks that 2,000 cells are in the document and that the first row is the expected one; a run without them fails.',
    'Row and column virtualization is off, with the documented option of each library. This is the usual way for `lr-table` and TanStack Table, and not the strength of the grids.',
    'RevoGrid has no paging in its free version: the page around it sorts, filters and hands over 100 rows. `lr-table` searches the text of all columns; the others filter one column.',
    '`lr-data-grid` draws every row only without a maximum height, so the box around it scrolls and its header scrolls along.',
    'With these settings the two Lyra UI components wrap long text in taller rows; the others cut it off.',
    'TanStack Table is headless here too: no resize handles, filter controls, keyboard handling or paging bar.',
  ],
};

const { cpuModel, cpus, usableCpus: threads } = combined.environment ?? {};
const cpuText = [cpuModel, threads && threads !== cpus ? `${threads} of ${cpus} threads` : `${cpus} vCPUs`].filter(Boolean).join(', ');
const lines = [];
lines.push(`# Head-to-Head Competitor Benchmark Report (\`${label}\`)`);
lines.push('');
lines.push(`- **Generated:** ${combined.timestamp}`);
lines.push(`- **Environment:** ${combined.environment.platform}-${combined.environment.arch} (${cpuText}, ${combined.environment.totalMemGb} GiB RAM, Node ${combined.environment.nodeVersion})`);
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
    if (WORKLOAD_NOTES[wl]) lines.push(...WORKLOAD_NOTES[wl].map(note => `- ${note}`), '');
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
