/** Scenarios of the component and chart-type workloads, generated from the two tables. */
import { COMPONENT_WORKLOADS, LIBRARIES } from './components.js';
import { CHART_WORKLOADS } from './chart-types.js';

const imports = (lib, names) => names.map(n => `import '${LIBRARIES[lib].module(n)}';`).join('\n');
const FLUENT_THEME = `import { setTheme } from '@fluentui/web-components/theme/set-theme.js';
import { webLightTheme } from '@fluentui/tokens';`;

const components = Object.entries(COMPONENT_WORKLOADS).flatMap(([workload, { count, libs }]) =>
  Object.entries(libs).map(([lib, { use, tag }]) => ({
    id: `components/${workload}/${lib}`,
    category: 'components',
    workload,
    library: LIBRARIES[lib].library,
    label: `${tag} × ${count}`,
    cssLinks: LIBRARIES[lib].css,
    reducedMotion: true,
    entryCode: `${imports(lib, use)}
${lib === 'fluent' ? FLUENT_THEME : ''}
import { makeComponentScenario } from './src/cat6-components.js';
export const scenario = makeComponentScenario('${workload}', '${lib}'${lib === 'fluent' ? ', () => setTheme(webLightTheme)' : ''});`,
  })),
);

const CHART_LIBRARIES = {
  'lyra-ui': { library: '@aceshooting/lyra-ui', css: ['/assets/lyra-theme.css'], code: (w, { use }) => `${imports('lyra-ui', use)}
const create = lyraElement(CHART_WORKLOADS['${w}'].libs['lyra-ui']);` },
  chartjs: { library: 'chart.js', css: [], code: (w, { use }) => `import { Chart, Legend, Tooltip, ${use.join(', ')} } from 'chart.js';
Chart.register(Legend, Tooltip, ${use.join(', ')});
const { config } = CHART_WORKLOADS['${w}'].libs.chartjs;
const create = (cell, values) => {
  const canvas = cell.appendChild(document.createElement('canvas'));
  const chart = new Chart(canvas, config(values));
  return { update: next => { chart.data = config(next).data; chart.update('none'); }, destroy: () => chart.destroy() };
};` },
  echarts: { library: 'echarts', css: [], code: (w, { use, parts }) => `import * as echarts from 'echarts/core';
import { ${use.join(', ')} } from 'echarts/charts';
${parts.length ? `import { ${parts.join(', ')} } from 'echarts/components';` : ''}
import { CanvasRenderer } from 'echarts/renderers';
echarts.use([CanvasRenderer, ${[...use, ...parts].join(', ')}]);
const { option } = CHART_WORKLOADS['${w}'].libs.echarts;
const create = (cell, values) => {
  const chart = echarts.init(cell);
  // ECharts draws large series in steps; 'finished' tells that the last one is on the canvas.
  let finished;
  const draw = next => { finished = new Promise(resolve => chart.on('finished', function done() { chart.off('finished', done); resolve(); })); chart.setOption({ animation: false, ...option(next) }); };
  draw(values);
  return { update: draw, ready: () => finished, destroy: () => chart.dispose() };
};` },
};

const charts = Object.entries(CHART_WORKLOADS).flatMap(([workload, { libs }]) =>
  Object.entries(libs).map(([lib, spec]) => ({
    id: `chart-types/${workload}/${lib}`,
    category: 'chart-types',
    workload,
    library: CHART_LIBRARIES[lib].library,
    label: `${workload} (${lib})`,
    cssLinks: CHART_LIBRARIES[lib].css,
    reducedMotion: true,
    entryCode: `import { makeChartTypeScenario, lyraElement } from './src/cat7-chart-types.js';
import { CHART_WORKLOADS } from './src/chart-types.js';
${CHART_LIBRARIES[lib].code(workload, spec)}
export const scenario = makeChartTypeScenario('${workload}', create);`,
  })),
);

export const COMPONENT_SCENARIOS = [...components, ...charts];
