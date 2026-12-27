import { COMPANION_SCENARIOS } from './companions.js';

const stage = document.getElementById('stage');
const statusEl = document.getElementById('status');

function setStatus(msg) {
  if (statusEl) statusEl.textContent = msg;
}

function oneFrame() {
  return new Promise(resolve => requestAnimationFrame(() => resolve()));
}

function twoFrames() {
  return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
}

function pauseMs(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/** Names that Lyra UI 39 changed; earlier versions know only the former one. */
const nameIn = (el, name, former) => (name in el ? name : former);

function clearStage() {
  stage.innerHTML = '';
}

/**
 * Static-literal dynamic import map so Vite rewrites every workspace specifier cleanly
 * while keeping all imports 100% lazy until measured by each scenario.
 */
const MODULE_LOADERS = {
  'lr-lite-chart': () => import('@aceshooting/lyra-ui/components/lr-lite-chart.js'),
  'lr-chart': () => import('@aceshooting/lyra-ui/components/lr-chart.js'),
  'lr-histogram': () => import('@aceshooting/lyra-ui/components/lr-histogram.js'),
  'lr-histogram-core': () => import('@aceshooting/lyra-ui/components/lr-histogram-core.js'),
  'lr-box-plot': () => import('@aceshooting/lyra-ui/components/lr-box-plot.js'),
  'lr-sparkline': () => import('@aceshooting/lyra-ui/components/lr-sparkline.js'),
  'lr-table': () => import('@aceshooting/lyra-ui/components/lr-table.js'),
  'lr-data-grid': () => import('@aceshooting/lyra-ui/components/lr-data-grid.js'),
  'lr-data-view': () => import('@aceshooting/lyra-ui/components/lr-data-view.js'),
  'lr-document-library': () => import('@aceshooting/lyra-ui/components/lr-document-library.js'),
  'lr-virtual-list': () => import('@aceshooting/lyra-ui/components/lr-virtual-list.js'),
  'lr-tree': () => import('@aceshooting/lyra-ui/components/lr-tree.js'),
  'lr-file-tree': () => import('@aceshooting/lyra-ui/components/lr-file-tree.js'),
  'lr-thread-list': () => import('@aceshooting/lyra-ui/components/lr-thread-list.js'),
  'lr-activity-feed': () => import('@aceshooting/lyra-ui/components/lr-activity-feed.js'),
  'lr-task-list': () => import('@aceshooting/lyra-ui/components/lr-task-list.js'),
  'lr-trace-tree': () => import('@aceshooting/lyra-ui/components/lr-trace-tree.js'),
  'lr-heatmap': () => import('@aceshooting/lyra-ui/components/lr-heatmap.js'),
  'lr-gantt': () => import('@aceshooting/lyra-ui/components/lr-gantt.js'),
  'lr-scheduler': () => import('@aceshooting/lyra-ui/components/lr-scheduler.js'),
  'lr-chat-message': () => import('@aceshooting/lyra-ui/components/lr-chat-message.js'),
  'lr-chat-viewport': () => import('@aceshooting/lyra-ui/components/lr-chat-viewport.js'),
  'lr-markdown': () => import('@aceshooting/lyra-ui/components/lr-markdown.js'),
  'lr-transcript-feed': () => import('@aceshooting/lyra-ui/components/lr-transcript-feed.js'),
  'lr-dialog': () => import('@aceshooting/lyra-ui/components/lr-dialog.js'),
  'lr-map': () => import('@aceshooting/lyra-ui/components/lr-map.js'),
  'lr-flag': () => import('@aceshooting/lyra-ui/components/lr-flag.js'),
  flags: () => import('@aceshooting/lyra-flags'),
  'docx-editor': () => import('@aceshooting/lyra-docs/docx/editor'),
  'xlsx-editor': () => import('@aceshooting/lyra-docs/xlsx/editor'),
  'gen-view': () => import('@aceshooting/lyra-gen/gen-view.js'),
  'gen-devtools': () => import('@aceshooting/lyra-gen/devtools.js'),
  'gen-catalog': () => import('@aceshooting/lyra-gen/catalog.js'),
  'gen-runtime': () => import('@aceshooting/lyra-gen/runtime.js'),
  'live-chat': () => import('@aceshooting/lyra-live/live-chat.js'),
  'live-transports': () => import('@aceshooting/lyra-live/transports.js'),
  'data-preparation': () => import('@aceshooting/lyra-ui/utilities/data-preparation.js'),
  'all-registered': () => import('virtual:lyra-all-registered'),
};

const loadedModules = new Map();

async function importModules(keys) {
  const t0 = performance.now();
  const out = {};
  for (const key of keys) {
    if (!loadedModules.has(key)) {
      const loader = MODULE_LOADERS[key];
      if (!loader) throw new Error(`Unknown module key: ${key}`);
      loadedModules.set(key, await loader());
    }
    out[key] = loadedModules.get(key);
  }
  return {
    importMs: Number((performance.now() - t0).toFixed(2)),
    modules: out,
  };
}

/**
 * Deterministic PRNG so stress datasets are 100% reproducible across runs.
 */
function makeRng(seed = 1337) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function createFrameSampler() {
  let running = false;
  let rafId = 0;
  let lastTs = 0;
  const deltas = [];

  const tick = ts => {
    if (!running) return;
    if (lastTs > 0) {
      deltas.push(ts - lastTs);
    }
    lastTs = ts;
    rafId = requestAnimationFrame(tick);
  };

  return {
    start() {
      running = true;
      lastTs = 0;
      deltas.length = 0;
      rafId = requestAnimationFrame(tick);
    },
    stop() {
      running = false;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = 0;
      if (deltas.length === 0) {
        return {
          count: 0,
          p50Ms: 0,
          p95Ms: 0,
          p99Ms: 0,
          maxFrameMs: 0,
          droppedOver16ms: 0,
          droppedOver50ms: 0,
        };
      }
      const sorted = [...deltas].sort((a, b) => a - b);
      const q = p => Number(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))].toFixed(2));
      return {
        count: sorted.length,
        p50Ms: q(0.5),
        p95Ms: q(0.95),
        p99Ms: q(0.99),
        maxFrameMs: Number(sorted[sorted.length - 1].toFixed(2)),
        droppedOver16ms: sorted.filter(d => d > 20).length,
        droppedOver50ms: sorted.filter(d => d > 50).length,
      };
    },
  };
}

function findScrollable(root, selectors) {
  if (!root) return null;
  const isScrollable = el =>
    Boolean(el) && (el.scrollHeight > el.clientHeight + 2 || el.scrollWidth > el.clientWidth + 2);

  // First prefer any nested lr-virtual-list's real scrollContainer
  const vl = root.querySelector('lr-virtual-list');
  if (vl) {
    const sc = vl.scrollContainer ?? vl.shadowRoot?.querySelector('[part="base"]');
    if (isScrollable(sc)) return sc;
  }

  let fallback = null;
  for (const sel of selectors) {
    const found = root.querySelector(sel);
    if (found) {
      const target = found.localName === 'lr-virtual-list'
        ? (found.scrollContainer ?? found.shadowRoot?.querySelector('[part="base"]') ?? found)
        : found;
      if (isScrollable(target)) return target;
      if (!fallback) fallback = target;
    }
  }
  // Search nested shadow roots one level deep
  for (const el of root.querySelectorAll('*')) {
    if (el.shadowRoot) {
      for (const sel of selectors) {
        const found = el.shadowRoot.querySelector(sel);
        if (found) {
          if (isScrollable(found)) return found;
          if (!fallback) fallback = found;
        }
      }
    }
  }
  return fallback;
}

function countShadowElements(root) {
  if (!root) return 0;
  let count = 0;
  const stack = [root];
  while (stack.length > 0) {
    const node = stack.pop();
    const children = node.children || [];
    for (let i = 0; i < children.length; i++) {
      const child = children[i];
      count++;
      stack.push(child);
      if (child.shadowRoot) stack.push(child.shadowRoot);
    }
  }
  return count;
}

/* ============================ DATA GENERATORS ============================ */

const REGIONS = ['EMEA', 'AMER', 'APAC', 'LATAM'];
const STATUSES = ['active', 'pending', 'archived', 'paused'];
const OWNERS = ['alice', 'bob', 'carol', 'dave', 'erin', 'frank', 'grace', 'heidi'];
const TIERS = ['free', 'pro', 'team', 'enterprise'];

function makeTableRows(count) {
  const rows = new Array(count);
  for (let i = 0; i < count; i++) {
    rows[i] = {
      id: `row-${i}`,
      name: `Service Node ${i}`,
      region: REGIONS[i & 3],
      status: STATUSES[(i >> 2) & 3],
      owner: OWNERS[i & 7],
      latencyMs: (i * 17 + 7) % 450,
      requests: (i * 97 + 13) % 100000,
      score: Number((((i * 29) % 1000) / 10).toFixed(1)),
    };
  }
  return rows;
}

function makeTableColumns() {
  return [
    { key: 'id', label: 'ID', sortable: true, resizable: true, sortValue: r => r.id, cell: r => r.id },
    { key: 'name', label: 'Name', sortable: true, resizable: true, sortValue: r => r.name, cell: r => r.name },
    { key: 'region', label: 'Region', sortable: true, resizable: true, sortValue: r => r.region, cell: r => r.region },
    { key: 'status', label: 'Status', sortable: true, resizable: true, sortValue: r => r.status, cell: r => r.status },
    { key: 'owner', label: 'Owner', sortable: true, resizable: true, sortValue: r => r.owner, cell: r => r.owner },
    {
      key: 'latencyMs',
      label: 'Latency (ms)',
      sortable: true,
      resizable: true,
      align: 'end',
      sortValue: r => r.latencyMs,
      cell: r => String(r.latencyMs),
    },
    {
      key: 'requests',
      label: 'Requests',
      sortable: true,
      resizable: true,
      align: 'end',
      sortValue: r => r.requests,
      cell: r => String(r.requests),
    },
    {
      key: 'score',
      label: 'Score',
      sortable: true,
      resizable: true,
      align: 'end',
      sortValue: r => r.score,
      cell: r => String(r.score),
    },
  ];
}

function makeGrid20Columns() {
  const specs = [
    ['id', 'ID', false],
    ['name', 'Name', true],
    ['region', 'Region', true],
    ['status', 'Status', true],
    ['owner', 'Owner', true],
    ['tier', 'Tier', false],
    ['latencyMs', 'Latency', true],
    ['p99Ms', 'P99', false],
    ['rps', 'RPS', false],
    ['errorRate', 'Err %', false],
    ['cpu', 'CPU %', false],
    ['memMb', 'Mem MB', false],
    ['diskGb', 'Disk GB', false],
    ['netIn', 'Net In', false],
    ['netOut', 'Net Out', false],
    ['costUsd', 'Cost $', false],
    ['score', 'Score', false],
    ['version', 'Version', false],
    ['updatedAt', 'Updated', false],
    ['notes', 'Notes', true],
  ];
  return specs.map(([id, label, editable]) => ({
    id,
    field: id,
    label,
    width: 130,
    sortable: true,
    filterable: true,
    resizable: true,
    editable,
  }));
}

function makeGrid20Rows(count) {
  const rows = new Array(count);
  for (let i = 0; i < count; i++) {
    rows[i] = {
      id: `row-${i}`,
      name: `Cluster Node ${i}`,
      region: REGIONS[i & 3],
      status: STATUSES[(i >> 2) & 3],
      owner: OWNERS[i & 7],
      tier: TIERS[(i >> 3) & 3],
      latencyMs: (i * 19 + 5) % 600,
      p99Ms: ((i * 31 + 11) % 1200) + 20,
      rps: (i * 137) % 85000,
      errorRate: Number((((i * 7) % 500) / 100).toFixed(2)),
      cpu: (i * 13) % 100,
      memMb: 512 + ((i * 257) % 32768),
      diskGb: 20 + ((i * 41) % 2000),
      netIn: (i * 53) % 10000,
      netOut: (i * 67) % 10000,
      costUsd: Number((((i * 43) % 9000) / 10).toFixed(2)),
      score: (i * 23) % 100,
      version: `v${1 + (i % 5)}.${i % 12}.${i % 20}`,
      updatedAt: `2026-06-${String(1 + (i % 28)).padStart(2, '0')}`,
      notes: `Telemetry entry ${i} (${REGIONS[i & 3]})`,
    };
  }
  return rows;
}

