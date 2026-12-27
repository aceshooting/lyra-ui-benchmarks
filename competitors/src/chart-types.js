/**
 * Chart types with a counterpart in Chart.js or Apache ECharts. Every library draws the same numbers with a legend or
 * labels where the type has them, without animation, and gets ten new sets of values.
 * The scatter plot has 1,000 points because lr-chart draws at most that many records; with more, the work would differ.
 */
const mix = seed => { let x = seed + 1; return () => (x = (x * 48271) % 2147483647) / 2147483647; };
const list = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const labels = n => list(n, i => `Item ${i + 1}`);
const COLORS = ['#2563eb', '#16a34a', '#d97706', '#dc2626', '#7c3aed', '#0891b2', '#db2777', '#65a30d'];
const series = (n, points) => tick => { const r = mix(tick * 31 + 7); return list(n, () => list(points, () => Math.round(10 + r() * 90))); };
const xy = tick => { const r = mix(tick * 17 + 3); return list(2, () => list(500, () => ({ x: Math.round(r() * 1000) / 10, y: Math.round(r() * 1000) / 10 }))); };
const datasets = (data, n) => data.map((values, i) => ({ label: `Series ${i + 1}`, data: values, ...(n === 1 ? { backgroundColor: COLORS } : { borderColor: COLORS[i], backgroundColor: `${COLORS[i]}40` }) }));

const lyraChart = (tag, points, options) => ({ use: [tag], tag: `lr-${tag}`, set: (el, data) => { el.labels = labels(points); el.datasets = data.map((values, i) => ({ label: `Series ${i + 1}`, data: values, ...options })); } });
const chartjs = (type, points, n, use) => ({ use, config: data => ({ type, data: { ...(points ? { labels: labels(points) } : {}), datasets: datasets(data, n) }, options: { animation: false, responsive: true, maintainAspectRatio: false } }) });
const pie = radius => ({ use: ['PieChart'], parts: ['LegendComponent', 'TooltipComponent'], option: ([values]) => ({ legend: {}, tooltip: {}, series: [{ type: 'pie', radius, data: values.map((value, i) => ({ value, name: `Item ${i + 1}` })) }] }) });

const matrix = tick => { const r = mix(tick * 13 + 5); return list(50, () => list(100, () => Math.round(r() * 100))); };
const flows = tick => { const r = mix(tick * 11 + 2); return list(20, a => list(4, k => ({ source: `s${a}`, target: `t${(a * 3 + k * 5) % 20}`, value: Math.round(5 + r() * 50) }))).flat(); };
const groups = tick => { const r = mix(tick * 7 + 9); return list(20, g => ({ id: `g${g}`, label: `Group ${g}`, children: list(10, k => ({ id: `g${g}-${k}`, label: `Leaf ${g}-${k}`, value: Math.round(5 + r() * 95) })) })); };
const stages = tick => list(8, i => ({ label: `Stage ${i + 1}`, value: Math.round(10000 / (i + 1) + tick * 10) }));
const boxes = tick => { const r = mix(tick * 5 + 1); return list(100, () => { const v = list(5, () => Math.round(r() * 100)).sort((a, b) => a - b); return { min: v[0], q1: v[1], median: v[2], q3: v[3], max: v[4] }; }); };
const nodes = [...list(20, i => ({ id: `s${i}`, label: `Source ${i}` })), ...list(20, i => ({ id: `t${i}`, label: `Target ${i}` }))];

