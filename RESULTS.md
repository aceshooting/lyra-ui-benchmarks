# Head-to-Head Competitor Benchmark Report: Lyra UI 38.3.0

- **Generated:** 2026-12-24T00:27:06.507Z
- **Environment:** linux-x64 (64 vCPUs, 251.5 GiB RAM, Node v22.24.0)
- **Runs:** median of 9 per scenario, shuffled order; Chromium 161.0.8219.4; gpu graphics (ANGLE (NVIDIA Corporation, NVIDIA GeForce RTX 3060/PCIe/SSE2, OpenGL ES 3.2))
- **Methodology:** Production minified ESM via `esbuild` (gzip-9 & brotli-11, JS + CSS reported separately); headless Chromium CDP (`Performance.getMetrics`, explicit `HeapProfiler.collectGarbage` before/after, Cycle 1 & Cycle 2 retention, 1440×900 viewport, identical seeded datasets). Stress time includes the scripted 60 Hz frames, so close results often share that floor; CPU time (main-thread tasks over import, mount and stress) separates them. TanStack entries are headless: they exclude the interface a full grid ships.

## Pinned Package Versions

| Package | Version |
| --- | --- |
| `@aceshooting/lyra-ui` | `38.3.0` (release candidate `0b87b7f0b`) |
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
| lr-button (JS only) | `single-button` | 174.1 KiB | 47.0 / 40.8 | 0 | **47.0 / 40.8** | 39.3 / 35.2 | — | 96 |
| lr-button + theme-core.css | `single-button-themed` | 174.1 KiB | 47.0 / 40.8 | 9.9 / 7.7 | **56.9 / 48.5** | 49.2 / 42.9 | — | 96 |
| lr-button + theme.css (full looks) | `single-button-themed-full` | 174.1 KiB | 47.0 / 40.8 | 12.8 / 9.6 | **59.9 / 50.4** | 52.2 / 44.8 | — | 96 |
| sl-button + light.css | `single-button` | 62.2 KiB | 18.2 / 15.7 | 3.9 / 3.0 | **22.1 / 18.7** | 22.1 / 18.7 | — | 48 |
| wa-button + themes/default.css | `single-button` | 163.3 KiB | 39.9 / 33.9 | 6.6 / 3.9 | **46.4 / 37.7** | 46.4 / 37.7 | — | 55 |
| md-filled-button (self-contained shadow CSS) | `single-button` | 48.4 KiB | 14.1 / 12.7 | 0 | **14.1 / 12.7** | 14.1 / 12.7 | — | 46 |
| fluent-button (FAST + setTheme) | `single-button` | 62.2 KiB | 18.5 / 16.6 | 0 | **18.5 / 16.6** | 18.5 / 16.6 | — | 74 |
| lr-input (JS only) | `single-input` | 226.3 KiB | 63.4 / 53.8 | 0 | **63.4 / 53.8** | 54.7 / 47.8 | — | 115 |
| sl-input + light.css | `single-input` | 59.6 KiB | 17.8 / 15.6 | 3.9 / 3.0 | **21.7 / 18.6** | 21.7 / 18.6 | — | 48 |
| wa-input + themes/default.css | `single-input` | 158.3 KiB | 39.3 / 33.7 | 6.6 / 3.9 | **45.9 / 37.5** | 45.9 / 37.5 | — | 55 |
| md-outlined-text-field | `single-input` | 83.9 KiB | 19.5 / 16.6 | 0 | **19.5 / 16.6** | 19.5 / 16.6 | — | 50 |
| fluent-text-input | `single-input` | 62.6 KiB | 19.1 / 17.1 | 0 | **19.1 / 17.1** | 19.1 / 17.1 | — | 77 |
| lr-dialog (JS only) | `single-dialog` | 247.4 KiB | 69.4 / 59.5 | 0 | **69.4 / 59.5** | 65.2 / 56.6 | — | 141 |
| sl-dialog + light.css | `single-dialog` | 52.3 KiB | 17.5 / 15.4 | 3.9 / 3.0 | **21.4 / 18.4** | 21.4 / 18.4 | — | 54 |
| wa-dialog + themes/default.css | `single-dialog` | 175.4 KiB | 43.0 / 36.5 | 6.6 / 3.9 | **49.6 / 40.3** | 49.6 / 40.3 | — | 66 |
| md-dialog | `single-dialog` | 35.2 KiB | 11.4 / 10.3 | 0 | **11.4 / 10.3** | 11.4 / 10.3 | — | 33 |
| fluent-dialog | `single-dialog` | 52.6 KiB | 16.5 / 14.8 | 0 | **16.5 / 14.8** | 16.5 / 14.8 | — | 68 |
| Lyra 5-kit (button, input, dialog, checkbox, badge) + theme-core.css | `kit-5` | 427.1 KiB | 117.1 / 96.8 | 9.9 / 7.7 | **127.0 / 104.5** | 118.7 / 100.4 | 25.4 KiB | 208 |
| Lyra 5-kit + theme.css (full multi-look bundle) | `kit-5-full-theme` | 427.1 KiB | 117.1 / 96.8 | 12.8 / 9.6 | **130.0 / 106.4** | 121.7 / 102.3 | 26.0 KiB | 208 |
| Shoelace 5-kit (button, input, dialog, checkbox, badge) + light.css | `kit-5` | 109.2 KiB | 27.4 / 23.4 | 3.9 / 3.0 | **31.3 / 26.3** | 31.3 / 26.3 | 6.3 KiB | 77 |
| Web Awesome 5-kit (button, input, dialog, checkbox, badge) + themes/default.css | `kit-5` | 204.2 KiB | 50.0 / 41.4 | 6.6 / 3.9 | **56.6 / 45.3** | 56.6 / 45.3 | 11.3 KiB | 82 |
| Web Awesome 5-kit + webawesome.css (native+utilities+theme) | `kit-5-full-theme` | 204.2 KiB | 50.0 / 41.4 | 13.8 / 9.8 | **63.9 / 51.2** | 63.9 / 51.2 | 12.8 KiB | 82 |
| Material Web 5-kit (filled-button, outlined-text-field, dialog, checkbox, switch) | `kit-5` | 148.0 KiB | 32.2 / 27.2 | 0 | **32.2 / 27.2** | 32.2 / 27.2 | 6.4 KiB | 83 |
| Fluent UI 5-kit (button, text-input, dialog, checkbox, badge) + setTheme | `kit-5` | 116.4 KiB | 31.8 / 27.1 | 0 | **31.8 / 27.1** | 31.8 / 27.1 | 6.4 KiB | 144 |

