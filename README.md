# lyra-ui-benchmarks

Open-source, reproducible browser runtime and bundle-size benchmark suite comparing
[`@aceshooting/lyra-ui`](https://github.com/aceshooting/lyra-ui) against **14 pinned open-source
UI, charting, data-grid, virtual-list, and graph libraries** under identical datasets, viewports,
and Chromium DevTools Protocol (CDP) instrumentation.

## What is measured

### 1. Head-to-head competitor suite (`competitors/`)

Every competitor scenario is compiled by `esbuild` into its own standalone production minified ESM
bundle and run in an isolated headless Chromium page (`1440×900` viewport) with explicit
`HeapProfiler.collectGarbage` before and after mount, two mount/stress/unmount retention cycles,
and CDP `Performance.getMetrics` (`ScriptDuration`, `LayoutDuration`, `LayoutCount`,
`RecalcStyleDuration`, `JSHeapUsedSize`, `Nodes`, plus per-frame `requestAnimationFrame` p95/p99
frame times).

| Category | Workloads | Libraries compared |
|---|---|---|
| **1. Core UI Primitives** | `buttons-500`, `inputs-200`, `dialog-churn` (20× open/close) + 5-component kit bundle | `@aceshooting/lyra-ui`, `@shoelace-style/shoelace`, `@awesome.me/webawesome`, `@material/web`, `@fluentui/web-components` |
| **2. Charts & Sparklines** | `bar-10k`, `line-50k-stream` (60 live ticks), `sparkline-500` | `lr-lite-chart`, `lr-chart`, `lr-sparkline`, `uplot`, `chart.js`, `echarts` |
| **3. Data Grids & Tables** | `grid-10k-x20`, `grid-50k-x20` (virtual scroll + sort + filter) | `lr-data-grid`, `lr-table`, `@tanstack/table-core` + `@tanstack/virtual-core`, `@revolist/revogrid`, `ag-grid-community` |
| **4. Virtual Lists** | `virtual-100k` (100k rows mount + rapid scroll + source swap) | `lr-virtual-list`, `@lit-labs/virtualizer`, `@tanstack/virtual-core` |
| **5. Large Graphs** | `graph-10k-20k` (10k nodes / 20k edges mount + pan/zoom + hover) | `lr-graph` (WebGL2 `graph-gl2` & 2D canvas), `sigma` + `graphology`, `cytoscape` |
| **6. Components** (`components`) | 47 workloads, one per kind of component: mount many, update, and open and close the ones that open (select, menu, tooltip, popover, drawer) | Lyra UI and every kit of category 1 that has the component |
| **7. Chart types** (`chart-types`) | `pie-8`, `doughnut-8`, `polar-area-8`, `radar-12x4`, `scatter-1k`, `box-plot-100`, `heatmap-5k`, `treemap-200`, `sankey-40x80`, `funnel-8`, `gauge-20` | Lyra UI, `chart.js`, `echarts`, each where it has the type |

### 2. Lyra UI extreme stress & component sweeps

- **`extreme-stress.mjs`**: High-scale stress scenarios (10k–100k rows/nodes/lines across grids,
  charts, lists, trees, timelines, diff/JSON/XML/CSV/spreadsheet viewers, and rich text). The
  `companions` suite covers the companion packages: flags, the Word and spreadsheet editors,
  generated views, their developer tools and the live chat.
- **`bundle-audit.mjs`**: Per-entry minified raw, gzip-9, and brotli-11 size breakdown.
- **`sweep-all-348.mjs`**: Automated mount/update/unmount/memory sweep across the full Lyra UI
  component catalog.
- **`call-counts.mjs`**: Counts how often each function runs for one user action, for every
  component, from a Lyra UI source checkout. It measures no time, so the counts do not depend on
  machine speed; `--summarize` ranks repeated work by cause.

## Results for Lyra UI 38.4.0

Median stress time in milliseconds over 9 runs, with main-thread CPU time in parentheses; lower is
better. Chromium 161, 64 vCPUs, GPU rendering, 2026-12-25. [RESULTS.md](RESULTS.md) has every
library, the spread of the runs and the bundle sizes; [HISTORY.md](HISTORY.md) compares the releases.

| Workload | Lyra UI | Best other library | Reading |
|---|---:|---:|---|
| 500 sparklines | 199 (367) | uPlot 656 (314) | Lyra finishes first, uPlot uses less CPU |
| Grid, 50k rows × 20 | 550 (402) | TanStack 585 (524), headless | Lyra ahead |
| Grid, 10k rows × 20 | 533 (324) | TanStack 512 (417), headless | TanStack ahead, ranges overlap, Lyra uses less CPU |
| Table, 10k rows × 20 (`lr-table`) | 735 (638) | TanStack 512 (417), headless | Lyra last of five |
| Bar chart, 10k points | 110 (131) | uPlot 105 (84) | tie, uPlot uses less CPU |
| Line chart, 50k points, streaming | 559 (201) | uPlot 555 (343) | tie, Lyra uses less CPU |
| Virtual list, 100k rows | 571 (141) | TanStack 577 (133), headless | tie |
| Graph, 10k nodes and 20k edges, WebGL2 | 492 (238) | Sigma 492 (432) | tie, Lyra uses less CPU |
| 200 inputs | 72 (135) | Shoelace 70 (128) | tie |
| 20 dialog open and close cycles | 658 (218) | Shoelace 658 (92) | tie, Lyra uses the most CPU |
| 500 buttons | 158 (241) | Shoelace 137 (198) | Shoelace ahead |
| Five-component kit, gzip | 127 KiB | Shoelace 31 KiB | Lyra is the largest |

Several workloads replay a fixed number of 60 Hz frames, so equal times often mean that both
libraries kept up; compare the CPU time there.

## History per release

[HISTORY.md](HISTORY.md) compares the published Lyra UI releases from 38.0.0 on: every component, the
stress workloads, the competitor workloads and the bundle sizes. All releases are measured on the same
machine from the published npm packages. Add one with three component sweeps, three stress runs and
one competitor run:

```bash
node history.mjs record --version <version> --commit <sha> --date <yyyy-mm-dd> \
  --sweep a.json,b.json,c.json --stress a.json,b.json,c.json --competitors c.json
node history.mjs render
```

## Prerequisites

- **Node.js ≥ 22** and **pnpm** (or npm)
- **Playwright Chromium** (`npx playwright install chromium`)

## Quick start

### Option A — Against published npm packages

```bash
cd competitors
pnpm install
pnpm add -D @aceshooting/lyra-ui @aceshooting/lyra-3d
npx playwright install chromium
pnpm run bench:all -- --label local
```

### Option B — Against a local `lyra-ui` checkout

Place `lyra-ui` beside this repository (`../lyra-ui`, already built with `pnpm build`), or point
`LYRA_UI_REPO` to your local checkout. Every script here reads that variable:

```bash
cd competitors
pnpm install
LYRA_UI_REPO=/path/to/lyra-ui pnpm run bench:all -- --label candidate
```

Run a single category or bundles only:

```bash
pnpm --dir competitors run bench:bundles
pnpm --dir competitors run bench:runtime -- --category data-grids
pnpm --dir competitors run bench:runtime -- --category components,chart-types --screenshots shots
```

`--category` takes a comma-separated list of categories, workloads or scenario ids. `--screenshots <dir>`
saves a picture of every scenario after its mount, to check that all libraries show the same content.
`--runs <n>` sets the repetitions (default 5), `--no-bundles` leaves out the bundle sizes and `--graphics gpu` uses a host GPU instead of software
rendering.

Reports are written to `results/competitors-<label>.json` and `results/competitors-<label>.md`
(gitignored by default so local runs stay clean).

## Methodology & fair-play notes

- **JS and CSS are measured separately and summed transparently** (`esbuild` minified ESM, gzip
  level 9 and brotli quality 11).
- **Deterministic seeded datasets** (`competitors/src/data.js`) guarantee every library renders
  the exact same data, column counts, scroll steps, sort/filter sequences, and graph topology.
- **No cross-library contamination**: each scenario runs in a fresh page context from an isolated
  production bundle.
- **Same visible work**: in categories 6 and 7 every library gets the same items, texts, size of the
  drawing area and number of updates, through the API its own documentation recommends. A library
  without a counterpart is left out of that workload instead of being imitated.
- **Known limit of `lr-chart`**: it draws at most 1,000 records and samples longer data, so its
  `bar-10k` row does less drawing than the other rows; `lr-lite-chart` is the Lyra UI row that has
  to be compared there. `scatter-1k` stays within that limit for all libraries.
- **No animations**: pages run with reduced motion. Web Awesome popups have their own duration
  properties, which are set to zero, and chart libraries draw without animation.
- **Opened means visible**: an open or close step ends when the content is visible or gone in the
  rendered page, not when an event says so.
- **Contributions welcome:** If any library can be configured more idiomatically or fairly using
  its public documented API without dropping tested features, please open an issue or PR!

## License

[MIT](LICENSE)