function makeFloatSeriesInput(count, seed, revision = 'rev-1') {
  const rng = makeRng(seed);
  const ys = new Float64Array(count);
  let acc = 50;
  for (let i = 0; i < count; i++) {
    acc += (rng() - 0.5) * 4;
    if (acc < 0) acc = 0;
    if (acc > 200) acc = 200;
    ys[i] = acc;
  }
  return {
    revision,
    count,
    read(start, len) {
      const out = new Array(len);
      for (let i = 0; i < len; i++) {
        const idx = start + i;
        out[i] = { x: idx, y: ys[idx] };
      }
      return out;
    },
  };
}

function makeHistogramIndexedInput(count, seed, revision = 'hist-1') {
  const rng = makeRng(seed);
  const vals = new Float64Array(count);
  for (let i = 0; i < count; i++) {
    // Approximate normal distribution (Box-Muller sum of 4 uniforms)
    vals[i] = (rng() + rng() + rng() + rng() - 2) * 25 + 100;
  }
  return {
    revision,
    count,
    read(start, len) {
      const out = new Array(len);
      for (let i = 0; i < len; i++) out[i] = vals[start + i];
      return out;
    },
  };
}

function makeLegacyTreeData(branches, subBranches, leaves, expandRoots = 5) {
  const roots = new Array(branches);
  for (let b = 0; b < branches; b++) {
    const subs = new Array(subBranches);
    for (let s = 0; s < subBranches; s++) {
      const children = new Array(leaves);
      for (let l = 0; l < leaves; l++) {
        children[l] = {
          id: `n-${b}-${s}-${l}`,
          label: `Leaf ${b}.${s}.${l}`,
          description: `Item ${b}/${s}/${l}`,
        };
      }
      subs[s] = {
        id: `n-${b}-${s}`,
        label: `Group ${b}.${s}`,
        expanded: b < expandRoots && s < 2,
        children,
      };
    }
    roots[b] = {
      id: `n-${b}`,
      label: `Root ${b}`,
      expanded: b < expandRoots,
      children: subs,
    };
  }
  return roots;
}

function makeLegacyFileTreeNodes(dirs, subDirs, filesPerDir) {
  const statuses = ['modified', 'added', 'untracked', undefined];
  const roots = new Array(dirs);
  for (let d = 0; d < dirs; d++) {
    const subs = new Array(subDirs);
    for (let s = 0; s < subDirs; s++) {
      const files = new Array(filesPerDir);
      for (let f = 0; f < filesPerDir; f++) {
        const name = `module-${f}.ts`;
        files[f] = {
          path: `pkg-${d}/sub-${s}/${name}`,
          name,
          kind: 'file',
          status: statuses[(d + s + f) & 3],
          additions: (f * 7) % 80,
          deletions: (f * 3) % 30,
        };
      }
      subs[s] = {
        path: `pkg-${d}/sub-${s}`,
        name: `sub-${s}`,
        kind: 'directory',
        children: files,
      };
    }
    roots[d] = {
      path: `pkg-${d}`,
      name: `pkg-${d}`,
      kind: 'directory',
      children: subs,
    };
  }
  return roots;
}

/**
 * Full-source LyraHierarchySource for 15k+ nodes (works for both lr-tree and lr-file-tree).
 */
function makeHierarchySource15k({ mode, revision = 'src-1', filterPrefix = '' }) {
  const ROOTS = 150;
  const SUBS = 10;
  const LEAVES = 9; // 150 * (1 + 10 + 90) = 15,150 total logical nodes
  const nodesByKey = new Map();
  const rootKeys = [];

  for (let r = 0; r < ROOTS; r++) {
    if (filterPrefix && !String(r).includes(filterPrefix)) continue;
    const rKey = mode === 'file' ? `pkg-${r}` : `r-${r}`;
    rootKeys.push(rKey);
    const subKeys = [];
    for (let s = 0; s < SUBS; s++) {
      const sKey = mode === 'file' ? `pkg-${r}/sub-${s}` : `r-${r}-s-${s}`;
      subKeys.push(sKey);
      const leafKeys = [];
      for (let l = 0; l < LEAVES; l++) {
        const lKey = mode === 'file' ? `pkg-${r}/sub-${s}/file-${l}.ts` : `r-${r}-s-${s}-l-${l}`;
        leafKeys.push(lKey);
        nodesByKey.set(lKey, {
          key: lKey,
          parentKey: sKey,
          level: 3,
          position: l + 1,
          setSize: LEAVES,
          childKeys: [],
          value:
            mode === 'file'
              ? { path: lKey, name: `file-${l}.ts`, kind: 'file', additions: l * 3, deletions: l }
              : { id: lKey, label: `Leaf ${r}.${s}.${l}` },
        });
      }
      nodesByKey.set(sKey, {
        key: sKey,
        parentKey: rKey,
        level: 2,
        position: s + 1,
        setSize: SUBS,
        childKeys: leafKeys,
        value:
          mode === 'file'
            ? { path: sKey, name: `sub-${s}`, kind: 'directory' }
            : { id: sKey, label: `Sub ${r}.${s}` },
      });
    }
    nodesByKey.set(rKey, {
      key: rKey,
      parentKey: null,
      level: 1,
      position: rootKeys.length,
      setSize: 0, // filled below
      childKeys: subKeys,
      value:
        mode === 'file'
          ? { path: rKey, name: `pkg-${r}`, kind: 'directory' }
          : { id: rKey, label: `Root ${r}` },
    });
  }
  for (const rk of rootKeys) {
    nodesByKey.get(rk).setSize = rootKeys.length;
  }

  const total = nodesByKey.size;
  const states = new Map();
  let stateSeq = 0;

  function buildVisible(expandedSet, selectedSet) {
    const visible = [];
    const indexByKey = new Map();
    const visit = key => {
      const n = nodesByKey.get(key);
      if (!n) return;
      const expanded = expandedSet.has(key);
      indexByKey.set(key, visible.length);
      visible.push({
        key: n.key,
        value: n.value,
        parentKey: n.parentKey,
        level: n.level,
        position: n.position,
        setSize: n.setSize,
        childCount: n.childKeys.length,
        expanded,
        selected: selectedSet.has(key),
      });
      if (expanded && n.childKeys.length > 0) {
        for (const ck of n.childKeys) visit(ck);
      }
    };
    for (const rk of rootKeys) visit(rk);
    return { visible, indexByKey };
  }

  return {
    revision,
    total,
    sampleKeys: [...nodesByKey.keys()].filter((_, idx) => idx % 997 === 0).slice(0, 15),
    async project(request) {
      const prev = request.state ? states.get(request.state) : null;
      const expanded = new Set(prev ? prev.expanded : rootKeys.slice(0, 8));
      const selected = new Set(prev ? prev.selected : []);
      let focusIndex;
      const act = request.action;
      if (act.type === 'reset') {
        expanded.clear();
        for (const rk of rootKeys.slice(0, 8)) expanded.add(rk);
        selected.clear();
      } else if (act.type === 'toggle') {
        if (act.expanded) expanded.add(act.key);
        else expanded.delete(act.key);
      } else if (act.type === 'reveal') {
        let cur = nodesByKey.get(act.key);
        while (cur && cur.parentKey) {
          expanded.add(cur.parentKey);
          cur = nodesByKey.get(cur.parentKey);
        }
      } else if (act.type === 'select') {
        selected.clear();
        if (act.selected) selected.add(act.key);
      }
      const { visible, indexByKey } = buildVisible(expanded, selected);
      if (act.type === 'reveal' && indexByKey.has(act.key)) {
        focusIndex = indexByKey.get(act.key);
      }
      const token = `st-${revision}-${++stateSeq}`;
      states.set(token, { expanded, selected });
      // Bound retained state history in benchmark source itself
      if (states.size > 16) {
        const oldest = states.keys().next().value;
        states.delete(oldest);
      }
      return {
        state: token,
        total,
        focusIndex,
        rows: {
          count: visible.length,
          itemAt: i => visible[i],
          keyAt: i => visible[i]?.key ?? '',
          indexOfKey: k => (indexByKey.has(String(k)) ? indexByKey.get(String(k)) : -1),
        },
      };
    },
  };
}

/* ============================ EXTREME SCENARIOS ============================ */

function makeLiteChartScenario(id, { type, points, seriesCount = 2 }) {
  return {
    id,
    suite: 'charts',
    label: `lr-lite-chart (${type}, ${(points / 1000).toFixed(0)}k pts × ${seriesCount} + 60-frame stream + resize)`,
    imports: ['lr-lite-chart'],
    async mount(ctx) {
      clearStage();
      const rng = makeRng(points + (type === 'bar' ? 1 : 2));
      const labels = new Array(points);
      const datasets = Array.from({ length: seriesCount }, (_, s) => ({
        label: `Series ${s + 1}`,
        data: new Array(points),
      }));
      for (let i = 0; i < points; i++) {
        labels[i] = `T${i}`;
        for (let s = 0; s < seriesCount; s++) {
          datasets[s].data[i] = Math.round((Math.sin(i * 0.02 + s) * 40 + 50 + rng() * 15) * 10) / 10;
        }
      }

      const wrap = document.createElement('div');
      wrap.style.width = '1100px';
      stage.appendChild(wrap);

      const t0 = performance.now();
      const chart = document.createElement('lr-lite-chart');
      chart.type = type;
      chart.zoomable = true;
      chart.withOverview = true;
      chart.followLatest = true;
      chart.withLegend = true;
      chart.height = '320px';
      chart.labels = labels;
      chart.datasets = datasets;
      wrap.appendChild(chart);
      await chart.updateComplete;
      await twoFrames();
      const mountMs = Number((performance.now() - t0).toFixed(2));

      ctx.wrap = wrap;
      ctx.chart = chart;
      ctx.points = points;
      ctx.seriesCount = seriesCount;
      return {
        mountMs,
        meta: {
          points,
          seriesCount,
          type,
          svgMarks: chart.shadowRoot?.querySelectorAll('svg path, svg rect, svg circle').length ?? 0,
        },
      };
    },
    async stress(ctx) {
      const { chart, wrap, points, seriesCount } = ctx;
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();

      // 60-frame live appendData streaming
      for (let f = 0; f < 60; f++) {
        const vals = Array.from({ length: seriesCount }, (_, s) =>
          Math.round((Math.sin((points + f) * 0.05 + s) * 40 + 55) * 10) / 10,
        );
        chart.appendData(`Live-${f}`, vals, points);
        await chart.updateComplete;
        if (f % 2 === 1) await oneFrame();
      }

      // Zoom window scrub
      const windows = [
        { startIndex: Math.max(0, points - 1000), endIndex: points - 1 },
        { startIndex: Math.floor(points * 0.25), endIndex: Math.floor(points * 0.25) + 800 },
        { startIndex: 0, endIndex: Math.min(points - 1, 500) },
        null,
      ];
      for (const win of windows) {
        chart.xRange = win;
        await chart.updateComplete;
        await oneFrame();
      }

      // Resize churn
      for (const w of [360, 720, 1180, 440, 960, 1100]) {
        wrap.style.width = `${w}px`;
        void chart.offsetWidth;
        await chart.updateComplete;
        await oneFrame();
      }

      const stressMs = Number((performance.now() - t0).toFixed(2));
      const frames = sampler.stop();
      return {
        stressMs,
        frames,
        details: {
          streamFrames: 60,
          zoomSteps: windows.length,
          resizeSteps: 6,
          shadowNodes: countShadowElements(chart.shadowRoot),
        },
      };
    },
  };
}