### Runtime: `buttons-500`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 13.2 | 108.9 | **157.0** (144.9–173.6) | 238.0 (209.4–282.5) | 49.2 | 27.6 (8) | 36.5 | 33.4 / 33.4 | 5.8 | 0.50 / 0.02 | 10042 | 0 |
| @shoelace-style/shoelace | 7.7 | 95.9 | **142.4** (125.9–147.9) | 205.6 (179.9–215.3) | 26.1 | 31.8 (8) | 23.1 | 33.3 / 33.3 | 6.3 | 0.32 / 0.01 | 12046 | 0 |
| @awesome.me/webawesome | 11.9 | 103.7 | **152.6** (146.7–160.5) | 227.8 (207.3–238.3) | 45.6 | 30.6 (8) | 28.8 | 33.4 / 33.4 | 4.8 | 0.35 / 0.01 | 12546 | 0 |
| @material/web | 15.1 | 169.5 | **261.0** (252.6–267.8) | 437.1 (411.6–458.4) | 55.3 | 73.0 (8) | 99.7 | 66.7 / 66.7 | 5.6 | 0.35 / 0.21 | 28583 | 0 |
| @fluentui/web-components | 20.2 | 67.0 | **207.4** (199.6–217.9) | 259.6 (238.7–272.5) | 44.8 | 37.9 (8) | 73.2 | 50.0 / 50.0 | 2.1 | 0.33 / 0.01 | 7054 | 0 |

