# Head-to-Head Competitor Benchmark Report: Lyra UI 38.4.0

- **Generated:** 2026-12-25T09:23:24.838Z
- **Environment:** linux-x64 (64 vCPUs, 251.5 GiB RAM, Node v22.24.0)
- **Runs:** median of 9 per scenario, shuffled order; Chromium 161.0.8219.4; gpu graphics (ANGLE (NVIDIA Corporation, NVIDIA GeForce RTX 3060/PCIe/SSE2, OpenGL ES 3.2))
- **Methodology:** Production minified ESM via `esbuild` (gzip-9 & brotli-11, JS + CSS reported separately); headless Chromium CDP (`Performance.getMetrics`, explicit `HeapProfiler.collectGarbage` before/after, Cycle 1 & Cycle 2 retention, 1440×900 viewport, identical seeded datasets). Stress time includes the scripted 60 Hz frames, so close results often share that floor; CPU time (main-thread tasks over import, mount and stress) separates them. TanStack entries are headless: they exclude the interface a full grid ships.

## Pinned Package Versions

| Package | Version |
| --- | --- |
| `@aceshooting/lyra-ui` | `38.4.0` |
| `@awesome.me/webawesome` | `3.16.0` |
| `@fluentui/tokens` | `1.0.0-alpha.25` |
| `@fluentui/web-components` | `3.3.0` |
| `@lit-labs/virtualizer` | `2.1.1` |
| `@material/web` | `2.5.0` |
| `@revolist/revogrid` | `4.35.0` |
| `@shoelace-style/shoelace` | `2.20.1` |
| `@stencil/core` | `4.45.7` |
| `@tanstack/table-core` | `9.3.6` |
| `@tanstack/virtual-core` | `3.22.2` |
| `ag-grid-community` | `37.0.0` |
| `chart.js` | `4.6.3` |
| `cytoscape` | `3.35.1` |
| `echarts` | `6.1.0` |
| `esbuild` | `0.25.12` |
| `graphology` | `0.26.0` |
| `lit` | `3.3.3` |
| `sigma` | `4.1.4` |
| `uplot` | `1.6.32` |

## 1. Core UI Primitives (Button, Input, Dialog, 5-Tag Kit)

### Bundle Size (KiB — minified ESM, gzip-9 / brotli-11)

