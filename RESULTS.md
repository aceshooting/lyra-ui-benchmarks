# Head-to-Head Competitor Benchmark Report: Lyra UI 39.0.1

- **Generated:** 2026-12-31T21:58:31.476Z
- **Environment:** linux-x64 (AMD EPYC 7662 64-Core Processor, 16 of 128 threads, 503.5 GiB RAM, Node v22.24.0)
- **Runs:** median of 9 per scenario, shuffled order; Chromium 161.0.8219.4; gpu graphics (ANGLE (NVIDIA Corporation, Tesla T4/PCIe/SSE2, OpenGL ES 3.2))
- **Methodology:** Production minified ESM via `esbuild` (gzip-9 & brotli-11, JS + CSS reported separately); headless Chromium CDP (`Performance.getMetrics`, explicit `HeapProfiler.collectGarbage` before/after, Cycle 1 & Cycle 2 retention, 1440×900 viewport, identical seeded datasets). Stress time includes the scripted 60 Hz frames, so close results often share that floor; CPU time (main-thread tasks over import, mount and stress) separates them. TanStack entries are headless: they exclude the interface a full grid ships.
- **Errors column:** a single error is the browser's request for a missing favicon on the first page of a block. The 8,640 errors of `@fluentui/web-components` in `tree-500` are one console message of that library, repeated for its tree items.

## Pinned Package Versions

| Package | Version |
| --- | --- |
| `@aceshooting/lyra-ui` | `39.0.1` |
| `@awesome.me/webawesome` | `3.16.0` |
| `@fluentui/tokens` | `1.0.0-alpha.25` |
| `@fluentui/web-components` | `3.3.0` |
| `@lit-labs/virtualizer` | `2.1.1` |
| `@material/web` | `2.5.0` |
| `@revolist/revogrid` | `4.35.0` |
| `@shoelace-style/shoelace` | `2.20.1` |
| `@stencil/core` | `4.45.8` |
| `@tanstack/table-core` | `9.3.8` |
| `@tanstack/virtual-core` | `3.22.5` |
| `ag-grid-community` | `37.0.0` |
| `chart.js` | `4.6.4` |
| `cytoscape` | `3.35.1` |
| `echarts` | `6.1.0` |
| `esbuild` | `0.25.12` |
| `graphology` | `0.26.0` |
| `lit` | `3.3.3` |
| `playwright` | `1.66.1` |
| `sigma` | `4.1.4` |
| `uplot` | `1.6.32` |

## 1. Core UI Primitives (Button, Input, Dialog, 5-Tag Kit)

### Bundle Size (KiB — minified ESM, gzip-9 / brotli-11)

| Entry | Scope | JS Raw | JS gz / br | CSS gz / br | Total gz / br | First load gz / br | Amortized / comp (gz) | Modules |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| lr-button (JS only) | `single-button` | 178.0 KiB | 54.7 / 48.1 | 0 | **54.7 / 48.1** | 38.9 / 34.9 | — | 108 |
| lr-button + theme-core.css | `single-button-themed` | 178.0 KiB | 54.7 / 48.1 | 10.2 / 7.9 | **64.9 / 56.0** | 49.1 / 42.9 | — | 108 |
| lr-button + theme.css (full looks) | `single-button-themed-full` | 178.0 KiB | 54.7 / 48.1 | 13.1 / 9.7 | **67.8 / 57.8** | 52.0 / 44.7 | — | 108 |
| sl-button + light.css | `single-button` | 62.2 KiB | 18.2 / 15.7 | 3.9 / 3.0 | **22.1 / 18.7** | 22.1 / 18.7 | — | 48 |
| wa-button + themes/default.css | `single-button` | 163.3 KiB | 39.9 / 33.9 | 6.6 / 3.9 | **46.4 / 37.7** | 46.4 / 37.7 | — | 55 |
| md-filled-button (self-contained shadow CSS) | `single-button` | 48.4 KiB | 14.1 / 12.7 | 0 | **14.1 / 12.7** | 14.1 / 12.7 | — | 46 |
| fluent-button (FAST + setTheme) | `single-button` | 62.2 KiB | 18.5 / 16.6 | 0 | **18.5 / 16.6** | 18.5 / 16.6 | — | 74 |
| lr-input (JS only) | `single-input` | 258.5 KiB | 80.1 / 69.2 | 0 | **80.1 / 69.2** | 58.1 / 51.8 | — | 141 |
| sl-input + light.css | `single-input` | 59.6 KiB | 17.8 / 15.6 | 3.9 / 3.0 | **21.7 / 18.6** | 21.7 / 18.6 | — | 48 |
| wa-input + themes/default.css | `single-input` | 158.3 KiB | 39.3 / 33.7 | 6.6 / 3.9 | **45.9 / 37.5** | 45.9 / 37.5 | — | 55 |
| md-outlined-text-field | `single-input` | 83.9 KiB | 19.5 / 16.6 | 0 | **19.5 / 16.6** | 19.5 / 16.6 | — | 50 |
| fluent-text-input | `single-input` | 62.6 KiB | 19.1 / 17.1 | 0 | **19.1 / 17.1** | 19.1 / 17.1 | — | 77 |
| lr-dialog (JS only) | `single-dialog` | 247.7 KiB | 75.9 / 66.3 | 0 | **75.9 / 66.3** | 59.5 / 53.4 | — | 137 |
| sl-dialog + light.css | `single-dialog` | 52.3 KiB | 17.5 / 15.4 | 3.9 / 3.0 | **21.4 / 18.4** | 21.4 / 18.4 | — | 54 |
| wa-dialog + themes/default.css | `single-dialog` | 175.4 KiB | 43.0 / 36.5 | 6.6 / 3.9 | **49.6 / 40.3** | 49.6 / 40.3 | — | 66 |
| md-dialog | `single-dialog` | 35.2 KiB | 11.4 / 10.3 | 0 | **11.4 / 10.3** | 11.4 / 10.3 | — | 33 |
| fluent-dialog | `single-dialog` | 52.6 KiB | 16.5 / 14.8 | 0 | **16.5 / 14.8** | 16.5 / 14.8 | — | 68 |
| Lyra 5-kit (button, input, dialog, checkbox, badge) + theme-core.css | `kit-5` | 443.5 KiB | 130.8 / 109.8 | 10.2 / 7.9 | **141.0 / 117.8** | 117.4 / 100.5 | 28.2 KiB | 218 |
| Lyra 5-kit + theme.css (full multi-look bundle) | `kit-5-full-theme` | 443.5 KiB | 130.8 / 109.8 | 13.1 / 9.7 | **143.9 / 119.5** | 120.3 / 102.3 | 28.8 KiB | 218 |
| Shoelace 5-kit (button, input, dialog, checkbox, badge) + light.css | `kit-5` | 109.2 KiB | 27.4 / 23.4 | 3.9 / 3.0 | **31.3 / 26.3** | 31.3 / 26.3 | 6.3 KiB | 77 |
| Web Awesome 5-kit (button, input, dialog, checkbox, badge) + themes/default.css | `kit-5` | 204.2 KiB | 50.0 / 41.4 | 6.6 / 3.9 | **56.6 / 45.3** | 56.6 / 45.3 | 11.3 KiB | 82 |
| Web Awesome 5-kit + webawesome.css (native+utilities+theme) | `kit-5-full-theme` | 204.2 KiB | 50.0 / 41.4 | 13.8 / 9.8 | **63.9 / 51.2** | 63.9 / 51.2 | 12.8 KiB | 82 |
| Material Web 5-kit (filled-button, outlined-text-field, dialog, checkbox, switch) | `kit-5` | 148.0 KiB | 32.2 / 27.2 | 0 | **32.2 / 27.2** | 32.2 / 27.2 | 6.4 KiB | 83 |
| Fluent UI 5-kit (button, text-input, dialog, checkbox, badge) + setTheme | `kit-5` | 116.4 KiB | 31.8 / 27.1 | 0 | **31.8 / 27.1** | 31.8 / 27.1 | 6.4 KiB | 144 |

### Runtime: `buttons-500`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 16.2 | 115.8 | **195.8** (184.3–215.8) | 295.4 (275.1–314.6) | 56.5 | 33.8 (8) | 62.2 | 33.4 / 33.4 | 5.7 | 0.53 / 0.02 | 10042 | 0 |
| @shoelace-style/shoelace | 8.0 | 99.1 | **167.6** (160.7–176.0) | 241.7 (229.8–253.5) | 29.5 | 41.0 (8) | 32.0 | 33.4 / 33.4 | 6.2 | 0.32 / 0.01 | 12046 | 0 |
| @awesome.me/webawesome | 10.4 | 106.3 | **185.9** (181.7–207.1) | 269.9 (252.9–288.2) | 52.8 | 37.6 (8) | 39.1 | 33.4 / 33.4 | 4.8 | 0.35 / 0.01 | 12546 | 0 |
| @material/web | 14.6 | 189.3 | **334.4** (331.8–342.5) | 532.0 (525.9–552.8) | 58.4 | 89.3 (8) | 128.8 | 83.3 / 83.3 | 5.6 | 0.35 / 0.21 | 27751 | 0 |
| @fluentui/web-components | 18.5 | 61.3 | **263.0** (253.8–279.4) | 314.8 (302.2–336.8) | 44.2 | 44.6 (8) | 92.5 | 50.1 / 50.1 | 2.1 | 0.33 / 0.01 | 7763 | 0 |

### Runtime: `inputs-200`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 26.2 | 113.6 | **73.1** (67.7–78.7) | 161.2 (146.1–173.4) | 37.8 | 17.1 (5) | 19.5 | 16.7 / 16.7 | 4.6 | 0.58 / 0.02 | 9069 | 0 |
| @shoelace-style/shoelace | 7.6 | 79.9 | **72.9** (67.8–81.9) | 145.7 (137.2–158.8) | 31.4 | 22.7 (5) | 12.6 | 16.7 / 16.7 | 3.3 | 0.26 / 0.00 | 14870 | 0 |
| @awesome.me/webawesome | 11.0 | 81.9 | **73.7** (66.9–76.4) | 148.3 (136.1–165.1) | 21.9 | 27.6 (5) | 11.3 | 16.7 / 16.7 | 2.9 | 0.29 / 0.00 | 7655 | 0 |
| @material/web | 17.0 | 170.7 | **98.1** (96.7–113.3) | 281.9 (266.0–308.9) | 49.8 | 67.0 (5) | 25.1 | 33.3 / 33.3 | 4.5 | 0.33 / 0.01 | 30167 | 0 |
| @fluentui/web-components | 18.5 | 56.3 | **71.9** (67.2–80.4) | 103.6 (92.8–107.7) | 36.8 | 15.5 (5) | 12.0 | 16.7 / 16.7 | 2.5 | 0.36 / 0.01 | 5483 | 0 |

