import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  COMP_DIR,
  LYRA_UI_DIR,
  NODE_BUILTINS,
  compressSizes,
  createWorkspaceResolverPlugin,
  kb,
  loadEsbuild,
  readInstalledVersions,
  sumSizes,
  zeroSizes,
} from './lib/resolve.mjs';

const esbuild = loadEsbuild();

async function measureCssFiles(cssPaths) {
  if (!cssPaths || cssPaths.length === 0) return zeroSizes();
  // Bundle & minify CSS with esbuild so @import url(...) chains (e.g. webawesome.css) are expanded identically!
  const contents = cssPaths.map(p => `@import ${JSON.stringify(p)};`).join('\n');
  const res = await esbuild.build({
    stdin: {
      contents,
      resolveDir: COMP_DIR,
      loader: 'css',
      sourcefile: 'bundle-styles.css',
    },
    bundle: true,
    minify: true,
    write: false,
    loader: {
      '.woff': 'dataurl',
      '.woff2': 'dataurl',
      '.ttf': 'dataurl',
      '.svg': 'dataurl',
      '.png': 'dataurl',
    },
    logLevel: 'silent',
  });
  return compressSizes(res.outputFiles[0].contents);
}

/** Gzip/brotli of the entry chunk plus every chunk it imports statically: what loads before any lazy part. */
async function measureInitialJs(options) {
  const res = await esbuild.build({ ...options, splitting: true, outdir: path.join(COMP_DIR, '.initial') });
  const outputs = res.metafile.outputs;
  const contents = new Map(res.outputFiles.map(file => [path.resolve(file.path), file.contents]));
  const entry = Object.keys(outputs).find(key => outputs[key].entryPoint?.endsWith(options.stdin.sourcefile));
  if (!entry) throw new Error(`No initial chunk found for ${options.stdin.sourcefile}`);
  const initial = new Set([entry]);
  // A Set visits entries added while it is iterated, so this walks the whole static import graph.
  for (const key of initial) {
    for (const { path: imported, kind } of outputs[key].imports) {
      if (kind === 'import-statement' && outputs[imported]) initial.add(imported);
    }
  }
  let total = zeroSizes();
  for (const key of initial) total = sumSizes(total, compressSizes(contents.get(path.resolve(key))));
  return total;
}