function makeChartPreparedScenario(id, { points }) {
  return {
    id,
    suite: 'charts',
    label: `lr-chart (prepared ${(points / 1000).toFixed(0)}k pts × 3 series + legend toggle + resize)`,
    imports: ['lr-chart', 'data-preparation'],
    async mount(ctx, mods) {
      clearStage();
      const { prepareLyraSeriesData } = mods['data-preparation'];
      const inputs = [
        { id: 's1', label: 'Primary', input: makeFloatSeriesInput(points, 11, 'r1') },
        { id: 's2', label: 'Secondary', input: makeFloatSeriesInput(points, 22, 'r1') },
        { id: 's3', label: 'Baseline', input: makeFloatSeriesInput(points, 33, 'r1') },
      ];
      const tPrep0 = performance.now();
      const prepared = await prepareLyraSeriesData(inputs, { maxPointsPerSeries: 320 });
      const prepareMs = Number((performance.now() - tPrep0).toFixed(2));

      const wrap = document.createElement('div');
      wrap.style.width = '1100px';
      stage.appendChild(wrap);

      const t0 = performance.now();
      const chart = document.createElement('lr-chart');
      chart.type = 'line';
      chart.area = true;
      chart.withoutAnimation = true;
      chart.height = '340px';
      chart.preparedData = prepared;
      wrap.appendChild(chart);
      await chart.updateComplete;
      await twoFrames();
      // Allow lazy Chart.js canvas draw to settle
      await pauseMs(60);
      await oneFrame();
      const mountMs = Number((performance.now() - t0).toFixed(2));

      ctx.wrap = wrap;
      ctx.chart = chart;
      ctx.prepared = prepared;
      return {
        mountMs,
        meta: {
          points,
          prepareMs,
          hasCanvas: Boolean(chart.shadowRoot?.querySelector('canvas')),
          hasError: Boolean(chart.shadowRoot?.querySelector('[part="error"]')),
        },
      };
    },
    async stress(ctx) {
      const { chart, wrap } = ctx;
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();

      // Series visibility toggles
      const masks = [[0], [1], [0, 2], [2], [], [0, 1], []];
      for (let round = 0; round < 3; round++) {
        for (const mask of masks) {
          chart.hiddenDatasets = mask;
          await chart.updateComplete;
          await oneFrame();
        }
      }

      // Resize churn
      for (const w of [380, 760, 1200, 480, 920, 1100]) {
        wrap.style.width = `${w}px`;
        void chart.offsetWidth;
        await chart.updateComplete;
        await oneFrame();
      }

      const stressMs = Number((performance.now() - t0).toFixed(2));
      const frames = sampler.stop();
      return {
        stressMs,
        frames,
        details: {
          toggleOps: masks.length * 3,
          resizeSteps: 6,
          shadowNodes: countShadowElements(chart.shadowRoot),
        },
      };
    },
  };
}

function makeHistogramRawScenario(id, { tag, valuesCount }) {
  return {
    id,
    suite: 'charts',
    label: `${tag} (${(valuesCount / 1000).toFixed(0)}k raw values + rebinning + appendSamples)`,
    imports: [tag],
    async mount(ctx) {
      clearStage();
      const rng = makeRng(valuesCount + 77);
      const values = new Array(valuesCount);
      for (let i = 0; i < valuesCount; i++) {
        values[i] = (rng() + rng() + rng() + rng() - 2) * 30 + 100;
      }

      const wrap = document.createElement('div');
      wrap.style.width = '1100px';
      stage.appendChild(wrap);

      const t0 = performance.now();
      const hist = document.createElement(tag);
      hist.bins = 40;
      hist.height = '320px';
      if ('withoutAnimation' in hist) hist.withoutAnimation = true;
      hist.values = values;
      wrap.appendChild(hist);
      await hist.updateComplete;
      await twoFrames();
      await pauseMs(50);
      const mountMs = Number((performance.now() - t0).toFixed(2));

      ctx.wrap = wrap;
      ctx.hist = hist;
      ctx.rng = rng;
      return { mountMs, meta: { tag, valuesCount } };
    },
    async stress(ctx) {
      const { hist, wrap, rng } = ctx;
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();

      // Rebinning storm
      for (const b of [15, 50, 100, 200, 80, 25, 60]) {
        hist.bins = b;
        await hist.updateComplete;
        await oneFrame();
      }

      // Rolling appendSamples bursts
      for (let k = 0; k < 10; k++) {
        const batch = new Array(500);
        for (let i = 0; i < 500; i++) batch[i] = (rng() + rng() - 1) * 50 + 110;
        if (typeof hist.appendSamples === 'function') {
          hist.appendSamples(batch, 10000);
        }
        await hist.updateComplete;
        await oneFrame();
      }

      // Resize churn
      for (const w of [400, 900, 1100]) {
        wrap.style.width = `${w}px`;
        void hist.offsetWidth;
        await hist.updateComplete;
        await oneFrame();
      }

      const stressMs = Number((performance.now() - t0).toFixed(2));
      const frames = sampler.stop();
      return {
        stressMs,
        frames,
        details: { rebinSteps: 7, appendBatches: 10, shadowNodes: countShadowElements(hist.shadowRoot) },
      };
    },
  };
}

function makeHistogramPreparedScenario(id, { tag, valuesCount }) {
  return {
    id,
    suite: 'charts',
    label: `${tag} (prepared ${(valuesCount / 1000).toFixed(0)}k values + rebinning)`,
    imports: [tag, 'data-preparation'],
    async mount(ctx, mods) {
      clearStage();
      const { prepareLyraHistogram } = mods['data-preparation'];
      const source = makeHistogramIndexedInput(valuesCount, valuesCount + 99, 'h-rev-1');

      const tPrep0 = performance.now();
      const dist = await prepareLyraHistogram(source, { binCount: 100 });
      const prepareMs = Number((performance.now() - tPrep0).toFixed(2));

      const wrap = document.createElement('div');
      wrap.style.width = '1100px';
      stage.appendChild(wrap);

      const t0 = performance.now();
      const hist = document.createElement(tag);
      hist.height = '320px';
      if ('withoutAnimation' in hist) hist.withoutAnimation = true;
      hist.distribution = dist;
      wrap.appendChild(hist);
      await hist.updateComplete;
      await twoFrames();
      await pauseMs(50);
      const mountMs = Number((performance.now() - t0).toFixed(2));

      ctx.wrap = wrap;
      ctx.hist = hist;
      ctx.source = source;
      ctx.prepareLyraHistogram = prepareLyraHistogram;
      return { mountMs, meta: { tag, valuesCount, prepareMs, bins: dist.binCounts.length } };
    },
    async stress(ctx) {
      const { hist, source, prepareLyraHistogram, wrap } = ctx;
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();

      for (const binCount of [50, 200, 400, 120]) {
        const nextDist = await prepareLyraHistogram(source, { binCount });
        hist.distribution = nextDist;
        await hist.updateComplete;
        await oneFrame();
      }

      for (const w of [420, 1100]) {
        wrap.style.width = `${w}px`;
        void hist.offsetWidth;
        await hist.updateComplete;
        await oneFrame();
      }

      const stressMs = Number((performance.now() - t0).toFixed(2));
      const frames = sampler.stop();
      return {
        stressMs,
        frames,
        details: { rebinPrepPasses: 4, shadowNodes: countShadowElements(hist.shadowRoot) },
      };
    },
  };
}

function makeTableScenario(id, { rowsCount }) {
  return {
    id,
    suite: 'tables',
    label: `lr-table (${(rowsCount / 1000).toFixed(0)}k rows: sort/filter/scroll/select-all/resize)`,
    imports: ['lr-table'],
    async mount(ctx) {
      clearStage();
      const rows = makeTableRows(rowsCount);
      const cols = makeTableColumns();

      const t0 = performance.now();
      const tbl = document.createElement('lr-table');
      tbl.style.display = 'block';
      tbl.style.setProperty('--lr-table-max-height', '480px');
      tbl.maxRows = rowsCount;
      tbl.pageSize = 100;
      tbl.filterable = true;
      tbl.selectionMode = 'multiple';
      tbl.rowKey = r => r.id;
      tbl.columns = cols;
      tbl.rows = rows;
      stage.appendChild(tbl);
      await tbl.updateComplete;
      await twoFrames();
      const mountMs = Number((performance.now() - t0).toFixed(2));

      ctx.tbl = tbl;
      ctx.rows = rows;
      return {
        mountMs,
        meta: {
          rowsCount,
          renderedRows: tbl.shadowRoot?.querySelectorAll('tbody tr').length ?? 0,
          truncated: Boolean(tbl.rowsTruncated),
        },
      };
    },
    async stress(ctx) {
      const { tbl, rows } = ctx;
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();

      // 1. Sort flips
      const sorts = [
        ['latencyMs', 'desc'],
        ['latencyMs', 'asc'],
        ['name', 'desc'],
        ['requests', 'desc'],
      ];
      for (const [key, dir] of sorts) {
        tbl.sortKey = key;
        tbl.sortDir = dir;
        await tbl.updateComplete;
        await oneFrame();
      }

      // 2. Filter typing storm
      const queries = ['s', 'se', 'ser', 'service', 'service node 4', 'service node 42', '', 'emea', 'amer', 'pending', ''];
      for (const q of queries) {
        tbl[nameIn(tbl, 'query', 'filterText')] = q;
        await tbl.updateComplete;
        await oneFrame();
      }

      // 3. Scroll sweep + pagination hops
      const scroller = findScrollable(tbl.shadowRoot, ['[part="base"]', '.table-wrap', 'div']);
      if (scroller) {
        for (let step = 1; step <= 16; step++) {
          scroller.scrollTop = step * 180;
          scroller.dispatchEvent(new Event('scroll'));
          await oneFrame();
        }
        scroller.scrollTop = 0;
      }
      for (const p of [2, 5, 10, 1]) {
        tbl.page = p;
        await tbl.updateComplete;
        await oneFrame();
      }

      // 4. Select-all & deselect
      tbl.selectedRowKeys = new Set(rows.map(r => r.id));
      await tbl.updateComplete;
      await oneFrame();
      // A Set up to 38.x, a list since 39.0.0.
      const selectedCount = tbl.selectedRowKeys?.size ?? tbl.selectedRowKeys?.length ?? 0;
      tbl.selectedRowKeys = new Set();
      await tbl.updateComplete;
      await oneFrame();

      // 5. Column resize via keyboard on resize-handle
      const handle = tbl.shadowRoot?.querySelector('[part="resize-handle"]');
      let resizeSteps = 0;
      if (handle) {
        for (let i = 0; i < 6; i++) {
          handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', shiftKey: true, bubbles: true, composed: true }));
          await tbl.updateComplete;
          resizeSteps++;
        }
        for (let i = 0; i < 6; i++) {
          handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', shiftKey: true, bubbles: true, composed: true }));
          await tbl.updateComplete;
          resizeSteps++;
        }
        await oneFrame();
      }

      const stressMs = Number((performance.now() - t0).toFixed(2));
      const frames = sampler.stop();
      return {
        stressMs,
        frames,
        details: {
          sorts: sorts.length,
          filterSteps: queries.length,
          selectedCount,
          resizeSteps,
          renderedRows: tbl.shadowRoot?.querySelectorAll('tbody tr').length ?? 0,
          shadowNodes: countShadowElements(tbl.shadowRoot),
        },
      };
    },
  };
}