### Runtime: `dialog-churn`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 19.4 | 12.9 | **661.3** (655.1–688.3) | 153.1 (143.2–166.2) | 12.2 | 9.1 (42) | 37.0 | 16.7 / 16.8 | 2.8 | 0.90 / 0.20 | 183 | 0 |
| @shoelace-style/shoelace | 8.5 | 11.7 | **658.7** (650.0–663.5) | 99.6 (74.8–105.3) | 11.8 | 9.8 (41) | 29.5 | 16.8 / 16.8 | 1.7 | 0.30 / 0.20 | 172 | 1 |
| @awesome.me/webawesome | 13.0 | 17.0 | **1326.4** (1314.0–1328.8) | 192.7 (177.9–202.1) | 12.5 | 14.3 (61) | 91.6 | 16.8 / 16.8 | 2.1 | 0.51 / 0.02 | 211 | 0 |
| @material/web | 16.4 | 10.9 | **662.3** (653.8–663.7) | 78.4 (76.9–91.1) | 4.0 | 14.1 (100) | 16.4 | 16.8 / 16.8 | 1.4 | 0.19 / 0.01 | 386 | 0 |
| @fluentui/web-components | 20.4 | 7.0 | **660.4** (653.6–663.0) | 50.5 (49.4–53.3) | 10.3 | 6.4 (42) | 16.4 | 16.8 / 16.8 | 1.3 | 0.19 / 0.01 | 90 | 0 |

## 2. Charts & Sparklines (10k Bar, 50k Line Stream, 500 Sparklines)

### Bundle Size (KiB — minified ESM, gzip-9 / brotli-11)

| Entry | Scope | JS Raw | JS gz / br | CSS gz / br | Total gz / br | First load gz / br | Amortized / comp (gz) | Modules |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| lr-lite-chart (zero-peer SVG line/bar/pie + zoom + overview) | `chart-lite` | 473.4 KiB | 154.5 / 129.8 | 0 | **154.5 / 129.8** | 104.5 / 92.6 | — | 200 |
| lr-chart (wrapper only, chart.js external) | `chart-wrapper-only` | 455.4 KiB | 143.9 / 122.1 | 0 | **143.9 / 122.1** | 90.0 / 81.2 | — | 190 |
| lr-chart + chart.js (standalone bundled) | `chart-full` | 673.7 KiB | 219.3 / 185.1 | 0 | **219.3 / 185.1** | 90.0 / 81.2 | — | 196 |
| lr-sparkline (zero-peer SVG) | `sparkline` | 142.6 KiB | 47.4 / 41.6 | 0 | **47.4 / 41.6** | 35.1 / 31.5 | — | 82 |
| uPlot (Canvas 2D + uPlot.min.css) | `chart-full` | 50.8 KiB | 22.6 / 20.4 | 0.7 / 0.5 | **23.3 / 20.9** | 23.3 / 20.9 | — | 2 |
| Chart.js (tree-shaken line+bar+scales+tooltip+legend) | `chart-treeshaken` | 190.1 KiB | 66.4 / 57.7 | 0 | **66.4 / 57.7** | 66.4 / 57.7 | — | 4 |
| Chart.js (chart.js/auto) | `chart-full` | 216.8 KiB | 74.6 / 64.3 | 0 | **74.6 / 64.3** | 74.6 / 64.3 | — | 5 |
| ECharts (echarts/core + BarChart + LineChart + Grid + Tooltip + Legend + Canvas) | `chart-treeshaken` | 542.3 KiB | 185.2 / 156.8 | 0 | **185.2 / 156.8** | 185.2 / 156.8 | — | 587 |
| ECharts (full bundle) | `chart-full` | 1114.0 KiB | 374.1 / 304.1 | 0 | **374.1 / 304.1** | 374.1 / 304.1 | — | 594 |

### Runtime: `bar-10k`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui (lr-lite-chart) | 39.9 | 83.7 | **107.7** (98.8–113.1) | 147.7 (140.0–150.8) | 17.4 | 12.1 (14) | 3.3 | 16.8 / 16.8 | 4.3 | 1.35 / 0.15 | 2015 | 0 |
| @aceshooting/lyra-ui (lr-chart) | 54.6 | 141.2 | **191.5** (186.4–221.5) | 304.9 (295.5–320.6) | 117.6 | 11.8 (17) | 3.0 | 50.0 / 50.0 | 9.4 | 2.15 / 0.17 | 1817 | 0 |
| uplot | 22.4 | 36.6 | **107.4** (98.7–114.4) | 80.1 (74.5–90.7) | 0.3 | 1.6 (8) | 1.1 | 16.7 / 16.7 | 2.4 | 0.40 / 0.03 | 64 | 0 |
| chart.js | 27.0 | 286.8 | **1538.8** (1509.7–1616.3) | 1844.8 (1819.8–1903.5) | 435.4 | 0.7 (13) | 0.8 | 333.3 / 333.3 | 53.8 | 1.16 / 0.01 | 25 | 0 |
| echarts | 44.7 | 80.8 | **113.1** (103.4–117.8) | 181.0 (166.3–184.0) | 37.0 | 0.5 (8) | 0.7 | 16.7 / 16.7 | 5.8 | 1.45 / 0.20 | 29 | 0 |

### Runtime: `line-50k-stream`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui (lr-lite-chart) | 45.4 | 75.4 | **556.1** (548.9–564.6) | 224.3 (201.0–227.7) | 66.7 | 12.8 (12) | 3.6 | 16.8 / 16.8 | 5.8 | 1.52 / 0.25 | 1965 | 1 |
| @aceshooting/lyra-ui (lr-chart prepared) | 39.3 | 122.2 | **563.6** (562.9–580.2) | 512.2 (493.6–526.7) | 119.3 | 7.7 (17) | 3.0 | 16.8 / 16.8 | 17.7 | 2.54 / 0.13 | 1827 | 0 |
| uplot | 22.0 | 25.3 | **557.6** (547.9–562.1) | 326.6 (310.0–337.9) | 0.7 | 1.7 (9) | 1.0 | 16.8 / 16.8 | 4.3 | 0.47 / 0.20 | 64 | 0 |
| chart.js | 22.3 | 86.2 | **962.9** (953.8–1014.0) | 1075.6 (1056.1–1129.0) | 40.2 | 0.7 (14) | 0.8 | 33.4 / 66.7 | 40.8 | 1.14 / 0.01 | 25 | 0 |
| echarts | 60.7 | 73.7 | **569.1** (558.7–571.4) | 420.8 (409.0–434.8) | 4.9 | 0.3 (9) | 0.5 | 16.7 / 33.3 | 21.9 | 2.04 / 0.00 | 27 | 0 |

### Runtime: `sparkline-500`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui (lr-sparkline) | 12.6 | 159.7 | **196.3** (187.8–201.9) | 363.6 (354.6–383.8) | 19.7 | 37.4 (5) | 25.0 | 66.6 / 66.6 | 21.4 | 0.80 / 0.04 | 5539 | 0 |
| uplot | 20.4 | 144.2 | **1101.4** (1025.9–1225.8) | 683.8 (616.2–849.4) | 0.9 | 4.9 (1) | 6.4 | 416.6 / 416.6 | 12.4 | 0.80 / 0.13 | 3026 | 0 |
| chart.js | 22.0 | 863.5 | **1575.4** (1549.6–1733.3) | 2595.4 (2572.6–2632.4) | 0.7 | 1.9 (1) | 11.9 | 650.0 / 650.0 | 110.8 | 1.19 / 0.03 | 1024 | 0 |
| echarts | 42.6 | 547.3 | **1389.8** (1212.7–1426.1) | 1933.3 (1757.7–1991.6) | 9.4 | 2.4 (1) | 4.5 | 533.3 / 533.3 | 86.5 | 1.76 / 0.06 | 1524 | 0 |

## 3. Data Grids & Tables (10k×20 & 50k×20 Virtual Scroll + Sort + Filter, Page of 100×20)

### Bundle Size (KiB — minified ESM, gzip-9 / brotli-11)

| Entry | Scope | JS Raw | JS gz / br | CSS gz / br | Total gz / br | First load gz / br | Amortized / comp (gz) | Modules |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| lr-data-grid (virtualized 2D grid + sort/filter/search/edit/pin/group/export) | `grid-full` | 874.6 KiB | 259.1 / 213.0 | 0 | **259.1 / 213.0** | 116.1 / 102.9 | — | 324 |
| lr-table (sortable/filterable/paginated table) | `table` | 501.2 KiB | 148.2 / 124.8 | 0 | **148.2 / 124.8** | 86.3 / 77.1 | — | 227 |
| TanStack Table v9 (sort+colFilter+globalFilter) + TanStack Virtual v3 | `grid-headless` | 89.8 KiB | 26.9 / 24.4 | 0 | **26.9 / 24.4** | 26.9 / 24.4 | — | 99 |
| RevoGrid standalone custom element | `grid-full` | 346.8 KiB | 99.8 / 84.5 | 0 | **99.8 / 84.5** | 99.8 / 84.5 | — | 31 |
| AG Grid v37 (ClientSideRowModel + ColumnApi + ScrollApi + Filters + themeQuartz) | `grid-modular` | 975.8 KiB | 277.0 / 225.4 | 0 | **277.0 / 225.4** | 277.0 / 225.4 | — | 3 |
| AG Grid v37 (AllCommunityModule + themeQuartz) | `grid-full` | 1288.5 KiB | 363.7 / 293.4 | 0 | **363.7 / 293.4** | 363.7 / 293.4 | — | 3 |

### Runtime: `grid-10k-x20`