| Entry | Scope | JS Raw | JS gz / br | CSS gz / br | Total gz / br | First load gz / br | Amortized / comp (gz) | Modules |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| lr-button (JS only) | `single-button` | 172.8 KiB | 46.9 / 40.7 | 0 | **46.9 / 40.7** | 39.2 / 35.0 | — | 96 |
| lr-button + theme-core.css | `single-button-themed` | 172.8 KiB | 46.9 / 40.7 | 9.9 / 7.7 | **56.8 / 48.4** | 49.0 / 42.7 | — | 96 |
| lr-button + theme.css (full looks) | `single-button-themed-full` | 172.8 KiB | 46.9 / 40.7 | 12.8 / 9.6 | **59.7 / 50.3** | 52.0 / 44.6 | — | 96 |
| sl-button + light.css | `single-button` | 62.2 KiB | 18.2 / 15.7 | 3.9 / 3.0 | **22.1 / 18.7** | 22.1 / 18.7 | — | 48 |
| wa-button + themes/default.css | `single-button` | 163.3 KiB | 39.9 / 33.9 | 6.6 / 3.9 | **46.4 / 37.7** | 46.4 / 37.7 | — | 55 |
| md-filled-button (self-contained shadow CSS) | `single-button` | 48.4 KiB | 14.1 / 12.7 | 0 | **14.1 / 12.7** | 14.1 / 12.7 | — | 46 |
| fluent-button (FAST + setTheme) | `single-button` | 62.2 KiB | 18.5 / 16.6 | 0 | **18.5 / 16.6** | 18.5 / 16.6 | — | 74 |
| lr-input (JS only) | `single-input` | 225.0 KiB | 63.3 / 53.8 | 0 | **63.3 / 53.8** | 54.6 / 47.7 | — | 116 |
| sl-input + light.css | `single-input` | 59.6 KiB | 17.8 / 15.6 | 3.9 / 3.0 | **21.7 / 18.6** | 21.7 / 18.6 | — | 48 |
| wa-input + themes/default.css | `single-input` | 158.3 KiB | 39.3 / 33.7 | 6.6 / 3.9 | **45.9 / 37.5** | 45.9 / 37.5 | — | 55 |
| md-outlined-text-field | `single-input` | 83.9 KiB | 19.5 / 16.6 | 0 | **19.5 / 16.6** | 19.5 / 16.6 | — | 50 |
| fluent-text-input | `single-input` | 62.6 KiB | 19.1 / 17.1 | 0 | **19.1 / 17.1** | 19.1 / 17.1 | — | 77 |
| lr-dialog (JS only) | `single-dialog` | 246.7 KiB | 69.4 / 59.5 | 0 | **69.4 / 59.5** | 65.2 / 56.7 | — | 141 |
| sl-dialog + light.css | `single-dialog` | 52.3 KiB | 17.5 / 15.4 | 3.9 / 3.0 | **21.4 / 18.4** | 21.4 / 18.4 | — | 54 |
| wa-dialog + themes/default.css | `single-dialog` | 175.4 KiB | 43.0 / 36.5 | 6.6 / 3.9 | **49.6 / 40.3** | 49.6 / 40.3 | — | 66 |
| md-dialog | `single-dialog` | 35.2 KiB | 11.4 / 10.3 | 0 | **11.4 / 10.3** | 11.4 / 10.3 | — | 33 |
| fluent-dialog | `single-dialog` | 52.6 KiB | 16.5 / 14.8 | 0 | **16.5 / 14.8** | 16.5 / 14.8 | — | 68 |
| Lyra 5-kit (button, input, dialog, checkbox, badge) + theme-core.css | `kit-5` | 426.4 KiB | 117.2 / 96.7 | 9.9 / 7.7 | **127.1 / 104.4** | 118.7 / 100.5 | 25.4 KiB | 208 |
| Lyra 5-kit + theme.css (full multi-look bundle) | `kit-5-full-theme` | 426.4 KiB | 117.2 / 96.7 | 12.8 / 9.6 | **130.0 / 106.3** | 121.7 / 102.4 | 26.0 KiB | 208 |
| Shoelace 5-kit (button, input, dialog, checkbox, badge) + light.css | `kit-5` | 109.2 KiB | 27.4 / 23.4 | 3.9 / 3.0 | **31.3 / 26.3** | 31.3 / 26.3 | 6.3 KiB | 77 |
| Web Awesome 5-kit (button, input, dialog, checkbox, badge) + themes/default.css | `kit-5` | 204.2 KiB | 50.0 / 41.4 | 6.6 / 3.9 | **56.6 / 45.3** | 56.6 / 45.3 | 11.3 KiB | 82 |
| Web Awesome 5-kit + webawesome.css (native+utilities+theme) | `kit-5-full-theme` | 204.2 KiB | 50.0 / 41.4 | 13.8 / 9.8 | **63.9 / 51.2** | 63.9 / 51.2 | 12.8 KiB | 82 |
| Material Web 5-kit (filled-button, outlined-text-field, dialog, checkbox, switch) | `kit-5` | 148.0 KiB | 32.2 / 27.2 | 0 | **32.2 / 27.2** | 32.2 / 27.2 | 6.4 KiB | 83 |
| Fluent UI 5-kit (button, text-input, dialog, checkbox, badge) + setTheme | `kit-5` | 116.4 KiB | 31.8 / 27.1 | 0 | **31.8 / 27.1** | 31.8 / 27.1 | 6.4 KiB | 144 |