### Runtime: `inputs-200`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 21.6 | 95.6 | **71.0** (67.9–80.4) | 130.7 (109.2–139.6) | 30.0 | 12.8 (5) | 13.1 | 16.7 / 16.7 | 4.2 | 0.48 / 0.01 | 8058 | 0 |
| @shoelace-style/shoelace | 8.6 | 86.4 | **69.8** (64.6–79.1) | 134.9 (123.6–138.8) | 30.9 | 17.4 (5) | 9.6 | 16.7 / 16.7 | 3.3 | 0.26 / 0.00 | 14870 | 0 |
| @awesome.me/webawesome | 11.6 | 75.0 | **71.5** (65.6–79.1) | 127.3 (114.8–139.2) | 20.5 | 22.5 (5) | 8.2 | 16.7 / 16.7 | 2.9 | 0.29 / 0.00 | 7655 | 0 |
| @material/web | 16.9 | 156.2 | **73.0** (68.9–75.5) | 236.9 (207.7–246.8) | 48.2 | 51.5 (5) | 18.7 | 16.7 / 16.7 | 4.4 | 0.33 / 0.01 | 30167 | 0 |
| @fluentui/web-components | 21.3 | 54.7 | **71.1** (65.4–82.8) | 92.2 (68.8–113.9) | 37.1 | 13.0 (5) | 11.4 | 16.7 / 16.7 | 2.5 | 0.36 / 0.01 | 5483 | 0 |

### Runtime: `dialog-churn`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui | 18.4 | 19.4 | **654.0** (648.6–664.1) | 219.9 (205.1–229.3) | 16.6 | 15.2 (62) | 90.9 | 16.8 / 16.8 | 2.8 | 0.81 / 0.21 | 197 | 0 |
| @shoelace-style/shoelace | 7.5 | 11.1 | **660.7** (656.2–663.8) | 91.3 (61.9–94.9) | 11.1 | 9.9 (41) | 25.6 | 16.8 / 16.8 | 1.7 | 0.30 / 0.20 | 172 | 0 |
| @awesome.me/webawesome | 13.2 | 14.7 | **1325.8** (1316.8–1329.8) | 174.7 (147.6–182.7) | 10.7 | 15.2 (61) | 81.9 | 16.8 / 16.8 | 2.1 | 0.51 / 0.02 | 211 | 0 |
| @material/web | 14.9 | 7.6 | **661.5** (655.6–663.2) | 78.2 (72.8–81.0) | 4.2 | 14.7 (100) | 16.1 | 16.7 / 16.8 | 1.4 | 0.19 / 0.01 | 386 | 0 |
| @fluentui/web-components | 20.0 | 10.8 | **662.4** (655.8–664.1) | 50.9 (40.2–52.5) | 10.4 | 8.1 (42) | 15.3 | 16.8 / 16.8 | 1.3 | 0.19 / 0.01 | 90 | 0 |

## 2. Charts & Sparklines (10k Bar, 50k Line Stream, 500 Sparklines)

### Bundle Size (KiB — minified ESM, gzip-9 / brotli-11)