- The libraries do not do the same work here. `table-page-100x20` compares them on the same page.
- `lr-table` has no row virtualization: it shows pages of 100 full rows, turns four pages and searches the text of all columns, while the others keep only the rows near the visible ones and filter one column.
- `lr-data-grid` also leaves out the columns outside the box and draws 11 of the 20 columns at first, as RevoGrid does; TanStack draws all 20.
- The TanStack entry is headless: it has no resize handles, filter controls, keyboard handling or cell roles.
- The mount of RevoGrid ends with its first cells. Until Lyra UI 38.4.0 it contained a fixed wait of 60 ms instead.

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui (lr-data-grid) | 39.2 | 64.8 | **481.6** (467.7–490.7) | 312.4 (290.7–336.6) | 35.0 | 48.4 (49) | 60.7 | 16.8 / 33.2 | 9.1 | 1.02 / 0.25 | 1454 | 0 |
| @aceshooting/lyra-ui (lr-table) | 29.2 | 115.7 | **640.7** (631.0–656.8) | 561.8 (550.8–577.3) | 14.9 | 195.1 (12) | 35.6 | 50.0 / 50.1 | 11.7 | 1.45 / 0.03 | 16223 | 0 |
| @tanstack/table-core + virtual-core | 16.2 | 42.7 | **514.3** (503.5–539.5) | 454.0 (441.4–469.5) | 85.1 | 111.5 (39) | 60.9 | 33.3 / 33.4 | 6.6 | 0.54 / 0.21 | 32937 | 0 |
| @revolist/revogrid | 37.9 | 138.0 | **578.5** (576.7–586.1) | 331.4 (321.1–336.1) | 55.4 | 36.3 (28) | 13.2 | 16.7 / 16.8 | 9.3 | 1.29 / 0.10 | 860 | 0 |
| ag-grid-community | 62.9 | 107.1 | **650.8** (619.8–695.7) | 642.4 (629.7–671.3) | 200.4 | 58.6 (68) | 89.6 | 33.4 / 33.4 | 30.6 | 2.21 / 0.04 | 19708 | 0 |

### Runtime: `grid-50k-x20`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui (lr-data-grid) | 49.3 | 66.5 | **505.2** (496.9–510.6) | 408.1 (398.5–413.3) | 29.7 | 47.9 (49) | 61.0 | 33.3 / 33.4 | 31.4 | 1.21 / 0.05 | 1477 | 0 |
| @tanstack/table-core + virtual-core | 13.1 | 39.3 | **594.8** (581.9–624.5) | 577.7 (562.0–616.3) | 91.1 | 109.3 (39) | 59.7 | 49.9 / 50.0 | 37.8 | 0.73 / 0.02 | 32896 | 0 |
| @revolist/revogrid | 31.4 | 129.1 | **594.6** (579.3–596.2) | 369.6 (341.3–395.7) | 46.1 | 29.8 (32) | 12.6 | 16.8 / 33.3 | 30.7 | 1.30 / 0.10 | 1286 | 0 |
| ag-grid-community | 56.1 | 109.2 | **828.1** (809.2–838.5) | 880.1 (871.7–908.3) | 197.4 | 59.5 (68) | 90.3 | 66.7 / 100.0 | 57.3 | 2.21 / 0.04 | 18664 | 1 |

### Runtime: `table-page-100x20`

- Every library shows a page of 100 rows with all 20 columns of 130 px. After the mount and after each of the 33 steps the harness checks that 2,000 cells are in the document and that the first row is the expected one; a run without them fails.
- Row and column virtualization is off, with the documented option of each library. This is the usual way for `lr-table` and TanStack Table, and not the strength of the grids.
- RevoGrid has no paging in its free version: the page around it sorts, filters and hands over 100 rows. `lr-table` searches the text of all columns; the others filter one column.
- `lr-data-grid` draws every row only without a maximum height, so the box around it scrolls and its header scrolls along.
- With these settings the two Lyra UI components wrap long text in taller rows; the others cut it off.
- TanStack Table is headless here too: no resize handles, filter controls, keyboard handling or paging bar.

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui (lr-table) | 42.4 | 114.2 | **731.3** (719.6–741.8) | 543.5 (528.3–562.4) | 13.9 | 169.3 (11) | 36.0 | 50.0 / 50.0 | 14.8 | 1.48 / 0.03 | 16190 | 1 |
| @aceshooting/lyra-ui (lr-data-grid) | 53.3 | 172.9 | **958.0** (945.1–999.0) | 910.1 (892.3–942.3) | 18.3 | 233.5 (18) | 48.3 | 66.7 / 83.3 | 14.6 | 1.59 / 0.03 | 14963 | 0 |
| @tanstack/table-core | 13.7 | 68.0 | **902.1** (892.7–913.6) | 654.7 (636.0–666.2) | 5.8 | 207.8 (11) | 73.7 | 66.7 / 66.7 | 9.8 | 0.61 / 0.01 | 32869 | 0 |
| @revolist/revogrid | 31.4 | 186.5 | **1124.8** (1105.4–1174.2) | 1096.4 (1076.7–1119.7) | 39.9 | 136.1 (22) | 30.1 | 66.6 / 66.7 | 20.0 | 1.33 / 0.08 | 4455 | 0 |
| ag-grid-community | 52.2 | 203.0 | **1463.4** (1442.8–1476.3) | 1499.3 (1478.8–1516.9) | 10.1 | 130.5 (42) | 162.2 | 116.7 / 116.7 | 56.4 | 2.35 / 0.05 | 44027 | 0 |

## 4. Virtual Lists (100k Rows Mount + Rapid Scroll + Source Swap)

### Bundle Size (KiB — minified ESM, gzip-9 / brotli-11)

| Entry | Scope | JS Raw | JS gz / br | CSS gz / br | Total gz / br | First load gz / br | Amortized / comp (gz) | Modules |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| lr-virtual-list (Shadow/Light DOM + ResizeObserver + sticky groups + gallery) | `virtual-list` | 214.9 KiB | 67.0 / 58.7 | 0 | **67.0 / 58.7** | 54.6 / 48.6 | — | 112 |
| <lit-virtualizer> custom element | `virtual-list` | 50.8 KiB | 15.2 / 13.7 | 0 | **15.2 / 13.7** | 12.2 / 11.0 | — | 26 |
| lit-virtualizer virtualize() directive + Lit | `virtual-list-directive` | 48.9 KiB | 14.7 / 13.2 | 0 | **14.7 / 13.2** | 11.6 / 10.5 | — | 21 |
| @tanstack/virtual-core (headless vanilla Virtualizer) | `virtual-list-headless` | 44.8 KiB | 12.8 / 11.6 | 0 | **12.8 / 11.6** | 12.8 / 11.6 | — | 7 |

### Runtime: `virtual-100k`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui (lr-virtual-list) | 23.3 | 27.2 | **571.0** (566.1–578.7) | 142.1 (138.5–147.3) | 11.4 | 20.5 (37) | 23.0 | 16.7 / 16.8 | 2.6 | 0.61 / 0.21 | 1919 | 0 |
| @lit-labs/virtualizer | 12.3 | 14.2 | **682.8** (676.0–691.0) | 540.5 (516.0–558.3) | 104.7 | 45.4 (68) | 23.9 | 33.4 / 66.7 | 63.4 | 0.56 / 0.01 | 39577 | 0 |
| @tanstack/virtual-core | 13.3 | 19.9 | **576.9** (566.9–580.9) | 140.3 (113.8–144.4) | 30.6 | 33.0 (68) | 18.7 | 16.8 / 16.8 | 1.9 | 0.32 / 0.00 | 1478 | 0 |

## 5. Large Graphs (10k Nodes / 20k Edges Render + Pan/Zoom + Hover)

### Bundle Size (KiB — minified ESM, gzip-9 / brotli-11)

| Entry | Scope | JS Raw | JS gz / br | CSS gz / br | Total gz / br | First load gz / br | Amortized / comp (gz) | Modules |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| lr-graph (component only, d3-* & lyra-3d external) | `graph-wrapper-only` | 660.1 KiB | 200.2 / 166.1 | 0 | **200.2 / 166.1** | 77.2 / 69.2 | — | 260 |
| lr-graph 2D + d3-force/drag/zoom/selection (bundled) | `graph-2d-full` | 729.8 KiB | 224.1 / 186.1 | 0 | **224.1 / 186.1** | 102.5 / 91.5 | — | 271 |
| lr-graph 2D preset + d3-zoom/selection (bundled, no d3-force) | `graph-2d-preset` | 713.3 KiB | 218.2 / 181.5 | 0 | **218.2 / 181.5** | 95.8 / 85.6 | — | 268 |
| lr-graph + @aceshooting/lyra-3d/graph-gl2 (raw WebGL2, zero Three.js) | `graph-webgl` | 746.0 KiB | 229.0 / 189.8 | 0 | **229.0 / 189.8** | 105.9 / 94.4 | — | 279 |
| lr-graph + @aceshooting/lyra-3d/graph (Three.js WebGL engine bundled) | `graph-3d-webgl` | 1402.9 KiB | 406.0 / 334.0 | 0 | **406.0 / 334.0** | 259.2 / 222.1 | — | 307 |
| Sigma v4 (WebGL2) + Graphology | `graph-webgl` | 446.0 KiB | 113.2 / 92.0 | 0 | **113.2 / 92.0** | 113.2 / 92.0 | — | 18 |
| Cytoscape v3 (Canvas 2D) | `graph-canvas` | 441.5 KiB | 141.1 / 118.9 | 0 | **141.1 / 118.9** | 141.1 / 118.9 | — | 2 |

### Runtime: `graph-10k-20k`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui (lr-graph WebGL2 graph-gl2) | 68.0 | 175.2 | **491.0** (483.8–496.8) | 255.9 (236.3–337.7) | 75.8 | 2.3 (9) | 1.5 | 16.7 / 16.8 | 7.7 | 1.64 / 0.12 | 261 | 0 |
| @aceshooting/lyra-ui (lr-graph 2D preset canvas) | 58.0 | 219.1 | **497.5** (479.2–503.1) | 431.5 (420.1–459.7) | 251.0 | 3.6 (2) | 2.3 | 16.7 / 16.8 | 32.8 | 1.90 / 0.16 | 1557 | 0 |
| sigma + graphology | 33.3 | 437.1 | **492.1** (483.1–497.6) | 499.1 (486.1–794.8) | 34.4 | 0.2 (2) | 0.3 | 16.7 / 16.8 | 41.2 | 1.28 / 0.09 | 33 | 0 |
| cytoscape | 36.4 | 1852.2 | **1683.4** (1565.5–1711.9) | 3543.9 (3396.3–3576.2) | 2257.4 | 0.1 (2) | 0.4 | 116.7 / 116.7 | 196.7 | 1.32 / 0.07 | 34 | 0 |

## 6. Components (one workload per component with a counterpart)