### Runtime: `buttons-500`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 15.9 | 111.6 | **157.9** (154.0–163.7) | 240.9 (210.7–254.3) | 50.5 | 27.6 (8) | 36.6 | 33.4 / 33.4 | 5.8 | 0.50 / 0.02 | 10042 | 0 |
| @shoelace-style/shoelace | 6.9 | 87.0 | **137.3** (127.7–149.3) | 198.1 (168.0–208.8) | 24.8 | 31.5 (8) | 22.8 | 33.3 / 33.3 | 6.2 | 0.32 / 0.01 | 12046 | 0 |
| @awesome.me/webawesome | 9.7 | 107.2 | **155.4** (147.6–166.4) | 232.0 (216.4–241.0) | 46.6 | 30.7 (8) | 28.4 | 33.4 / 33.4 | 4.8 | 0.35 / 0.01 | 12546 | 0 |
| @material/web | 15.4 | 164.3 | **258.3** (253.5–281.4) | 426.7 (402.9–459.8) | 50.5 | 73.3 (8) | 100.2 | 66.6 / 66.6 | 5.6 | 0.35 / 0.02 | 28583 | 0 |
| @fluentui/web-components | 19.4 | 63.9 | **211.2** (197.3–231.6) | 258.1 (227.9–274.3) | 43.9 | 38.0 (8) | 74.1 | 50.0 / 50.0 | 2.1 | 0.33 / 0.01 | 7054 | 0 |

### Runtime: `inputs-200`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 20.1 | 101.1 | **71.8** (65.2–79.6) | 134.7 (122.8–141.0) | 30.1 | 12.7 (5) | 13.4 | 16.7 / 16.7 | 4.2 | 0.48 / 0.01 | 8058 | 0 |
| @shoelace-style/shoelace | 8.5 | 79.2 | **69.5** (63.5–81.2) | 128.4 (105.0–143.6) | 30.2 | 17.5 (5) | 10.0 | 16.7 / 16.7 | 3.3 | 0.26 / 0.00 | 14870 | 0 |
| @awesome.me/webawesome | 12.3 | 83.9 | **74.6** (67.0–81.6) | 136.8 (109.8–144.8) | 19.3 | 23.0 (5) | 8.4 | 16.7 / 16.7 | 2.9 | 0.29 / 0.00 | 7655 | 0 |
| @material/web | 16.2 | 157.7 | **72.5** (69.6–80.7) | 243.7 (224.9–248.8) | 47.5 | 51.5 (5) | 18.6 | 16.8 / 16.8 | 4.5 | 0.33 / 0.01 | 30167 | 0 |
| @fluentui/web-components | 19.9 | 59.1 | **79.1** (66.0–81.5) | 105.2 (74.6–112.5) | 38.2 | 16.9 (5) | 12.1 | 16.7 / 16.7 | 2.5 | 0.36 / 0.01 | 5483 | 0 |

### Runtime: `dialog-churn`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 14.5 | 19.2 | **658.3** (651.7–660.2) | 218.5 (207.1–227.3) | 16.4 | 15.2 (62) | 89.8 | 16.7 / 16.8 | 2.8 | 0.81 / 0.28 | 209 | 0 |
| @shoelace-style/shoelace | 8.4 | 11.3 | **657.8** (650.0–663.9) | 91.8 (84.7–96.5) | 11.3 | 10.0 (41) | 25.9 | 16.8 / 16.8 | 1.7 | 0.30 / 0.20 | 172 | 0 |
| @awesome.me/webawesome | 12.0 | 16.4 | **1328.2** (1321.4–1331.4) | 181.3 (152.2–185.9) | 11.9 | 15.8 (61) | 83.0 | 16.7 / 16.8 | 2.1 | 0.51 / 0.02 | 211 | 0 |
| @material/web | 14.4 | 7.8 | **662.5** (655.7–664.0) | 75.8 (68.3–81.2) | 4.0 | 14.3 (100) | 16.2 | 16.8 / 16.8 | 1.4 | 0.19 / 0.01 | 386 | 0 |
| @fluentui/web-components | 17.0 | 6.6 | **660.4** (655.0–665.2) | 50.7 (29.9–53.8) | 10.1 | 8.2 (42) | 15.2 | 16.8 / 16.8 | 1.3 | 0.19 / 0.01 | 90 | 0 |

## 2. Charts & Sparklines (10k Bar, 50k Line Stream, 500 Sparklines)