| Entry | Scope | JS Raw | JS gz / br | CSS gz / br | Total gz / br | First load gz / br | Amortized / comp (gz) | Modules |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| lr-lite-chart (zero-peer SVG line/bar/pie + zoom + overview) | `chart-lite` | 437.0 KiB | 137.1 / 114.3 | 0 | **137.1 / 114.3** | 108.8 / 95.9 | — | 176 |
| lr-chart (wrapper only, chart.js external) | `chart-wrapper-only` | 415.1 KiB | 124.5 / 105.4 | 0 | **124.5 / 105.4** | 107.9 / 96.4 | — | 168 |
| lr-chart + chart.js (standalone bundled) | `chart-full` | 629.9 KiB | 198.6 / 167.4 | 0 | **198.6 / 167.4** | 107.9 / 96.3 | — | 174 |
| lr-sparkline (zero-peer SVG) | `sparkline` | 133.7 KiB | 39.1 / 33.8 | 0 | **39.1 / 33.8** | 34.8 / 31.0 | — | 75 |
| uPlot (Canvas 2D + uPlot.min.css) | `chart-full` | 50.8 KiB | 22.6 / 20.4 | 0.7 / 0.5 | **23.3 / 20.9** | 23.3 / 20.9 | — | 2 |
| Chart.js (tree-shaken line+bar+scales+tooltip+legend) | `chart-treeshaken` | 188.0 KiB | 65.6 / 56.9 | 0 | **65.6 / 56.9** | 65.6 / 56.9 | — | 4 |
| Chart.js (chart.js/auto) | `chart-full` | 213.3 KiB | 73.2 / 63.2 | 0 | **73.2 / 63.2** | 73.2 / 63.2 | — | 5 |
| ECharts (echarts/core + BarChart + LineChart + Grid + Tooltip + Legend + Canvas) | `chart-treeshaken` | 542.3 KiB | 185.2 / 156.8 | 0 | **185.2 / 156.8** | 185.2 / 156.8 | — | 587 |
| ECharts (full bundle) | `chart-full` | 1114.0 KiB | 374.1 / 304.1 | 0 | **374.1 / 304.1** | 374.1 / 304.1 | — | 594 |

### Runtime: `bar-10k`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui (lr-lite-chart) | 30.2 | 78.7 | **110.1** (99.2–114.4) | 128.6 (111.0–131.3) | 14.0 | 13.2 (15) | 2.4 | 16.7 / 16.7 | 3.8 | 1.27 / 0.10 | 2013 | 0 |
| @aceshooting/lyra-ui (lr-chart) | 49.1 | 160.3 | **184.9** (172.6–212.1) | 311.4 (294.9–326.8) | 92.9 | 11.0 (17) | 2.3 | 50.0 / 50.0 | 13.3 | 2.18 / 0.19 | 1817 | 0 |
| uplot | 24.8 | 36.7 | **107.6** (98.8–112.6) | 83.3 (53.9–90.9) | 0.3 | 2.4 (8) | 0.9 | 16.7 / 16.7 | 2.4 | 0.40 / 0.03 | 64 | 0 |
| chart.js | 20.5 | 231.7 | **1268.8** (1202.2–1281.2) | 1508.7 (1458.8–1535.0) | 345.1 | 0.6 (13) | 0.6 | 249.9 / 249.9 | 53.3 | 1.15 / 0.01 | 25 | 0 |
| echarts | 50.7 | 81.1 | **108.6** (103.5–116.4) | 156.4 (127.1–161.0) | 28.2 | 0.2 (8) | 0.4 | 16.7 / 16.7 | 6.5 | 1.45 / 0.20 | 29 | 0 |

### Runtime: `line-50k-stream`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui (lr-lite-chart) | 30.2 | 72.3 | **557.2** (553.4–564.8) | 204.6 (168.7–211.8) | 54.8 | 13.2 (13) | 3.0 | 16.7 / 16.8 | 6.6 | 1.27 / 0.40 | 1953 | 0 |
| @aceshooting/lyra-ui (lr-chart prepared) | 51.2 | 111.7 | **563.2** (562.0–563.7) | 594.7 (566.9–619.5) | 37.3 | 7.9 (17) | 2.0 | 16.8 / 16.8 | 18.2 | 2.38 / 0.17 | 1807 | 0 |
| uplot | 25.2 | 29.2 | **557.2** (551.0–560.2) | 333.0 (271.0–362.4) | 0.7 | 2.7 (9) | 0.9 | 16.7 / 16.8 | 4.4 | 0.47 / 0.20 | 64 | 1 |
| chart.js | 21.6 | 81.5 | **732.6** (718.1–771.8) | 833.8 (819.2–876.6) | 33.6 | 0.4 (14) | 0.5 | 33.4 / 50.0 | 41.5 | 1.13 / 0.01 | 25 | 0 |
| echarts | 46.1 | 67.0 | **560.8** (552.8–568.2) | 365.1 (350.2–386.1) | 5.1 | 0.3 (9) | 0.4 | 16.8 / 16.8 | 21.6 | 2.04 / 0.00 | 27 | 0 |

