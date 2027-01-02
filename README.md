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
| **3. Data Grids & Tables** | `grid-10k-x20`, `grid-50k-x20` (virtual scroll + sort + filter), `table-page-100x20` (the same page of 100 rows and 20 columns in every library) | `lr-data-grid`, `lr-table`, `@tanstack/table-core` + `@tanstack/virtual-core`, `@revolist/revogrid`, `ag-grid-community` |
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
- **`component-sizes.mjs`**: Initial download, and size with all on-demand parts, of every component alone.
- **`sweep-all-348.mjs`**: Automated mount/update/unmount/memory sweep across the full Lyra UI
  component catalog.
- **`call-counts.mjs`**: Counts how often each function runs for one user action, for every
  component, from a Lyra UI source checkout. It measures no time, so the counts do not depend on
  machine speed; `--summarize` ranks repeated work by cause.

## Results for Lyra UI 39.0.1

Median stress time in milliseconds over 9 runs, with main-thread CPU time in parentheses; lower is
better. Chromium 161, AMD EPYC 7662 (16 of its 128 threads), GPU rendering on a Tesla T4, 2026-12-31.
The best other library is the one with the shortest stress time. "Ahead" and "less CPU" mean that the
ranges of the runs do not overlap. [RESULTS.md](RESULTS.md) has every library, the spread of the runs
and the bundle sizes; [HISTORY.md](HISTORY.md) compares the releases.

| Workload | Lyra UI | Best other library | Reading |
|---|---:|---:|---|
| 500 sparklines | 196 (364) | uPlot 1101 (684) | Lyra ahead, Lyra uses less CPU |
| Grid, 50k rows × 20 | 505 (408) | RevoGrid 595 (370) | Lyra ahead, RevoGrid uses less CPU |
| Grid, 10k rows × 20 | 482 (312) | TanStack 514 (454), headless | Lyra ahead, Lyra uses less CPU |
| Table, 10k rows × 20 (`lr-table`) | 641 (562) | TanStack 514 (454), headless | TanStack ahead, TanStack uses less CPU |
| Page of 100 rows × 20 (`lr-table`) | 731 (544) | TanStack 902 (655), headless | Lyra ahead, Lyra uses less CPU |
| Page of 100 rows × 20 (`lr-data-grid`) | 958 (910) | TanStack 902 (655), headless | TanStack ahead, TanStack uses less CPU |
| Bar chart, 10k points | 108 (148) | uPlot 107 (80) | tie, uPlot uses less CPU |
| Line chart, 50k points, streaming | 556 (224) | uPlot 558 (327) | tie, Lyra uses less CPU |
| Virtual list, 100k rows | 571 (142) | TanStack 577 (140), headless | tie |
| Graph, 10k nodes and 20k edges, WebGL2 | 491 (256) | Sigma 492 (499) | tie, Lyra uses less CPU |
| 200 inputs | 73 (161) | Fluent UI 72 (104) | tie, Fluent UI uses less CPU |
| 20 dialog open and close cycles | 661 (153) | Shoelace 659 (100) | tie, Shoelace uses less CPU |
| 500 buttons | 196 (295) | Shoelace 168 (242) | Shoelace ahead, Shoelace uses less CPU |
| Five-component kit, initial download, gzip | 117 KiB | Shoelace 31 KiB | Lyra is the largest |
| Five-component kit with all on-demand parts, gzip | 141 KiB | Shoelace 31 KiB | Lyra is the largest |

Several workloads replay a fixed number of 60 Hz frames, so equal times often mean that both
libraries kept up; compare the CPU time there.

In the 58 workloads of categories 6 and 7, each time against the best other library for that value:

| Value | Lyra UI ahead | Tie | Lyra UI behind |
|---|---:|---:|---:|
| Stress time | 7 | 44 | 7 |
| CPU time | 13 | 13 | 32 |
| Mount time | 5 | 19 | 34 |

Lyra UI is behind in stress time in `code-highlight` (194 ms, Web Awesome 73 ms), `markdown` (111 ms, Web Awesome 70 ms), `tree-500` (83 ms, Web Awesome 56 ms), `treemap-200` (246 ms, ECharts 190 ms), `timeline` (90 ms, Web Awesome 74 ms), `slider` (83 ms, Shoelace 72 ms), `accordion` (86 ms, Fluent UI 78 ms).

The download of the five-component kit in KiB, gzip, with the smallest theme of each library. The
initial download is the entry and everything it imports statically; the other column adds the parts
that are requested later. Lyra UI 38.4.0 had 118.7 and 127.0 KiB.

| Library | Initial download | With all on-demand parts |
|---|---:|---:|
| Lyra UI | 117.4 | 141.0 |
| Shoelace | 31.3 | 31.3 |
| Fluent UI | 31.8 | 31.8 |
| Material Web | 32.2 | 32.2 |
| Web Awesome | 56.6 | 56.6 |

Some on-demand parts are requested as soon as a component is shown, so the initial download alone can
look better than what a page fetches. A single browser check, JavaScript in KiB, gzip, optional peers
included, 38.4.0 and then 39.0.1:

| Component | Initial download | Fetched after showing one |
|---|---:|---:|
| `lr-button` | 39.1, 38.9 | 43.2, 44.9 |
| `lr-input` | 54.6, 58.1 | 58.6, 64.1 |
| `lr-virtual-list` | 47.7, 54.7 | 51.6, 60.6 |
| `lr-transfer-manager` | 43.2, 56.9 | 47.2, 67.8 |
| `lr-table` | 84.9, 86.3 | 88.9, 110.1 |
| `lr-markdown` | 81.6, 76.7 | 123.5, 124.1 |
| `lr-style-panel` | 154.1, 79.4 | 158.5, 200.7 |
| `lr-date-input` | 81.6, 95.2 | 85.6, 104.8 |

39.0.1 fetches more than 38.4.0 for each of the eight.

## History per release

[HISTORY.md](HISTORY.md) compares the published Lyra UI releases from 38.3.0 on: every component, the
stress workloads, the competitor workloads and the bundle sizes, from the published npm packages.

Times from different machines cannot be compared, so every column names its machine and two releases
are compared only on the same one:

- **Machine A:** 38.3.0 and 38.4.0, GPU rendering on a GeForce RTX 3060 in the competitor workloads.
- **Machine B:** 38.4.0 and 39.0.1, measured in one session in alternating order, with one browser at
  a time and `NODE_ENV=production`. The competitor workloads used GPU rendering on a Tesla T4; the
  component sweeps and stress workloads used software rendering, which makes large canvas charts
  much slower than on a GPU. The other libraries were measured once, beside 39.0.1.

The first numbers of 38.4.0 stay in `history/38.4.0.json`; the new ones are in `history/38.4.0-B.json`.

The component sweep runs the 20 rounds of property changes once untimed and waits for the content before
it times them, with the same `streamingRender` mode in every release. The entries up to 39.0.1 were
recorded without that pass, so their property changes are not compared with later ones.

Add a release with three component sweeps, three stress runs and one competitor run. Measure the
previous release again when the machine changes; `--machine` names it:

```bash
LYRA_UI_REPO=/path/to/lyra-ui node component-sizes.mjs --out sizes.json
node history.mjs record --version <version> --machine B --commit <sha> --date <yyyy-mm-dd> \
  --sweep a.json,b.json,c.json --stress a.json,b.json,c.json --competitors c.json --sizes sizes.json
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

`--join a.json,b.json` joins reports of single categories into one report, so that a long run can be
measured in blocks.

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