### Bundle Size (KiB — minified ESM, gzip-9 / brotli-11)

| Entry | Scope | JS Raw | JS gz / br | CSS gz / br | Total gz / br | First load gz / br | Amortized / comp (gz) | Modules |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| lr-lite-chart (zero-peer SVG line/bar/pie + zoom + overview) | `chart-lite` | 436.2 KiB | 137.1 / 114.3 | 0 | **137.1 / 114.3** | 108.6 / 95.9 | — | 176 |
| lr-chart (wrapper only, chart.js external) | `chart-wrapper-only` | 414.3 KiB | 124.5 / 105.4 | 0 | **124.5 / 105.4** | 107.8 / 96.2 | — | 168 |
| lr-chart + chart.js (standalone bundled) | `chart-full` | 629.1 KiB | 198.6 / 167.5 | 0 | **198.6 / 167.5** | 107.8 / 96.2 | — | 174 |
| lr-sparkline (zero-peer SVG) | `sparkline` | 132.4 KiB | 38.9 / 33.7 | 0 | **38.9 / 33.7** | 34.7 / 30.9 | — | 75 |
| uPlot (Canvas 2D + uPlot.min.css) | `chart-full` | 50.8 KiB | 22.6 / 20.4 | 0.7 / 0.5 | **23.3 / 20.9** | 23.3 / 20.9 | — | 2 |
| Chart.js (tree-shaken line+bar+scales+tooltip+legend) | `chart-treeshaken` | 188.0 KiB | 65.6 / 56.9 | 0 | **65.6 / 56.9** | 65.6 / 56.9 | — | 4 |
| Chart.js (chart.js/auto) | `chart-full` | 213.3 KiB | 73.2 / 63.2 | 0 | **73.2 / 63.2** | 73.2 / 63.2 | — | 5 |
| ECharts (echarts/core + BarChart + LineChart + Grid + Tooltip + Legend + Canvas) | `chart-treeshaken` | 542.3 KiB | 185.2 / 156.8 | 0 | **185.2 / 156.8** | 185.2 / 156.8 | — | 587 |
| ECharts (full bundle) | `chart-full` | 1114.0 KiB | 374.1 / 304.1 | 0 | **374.1 / 304.1** | 374.1 / 304.1 | — | 594 |

### Runtime: `bar-10k`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui (lr-lite-chart) | 31.4 | 82.0 | **109.5** (97.9–115.5) | 131.2 (123.5–136.3) | 15.7 | 12.9 (15) | 2.6 | 16.7 / 16.7 | 3.9 | 1.27 / 0.10 | 2013 | 0 |
| @aceshooting/lyra-ui (lr-chart) | 40.4 | 152.7 | **191.2** (173.7–207.4) | 308.9 (280.8–340.2) | 94.3 | 10.7 (17) | 2.1 | 50.0 / 50.0 | 14.0 | 2.18 / 0.19 | 1817 | 0 |
| uplot | 24.8 | 37.1 | **104.6** (99.4–216.5) | 84.4 (64.1–89.3) | 0.2 | 2.6 (8) | 0.8 | 16.8 / 16.8 | 2.1 | 0.41 / 0.03 | 64 | 0 |
| chart.js | 20.4 | 240.6 | **1232.2** (1171.2–1282.2) | 1489.0 (1418.0–1531.9) | 341.8 | 0.6 (13) | 0.6 | 250.0 / 250.0 | 55.0 | 1.15 / 0.01 | 25 | 0 |
| echarts | 57.3 | 82.9 | **110.4** (103.3–117.8) | 153.8 (131.4–164.2) | 28.1 | 0.2 (8) | 0.4 | 16.7 / 16.7 | 6.0 | 1.45 / 0.20 | 29 | 0 |