function makeDataGridScenario(id, { rowsCount }) {
  return {
    id,
    suite: 'tables',
    label: `lr-data-grid (${(rowsCount / 1000).toFixed(0)}k × 20 cols: virtual scroll + sort + filter + edit)`,
    imports: ['lr-data-grid'],
    async mount(ctx) {
      clearStage();
      const rows = makeGrid20Rows(rowsCount);
      const cols = makeGrid20Columns();

      const t0 = performance.now();
      const grid = document.createElement('lr-data-grid');
      grid.style.display = 'block';
      grid.style.width = '1120px';
      grid.style.height = '520px';
      grid.style.setProperty('--max-height', '520px');
      grid.maxRows = rowsCount;
      grid.rowKey = 'id';
      grid.editable = true;
      grid.withSearch = true;
      grid.selectable = 'multiple';
      grid.columns = cols;
      grid.data = rows;
      stage.appendChild(grid);
      await grid.updateComplete;
      await twoFrames();
      const mountMs = Number((performance.now() - t0).toFixed(2));

      ctx.grid = grid;
      ctx.rows = rows;
      return {
        mountMs,
        meta: {
          rowsCount,
          colsCount: cols.length,
          renderedRows: grid.shadowRoot?.querySelectorAll('[part="row"], [role="row"]').length ?? 0,
          truncated: Boolean(grid.dataTruncated),
        },
      };
    },
    async stress(ctx) {
      const { grid } = ctx;
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();

      // 1. Virtual scroll sweep (vertical + horizontal)
      const scroller = findScrollable(grid.shadowRoot, [
        '[part="scroll-container"]',
        '[part="viewport"]',
        '[part="body"]',
        '[part="base"]',
      ]);
      let maxRenderedRows = 0;
      if (scroller) {
        const maxY = Math.max(2000, scroller.scrollHeight - scroller.clientHeight);
        for (let step = 1; step <= 35; step++) {
          scroller.scrollTop = Math.floor((maxY * step) / 35);
          scroller.dispatchEvent(new Event('scroll'));
          await grid.updateComplete;
          const cnt = grid.shadowRoot?.querySelectorAll('[part="row"], [role="row"]').length ?? 0;
          if (cnt > maxRenderedRows) maxRenderedRows = cnt;
          if (step % 2 === 0) await oneFrame();
        }
        // Horizontal column virtualization sweep across 20 columns
        const maxX = Math.max(600, scroller.scrollWidth - scroller.clientWidth);
        for (let step = 1; step <= 10; step++) {
          scroller.scrollLeft = Math.floor((maxX * step) / 10);
          scroller.dispatchEvent(new Event('scroll'));
          await grid.updateComplete;
          await oneFrame();
        }
        scroller.scrollTop = 0;
        scroller.scrollLeft = 0;
        scroller.dispatchEvent(new Event('scroll'));
        await grid.updateComplete;
      }

      // 2. Multi-sort churn
      const sorts = [
        [{ id: 'latencyMs', desc: true }],
        [
          { id: 'region', desc: false },
          { id: 'rps', desc: true },
        ],
        [{ id: 'name', desc: true }],
        [],
      ];
      for (const s of sorts) {
        grid.sort = s;
        await grid.updateComplete;
        await oneFrame();
      }

      // 3. Global search + column filter churn
      for (const term of ['node 1', 'node 12', 'node 123', 'emea', '']) {
        grid[nameIn(grid, 'query', 'searchTerm')] = term;
        await grid.updateComplete;
        await oneFrame();
      }
      grid.filters = [{ id: 'region', value: 'EMEA' }];
      await grid.updateComplete;
      await oneFrame();
      grid.filters = [];
      await grid.updateComplete;
      await oneFrame();

      // 4. Inline edit + paste + undo/redo churn
      let editsDone = 0;
      if (typeof grid.startEditing === 'function') {
        if (grid.startEditing('row-0', 'name')) {
          await grid.updateComplete;
          grid.stopEditing?.({ cancel: true });
          await grid.updateComplete;
          editsDone++;
        }
      }
      if (typeof grid.pasteText === 'function') {
        const pasted = grid.pasteText('Edited-0\tEMEA\nEdited-1\tAMER\nEdited-2\tAPAC');
        await grid.updateComplete;
        editsDone += pasted || 0;
        grid.undo?.();
        await grid.updateComplete;
        grid.redo?.();
        await grid.updateComplete;
      }
      await oneFrame();

      const stressMs = Number((performance.now() - t0).toFixed(2));
      const frames = sampler.stop();
      return {
        stressMs,
        frames,
        details: {
          maxRenderedRows,
          editsDone,
          shadowNodes: countShadowElements(grid.shadowRoot),
        },
      };
    },
  };
}

function makeVirtualListScenario(id, { count }) {
  return {
    id,
    suite: 'lists',
    label: `lr-virtual-list (${(count / 1000).toFixed(0)}k items rapid scroll + source replace + DOM cap)`,
    imports: ['lr-virtual-list'],
    async mount(ctx) {
      clearStage();
      const makeSource = rev => ({
        count,
        itemAt(index) {
          return {
            id: `v-${rev}-${index}`,
            title: `Stream Entry #${index} (rev ${rev})`,
            region: REGIONS[index & 3],
            value: (index * 37) % 10000,
          };
        },
        keyAt(index) {
          return `v-${index}`;
        },
        indexOfKey(key) {
          const m = String(key).match(/^v-(\d+)$/);
          if (!m) return -1;
          const idx = Number(m[1]);
          return idx >= 0 && idx < count ? idx : -1;
        },
      });

      const t0 = performance.now();
      const vl = document.createElement('lr-virtual-list');
      vl.style.display = 'block';
      vl.style.height = '520px';
      vl.style.width = '900px';
      vl.rowHeight = 40;
      vl.renderItem = item => {
        const row = document.createElement('div');
        row.textContent = `${item.title} — ${item.region} (${item.value})`;
        return row;
      };
      vl.source = makeSource(1);
      stage.appendChild(vl);
      await vl.updateComplete;
      await twoFrames();
      const mountMs = Number((performance.now() - t0).toFixed(2));

      ctx.vl = vl;
      ctx.makeSource = makeSource;
      ctx.count = count;
      return {
        mountMs,
        meta: {
          count,
          initialDomRows: vl.shadowRoot?.querySelectorAll('[part="item"], [role="listitem"]').length ?? 0,
        },
      };
    },
    async stress(ctx) {
      const { vl, makeSource, count } = ctx;
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();

      const scroller = findScrollable(vl.shadowRoot, ['[part="base"]', '[part="viewport"]']) || vl;
      const totalH = Math.max(count * 40 - 520, 1000);
      let maxRenderedRows = 0;

      // 60 rapid scroll sweeps across the full virtual range
      for (let step = 1; step <= 60; step++) {
        const frac = step <= 40 ? step / 40 : step <= 50 ? 1 - (step - 40) / 10 : ((step * 17) % 100) / 100;
        scroller.scrollTop = Math.floor(totalH * frac);
        scroller.dispatchEvent(new Event('scroll'));
        await vl.updateComplete;
        const cnt = vl.shadowRoot?.querySelectorAll('[part="item"], [role="listitem"]').length ?? 0;
        if (cnt > maxRenderedRows) maxRenderedRows = cnt;
        if (step % 2 === 0) await oneFrame();
      }

      // 5 full source replacements while scrolled mid-list
      scroller.scrollTop = Math.floor(totalH * 0.5);
      scroller.dispatchEvent(new Event('scroll'));
      await vl.updateComplete;
      for (let rev = 2; rev <= 6; rev++) {
        vl.source = makeSource(rev);
        await vl.updateComplete;
        await oneFrame();
      }

      const stressMs = Number((performance.now() - t0).toFixed(2));
      const frames = sampler.stop();
      return {
        stressMs,
        frames,
        details: {
          scrollSteps: 60,
          sourceReplacements: 5,
          maxRenderedRows,
          shadowNodes: countShadowElements(vl.shadowRoot),
        },
      };
    },
  };
}