### Runtime: `sparkline-500`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui (lr-sparkline) | 10.9 | 155.6 | **198.1** (188.7–203.2) | 359.5 (353.1–381.8) | 16.3 | 27.0 (5) | 26.7 | 66.7 / 66.7 | 23.1 | 0.67 / 0.03 | 5539 | 0 |
| uplot | 24.9 | 138.7 | **653.1** (564.4–988.1) | 319.6 (289.0–607.2) | 0.2 | 3.9 (1) | 5.1 | 333.3 / 333.3 | 12.3 | 0.80 / 0.13 | 3026 | 0 |
| chart.js | 19.3 | 724.1 | **1492.2** (1410.5–1529.5) | 2228.5 (2125.3–2249.2) | 0.8 | 1.4 (1) | 10.2 | 566.6 / 566.6 | 99.4 | 1.18 / 0.03 | 1024 | 0 |
| echarts | 53.9 | 485.5 | **1291.3** (1219.2–1303.8) | 1768.2 (1679.8–1795.2) | 7.4 | 1.8 (1) | 3.5 | 466.7 / 466.7 | 79.8 | 1.76 / 0.06 | 1524 | 0 |

## 3. Data Grids & Tables (10k×20 & 50k×20 Virtual Scroll + Sort + Filter)

### Bundle Size (KiB — minified ESM, gzip-9 / brotli-11)

| Entry | Scope | JS Raw | JS gz / br | CSS gz / br | Total gz / br | First load gz / br | Amortized / comp (gz) | Modules |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| lr-data-grid (virtualized 2D grid + sort/filter/search/edit/pin/group/export) | `grid-full` | 790.3 KiB | 221.0 / 181.1 | 0 | **221.0 / 181.1** | 103.5 / 91.8 | — | 273 |
| lr-table (sortable/filterable/paginated table) | `table` | 453.7 KiB | 124.4 / 103.9 | 0 | **124.4 / 103.9** | 85.0 / 75.4 | — | 185 |
| TanStack Table v9 (sort+colFilter+globalFilter) + TanStack Virtual v3 | `grid-headless` | 89.2 KiB | 26.7 / 24.3 | 0 | **26.7 / 24.3** | 26.7 / 24.3 | — | 93 |
| RevoGrid standalone custom element | `grid-full` | 346.6 KiB | 99.7 / 84.4 | 0 | **99.7 / 84.4** | 99.7 / 84.4 | — | 31 |
| AG Grid v37 (ClientSideRowModel + ColumnApi + ScrollApi + Filters + themeQuartz) | `grid-modular` | 975.8 KiB | 277.0 / 225.4 | 0 | **277.0 / 225.4** | 277.0 / 225.4 | — | 3 |
| AG Grid v37 (AllCommunityModule + themeQuartz) | `grid-full` | 1288.5 KiB | 363.7 / 293.4 | 0 | **363.7 / 293.4** | 363.7 / 293.4 | — | 3 |