### Runtime: `line-50k-stream`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui (lr-lite-chart) | 34.2 | 71.2 | **558.6** (550.7–563.1) | 201.0 (137.7–212.4) | 53.5 | 12.7 (13) | 3.0 | 16.8 / 16.8 | 7.0 | 1.27 / 0.40 | 1953 | 0 |
| @aceshooting/lyra-ui (lr-chart prepared) | 42.6 | 111.7 | **563.0** (562.1–596.3) | 599.7 (575.4–617.1) | 36.4 | 7.7 (17) | 2.1 | 16.7 / 16.8 | 19.2 | 2.38 / 0.17 | 1807 | 0 |
| uplot | 25.4 | 29.5 | **554.9** (550.2–571.5) | 343.1 (312.5–359.2) | 0.6 | 2.8 (9) | 0.9 | 16.8 / 16.8 | 4.3 | 0.47 / 0.20 | 64 | 1 |
| chart.js | 22.7 | 83.1 | **740.4** (711.7–756.0) | 845.8 (805.3–861.7) | 31.4 | 0.4 (14) | 0.4 | 33.4 / 50.0 | 45.0 | 1.13 / 0.01 | 25 | 0 |
| echarts | 51.0 | 71.5 | **558.7** (552.9–564.1) | 378.4 (362.8–385.7) | 5.8 | 0.3 (9) | 0.4 | 16.8 / 16.8 | 21.6 | 2.04 / 0.00 | 27 | 0 |

### Runtime: `sparkline-500`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui (lr-sparkline) | 13.2 | 159.5 | **199.0** (196.0–211.3) | 367.0 (348.6–389.6) | 14.0 | 26.5 (5) | 26.6 | 66.6 / 66.6 | 22.8 | 0.67 / 0.03 | 5539 | 0 |
| uplot | 22.9 | 142.4 | **655.8** (615.5–983.9) | 313.6 (273.6–610.1) | 0.2 | 3.9 (1) | 5.0 | 316.7 / 316.7 | 12.3 | 0.80 / 0.13 | 3026 | 0 |
| chart.js | 20.7 | 739.8 | **1479.3** (1427.3–1503.9) | 2209.4 (2115.1–2241.8) | 0.7 | 1.4 (1) | 10.1 | 550.0 / 550.0 | 98.8 | 1.18 / 0.03 | 1024 | 0 |
| echarts | 54.4 | 485.2 | **1281.9** (1221.9–1311.0) | 1763.3 (1689.8–1794.8) | 7.5 | 1.9 (1) | 3.5 | 466.7 / 466.7 | 79.9 | 1.76 / 0.06 | 1524 | 0 |

## 3. Data Grids & Tables (10k×20 & 50k×20 Virtual Scroll + Sort + Filter)

### Bundle Size (KiB — minified ESM, gzip-9 / brotli-11)

| Entry | Scope | JS Raw | JS gz / br | CSS gz / br | Total gz / br | First load gz / br | Amortized / comp (gz) | Modules |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| lr-data-grid (virtualized 2D grid + sort/filter/search/edit/pin/group/export) | `grid-full` | 789.7 KiB | 221.1 / 181.3 | 0 | **221.1 / 181.3** | 103.4 / 91.7 | — | 274 |
| lr-table (sortable/filterable/paginated table) | `table` | 452.8 KiB | 124.3 / 103.9 | 0 | **124.3 / 103.9** | 84.9 / 75.4 | — | 186 |
| TanStack Table v9 (sort+colFilter+globalFilter) + TanStack Virtual v3 | `grid-headless` | 89.2 KiB | 26.7 / 24.3 | 0 | **26.7 / 24.3** | 26.7 / 24.3 | — | 93 |
| RevoGrid standalone custom element | `grid-full` | 346.6 KiB | 99.7 / 84.4 | 0 | **99.7 / 84.4** | 99.7 / 84.4 | — | 31 |
| AG Grid v37 (ClientSideRowModel + ColumnApi + ScrollApi + Filters + themeQuartz) | `grid-modular` | 975.8 KiB | 277.0 / 225.4 | 0 | **277.0 / 225.4** | 277.0 / 225.4 | — | 3 |
| AG Grid v37 (AllCommunityModule + themeQuartz) | `grid-full` | 1288.5 KiB | 363.7 / 293.4 | 0 | **363.7 / 293.4** | 363.7 / 293.4 | — | 3 |