export const SCENARIOS = [
  /* ===================== SUITE 1: CHARTS (EXTREME) ===================== */
  makeLiteChartScenario('charts/lite-chart-bar-10k', { type: 'bar', points: 10000, seriesCount: 2 }),
  makeLiteChartScenario('charts/lite-chart-line-50k', { type: 'line', points: 50000, seriesCount: 2 }),
  makeLiteChartScenario('charts/lite-chart-line-100k', { type: 'line', points: 100000, seriesCount: 2 }),
  makeChartPreparedScenario('charts/chart-prepared-100k', { points: 100000 }),
  makeChartPreparedScenario('charts/chart-prepared-250k', { points: 250000 }),
  makeHistogramRawScenario('charts/histogram-100k-raw', { tag: 'lr-histogram', valuesCount: 100000 }),
  makeHistogramPreparedScenario('charts/histogram-500k-prepared', { tag: 'lr-histogram', valuesCount: 500000 }),
  makeHistogramRawScenario('charts/histogram-core-100k-raw', { tag: 'lr-histogram-core', valuesCount: 100000 }),
  makeHistogramPreparedScenario('charts/histogram-core-500k-prepared', { tag: 'lr-histogram-core', valuesCount: 500000 }),

  {
    id: 'charts/box-plot-50k',
    suite: 'charts',
    label: 'lr-box-plot (50k values -> 50 groups × 4 series + toggles + updates)',
    imports: ['lr-box-plot'],
    async mount(ctx) {
      clearStage();
      const rng = makeRng(50000);
      const groups = 50;
      const seriesCount = 4;
      const samplesPerBox = Math.floor(50000 / (groups * seriesCount));
      const summarize = offset => {
        const labels = Array.from({ length: groups }, (_, g) => `Group ${g + 1}`);
        const datasets = Array.from({ length: seriesCount }, (_, s) => ({
          label: `Cluster ${s + 1}`,
          data: Array.from({ length: groups }, (_, g) => {
            const arr = new Float64Array(samplesPerBox);
            for (let i = 0; i < samplesPerBox; i++) {
              arr[i] = (rng() + rng()) * 40 + g * 0.5 + s * 5 + offset;
            }
            arr.sort();
            return {
              min: arr[0],
              q1: arr[Math.floor(samplesPerBox * 0.25)],
              median: arr[Math.floor(samplesPerBox * 0.5)],
              q3: arr[Math.floor(samplesPerBox * 0.75)],
              max: arr[samplesPerBox - 1],
            };
          }),
        }));
        return { labels, datasets };
      };

      const initial = summarize(0);
      const wrap = document.createElement('div');
      wrap.style.width = '1100px';
      stage.appendChild(wrap);

      const t0 = performance.now();
      const bp = document.createElement('lr-box-plot');
      bp.withLegend = true;
      bp.height = '340px';
      bp.labels = initial.labels;
      bp.datasets = initial.datasets;
      wrap.appendChild(bp);
      await bp.updateComplete;
      await twoFrames();
      await pauseMs(60);
      const mountMs = Number((performance.now() - t0).toFixed(2));

      ctx.bp = bp;
      ctx.wrap = wrap;
      ctx.summarize = summarize;
      return {
        mountMs,
        meta: { rawObservations: 50000, groups, seriesCount, hasCanvas: Boolean(bp.shadowRoot?.querySelector('canvas')) },
      };
    },
    async stress(ctx) {
      const { bp, wrap, summarize } = ctx;
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();

      for (const mask of [[0], [1, 2], [3], [], [0, 2], []]) {
        bp.hiddenDatasets = mask;
        await bp.updateComplete;
        await oneFrame();
      }
      for (let u = 1; u <= 5; u++) {
        const next = summarize(u * 3);
        bp.datasets = next.datasets;
        await bp.updateComplete;
        await oneFrame();
      }
      for (const w of [400, 900, 1100]) {
        wrap.style.width = `${w}px`;
        void bp.offsetWidth;
        await bp.updateComplete;
        await oneFrame();
      }

      const stressMs = Number((performance.now() - t0).toFixed(2));
      const frames = sampler.stop();
      return { stressMs, frames, details: { updates: 5, shadowNodes: countShadowElements(bp.shadowRoot) } };
    },
  },

  {
    id: 'charts/sparkline-50k-and-500-grid',
    suite: 'charts',
    label: 'lr-sparkline (50k single series + 500 sparklines grid mount & live update)',
    imports: ['lr-sparkline'],
    async mount(ctx) {
      clearStage();
      const rng = makeRng(4242);
      const big50k = new Array(50000);
      for (let i = 0; i < 50000; i++) big50k[i] = Math.sin(i * 0.01) * 50 + 60 + rng() * 10;

      const t0 = performance.now();
      const hero = document.createElement('lr-sparkline');
      hero.style.display = 'block';
      hero.style.width = '1100px';
      hero.style.height = '64px';
      hero[nameIn(hero, 'fillStyle', 'appearance')] = 'gradient';
      hero.curve = 'linear';
      hero.values = big50k;
      stage.appendChild(hero);

      const grid = document.createElement('div');
      grid.className = 'sparkline-grid';
      const sparks = new Array(500);
      const appearances = ['gradient', 'line', 'solid'];
      const frag = document.createDocumentFragment();
      for (let i = 0; i < 500; i++) {
        const sp = document.createElement('lr-sparkline');
        sp[nameIn(sp, 'fillStyle', 'appearance')] = appearances[i % 3];
        sp.mark = i % 5 === 0 ? 'bar' : 'line';
        const arr = new Array(120);
        for (let k = 0; k < 120; k++) arr[k] = Math.sin((k + i) * 0.15) * 30 + 50;
        sp.values = arr;
        sparks[i] = sp;
        frag.appendChild(sp);
      }
      grid.appendChild(frag);
      stage.appendChild(grid);
      await hero.updateComplete;
      await Promise.all(sparks.map(s => s.updateComplete));
      await twoFrames();
      const mountMs = Number((performance.now() - t0).toFixed(2));

      ctx.hero = hero;
      ctx.sparks = sparks;
      ctx.big50k = big50k;
      return { mountMs, meta: { heroPoints: 50000, gridCount: 500 } };
    },
    async stress(ctx) {
      const { hero, sparks } = ctx;
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();

      for (let tick = 1; tick <= 5; tick++) {
        // Update 50k hero sparkline
        const nextBig = new Array(50000);
        for (let i = 0; i < 50000; i++) nextBig[i] = Math.sin((i + tick * 20) * 0.01) * 50 + 60;
        hero.values = nextBig;

        // Update all 500 grid sparklines
        for (let i = 0; i < sparks.length; i++) {
          const arr = new Array(120);
          for (let k = 0; k < 120; k++) arr[k] = Math.sin((k + i + tick) * 0.15) * 30 + 50;
          sparks[i].values = arr;
        }
        await hero.updateComplete;
        await Promise.all(sparks.map(s => s.updateComplete));
        await oneFrame();
      }

      const stressMs = Number((performance.now() - t0).toFixed(2));
      const frames = sampler.stop();
      return { stressMs, frames, details: { ticks: 5, sparklinesUpdated: 501 } };
    },
  },

  /* ===================== SUITE 2: TABLES & DATA GRIDS (EXTREME) ===================== */
  makeTableScenario('tables/table-5k', { rowsCount: 5000 }),
  makeTableScenario('tables/table-25k', { rowsCount: 25000 }),
  makeDataGridScenario('tables/data-grid-10k-x20', { rowsCount: 10000 }),
  makeDataGridScenario('tables/data-grid-50k-x20', { rowsCount: 50000 }),

  {
    id: 'tables/data-view-5k',
    suite: 'tables',
    label: 'lr-data-view (5k items: view-switch + value-column + filter/sort churn)',
    imports: ['lr-data-view'],
    async mount(ctx) {
      clearStage();
      const rows = Array.from({ length: 5000 }, (_, i) => ({
        service: `svc-${i}`,
        region: REGIONS[i & 3],
        revenue: 100 + ((i * 73) % 50000),
        cost: 50 + ((i * 31) % 25000),
        requests: 1000 + ((i * 193) % 90000),
      }));
      const columns = [
        { id: 'service', label: 'Service', type: 'text' },
        { id: 'region', label: 'Region', type: 'text' },
        { id: 'revenue', label: 'Revenue', type: 'number' },
        { id: 'cost', label: 'Cost', type: 'number' },
        { id: 'requests', label: 'Requests', type: 'number' },
      ];

      const t0 = performance.now();
      const dv = document.createElement('lr-data-view');
      dv.label = 'Service Telemetry';
      dv.views = ['table', 'bar', 'pie'];
      dv.valueColumn = 'revenue';
      dv.columns = columns;
      dv.rows = rows;
      stage.appendChild(dv);
      await dv.updateComplete;
      await twoFrames();
      const mountMs = Number((performance.now() - t0).toFixed(2));

      ctx.dv = dv;
      ctx.rows = rows;
      return { mountMs, meta: { rows: rows.length, activeView: dv.activeView } };
    },
    async stress(ctx) {
      const { dv, rows } = ctx;
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();

      for (let cycle = 0; cycle < 4; cycle++) {
        for (const v of ['bar', 'pie', 'table']) {
          dv.view = v;
          await dv.updateComplete;
          await oneFrame();
        }
      }
      dv.view = 'bar';
      await dv.updateComplete;
      for (const col of ['cost', 'requests', 'revenue']) {
        dv.valueColumn = col;
        await dv.updateComplete;
        await oneFrame();
      }
      // Filtered & sorted reassignments
      const filtered = rows.filter(r => r.region === 'EMEA');
      dv.rows = filtered;
      await dv.updateComplete;
      await oneFrame();
      dv.rows = [...rows].sort((a, b) => b.revenue - a.revenue);
      await dv.updateComplete;
      await oneFrame();
      dv.rows = rows;
      await dv.updateComplete;
      await oneFrame();

      const stressMs = Number((performance.now() - t0).toFixed(2));
      const frames = sampler.stop();
      return { stressMs, frames, details: { viewSwitches: 12, shadowNodes: countShadowElements(dv.shadowRoot) } };
    },
  },

  {
    id: 'tables/document-library-5k',
    suite: 'tables',
    label: 'lr-document-library (5k docs: search + tag filter + sort + bulk select)',
    imports: ['lr-document-library'],
    async mount(ctx) {
      clearStage();
      const freshnessVals = ['fresh', 'aging', 'stale'];
      const tagPool = Array.from({ length: 80 }, (_, i) => `tag-${i}`);
      const baseTs = Date.UTC(2026, 0, 1);
      const docs = Array.from({ length: 5000 }, (_, i) => ({
        id: `doc-${i}`,
        name: `Specification Document ${i} (${REGIONS[i & 3]})`,
        version: `v${1 + (i % 10)}.${i % 5}`,
        owner: OWNERS[i & 7],
        updatedAt: new Date(baseTs + i * 3600000),
        freshness: freshnessVals[i % 3],
        tags: [tagPool[i % 80], tagPool[(i * 7) % 80], i % 4 === 0 ? 'finance' : 'eng'],
      }));

      const t0 = performance.now();
      const dl = document.createElement('lr-document-library');
      dl.label = 'Knowledge Corpus';
      dl.documents = docs;
      stage.appendChild(dl);
      await dl.updateComplete;
      await twoFrames();
      const mountMs = Number((performance.now() - t0).toFixed(2));

      ctx.dl = dl;
      ctx.docs = docs;
      return { mountMs, meta: { docs: docs.length, truncated: dl.documentsTruncated } };
    },
    async stress(ctx) {
      const { dl, docs } = ctx;
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();

      for (const term of ['spec', 'spec 4', 'specification document 42', 'emea', '']) {
        dl[nameIn(dl, 'query', 'searchTerm')] = term;
        await dl.updateComplete;
        await oneFrame();
      }
      for (const tf of [['finance'], ['finance', 'tag-0'], ['eng'], []]) {
        dl.tagFilter = tf;
        await dl.updateComplete;
        await oneFrame();
      }
      for (const [key, dir] of [
        ['updatedAt', 'desc'],
        ['owner', 'asc'],
        ['freshness', 'desc'],
        ['name', 'asc'],
      ]) {
        dl.sortKey = key;
        dl.sortDir = dir;
        await dl.updateComplete;
        await oneFrame();
      }
      dl.selectedDocumentIds = docs.slice(0, 500).map(d => d.id);
      await dl.updateComplete;
      await oneFrame();
      dl.selectedDocumentIds = [];
      await dl.updateComplete;
      await oneFrame();

      const stressMs = Number((performance.now() - t0).toFixed(2));
      const frames = sampler.stop();
      return { stressMs, frames, details: { shadowNodes: countShadowElements(dl.shadowRoot) } };
    },
  },

  /* ===================== SUITE 3: LISTS, TREES & SCHEDULING (EXTREME) ===================== */
  makeVirtualListScenario('lists/virtual-list-50k', { count: 50000 }),
  makeVirtualListScenario('lists/virtual-list-100k', { count: 100000 }),

  {
    id: 'lists/tree-5k',
    suite: 'lists',
    label: 'lr-tree (5k legacy nodes: expandAll/collapseAll storm + filter churn)',
    imports: ['lr-tree'],
    async mount(ctx) {
      clearStage();
      const data = makeLegacyTreeData(50, 10, 9, 5); // 50 + 500 + 4500 = 5050 nodes

      const t0 = performance.now();
      const tree = document.createElement('lr-tree');
      tree.style.display = 'block';
      tree.style.maxHeight = '520px';
      tree.style.overflow = 'auto';
      tree.maxNodes = 5500;
      tree.selection = 'multiple';
      tree.data = data;
      stage.appendChild(tree);
      await tree.updateComplete;
      await twoFrames();
      const mountMs = Number((performance.now() - t0).toFixed(2));

      ctx.tree = tree;
      ctx.data = data;
      return { mountMs, meta: { logicalNodes: 5050, truncated: Boolean(tree.dataTruncated) } };
    },
    async stress(ctx) {
      const { tree, data } = ctx;
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();

      // Expand/collapse storm
      if (typeof tree.expandAll === 'function') {
        await tree.expandAll();
        await tree.updateComplete;
        await oneFrame();
      }
      const expandedItems = tree.querySelectorAll('lr-tree-item').length + (tree.shadowRoot?.querySelectorAll('lr-tree-item').length ?? 0);
      if (typeof tree.collapseAll === 'function') {
        await tree.collapseAll();
        await tree.updateComplete;
        await oneFrame();
      }

      // Filter churn by replacing data with filtered subsets
      for (const mod of [2, 5, 10, 3, 1]) {
        tree.data = mod === 1 ? data : data.filter((_, idx) => idx % mod === 0);
        await tree.updateComplete;
        await oneFrame();
      }

      const stressMs = Number((performance.now() - t0).toFixed(2));
      const frames = sampler.stop();
      return {
        stressMs,
        frames,
        details: { expandedItems, shadowNodes: countShadowElements(tree.shadowRoot) },
      };
    },
  },

  {
    id: 'lists/tree-15k-source',
    suite: 'lists',
    label: 'lr-tree (15k treeSource: revealSourceKey + virtual scroll + filter churn)',
    imports: ['lr-tree'],
    async mount(ctx) {
      clearStage();
      const src = makeHierarchySource15k({ mode: 'tree', revision: 't15k-1' });

      const t0 = performance.now();
      const tree = document.createElement('lr-tree');
      tree.style.display = 'block';
      tree.style.height = '520px';
      tree.treeSource = src;
      stage.appendChild(tree);
      await tree.updateComplete;
      await twoFrames();
      await pauseMs(40);
      const mountMs = Number((performance.now() - t0).toFixed(2));

      ctx.tree = tree;
      ctx.src = src;
      return { mountMs, meta: { totalLogicalNodes: src.total } };
    },
    async stress(ctx) {
      const { tree, src } = ctx;
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();

      // Expand/reveal deep nodes across the 15k hierarchy
      let revealed = 0;
      if (typeof tree.revealSourceKey === 'function') {
        for (const key of src.sampleKeys.slice(0, 10)) {
          const ok = await tree.revealSourceKey(key);
          if (ok) revealed++;
          await tree.updateComplete;
          await oneFrame();
        }
      }

      // Virtual scroll sweep
      const scroller = findScrollable(tree.shadowRoot, ['[part="base"]', '[part="viewport"]', '[part="source-list"]']);
      if (scroller) {
        const maxY = Math.max(1000, scroller.scrollHeight - scroller.clientHeight);
        for (let step = 1; step <= 25; step++) {
          scroller.scrollTop = Math.floor((maxY * step) / 25);
          scroller.dispatchEvent(new Event('scroll'));
          await tree.updateComplete;
          if (step % 2 === 0) await oneFrame();
        }
      }

      // Filter/revision churn
      for (const [idx, prefix] of ['1', '4', '9', ''].entries()) {
        tree.treeSource = makeHierarchySource15k({ mode: 'tree', revision: `t15k-f-${idx}`, filterPrefix: prefix });
        await tree.updateComplete;
        await oneFrame();
      }

      const stressMs = Number((performance.now() - t0).toFixed(2));
      const frames = sampler.stop();
      return {
        stressMs,
        frames,
        details: { revealed, shadowNodes: countShadowElements(tree.shadowRoot) },
      };
    },
  },

  {
    id: 'lists/file-tree-5k',
    suite: 'lists',
    label: 'lr-file-tree (5k legacy nodes: expandAll/collapseAll + revealPath + filter)',
    imports: ['lr-file-tree'],
    async mount(ctx) {
      clearStage();
      const nodes = makeLegacyFileTreeNodes(50, 10, 9);

      const t0 = performance.now();
      const ft = document.createElement('lr-file-tree');
      ft.style.display = 'block';
      ft.style.maxHeight = '520px';
      ft.style.overflow = 'auto';
      ft.maxNodes = 5500;
      ft.nodes = nodes;
      stage.appendChild(ft);
      await ft.updateComplete;
      await twoFrames();
      const mountMs = Number((performance.now() - t0).toFixed(2));

      ctx.ft = ft;
      ctx.nodes = nodes;
      return { mountMs, meta: { logicalNodes: 5050, truncated: Boolean(ft.dataTruncated) } };
    },
    async stress(ctx) {
      const { ft, nodes } = ctx;
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();

      for (const p of ['pkg-0/sub-0/module-4.ts', 'pkg-12/sub-5/module-8.ts', 'pkg-49/sub-9/module-8.ts']) {
        await ft.revealPath?.(p);
        await ft.updateComplete;
        await oneFrame();
      }
      await ft.expandAll?.();
      await ft.updateComplete;
      await oneFrame();
      await ft.collapseAll?.();
      await ft.updateComplete;
      await oneFrame();

      for (const mod of [2, 5, 1]) {
        ft.nodes = mod === 1 ? nodes : nodes.filter((_, idx) => idx % mod === 0);
        await ft.updateComplete;
        await oneFrame();
      }

      const stressMs = Number((performance.now() - t0).toFixed(2));
      const frames = sampler.stop();
      return { stressMs, frames, details: { shadowNodes: countShadowElements(ft.shadowRoot) } };
    },
  },

  {
    id: 'lists/file-tree-15k-source',
    suite: 'lists',
    label: 'lr-file-tree (15k treeSource: revealSourceKey + virtual scroll + filter churn)',
    imports: ['lr-file-tree'],
    async mount(ctx) {
      clearStage();
      const src = makeHierarchySource15k({ mode: 'file', revision: 'ft15k-1' });

      const t0 = performance.now();
      const ft = document.createElement('lr-file-tree');
      ft.style.display = 'block';
      ft.style.height = '520px';
      ft.treeSource = src;
      stage.appendChild(ft);
      await ft.updateComplete;
      await twoFrames();
      await pauseMs(40);
      const mountMs = Number((performance.now() - t0).toFixed(2));

      ctx.ft = ft;
      ctx.src = src;
      return { mountMs, meta: { totalLogicalNodes: src.total } };
    },
    async stress(ctx) {
      const { ft, src } = ctx;
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();

      let revealed = 0;
      for (const key of src.sampleKeys.slice(0, 10)) {
        const ok = await ft.revealSourceKey?.(key);
        if (ok) revealed++;
        await ft.updateComplete;
        await oneFrame();
      }

      const scroller = findScrollable(ft.shadowRoot, ['[part="base"]', '[part="viewport"]', '[part="source-list"]']);
      if (scroller) {
        const maxY = Math.max(1000, scroller.scrollHeight - scroller.clientHeight);
        for (let step = 1; step <= 25; step++) {
          scroller.scrollTop = Math.floor((maxY * step) / 25);
          scroller.dispatchEvent(new Event('scroll'));
          await ft.updateComplete;
          if (step % 2 === 0) await oneFrame();
        }
      }

      for (const [idx, prefix] of ['2', '7', ''].entries()) {
        ft.treeSource = makeHierarchySource15k({ mode: 'file', revision: `ft15k-f-${idx}`, filterPrefix: prefix });
        await ft.updateComplete;
        await oneFrame();
      }

      const stressMs = Number((performance.now() - t0).toFixed(2));
      const frames = sampler.stop();
      return { stressMs, frames, details: { revealed, shadowNodes: countShadowElements(ft.shadowRoot) } };
    },
  },

  {
    id: 'lists/thread-list-10k',
    suite: 'lists',
    label: 'lr-thread-list (10k threads: scroll + search filter storm + append)',
    imports: ['lr-thread-list'],
    async mount(ctx) {
      clearStage();
      const now = Date.now();
      const threads = Array.from({ length: 10000 }, (_, i) => ({
        id: `th-${i}`,
        title: `Incident Investigation #${i} (${REGIONS[i & 3]})`,
        excerpt: `Root cause analysis for service-${i % 200} latency spike`,
        timestamp: now - i * 300000,
        pinned: i < 5,
      }));

      const t0 = performance.now();
      const tl = document.createElement('lr-thread-list');
      tl.style.display = 'block';
      tl.style.height = '540px';
      tl.style.width = '380px';
      tl.searchable = true;
      tl.threads = threads;
      stage.appendChild(tl);
      await tl.updateComplete;
      await twoFrames();
      const mountMs = Number((performance.now() - t0).toFixed(2));

      ctx.tl = tl;
      ctx.threads = threads;
      return { mountMs, meta: { count: threads.length } };
    },
    async stress(ctx) {
      const { tl, threads } = ctx;
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();

      // Search input storm
      const input = tl.shadowRoot?.querySelector('[part="search-input"]');
      if (input) {
        for (const q of ['inc', 'incident', 'service-42', 'emea', '']) {
          input.value = q;
          input.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
          await tl.updateComplete;
          await oneFrame();
        }
      }

      // Scroll sweep
      const scroller = findScrollable(tl.shadowRoot, ['[part="base"]', '[part="viewport"]']);
      if (scroller) {
        for (let step = 1; step <= 25; step++) {
          scroller.scrollTop = step * 1800;
          scroller.dispatchEvent(new Event('scroll'));
          await tl.updateComplete;
          if (step % 2 === 0) await oneFrame();
        }
      }

      // Append bursts
      let cur = threads;
      for (let b = 0; b < 3; b++) {
        const added = Array.from({ length: 200 }, (_, i) => ({
          id: `th-new-${b}-${i}`,
          title: `Fresh Thread ${b}.${i}`,
          excerpt: 'Streaming arrival',
          timestamp: Date.now(),
        }));
        cur = [...added, ...cur.slice(0, 9800)];
        tl.threads = cur;
        await tl.updateComplete;
        await oneFrame();
      }

      const stressMs = Number((performance.now() - t0).toFixed(2));
      const frames = sampler.stop();
      return { stressMs, frames, details: { shadowNodes: countShadowElements(tl.shadowRoot) } };
    },
  },

  {
    id: 'lists/activity-feed-10k',
    suite: 'lists',
    label: 'lr-activity-feed (5k mount -> 10k append bursts + scroll)',
    imports: ['lr-activity-feed'],
    async mount(ctx) {
      clearStage();
      const variants = ['neutral', 'brand', 'success', 'warning', 'danger'];
      const baseTs = Date.now() - 10000000;
      const makeEntry = i => ({
        id: `act-${i}`,
        text: `Executed tool step #${i} across shard ${i % 16}`,
        timestamp: new Date(baseTs + i * 1000),
        variant: variants[i % 5],
      });
      const initial = Array.from({ length: 5000 }, (_, i) => makeEntry(i));

      const t0 = performance.now();
      const af = document.createElement('lr-activity-feed');
      af.style.display = 'block';
      af.style.width = '760px';
      af.style.setProperty('--lr-activity-feed-max-height', '440px');
      af.expanded = true;
      af.withTimestamps = true;
      af.entries = initial;
      stage.appendChild(af);
      await af.updateComplete;
      await twoFrames();
      const mountMs = Number((performance.now() - t0).toFixed(2));

      ctx.af = af;
      ctx.entries = initial;
      ctx.makeEntry = makeEntry;
      return { mountMs, meta: { initialCount: initial.length } };
    },
    async stress(ctx) {
      const { af, makeEntry } = ctx;
      let entries = ctx.entries;
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();

      // 20 append bursts of 250 entries up to 10,000
      for (let b = 0; b < 20; b++) {
        const start = entries.length;
        const next = entries.slice();
        for (let i = 0; i < 250; i++) next.push(makeEntry(start + i));
        entries = next;
        af.entries = entries;
        await af.updateComplete;
        if (b % 2 === 1) await oneFrame();
      }
      ctx.entries = entries;

      // Collapse & re-expand
      af.expanded = false;
      await af.updateComplete;
      await oneFrame();
      af.expanded = true;
      await af.updateComplete;
      await oneFrame();

      const stressMs = Number((performance.now() - t0).toFixed(2));
      const frames = sampler.stop();
      return {
        stressMs,
        frames,
        details: { finalCount: entries.length, shadowNodes: countShadowElements(af.shadowRoot) },
      };
    },
  },

  {
    id: 'lists/task-list-5k',
    suite: 'lists',
    label: 'lr-task-list (5k tasks: status update bursts + collapse/expand)',
    imports: ['lr-task-list'],
    async mount(ctx) {
      clearStage();
      const statuses = ['pending', 'running', 'success', 'error', 'incomplete'];
      const makeItems = tick =>
        Array.from({ length: 1000 }, (_, p) => ({
          id: `task-${p}`,
          label: `Pipeline Stage ${p}`,
          status: statuses[(p + tick) % 5],
          detail: `Stage ${p} tick ${tick}`,
          children: Array.from({ length: 4 }, (_, c) => ({
            id: `task-${p}-${c}`,
            label: `Subtask ${p}.${c}`,
            status: statuses[(p + c + tick) % 5],
          })),
        }));

      const t0 = performance.now();
      const tl = document.createElement('lr-task-list');
      tl.style.display = 'block';
      tl.style.maxHeight = '520px';
      tl.style.overflow = 'auto';
      tl.maxNodes = 5000;
      tl.items = makeItems(0);
      stage.appendChild(tl);
      await tl.updateComplete;
      await twoFrames();
      const mountMs = Number((performance.now() - t0).toFixed(2));

      ctx.tl = tl;
      ctx.makeItems = makeItems;
      return { mountMs, meta: { totalTasks: 5000 } };
    },
    async stress(ctx) {
      const { tl, makeItems } = ctx;
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();

      for (let tick = 1; tick <= 6; tick++) {
        tl.items = makeItems(tick);
        await tl.updateComplete;
        await oneFrame();
      }
      tl.collapsed = true;
      await tl.updateComplete;
      await oneFrame();
      tl.collapsed = false;
      await tl.updateComplete;
      await oneFrame();

      const stressMs = Number((performance.now() - t0).toFixed(2));
      const frames = sampler.stop();
      return { stressMs, frames, details: { statusBursts: 6, shadowNodes: countShadowElements(tl.shadowRoot) } };
    },
  },

  {
    id: 'lists/trace-tree-5k',
    suite: 'lists',
    label: 'lr-trace-tree (5k spans: kind filter + collapse/expand + active hops)',
    imports: ['lr-trace-tree'],
    async mount(ctx) {
      clearStage();
      const kinds = ['agent', 'llm', 'tool', 'retriever', 'embedding'];
      const statuses = ['success', 'success', 'success', 'running', 'error'];
      const spans = new Array(5000);
      for (let i = 0; i < 5000; i++) {
        const parentId = i === 0 ? undefined : i < 50 ? 'sp-0' : `sp-${Math.floor(i / 10)}`;
        const startMs = i * 4;
        spans[i] = {
          id: `sp-${i}`,
          parentId,
          name: `Span ${kinds[i % 5]} #${i}`,
          kind: kinds[i % 5],
          status: statuses[i % 5],
          startMs,
          endMs: startMs + 20 + ((i * 13) % 400),
          tokensIn: 100 + ((i * 29) % 4000),
          tokensOut: 40 + ((i * 17) % 1500),
          costText: `$${((i % 90) / 1000).toFixed(4)}`,
        };
      }

      const t0 = performance.now();
      const tt = document.createElement('lr-trace-tree');
      tt.style.display = 'block';
      tt.style.maxHeight = '520px';
      tt.style.overflow = 'auto';
      tt.maxNodes = 5000;
      tt.withTokens = true;
      tt.withCost = true;
      tt.spans = spans;
      stage.appendChild(tt);
      await tt.updateComplete;
      await twoFrames();
      const mountMs = Number((performance.now() - t0).toFixed(2));

      ctx.tt = tt;
      return { mountMs, meta: { spans: spans.length } };
    },
    async stress(ctx) {
      const { tt } = ctx;
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();

      for (const hidden of [['tool'], ['tool', 'retriever'], ['embedding'], []]) {
        tt.hiddenKinds = hidden;
        await tt.updateComplete;
        await oneFrame();
      }
      tt.collapseAll?.();
      await tt.updateComplete;
      await oneFrame();
      tt.expandAll?.();
      await tt.updateComplete;
      await oneFrame();

      for (const id of ['sp-10', 'sp-250', 'sp-1200', 'sp-4999', 'sp-0']) {
        tt.activeSpanId = id;
        await tt.updateComplete;
        await oneFrame();
      }

      const stressMs = Number((performance.now() - t0).toFixed(2));
      const frames = sampler.stop();
      return { stressMs, frames, details: { shadowNodes: countShadowElements(tt.shadowRoot) } };
    },
  },

  {
    id: 'lists/heatmap-100x100',
    suite: 'lists',
    label: 'lr-heatmap (100×100 = 10k cells canvas render + 40 hover sweeps + 5 matrix updates)',
    imports: ['lr-heatmap'],
    async mount(ctx) {
      clearStage();
      const R = 100;
      const C = 100;
      const rowLabels = Array.from({ length: R }, (_, i) => `R${i}`);
      const colLabels = Array.from({ length: C }, (_, i) => `C${i}`);
      const makeValues = phase => {
        const vals = new Array(R);
        for (let r = 0; r < R; r++) {
          const row = new Array(C);
          for (let c = 0; c < C; c++) {
            row[c] = Math.round((Math.sin((r + phase) * 0.15) * Math.cos((c - phase) * 0.15) + 1) * 50);
          }
          vals[r] = row;
        }
        return vals;
      };

      const t0 = performance.now();
      const hm = document.createElement('lr-heatmap');
      hm.style.display = 'block';
      hm.style.width = '820px';
      hm.data = { kind: 'matrix', rowLabels, colLabels, values: makeValues(0) };
      stage.appendChild(hm);
      await hm.updateComplete;
      await twoFrames();
      const mountMs = Number((performance.now() - t0).toFixed(2));

      ctx.hm = hm;
      ctx.rowLabels = rowLabels;
      ctx.colLabels = colLabels;
      ctx.makeValues = makeValues;
      return {
        mountMs,
        meta: { cells: R * C, hasCanvas: Boolean(hm.shadowRoot?.querySelector('canvas')) },
      };
    },
    async stress(ctx) {
      const { hm, rowLabels, colLabels, makeValues } = ctx;
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();

      // 40 hover hit-tests across canvas
      const canvas = hm.shadowRoot?.querySelector('canvas');
      if (canvas) {
        const rect = canvas.getBoundingClientRect();
        for (let i = 0; i < 40; i++) {
          const x = rect.left + ((i % 10) + 0.5) * (rect.width / 10);
          const y = rect.top + (Math.floor(i / 10) + 0.5) * (rect.height / 4);
          canvas.dispatchEvent(new PointerEvent('pointermove', { clientX: x, clientY: y, bubbles: true, composed: true }));
          if (i % 4 === 3) await oneFrame();
        }
      }

      // 5 full 10k-cell matrix updates
      for (let phase = 1; phase <= 5; phase++) {
        hm.data = { kind: 'matrix', rowLabels, colLabels, values: makeValues(phase) };
        await hm.updateComplete;
        await oneFrame();
      }

      const stressMs = Number((performance.now() - t0).toFixed(2));
      const frames = sampler.stop();
      return { stressMs, frames, details: { hoverSteps: 40, matrixUpdates: 5, shadowNodes: countShadowElements(hm.shadowRoot) } };
    },
  },

  {
    id: 'lists/gantt-1k',
    suite: 'lists',
    label: 'lr-gantt (1k tasks + 600 deps + 25 resources: scroll + zoom + view switch)',
    imports: ['lr-gantt'],
    async mount(ctx) {
      clearStage();
      const baseDay = Date.UTC(2026, 4, 1);
      const dayIso = offsetDays => new Date(baseDay + offsetDays * 86400000).toISOString().slice(0, 10);
      const resources = Array.from({ length: 25 }, (_, i) => ({ id: `res-${i}`, name: `Team ${i + 1}` }));
      const tasks = [];
      const dependencies = [];

      for (let e = 0; e < 100; e++) {
        const epicId = `epic-${e}`;
        tasks.push({ id: epicId, title: `Epic ${e + 1}`, collapsed: e > 25 });
        for (let t = 0; t < 9; t++) {
          const id = `t-${e}-${t}`;
          const startOff = e * 2 + t * 3;
          tasks.push({
            id,
            parent: epicId,
            title: `Task ${e + 1}.${t + 1}`,
            start: dayIso(startOff),
            end: dayIso(startOff + 4 + (t % 5)),
            progress: ((e + t) % 10) / 10,
            resourceId: `res-${(e + t) % 25}`,
            critical: t === 8,
          });
          if (t > 0 && dependencies.length < 600) {
            dependencies.push({ from: `t-${e}-${t - 1}`, to: id, type: 'finish-to-start' });
          }
        }
      }

      const t0 = performance.now();
      const gantt = document.createElement('lr-gantt');
      gantt.style.display = 'block';
      gantt.style.width = '1180px';
      gantt.style.height = '560px';
      gantt.editable = true;
      gantt.resources = resources;
      gantt.tasks = tasks;
      gantt.dependencies = dependencies;
      stage.appendChild(gantt);
      await gantt.updateComplete;
      await twoFrames();
      const mountMs = Number((performance.now() - t0).toFixed(2));

      ctx.gantt = gantt;
      return { mountMs, meta: { tasks: tasks.length, dependencies: dependencies.length, resources: resources.length } };
    },
    async stress(ctx) {
      const { gantt } = ctx;
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();

      // Zoom scales
      for (const sc of ['week', 'month', 'quarter', 'day']) {
        gantt.scale = sc;
        await gantt.updateComplete;
        await oneFrame();
      }

      // Expand/collapse
      gantt.expandAll?.();
      await gantt.updateComplete;
      await oneFrame();

      // Scroll sweep
      const scroller = findScrollable(gantt.shadowRoot, ['[part="body"]', '[part="timeline"]', '[part="viewport"]', '[part="base"]']);
      if (scroller) {
        for (let step = 1; step <= 20; step++) {
          scroller.scrollTop = step * 350;
          scroller.scrollLeft = step * 120;
          scroller.dispatchEvent(new Event('scroll'));
          await gantt.updateComplete;
          if (step % 2 === 0) await oneFrame();
        }
      }

      // View switch tasks <-> resources
      gantt.view = 'resources';
      await gantt.updateComplete;
      await oneFrame();
      gantt.view = 'tasks';
      await gantt.updateComplete;
      await oneFrame();
      gantt.collapseAll?.();
      await gantt.updateComplete;
      await oneFrame();

      const stressMs = Number((performance.now() - t0).toFixed(2));
      const frames = sampler.stop();
      return { stressMs, frames, details: { shadowNodes: countShadowElements(gantt.shadowRoot) } };
    },
  },

  {
    id: 'conversation/chat-1k-slotted',
    suite: 'conversation',
    label: 'lr-chat-viewport (1k slotted lr-chat-message: scroll + 60 token updates + 20 appends)',
    imports: ['lr-chat-viewport', 'lr-chat-message'],
    async mount(ctx) {
      clearStage();
      const t0 = performance.now();
      const viewport = document.createElement('lr-chat-viewport');
      viewport.style.blockSize = '640px';
      viewport.style.inlineSize = '760px';
      const makeMessage = i => {
        const message = document.createElement('lr-chat-message');
        message.messageRole = i % 2 ? 'assistant' : 'user';
        message.timestamp = 1750000000000 + i * 60000;
        message.textContent = `Message ${i}: latency in ${REGIONS[i & 3]} rose after deploy ${i % 37}. `.repeat(1 + (i % 4));
        return message;
      };
      const batch = document.createDocumentFragment();
      for (let i = 0; i < 1000; i++) batch.append(makeMessage(i));
      viewport.append(batch);
      stage.append(viewport);
      await viewport.updateComplete;
      await viewport.lastElementChild.updateComplete;
      await twoFrames();
      Object.assign(ctx, { viewport, makeMessage });
      return { mountMs: Number((performance.now() - t0).toFixed(2)), meta: { messages: 1000 } };
    },
    async stress({ viewport, makeMessage }) {
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();
      const last = viewport.lastElementChild;
      for (let token = 0; token < 60; token++) {
        last.append(` token-${token}`);
        await oneFrame();
      }
      for (let i = 0; i < 20; i++) {
        viewport.append(makeMessage(1000 + i));
        await oneFrame();
      }
      const scroller = viewport.shadowRoot?.querySelector('[part~="scroll"]');
      for (let step = 0; scroller && step < 30; step++) {
        scroller.scrollTop = (scroller.scrollHeight * ((step * 7) % 30)) / 30;
        await oneFrame();
      }
      return { stressMs: Number((performance.now() - t0).toFixed(2)), frames: sampler.stop(), details: { scrolled: Boolean(scroller) } };
    },
  },
  {
    id: 'overlays/dialog-20',
    suite: 'overlays',
    label: 'lr-dialog (20 open/close cycles)',
    imports: ['lr-dialog'],
    async mount(ctx) {
      clearStage();
      const trigger = document.createElement('button');
      trigger.textContent = 'Open';
      stage.append(trigger);
      trigger.focus();
      const t0 = performance.now();
      const dialog = document.createElement('lr-dialog');
      dialog.label = 'Dialog';
      dialog.innerHTML = '<p>Body content for open and close cycles.</p><button slot="footer" type="button">Done</button>';
      stage.append(dialog);
      await dialog.updateComplete;
      await twoFrames();
      ctx.dialog = dialog;
      return { mountMs: Number((performance.now() - t0).toFixed(2)) };
    },
    async stress({ dialog }) {
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();
      for (let i = 0; i < 20; i++) {
        await dialog.show();
        await oneFrame();
        await dialog.hide();
        await oneFrame();
      }
      return { stressMs: Number((performance.now() - t0).toFixed(2)), frames: sampler.stop(), details: { cycles: 20 } };
    },
  },
  {
    id: 'conversation/markdown-stream-400',
    suite: 'conversation',
    label: 'lr-markdown (one answer streamed in 400 chunks to ~60 KB with tables, lists and code)',
    imports: ['lr-markdown'],
    async mount(ctx) {
      clearStage();
      const t0 = performance.now();
      const markdown = document.createElement('lr-markdown');
      markdown.streaming = true;
      markdown.content = '# Report\n\n';
      stage.append(markdown);
      await markdown.updateComplete;
      await pauseMs(300);
      ctx.markdown = markdown;
      return { mountMs: Number((performance.now() - t0 - 300).toFixed(2)) };
    },
    async stress({ markdown }) {
      const section = i => `## Section ${i}\n\nThroughput in **${REGIONS[i & 3]}** changed by ${i % 17}%.\n\n- item ${i}\n- item ${i + 1}\n\n| a | b |\n| - | - |\n| ${i} | ${i * 2} |\n\n\`\`\`js\nconst x = ${i};\n\`\`\`\n\n`;
      let text = markdown.content;
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();
      for (let i = 0; i < 400; i++) {
        text += section(i);
        markdown.content = text;
        await oneFrame();
      }
      markdown.streaming = false;
      await markdown.updateComplete;
      await twoFrames();
      return { stressMs: Number((performance.now() - t0).toFixed(2)), frames: sampler.stop(), details: { length: text.length, headings: markdown.shadowRoot?.querySelectorAll('h2').length ?? 0 } };
    },
  },
  {
    id: 'conversation/transcript-feed-5k',
    suite: 'conversation',
    label: 'lr-transcript-feed (5k captions + 60 interim updates + 20 finals)',
    imports: ['lr-transcript-feed'],
    async mount(ctx) {
      clearStage();
      const entries = Array.from({ length: 5000 }, (_, i) => ({ id: `t-${i}`, speaker: i % 3 ? 'Agent' : 'You', text: `Caption ${i} about ${REGIONS[i & 3]}`, timestamp: 1750000000000 + i * 1000 }));
      const t0 = performance.now();
      const feed = document.createElement('lr-transcript-feed');
      feed.style.cssText = 'display:block;block-size:540px;inline-size:640px';
      feed.entries = entries;
      stage.append(feed);
      await feed.updateComplete;
      await twoFrames();
      Object.assign(ctx, { feed, entries });
      return { mountMs: Number((performance.now() - t0).toFixed(2)), meta: { entries: entries.length } };
    },
    async stress({ feed, entries }) {
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();
      let current = entries;
      for (let turn = 0; turn < 20; turn++) {
        for (const interim of [true, true, true, false]) {
          const entry = { id: `live-${turn}`, speaker: 'Agent', text: `Live caption ${turn} ${interim ? 'partial' : 'final'}`, interim };
          feed.entries = [...current, entry];
          if (!interim) current = feed.entries;
          await feed.updateComplete;
          await oneFrame();
        }
      }
      return { stressMs: Number((performance.now() - t0).toFixed(2)), frames: sampler.stop(), details: {} };
    },
  },
  {
    id: 'map/data-layer-20k-markers-500',
    suite: 'map',
    label: 'lr-map (20k-point clustered layer + 500 markers + 20 data updates + pan)',
    imports: ['lr-map'],
    async mount(ctx) {
      clearStage();
      const rng = makeRng(7);
      const makePoints = shift => ({
        type: 'FeatureCollection',
        features: Array.from({ length: 20000 }, (_, i) => ({ type: 'Feature', id: i, properties: { value: (i + shift) % 100 }, geometry: { type: 'Point', coordinates: [rng() * 300 - 150, rng() * 140 - 70] } })),
      });
      const datasets = [makePoints(0), makePoints(1)];
      const makeMarkers = shift => Array.from({ length: 500 }, (_, i) => ({ id: `m-${i}`, lngLat: [((i * 37 + shift) % 300) - 150, ((i * 17) % 120) - 60], label: `Marker ${i}` }));
      const t0 = performance.now();
      const map = document.createElement('lr-map');
      map.style.cssText = 'display:block;block-size:560px;inline-size:900px';
      map.mapStyle = { version: 8, sources: {}, layers: [] };
      map.zoom = 2;
      map.dataLayers = [{ sourceId: 'points', geojson: datasets[0], cluster: true }];
      map.markers = makeMarkers(0);
      stage.append(map);
      await map.updateComplete;
      await map.whenStyleReady();
      await map.whenIdle();
      Object.assign(ctx, { map, datasets, makeMarkers });
      return { mountMs: Number((performance.now() - t0).toFixed(2)), meta: { points: 20000, markers: 500 } };
    },
    async stress({ map, datasets, makeMarkers }) {
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();
      for (let i = 1; i <= 20; i++) {
        map.markers = makeMarkers(i);
        map.dataLayers = [{ sourceId: 'points', geojson: datasets[i % 2], cluster: true }];
        await map.updateComplete;
        await oneFrame();
      }
      for (let i = 0; i < 30; i++) {
        map.jumpTo({ center: [i * 3 - 45, i - 15], zoom: 2 + (i % 5) * 0.4 });
        await oneFrame();
      }
      await map.whenIdle();
      return { stressMs: Number((performance.now() - t0).toFixed(2)), frames: sampler.stop(), details: {} };
    },
  },
  {
    id: 'lists/scheduler-2k',
    suite: 'lists',
    label: 'lr-scheduler (2k events: view switches + date nav + slotDuration churn)',
    imports: ['lr-scheduler'],
    async mount(ctx) {
      clearStage();
      const baseMs = Date.UTC(2026, 5, 1, 8, 0, 0); // 2026-06-01 08:00 UTC
      const events = Array.from({ length: 2000 }, (_, i) => {
        const dayOffset = i % 28;
        const hourOffset = (i * 3) % 10;
        const start = new Date(baseMs + dayOffset * 86400000 + hourOffset * 3600000);
        const end = new Date(start.getTime() + (30 + (i % 3) * 30) * 60000);
        return {
          id: `ev-${i}`,
          title: `Sync Meeting #${i}`,
          date: start.toISOString(),
          end: end.toISOString(),
          allDay: i % 40 === 0,
        };
      });

      const t0 = performance.now();
      const sched = document.createElement('lr-scheduler');
      sched.style.display = 'block';
      sched.style.width = '1180px';
      sched.viewDate = '2026-06-15';
      sched.view = 'week';
      sched.editable = true;
      sched.events = events;
      stage.appendChild(sched);
      await sched.updateComplete;
      await twoFrames();
      const mountMs = Number((performance.now() - t0).toFixed(2));

      ctx.sched = sched;
      return { mountMs, meta: { events: events.length } };
    },
    async stress(ctx) {
      const { sched } = ctx;
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();

      for (const v of ['work-week', 'day', 'week']) {
        sched.view = v;
        await sched.updateComplete;
        await oneFrame();
      }
      for (const d of ['2026-06-01', '2026-06-08', '2026-06-15', '2026-06-22', '2026-06-15']) {
        sched.viewDate = d;
        await sched.updateComplete;
        await oneFrame();
      }
      for (const slot of [15, 60, 30]) {
        sched.slotDuration = slot;
        await sched.updateComplete;
        await oneFrame();
      }

      const stressMs = Number((performance.now() - t0).toFixed(2));
      const frames = sampler.stop();
      return { stressMs, frames, details: { shadowNodes: countShadowElements(sched.shadowRoot) } };
    },
  },
];