async function measureJsEntry(spec) {
  const externals = [...NODE_BUILTINS, ...(spec.external ?? [])];
  const options = {
    stdin: {
      contents: spec.code,
      resolveDir: COMP_DIR,
      loader: 'js',
      sourcefile: `${spec.id.replace(/[^a-z0-9_-]/gi, '_')}.js`,
    },
    bundle: true,
    format: 'esm',
    platform: 'browser',
    target: 'es2022',
    minify: true,
    treeShaking: true,
    write: false,
    metafile: true,
    conditions: ['module', 'browser', 'production'],
    define: { 'process.env.NODE_ENV': '"production"' },
    external: externals,
    plugins: [createWorkspaceResolverPlugin(externals)],
    logLevel: 'silent',
  };
  const [res, initialJs] = await Promise.all([esbuild.build(options), measureInitialJs(options)]);

  const codeBuf = res.outputFiles[0].contents;
  const js = compressSizes(codeBuf);
  const css = await measureCssFiles(spec.cssFiles ?? []);
  const total = sumSizes(js, css);
  const initial = sumSizes(initialJs, css);

  const outputs = Object.values(res.metafile.outputs);
  const outInputs = outputs[0]?.inputs ?? {};
  const moduleCount = Object.keys(res.metafile.inputs).length;

  const topContributors = Object.entries(outInputs)
    .map(([mod, info]) => ({
      module: mod.replace(/.*node_modules\/(?:\.pnpm\/[^/]+\/node_modules\/)?/, 'node_modules/').replace(/.*packages\/lyra-ui\//, 'lyra-ui/'),
      bytes: info.bytesInOutput ?? 0,
    }))
    .filter(x => x.bytes > 0)
    .sort((a, b) => b.bytes - a.bytes)
    .slice(0, 6);

  return {
    id: spec.id,
    category: spec.category,
    library: spec.library,
    scope: spec.scope,
    label: spec.label,
    componentCount: spec.componentCount ?? 1,
    notes: spec.notes ?? '',
    js,
    css,
    total,
    initial,
    amortizedPerComponent:
      (spec.componentCount ?? 1) > 1
        ? {
            jsRawBytes: Math.round(js.rawBytes / spec.componentCount),
            jsGzipBytes: Math.round(js.gzipBytes / spec.componentCount),
            jsBrotliBytes: Math.round(js.brotliBytes / spec.componentCount),
            totalGzipBytes: Math.round(total.gzipBytes / spec.componentCount),
            totalBrotliBytes: Math.round(total.brotliBytes / spec.componentCount),
          }
        : null,
    moduleCount,
    topContributors,
  };
}

const LYRA_THEME_CSS = path.join(LYRA_UI_DIR, 'dist/theme.css');
const LYRA_THEME_CORE_CSS = path.join(LYRA_UI_DIR, 'dist/theme-core.css');
const SL_LIGHT_CSS = path.join(COMP_DIR, 'node_modules/@shoelace-style/shoelace/dist/themes/light.css');
const WA_THEME_DEFAULT_CSS = path.join(COMP_DIR, 'node_modules/@awesome.me/webawesome/dist/styles/themes/default.css');
const WA_FULL_CSS = path.join(COMP_DIR, 'node_modules/@awesome.me/webawesome/dist/styles/webawesome.css');
const UPLOT_CSS = path.join(COMP_DIR, 'node_modules/uplot/dist/uPlot.min.css');

const BUNDLE_SPECS = [
  /* ===================== CATEGORY 1: CORE UI PRIMITIVES ===================== */
  // Single: Button
  {
    id: 'core/button/lyra-ui',
    category: 'core-ui',
    library: '@aceshooting/lyra-ui',
    scope: 'single-button',
    label: 'lr-button (JS only)',
    code: `import '@aceshooting/lyra-ui/components/lr-button.js';`,
  },
  {
    id: 'core/button/lyra-ui+theme-core',
    category: 'core-ui',
    library: '@aceshooting/lyra-ui',
    scope: 'single-button-themed',
    label: 'lr-button + theme-core.css',
    code: `import '@aceshooting/lyra-ui/components/lr-button.js';`,
    cssFiles: [LYRA_THEME_CORE_CSS],
  },
  {
    id: 'core/button/lyra-ui+theme',
    category: 'core-ui',
    library: '@aceshooting/lyra-ui',
    scope: 'single-button-themed-full',
    label: 'lr-button + theme.css (full looks)',
    code: `import '@aceshooting/lyra-ui/components/lr-button.js';`,
    cssFiles: [LYRA_THEME_CSS],
  },
  {
    id: 'core/button/shoelace',
    category: 'core-ui',
    library: '@shoelace-style/shoelace',
    scope: 'single-button',
    label: 'sl-button + light.css',
    code: `import '@shoelace-style/shoelace/dist/components/button/button.js';`,
    cssFiles: [SL_LIGHT_CSS],
  },
  {
    id: 'core/button/webawesome',
    category: 'core-ui',
    library: '@awesome.me/webawesome',
    scope: 'single-button',
    label: 'wa-button + themes/default.css',
    code: `import '@awesome.me/webawesome/dist/components/button/button.js';`,
    cssFiles: [WA_THEME_DEFAULT_CSS],
  },
  {
    id: 'core/button/material',
    category: 'core-ui',
    library: '@material/web',
    scope: 'single-button',
    label: 'md-filled-button (self-contained shadow CSS)',
    code: `import '@material/web/button/filled-button.js';`,
  },
  {
    id: 'core/button/fluent',
    category: 'core-ui',
    library: '@fluentui/web-components',
    scope: 'single-button',
    label: 'fluent-button (FAST + setTheme)',
    code: `import '@fluentui/web-components/button/define.js';`,
  },

  // Single: Input
  {
    id: 'core/input/lyra-ui',
    category: 'core-ui',
    library: '@aceshooting/lyra-ui',
    scope: 'single-input',
    label: 'lr-input (JS only)',
    code: `import '@aceshooting/lyra-ui/components/lr-input.js';`,
  },
  {
    id: 'core/input/shoelace',
    category: 'core-ui',
    library: '@shoelace-style/shoelace',
    scope: 'single-input',
    label: 'sl-input + light.css',
    code: `import '@shoelace-style/shoelace/dist/components/input/input.js';`,
    cssFiles: [SL_LIGHT_CSS],
  },
  {
    id: 'core/input/webawesome',
    category: 'core-ui',
    library: '@awesome.me/webawesome',
    scope: 'single-input',
    label: 'wa-input + themes/default.css',
    code: `import '@awesome.me/webawesome/dist/components/input/input.js';`,
    cssFiles: [WA_THEME_DEFAULT_CSS],
  },
  {
    id: 'core/input/material',
    category: 'core-ui',
    library: '@material/web',
    scope: 'single-input',
    label: 'md-outlined-text-field',
    code: `import '@material/web/textfield/outlined-text-field.js';`,
  },
  {
    id: 'core/input/fluent',
    category: 'core-ui',
    library: '@fluentui/web-components',
    scope: 'single-input',
    label: 'fluent-text-input',
    code: `import '@fluentui/web-components/text-input/define.js';`,
  },

  // Single: Dialog
  {
    id: 'core/dialog/lyra-ui',
    category: 'core-ui',
    library: '@aceshooting/lyra-ui',
    scope: 'single-dialog',
    label: 'lr-dialog (JS only)',
    code: `import '@aceshooting/lyra-ui/components/lr-dialog.js';`,
  },
  {
    id: 'core/dialog/shoelace',
    category: 'core-ui',
    library: '@shoelace-style/shoelace',
    scope: 'single-dialog',
    label: 'sl-dialog + light.css',
    code: `import '@shoelace-style/shoelace/dist/components/dialog/dialog.js';`,
    cssFiles: [SL_LIGHT_CSS],
  },
  {
    id: 'core/dialog/webawesome',
    category: 'core-ui',
    library: '@awesome.me/webawesome',
    scope: 'single-dialog',
    label: 'wa-dialog + themes/default.css',
    code: `import '@awesome.me/webawesome/dist/components/dialog/dialog.js';`,
    cssFiles: [WA_THEME_DEFAULT_CSS],
  },
  {
    id: 'core/dialog/material',
    category: 'core-ui',
    library: '@material/web',
    scope: 'single-dialog',
    label: 'md-dialog',
    code: `import '@material/web/dialog/dialog.js';`,
  },
  {
    id: 'core/dialog/fluent',
    category: 'core-ui',
    library: '@fluentui/web-components',
    scope: 'single-dialog',
    label: 'fluent-dialog',
    code: `import '@fluentui/web-components/dialog/define.js';`,
  },

  // 5-Component Kit (amortized app cost)
  {
    id: 'core/kit5/lyra-ui-theme-core',
    category: 'core-ui',
    library: '@aceshooting/lyra-ui',
    scope: 'kit-5',
    componentCount: 5,
    label: 'Lyra 5-kit (button, input, dialog, checkbox, badge) + theme-core.css',
    code: `
      import '@aceshooting/lyra-ui/components/lr-button.js';
      import '@aceshooting/lyra-ui/components/lr-input.js';
      import '@aceshooting/lyra-ui/components/lr-dialog.js';
      import '@aceshooting/lyra-ui/components/lr-checkbox.js';
      import '@aceshooting/lyra-ui/components/lr-badge.js';
    `,
    cssFiles: [LYRA_THEME_CORE_CSS],
  },
  {
    id: 'core/kit5/lyra-ui-theme-full',
    category: 'core-ui',
    library: '@aceshooting/lyra-ui',
    scope: 'kit-5-full-theme',
    componentCount: 5,
    label: 'Lyra 5-kit + theme.css (full multi-look bundle)',
    code: `
      import '@aceshooting/lyra-ui/components/lr-button.js';
      import '@aceshooting/lyra-ui/components/lr-input.js';
      import '@aceshooting/lyra-ui/components/lr-dialog.js';
      import '@aceshooting/lyra-ui/components/lr-checkbox.js';
      import '@aceshooting/lyra-ui/components/lr-badge.js';
    `,
    cssFiles: [LYRA_THEME_CSS],
  },
  {
    id: 'core/kit5/shoelace',
    category: 'core-ui',
    library: '@shoelace-style/shoelace',
    scope: 'kit-5',
    componentCount: 5,
    label: 'Shoelace 5-kit (button, input, dialog, checkbox, badge) + light.css',
    code: `
      import '@shoelace-style/shoelace/dist/components/button/button.js';
      import '@shoelace-style/shoelace/dist/components/input/input.js';
      import '@shoelace-style/shoelace/dist/components/dialog/dialog.js';
      import '@shoelace-style/shoelace/dist/components/checkbox/checkbox.js';
      import '@shoelace-style/shoelace/dist/components/badge/badge.js';
    `,
    cssFiles: [SL_LIGHT_CSS],
  },
  {
    id: 'core/kit5/webawesome',
    category: 'core-ui',
    library: '@awesome.me/webawesome',
    scope: 'kit-5',
    componentCount: 5,
    label: 'Web Awesome 5-kit (button, input, dialog, checkbox, badge) + themes/default.css',
    code: `
      import '@awesome.me/webawesome/dist/components/button/button.js';
      import '@awesome.me/webawesome/dist/components/input/input.js';
      import '@awesome.me/webawesome/dist/components/dialog/dialog.js';
      import '@awesome.me/webawesome/dist/components/checkbox/checkbox.js';
      import '@awesome.me/webawesome/dist/components/badge/badge.js';
    `,
    cssFiles: [WA_THEME_DEFAULT_CSS],
  },
  {
    id: 'core/kit5/webawesome-full-css',
    category: 'core-ui',
    library: '@awesome.me/webawesome',
    scope: 'kit-5-full-theme',
    componentCount: 5,
    label: 'Web Awesome 5-kit + webawesome.css (native+utilities+theme)',
    code: `
      import '@awesome.me/webawesome/dist/components/button/button.js';
      import '@awesome.me/webawesome/dist/components/input/input.js';
      import '@awesome.me/webawesome/dist/components/dialog/dialog.js';
      import '@awesome.me/webawesome/dist/components/checkbox/checkbox.js';
      import '@awesome.me/webawesome/dist/components/badge/badge.js';
    `,
    cssFiles: [WA_FULL_CSS],
  },
  {
    id: 'core/kit5/material',
    category: 'core-ui',
    library: '@material/web',
    scope: 'kit-5',
    componentCount: 5,
    label: 'Material Web 5-kit (filled-button, outlined-text-field, dialog, checkbox, switch)',
    notes: 'Material Web has no badge element; switch used as equivalent 5th core primitive',
    code: `
      import '@material/web/button/filled-button.js';
      import '@material/web/textfield/outlined-text-field.js';
      import '@material/web/dialog/dialog.js';
      import '@material/web/checkbox/checkbox.js';
      import '@material/web/switch/switch.js';
    `,
  },
  {
    id: 'core/kit5/fluent',
    category: 'core-ui',
    library: '@fluentui/web-components',
    scope: 'kit-5',
    componentCount: 5,
    label: 'Fluent UI 5-kit (button, text-input, dialog, checkbox, badge) + setTheme',
    code: `
      import { setTheme } from '@fluentui/web-components/theme/set-theme.js';
      import { webLightTheme } from '@fluentui/tokens';
      import '@fluentui/web-components/button/define.js';
      import '@fluentui/web-components/text-input/define.js';
      import '@fluentui/web-components/dialog/define.js';
      import '@fluentui/web-components/checkbox/define.js';
      import '@fluentui/web-components/badge/define.js';
      globalThis.__fluentTheme = () => setTheme(webLightTheme);
    `,
  },

  /* ===================== CATEGORY 2: CHARTS & SPARKLINES ===================== */
  {
    id: 'charts/lyra-lite-chart',
    category: 'charts',
    library: '@aceshooting/lyra-ui',
    scope: 'chart-lite',
    label: 'lr-lite-chart (zero-peer SVG line/bar/pie + zoom + overview)',
    code: `import '@aceshooting/lyra-ui/components/lr-lite-chart.js';`,
  },
  {
    id: 'charts/lyra-chart-peerfree',
    category: 'charts',
    library: '@aceshooting/lyra-ui',
    scope: 'chart-wrapper-only',
    label: 'lr-chart (wrapper only, chart.js external)',
    code: `import '@aceshooting/lyra-ui/components/lr-chart.js';`,
    external: ['chart.js', 'chart.js/*', 'chartjs-plugin-zoom', 'chartjs-plugin-annotation', 'chartjs-plugin-datalabels'],
  },
  {
    id: 'charts/lyra-chart-full',
    category: 'charts',
    library: '@aceshooting/lyra-ui',
    scope: 'chart-full',
    label: 'lr-chart + chart.js (standalone bundled)',
    code: `
      import '@aceshooting/lyra-ui/components/lr-chart.js';
      import 'chart.js';
    `,
    external: ['chartjs-plugin-zoom', 'chartjs-plugin-annotation', 'chartjs-plugin-datalabels'],
  },
  {
    id: 'charts/lyra-sparkline',
    category: 'charts',
    library: '@aceshooting/lyra-ui',
    scope: 'sparkline',
    label: 'lr-sparkline (zero-peer SVG)',
    code: `import '@aceshooting/lyra-ui/components/lr-sparkline.js';`,
  },
  {
    id: 'charts/uplot',
    category: 'charts',
    library: 'uplot',
    scope: 'chart-full',
    label: 'uPlot (Canvas 2D + uPlot.min.css)',
    code: `import uPlot from 'uplot'; globalThis.__uPlot = uPlot;`,
    cssFiles: [UPLOT_CSS],
  },
  {
    id: 'charts/chartjs-treeshaken',
    category: 'charts',
    library: 'chart.js',
    scope: 'chart-treeshaken',
    label: 'Chart.js (tree-shaken line+bar+scales+tooltip+legend)',
    code: `
      import { Chart, LineController, BarController, LineElement, BarElement, PointElement, LinearScale, CategoryScale, Tooltip, Legend, Filler } from 'chart.js';
      Chart.register(LineController, BarController, LineElement, BarElement, PointElement, LinearScale, CategoryScale, Tooltip, Legend, Filler);
      globalThis.__Chart = Chart;
    `,
  },
  {
    id: 'charts/chartjs-auto',
    category: 'charts',
    library: 'chart.js',
    scope: 'chart-full',
    label: 'Chart.js (chart.js/auto)',
    code: `import Chart from 'chart.js/auto'; globalThis.__Chart = Chart;`,
  },
  {
    id: 'charts/echarts-treeshaken',
    category: 'charts',
    library: 'echarts',
    scope: 'chart-treeshaken',
    label: 'ECharts (echarts/core + BarChart + LineChart + Grid + Tooltip + Legend + Canvas)',
    code: `
      import * as echarts from 'echarts/core';
      import { BarChart, LineChart } from 'echarts/charts';
      import { GridComponent, TooltipComponent, LegendComponent } from 'echarts/components';
      import { CanvasRenderer } from 'echarts/renderers';
      echarts.use([BarChart, LineChart, GridComponent, TooltipComponent, LegendComponent, CanvasRenderer]);
      globalThis.__echarts = echarts;
    `,
  },
  {
    id: 'charts/echarts-full',
    category: 'charts',
    library: 'echarts',
    scope: 'chart-full',
    label: 'ECharts (full bundle)',
    code: `import * as echarts from 'echarts'; globalThis.__echarts = echarts;`,
  },

  /* ===================== CATEGORY 3: DATA GRIDS & TABLES ===================== */
  {
    id: 'grids/lyra-data-grid',
    category: 'data-grids',
    library: '@aceshooting/lyra-ui',
    scope: 'grid-full',
    label: 'lr-data-grid (virtualized 2D grid + sort/filter/search/edit/pin/group/export)',
    code: `import '@aceshooting/lyra-ui/components/lr-data-grid.js';`,
  },
  {
    id: 'grids/lyra-table',
    category: 'data-grids',
    library: '@aceshooting/lyra-ui',
    scope: 'table',
    label: 'lr-table (sortable/filterable/paginated table)',
    code: `import '@aceshooting/lyra-ui/components/lr-table.js';`,
  },
  {
    id: 'grids/tanstack-table+virtual',
    category: 'data-grids',
    library: '@tanstack/table-core + virtual-core',
    scope: 'grid-headless',
    label: 'TanStack Table v9 (sort+colFilter+globalFilter) + TanStack Virtual v3',
    code: `
      import { constructTable, tableFeatures, rowSortingFeature, columnFilteringFeature, globalFilteringFeature, createSortedRowModel, createFilteredRowModel, sortFns, filterFns } from '@tanstack/table-core';
      import { storeReactivityBindings } from '@tanstack/table-core/store-reactivity-bindings';
      import { Virtualizer, elementScroll, observeElementOffset, observeElementRect } from '@tanstack/virtual-core';
      globalThis.__ts = { constructTable, tableFeatures, rowSortingFeature, columnFilteringFeature, globalFilteringFeature, createSortedRowModel, createFilteredRowModel, sortFns, filterFns, storeReactivityBindings, Virtualizer, elementScroll, observeElementOffset, observeElementRect };
    `,
  },
  {
    id: 'grids/revogrid',
    category: 'data-grids',
    library: '@revolist/revogrid',
    scope: 'grid-full',
    label: 'RevoGrid standalone custom element',
    code: `import { defineCustomElement } from '@revolist/revogrid/standalone/revo-grid.js'; defineCustomElement();`,
  },
  {
    id: 'grids/ag-grid-modular',
    category: 'data-grids',
    library: 'ag-grid-community',
    scope: 'grid-modular',
    label: 'AG Grid v37 (ClientSideRowModel + ColumnApi + ScrollApi + Filters + themeQuartz)',
    code: `
      import { createGrid, ModuleRegistry, ClientSideRowModelModule, ColumnApiModule, ScrollApiModule, TextFilterModule, NumberFilterModule, QuickFilterModule, themeQuartz } from 'ag-grid-community';
      ModuleRegistry.registerModules([ClientSideRowModelModule, ColumnApiModule, ScrollApiModule, TextFilterModule, NumberFilterModule, QuickFilterModule]);
      globalThis.__ag = { createGrid, themeQuartz };
    `,
  },
  {
    id: 'grids/ag-grid-all',
    category: 'data-grids',
    library: 'ag-grid-community',
    scope: 'grid-full',
    label: 'AG Grid v37 (AllCommunityModule + themeQuartz)',
    code: `
      import { createGrid, ModuleRegistry, AllCommunityModule, themeQuartz } from 'ag-grid-community';
      ModuleRegistry.registerModules([AllCommunityModule]);
      globalThis.__ag = { createGrid, themeQuartz };
    `,
  },

  /* ===================== CATEGORY 4: VIRTUAL LISTS ===================== */
  {
    id: 'lists/lyra-virtual-list',
    category: 'virtual-lists',
    library: '@aceshooting/lyra-ui',
    scope: 'virtual-list',
    label: 'lr-virtual-list (Shadow/Light DOM + ResizeObserver + sticky groups + gallery)',
    code: `import '@aceshooting/lyra-ui/components/lr-virtual-list.js';`,
  },
  {
    id: 'lists/lit-virtualizer-element',
    category: 'virtual-lists',
    library: '@lit-labs/virtualizer',
    scope: 'virtual-list',
    label: '<lit-virtualizer> custom element',
    code: `import '@lit-labs/virtualizer';`,
  },
  {
    id: 'lists/lit-virtualizer-directive',
    category: 'virtual-lists',
    library: '@lit-labs/virtualizer',
    scope: 'virtual-list-directive',
    label: 'lit-virtualizer virtualize() directive + Lit',
    code: `import { html, render } from 'lit'; import { virtualize } from '@lit-labs/virtualizer/virtualize.js'; globalThis.__lv = { html, render, virtualize };`,
  },
  {
    id: 'lists/tanstack-virtual',
    category: 'virtual-lists',
    library: '@tanstack/virtual-core',
    scope: 'virtual-list-headless',
    label: '@tanstack/virtual-core (headless vanilla Virtualizer)',
    code: `import { Virtualizer, elementScroll, observeElementOffset, observeElementRect } from '@tanstack/virtual-core'; globalThis.__tv = { Virtualizer, elementScroll, observeElementOffset, observeElementRect };`,
  },

  /* ===================== CATEGORY 5: LARGE GRAPHS ===================== */
  {
    id: 'graphs/lyra-graph-peerfree',
    category: 'graphs',
    library: '@aceshooting/lyra-ui',
    scope: 'graph-wrapper-only',
    label: 'lr-graph (component only, d3-* & lyra-3d external)',
    code: `import '@aceshooting/lyra-ui/components/lr-graph.js';`,
    external: ['d3-force', 'd3-drag', 'd3-zoom', 'd3-selection', '@aceshooting/lyra-3d', '@aceshooting/lyra-3d/*'],
  },
  {
    id: 'graphs/lyra-graph-2d-full',
    category: 'graphs',
    library: '@aceshooting/lyra-ui',
    scope: 'graph-2d-full',
    label: 'lr-graph 2D + d3-force/drag/zoom/selection (bundled)',
    code: `
      import '@aceshooting/lyra-ui/components/lr-graph.js';
      import * as d3Force from 'd3-force';
      import * as d3Drag from 'd3-drag';
      import * as d3Zoom from 'd3-zoom';
      import * as d3Selection from 'd3-selection';
      globalThis.__d3 = { d3Force, d3Drag, d3Zoom, d3Selection };
    `,
    external: ['@aceshooting/lyra-3d', '@aceshooting/lyra-3d/*'],
  },
  {
    id: 'graphs/lyra-graph-2d-preset',
    category: 'graphs',
    library: '@aceshooting/lyra-ui',
    scope: 'graph-2d-preset',
    label: 'lr-graph 2D preset + d3-zoom/selection (bundled, no d3-force)',
    code: `
      import '@aceshooting/lyra-ui/components/lr-graph.js';
      import * as d3Zoom from 'd3-zoom';
      import * as d3Selection from 'd3-selection';
      globalThis.__d3 = { d3Zoom, d3Selection };
    `,
    external: ['d3-force', 'd3-drag', '@aceshooting/lyra-3d', '@aceshooting/lyra-3d/*'],
  },
  {
    id: 'graphs/lyra-graph-gl2',
    category: 'graphs',
    library: '@aceshooting/lyra-ui + lyra-3d/graph-gl2',
    scope: 'graph-webgl',
    label: 'lr-graph + @aceshooting/lyra-3d/graph-gl2 (raw WebGL2, zero Three.js)',
    code: `
      import '@aceshooting/lyra-ui/components/lr-graph.js';
      import * as lyra3dGl2 from '@aceshooting/lyra-3d/graph-gl2';
      globalThis.__lyra3dGl2 = lyra3dGl2;
    `,
    external: ['d3-force', 'd3-drag', 'd3-zoom', 'd3-selection', '@aceshooting/lyra-3d/graph', 'three'],
  },
  {
    id: 'graphs/lyra-graph-3d-webgl',
    category: 'graphs',
    library: '@aceshooting/lyra-ui + lyra-3d',
    scope: 'graph-3d-webgl',
    label: 'lr-graph + @aceshooting/lyra-3d/graph (Three.js WebGL engine bundled)',
    code: `
      import '@aceshooting/lyra-ui/components/lr-graph.js';
      import * as lyra3dGraph from '@aceshooting/lyra-3d/graph';
      globalThis.__lyra3dGraph = lyra3dGraph;
    `,
    external: ['d3-force', 'd3-drag', 'd3-zoom', 'd3-selection'],
  },
  {
    id: 'graphs/sigma+graphology',
    category: 'graphs',
    library: 'sigma + graphology',
    scope: 'graph-webgl',
    label: 'Sigma v4 (WebGL2) + Graphology',
    code: `import Sigma from 'sigma'; import Graph from 'graphology'; globalThis.__sg = { Sigma, Graph };`,
  },
  {
    id: 'graphs/cytoscape',
    category: 'graphs',
    library: 'cytoscape',
    scope: 'graph-canvas',
    label: 'Cytoscape v3 (Canvas 2D)',
    code: `import cytoscape from 'cytoscape'; globalThis.__cy = cytoscape;`,
  },
];

export async function runBundleBenchmarks() {
  const results = [];
  for (const spec of BUNDLE_SPECS) {
    try {
      const r = await measureJsEntry(spec);
      results.push(r);
      const cssStr = r.css.rawBytes > 0 ? ` + CSS ${kb(r.css.gzipBytes)}K gz` : '';
      const amortStr = r.amortizedPerComponent ? ` (~${kb(r.amortizedPerComponent.totalGzipBytes)}K/comp)` : '';
      console.log(
        `  [${r.category.padEnd(13)}] ${r.id.padEnd(36)} JS ${kb(r.js.rawBytes).padStart(7)}K raw / ${kb(r.js.gzipBytes).padStart(6)}K gz / ${kb(r.js.brotliBytes).padStart(6)}K br${cssStr} => Total ${kb(r.total.gzipBytes).padStart(6)}K gz / ${kb(r.total.brotliBytes).padStart(6)}K br${amortStr} (${r.moduleCount} mods)`,
      );
    } catch (err) {
      console.error(`  [ERROR] ${spec.id}: ${err.message}`);
      results.push({
        id: spec.id,
        category: spec.category,
        library: spec.library,
        scope: spec.scope,
        label: spec.label,
        error: String(err?.message ?? err),
      });
    }
  }
  return {
    timestamp: new Date().toISOString(),
    versions: readInstalledVersions(),
    bundles: results,
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  console.log('\n=== Competitor Bundle Size Benchmark (esbuild prod ESM, gzip-9 & brotli-11) ===');
  const out = await runBundleBenchmarks();
  const outPath = path.join(COMP_DIR, 'bundles-results.json');
  fs.writeFileSync(outPath, JSON.stringify(out, null, 2));
  console.log(`\nSaved -> ${outPath}`);
}