### Runtime: `grid-10k-x20`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui (lr-data-grid) | 48.1 | 60.7 | **532.6** (511.5–559.6) | 324.4 (313.0–350.3) | 33.3 | 55.5 (49) | 54.5 | 33.3 / 50.0 | 8.9 | 0.92 / 0.34 | 1363 | 0 |
| @aceshooting/lyra-ui (lr-table) | 26.6 | 101.5 | **734.8** (724.2–743.7) | 638.1 (632.5–650.0) | 9.8 | 145.7 (12) | 96.4 | 50.1 / 83.3 | 14.9 | 1.25 / 0.04 | 100450 | 0 |
| @tanstack/table-core + virtual-core | 14.1 | 44.6 | **511.8** (508.0–532.8) | 416.5 (395.5–428.0) | 72.7 | 101.7 (39) | 53.1 | 33.3 / 33.4 | 7.5 | 0.52 / 0.22 | 32322 | 0 |
| @revolist/revogrid | 35.4 | 88.2 | **568.1** (555.3–596.5) | 288.7 (268.1–312.4) | 51.4 | 30.3 (29) | 11.1 | 16.8 / 16.8 | 8.5 | 1.29 / 0.10 | 860 | 0 |
| ag-grid-community | 54.3 | 101.9 | **580.8** (567.6–595.4) | 565.6 (553.7–580.5) | 176.7 | 46.5 (68) | 72.3 | 33.4 / 33.4 | 28.3 | 2.21 / 0.04 | 19708 | 0 |

### Runtime: `grid-50k-x20`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui (lr-data-grid) | 42.3 | 55.1 | **549.8** (527.9–556.5) | 402.1 (337.9–413.1) | 29.5 | 55.1 (49) | 55.0 | 33.4 / 50.0 | 31.2 | 1.12 / 0.14 | 1386 | 0 |
| @tanstack/table-core + virtual-core | 14.8 | 37.0 | **584.6** (570.8–591.7) | 524.0 (510.7–548.8) | 73.5 | 92.2 (39) | 48.7 | 50.0 / 66.6 | 29.9 | 0.72 / 0.02 | 32281 | 0 |
| @revolist/revogrid | 32.4 | 106.1 | **594.9** (571.1–597.2) | 347.7 (285.6–354.8) | 44.5 | 26.6 (32) | 13.6 | 16.8 / 33.3 | 28.6 | 1.30 / 0.10 | 1286 | 0 |
| ag-grid-community | 60.8 | 93.9 | **699.4** (692.8–722.4) | 722.0 (700.5–761.5) | 171.6 | 45.8 (68) | 71.0 | 66.6 / 100.0 | 65.2 | 2.21 / 0.04 | 20926 | 0 |

## 4. Virtual Lists (100k Rows Mount + Rapid Scroll + Source Swap)

### Bundle Size (KiB — minified ESM, gzip-9 / brotli-11)

| Entry | Scope | JS Raw | JS gz / br | CSS gz / br | Total gz / br | First load gz / br | Amortized / comp (gz) | Modules |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| lr-virtual-list (Shadow/Light DOM + ResizeObserver + sticky groups + gallery) | `virtual-list` | 181.4 KiB | 51.9 / 45.1 | 0 | **51.9 / 45.1** | 47.6 / 42.2 | — | 91 |
| <lit-virtualizer> custom element | `virtual-list` | 50.8 KiB | 15.2 / 13.7 | 0 | **15.2 / 13.7** | 12.2 / 11.0 | — | 26 |
| lit-virtualizer virtualize() directive + Lit | `virtual-list-directive` | 48.9 KiB | 14.7 / 13.2 | 0 | **14.7 / 13.2** | 11.6 / 10.5 | — | 21 |
| @tanstack/virtual-core (headless vanilla Virtualizer) | `virtual-list-headless` | 43.3 KiB | 12.3 / 11.2 | 0 | **12.3 / 11.2** | 12.3 / 11.2 | — | 6 |