SCENARIOS.push(...COMPANION_SCENARIOS);
const scenarioMap = new Map(SCENARIOS.map(s => [s.id, s]));
const activeContexts = new Map();

window.__LYRA_EXTREME__ = {
  listScenarios() {
    return SCENARIOS.map(s => ({ id: s.id, suite: s.suite, label: s.label, imports: s.imports }));
  },

  async importScenarioModules(id) {
    const s = scenarioMap.get(id);
    if (!s) throw new Error(`Unknown scenario: ${id}`);
    setStatus(`Importing ${id}...`);
    const { importMs } = await importModules(s.imports);
    return { importMs };
  },

  async mountScenario(id) {
    const s = scenarioMap.get(id);
    if (!s) throw new Error(`Unknown scenario: ${id}`);
    setStatus(`Mounting ${id}...`);
    const { modules } = await importModules(s.imports);
    const ctx = Object.create(null);
    activeContexts.set(id, ctx);
    return s.mount(ctx, modules);
  },

  async stressScenario(id) {
    const s = scenarioMap.get(id);
    const ctx = activeContexts.get(id);
    if (!s || !ctx) throw new Error(`Scenario not mounted: ${id}`);
    setStatus(`Stressing ${id}...`);
    return s.stress(ctx);
  },

  async teardownScenario(id) {
    setStatus(`Teardown ${id}...`);
    const ctx = activeContexts.get(id);
    if (ctx) {
      for (const key of Object.keys(ctx)) ctx[key] = null;
      activeContexts.delete(id);
    }
    clearStage();
    await twoFrames();
    return { ok: true };
  },

  /* ===================== SUITE 4: ALL-COMPONENTS SWEEP & LEAK SOAK ===================== */
  async importAllRegistered() {
    setStatus('Importing all registered lr-* components...');
    const { importMs, modules } = await importModules(['all-registered']);
    const tags = modules['all-registered'].REGISTERED_TAGS ?? [];
    return { importMs, tags };
  },

  async warmupBase() {
    clearStage();
    const btn = document.createElement('lr-button');
    btn.textContent = 'Warmup';
    stage.appendChild(btn);
    if (btn.updateComplete) await btn.updateComplete;
    await twoFrames();
    clearStage();
    await oneFrame();
  },

  async mountSingleForSweep(tag) {
    clearStage();
    const t0 = performance.now();
    try {
      const el = document.createElement(tag);
      stage.appendChild(el);
      if (el.updateComplete) await el.updateComplete;
      // Force layout/style sync so real LayoutCount / RecalcStyleCount is observed
      void stage.offsetHeight;
      await oneFrame();
      const mountMs = Number((performance.now() - t0).toFixed(2));
      return { tag, mountMs, error: null };
    } catch (err) {
      return { tag, mountMs: Number((performance.now() - t0).toFixed(2)), error: String(err?.message ?? err) };
    }
  },

  async clearStageSettled() {
    clearStage();
    await oneFrame();
  },

  async soakWarmupOne(tag) {
    clearStage();
    try {
      const el = document.createElement(tag);
      stage.appendChild(el);
      if (el.updateComplete) await el.updateComplete;
      if (typeof el.requestUpdate === 'function') {
        el.requestUpdate();
        if (el.updateComplete) await el.updateComplete;
      }
      el.remove();
      await twoFrames();
      return { error: null };
    } catch (err) {
      clearStage();
      return { error: String(err?.message ?? err) };
    }
  },

  async soakCycles(tag, cycles = 10) {
    clearStage();
    const t0 = performance.now();
    try {
      for (let c = 0; c < cycles; c++) {
        const el = document.createElement(tag);
        el.setAttribute('data-soak', String(c));
        stage.appendChild(el);
        if (el.updateComplete) await el.updateComplete;
        if (typeof el.requestUpdate === 'function') {
          el.requestUpdate();
          if (el.updateComplete) await el.updateComplete;
        }
        el.remove();
      }
      await twoFrames();
      return { ms: Number((performance.now() - t0).toFixed(2)), error: null };
    } catch (err) {
      clearStage();
      return { ms: Number((performance.now() - t0).toFixed(2)), error: String(err?.message ?? err) };
    }
  },
};