### Runtime: `checkbox`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 18.7 | 84.5 | **70.6** (63.7–80.2) | 153.1 (137.6–162.0) | 39.1 | 15.7 (5) | 21.6 | 16.8 / 16.8 | 4.4 | 0.56 / 0.03 | 10185 | 0 |
| @shoelace-style/shoelace | 10.4 | 60.7 | **149.5** (144.7–158.5) | 212.0 (202.3–225.1) | 23.0 | 14.3 (5) | 50.8 | 50.0 / 50.0 | 3.8 | 0.36 / 0.00 | 17008 | 0 |
| @awesome.me/webawesome | 11.7 | 99.2 | **143.0** (131.8–162.3) | 232.0 (222.8–246.6) | 32.8 | 7.5 (2) | 70.6 | 50.0 / 50.0 | 4.2 | 0.33 / 0.01 | 12170 | 0 |
| @material/web | 17.8 | 87.3 | **303.9** (281.0–314.3) | 307.6 (291.5–318.5) | 27.2 | 39.0 (5) | 75.5 | 116.7 / 116.7 | 3.2 | 0.30 / 0.02 | 7258 | 0 |
| @fluentui/web-components | 28.3 | 59.9 | **71.7** (62.2–77.0) | 103.3 (88.6–108.2) | 34.1 | 18.2 (5) | 17.1 | 16.7 / 16.7 | 2.2 | 0.38 / 0.01 | 5894 | 0 |

### Runtime: `switch`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 17.8 | 82.3 | **72.5** (66.3–78.1) | 151.4 (150.0–164.0) | 35.3 | 12.1 (5) | 40.2 | 16.7 / 16.7 | 3.7 | 0.50 / 0.01 | 7672 | 0 |
| @shoelace-style/shoelace | 9.9 | 62.4 | **261.5** (202.1–278.3) | 249.4 (241.1–282.9) | 11.9 | 6.7 (1) | 93.0 | 100.0 / 100.0 | 2.4 | 0.25 / 0.01 | 6058 | 0 |
| @awesome.me/webawesome | 10.0 | 69.8 | **196.1** (174.1–208.1) | 206.4 (197.3–220.1) | 19.8 | 4.3 (1) | 60.3 | 66.7 / 66.7 | 2.8 | 0.29 / 0.01 | 4449 | 0 |
| @material/web | 17.2 | 93.5 | **183.4** (175.6–198.9) | 261.6 (254.4–280.0) | 27.5 | 17.5 (5) | 79.5 | 66.6 / 66.6 | 2.8 | 0.27 / 0.01 | 9677 | 0 |
| @fluentui/web-components | 21.3 | 56.1 | **65.4** (62.7–77.5) | 107.6 (98.8–112.8) | 30.8 | 19.4 (6) | 22.9 | 16.7 / 16.7 | 2.3 | 0.35 / 0.01 | 3875 | 0 |

### Runtime: `radio-group`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 26.2 | 112.0 | **74.0** (63.4–79.5) | 168.1 (154.2–173.6) | 62.6 | 10.0 (5) | 28.6 | 16.7 / 16.7 | 4.8 | 0.74 / 0.03 | 7324 | 0 |
| @shoelace-style/shoelace | 9.9 | 60.0 | **83.7** (79.1–90.3) | 152.5 (141.9–157.4) | 21.4 | 12.6 (5) | 31.1 | 16.7 / 16.7 | 3.0 | 0.93 / 0.53 | 10915 | 0 |
| @awesome.me/webawesome | 11.4 | 75.5 | **79.4** (71.7–84.5) | 156.2 (144.7–163.2) | 28.9 | 10.4 (5) | 44.6 | 16.7 / 16.7 | 3.3 | 0.35 / 0.01 | 7100 | 0 |
| @material/web | 15.6 | 121.7 | **133.1** (123.2–140.2) | 256.4 (247.1–262.0) | 54.1 | 9.9 (5) | 63.6 | 33.4 / 33.4 | 3.8 | 0.38 / 0.01 | 9964 | 0 |
| @fluentui/web-components | 26.1 | 86.6 | **73.9** (67.7–79.4) | 108.2 (94.8–113.5) | 52.1 | 12.9 (1) | 12.3 | 16.7 / 16.7 | 3.2 | 0.43 / 0.01 | 6244 | 0 |

### Runtime: `slider`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 24.7 | 93.2 | **82.8** (79.7–90.0) | 178.0 (168.4–186.8) | 35.5 | 7.5 (5) | 53.4 | 16.7 / 16.7 | 4.0 | 0.84 / 0.00 | 4483 | 0 |
| @shoelace-style/shoelace | 9.4 | 58.6 | **72.0** (67.2–76.8) | 119.7 (112.8–127.8) | 9.5 | 15.7 (5) | 27.2 | 16.7 / 16.7 | 2.4 | 0.30 / 0.01 | 4469 | 0 |
| @awesome.me/webawesome | 14.1 | 74.5 | **73.3** (63.1–78.5) | 134.2 (127.9–143.3) | 15.8 | 5.9 (5) | 20.0 | 16.7 / 16.7 | 3.2 | 0.38 / 0.01 | 4376 | 0 |
| @material/web | 18.4 | 103.4 | **105.1** (96.8–113.7) | 205.2 (191.7–218.9) | 19.9 | 14.4 (5) | 68.8 | 33.3 / 33.3 | 2.9 | 0.35 / 0.01 | 7096 | 0 |
| @fluentui/web-components | 25.6 | 51.7 | **79.7** (67.7–108.9) | 116.6 (100.5–127.6) | 38.7 | 13.6 (7) | 29.3 | 16.7 / 16.7 | 2.4 | 0.39 / 0.01 | 2686 | 0 |

### Runtime: `textarea`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 19.4 | 75.8 | **72.7** (63.2–82.8) | 128.5 (118.0–134.3) | 37.0 | 12.6 (5) | 16.5 | 16.7 / 16.7 | 4.2 | 0.62 / 0.01 | 5371 | 1 |
| @shoelace-style/shoelace | 8.8 | 46.5 | **71.3** (68.4–81.3) | 87.6 (73.8–98.9) | 9.5 | 15.9 (5) | 10.6 | 16.7 / 16.7 | 2.0 | 0.25 / 0.01 | 5364 | 0 |
| @awesome.me/webawesome | 9.9 | 57.3 | **72.1** (64.7–77.0) | 113.5 (104.4–123.4) | 15.7 | 13.3 (5) | 11.6 | 16.7 / 16.7 | 2.6 | 0.32 / 0.01 | 5060 | 0 |
| @material/web | 19.5 | 107.6 | **78.3** (67.6–89.6) | 182.8 (179.4–188.8) | 38.3 | 38.8 (5) | 18.7 | 16.7 / 16.7 | 3.1 | 0.34 / 0.01 | 15964 | 0 |
| @fluentui/web-components | 26.4 | 51.7 | **69.1** (63.4–79.6) | 94.8 (82.8–98.2) | 30.8 | 19.8 (5) | 12.7 | 16.7 / 16.7 | 2.3 | 0.32 / 0.01 | 4982 | 0 |

### Runtime: `select-50x20`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 27.4 | 159.0 | **62.9** (57.6–70.6) | 208.8 (196.4–216.5) | 73.3 | 9.0 (5) | 15.0 | 16.7 / 16.7 | 9.1 | 0.95 / 0.01 | 20417 | 0 |
| @shoelace-style/shoelace | 13.2 | 144.9 | **55.9** (51.7–60.1) | 208.6 (201.9–221.1) | 51.1 | 11.1 (6) | 14.8 | 16.7 / 16.7 | 8.1 | 0.44 / 0.01 | 38668 | 0 |
| @awesome.me/webawesome | 16.8 | 156.8 | **73.4** (72.0–77.8) | 248.1 (237.4–257.2) | 61.2 | 11.9 (6) | 16.3 | 16.7 / 16.7 | 6.0 | 0.48 / 0.02 | 40501 | 0 |
| @material/web | 25.3 | 356.3 | **108.7** (96.5–111.6) | 453.6 (435.1–491.0) | 107.1 | 21.1 (5) | 53.5 | 16.8 / 16.8 | 10.4 | 0.55 / 0.20 | 84962 | 0 |
| @fluentui/web-components | 28.3 | 139.3 | **78.2** (68.8–83.9) | 191.6 (186.3–203.9) | 111.9 | 23.1 (6) | 9.5 | 16.7 / 16.7 | 4.6 | 0.53 / 0.01 | 32530 | 0 |

### Runtime: `select-open`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @shoelace-style/shoelace | 14.5 | 26.1 | **659.7** (650.9–664.9) | 281.8 (256.3–295.0) | 15.1 | 18.2 (45) | 98.8 | 16.8 / 16.8 | 2.5 | 0.59 / 0.20 | 932 | 0 |
| @awesome.me/webawesome | 19.5 | 31.5 | **989.3** (982.8–998.6) | 276.1 (231.9–295.4) | 18.1 | 13.8 (64) | 105.6 | 16.7 / 16.8 | 2.8 | 0.80 / 0.02 | 1024 | 0 |
| @aceshooting/lyra-ui | 27.9 | 36.2 | **657.3** (647.6–671.3) | 238.6 (224.7–255.5) | 19.6 | 3.0 (5) | 111.9 | 16.8 / 16.8 | 3.6 | 1.41 / 0.03 | 1042 | 0 |
| @fluentui/web-components | 23.8 | 37.0 | **659.9** (651.2–665.2) | 163.3 (122.4–173.3) | 36.0 | 40.7 (99) | 41.8 | 16.7 / 16.8 | 1.9 | 0.54 / 0.01 | 840 | 0 |

### Runtime: `menu-open`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 42.3 | 45.6 | **657.9** (650.3–663.7) | 261.1 (255.1–290.1) | 33.6 | 9.0 (63) | 68.3 | 16.8 / 16.8 | 3.9 | 1.94 / 0.03 | 692 | 0 |
| @shoelace-style/shoelace | 12.1 | 26.8 | **654.2** (647.5–662.3) | 246.8 (219.1–269.3) | 12.0 | 29.9 (63) | 70.3 | 16.8 / 16.8 | 2.1 | 0.59 / 0.20 | 796 | 0 |
| @awesome.me/webawesome | 19.9 | 21.6 | **656.0** (649.3–659.4) | 143.4 (129.8–151.5) | 12.0 | 9.7 (43) | 44.6 | 16.8 / 16.8 | 2.5 | 0.50 / 0.21 | 503 | 0 |
| @material/web | 19.1 | 26.2 | **655.0** (648.1–662.5) | 162.1 (154.3–165.9) | 9.7 | 26.3 (101) | 53.9 | 16.8 / 16.8 | 2.2 | 0.54 / 0.01 | 1480 | 0 |
| @fluentui/web-components | 24.9 | 18.4 | **657.0** (647.8–661.7) | 113.5 (110.6–114.8) | 14.2 | 37.9 (99) | 29.3 | 16.8 / 16.8 | 1.7 | 0.32 / 0.20 | 497 | 0 |

