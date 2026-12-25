#!/usr/bin/env node
/**
 * Benchmark history: one compact file per released Lyra UI version, and HISTORY.md comparing them.
 *
 *   node history.mjs record --version 38.4.0 --commit <sha> --date 2026-12-25 \
 *     [--sweep a.json,b.json,c.json] [--competitors c.json] [--stress a.json,b.json,c.json] \
 *     [--sizes component-integration.json] [--note "..."]
 *   node history.mjs render
 *
 * Every recorded number is [median, lowest, highest] over the runs given, so a difference between two
 * versions can be compared with the spread of the runs themselves.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const historyDir = path.join(root, 'history');
const round = (value) => Math.round(value * 100) / 100;

export function spread(values) {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (sorted.length === 0) return null;
  const middle = sorted.length >> 1;
  const median = sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
  return [round(median), round(sorted[0]), round(sorted.at(-1))];
}

/** Metrics where a difference below `floor` says nothing. Counts are exact, times are not. */
export const METRICS = {
  firstRenderMs: { label: 'First render (ms)', floor: 5, read: (r) => r.cold?.mountMs },
  mountMs: { label: 'Mount, each (ms)', floor: 0.5, read: (r) => r.burst?.msPerInstance },
  updateMs: { label: '20 rounds of property changes (ms)', floor: 10, read: (r) => r.stress?.stressMs },
  mountLayouts: { label: 'Layouts, mount', floor: 3, read: (r) => r.burst?.layoutCount },
  updateLayouts: { label: 'Layouts, property changes', floor: 5, read: (r) => r.stress?.layoutCount },
  updateStyles: { label: 'Style recalculations, property changes', floor: 20, read: (r) => r.stress?.recalcStyleCount },
  heapKiB: { label: 'Memory, each (KiB)', floor: 8, read: (r) => r.burst?.heapKiBPerInstance },
  nodes: { label: 'DOM nodes, each', floor: 5, read: (r) => r.burst?.nodesPerInstance },
  listeners: { label: 'Listeners, each', floor: 3, read: (r) => r.burst?.listenersPerInstance },
  gzipKiB: { label: 'Size alone, gzip (KiB)', floor: 1 },
  stressMs: { label: 'Stress time (ms)', floor: 15, read: (r) => r.stressMs },
  cpuMs: { label: 'Main-thread CPU (ms)', floor: 15, read: (r) => r.taskDurationMs },
  peakHeapMb: { label: 'Peak memory (MB)', floor: 2, read: (r) => r.heapPeakMb },
  peakNodes: { label: 'Peak DOM nodes', floor: 200, read: (r) => r.nodesPeak },
};
const COMPONENT_METRICS = ['firstRenderMs', 'mountMs', 'updateMs', 'mountLayouts', 'updateLayouts', 'updateStyles', 'heapKiB', 'nodes', 'listeners'];
const UPDATE_METRICS = new Set(['updateMs', 'updateLayouts', 'updateStyles']);
const SCENARIO_METRICS = ['stressMs', 'cpuMs', 'peakHeapMb', 'peakNodes'];

/** 'better', 'worse' or null: the ranges of the runs must not overlap and the median must move by 10% and the floor. */
export function verdict(metric, before, after) {
  if (!before || !after) return null;
  const difference = after[0] - before[0];
  if (Math.abs(difference) < METRICS[metric].floor || Math.abs(difference) < Math.abs(before[0]) * 0.1) return null;
  if (difference > 0) return after[1] > before[2] ? 'worse' : null;
  return after[2] < before[1] ? 'better' : null;
}