### Runtime: `grid-10k-x20`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui (lr-data-grid) | 45.5 | 63.5 | **548.9** (509.1–560.2) | 336.4 (266.1–349.9) | 33.9 | 55.9 (49) | 54.9 | 33.4 / 50.0 | 8.9 | 0.92 / 0.34 | 1363 | 0 |
| @aceshooting/lyra-ui (lr-table) | 31.4 | 101.9 | **734.9** (725.3–755.6) | 637.5 (605.9–669.7) | 9.5 | 142.3 (12) | 96.3 | 66.6 / 66.7 | 18.5 | 1.25 / 0.04 | 99830 | 0 |
| @tanstack/table-core + virtual-core | 13.3 | 44.2 | **511.7** (503.7–528.0) | 406.1 (376.8–428.4) | 70.0 | 98.1 (39) | 51.1 | 33.3 / 33.4 | 7.5 | 0.52 / 0.22 | 32322 | 0 |
| @revolist/revogrid | 38.1 | 94.5 | **576.8** (567.8–587.9) | 301.5 (180.8–319.6) | 52.0 | 32.1 (31) | 12.2 | 16.7 / 16.8 | 8.5 | 1.29 / 0.12 | 860 | 0 |
| ag-grid-community | 60.9 | 105.8 | **588.0** (547.0–617.7) | 573.5 (550.1–596.8) | 181.4 | 45.4 (68) | 72.0 | 33.4 / 33.4 | 28.5 | 2.21 / 0.04 | 18718 | 0 |

### Runtime: `grid-50k-x20`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui (lr-data-grid) | 47.0 | 56.6 | **547.6** (530.9–562.4) | 410.6 (383.0–426.6) | 29.5 | 55.5 (49) | 55.1 | 33.4 / 49.9 | 31.2 | 1.12 / 0.14 | 1386 | 0 |
| @tanstack/table-core + virtual-core | 14.5 | 35.9 | **583.2** (547.4–613.1) | 521.8 (469.4–548.6) | 71.7 | 92.1 (39) | 46.6 | 50.0 / 66.6 | 30.0 | 0.72 / 0.03 | 32281 | 0 |
| @revolist/revogrid | 34.4 | 101.5 | **596.0** (590.2–597.2) | 342.4 (307.2–366.5) | 41.0 | 25.8 (32) | 12.3 | 16.8 / 33.3 | 25.6 | 1.30 / 0.11 | 1286 | 0 |
| ag-grid-community | 56.6 | 91.4 | **708.8** (661.0–746.6) | 730.9 (691.2–758.2) | 168.7 | 45.1 (68) | 71.6 | 66.7 / 66.7 | 61.0 | 2.21 / 0.04 | 20926 | 0 |

## 4. Virtual Lists (100k Rows Mount + Rapid Scroll + Source Swap)

### Bundle Size (KiB — minified ESM, gzip-9 / brotli-11)

| Entry | Scope | JS Raw | JS gz / br | CSS gz / br | Total gz / br | First load gz / br | Amortized / comp (gz) | Modules |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| lr-virtual-list (Shadow/Light DOM + ResizeObserver + sticky groups + gallery) | `virtual-list` | 182.0 KiB | 51.8 / 45.1 | 0 | **51.8 / 45.1** | 47.6 / 42.1 | — | 90 |
| <lit-virtualizer> custom element | `virtual-list` | 50.8 KiB | 15.2 / 13.7 | 0 | **15.2 / 13.7** | 12.2 / 11.0 | — | 26 |
| lit-virtualizer virtualize() directive + Lit | `virtual-list-directive` | 48.9 KiB | 14.7 / 13.2 | 0 | **14.7 / 13.2** | 11.6 / 10.5 | — | 21 |
| @tanstack/virtual-core (headless vanilla Virtualizer) | `virtual-list-headless` | 43.3 KiB | 12.3 / 11.2 | 0 | **12.3 / 11.2** | 12.3 / 11.2 | — | 6 |

### Runtime: `virtual-100k`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui (lr-virtual-list) | 13.6 | 24.6 | **575.8** (565.9–581.9) | 140.5 (126.0–148.3) | 9.7 | 22.4 (37) | 26.9 | 16.7 / 16.8 | 2.4 | 0.55 / 0.21 | 1919 | 0 |
| @lit-labs/virtualizer | 12.3 | 17.4 | **664.2** (635.7–693.7) | 486.9 (465.6–529.1) | 96.2 | 43.9 (68) | 19.5 | 33.4 / 50.0 | 67.5 | 0.56 / 0.01 | 39577 | 0 |
| @tanstack/virtual-core | 12.2 | 18.8 | **575.0** (566.2–580.0) | 132.6 (74.1–138.0) | 27.0 | 35.2 (68) | 16.3 | 16.7 / 16.8 | 1.9 | 0.32 / 0.00 | 1478 | 0 |