### Runtime: `tooltip-open`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 34.9 | 22.9 | **653.9** (648.4–663.3) | 161.9 (156.3–175.5) | 13.6 | 5.0 (44) | 21.9 | 16.7 / 16.8 | 3.2 | 1.54 / 0.01 | 109 | 0 |
| @shoelace-style/shoelace | 10.1 | 15.9 | **658.6** (649.1–659.0) | 139.3 (127.3–150.8) | 10.7 | 6.7 (23) | 6.9 | 16.8 / 16.8 | 2.2 | 0.51 / 0.20 | 146 | 0 |
| @awesome.me/webawesome | 17.9 | 16.5 | **2009.3** (1998.4–2014.3) | 180.8 (167.2–197.8) | 15.8 | 6.2 (43) | 49.1 | 16.7 / 16.8 | 2.7 | 0.71 / 0.01 | 155 | 0 |
| @fluentui/web-components | 24.2 | 12.4 | **663.0** (653.9–663.9) | 74.9 (67.8–83.3) | 9.7 | 29.4 (101) | 15.4 | 16.7 / 16.8 | 1.5 | 0.19 / 0.01 | 108 | 0 |

### Runtime: `popover-open`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 28.5 | 29.9 | **654.0** (648.9–662.4) | 163.8 (116.6–179.4) | 16.5 | 6.3 (63) | 33.7 | 16.8 / 16.8 | 3.4 | 1.44 / 0.02 | 120 | 0 |
| @awesome.me/webawesome | 14.6 | 16.8 | **653.9** (646.6–663.7) | 122.5 (104.1–132.5) | 11.7 | 5.5 (23) | 16.8 | 16.8 / 16.8 | 2.5 | 0.47 / 0.20 | 161 | 0 |

### Runtime: `drawer-open`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 24.5 | 12.4 | **658.6** (653.2–697.1) | 132.6 (91.2–159.3) | 11.4 | 6.7 (42) | 34.5 | 16.8 / 16.8 | 2.8 | 0.88 / 0.27 | 180 | 0 |
| @shoelace-style/shoelace | 9.4 | 11.9 | **659.5** (653.5–663.9) | 96.1 (84.2–101.2) | 6.1 | 8.1 (61) | 31.4 | 16.8 / 16.8 | 1.7 | 0.30 / 0.20 | 167 | 0 |
| @awesome.me/webawesome | 13.0 | 17.0 | **664.0** (649.4–691.3) | 146.5 (141.3–154.5) | 9.9 | 7.5 (41) | 83.3 | 16.7 / 16.8 | 1.9 | 0.26 / 0.21 | 205 | 0 |
| @fluentui/web-components | 22.0 | 8.1 | **663.5** (653.9–663.9) | 48.7 (46.4–50.8) | 10.7 | 7.5 (41) | 16.4 | 16.7 / 16.8 | 1.5 | 0.20 / 0.01 | 134 | 0 |

### Runtime: `details`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 19.3 | 56.1 | **72.8** (71.9–83.1) | 133.7 (115.0–141.3) | 16.0 | 12.1 (6) | 26.2 | 16.7 / 16.7 | 3.0 | 0.52 / 0.00 | 4482 | 0 |
| @shoelace-style/shoelace | 9.9 | 45.7 | **146.8** (144.5–153.1) | 203.7 (195.8–217.9) | 12.5 | 12.7 (7) | 87.0 | 33.4 / 33.4 | 2.7 | 0.33 / 0.01 | 5387 | 1 |
| @awesome.me/webawesome | 14.8 | 62.2 | **176.6** (172.6–180.1) | 248.6 (233.2–255.4) | 21.5 | 42.6 (452) | 80.8 | 66.6 / 66.6 | 2.3 | 0.29 / 0.01 | 5887 | 0 |

### Runtime: `accordion`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 16.9 | 56.4 | **86.5** (83.4–94.4) | 148.4 (132.5–155.8) | 20.4 | 14.0 (6) | 45.4 | 16.7 / 16.7 | 3.6 | 0.61 / 0.01 | 2933 | 0 |
| @awesome.me/webawesome | 11.6 | 52.6 | **112.8** (112.1–132.2) | 177.4 (165.4–194.0) | 18.1 | 23.0 (452) | 47.1 | 33.4 / 33.4 | 2.7 | 0.30 / 0.01 | 4675 | 0 |
| @fluentui/web-components | 25.1 | 43.8 | **77.5** (71.0–80.9) | 96.9 (89.6–107.8) | 24.7 | 35.0 (6) | 14.3 | 16.8 / 16.8 | 2.0 | 0.33 / 0.01 | 4075 | 0 |

### Runtime: `tabs`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 25.9 | 75.8 | **79.0** (77.9–80.1) | 101.7 (98.4–108.8) | 28.0 | 5.8 (6) | 16.7 | 16.7 / 16.7 | 3.2 | 0.82 / 0.01 | 3444 | 0 |
| @shoelace-style/shoelace | 12.6 | 45.1 | **76.7** (68.3–80.7) | 70.0 (65.9–75.5) | 15.8 | 8.3 (30) | 10.4 | 16.7 / 16.7 | 2.2 | 0.28 / 0.01 | 2125 | 0 |
| @awesome.me/webawesome | 12.8 | 41.9 | **76.7** (67.5–79.0) | 70.3 (53.0–81.5) | 17.9 | 7.0 (16) | 8.9 | 16.7 / 16.7 | 2.0 | 0.29 / 0.01 | 2287 | 0 |
| @material/web | 19.1 | 51.8 | **82.5** (71.1–83.8) | 97.1 (90.6–105.8) | 14.9 | 7.1 (50) | 21.4 | 16.7 / 16.7 | 1.8 | 0.64 / -0.34 | 3678 | 0 |
| @fluentui/web-components | 26.3 | 35.0 | **74.6** (65.5–80.7) | 75.6 (44.5–87.6) | 17.5 | 20.8 (11) | 15.3 | 16.7 / 16.7 | 1.9 | 0.29 / 0.01 | 1474 | 0 |

### Runtime: `tree-500`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 35.4 | 153.4 | **83.1** (81.3–89.8) | 244.6 (233.5–249.9) | 35.0 | 12.3 (12) | 58.2 | 16.8 / 16.8 | 6.7 | 0.79 / 0.03 | 25680 | 0 |
| @shoelace-style/shoelace | 11.0 | 134.3 | **69.8** (69.1–74.4) | 234.0 (223.4–246.8) | 41.1 | 25.3 (45) | 51.0 | 16.8 / 16.8 | 6.0 | 0.38 / 0.02 | 25177 | 0 |
| @awesome.me/webawesome | 17.5 | 180.2 | **56.3** (47.7–63.0) | 243.0 (225.3–256.4) | 64.8 | 14.8 (92) | 29.7 | 16.7 / 16.7 | 7.6 | 0.41 / 0.02 | 28643 | 0 |
| @fluentui/web-components | 24.3 | 85.9 | **86.2** (76.4–95.9) | 188.8 (169.0–200.0) | 77.4 | 22.5 (6) | 48.6 | 16.8 / 16.8 | 3.1 | 1.21 / 0.09 | 20121 | 8640 |

### Runtime: `progress-bar`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 12.6 | 51.2 | **70.9** (64.0–78.8) | 94.2 (82.6–101.0) | 16.2 | 5.1 (5) | 16.4 | 16.7 / 16.7 | 2.4 | 0.44 / 0.01 | 2843 | 0 |
| @shoelace-style/shoelace | 6.8 | 36.1 | **77.1** (65.4–83.2) | 115.5 (104.9–126.6) | 8.2 | 4.8 (5) | 54.1 | 16.7 / 16.7 | 2.4 | 0.20 / 0.00 | 3449 | 0 |
| @awesome.me/webawesome | 9.9 | 39.2 | **71.7** (64.2–78.8) | 101.0 (84.7–126.3) | 13.4 | 6.1 (5) | 37.6 | 16.7 / 16.7 | 1.9 | 0.19 / 0.00 | 3649 | 0 |
| @material/web | 15.6 | 57.7 | **126.1** (120.4–138.5) | 135.5 (123.1–148.3) | 11.0 | 2.1 (2) | 28.4 | 66.7 / 66.7 | 3.3 | 0.24 / 0.00 | 4854 | 0 |
| @fluentui/web-components | 21.6 | 33.0 | **75.0** (65.6–82.0) | 94.3 (79.2–102.5) | 20.9 | 3.2 (5) | 43.5 | 16.7 / 16.7 | 2.1 | 0.24 / 0.01 | 1238 | 0 |

### Runtime: `progress-ring`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 19.0 | 56.4 | **71.0** (68.5–111.8) | 92.4 (73.2–103.3) | 16.2 | 3.1 (1) | 19.1 | 16.7 / 16.7 | 2.4 | 0.49 / 0.01 | 3647 | 0 |
| @shoelace-style/shoelace | 9.9 | 51.9 | **96.1** (93.7–112.7) | 151.3 (142.6–174.8) | 8.2 | 3.1 (1) | 87.9 | 33.3 / 33.3 | 2.4 | 0.25 / 0.01 | 3446 | 0 |
| @awesome.me/webawesome | 8.1 | 56.4 | **167.9** (162.9–181.0) | 229.5 (224.3–237.3) | 11.1 | 3.1 (1) | 151.2 | 50.0 / 50.0 | 2.9 | 0.28 / 0.01 | 3646 | 0 |
| @material/web | 15.7 | 57.5 | **73.6** (68.7–80.1) | 104.0 (91.5–107.4) | 10.9 | 3.2 (2) | 27.1 | 16.7 / 16.7 | 2.1 | 0.26 / 0.00 | 3447 | 0 |