export const CHART_WORKLOADS = {
  'pie-8': { data: series(1, 8), libs: { 'lyra-ui': lyraChart('pie-chart', 8), chartjs: chartjs('pie', 8, 1, ['PieController', 'ArcElement']), echarts: pie('70%') } },
  'doughnut-8': { data: series(1, 8), libs: { 'lyra-ui': lyraChart('doughnut-chart', 8), chartjs: chartjs('doughnut', 8, 1, ['DoughnutController', 'ArcElement']), echarts: pie(['40%', '70%']) } },
  'polar-area-8': { data: series(1, 8), libs: { 'lyra-ui': lyraChart('polar-area-chart', 8), chartjs: chartjs('polarArea', 8, 1, ['PolarAreaController', 'ArcElement', 'RadialLinearScale']) } },
  'radar-12x4': { data: series(4, 12), libs: { 'lyra-ui': lyraChart('radar-chart', 12, { fill: true }), chartjs: chartjs('radar', 12, 4, ['RadarController', 'LineElement', 'PointElement', 'RadialLinearScale', 'Filler']),
    echarts: { use: ['RadarChart'], parts: ['LegendComponent', 'RadarComponent', 'TooltipComponent'], option: data => ({ legend: {}, tooltip: {}, radar: { indicator: labels(12).map(name => ({ name, max: 100 })) }, series: [{ type: 'radar', areaStyle: { opacity: 0.25 }, data: data.map((value, i) => ({ value, name: `Series ${i + 1}` })) }] }) } } },
  'scatter-1k': { data: xy, libs: { 'lyra-ui': { use: ['scatter-chart'], tag: 'lr-scatter-chart', set: (el, data) => { el.datasets = data.map((points, i) => ({ label: `Series ${i + 1}`, points })); } }, chartjs: chartjs('scatter', 0, 2, ['ScatterController', 'PointElement', 'LinearScale']),
    echarts: { use: ['ScatterChart'], parts: ['LegendComponent', 'GridComponent', 'TooltipComponent'], option: data => ({ legend: {}, tooltip: {}, xAxis: {}, yAxis: {}, series: data.map((points, i) => ({ type: 'scatter', name: `Series ${i + 1}`, symbolSize: 6, data: points.map(p => [p.x, p.y]) })) }) } } },
  'heatmap-5k': { data: matrix, libs: { 'lyra-ui': { use: ['heatmap'], tag: 'lr-heatmap', set: (el, values) => { el.data = { kind: 'matrix', rowLabels: labels(50), colLabels: labels(100), values }; } },
    echarts: { use: ['HeatmapChart'], parts: ['GridComponent', 'VisualMapComponent', 'TooltipComponent'], option: values => ({ tooltip: {}, xAxis: { type: 'category', data: labels(100) }, yAxis: { type: 'category', data: labels(50) }, visualMap: { min: 0, max: 100 }, series: [{ type: 'heatmap', data: values.flatMap((row, y) => row.map((v, x) => [x, y, v])) }] }) } } },
  'sankey-40x80': { data: flows, libs: { 'lyra-ui': { use: ['sankey'], tag: 'lr-sankey', set: (el, links) => { el.nodes = nodes; el.links = links; } },
    echarts: { use: ['SankeyChart'], parts: ['TooltipComponent'], option: links => ({ tooltip: {}, series: [{ type: 'sankey', data: nodes.map(n => ({ name: n.id })), links, label: { formatter: p => nodes.find(n => n.id === p.name)?.label } }] }) } } },
  'treemap-200': { data: groups, libs: { 'lyra-ui': { use: ['treemap'], tag: 'lr-treemap', set: (el, data) => { el.nodes = data; } },
    echarts: { use: ['TreemapChart'], parts: ['TooltipComponent'], option: data => ({ tooltip: {}, series: [{ type: 'treemap', animation: false, data: data.map(g => ({ name: g.label, children: g.children.map(c => ({ name: c.label, value: c.value })) })) }] }) } } },
  'funnel-8': { data: stages, libs: { 'lyra-ui': { use: ['funnel'], tag: 'lr-funnel', set: (el, data) => { el.stages = data; } },
    echarts: { use: ['FunnelChart'], parts: ['LegendComponent', 'TooltipComponent'], option: data => ({ tooltip: {}, series: [{ type: 'funnel', label: { formatter: '{b}: {c}' }, data: data.map(s => ({ name: s.label, value: s.value })) }] }) } } },
  'gauge-20': { count: 20, data: tick => (tick * 13) % 100, libs: { 'lyra-ui': { use: ['gauge'], tag: 'lr-gauge', set: (el, value) => { el.label = 'Load'; el.value = value; } },
    echarts: { use: ['GaugeChart'], parts: [], option: value => ({ series: [{ type: 'gauge', data: [{ value, name: 'Load' }] }] }) } } },
  'box-plot-100': { data: boxes, libs: { 'lyra-ui': { use: ['box-plot'], tag: 'lr-box-plot', set: (el, data) => { el.labels = labels(100); el.datasets = [{ label: 'Latency', data }]; } },
    echarts: { use: ['BoxplotChart'], parts: ['GridComponent', 'TooltipComponent'], option: data => ({ tooltip: {}, xAxis: { type: 'category', data: labels(100) }, yAxis: {}, series: [{ type: 'boxplot', data: data.map(b => [b.min, b.q1, b.median, b.q3, b.max]) }] }) } } },
};