### Runtime: `virtual-100k`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui (lr-virtual-list) | 15.5 | 25.7 | **570.7** (563.5–580.8) | 141.0 (73.9–143.8) | 10.3 | 22.4 (37) | 26.4 | 16.7 / 16.8 | 2.4 | 0.55 / 0.21 | 1919 | 0 |
| @lit-labs/virtualizer | 12.6 | 16.7 | **661.5** (646.9–683.1) | 492.0 (460.0–511.8) | 98.0 | 43.0 (68) | 19.1 | 33.4 / 50.0 | 67.5 | 0.56 / 0.01 | 40409 | 0 |
| @tanstack/virtual-core | 10.3 | 18.3 | **576.9** (566.9–582.0) | 133.1 (89.3–136.9) | 27.1 | 35.0 (68) | 16.6 | 16.8 / 16.8 | 1.9 | 0.32 / 0.00 | 1478 | 0 |

## 5. Large Graphs (10k Nodes / 20k Edges Render + Pan/Zoom + Hover)

### Bundle Size (KiB — minified ESM, gzip-9 / brotli-11)

| Entry | Scope | JS Raw | JS gz / br | CSS gz / br | Total gz / br | First load gz / br | Amortized / comp (gz) | Modules |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| lr-graph (component only, d3-* & lyra-3d external) | `graph-wrapper-only` | 599.2 KiB | 172.8 / 142.6 | 0 | **172.8 / 142.6** | 72.0 / 64.4 | — | 219 |
| lr-graph 2D + d3-force/drag/zoom/selection (bundled) | `graph-2d-full` | 668.9 KiB | 196.8 / 162.9 | 0 | **196.8 / 162.9** | 97.3 / 86.8 | — | 230 |
| lr-graph 2D preset + d3-zoom/selection (bundled, no d3-force) | `graph-2d-preset` | 652.4 KiB | 191.1 / 157.9 | 0 | **191.1 / 157.9** | 90.6 / 80.9 | — | 227 |
| lr-graph + @aceshooting/lyra-3d/graph-gl2 (raw WebGL2, zero Three.js) | `graph-webgl` | 661.0 KiB | 192.6 / 159.0 | 0 | **192.6 / 159.0** | 91.9 / 82.0 | — | 230 |
| lr-graph + @aceshooting/lyra-3d/graph (Three.js WebGL engine bundled) | `graph-3d-webgl` | 1333.1 KiB | 374.1 / 306.7 | 0 | **374.1 / 306.7** | 254.2 / 217.4 | — | 262 |
| Sigma v4 (WebGL2) + Graphology | `graph-webgl` | 446.0 KiB | 113.2 / 92.0 | 0 | **113.2 / 92.0** | 113.2 / 92.0 | — | 18 |
| Cytoscape v3 (Canvas 2D) | `graph-canvas` | 441.5 KiB | 141.1 / 118.9 | 0 | **141.1 / 118.9** | 141.1 / 118.9 | — | 2 |

### Runtime: `graph-10k-20k`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui (lr-graph WebGL2 graph-gl2) | 60.6 | 165.4 | **492.5** (484.6–499.2) | 238.1 (185.6–354.1) | 68.9 | 3.0 (9) | 1.2 | 16.7 / 16.8 | 6.8 | 1.41 / 0.10 | 246 | 0 |
| @aceshooting/lyra-ui (lr-graph 2D preset canvas) | 55.8 | 181.6 | **593.2** (488.3–615.2) | 496.0 (420.2–525.0) | 329.4 | 3.5 (2) | 1.6 | 33.4 / 33.5 | 29.9 | 1.80 / 0.13 | 1557 | 0 |
| sigma + graphology | 38.0 | 377.0 | **491.8** (484.6–498.4) | 431.8 (401.3–649.8) | 33.2 | 0.2 (2) | 0.2 | 16.7 / 16.8 | 39.9 | 1.28 / 0.09 | 33 | 0 |
| cytoscape | 38.8 | 1660.1 | **1225.6** (1153.4–1295.4) | 2860.8 (2747.6–2974.0) | 1711.3 | 0.1 (2) | 0.4 | 83.4 / 100.0 | 192.9 | 1.32 / 0.07 | 34 | 0 |