### Runtime: `spinner`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 18.9 | 36.5 | **0.0** (0.0–0.0) | 42.5 (31.0–46.5) | 10.6 | 3.5 (1) | 4.2 | 0.0 / 0.0 | 1.8 | 0.26 / 0.01 | 2240 | 0 |
| @shoelace-style/shoelace | 8.3 | 45.5 | **0.0** (0.0–0.0) | 60.2 (48.4–78.8) | 4.0 | 2.4 (2) | 14.8 | 0.0 / 0.0 | 1.7 | 0.16 / 0.00 | 2441 | 0 |
| @awesome.me/webawesome | 8.4 | 62.9 | **0.0** (0.0–0.0) | 67.4 (62.9–70.0) | 6.8 | 1.8 (1) | 33.4 | 0.0 / 0.0 | 1.9 | 0.19 / 0.00 | 2641 | 0 |
| @material/web | 18.6 | 130.3 | **0.0** (0.0–0.0) | 150.9 (138.6–157.3) | 10.2 | 5.2 (2) | 47.5 | 0.0 / 0.0 | 1.7 | 0.15 / 0.00 | 4452 | 0 |
| @fluentui/web-components | 22.1 | 118.3 | **0.0** (0.0–0.0) | 139.8 (129.8–144.5) | 13.3 | 5.5 (2) | 36.1 | 0.0 / 0.0 | 1.7 | 0.20 / 0.01 | 5062 | 0 |

### Runtime: `badge`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 17.1 | 93.6 | **74.8** (67.8–79.7) | 159.1 (134.9–164.3) | 33.4 | 33.5 (5) | 16.7 | 16.7 / 16.7 | 3.5 | 0.35 / 0.01 | 14558 | 0 |
| @shoelace-style/shoelace | 7.7 | 53.4 | **79.5** (69.8–81.6) | 105.5 (100.7–114.8) | 12.0 | 32.8 (5) | 8.5 | 16.7 / 16.7 | 2.2 | 0.23 / 0.01 | 8039 | 1 |
| @awesome.me/webawesome | 8.2 | 63.8 | **76.3** (68.7–80.0) | 119.9 (109.6–132.6) | 20.3 | 29.0 (5) | 11.8 | 16.7 / 16.7 | 2.7 | 0.23 / 0.01 | 13549 | 0 |
| @fluentui/web-components | 22.4 | 53.4 | **70.9** (65.5–80.8) | 117.8 (115.1–124.1) | 22.8 | 29.6 (5) | 12.1 | 16.7 / 16.7 | 2.0 | 0.27 / 0.01 | 8543 | 0 |

### Runtime: `tag`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 19.8 | 101.1 | **74.3** (65.4–81.4) | 167.9 (152.9–176.9) | 54.4 | 17.9 (5) | 12.5 | 16.7 / 16.7 | 3.8 | 0.62 / 0.01 | 8683 | 0 |
| @shoelace-style/shoelace | 9.7 | 69.5 | **75.0** (66.6–79.3) | 109.5 (97.9–114.8) | 19.3 | 14.9 (5) | 8.2 | 16.7 / 16.7 | 3.5 | 0.33 / 0.01 | 7477 | 0 |
| @awesome.me/webawesome | 10.9 | 110.0 | **70.8** (62.4–77.9) | 151.9 (148.1–165.3) | 33.6 | 16.7 (5) | 16.0 | 16.7 / 16.7 | 4.8 | 0.34 / 0.02 | 9885 | 0 |

### Runtime: `avatar`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 12.6 | 38.3 | **69.4** (65.3–80.2) | 67.0 (56.7–80.5) | 11.3 | 11.5 (5) | 3.5 | 16.7 / 16.7 | 2.4 | 0.26 / 0.00 | 3850 | 0 |
| @shoelace-style/shoelace | 7.6 | 36.8 | **71.7** (62.8–82.3) | 72.4 (64.3–78.2) | 8.5 | 17.4 (5) | 3.5 | 16.7 / 16.7 | 1.9 | 0.19 / 0.00 | 2845 | 0 |
| @awesome.me/webawesome | 10.2 | 36.6 | **72.2** (68.1–79.6) | 64.2 (58.1–69.8) | 10.6 | 12.8 (5) | 3.3 | 16.7 / 16.7 | 2.0 | 0.19 / 0.01 | 2844 | 0 |
| @fluentui/web-components | 25.2 | 43.9 | **75.7** (69.1–83.0) | 81.8 (63.3–87.5) | 32.9 | 14.5 (5) | 8.3 | 16.7 / 16.7 | 2.2 | 0.68 / 0.07 | 5065 | 0 |

### Runtime: `card`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 18.9 | 51.7 | **71.9** (67.3–79.9) | 71.4 (58.6–75.3) | 14.6 | 11.8 (5) | 7.2 | 16.7 / 16.7 | 2.4 | 0.35 / 0.01 | 3657 | 0 |
| @shoelace-style/shoelace | 7.9 | 31.9 | **75.4** (72.9–80.4) | 66.6 (61.0–68.6) | 3.6 | 25.1 (5) | 5.6 | 16.7 / 16.7 | 1.7 | 0.15 / 0.00 | 2745 | 0 |
| @awesome.me/webawesome | 7.7 | 35.3 | **68.7** (64.9–77.2) | 56.8 (50.0–66.1) | 8.3 | 13.7 (5) | 8.0 | 16.7 / 16.7 | 1.5 | 0.21 / 0.00 | 3653 | 0 |

### Runtime: `callout`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 23.6 | 58.4 | **73.2** (65.6–78.6) | 107.8 (86.4–116.0) | 37.5 | 16.2 (5) | 6.9 | 16.7 / 16.7 | 2.9 | 0.63 / 0.03 | 4660 | 0 |
| @shoelace-style/shoelace | 8.4 | 30.6 | **73.5** (68.0–118.4) | 58.9 (51.3–63.4) | 6.6 | 17.7 (5) | 4.2 | 16.7 / 16.7 | 1.9 | 0.21 / 0.00 | 3354 | 0 |
| @awesome.me/webawesome | 8.1 | 24.7 | **68.8** (65.8–78.1) | 55.4 (49.2–56.6) | 6.2 | 17.3 (5) | 7.5 | 16.7 / 16.7 | 1.6 | 0.15 / 0.01 | 2344 | 0 |
| @fluentui/web-components | 21.4 | 25.7 | **76.0** (64.7–79.3) | 63.9 (57.1–68.0) | 8.9 | 27.2 (5) | 4.5 | 16.7 / 16.7 | 1.7 | 0.20 / 0.01 | 2552 | 0 |

### Runtime: `breadcrumb`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 15.6 | 73.2 | **71.6** (63.8–75.6) | 100.8 (90.4–108.0) | 27.0 | 8.4 (5) | 8.5 | 16.7 / 16.7 | 3.3 | 0.39 / 0.02 | 8727 | 0 |
| @shoelace-style/shoelace | 10.5 | 81.9 | **64.1** (60.4–75.8) | 120.8 (101.6–125.1) | 26.4 | 15.9 (5) | 10.3 | 16.7 / 16.7 | 2.9 | 0.33 / 0.02 | 14315 | 0 |
| @awesome.me/webawesome | 12.4 | 86.7 | **61.3** (57.3–75.6) | 123.7 (116.5–138.1) | 31.4 | 12.6 (5) | 14.1 | 16.7 / 16.7 | 4.0 | 0.30 / 0.01 | 14462 | 0 |

### Runtime: `rating`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 16.7 | 116.7 | **72.4** (66.8–90.5) | 193.1 (176.3–199.6) | 41.5 | 25.4 (5) | 29.1 | 16.7 / 16.7 | 3.6 | 0.61 / 0.01 | 11969 | 0 |
| @shoelace-style/shoelace | 9.9 | 72.8 | **63.6** (59.5–72.7) | 125.4 (118.8–132.2) | 15.6 | 9.0 (2) | 15.8 | 16.7 / 16.7 | 3.7 | 0.33 / 0.01 | 12371 | 0 |
| @awesome.me/webawesome | 12.5 | 110.7 | **143.5** (137.8–150.1) | 267.3 (257.6–284.0) | 49.3 | 22.4 (5) | 29.1 | 33.5 / 33.5 | 4.7 | 0.39 / 0.01 | 26865 | 0 |

### Runtime: `divider`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 19.0 | 62.1 | **0.0** (0.0–0.0) | 64.8 (46.0–67.2) | 29.5 | 1.4 (1) | 5.6 | 0.0 / 0.0 | 3.3 | 0.25 / 0.01 | 2534 | 0 |
| @shoelace-style/shoelace | 7.3 | 26.8 | **0.0** (0.0–0.1) | 30.5 (25.4–32.6) | 8.7 | 1.5 (1) | 4.0 | 0.0 / 0.0 | 1.4 | 0.11 / 0.00 | 1528 | 0 |
| @awesome.me/webawesome | 7.6 | 47.8 | **0.0** (0.0–0.0) | 51.5 (45.8–55.3) | 19.8 | 0.7 (1) | 4.7 | 0.0 / 0.0 | 2.2 | 0.18 / 0.01 | 5539 | 0 |
| @material/web | 16.4 | 31.1 | **0.0** (0.0–0.1) | 35.4 (34.3–36.0) | 7.9 | 3.9 (1) | 6.4 | 0.0 / 0.0 | 1.3 | 0.10 / 0.00 | 2026 | 0 |
| @fluentui/web-components | 23.8 | 44.2 | **0.0** (0.0–0.1) | 49.9 (37.8–51.0) | 20.0 | 4.9 (1) | 8.9 | 0.0 / 0.0 | 1.8 | 0.20 / 0.01 | 3033 | 0 |

### Runtime: `skeleton`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 12.5 | 28.8 | **0.0** (0.0–0.1) | 31.9 (29.1–34.6) | 10.7 | 2.3 (1) | 4.0 | 0.0 / 0.0 | 2.1 | 0.20 / 0.00 | 1034 | 0 |
| @shoelace-style/shoelace | 8.6 | 32.7 | **0.0** (0.0–0.0) | 39.6 (27.2–45.2) | 5.3 | 0.8 (1) | 15.1 | 0.0 / 0.0 | 1.7 | 0.14 / 0.00 | 2039 | 0 |
| @awesome.me/webawesome | 8.7 | 35.5 | **0.0** (0.0–0.0) | 40.6 (36.6–46.6) | 8.4 | 0.6 (1) | 16.6 | 0.0 / 0.0 | 1.8 | 0.15 / 0.00 | 1636 | 1 |

