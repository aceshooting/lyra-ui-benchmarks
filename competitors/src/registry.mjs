/**
 * Complete registry of isolated runtime scenarios across all 5 competitor categories.
 * Each scenario's `entryCode` is compiled by esbuild into its own standalone production
 * ESM bundle so cold `import()`, module heap, mount, stress, and GC retention are
 * measured with zero cross-library contamination.
 */

import { COMPONENT_SCENARIOS } from './registry-components.mjs';
import { TABLE_PAGE_SCENARIOS } from './registry-table-page.mjs';

export const RUNTIME_SCENARIOS = [
  ...COMPONENT_SCENARIOS,

  /* =========================================================================
   * CATEGORY 1: CORE UI PRIMITIVES (buttons-500, inputs-200, dialog-churn)
   * ========================================================================= */

  // --- 1A. 500 Buttons Mount + Mutation Stress ---
  {
    id: 'core/buttons-500/lyra-ui',
    category: 'core-ui',
    workload: 'buttons-500',
    library: '@aceshooting/lyra-ui',
    label: 'lr-button × 500',
    cssLinks: ['/assets/lyra-theme.css'],
    reducedMotion: true,
    entryCode: `
      import '@aceshooting/lyra-ui/components/lr-button.js';
      import { makeButtons500Scenario } from './src/cat1-core.js';
      export const scenario = makeButtons500Scenario({
        id: 'core/buttons-500/lyra-ui',
        library: '@aceshooting/lyra-ui',
        label: 'lr-button × 500',
        tag: 'lr-button',
        settle: els => Promise.all(els.map(e => e.updateComplete)),
      });
    `,
  },
  {
    id: 'core/buttons-500/shoelace',
    category: 'core-ui',
    workload: 'buttons-500',
    library: '@shoelace-style/shoelace',
    label: 'sl-button × 500',
    cssLinks: ['/assets/shoelace-light.css'],
    reducedMotion: true,
    entryCode: `
      import '@shoelace-style/shoelace/dist/components/button/button.js';
      import { makeButtons500Scenario } from './src/cat1-core.js';
      export const scenario = makeButtons500Scenario({
        id: 'core/buttons-500/shoelace',
        library: '@shoelace-style/shoelace',
        label: 'sl-button × 500',
        tag: 'sl-button',
        settle: els => Promise.all(els.map(e => e.updateComplete)),
      });
    `,
  },
  {
    id: 'core/buttons-500/webawesome',
    category: 'core-ui',
    workload: 'buttons-500',
    library: '@awesome.me/webawesome',
    label: 'wa-button × 500',
    cssLinks: ['/assets/wa-default.css'],
    reducedMotion: true,
    entryCode: `
      import '@awesome.me/webawesome/dist/components/button/button.js';
      import { makeButtons500Scenario } from './src/cat1-core.js';
      export const scenario = makeButtons500Scenario({
        id: 'core/buttons-500/webawesome',
        library: '@awesome.me/webawesome',
        label: 'wa-button × 500',
        tag: 'wa-button',
        settle: els => Promise.all(els.map(e => e.updateComplete)),
      });
    `,
  },
  {
    id: 'core/buttons-500/material',
    category: 'core-ui',
    workload: 'buttons-500',
    library: '@material/web',
    label: 'md-filled-button × 500',
    cssLinks: [],
    reducedMotion: true,
    entryCode: `
      import '@material/web/button/filled-button.js';
      import { makeButtons500Scenario } from './src/cat1-core.js';
      export const scenario = makeButtons500Scenario({
        id: 'core/buttons-500/material',
        library: '@material/web',
        label: 'md-filled-button × 500',
        tag: 'md-filled-button',
        settle: els => Promise.all(els.map(e => e.updateComplete)),
      });
    `,
  },
  {
    id: 'core/buttons-500/fluent',
    category: 'core-ui',
    workload: 'buttons-500',
    library: '@fluentui/web-components',
    label: 'fluent-button × 500',
    cssLinks: [],
    reducedMotion: true,
    entryCode: `
      import { setTheme } from '@fluentui/web-components/theme/set-theme.js';
      import { webLightTheme } from '@fluentui/tokens';
      import '@fluentui/web-components/button/define.js';
      import { makeButtons500Scenario } from './src/cat1-core.js';
      let themed = false;
      export const scenario = makeButtons500Scenario({
        id: 'core/buttons-500/fluent',
        library: '@fluentui/web-components',
        label: 'fluent-button × 500',
        tag: 'fluent-button',
        setup: () => { if (!themed) { setTheme(webLightTheme); themed = true; } },
      });
    `,
  },

  // --- 1B. 200 Text Inputs Mount + Mutation Stress ---
  {
    id: 'core/inputs-200/lyra-ui',
    category: 'core-ui',
    workload: 'inputs-200',
    library: '@aceshooting/lyra-ui',
    label: 'lr-input × 200',
    cssLinks: ['/assets/lyra-theme.css'],
    reducedMotion: true,
    entryCode: `
      import '@aceshooting/lyra-ui/components/lr-input.js';
      import { makeInputs200Scenario } from './src/cat1-core.js';
      export const scenario = makeInputs200Scenario({
        id: 'core/inputs-200/lyra-ui',
        library: '@aceshooting/lyra-ui',
        label: 'lr-input × 200',
        tag: 'lr-input',
        configure: (el, i) => { el.label = 'Field #' + i; el.value = 'init-' + i; },
        settle: els => Promise.all(els.map(e => e.updateComplete)),
      });
    `,
  },
  {
    id: 'core/inputs-200/shoelace',
    category: 'core-ui',
    workload: 'inputs-200',
    library: '@shoelace-style/shoelace',
    label: 'sl-input × 200',
    cssLinks: ['/assets/shoelace-light.css'],
    reducedMotion: true,
    entryCode: `
      import '@shoelace-style/shoelace/dist/components/input/input.js';
      import { makeInputs200Scenario } from './src/cat1-core.js';
      export const scenario = makeInputs200Scenario({
        id: 'core/inputs-200/shoelace',
        library: '@shoelace-style/shoelace',
        label: 'sl-input × 200',
        tag: 'sl-input',
        configure: (el, i) => { el.label = 'Field #' + i; el.value = 'init-' + i; },
        settle: els => Promise.all(els.map(e => e.updateComplete)),
      });
    `,
  },
  {
    id: 'core/inputs-200/webawesome',
    category: 'core-ui',
    workload: 'inputs-200',
    library: '@awesome.me/webawesome',
    label: 'wa-input × 200',
    cssLinks: ['/assets/wa-default.css'],
    reducedMotion: true,
    entryCode: `
      import '@awesome.me/webawesome/dist/components/input/input.js';
      import { makeInputs200Scenario } from './src/cat1-core.js';
      export const scenario = makeInputs200Scenario({
        id: 'core/inputs-200/webawesome',
        library: '@awesome.me/webawesome',
        label: 'wa-input × 200',
        tag: 'wa-input',
        configure: (el, i) => { el.label = 'Field #' + i; el.value = 'init-' + i; },
        settle: els => Promise.all(els.map(e => e.updateComplete)),
      });
    `,
  },
  {
    id: 'core/inputs-200/material',
    category: 'core-ui',
    workload: 'inputs-200',
    library: '@material/web',
    label: 'md-outlined-text-field × 200',
    cssLinks: [],
    reducedMotion: true,
    entryCode: `
      import '@material/web/textfield/outlined-text-field.js';
      import { makeInputs200Scenario } from './src/cat1-core.js';
      export const scenario = makeInputs200Scenario({
        id: 'core/inputs-200/material',
        library: '@material/web',
        label: 'md-outlined-text-field × 200',
        tag: 'md-outlined-text-field',
        configure: (el, i) => { el.label = 'Field #' + i; el.value = 'init-' + i; },
        settle: els => Promise.all(els.map(e => e.updateComplete)),
      });
    `,
  },
  {
    id: 'core/inputs-200/fluent',
    category: 'core-ui',
    workload: 'inputs-200',
    library: '@fluentui/web-components',
    label: 'fluent-text-input × 200',
    cssLinks: [],
    reducedMotion: true,
    entryCode: `
      import { setTheme } from '@fluentui/web-components/theme/set-theme.js';
      import { webLightTheme } from '@fluentui/tokens';
      import '@fluentui/web-components/text-input/define.js';
      import { makeInputs200Scenario } from './src/cat1-core.js';
      let themed = false;
      export const scenario = makeInputs200Scenario({
        id: 'core/inputs-200/fluent',
        library: '@fluentui/web-components',
        label: 'fluent-text-input × 200',
        tag: 'fluent-text-input',
        setup: () => { if (!themed) { setTheme(webLightTheme); themed = true; } },
        configure: (el, i) => { el.setAttribute('aria-label', 'Field #' + i); el.value = 'init-' + i; },
      });
    `,
  },

  // --- 1C. Dialog 20× Open/Close Churn (prefers-reduced-motion: reduce) ---
  {
    id: 'core/dialog-churn/lyra-ui',
    category: 'core-ui',
    workload: 'dialog-churn',
    library: '@aceshooting/lyra-ui',
    label: 'lr-dialog × 20 open/close cycles',
    cssLinks: ['/assets/lyra-theme.css'],
    reducedMotion: true,
    entryCode: `
      import '@aceshooting/lyra-ui/components/lr-dialog.js';
      import { makeDialogChurnScenario } from './src/cat1-core.js';
      export const scenario = makeDialogChurnScenario({
        id: 'core/dialog-churn/lyra-ui',
        library: '@aceshooting/lyra-ui',
        label: 'lr-dialog × 20 open/close cycles',
        createDialog: () => {
          const dlg = document.createElement('lr-dialog');
          dlg.label = 'Confirm Action';
          dlg.innerHTML = '<p>Benchmark dialog body content for open/close lifecycle testing.</p><button slot="footer" type="button">Done</button>';
          return dlg;
        },
        openDialog: async dlg => { await dlg.show(); },
        closeDialog: async dlg => { await dlg.hide(); },
      });
    `,
  },
  {
    id: 'core/dialog-churn/shoelace',
    category: 'core-ui',
    workload: 'dialog-churn',
    library: '@shoelace-style/shoelace',
    label: 'sl-dialog × 20 open/close cycles',
    cssLinks: ['/assets/shoelace-light.css'],
    reducedMotion: true,
    entryCode: `
      import '@shoelace-style/shoelace/dist/components/dialog/dialog.js';
      import { makeDialogChurnScenario } from './src/cat1-core.js';
      export const scenario = makeDialogChurnScenario({
        id: 'core/dialog-churn/shoelace',
        library: '@shoelace-style/shoelace',
        label: 'sl-dialog × 20 open/close cycles',
        createDialog: () => {
          const dlg = document.createElement('sl-dialog');
          dlg.label = 'Confirm Action';
          dlg.innerHTML = '<p>Benchmark dialog body content for open/close lifecycle testing.</p><button slot="footer" type="button">Done</button>';
          return dlg;
        },
        openDialog: async dlg => { await dlg.show(); },
        closeDialog: async dlg => { await dlg.hide(); },
      });
    `,
  },
  {
    id: 'core/dialog-churn/webawesome',
    category: 'core-ui',
    workload: 'dialog-churn',
    library: '@awesome.me/webawesome',
    label: 'wa-dialog × 20 open/close cycles',
    cssLinks: ['/assets/wa-default.css'],
    reducedMotion: true,
    entryCode: `
      import '@awesome.me/webawesome/dist/components/dialog/dialog.js';
      import { makeDialogChurnScenario, waitEventOrMs } from './src/cat1-core.js';
      export const scenario = makeDialogChurnScenario({
        id: 'core/dialog-churn/webawesome',
        library: '@awesome.me/webawesome',
        label: 'wa-dialog × 20 open/close cycles',
        createDialog: () => {
          const dlg = document.createElement('wa-dialog');
          dlg.label = 'Confirm Action';
          dlg.style.setProperty('--show-duration', '0ms');
          dlg.style.setProperty('--hide-duration', '0ms');
          dlg.innerHTML = '<p>Benchmark dialog body content for open/close lifecycle testing.</p><button slot="footer" type="button">Done</button>';
          return dlg;
        },
        openDialog: async dlg => {
          const p = waitEventOrMs(dlg, 'wa-after-show', 500);
          dlg.open = true;
          await dlg.updateComplete;
          await p;
        },
        closeDialog: async dlg => {
          const p = waitEventOrMs(dlg, 'wa-after-hide', 500);
          dlg.open = false;
          await dlg.updateComplete;
          await p;
        },
      });
    `,
  },
  {
    id: 'core/dialog-churn/material',
    category: 'core-ui',
    workload: 'dialog-churn',
    library: '@material/web',
    label: 'md-dialog × 20 open/close cycles',
    cssLinks: [],
    reducedMotion: true,
    entryCode: `
      import '@material/web/dialog/dialog.js';
      import { makeDialogChurnScenario } from './src/cat1-core.js';
      export const scenario = makeDialogChurnScenario({
        id: 'core/dialog-churn/material',
        library: '@material/web',
        label: 'md-dialog × 20 open/close cycles',
        createDialog: () => {
          const dlg = document.createElement('md-dialog');
          dlg.quick = true;
          dlg.innerHTML = '<div slot="headline">Confirm Action</div><div slot="content">Benchmark dialog body content for open/close lifecycle testing.</div><div slot="actions"><button type="button">Done</button></div>';
          return dlg;
        },
        openDialog: async dlg => { await dlg.show(); },
        closeDialog: async dlg => { await dlg.close(); },
      });
    `,
  },
  {
    id: 'core/dialog-churn/fluent',
    category: 'core-ui',
    workload: 'dialog-churn',
    library: '@fluentui/web-components',
    label: 'fluent-dialog × 20 open/close cycles',
    cssLinks: [],
    reducedMotion: true,
    entryCode: `
      import { setTheme } from '@fluentui/web-components/theme/set-theme.js';
      import { webLightTheme } from '@fluentui/tokens';
      import '@fluentui/web-components/dialog/define.js';
      import { makeDialogChurnScenario } from './src/cat1-core.js';
      let themed = false;
      export const scenario = makeDialogChurnScenario({
        id: 'core/dialog-churn/fluent',
        library: '@fluentui/web-components',
        label: 'fluent-dialog × 20 open/close cycles',
        setup: () => { if (!themed) { setTheme(webLightTheme); themed = true; } },
        createDialog: () => {
          const dlg = document.createElement('fluent-dialog');
          dlg.setAttribute('aria-label', 'Confirm Action');
          dlg.innerHTML = '<div><h3>Confirm Action</h3><p>Benchmark dialog body content for open/close lifecycle testing.</p><button type="button">Done</button></div>';
          return dlg;
        },
        openDialog: async dlg => { dlg.show(); },
        closeDialog: async dlg => { dlg.hide(); },
      });
    `,
  },

  /* =========================================================================
   * CATEGORY 2: CHARTS & SPARKLINES (bar-10k, line-50k-stream, sparkline-500)
   * ========================================================================= */

  // --- 2A. 10k-Point × 2-Series Bar Chart ---
  {
    id: 'charts/bar-10k/lyra-lite-chart',
    category: 'charts',
    workload: 'bar-10k',
    library: '@aceshooting/lyra-ui (lr-lite-chart)',
    label: 'lr-lite-chart 10k × 2 bar',
    cssLinks: ['/assets/lyra-theme.css'],
    entryCode: `
      import '@aceshooting/lyra-ui/components/lr-lite-chart.js';
      import { makeBar10kScenario } from './src/cat2-charts.js';
      export const scenario = makeBar10kScenario({
        id: 'charts/bar-10k/lyra-lite-chart',
        library: '@aceshooting/lyra-ui (lr-lite-chart)',
        label: 'lr-lite-chart 10k × 2 bar',
        async mountChart(wrap, data, ctx) {
          const el = document.createElement('lr-lite-chart');
          el.type = 'bar';
          el.height = '320px';
          el.withLegend = true;
          el.labels = data.labels;
          el.datasets = [
            { label: 'S1', data: data.series[0] },
            { label: 'S2', data: data.series[1] },
          ];
          wrap.appendChild(el);
          await el.updateComplete;
          ctx.mountMeta = {
            hasCanvas: Boolean(el.shadowRoot?.querySelector('canvas')),
            svgMarks: el.shadowRoot?.querySelectorAll('svg rect').length ?? 0,
          };
          return el;
        },
        async updateChart(el, data) {
          el.datasets = [
            { label: 'S1', data: data.series[0] },
            { label: 'S2', data: data.series[1] },
          ];
          await el.updateComplete;
        },
        async resizeChart(el) { await el.updateComplete; },
      });
    `,
  },
  {
    id: 'charts/bar-10k/lyra-chart',
    category: 'charts',
    workload: 'bar-10k',
    library: '@aceshooting/lyra-ui (lr-chart)',
    label: 'lr-chart 10k × 2 bar (auto-downsampled to maxRecords=1000)',
    cssLinks: ['/assets/lyra-theme.css'],
    entryCode: `
      import '@aceshooting/lyra-ui/components/lr-chart.js';
      import 'chart.js';
      import { makeBar10kScenario } from './src/cat2-charts.js';
      import { pauseMs } from './src/data.js';
      export const scenario = makeBar10kScenario({
        id: 'charts/bar-10k/lyra-chart',
        library: '@aceshooting/lyra-ui (lr-chart)',
        label: 'lr-chart 10k × 2 bar',
        async mountChart(wrap, data, ctx) {
          const el = document.createElement('lr-chart');
          el.type = 'bar';
          el.withoutAnimation = true;
          el.height = '320px';
          el.labels = data.labels;
          el.datasets = [
            { label: 'S1', data: Array.from(data.series[0]) },
            { label: 'S2', data: Array.from(data.series[1]) },
          ];
          wrap.appendChild(el);
          await el.updateComplete;
          await pauseMs(40);
          ctx.mountMeta = { hasCanvas: Boolean(el.shadowRoot?.querySelector('canvas')), maxRecords: el.maxRecords };
          return el;
        },
        async updateChart(el, data) {
          el.datasets = [
            { label: 'S1', data: Array.from(data.series[0]) },
            { label: 'S2', data: Array.from(data.series[1]) },
          ];
          await el.updateComplete;
        },
        async resizeChart(el) { await el.updateComplete; },
      });
    `,
  },
  {
    id: 'charts/bar-10k/uplot',
    category: 'charts',
    workload: 'bar-10k',
    library: 'uplot',
    label: 'uPlot 10k × 2 bar',
    cssLinks: ['/assets/uplot.min.css'],
    entryCode: `
      import uPlot from 'uplot';
      import { makeBar10kScenario } from './src/cat2-charts.js';
      export const scenario = makeBar10kScenario({
        id: 'charts/bar-10k/uplot',
        library: 'uplot',
        label: 'uPlot 10k × 2 bar',
        async mountChart(wrap, data) {
          const bars = uPlot.paths.bars({ size: [0.6, 100] });
          const opts = {
            width: 1100,
            height: 290,
            scales: { x: { time: false } },
            series: [
              {},
              { label: 'S1', stroke: '#2563eb', fill: 'rgba(37,99,235,0.5)', paths: bars, points: { show: false } },
              { label: 'S2', stroke: '#db2777', fill: 'rgba(219,39,119,0.5)', paths: bars, points: { show: false } },
            ],
          };
          return new uPlot(opts, [data.xs, data.series[0], data.series[1]], wrap);
        },
        async updateChart(u, data) { u.setData([data.xs, data.series[0], data.series[1]]); },
        async resizeChart(u, _w, width, height) { u.setSize({ width, height: height - 30 }); },
        destroyChart(u) { u.destroy(); },
      });
    `,
  },
  {
    id: 'charts/bar-10k/chartjs',
    category: 'charts',
    workload: 'bar-10k',
    library: 'chart.js',
    label: 'Chart.js 10k × 2 bar',
    cssLinks: [],
    entryCode: `
      import { Chart, BarController, BarElement, LinearScale, CategoryScale, Tooltip, Legend } from 'chart.js';
      import { makeBar10kScenario } from './src/cat2-charts.js';
      Chart.register(BarController, BarElement, LinearScale, CategoryScale, Tooltip, Legend);
      export const scenario = makeBar10kScenario({
        id: 'charts/bar-10k/chartjs',
        library: 'chart.js',
        label: 'Chart.js 10k × 2 bar',
        async mountChart(wrap, data) {
          const canvas = document.createElement('canvas');
          wrap.appendChild(canvas);
          return new Chart(canvas, {
            type: 'bar',
            data: {
              labels: data.labels,
              datasets: [
                { label: 'S1', data: Array.from(data.series[0]), backgroundColor: '#2563eb' },
                { label: 'S2', data: Array.from(data.series[1]), backgroundColor: '#db2777' },
              ],
            },
            options: { animation: false, responsive: true, maintainAspectRatio: false },
          });
        },
        async updateChart(ch, data) {
          ch.data.datasets[0].data = Array.from(data.series[0]);
          ch.update('none');
        },
        async resizeChart(ch) { ch.resize(); },
        destroyChart(ch) { ch.destroy(); },
      });
    `,
  },
  {
    id: 'charts/bar-10k/echarts',
    category: 'charts',
    workload: 'bar-10k',
    library: 'echarts',
    label: 'ECharts 10k × 2 bar (large:true)',
    cssLinks: [],
    entryCode: `
      import * as echarts from 'echarts/core';
      import { BarChart } from 'echarts/charts';
      import { GridComponent, TooltipComponent, LegendComponent } from 'echarts/components';
      import { CanvasRenderer } from 'echarts/renderers';
      import { makeBar10kScenario } from './src/cat2-charts.js';
      echarts.use([BarChart, GridComponent, TooltipComponent, LegendComponent, CanvasRenderer]);
      export const scenario = makeBar10kScenario({
        id: 'charts/bar-10k/echarts',
        library: 'echarts',
        label: 'ECharts 10k × 2 bar',
        async mountChart(wrap, data) {
          const chart = echarts.init(wrap, null, { renderer: 'canvas', width: 1100, height: 320 });
          chart.setOption({
            animation: false,
            legend: { show: true },
            xAxis: { type: 'category', data: data.labels },
            yAxis: { type: 'value' },
            series: [
              { name: 'S1', type: 'bar', large: true, data: data.series[0] },
              { name: 'S2', type: 'bar', large: true, data: data.series[1] },
            ],
          });
          return chart;
        },
        async updateChart(ch, data) {
          ch.setOption({ series: [{ data: data.series[0] }, { data: data.series[1] }] });
        },
        async resizeChart(ch, _w, width, height) { ch.resize({ width, height }); },
        destroyChart(ch) { ch.dispose(); },
      });
    `,
  },

  // --- 2B. 50k-Point × 2-Series Line Chart + 60-Frame Live Stream ---
  {
    id: 'charts/line-50k-stream/lyra-lite-chart',
    category: 'charts',
    workload: 'line-50k-stream',
    library: '@aceshooting/lyra-ui (lr-lite-chart)',
    label: 'lr-lite-chart 50k × 2 line + 60-frame stream',
    cssLinks: ['/assets/lyra-theme.css'],
    entryCode: `
      import '@aceshooting/lyra-ui/components/lr-lite-chart.js';
      import { makeLine50kStreamScenario } from './src/cat2-charts.js';
      export const scenario = makeLine50kStreamScenario({
        id: 'charts/line-50k-stream/lyra-lite-chart',
        library: '@aceshooting/lyra-ui (lr-lite-chart)',
        label: 'lr-lite-chart 50k × 2 line + 60-frame stream',
        async mountChart(wrap, data, ctx) {
          const el = document.createElement('lr-lite-chart');
          el.type = 'line';
          el.height = '320px';
          el.withLegend = true;
          el.labels = data.labels;
          el.datasets = [
            { label: 'S1', data: data.series[0] },
            { label: 'S2', data: data.series[1] },
          ];
          wrap.appendChild(el);
          await el.updateComplete;
          ctx.mountMeta = {
            hasCanvas: Boolean(el.shadowRoot?.querySelector('canvas')),
            svgPaths: el.shadowRoot?.querySelectorAll('svg path').length ?? 0,
          };
          return el;
        },
        async streamStep(el, _data, f, _x, vals) {
          el.appendData('Live-' + f, vals, 50000);
          await el.updateComplete;
        },
        async resizeChart(el) { await el.updateComplete; },
      });
    `,
  },
  {
    id: 'charts/line-50k-stream/lyra-chart',
    category: 'charts',
    workload: 'line-50k-stream',
    library: '@aceshooting/lyra-ui (lr-chart prepared)',
    label: 'lr-chart 50k × 2 line (prepareLyraSeriesData) + 60-frame stream',
    cssLinks: ['/assets/lyra-theme.css'],
    entryCode: `
      import '@aceshooting/lyra-ui/components/lr-chart.js';
      import { prepareLyraSeriesData } from '@aceshooting/lyra-ui/utilities/data-preparation.js';
      import 'chart.js';
      import { makeLine50kStreamScenario } from './src/cat2-charts.js';
      import { pauseMs } from './src/data.js';
      function makeRingInput(xs, ys, offset, count, rev) {
        return {
          revision: rev,
          count,
          read(start, len) {
            const out = new Array(len);
            for (let i = 0; i < len; i++) {
              const idx = (offset + start + i) % count;
              out[i] = { x: xs[idx], y: ys[idx] };
            }
            return out;
          },
        };
      }
      export const scenario = makeLine50kStreamScenario({
        id: 'charts/line-50k-stream/lyra-chart',
        library: '@aceshooting/lyra-ui (lr-chart prepared)',
        label: 'lr-chart 50k × 2 prepared + 60-frame stream',
        async mountChart(wrap, data, ctx) {
          ctx.offset = 0;
          const tPrep = performance.now();
          const prepared = await prepareLyraSeriesData([
            { id: 's1', label: 'S1', input: makeRingInput(data.xs, data.series[0], 0, data.xs.length, 'r0') },
            { id: 's2', label: 'S2', input: makeRingInput(data.xs, data.series[1], 0, data.xs.length, 'r0') },
          ], { maxPointsPerSeries: 320 });
          const prepareMs = Number((performance.now() - tPrep).toFixed(2));
          const el = document.createElement('lr-chart');
          el.type = 'line';
          el.withoutAnimation = true;
          el.height = '320px';
          el.preparedData = prepared;
          wrap.appendChild(el);
          await el.updateComplete;
          await pauseMs(40);
          ctx.mountMeta = { prepareMs, hasCanvas: Boolean(el.shadowRoot?.querySelector('canvas')) };
          return el;
        },
        async streamStep(el, data, f, xVal, vals, ctx) {
          const n = data.xs.length;
          const pos = ctx.offset;
          data.xs[pos] = xVal;
          data.series[0][pos] = vals[0];
          data.series[1][pos] = vals[1];
          ctx.offset = (pos + 1) % n;
          const rev = 'r' + (f + 1);
          el.preparedData = await prepareLyraSeriesData([
            { id: 's1', label: 'S1', input: makeRingInput(data.xs, data.series[0], ctx.offset, n, rev) },
            { id: 's2', label: 'S2', input: makeRingInput(data.xs, data.series[1], ctx.offset, n, rev) },
          ], { maxPointsPerSeries: 320 });
          await el.updateComplete;
        },
        async resizeChart(el) { await el.updateComplete; },
      });
    `,
  },
  {
    id: 'charts/line-50k-stream/uplot',
    category: 'charts',
    workload: 'line-50k-stream',
    library: 'uplot',
    label: 'uPlot 50k × 2 line + 60-frame stream',
    cssLinks: ['/assets/uplot.min.css'],
    entryCode: `
      import uPlot from 'uplot';
      import { makeLine50kStreamScenario } from './src/cat2-charts.js';
      export const scenario = makeLine50kStreamScenario({
        id: 'charts/line-50k-stream/uplot',
        library: 'uplot',
        label: 'uPlot 50k × 2 line + 60-frame stream',
        async mountChart(wrap, data) {
          const opts = {
            width: 1100,
            height: 290,
            scales: { x: { time: false } },
            series: [
              {},
              { label: 'S1', stroke: '#2563eb', width: 1.5, points: { show: false } },
              { label: 'S2', stroke: '#db2777', width: 1.5, points: { show: false } },
            ],
          };
          return new uPlot(opts, [data.xs, data.series[0], data.series[1]], wrap);
        },
        async streamStep(u, data, _f, xVal, vals) {
          const n = data.xs.length;
          data.xs.copyWithin(0, 1);
          data.xs[n - 1] = xVal;
          data.series[0].copyWithin(0, 1);
          data.series[0][n - 1] = vals[0];
          data.series[1].copyWithin(0, 1);
          data.series[1][n - 1] = vals[1];
          u.setData([data.xs, data.series[0], data.series[1]]);
        },
        async resizeChart(u, _w, width, height) { u.setSize({ width, height: height - 30 }); },
        destroyChart(u) { u.destroy(); },
      });
    `,
  },
  {
    id: 'charts/line-50k-stream/chartjs',
    category: 'charts',
    workload: 'line-50k-stream',
    library: 'chart.js',
    label: 'Chart.js 50k × 2 line (parsing:false) + 60-frame stream',
    cssLinks: [],
    entryCode: `
      import { Chart, LineController, LineElement, PointElement, LinearScale, Tooltip, Legend } from 'chart.js';
      import { makeLine50kStreamScenario } from './src/cat2-charts.js';
      Chart.register(LineController, LineElement, PointElement, LinearScale, Tooltip, Legend);
      export const scenario = makeLine50kStreamScenario({
        id: 'charts/line-50k-stream/chartjs',
        library: 'chart.js',
        label: 'Chart.js 50k × 2 line + 60-frame stream',
        async mountChart(wrap, data, ctx) {
          const n = data.xs.length;
          const pts0 = new Array(n);
          const pts1 = new Array(n);
          for (let i = 0; i < n; i++) {
            pts0[i] = { x: data.xs[i], y: data.series[0][i] };
            pts1[i] = { x: data.xs[i], y: data.series[1][i] };
          }
          ctx.pts0 = pts0;
          ctx.pts1 = pts1;
          const canvas = document.createElement('canvas');
          wrap.appendChild(canvas);
          return new Chart(canvas, {
            type: 'line',
            data: {
              datasets: [
                { label: 'S1', data: pts0, borderColor: '#2563eb', borderWidth: 1.5, pointRadius: 0 },
                { label: 'S2', data: pts1, borderColor: '#db2777', borderWidth: 1.5, pointRadius: 0 },
              ],
            },
            options: {
              animation: false,
              parsing: false,
              normalized: true,
              responsive: true,
              maintainAspectRatio: false,
              scales: { x: { type: 'linear' } },
            },
          });
        },
        async streamStep(ch, _data, _f, xVal, vals, ctx) {
          ctx.pts0.shift();
          ctx.pts0.push({ x: xVal, y: vals[0] });
          ctx.pts1.shift();
          ctx.pts1.push({ x: xVal, y: vals[1] });
          ch.update('none');
        },
        async resizeChart(ch) { ch.resize(); },
        destroyChart(ch, ctx) { ch.destroy(); ctx.pts0 = null; ctx.pts1 = null; },
      });
    `,
  },
  {
    id: 'charts/line-50k-stream/echarts',
    category: 'charts',
    workload: 'line-50k-stream',
    library: 'echarts',
    label: 'ECharts 50k × 2 line (sampling:lttb) + 60-frame stream',
    cssLinks: [],
    entryCode: `
      import * as echarts from 'echarts/core';
      import { LineChart } from 'echarts/charts';
      import { GridComponent, TooltipComponent, LegendComponent } from 'echarts/components';
      import { CanvasRenderer } from 'echarts/renderers';
      import { makeLine50kStreamScenario } from './src/cat2-charts.js';
      echarts.use([LineChart, GridComponent, TooltipComponent, LegendComponent, CanvasRenderer]);
      export const scenario = makeLine50kStreamScenario({
        id: 'charts/line-50k-stream/echarts',
        library: 'echarts',
        label: 'ECharts 50k × 2 line + 60-frame stream',
        async mountChart(wrap, data) {
          const chart = echarts.init(wrap, null, { renderer: 'canvas', width: 1100, height: 320 });
          chart.setOption({
            animation: false,
            legend: { show: true },
            xAxis: { type: 'category', data: data.labels },
            yAxis: { type: 'value' },
            series: [
              { name: 'S1', type: 'line', showSymbol: false, sampling: 'lttb', data: data.series[0] },
              { name: 'S2', type: 'line', showSymbol: false, sampling: 'lttb', data: data.series[1] },
            ],
          });
          return chart;
        },
        async streamStep(ch, data, f, _x, vals) {
          const n = data.series[0].length;
          data.series[0].copyWithin(0, 1);
          data.series[0][n - 1] = vals[0];
          data.series[1].copyWithin(0, 1);
          data.series[1][n - 1] = vals[1];
          ch.setOption({ series: [{ data: data.series[0] }, { data: data.series[1] }] });
        },
        async resizeChart(ch, _w, width, height) { ch.resize({ width, height }); },
        destroyChart(ch) { ch.dispose(); },
      });
    `,
  },

  // --- 2C. 500-Sparkline Dashboard Grid ---
  {
    id: 'charts/sparkline-500/lyra-sparkline',
    category: 'charts',
    workload: 'sparkline-500',
    library: '@aceshooting/lyra-ui (lr-sparkline)',
    label: 'lr-sparkline × 500 dashboard grid',
    cssLinks: ['/assets/lyra-theme.css'],
    entryCode: `
      import '@aceshooting/lyra-ui/components/lr-sparkline.js';
      import { makeSparkline500Scenario } from './src/cat2-charts.js';
      export const scenario = makeSparkline500Scenario({
        id: 'charts/sparkline-500/lyra-sparkline',
        library: '@aceshooting/lyra-ui (lr-sparkline)',
        label: 'lr-sparkline × 500 dashboard grid',
        async mountGrid(grid, seriesList) {
          const frag = document.createDocumentFragment();
          const els = new Array(seriesList.length);
          for (let i = 0; i < seriesList.length; i++) {
            const sp = document.createElement('lr-sparkline');
            sp.style.cssText = 'display:block;width:100%;height:28px;';
            sp['fillStyle' in sp ? 'fillStyle' : 'appearance'] = 'gradient';
            sp.values = seriesList[i];
            els[i] = sp;
            frag.appendChild(sp);
          }
          grid.appendChild(frag);
          await Promise.all(els.map(e => e.updateComplete));
          return els;
        },
        async updateGrid(els, seriesList) {
          for (let i = 0; i < els.length; i++) els[i].values = seriesList[i];
          await Promise.all(els.map(e => e.updateComplete));
        },
      });
    `,
  },
  {
    id: 'charts/sparkline-500/uplot',
    category: 'charts',
    workload: 'sparkline-500',
    library: 'uplot',
    label: 'uPlot × 500 mini sparklines',
    cssLinks: ['/assets/uplot.min.css'],
    entryCode: `
      import uPlot from 'uplot';
      import { makeSparkline500Scenario } from './src/cat2-charts.js';
      export const scenario = makeSparkline500Scenario({
        id: 'charts/sparkline-500/uplot',
        library: 'uplot',
        label: 'uPlot × 500 mini sparklines',
        async mountGrid(grid, seriesList, ctx) {
          const xs = Float64Array.from({ length: 120 }, (_, k) => k);
          ctx.xs = xs;
          const instances = new Array(seriesList.length);
          const opts = {
            width: 114,
            height: 28,
            pxAlign: false,
            cursor: { show: false },
            select: { show: false },
            legend: { show: false },
            scales: { x: { time: false } },
            axes: [{ show: false }, { show: false }],
            series: [{}, { stroke: '#2563eb', fill: 'rgba(37,99,235,0.15)', width: 1.5, points: { show: false } }],
          };
          for (let i = 0; i < seriesList.length; i++) {
            const cell = document.createElement('div');
            cell.style.cssText = 'width:114px;height:28px;overflow:hidden;';
            grid.appendChild(cell);
            instances[i] = new uPlot(opts, [xs, seriesList[i]], cell);
          }
          return instances;
        },
        async updateGrid(instances, seriesList, _tick, ctx) {
          for (let i = 0; i < instances.length; i++) {
            instances[i].setData([ctx.xs, seriesList[i]]);
          }
        },
        destroyGrid(instances) {
          for (const u of instances) u.destroy();
        },
      });
    `,
  },
  {
    id: 'charts/sparkline-500/chartjs',
    category: 'charts',
    workload: 'sparkline-500',
    library: 'chart.js',
    label: 'Chart.js × 500 mini sparklines',
    cssLinks: [],
    entryCode: `
      import { Chart, LineController, LineElement, PointElement, LinearScale, CategoryScale, Filler } from 'chart.js';
      import { makeSparkline500Scenario } from './src/cat2-charts.js';
      Chart.register(LineController, LineElement, PointElement, LinearScale, CategoryScale, Filler);
      export const scenario = makeSparkline500Scenario({
        id: 'charts/sparkline-500/chartjs',
        library: 'chart.js',
        label: 'Chart.js × 500 mini sparklines',
        async mountGrid(grid, seriesList) {
          const labels = Array.from({ length: 120 }, (_, k) => k);
          const instances = new Array(seriesList.length);
          for (let i = 0; i < seriesList.length; i++) {
            const cell = document.createElement('div');
            cell.style.cssText = 'width:114px;height:28px;position:relative;';
            const canvas = document.createElement('canvas');
            canvas.width = 114;
            canvas.height = 28;
            cell.appendChild(canvas);
            grid.appendChild(cell);
            instances[i] = new Chart(canvas, {
              type: 'line',
              data: {
                labels,
                datasets: [{ data: seriesList[i], borderColor: '#2563eb', backgroundColor: 'rgba(37,99,235,0.15)', fill: true, borderWidth: 1.5, pointRadius: 0 }],
              },
              options: {
                animation: false,
                responsive: false,
                plugins: { legend: { display: false }, tooltip: { enabled: false } },
                scales: { x: { display: false }, y: { display: false } },
              },
            });
          }
          return instances;
        },
        async updateGrid(instances, seriesList) {
          for (let i = 0; i < instances.length; i++) {
            instances[i].data.datasets[0].data = seriesList[i];
            instances[i].update('none');
          }
        },
        destroyGrid(instances) {
          for (const ch of instances) ch.destroy();
        },
      });
    `,
  },
  {
    id: 'charts/sparkline-500/echarts',
    category: 'charts',
    workload: 'sparkline-500',
    library: 'echarts',
    label: 'ECharts × 500 mini sparklines',
    cssLinks: [],
    entryCode: `
      import * as echarts from 'echarts/core';
      import { LineChart } from 'echarts/charts';
      import { GridComponent } from 'echarts/components';
      import { CanvasRenderer } from 'echarts/renderers';
      import { makeSparkline500Scenario } from './src/cat2-charts.js';
      echarts.use([LineChart, GridComponent, CanvasRenderer]);
      export const scenario = makeSparkline500Scenario({
        id: 'charts/sparkline-500/echarts',
        library: 'echarts',
        label: 'ECharts × 500 mini sparklines',
        async mountGrid(grid, seriesList) {
          const instances = new Array(seriesList.length);
          for (let i = 0; i < seriesList.length; i++) {
            const cell = document.createElement('div');
            cell.style.cssText = 'width:114px;height:28px;';
            grid.appendChild(cell);
            const ch = echarts.init(cell, null, { renderer: 'canvas', width: 114, height: 28 });
            ch.setOption({
              animation: false,
              grid: { left: 0, right: 0, top: 2, bottom: 2 },
              xAxis: { type: 'category', show: false },
              yAxis: { type: 'value', show: false },
              series: [{ type: 'line', showSymbol: false, areaStyle: { opacity: 0.15 }, data: seriesList[i] }],
            });
            instances[i] = ch;
          }
          return instances;
        },
        async updateGrid(instances, seriesList) {
          for (let i = 0; i < instances.length; i++) {
            instances[i].setOption({ series: [{ data: seriesList[i] }] });
          }
        },
        destroyGrid(instances) {
          for (const ch of instances) ch.dispose();
        },
      });
    `,
  },

  /* =========================================================================
   * CATEGORY 3: DATA GRIDS & TABLES (10k×20 & 50k×20)
   * ========================================================================= */

  ...['10k', '50k'].flatMap(sizeKey => {
    const rowsCount = sizeKey === '10k' ? 10000 : 50000;
    const workload = `grid-${sizeKey}-x20`;
    const entries = [
      // Lyra lr-data-grid
      {
        id: `grids/${workload}/lyra-data-grid`,
        category: 'data-grids',
        workload,
        library: '@aceshooting/lyra-ui (lr-data-grid)',
        label: `lr-data-grid ${sizeKey}×20`,
        cssLinks: ['/assets/lyra-theme.css'],
        entryCode: `
          import '@aceshooting/lyra-ui/components/lr-data-grid.js';
          import { makeDataGridScenario } from './src/cat3-grids.js';
          import { oneFrame } from './src/data.js';
          export const scenario = makeDataGridScenario({
            id: 'grids/${workload}/lyra-data-grid',
            workload: '${workload}',
            library: '@aceshooting/lyra-ui (lr-data-grid)',
            label: 'lr-data-grid ${sizeKey}×20',
            rowsCount: ${rowsCount},
            async mountGrid(wrap, rows, specs, ctx) {
              const grid = document.createElement('lr-data-grid');
              grid.style.cssText = 'display:block;width:1120px;height:520px;--max-height:520px;';
              grid.maxRows = ${rowsCount};
              grid.rowKey = 'id';
              grid.columns = specs.map(([id, label, editable]) => ({
                id, field: id, label, width: 130, sortable: true, filterable: true, resizable: true, editable,
              }));
              grid.data = rows;
              wrap.appendChild(grid);
              await grid.updateComplete;
              ctx.mountMeta = { renderedRows: grid.shadowRoot?.querySelectorAll('[part="row"],[role="row"]').length ?? 0 };
              return grid;
            },
            async scrollGrid(grid) {
              const scroller =
                grid.shadowRoot?.querySelector('[part="scroll-container"]') ||
                grid.shadowRoot?.querySelector('[part="viewport"]') ||
                grid.shadowRoot?.querySelector('[part="body"]') ||
                grid.shadowRoot?.querySelector('[part="base"]');
              let maxRenderedRows = 0;
              if (scroller) {
                const maxY = Math.max(2000, scroller.scrollHeight - scroller.clientHeight);
                for (let s = 1; s <= 30; s++) {
                  scroller.scrollTop = Math.floor((maxY * s) / 30);
                  scroller.dispatchEvent(new Event('scroll'));
                  await grid.updateComplete;
                  const cnt = grid.shadowRoot?.querySelectorAll('[part="row"],[role="row"]').length ?? 0;
                  if (cnt > maxRenderedRows) maxRenderedRows = cnt;
                  if (s % 2 === 0) await oneFrame();
                }
                const maxX = Math.max(600, scroller.scrollWidth - scroller.clientWidth);
                for (let s = 1; s <= 8; s++) {
                  scroller.scrollLeft = Math.floor((maxX * s) / 8);
                  scroller.dispatchEvent(new Event('scroll'));
                  await grid.updateComplete;
                  await oneFrame();
                }
                scroller.scrollTop = 0;
                scroller.scrollLeft = 0;
                scroller.dispatchEvent(new Event('scroll'));
                await grid.updateComplete;
              }
              return { maxRenderedRows };
            },
            async sortGrid(grid, s) {
              grid.sort = s ? [{ id: s.colId, desc: s.desc }] : [];
              await grid.updateComplete;
            },
            async filterGrid(grid, f) {
              grid.filters = f ? [{ id: f.colId, value: f.value }] : [];
              await grid.updateComplete;
            },
          });
        `,
      },

      // TanStack Table v9 + Virtual v3 (clean minimal vanilla DOM virtual renderer)
      {
        id: `grids/${workload}/tanstack-table-virtual`,
        category: 'data-grids',
        workload,
        library: '@tanstack/table-core + virtual-core',
        label: `TanStack Table+Virtual ${sizeKey}×20`,
        cssLinks: [],
        entryCode: `
          import {
            constructTable, tableFeatures, rowSortingFeature, columnFilteringFeature,
            globalFilteringFeature, createSortedRowModel, createFilteredRowModel, sortFns, filterFns,
          } from '@tanstack/table-core';
          import { storeReactivityBindings } from '@tanstack/table-core/store-reactivity-bindings';
          import { Virtualizer, elementScroll, observeElementOffset, observeElementRect } from '@tanstack/virtual-core';
          import { makeDataGridScenario } from './src/cat3-grids.js';
          import { oneFrame } from './src/data.js';

          export const scenario = makeDataGridScenario({
            id: 'grids/${workload}/tanstack-table-virtual',
            workload: '${workload}',
            library: '@tanstack/table-core + virtual-core',
            label: 'TanStack Table+Virtual ${sizeKey}×20',
            rowsCount: ${rowsCount},
            async mountGrid(wrap, rows, specs, ctx) {
              const colWidth = 130;
              const rowHeight = 36;
              const totalWidth = specs.length * colWidth;

              const features = tableFeatures({
                coreReactivityFeature: storeReactivityBindings(),
                rowSortingFeature,
                columnFilteringFeature,
                globalFilteringFeature,
                sortedRowModel: createSortedRowModel(),
                filteredRowModel: createFilteredRowModel(),
                sortFns,
                filterFns,
              });
              const table = constructTable({
                features,
                data: rows,
                columns: specs.map(([id, label]) => ({ accessorKey: id, id, header: label })),
              });

              const scroller = document.createElement('div');
              scroller.style.cssText = 'width:1120px;height:520px;overflow:auto;position:relative;border:1px solid #d1d5db;font-size:13px;';
              const header = document.createElement('div');
              header.style.cssText = 'position:sticky;top:0;z-index:2;display:flex;background:#f8fafc;border-bottom:1px solid #d1d5db;height:36px;width:' + totalWidth + 'px;';
              for (const [, label] of specs) {
                const th = document.createElement('div');
                th.style.cssText = 'flex:0 0 ' + colWidth + 'px;padding:8px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
                th.textContent = label;
                header.appendChild(th);
              }
              const body = document.createElement('div');
              body.style.cssText = 'position:relative;width:' + totalWidth + 'px;';
              scroller.appendChild(header);
              scroller.appendChild(body);
              wrap.appendChild(scroller);

              const colIds = specs.map(([id]) => id);
              let currentRows = table.getRowModel().rows;
              const renderVisible = () => {
                const vItems = virt.getVirtualItems();
                body.style.height = virt.getTotalSize() + 'px';
                const frag = document.createDocumentFragment();
                for (let i = 0; i < vItems.length; i++) {
                  const vi = vItems[i];
                  const row = currentRows[vi.index];
                  if (!row) continue;
                  const orig = row.original;
                  const rowEl = document.createElement('div');
                  rowEl.setAttribute('role', 'row');
                  rowEl.style.cssText = 'position:absolute;top:0;left:0;display:flex;height:' + rowHeight + 'px;width:' + totalWidth + 'px;transform:translateY(' + vi.start + 'px);border-bottom:1px solid #e5e7eb;';
                  for (let c = 0; c < colIds.length; c++) {
                    const td = document.createElement('div');
                    td.style.cssText = 'flex:0 0 ' + colWidth + 'px;padding:8px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
                    td.textContent = String(orig[colIds[c]]);
                    rowEl.appendChild(td);
                  }
                  frag.appendChild(rowEl);
                }
                body.replaceChildren(frag);
              };

              const virt = new Virtualizer({
                count: currentRows.length,
                getScrollElement: () => scroller,
                estimateSize: () => rowHeight,
                overscan: 6,
                scrollToFn: elementScroll,
                observeElementRect,
                observeElementOffset,
                onChange: () => renderVisible(),
              });
              const unsub = virt._didMount();
              virt._willUpdate();
              renderVisible();
              ctx.mountMeta = { renderedRows: body.children.length };
              return {
                table,
                virt,
                scroller,
                body,
                unsub,
                refresh() {
                  currentRows = table.getRowModel().rows;
                  virt.setOptions({ ...virt.options, count: currentRows.length });
                  virt._willUpdate();
                  renderVisible();
                },
              };
            },
            async scrollGrid(inst) {
              const { scroller, body } = inst;
              let maxRenderedRows = 0;
              const maxY = Math.max(2000, scroller.scrollHeight - scroller.clientHeight);
              for (let s = 1; s <= 30; s++) {
                scroller.scrollTop = Math.floor((maxY * s) / 30);
                scroller.dispatchEvent(new Event('scroll'));
                inst.virt._willUpdate();
                const cnt = body.children.length;
                if (cnt > maxRenderedRows) maxRenderedRows = cnt;
                if (s % 2 === 0) await oneFrame();
              }
              const maxX = Math.max(600, scroller.scrollWidth - scroller.clientWidth);
              for (let s = 1; s <= 8; s++) {
                scroller.scrollLeft = Math.floor((maxX * s) / 8);
                scroller.dispatchEvent(new Event('scroll'));
                await oneFrame();
              }
              scroller.scrollTop = 0;
              scroller.scrollLeft = 0;
              scroller.dispatchEvent(new Event('scroll'));
              return { maxRenderedRows };
            },
            async sortGrid(inst, s) {
              inst.table.setSorting(s ? [{ id: s.colId, desc: s.desc }] : []);
              inst.refresh();
            },
            async filterGrid(inst, f) {
              inst.table.setColumnFilters(f ? [{ id: f.colId, value: f.value }] : []);
              inst.refresh();
            },
            destroyGrid(inst) {
              inst.unsub?.();
            },
          });
        `,
      },

      // RevoGrid standalone
      {
        id: `grids/${workload}/revogrid`,
        category: 'data-grids',
        workload,
        library: '@revolist/revogrid',
        label: `RevoGrid ${sizeKey}×20`,
        cssLinks: [],
        entryCode: `
          import { defineCustomElement } from '@revolist/revogrid/standalone/revo-grid.js';
          import { makeDataGridScenario } from './src/cat3-grids.js';
          import { oneFrame } from './src/data.js';
          defineCustomElement();

          export const scenario = makeDataGridScenario({
            id: 'grids/${workload}/revogrid',
            workload: '${workload}',
            library: '@revolist/revogrid',
            label: 'RevoGrid ${sizeKey}×20',
            rowsCount: ${rowsCount},
            async mountGrid(wrap, rows, specs, ctx) {
              const grid = document.createElement('revo-grid');
              grid.style.cssText = 'display:block;width:1120px;height:520px;';
              grid.rowSize = 36;
              grid.filter = true;
              grid.columns = specs.map(([prop, name]) => ({ prop, name, size: 130, sortable: true, filter: true }));
              grid.source = rows;
              wrap.appendChild(grid);
              // The grid draws its rows some frames after it is attached and reports no promise for it.
              while (!grid.querySelector('.rgCell')) await oneFrame();
              ctx.mountMeta = { renderedRows: grid.querySelectorAll('.rgRow').length };
              return grid;
            },
            async scrollGrid(grid) {
              const vScroll = grid.querySelector('revogr-viewport-scroll.rgCol') || grid.querySelector('revogr-viewport-scroll');
              let maxRenderedRows = 0;
              for (let s = 1; s <= 30; s++) {
                const targetRow = Math.floor(((${rowsCount} - 20) * s) / 30);
                if (typeof grid.scrollToRow === 'function') {
                  await grid.scrollToRow(targetRow);
                } else if (vScroll) {
                  vScroll.scrollTop = targetRow * 36;
                  vScroll.dispatchEvent(new Event('scroll'));
                }
                const cnt = grid.querySelectorAll('.rgRow').length;
                if (cnt > maxRenderedRows) maxRenderedRows = cnt;
                if (s % 2 === 0) await oneFrame();
              }
              for (let s = 1; s <= 8; s++) {
                if (typeof grid.scrollToColumnIndex === 'function') {
                  await grid.scrollToColumnIndex(Math.min(19, Math.floor((19 * s) / 8)));
                }
                await oneFrame();
              }
              if (typeof grid.scrollToRow === 'function') await grid.scrollToRow(0);
              if (typeof grid.scrollToColumnIndex === 'function') await grid.scrollToColumnIndex(0);
              return { maxRenderedRows };
            },
            async sortGrid(grid, s) {
              grid.sorting = s ? { columns: [{ prop: s.colId, order: s.desc ? 'desc' : 'asc' }] } : { columns: [] };
              await oneFrame();
            },
            async filterGrid(grid, f) {
              if (f) {
                grid.filter = {
                  collection: {
                    [f.colId]: { type: 'eq', value: f.value },
                  },
                };
              } else {
                grid.filter = { collection: {} };
              }
              await oneFrame();
            },
          });
        `,
      },

      // AG Grid Community v37
      {
        id: `grids/${workload}/ag-grid`,
        category: 'data-grids',
        workload,
        library: 'ag-grid-community',
        label: `AG Grid v37 ${sizeKey}×20`,
        cssLinks: [],
        entryCode: `
          import {
            createGrid, ModuleRegistry, ClientSideRowModelModule, ColumnApiModule, ScrollApiModule,
            TextFilterModule, NumberFilterModule, QuickFilterModule, themeQuartz,
          } from 'ag-grid-community';
          import { makeDataGridScenario } from './src/cat3-grids.js';
          import { oneFrame } from './src/data.js';
          ModuleRegistry.registerModules([ClientSideRowModelModule, ColumnApiModule, ScrollApiModule, TextFilterModule, NumberFilterModule, QuickFilterModule]);

          export const scenario = makeDataGridScenario({
            id: 'grids/${workload}/ag-grid',
            workload: '${workload}',
            library: 'ag-grid-community',
            label: 'AG Grid v37 ${sizeKey}×20',
            rowsCount: ${rowsCount},
            async mountGrid(wrap, rows, specs, ctx) {
              const host = document.createElement('div');
              host.style.cssText = 'width:1120px;height:520px;';
              wrap.appendChild(host);
              const api = createGrid(host, {
                theme: themeQuartz,
                rowHeight: 36,
                animateRows: false,
                columnDefs: specs.map(([field, headerName]) => ({
                  field, headerName, width: 130, sortable: true, filter: true, resizable: true,
                })),
                rowData: rows,
              });
              await oneFrame();
              ctx.host = host;
              ctx.mountMeta = { renderedRows: host.querySelectorAll('.ag-row').length };
              return api;
            },
            async scrollGrid(api, _wrap, ctx) {
              const vport =
                [...ctx.host.querySelectorAll('.ag-body-viewport, .ag-body-vertical-scroll-viewport')]
                  .find(el => el.scrollHeight > el.clientHeight) ||
                ctx.host.querySelector('.ag-body-viewport');
              const hport =
                [...ctx.host.querySelectorAll('.ag-body-horizontal-scroll-viewport, .ag-center-cols-viewport')]
                  .find(el => el.scrollWidth > el.clientWidth) ||
                ctx.host.querySelector('.ag-body-horizontal-scroll-viewport');
              let maxRenderedRows = 0;
              if (vport) {
                const maxY = Math.max(2000, vport.scrollHeight - vport.clientHeight);
                for (let s = 1; s <= 30; s++) {
                  vport.scrollTop = Math.floor((maxY * s) / 30);
                  vport.dispatchEvent(new Event('scroll'));
                  const cnt = ctx.host.querySelectorAll('.ag-row').length;
                  if (cnt > maxRenderedRows) maxRenderedRows = cnt;
                  if (s % 2 === 0) await oneFrame();
                }
              } else {
                for (let s = 1; s <= 30; s++) {
                  api.ensureIndexVisible(Math.floor(((${rowsCount} - 1) * s) / 30), 'middle');
                  const cnt = ctx.host.querySelectorAll('.ag-row').length;
                  if (cnt > maxRenderedRows) maxRenderedRows = cnt;
                  if (s % 2 === 0) await oneFrame();
                }
              }
              if (hport) {
                const maxX = Math.max(600, hport.scrollWidth - hport.clientWidth);
                for (let s = 1; s <= 8; s++) {
                  hport.scrollLeft = Math.floor((maxX * s) / 8);
                  hport.dispatchEvent(new Event('scroll'));
                  await oneFrame();
                }
                hport.scrollLeft = 0;
              }
              if (vport) vport.scrollTop = 0;
              else api.ensureIndexVisible(0, 'top');
              return { maxRenderedRows };
            },
            async sortGrid(api, s) {
              api.applyColumnState({
                state: s ? [{ colId: s.colId, sort: s.desc ? 'desc' : 'asc' }] : [],
                defaultState: { sort: null },
              });
            },
            async filterGrid(api, f) {
              api.setFilterModel(
                f ? { [f.colId]: { filterType: 'text', type: 'equals', filter: f.value } } : null,
              );
            },
            destroyGrid(api) {
              api.destroy();
            },
          });
        `,
      },
    ];

    // Also include lr-table on 10k×20 (paginated table comparison)
    if (sizeKey === '10k') {
      entries.splice(1, 0, {
        id: 'grids/grid-10k-x20/lyra-table',
        category: 'data-grids',
        workload,
        library: '@aceshooting/lyra-ui (lr-table)',
        label: 'lr-table 10k×20 (paginated, pageSize=100)',
        cssLinks: ['/assets/lyra-theme.css'],
        entryCode: `
          import '@aceshooting/lyra-ui/components/lr-table.js';
          import { makeDataGridScenario } from './src/cat3-grids.js';
          import { oneFrame } from './src/data.js';
          export const scenario = makeDataGridScenario({
            id: 'grids/grid-10k-x20/lyra-table',
            workload: 'grid-10k-x20',
            library: '@aceshooting/lyra-ui (lr-table)',
            label: 'lr-table 10k×20 (paginated, pageSize=100)',
            rowsCount: 10000,
            async mountGrid(wrap, rows, specs, ctx) {
              const tbl = document.createElement('lr-table');
              tbl.style.cssText = 'display:block;width:1120px;--lr-table-max-height:520px;';
              tbl.maxRows = 10000;
              tbl.pageSize = 100;
              tbl.filterable = true;
              tbl.rowKey = r => r.id;
              tbl.columns = specs.map(([key, label]) => ({
                key, label, sortable: true, resizable: true, sortValue: r => r[key], cell: r => String(r[key]),
              }));
              tbl.rows = rows;
              wrap.appendChild(tbl);
              await tbl.updateComplete;
              ctx.mountMeta = { renderedRows: tbl.shadowRoot?.querySelectorAll('tbody tr').length ?? 0, mode: 'paginated-100' };
              return tbl;
            },
            async scrollGrid(tbl) {
              const scroller = tbl.shadowRoot?.querySelector('[part="base"]');
              if (scroller) {
                const maxY = Math.max(400, scroller.scrollHeight - scroller.clientHeight);
                for (let s = 1; s <= 15; s++) {
                  scroller.scrollTop = Math.floor((maxY * s) / 15);
                  scroller.dispatchEvent(new Event('scroll'));
                  if (s % 2 === 0) await oneFrame();
                }
                const maxX = Math.max(400, scroller.scrollWidth - scroller.clientWidth);
                for (let s = 1; s <= 8; s++) {
                  scroller.scrollLeft = Math.floor((maxX * s) / 8);
                  scroller.dispatchEvent(new Event('scroll'));
                  await oneFrame();
                }
                scroller.scrollTop = 0;
                scroller.scrollLeft = 0;
              }
              for (const p of [2, 10, 50, 1]) {
                tbl.page = p;
                await tbl.updateComplete;
                await oneFrame();
              }
              return { maxRenderedRows: tbl.shadowRoot?.querySelectorAll('tbody tr').length ?? 0 };
            },
            async sortGrid(tbl, s) {
              tbl.sortKey = s ? s.colId : '';
              tbl.sortDir = s ? (s.desc ? 'desc' : 'asc') : 'asc';
              await tbl.updateComplete;
            },
            async filterGrid(tbl, f) {
              tbl['query' in tbl ? 'query' : 'filterText'] = f ? f.value : '';
              await tbl.updateComplete;
            },
          });
        `,
      });
    }
    return entries;
  }),

  /* =========================================================================
   * CATEGORY 4: VIRTUAL LISTS (100k rows mount + rapid scroll + source swap)
   * ========================================================================= */
  {
    id: 'lists/virtual-100k/lyra-virtual-list',
    category: 'virtual-lists',
    workload: 'virtual-100k',
    library: '@aceshooting/lyra-ui (lr-virtual-list)',
    label: 'lr-virtual-list 100k rows (indexed source)',
    cssLinks: ['/assets/lyra-theme.css'],
    entryCode: `
      import '@aceshooting/lyra-ui/components/lr-virtual-list.js';
      import { makeVirtualList100kScenario, makeVirtualListItem } from './src/cat4-lists.js';
      function makeIndexedSource(count, rev) {
        return {
          count,
          itemAt: i => makeVirtualListItem(i, rev),
          keyAt: i => 'v-' + i,
          indexOfKey: k => {
            const m = String(k).match(/^v-(\\d+)$/);
            return m ? Number(m[1]) : -1;
          },
        };
      }
      export const scenario = makeVirtualList100kScenario({
        id: 'lists/virtual-100k/lyra-virtual-list',
        library: '@aceshooting/lyra-ui (lr-virtual-list)',
        label: 'lr-virtual-list 100k rows',
        async mountList(wrap, { count, rowHeight }) {
          const vl = document.createElement('lr-virtual-list');
          vl.style.cssText = 'display:block;width:900px;height:520px;';
          vl.rowHeight = rowHeight;
          vl.overscan = 6;
          vl.renderItem = item => {
            const d = document.createElement('div');
            d.style.cssText = 'height:40px;line-height:40px;padding:0 12px;border-bottom:1px solid #e5e7eb;';
            d.textContent = item.title + ' — ' + item.region + ' (' + item.value + ')';
            return d;
          };
          vl.source = makeIndexedSource(count, 1);
          wrap.appendChild(vl);
          await vl.updateComplete;
          return vl;
        },
        getScroller: vl => vl.scrollContainer || vl.shadowRoot?.querySelector('[part="base"]'),
        countRenderedRows: vl => vl.shadowRoot?.querySelectorAll('[part="row"]').length ?? 0,
        afterScrollStep: vl => vl.updateComplete,
        async replaceData(vl, { count, rev }) {
          vl.source = makeIndexedSource(count, rev);
          await vl.updateComplete;
        },
      });
    `,
  },
  {
    id: 'lists/virtual-100k/lit-virtualizer',
    category: 'virtual-lists',
    workload: 'virtual-100k',
    library: '@lit-labs/virtualizer',
    label: '<lit-virtualizer> 100k rows',
    cssLinks: [],
    entryCode: `
      import '@lit-labs/virtualizer';
      import { html } from 'lit';
      import { makeVirtualList100kScenario, makeVirtualListItem } from './src/cat4-lists.js';
      export const scenario = makeVirtualList100kScenario({
        id: 'lists/virtual-100k/lit-virtualizer',
        library: '@lit-labs/virtualizer',
        label: '<lit-virtualizer> 100k rows',
        prepareData(count, rev) {
          const arr = new Array(count);
          for (let i = 0; i < count; i++) arr[i] = makeVirtualListItem(i, rev);
          return arr;
        },
        async mountList(wrap, { data }) {
          const lv = document.createElement('lit-virtualizer');
          lv.scroller = true;
          lv.style.cssText = 'display:block;width:900px;height:520px;overflow:auto;border:1px solid #d1d5db;';
          lv.renderItem = item => html\`<div style="height:40px;line-height:40px;padding:0 12px;border-bottom:1px solid #e5e7eb;box-sizing:border-box;width:100%">\${item.title} — \${item.region} (\${item.value})</div>\`;
          lv.items = data;
          wrap.appendChild(lv);
          await lv.updateComplete;
          return lv;
        },
        getScroller: lv => lv,
        countRenderedRows: lv => lv.children.length,
        afterScrollStep: lv => lv.updateComplete,
        async replaceData(lv, { data }) {
          lv.items = data;
          await lv.updateComplete;
        },
      });
    `,
  },
  {
    id: 'lists/virtual-100k/tanstack-virtual',
    category: 'virtual-lists',
    workload: 'virtual-100k',
    library: '@tanstack/virtual-core',
    label: '@tanstack/virtual-core 100k rows (vanilla DOM)',
    cssLinks: [],
    entryCode: `
      import { Virtualizer, elementScroll, observeElementOffset, observeElementRect } from '@tanstack/virtual-core';
      import { makeVirtualList100kScenario, makeVirtualListItem } from './src/cat4-lists.js';
      export const scenario = makeVirtualList100kScenario({
        id: 'lists/virtual-100k/tanstack-virtual',
        library: '@tanstack/virtual-core',
        label: '@tanstack/virtual-core 100k rows',
        async mountList(wrap, { count, rowHeight }) {
          let currentRev = 1;
          const scroller = document.createElement('div');
          scroller.style.cssText = 'width:900px;height:520px;overflow:auto;position:relative;border:1px solid #d1d5db;';
          const spacer = document.createElement('div');
          spacer.style.cssText = 'position:relative;width:100%;height:' + (count * rowHeight) + 'px;';
          scroller.appendChild(spacer);
          wrap.appendChild(scroller);

          const render = () => {
            const vItems = virt.getVirtualItems();
            spacer.style.height = virt.getTotalSize() + 'px';
            const frag = document.createDocumentFragment();
            for (let i = 0; i < vItems.length; i++) {
              const vi = vItems[i];
              const item = makeVirtualListItem(vi.index, currentRev);
              const d = document.createElement('div');
              d.style.cssText = 'position:absolute;top:0;left:0;width:100%;height:40px;line-height:40px;padding:0 12px;border-bottom:1px solid #e5e7eb;box-sizing:border-box;transform:translateY(' + vi.start + 'px);';
              d.textContent = item.title + ' — ' + item.region + ' (' + item.value + ')';
              frag.appendChild(d);
            }
            spacer.replaceChildren(frag);
          };

          const virt = new Virtualizer({
            count,
            getScrollElement: () => scroller,
            estimateSize: () => rowHeight,
            overscan: 6,
            scrollToFn: elementScroll,
            observeElementRect,
            observeElementOffset,
            onChange: () => render(),
          });
          const unsub = virt._didMount();
          virt._willUpdate();
          render();
          return {
            scroller,
            spacer,
            virt,
            unsub,
            setRev(r) {
              currentRev = r;
              virt._willUpdate();
              render();
            },
          };
        },
        getScroller: inst => inst.scroller,
        countRenderedRows: inst => inst.spacer.children.length,
        afterScrollStep: inst => { inst.virt._willUpdate(); },
        async replaceData(inst, { rev }) { inst.setRev(rev); },
        destroyList(inst) { inst.unsub?.(); },
      });
    `,
  },

  /* =========================================================================
   * CATEGORY 5: LARGE GRAPHS (10k nodes / 20k edges)
   * ========================================================================= */
  {
    id: 'graphs/graph-10k-20k/lyra-graph-webgl',
    category: 'graphs',
    workload: 'graph-10k-20k',
    library: '@aceshooting/lyra-ui (lr-graph WebGL2 graph-gl2)',
    label: 'lr-graph WebGL2 (graph-gl2) + graphColumns (10k nodes / 20k edges)',
    cssLinks: ['/assets/lyra-theme.css'],
    entryCode: `
      import '@aceshooting/lyra-ui/components/lr-graph.js';
      import '@aceshooting/lyra-3d/graph-gl2';
      import { makeGraph10kScenario } from './src/cat5-graphs.js';
      import { pauseMs } from './src/data.js';
      export const scenario = makeGraph10kScenario({
        id: 'graphs/graph-10k-20k/lyra-graph-webgl',
        library: '@aceshooting/lyra-ui (lr-graph WebGL2 graph-gl2)',
        label: 'lr-graph WebGL2 (graph-gl2) + graphColumns (10k / 20k)',
        async mountGraph(wrap, fx, ctx) {
          const g = document.createElement('lr-graph');
          g.style.cssText = 'display:block;width:1100px;height:600px;--lr-canvas-reserved-height:600px;';
          g.view = '3d';
          g.engine = 'webgl';
          g.width = 1100;
          g.height = 600;
          g.graphColumns = {
            ids: fx.ids,
            labels: fx.labels,
            x: fx.x,
            y: fx.y,
            z: fx.z,
            size: fx.size,
            category: fx.category,
            categories: fx.categories,
            source: fx.source,
            target: fx.target,
          };
          wrap.appendChild(g);
          await g.updateComplete;
          // Wait for lazy lyra-3d WebGL engine activation
          for (let tries = 0; tries < 40; tries++) {
            const canvas = g.shadowRoot?.querySelector('[part="spatial-canvas"]');
            if (canvas && !g.shadowRoot?.querySelector('[part="loading"]')) break;
            await pauseMs(25);
          }
          await g.updateComplete;
          ctx.mountMeta = {
            hasSpatialCanvas: Boolean(g.shadowRoot?.querySelector('[part="spatial-canvas"]')),
            engineNotice: g.shadowRoot?.querySelector('[part="engine-notice"]')?.textContent?.trim() || null,
          };
          return g;
        },
        async panZoomStep(g, step) {
          g.camera = {
            yaw: step * 0.25,
            pitch: 0.2 + Math.sin(step * 0.3) * 0.3,
            distance: 900 + Math.cos(step * 0.4) * 400,
            target: { x: Math.sin(step) * 80, y: Math.cos(step) * 80, z: 0 },
          };
          await g.updateComplete;
        },
        hoverTarget: g => g.shadowRoot?.querySelector('[part="spatial-canvas"]') || g.shadowRoot?.querySelector('canvas'),
      });
    `,
  },
  {
    id: 'graphs/graph-10k-20k/lyra-graph-2d-canvas',
    category: 'graphs',
    workload: 'graph-10k-20k',
    library: '@aceshooting/lyra-ui (lr-graph 2D preset canvas)',
    label: 'lr-graph 2D canvas + layout=preset (10k nodes / 20k edges)',
    cssLinks: ['/assets/lyra-theme.css'],
    entryCode: `
      import '@aceshooting/lyra-ui/components/lr-graph.js';
      import { makeGraph10kScenario } from './src/cat5-graphs.js';
      import { pauseMs } from './src/data.js';
      export const scenario = makeGraph10kScenario({
        id: 'graphs/graph-10k-20k/lyra-graph-2d-canvas',
        library: '@aceshooting/lyra-ui (lr-graph 2D preset canvas)',
        label: 'lr-graph 2D preset canvas (10k nodes / 20k edges)',
        async mountGraph(wrap, fx, ctx) {
          const nodes = new Array(fx.nodeCount);
          for (let i = 0; i < fx.nodeCount; i++) {
            nodes[i] = { id: fx.ids[i], label: fx.labels[i], x: fx.x[i], y: fx.y[i], radius: 6, type: fx.categories[fx.category[i]] };
          }
          const edges = new Array(fx.edgeCount);
          for (let i = 0; i < fx.edgeCount; i++) {
            edges[i] = { source: fx.ids[fx.source[i]], target: fx.ids[fx.target[i]] };
          }
          const g = document.createElement('lr-graph');
          g.style.cssText = 'display:block;width:1100px;height:600px;--lr-canvas-reserved-height:600px;';
          g.renderer = 'canvas';
          g.layout = 'preset';
          g.width = 1100;
          g.height = 600;
          g.nodes = nodes;
          g.edges = edges;
          wrap.appendChild(g);
          await g.updateComplete;
          for (let tries = 0; tries < 40; tries++) {
            if (g.shadowRoot?.querySelector('[part="canvas"]')) break;
            await pauseMs(25);
          }
          await g.updateComplete;
          ctx.mountMeta = {
            hasCanvas: Boolean(g.shadowRoot?.querySelector('[part="canvas"]')),
            limitNotice: g.shadowRoot?.querySelector('[part="limit"]')?.textContent?.trim() || null,
          };
          return g;
        },
        async panZoomStep(g, step) {
          const canvas = g.shadowRoot?.querySelector('[part="canvas"]');
          if (canvas) {
            canvas.dispatchEvent(new WheelEvent('wheel', {
              deltaY: step % 2 === 0 ? -120 : 120,
              clientX: 550 + (step % 5) * 30,
              clientY: 300 + (step % 4) * 20,
              bubbles: true,
              composed: true,
            }));
          }
          if (step % 5 === 4) g.fit?.();
        },
        hoverTarget: g => g.shadowRoot?.querySelector('[part="canvas"]'),
      });
    `,
  },
  {
    id: 'graphs/graph-10k-20k/sigma',
    category: 'graphs',
    workload: 'graph-10k-20k',
    library: 'sigma + graphology',
    label: 'Sigma v4 (WebGL2) + Graphology (10k nodes / 20k edges)',
    cssLinks: [],
    entryCode: `
      import Sigma from 'sigma';
      import Graph from 'graphology';
      import { makeGraph10kScenario } from './src/cat5-graphs.js';
      const COLORS = ['#2563eb', '#db2777', '#059669', '#d97706'];
      export const scenario = makeGraph10kScenario({
        id: 'graphs/graph-10k-20k/sigma',
        library: 'sigma + graphology',
        label: 'Sigma v4 (WebGL2) + Graphology (10k / 20k)',
        async mountGraph(wrap, fx, ctx) {
          const host = document.createElement('div');
          host.style.cssText = 'width:1100px;height:600px;position:relative;';
          wrap.appendChild(host);
          const graph = new Graph({ multi: true });
          for (let i = 0; i < fx.nodeCount; i++) {
            graph.addNode(fx.ids[i], {
              x: fx.x[i],
              y: fx.y[i],
              size: fx.size[i],
              label: fx.labels[i],
              color: COLORS[fx.category[i] & 3],
            });
          }
          for (let i = 0; i < fx.edgeCount; i++) {
            graph.addEdge(fx.ids[fx.source[i]], fx.ids[fx.target[i]], { size: 1, color: '#cbd5e1' });
          }
          const renderer = new Sigma(graph, host, { renderLabels: true });
          ctx.host = host;
          ctx.mountMeta = { order: graph.order, size: graph.size, canvases: host.querySelectorAll('canvas').length };
          return renderer;
        },
        async panZoomStep(renderer, step) {
          const cam = renderer.getCamera();
          cam.setState({
            x: 0.5 + Math.sin(step * 0.4) * 0.15,
            y: 0.5 + Math.cos(step * 0.4) * 0.15,
            ratio: 0.35 + (step % 5) * 0.2,
          });
        },
        hoverTarget: (_r, wrap) => wrap.querySelector('.sigma-mouse') || wrap.querySelector('canvas:last-of-type'),
        destroyGraph(renderer) { renderer.kill(); },
      });
    `,
  },
  {
    id: 'graphs/graph-10k-20k/cytoscape',
    category: 'graphs',
    workload: 'graph-10k-20k',
    library: 'cytoscape',
    label: 'Cytoscape v3 (Canvas 2D, preset layout, 10k nodes / 20k edges)',
    cssLinks: [],
    entryCode: `
      import cytoscape from 'cytoscape';
      import { makeGraph10kScenario } from './src/cat5-graphs.js';
      const COLORS = ['#2563eb', '#db2777', '#059669', '#d97706'];
      export const scenario = makeGraph10kScenario({
        id: 'graphs/graph-10k-20k/cytoscape',
        library: 'cytoscape',
        label: 'Cytoscape v3 (Canvas 2D, 10k / 20k)',
        async mountGraph(wrap, fx, ctx) {
          const host = document.createElement('div');
          host.style.cssText = 'width:1100px;height:600px;position:relative;';
          wrap.appendChild(host);
          const elements = new Array(fx.nodeCount + fx.edgeCount);
          for (let i = 0; i < fx.nodeCount; i++) {
            elements[i] = {
              group: 'nodes',
              data: { id: fx.ids[i], label: fx.labels[i], color: COLORS[fx.category[i] & 3] },
              position: { x: fx.x[i], y: fx.y[i] },
            };
          }
          for (let i = 0; i < fx.edgeCount; i++) {
            elements[fx.nodeCount + i] = {
              group: 'edges',
              data: { id: 'e' + i, source: fx.ids[fx.source[i]], target: fx.ids[fx.target[i]] },
            };
          }
          const cy = cytoscape({
            container: host,
            elements,
            layout: { name: 'preset' },
            style: [
              { selector: 'node', style: { 'background-color': 'data(color)', width: 8, height: 8 } },
              { selector: 'edge', style: { 'line-color': '#cbd5e1', width: 1 } },
            ],
          });
          ctx.host = host;
          ctx.mountMeta = { nodes: cy.nodes().length, edges: cy.edges().length };
          return cy;
        },
        async panZoomStep(cy, step) {
          cy.viewport({
            zoom: 0.4 + (step % 5) * 0.25,
            pan: { x: 550 + Math.sin(step * 0.4) * 180, y: 300 + Math.cos(step * 0.4) * 120 },
          });
        },
        hoverTarget: (_cy, wrap) => wrap.querySelector('canvas'),
        destroyGraph(cy) { cy.destroy(); },
      });
    `,
  },

  // Shown after the virtual grids of the same category.
  ...TABLE_PAGE_SCENARIOS,
];
