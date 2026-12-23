/**
 * Deterministic datasets & browser frame/DOM utilities shared by ALL competitors
 * in every category so every head-to-head run processes byte-identical data.
 */

export function makeRng(seed = 1337) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function seededRandomMulberry(seed = 7) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = Math.imul(state ^ (state >>> 15), state | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export function oneFrame() {
  return new Promise(resolve => requestAnimationFrame(() => resolve()));
}

export function twoFrames() {
  return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
}

export function pauseMs(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export function createFrameSampler() {
  let running = false;
  let rafId = 0;
  let lastTs = 0;
  const deltas = [];

  const tick = ts => {
    if (!running) return;
    if (lastTs > 0) deltas.push(ts - lastTs);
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

export function countAllElements(root) {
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

/* ============================ CHART DATASETS ============================ */

export function makeSeriesData(points, seriesCount = 2, seed = 10001) {
  const rng = makeRng(seed);
  const xs = new Float64Array(points);
  const labels = new Array(points);
  const series = Array.from({ length: seriesCount }, () => new Float64Array(points));
  for (let i = 0; i < points; i++) {
    xs[i] = i;
    labels[i] = `T${i}`;
    for (let s = 0; s < seriesCount; s++) {
      series[s][i] = Math.round((Math.sin(i * 0.02 + s) * 40 + 50 + rng() * 15) * 10) / 10;
    }
  }
  return { xs, labels, series };
}

export function makeSparklineGridData(count = 500, pointsPerSpark = 120) {
  const data = new Array(count);
  for (let i = 0; i < count; i++) {
    const arr = new Array(pointsPerSpark);
    for (let k = 0; k < pointsPerSpark; k++) {
      arr[k] = Math.round((Math.sin((k + i) * 0.15) * 30 + 50) * 10) / 10;
    }
    data[i] = arr;
  }
  return data;
}

/* ============================ GRID DATASETS ============================ */

export const REGIONS = ['EMEA', 'AMER', 'APAC', 'LATAM'];
export const STATUSES = ['active', 'pending', 'archived', 'paused'];
export const OWNERS = ['alice', 'bob', 'carol', 'dave', 'erin', 'frank', 'grace', 'heidi'];
export const TIERS = ['free', 'pro', 'team', 'enterprise'];

export const GRID_20_SPECS = [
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

export function makeGrid20Rows(count) {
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

/* ============================ VIRTUAL LIST DATASET ============================ */

export function makeVirtualListItem(index, rev = 1) {
  return {
    id: `v-${rev}-${index}`,
    title: `Stream Entry #${index} (rev ${rev})`,
    region: REGIONS[index & 3],
    value: (index * 37) % 10000,
  };
}

/* ============================ GRAPH DATASET ============================ */

/**
 * Deterministic 10k-node / 20k-edge graph with pre-computed 2D/3D positions,
 * matching lyra-ui's own benchmarks/gpu/graph-fixture.mjs seed & structure.
 */
export function makeGraphFixture(nodeCount = 10000, edgeCount = 20000, seed = 7, radius = 600) {
  const next = seededRandomMulberry(seed);
  const x = new Float32Array(nodeCount);
  const y = new Float32Array(nodeCount);
  const z = new Float32Array(nodeCount);
  const size = new Float32Array(nodeCount);
  const category = new Uint16Array(nodeCount);
  const ids = new Array(nodeCount);
  const labels = new Array(nodeCount);
  for (let i = 0; i < nodeCount; i++) {
    const u = next() * 2 - 1;
    const theta = next() * Math.PI * 2;
    const distance = radius * Math.cbrt(next());
    const ring = Math.sqrt(1 - u * u);
    x[i] = distance * ring * Math.cos(theta);
    y[i] = distance * ring * Math.sin(theta);
    z[i] = distance * u;
    size[i] = 4 + (i % 4) * 1.5;
    category[i] = i & 3;
    ids[i] = `n${i}`;
    labels[i] = `Node ${i}`;
  }
  const source = new Uint32Array(edgeCount);
  const target = new Uint32Array(edgeCount);
  for (let i = 0; i < edgeCount; i++) {
    source[i] = i % nodeCount;
    target[i] = (source[i] + 1 + Math.floor(next() * (nodeCount - 1))) % nodeCount;
  }
  return {
    nodeCount,
    edgeCount,
    ids,
    labels,
    x,
    y,
    z,
    size,
    category,
    categories: ['core', 'edge', 'storage', 'gateway'],
    source,
    target,
  };
}