### Runtime: `copy-button`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 28.1 | 104.6 | **73.0** (64.8–76.1) | 121.4 (108.2–125.7) | 39.7 | 3.2 (1) | 9.3 | 16.7 / 16.7 | 4.8 | 0.79 / 0.11 | 5917 | 0 |
| @shoelace-style/shoelace | 10.3 | 63.3 | **73.9** (64.8–75.1) | 85.6 (72.0–97.0) | 21.2 | 2.8 (2) | 5.7 | 16.7 / 16.7 | 2.5 | 0.34 / 0.02 | 9375 | 0 |
| @awesome.me/webawesome | 11.2 | 93.8 | **68.4** (62.4–73.1) | 119.0 (111.3–122.8) | 34.9 | 4.7 (2) | 7.9 | 16.7 / 16.7 | 3.6 | 0.38 / 0.01 | 8641 | 0 |

### Runtime: `qr-code`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 21.8 | 59.6 | **77.3** (72.0–86.0) | 129.1 (119.9–146.2) | 24.6 | 2.7 (6) | 7.5 | 16.7 / 16.7 | 2.4 | 0.88 / 0.01 | 421 | 0 |
| @shoelace-style/shoelace | 8.1 | 77.4 | **150.7** (146.7–155.2) | 229.9 (213.9–234.2) | 2.4 | 1.2 (1) | 0.3 | 50.0 / 50.0 | 1.9 | 0.32 / 0.00 | 176 | 0 |
| @awesome.me/webawesome | 9.8 | 107.3 | **272.9** (272.3–288.3) | 381.1 (362.0–401.6) | 3.8 | 1.1 (1) | 1.1 | 100.0 / 100.0 | 2.6 | 0.35 / 0.00 | 259 | 0 |

### Runtime: `format-number`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 16.1 | 75.8 | **74.0** (68.4–76.9) | 115.2 (104.7–129.4) | 24.5 | 18.0 (5) | 4.2 | 16.7 / 16.7 | 2.9 | 0.52 / 0.03 | 3535 | 0 |
| @shoelace-style/shoelace | 7.9 | 59.2 | **73.4** (65.8–80.3) | 127.8 (124.3–129.8) | 14.2 | 10.4 (5) | 0.9 | 16.7 / 16.7 | 3.4 | 0.25 / 0.00 | 2028 | 0 |
| @awesome.me/webawesome | 8.4 | 65.3 | **73.4** (66.3–79.2) | 136.5 (118.5–145.6) | 21.8 | 10.5 (5) | 0.9 | 16.7 / 16.7 | 3.1 | 0.28 / 0.00 | 2528 | 0 |

### Runtime: `format-date`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 13.5 | 83.3 | **77.4** (65.6–80.7) | 135.5 (125.6–142.9) | 21.6 | 14.1 (5) | 5.2 | 16.7 / 16.7 | 3.0 | 0.42 / 0.03 | 5041 | 0 |
| @shoelace-style/shoelace | 8.1 | 98.9 | **206.7** (204.8–209.0) | 309.3 (301.8–315.6) | 14.4 | 11.9 (5) | 2.1 | 66.6 / 66.6 | 3.1 | 0.17 / 0.00 | 5539 | 0 |
| @awesome.me/webawesome | 8.8 | 98.0 | **203.1** (199.4–209.1) | 303.6 (294.1–315.0) | 21.2 | 8.7 (5) | 1.5 | 66.7 / 66.7 | 3.0 | 0.20 / 0.00 | 4035 | 0 |

### Runtime: `relative-time`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 11.1 | 73.4 | **75.7** (65.0–81.1) | 119.8 (109.2–126.3) | 19.3 | 12.1 (5) | 5.1 | 16.7 / 16.7 | 3.7 | 0.43 / 0.02 | 5041 | 0 |
| @shoelace-style/shoelace | 8.6 | 65.1 | **91.4** (89.2–105.4) | 158.9 (155.1–179.3) | 12.6 | 10.6 (5) | 1.7 | 33.3 / 33.3 | 2.5 | 0.17 / 0.00 | 4537 | 0 |
| @awesome.me/webawesome | 10.6 | 75.7 | **84.4** (80.9–87.4) | 165.3 (158.8–170.0) | 22.4 | 7.7 (5) | 2.9 | 16.7 / 16.7 | 3.1 | 0.20 / 0.01 | 4035 | 0 |

### Runtime: `split-panel`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 18.6 | 42.1 | **74.2** (69.2–82.6) | 66.4 (56.9–72.6) | 7.6 | 5.6 (25) | 9.9 | 16.7 / 16.7 | 2.4 | 0.54 / 0.00 | 423 | 0 |
| @shoelace-style/shoelace | 8.6 | 24.5 | **69.8** (67.1–80.4) | 47.7 (33.1–49.9) | 4.1 | 11.3 (44) | 9.1 | 16.8 / 16.8 | 1.5 | 0.18 / 0.00 | 423 | 0 |
| @awesome.me/webawesome | 10.2 | 24.1 | **75.5** (65.9–80.4) | 47.3 (30.4–49.7) | 5.4 | 10.3 (25) | 8.8 | 16.7 / 16.7 | 1.5 | 0.20 / 0.00 | 443 | 0 |

### Runtime: `image-comparison`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 19.3 | 33.2 | **69.7** (64.9–78.7) | 63.8 (47.8–77.7) | 6.6 | 2.4 (5) | 15.4 | 16.7 / 16.7 | 2.3 | 0.46 / 0.00 | 985 | 0 |
| @shoelace-style/shoelace | 9.6 | 21.3 | **71.8** (63.9–78.1) | 36.7 (26.1–39.5) | 2.4 | 3.0 (5) | 4.9 | 16.7 / 16.7 | 1.5 | 0.20 / 0.00 | 755 | 0 |
| @awesome.me/webawesome | 13.6 | 29.5 | **73.8** (68.1–79.2) | 48.9 (26.6–52.6) | 6.7 | 3.1 (5) | 5.6 | 16.7 / 16.7 | 2.1 | 0.24 / 0.00 | 891 | 0 |

### Runtime: `carousel`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 14.5 | 50.9 | **73.0** (68.0–75.9) | 80.8 (74.8–89.5) | 14.9 | 5.8 (36) | 5.5 | 16.7 / 16.7 | 2.7 | 0.83 / 0.09 | 789 | 0 |
| @shoelace-style/shoelace | 10.9 | 31.3 | **74.5** (69.6–83.1) | 70.2 (55.9–71.1) | 8.5 | 7.8 (9) | 4.0 | 16.7 / 16.7 | 2.1 | 0.35 / 0.02 | 851 | 0 |
| @awesome.me/webawesome | 10.4 | 34.6 | **75.6** (70.7–85.7) | 75.0 (67.7–81.5) | 11.8 | 5.3 (7) | 7.3 | 16.7 / 16.7 | 2.4 | 0.34 / 0.03 | 901 | 0 |

### Runtime: `color-picker`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 31.8 | 57.4 | **70.1** (65.6–77.1) | 107.5 (103.8–137.8) | 22.0 | 6.7 (5) | 30.9 | 16.7 / 16.7 | 3.8 | 0.77 / 0.03 | 2176 | 0 |
| @shoelace-style/shoelace | 18.4 | 102.0 | **108.6** (100.7–135.1) | 161.3 (153.0–178.5) | 35.3 | 3.0 (1) | 15.3 | 50.0 / 50.0 | 6.1 | 0.78 / 0.03 | 11889 | 0 |
| @awesome.me/webawesome | 24.9 | 123.3 | **71.5** (65.9–120.0) | 193.2 (174.7–219.2) | 44.4 | 2.5 (1) | 15.4 | 16.7 / 16.7 | 4.1 | 0.75 / 0.03 | 10055 | 0 |

### Runtime: `number-input`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 30.3 | 108.6 | **69.7** (62.5–77.1) | 162.1 (152.6–176.7) | 40.8 | 15.9 (5) | 17.8 | 16.7 / 16.7 | 4.5 | 0.87 / 0.02 | 7595 | 0 |
| @awesome.me/webawesome | 14.2 | 93.0 | **68.2** (62.9–77.1) | 162.2 (153.1–177.8) | 23.3 | 27.0 (5) | 12.8 | 16.7 / 16.7 | 4.0 | 0.41 / 0.01 | 7815 | 0 |

### Runtime: `time-input`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 28.2 | 106.4 | **74.1** (65.3–79.4) | 168.4 (159.5–175.3) | 23.9 | 14.6 (5) | 27.2 | 16.7 / 16.7 | 3.4 | 0.84 / 0.00 | 6490 | 1 |
| @awesome.me/webawesome | 12.6 | 222.9 | **255.5** (254.0–265.1) | 489.3 (473.0–509.4) | 16.5 | 18.6 (5) | 25.2 | 83.3 / 83.3 | 8.1 | 0.40 / 0.21 | 37642 | 0 |

### Runtime: `date-parts-input`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 19.6 | 82.1 | **70.2** (66.5–79.3) | 120.3 (115.7–128.9) | 24.8 | 8.1 (5) | 9.2 | 16.7 / 16.7 | 3.3 | 0.79 / 0.04 | 5691 | 0 |
| @awesome.me/webawesome | 8.7 | 83.3 | **77.7** (72.3–95.4) | 161.3 (150.9–168.4) | 11.6 | 16.1 (5) | 39.4 | 16.7 / 16.7 | 3.1 | 0.33 / 0.01 | 5942 | 0 |

### Runtime: `otp-input`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 20.1 | 58.6 | **74.0** (66.9–79.3) | 89.2 (83.5–92.3) | 22.4 | 9.4 (5) | 7.5 | 16.7 / 16.7 | 2.7 | 0.62 / 0.01 | 3716 | 0 |
| @awesome.me/webawesome | 11.5 | 52.6 | **77.3** (68.4–81.1) | 97.4 (90.8–102.7) | 10.5 | 10.8 (5) | 11.1 | 16.7 / 16.7 | 2.1 | 0.36 / 0.01 | 5212 | 0 |

### Runtime: `pagination`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 32.8 | 86.7 | **77.6** (77.0–86.6) | 168.1 (160.8–176.3) | 15.0 | 22.3 (5) | 19.4 | 16.7 / 16.7 | 3.7 | 0.69 / 0.01 | 9145 | 0 |
| @awesome.me/webawesome | 12.1 | 91.0 | **131.7** (118.6–144.5) | 204.6 (197.8–224.3) | 16.9 | 25.0 (5) | 17.4 | 33.4 / 33.4 | 4.0 | 0.33 / 0.01 | 11251 | 0 |