function collect(files, rowsOf, keyOf, metrics) {
  const groups = new Map();
  for (const file of files) for (const row of rowsOf(JSON.parse(fs.readFileSync(file, 'utf8')))) {
    if (row.ok === false || row.timedOut) continue;
    const key = keyOf(row);
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  return Object.fromEntries([...groups].sort(([a], [b]) => (a < b ? -1 : 1)).map(([key, rows]) => [
    key,
    Object.fromEntries(metrics.map((metric) => [metric, spread(rows.map(METRICS[metric].read))]).filter(([, value]) => value)),
  ]));
}

function record(options) {
  const list = (name) => (options[name] ? options[name].split(',') : []);
  if (!/^\d+\.\d+\.\d+$/.test(options.version ?? '')) throw new Error('--version must be an exact version');
  if (!/^[0-9a-f]{40}$/.test(options.commit ?? '')) throw new Error('--commit must be a full commit hash');
  const entry = { version: options.version, commit: options.commit, date: options.date, ...(options.note ? { note: options.note } : {}) };
  if (options.sweep) {
    entry.sweepRuns = list('sweep').length;
    entry.components = collect(list('sweep'), (data) => data.results, (row) => row.tag, COMPONENT_METRICS);
    // Which properties the update rounds changed. Versions are compared on update cost only where these are equal.
    entry.updatedProperties = Object.fromEntries(
      JSON.parse(fs.readFileSync(list('sweep')[0], 'utf8')).results.filter((row) => row.stress?.appliedProps).map((row) => [row.tag, row.stress.appliedProps]),
    );
    entry.confirmedLeaks = Math.max(...list('sweep').map((file) => JSON.parse(fs.readFileSync(file, 'utf8')).summary.confirmedLeaksCount));
  }
  if (options.sizes) {
    const { components } = JSON.parse(fs.readFileSync(options.sizes, 'utf8'));
    const rows = Array.isArray(components) ? components : Object.entries(components).map(([tag, row]) => ({ tag, ...row }));
    entry.gzipKiB = Object.fromEntries(rows.map((row) => [row.tag, row.gzip?.bytes]).filter(([, bytes]) => bytes).map(([tag, bytes]) => [tag, round(bytes / 1024)]));
  }
  if (options.stress) entry.stress = collect(list('stress'), (data) => data.scenarios, (row) => row.id, SCENARIO_METRICS);
  if (options.competitors) {
    const data = JSON.parse(fs.readFileSync(options.competitors, 'utf8'));
    const { cpus, totalMemGb, nodeVersion, browserVersion, graphics, renderer } = data.environment;
    entry.environment = { cpus, totalMemGb, nodeVersion, browserVersion, graphics, renderer };
    entry.competitorRuns = data.runs;
    entry.libraries = data.versions;
    entry.competitors = Object.fromEntries(data.scenarios.filter((row) => !row.timedOut).map((row) => [
      row.id,
      Object.fromEntries(SCENARIO_METRICS.map((metric) => [metric, METRICS[metric].read(row)]).filter(([, value]) => Number.isFinite(value))),
    ]));
    entry.bundlesGzipKiB = Object.fromEntries(data.bundles.map((row) => [row.id, round(row.total.gzipBytes / 1024)]));
  }
  fs.mkdirSync(historyDir, { recursive: true });
  fs.writeFileSync(path.join(historyDir, `${entry.version}.json`), `${JSON.stringify(entry)}\n`);
  console.log(`Recorded ${entry.version}: ${Object.keys(entry.components ?? {}).length} components, ${Object.keys(entry.competitors ?? {}).length} competitor scenarios, ${Object.keys(entry.stress ?? {}).length} stress workloads.`);
}

const byVersion = (a, b) => a.version.localeCompare(b.version, 'en', { numeric: true });
const table = (head, rows) => [`| ${head.join(' | ')} |`, `|${head.map((_, index) => (index ? '---:' : '---')).join('|')}|`, ...rows.map((row) => `| ${row.join(' | ')} |`), ''].join('\n');
const middle = (values) => spread(values)?.[0];
const cell = (value) => (value === undefined || value === null ? 'not measured' : String(value));

export function render(entries) {
  const versions = [...entries].sort(byVersion);
  const out = ['# Benchmark history', '', 'Generated by `node history.mjs render` from `history/*.json`. Lower is better everywhere.', '',
    'A change counts as better or worse only when the median moved by at least 10%, by more than a fixed floor for that',
    'metric, and the runs of the two versions do not overlap at all. Everything else is treated as noise.', '',
    '## All components', ''];
  const swept = versions.filter((entry) => entry.components);
  out.push(table(['Median component', ...swept.map((entry) => entry.version)], [
    ['Components measured', ...swept.map((entry) => Object.keys(entry.components).length)],
    ['Sweep runs', ...swept.map((entry) => entry.sweepRuns)],
    ['Confirmed memory leaks', ...swept.map((entry) => entry.confirmedLeaks)],
    ...COMPONENT_METRICS.map((metric) => [METRICS[metric].label, ...swept.map((entry) => cell(middle(Object.values(entry.components).map((row) => row[metric]?.[0]))))]),
    [METRICS.gzipKiB.label, ...swept.map((entry) => cell(entry.gzipKiB && middle(Object.values(entry.gzipKiB))))],
  ]));
  for (let index = versions.length - 1; index > 0; index -= 1) out.push(...compare(versions[index - 1], versions[index]));
  const compared = versions.filter((entry) => entry.competitors);
  if (compared.length) {
    out.push('## Lyra UI in the competitor workloads', '', 'Stress time in ms, with main-thread CPU time in parentheses. Every library is in `history/*.json`.', '');
    const ids = [...new Set(compared.flatMap((entry) => Object.keys(entry.competitors)))].filter((id) => id.includes('/lyra')).sort();
    out.push(table(['Workload', ...compared.map((entry) => entry.version)], ids.map((id) => [`\`${id}\``, ...compared.map((entry) => { const row = entry.competitors[id]; return row ? `${row.stressMs} (${row.cpuMs})` : 'not measured'; })])));
    out.push('## Lyra UI bundles, gzip KiB', '');
    const bundles = [...new Set(compared.flatMap((entry) => Object.keys(entry.bundlesGzipKiB)))].filter((id) => id.includes('/lyra')).sort();
    out.push(table(['Bundle', ...compared.map((entry) => entry.version)], bundles.map((id) => [`\`${id}\``, ...compared.map((entry) => cell(entry.bundlesGzipKiB[id]))])));
  }
  const stressed = versions.filter((entry) => entry.stress);
  if (stressed.length) {
    out.push('## Stress workloads (10k to 100k rows)', '', 'Stress time in ms.', '');
    const ids = [...new Set(stressed.flatMap((entry) => Object.keys(entry.stress)))].sort();
    out.push(table(['Workload', ...stressed.map((entry) => entry.version)], ids.map((id) => [`\`${id}\``, ...stressed.map((entry) => cell(entry.stress[id]?.stressMs?.[0]))])));
  }
  out.push('## Measured releases', '', ...versions.map((entry) => `- **${entry.version}** (${entry.date}, \`${entry.commit.slice(0, 9)}\`)${entry.note ? `: ${entry.note}` : ''}`), '');
  return out.join('\n');
}

/** False when both versions recorded which properties they changed and the lists differ. */
export function sameUpdates(before, after, tag) {
  const [from, to] = [before.updatedProperties?.[tag], after.updatedProperties?.[tag]];
  return !from || !to || JSON.stringify(from) === JSON.stringify(to);
}

export function changes(before, after) {
  const found = [];
  const add = (group, name, metric, from, to) => { const result = verdict(metric, from, to); if (result) found.push({ group, name, metric, result, from: from[0], to: to[0] }); };
  for (const group of ['components', 'stress']) for (const [name, row] of Object.entries(after[group] ?? {}))
    for (const metric of Object.keys(row)) if (group !== 'components' || !UPDATE_METRICS.has(metric) || sameUpdates(before, after, name)) add(group, name, metric, before[group]?.[name]?.[metric], row[metric]);
  for (const [name, size] of Object.entries(after.gzipKiB ?? {})) { const old = before.gzipKiB?.[name]; if (old) add('size', name, 'gzipKiB', [old, old, old], [size, size, size]); }
  return found.sort((a, b) => Math.abs(Math.log((b.to + 1) / (b.from + 1))) - Math.abs(Math.log((a.to + 1) / (a.from + 1))));
}

function compare(before, after) {
  const comparable = (before.sweepRuns ?? 0) > 1 && (after.sweepRuns ?? 0) > 1;
  const out = [`## ${before.version} to ${after.version}`, ''];
  if (!comparable) return [...out, 'Fewer than two component sweeps in one of the versions, so single components are not compared.', ''];
  const found = changes(before, after);
  const differing = Object.keys(after.components).filter((tag) => before.components[tag] && !sameUpdates(before, after, tag));
  if (differing.length) out.push(`The property changes of ${differing.length} components are not compared, because the two runs changed different properties: ${differing.map((tag) => `\`${tag}\``).join(', ')}.`, '');
  for (const [result, title] of [['worse', 'Worse'], ['better', 'Better']]) {
    const rows = found.filter((item) => item.result === result);
    out.push(`**${title}: ${rows.length}**${rows.length > 40 ? ' (largest 40 shown)' : ''}`, '');
    if (rows.length) out.push(table(['Component or workload', 'Metric', before.version, after.version], rows.slice(0, 40).map((item) => [`\`${item.name}\``, METRICS[item.metric].label, item.from, item.to])));
  }
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [command, ...rest] = process.argv.slice(2);
  if (command === 'record') {
    const options = {};
    for (let index = 0; index < rest.length; index += 2) options[rest[index].replace(/^--/, '')] = rest[index + 1];
    record(options);
  } else if (command === 'render') {
    const entries = fs.readdirSync(historyDir).filter((file) => file.endsWith('.json')).map((file) => JSON.parse(fs.readFileSync(path.join(historyDir, file), 'utf8')));
    fs.writeFileSync(path.join(root, 'HISTORY.md'), render(entries));
    console.log(`HISTORY.md: ${entries.length} versions.`);
  } else throw new Error('Usage: history.mjs record|render');
}