## 5. Large Graphs (10k Nodes / 20k Edges Render + Pan/Zoom + Hover)

### Bundle Size (KiB — minified ESM, gzip-9 / brotli-11)

| Entry | Scope | JS Raw | JS gz / br | CSS gz / br | Total gz / br | First load gz / br | Amortized / comp (gz) | Modules |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| lr-graph (component only, d3-* & lyra-3d external) | `graph-wrapper-only` | 600.4 KiB | 172.9 / 142.7 | 0 | **172.9 / 142.7** | 72.2 / 64.5 | — | 218 |
| lr-graph 2D + d3-force/drag/zoom/selection (bundled) | `graph-2d-full` | 670.0 KiB | 197.0 / 162.9 | 0 | **197.0 / 162.9** | 97.4 / 86.9 | — | 229 |
| lr-graph 2D preset + d3-zoom/selection (bundled, no d3-force) | `graph-2d-preset` | 653.6 KiB | 191.2 / 158.2 | 0 | **191.2 / 158.2** | 90.8 / 81.0 | — | 226 |
| lr-graph + @aceshooting/lyra-3d/graph-gl2 (raw WebGL2, zero Three.js) | `graph-webgl` | 662.2 KiB | 192.8 / 159.1 | 0 | **192.8 / 159.1** | 92.0 / 82.1 | — | 229 |
| lr-graph + @aceshooting/lyra-3d/graph (Three.js WebGL engine bundled) | `graph-3d-webgl` | 1334.2 KiB | 374.2 / 306.8 | 0 | **374.2 / 306.8** | 254.3 / 217.5 | — | 261 |
| Sigma v4 (WebGL2) + Graphology | `graph-webgl` | 446.0 KiB | 113.2 / 92.0 | 0 | **113.2 / 92.0** | 113.2 / 92.0 | — | 18 |
| Cytoscape v3 (Canvas 2D) | `graph-canvas` | 441.5 KiB | 141.1 / 118.9 | 0 | **141.1 / 118.9** | 141.1 / 118.9 | — | 2 |

### Runtime: `graph-10k-20k`

| Library | Import ms | Mount ms | Stress ms (min–max) | CPU ms (min–max) | Script ms | Layout ms (cnt) | Style ms | p95 / p99 frm | Peak Heap MB | C1 / C2 Retain MB | Peak Nodes | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| @aceshooting/lyra-ui (lr-graph WebGL2 graph-gl2) | 62.6 | 158.8 | **491.9** (486.5–495.3) | 229.6 (191.8–458.4) | 66.5 | 2.7 (9) | 1.1 | 16.7 / 16.8 | 6.8 | 1.41 / 0.11 | 246 | 0 |
| @aceshooting/lyra-ui (lr-graph 2D preset canvas) | 64.9 | 190.8 | **588.3** (500.2–627.3) | 478.3 (439.6–534.7) | 311.9 | 3.7 (2) | 1.6 | 33.4 / 33.4 | 30.5 | 1.80 / 0.13 | 1557 | 0 |
| sigma + graphology | 32.5 | 367.5 | **491.7** (482.4–497.2) | 426.4 (405.9–565.7) | 33.6 | 0.1 (2) | 0.3 | 16.7 / 16.8 | 39.8 | 1.28 / 0.09 | 33 | 0 |
| cytoscape | 46.5 | 1663.6 | **1220.4** (1192.7–1297.2) | 2860.9 (2685.5–2951.0) | 1695.2 | 0.1 (2) | 0.3 | 100.0 / 100.0 | 195.7 | 1.32 / 0.08 | 34 | 0 |