### Runtime: `stepper`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 22.0 | 83.4 | **76.9** (67.6–79.9) | 116.0 (109.9–120.6) | 26.4 | 9.3 (5) | 12.0 | 16.7 / 16.7 | 4.0 | 0.74 / 0.01 | 3133 | 0 |
| @awesome.me/webawesome | 12.4 | 72.4 | **73.9** (64.7–82.9) | 113.8 (103.5–128.4) | 14.0 | 14.9 (103) | 17.6 | 16.7 / 16.7 | 2.4 | 0.27 / 0.01 | 5380 | 0 |

### Runtime: `timeline`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 23.7 | 69.1 | **90.1** (87.8–99.0) | 165.5 (150.6–173.5) | 22.2 | 19.9 (5) | 57.7 | 33.3 / 33.3 | 3.6 | 0.58 / 0.01 | 12355 | 0 |
| @awesome.me/webawesome | 9.1 | 60.8 | **74.4** (67.8–77.6) | 96.8 (87.2–99.1) | 14.1 | 10.5 (1) | 31.0 | 16.7 / 16.7 | 2.2 | 0.23 / 0.00 | 6579 | 0 |

### Runtime: `checkbox-group`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 22.3 | 128.4 | **103.7** (99.3–106.4) | 239.7 (225.3–244.6) | 64.6 | 20.2 (5) | 30.5 | 33.3 / 33.3 | 6.0 | 0.77 / 0.03 | 14638 | 0 |
| @awesome.me/webawesome | 11.4 | 120.4 | **189.2** (178.7–201.2) | 287.0 (273.9–305.5) | 39.0 | 9.6 (2) | 90.9 | 50.1 / 50.1 | 3.6 | 0.35 / 0.01 | 16417 | 0 |

### Runtime: `toast-item`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 20.3 | 45.1 | **90.1** (80.6–112.7) | 71.2 (64.8–76.4) | 21.8 | 6.8 (5) | 9.1 | 33.3 / 33.3 | 2.4 | 0.61 / 0.03 | 1156 | 0 |
| @awesome.me/webawesome | 10.7 | 33.2 | **72.1** (67.3–81.7) | 49.1 (36.3–54.4) | 9.1 | 5.4 (5) | 7.7 | 16.7 / 16.7 | 2.1 | 0.27 / 0.01 | 1313 | 0 |

### Runtime: `code-highlight`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 105.7 | 214.7 | **194.4** (191.7–202.4) | 416.2 (407.3–427.2) | 23.9 | 35.1 (5) | 42.9 | 66.6 / 66.6 | 9.7 | 3.58 / 0.23 | 63203 | 0 |
| @awesome.me/webawesome | 23.4 | 56.5 | **73.1** (65.6–79.6) | 111.7 (109.1–115.8) | 10.3 | 19.6 (61) | 8.7 | 16.7 / 16.7 | 2.8 | 0.40 / 0.04 | 1208 | 0 |

### Runtime: `markdown`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 140.9 | 106.9 | **111.3** (109.4–120.0) | 221.2 (218.5–227.9) | 16.5 | 22.6 (5) | 27.7 | 33.4 / 33.4 | 4.8 | 1.95 / 0.21 | 16308 | 0 |
| @awesome.me/webawesome | 8.3 | 38.4 | **70.5** (64.9–77.6) | 44.6 (33.3–53.0) | 21.8 | 8.8 (1) | 4.5 | 16.7 / 16.7 | 2.4 | 0.59 / 0.06 | 2164 | 0 |

## 7. Chart Types (pie to box plot)

### Runtime: `pie-8`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 46.6 | 62.1 | **160.7** (153.9–165.1) | 105.4 (99.2–114.9) | 28.9 | 5.6 (16) | 1.7 | 16.8 / 16.8 | 4.6 | 1.89 / 0.06 | 536 | 0 |
| chart.js | 26.6 | 27.3 | **159.3** (152.0–162.3) | 64.4 (61.3–69.9) | 0.8 | 0.3 (3) | 0.3 | 16.7 / 16.7 | 1.9 | 0.55 / 0.02 | 26 | 0 |
| echarts | 38.3 | 52.9 | **156.7** (150.0–161.7) | 104.6 (103.4–107.9) | 0.8 | 0.3 (3) | 0.3 | 16.7 / 16.7 | 4.1 | 1.42 / 0.02 | 29 | 0 |

### Runtime: `doughnut-8`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 40.6 | 61.5 | **160.4** (148.4–164.6) | 104.7 (101.3–108.0) | 28.3 | 5.6 (16) | 1.8 | 16.7 / 16.7 | 4.0 | 1.89 / 0.06 | 536 | 0 |
| chart.js | 27.9 | 27.9 | **157.7** (148.9–161.9) | 66.1 (41.7–68.2) | 0.8 | 0.3 (3) | 0.3 | 16.7 / 16.7 | 1.9 | 0.55 / 0.02 | 26 | 0 |
| echarts | 50.6 | 53.9 | **157.0** (151.5–165.4) | 107.4 (99.1–110.1) | 0.8 | 0.3 (3) | 0.3 | 16.7 / 16.7 | 4.1 | 1.42 / 0.02 | 29 | 0 |

### Runtime: `polar-area-8`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 48.0 | 78.6 | **157.4** (150.6–160.3) | 125.0 (113.0–131.2) | 43.7 | 5.3 (16) | 1.7 | 16.8 / 16.8 | 4.6 | 2.09 / 0.06 | 536 | 0 |
| chart.js | 23.3 | 34.0 | **152.3** (147.4–188.5) | 78.5 (65.2–85.2) | 0.8 | 0.3 (3) | 0.3 | 16.8 / 16.8 | 2.5 | 0.74 / 0.01 | 26 | 0 |

### Runtime: `radar-12x4`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 54.4 | 86.9 | **156.0** (148.7–164.0) | 147.8 (140.2–155.7) | 39.7 | 9.7 (16) | 2.1 | 16.8 / 16.8 | 5.6 | 2.23 / 0.06 | 822 | 0 |
| chart.js | 28.6 | 41.5 | **159.8** (148.6–161.3) | 96.6 (55.2–100.7) | 0.8 | 0.3 (3) | 0.3 | 16.8 / 16.8 | 2.4 | 0.86 / 0.01 | 26 | 0 |
| echarts | 55.9 | 60.8 | **159.6** (149.5–164.1) | 119.0 (111.3–132.1) | 0.8 | 0.3 (3) | 0.3 | 16.7 / 16.7 | 4.8 | 1.58 / 0.02 | 29 | 1 |

### Runtime: `scatter-1k`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 38.3 | 101.9 | **155.7** (150.4–163.0) | 217.6 (208.1–228.4) | 40.5 | 21.3 (16) | 3.2 | 16.7 / 16.7 | 10.7 | 2.64 / 0.07 | 1808 | 0 |
| chart.js | 22.2 | 45.0 | **158.7** (150.8–162.0) | 110.0 (87.2–114.8) | 0.6 | 0.3 (3) | 0.3 | 16.7 / 16.7 | 3.7 | 0.80 / 0.01 | 26 | 0 |
| echarts | 59.1 | 96.2 | **169.5** (163.8–179.1) | 250.9 (240.0–258.8) | 0.6 | 0.3 (3) | 0.3 | 33.3 / 33.3 | 8.0 | 1.75 / 0.03 | 29 | 0 |

### Runtime: `heatmap-5k`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 26.9 | 64.7 | **157.2** (152.0–166.6) | 178.2 (175.7–181.1) | 22.6 | 0.5 (1) | 1.2 | 16.7 / 16.7 | 4.4 | 0.93 / 0.03 | 185 | 0 |
| echarts | 51.5 | 283.3 | **2162.8** (2162.4–2163.0) | 1246.1 (1230.1–1257.2) | 831.2 | 0.4 (3) | 0.3 | 16.8 / 16.8 | 50.0 | 2.08 / 0.03 | 31 | 0 |

### Runtime: `sankey-40x80`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 16.0 | 69.0 | **158.1** (147.8–165.2) | 167.3 (149.6–176.8) | 7.1 | 30.9 (13) | 27.1 | 16.7 / 16.7 | 4.1 | 0.84 / 0.03 | 6432 | 0 |
| echarts | 45.6 | 62.9 | **155.1** (151.5–164.3) | 157.5 (145.7–166.8) | 0.8 | 0.3 (3) | 0.3 | 16.7 / 16.7 | 5.5 | 1.35 / 0.01 | 29 | 0 |

### Runtime: `treemap-200`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 21.8 | 101.0 | **246.3** (235.0–270.8) | 352.6 (338.0–380.3) | 7.6 | 72.5 (13) | 78.3 | 33.4 / 33.4 | 6.3 | 0.80 / 0.03 | 10727 | 0 |
| echarts | 45.9 | 91.2 | **190.3** (184.3–200.1) | 263.1 (246.4–277.5) | 0.6 | 0.3 (3) | 0.3 | 50.0 / 50.0 | 7.5 | 1.48 / 0.01 | 29 | 0 |

### Runtime: `funnel-8`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 12.9 | 39.4 | **156.8** (149.6–165.1) | 59.6 (50.5–64.5) | 4.7 | 7.0 (10) | 2.8 | 16.7 / 16.7 | 1.9 | 0.43 / 0.02 | 379 | 0 |
| echarts | 41.3 | 49.1 | **157.5** (155.3–164.1) | 85.5 (73.2–87.2) | 0.8 | 0.3 (3) | 0.3 | 16.7 / 16.7 | 3.4 | 1.07 / 0.01 | 29 | 0 |

### Runtime: `gauge-20`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 13.6 | 44.1 | **160.6** (156.1–163.5) | 81.1 (66.2–85.8) | 9.0 | 6.6 (11) | 6.1 | 16.7 / 16.7 | 2.2 | 0.56 / 0.00 | 773 | 0 |
| echarts | 43.4 | 94.6 | **166.9** (159.3–228.8) | 254.2 (245.3–277.6) | 1.1 | 1.7 (21) | 1.2 | 33.3 / 33.3 | 7.0 | 1.24 / 0.02 | 85 | 0 |

### Runtime: `box-plot-100`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 33.2 | 90.2 | **158.4** (150.5–163.5) | 207.2 (197.7–218.8) | 42.5 | 30.3 (15) | 3.6 | 16.7 / 16.7 | 6.8 | 1.97 / 0.06 | 3759 | 0 |
| echarts | 45.7 | 62.3 | **160.0** (151.7–164.3) | 132.0 (128.1–138.6) | 0.9 | 0.3 (3) | 0.3 | 16.7 / 16.7 | 5.4 | 1.56 / 0.04 | 29 | 0 |
