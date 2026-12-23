import '@aceshooting/lyra-ui/all.js';

const stage = document.getElementById('stage');
const statusEl = document.getElementById('status');

function setStatus(text) {
  if (statusEl) statusEl.textContent = text;
}

function nextFrame() {
  return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
}

function clearStage() {
  stage.innerHTML = '';
}

function makeRows(count) {
  const regions = ['EMEA', 'AMER', 'APAC', 'LATAM'];
  const statuses = ['active', 'pending', 'archived', 'paused'];
  const rows = new Array(count);
  for (let i = 0; i < count; i++) {
    rows[i] = {
      id: `row-${i}`,
      name: `Service Node ${i}`,
      region: regions[i % regions.length],
      status: statuses[i % statuses.length],
      latencyMs: (i * 17) % 450,
      requests: (i * 97) % 100000,
      score: ((i * 13) % 100) / 100,
    };
  }
  return rows;
}

function makeColumns() {
  return [
    { id: 'id', field: 'id', key: 'id', label: 'ID', sortable: true },
    { id: 'name', field: 'name', key: 'name', label: 'Name', sortable: true },
    { id: 'region', field: 'region', key: 'region', label: 'Region', sortable: true },
    { id: 'status', field: 'status', key: 'status', label: 'Status', sortable: true },
    { id: 'latencyMs', field: 'latencyMs', key: 'latencyMs', label: 'Latency (ms)', sortable: true, align: 'end' },
    { id: 'requests', field: 'requests', key: 'requests', label: 'Requests', sortable: true, align: 'end' },
  ];
}

function makeTreeNodes(branches, leavesPerBranch) {
  const nodes = [];
  for (let b = 0; b < branches; b++) {
    const children = [];
    for (let l = 0; l < leavesPerBranch; l++) {
      children.push({
        id: `b-${b}-l-${l}`,
        label: `Item ${b}.${l}`,
      });
    }
    nodes.push({
      id: `b-${b}`,
      label: `Branch ${b}`,
      expanded: b < 10,
      children,
    });
  }
  return nodes;
}

export const BENCHMARKS = {
  async 'mount-1000-buttons'() {
    clearStage();
    const frag = document.createDocumentFragment();
    const els = new Array(1000);
    const t0 = performance.now();
    for (let i = 0; i < 1000; i++) {
      const btn = document.createElement('lr-button');
      btn.variant = i % 2 === 0 ? 'brand' : 'neutral';
      btn.textContent = `Action ${i}`;
      els[i] = btn;
      frag.appendChild(btn);
    }
    stage.appendChild(frag);
    await Promise.all(els.map(e => e.updateComplete));
    await nextFrame();
    const ms = performance.now() - t0;
    return { ms, count: 1000 };
  },

  async 'mount-400-form-controls'() {
    clearStage();
    const form = document.createElement('form');
    const els = [];
    const t0 = performance.now();
    for (let i = 0; i < 100; i++) {
      const inp = document.createElement('lr-input');
      inp.label = `Field ${i}`;
      inp.value = `Value ${i}`;
      const sel = document.createElement('lr-select');
      sel.label = `Select ${i}`;
      const opt = document.createElement('lr-option');
      opt.value = 'a';
      opt.textContent = 'Alpha';
      sel.appendChild(opt);
      const chk = document.createElement('lr-checkbox');
      chk.textContent = `Check ${i}`;
      const sw = document.createElement('lr-switch');
      sw.textContent = `Toggle ${i}`;
      form.append(inp, sel, chk, sw);
      els.push(inp, sel, chk, sw);
    }
    stage.appendChild(form);
    await Promise.all(els.map(e => e.updateComplete));
    await nextFrame();
    const ms = performance.now() - t0;
    return { ms, count: els.length };
  },

  async 'virtual-list-10k-assign-and-scroll'() {
    clearStage();
    const vl = document.createElement('lr-virtual-list');
    vl.style.height = '400px';
    vl.style.display = 'block';
    vl.rowHeight = 36;
    vl.renderItem = item => {
      const row = document.createElement('div');
      row.textContent = `${item.id}: ${item.name} (${item.region})`;
      return row;
    };
    stage.appendChild(vl);
    await vl.updateComplete;

    const rows = makeRows(10000);
    const tAssign0 = performance.now();
    vl.items = rows;
    await vl.updateComplete;
    await nextFrame();
    const assignMs = performance.now() - tAssign0;

    const scroller = vl.shadowRoot?.querySelector('[part="viewport"], [part="base"], .viewport') || vl;
    const tScroll0 = performance.now();
    for (let step = 1; step <= 40; step++) {
      scroller.scrollTop = step * 180;
      scroller.dispatchEvent(new Event('scroll'));
      await vl.updateComplete;
    }
    await nextFrame();
    const scrollMs = performance.now() - tScroll0;
    const finalScrollTop = scroller.scrollTop;
    return { ms: assignMs + scrollMs, assignMs, scrollMs, rows: rows.length, scrollSteps: 40, finalScrollTop };
  },

  async 'data-grid-10k-assign-and-sort'() {
    clearStage();
    const grid = document.createElement('lr-data-grid');
    grid.style.height = '420px';
    grid.style.display = 'block';
    stage.appendChild(grid);
    await grid.updateComplete;

    const rows = makeRows(10000);
    const cols = makeColumns();
    const t0 = performance.now();
    grid.columns = cols;
    grid.data = rows;
    await grid.updateComplete;
    await nextFrame();
    const assignMs = performance.now() - t0;

    const tSort0 = performance.now();
    grid.sort = [{ column: 'latencyMs', direction: 'desc' }];
    await grid.updateComplete;
    await nextFrame();
    const sortMs = performance.now() - tSort0;
    const renderedRows = grid.shadowRoot?.querySelectorAll('[part="row"], [role="row"]').length ?? 0;
    return { ms: assignMs + sortMs, assignMs, sortMs, rows: rows.length, renderedRows };
  },

  async 'table-2000-assign-and-sort'() {
    clearStage();
    const tbl = document.createElement('lr-table');
    stage.appendChild(tbl);
    await tbl.updateComplete;

    const rows = makeRows(2000);
    const cols = makeColumns();
    const t0 = performance.now();
    tbl.columns = cols;
    tbl.rows = rows;
    await tbl.updateComplete;
    await nextFrame();
    const assignMs = performance.now() - t0;

    const tSort0 = performance.now();
    tbl.sortBy = 'requests';
    tbl.sortDir = 'asc';
    await tbl.updateComplete;
    await nextFrame();
    const sortMs = performance.now() - tSort0;
    const renderedRows = tbl.shadowRoot?.querySelectorAll('tbody tr').length ?? 0;
    return { ms: assignMs + sortMs, assignMs, sortMs, rows: rows.length, renderedRows };
  },

  async 'tree-1500-nodes'() {
    clearStage();
    const tree = document.createElement('lr-tree');
    stage.appendChild(tree);
    await tree.updateComplete;

    const nodes = makeTreeNodes(50, 30);
    const t0 = performance.now();
    tree.data = nodes;
    await tree.updateComplete;
    await nextFrame();
    const ms = performance.now() - t0;
    return { ms, nodes: 1550 };
  },

  async 'popover-open-close-2000-dom'() {
    clearStage();
    const holder = document.createElement('div');
    for (let i = 0; i < 2000; i++) {
      const span = document.createElement('span');
      span.textContent = `${i} `;
      holder.appendChild(span);
    }
    const pop = document.createElement('lr-popover');
    const trig = document.createElement('lr-button');
    trig.slot = 'trigger';
    trig.textContent = 'Open';
    const body = document.createElement('div');
    body.textContent = 'Popover content';
    pop.append(trig, body);
    stage.append(holder, pop);
    await pop.updateComplete;
    await nextFrame();

    const t0 = performance.now();
    for (let i = 0; i < 25; i++) {
      pop.open = true;
      await pop.updateComplete;
      pop.open = false;
      await pop.updateComplete;
    }
    await nextFrame();
    const ms = performance.now() - t0;
    return { ms, cycles: 25, domNodes: 2000 };
  },

  async 'theme-toggle-500-components'() {
    clearStage();
    const frag = document.createDocumentFragment();
    const els = [];
    for (let i = 0; i < 250; i++) {
      const b = document.createElement('lr-button');
      b.textContent = `B${i}`;
      const c = document.createElement('lr-badge');
      c.textContent = `${i}`;
      frag.append(b, c);
      els.push(b, c);
    }
    stage.appendChild(frag);
    await Promise.all(els.map(e => e.updateComplete));
    await nextFrame();

    const t0 = performance.now();
    for (let i = 0; i < 10; i++) {
      document.documentElement.classList.toggle('lr-dark');
      // Force layout/style sync to measure real recalc cost
      void stage.offsetHeight;
      await nextFrame();
    }
    document.documentElement.classList.remove('lr-dark');
    const ms = performance.now() - t0;
    return { ms, toggles: 10, components: 500 };
  },

  async 'data-grid-10k-filter-and-scroll'() {
    clearStage();
    const grid = document.createElement('lr-data-grid');
    grid.style.height = '420px';
    grid.style.display = 'block';
    stage.appendChild(grid);
    await grid.updateComplete;

    grid.columns = makeColumns();
    grid.data = makeRows(10000);
    await grid.updateComplete;
    await nextFrame();

    const tFilter0 = performance.now();
    grid.searchQuery = 'Service Node 4';
    await grid.updateComplete;
    grid.searchQuery = '';
    await grid.updateComplete;
    const filterMs = performance.now() - tFilter0;

    const scroller =
      grid.shadowRoot?.querySelector('[part="body"], [part="scroll-container"], [part="viewport"]') || grid;
    const tScroll0 = performance.now();
    for (let step = 1; step <= 40; step++) {
      scroller.scrollTop = step * 240;
      scroller.dispatchEvent(new Event('scroll'));
      await grid.updateComplete;
    }
    await nextFrame();
    const scrollMs = performance.now() - tScroll0;
    return { ms: filterMs + scrollMs, filterMs, scrollMs, rows: 10000, scrollSteps: 40 };
  },

  async 'streaming-markdown-200-chunks'() {
    clearStage();
    const md = document.createElement('lr-markdown');
    stage.appendChild(md);
    await md.updateComplete;

    const chunks = [
      '# Streaming Report\n\n',
      'Here is a **live** benchmark of streaming `markdown` tokens:\n\n',
      '| Metric | Value |\n| --- | ---: |\n| Latency | 12ms |\n| Throughput | 98k/s |\n\n',
      '```ts\nexport function optimize(x: number) { return x * 2; }\n```\n\n',
    ];
    let text = '';
    const t0 = performance.now();
    for (let i = 0; i < 200; i++) {
      text += i < chunks.length ? chunks[i] : `Token ${i} with **bold** and \`code_${i}\`. `;
      md.content = text;
      if (i % 5 === 4) await md.updateComplete;
    }
    await md.updateComplete;
    await nextFrame();
    const ms = performance.now() - t0;
    return { ms, chunks: 200, chars: text.length };
  },

  async 'chart-live-updates-60-frames'() {
    clearStage();
    const chart = document.createElement('lr-chart');
    chart.type = 'line';
    chart.style.width = '640px';
    chart.style.height = '320px';
    chart.style.display = 'block';
    stage.appendChild(chart);
    await chart.updateComplete;

    const points = Array.from({ length: 40 }, (_, i) => ({ x: i, y: Math.sin(i * 0.25) * 50 + 50 }));
    const t0 = performance.now();
    for (let frame = 0; frame < 60; frame++) {
      points.shift();
      points.push({ x: 40 + frame, y: Math.sin((40 + frame) * 0.25) * 50 + 50 });
      chart.series = [{ name: 'Telemetry', data: points.slice() }];
      await chart.updateComplete;
    }
    await nextFrame();
    const ms = performance.now() - t0;
    return { ms, frames: 60, points: points.length };
  },

  async 'mount-unmount-churn-25-cycles'() {
    clearStage();
    const heavyTags = [
      'lr-dialog',
      'lr-popover',
      'lr-select',
      'lr-combobox',
      'lr-data-grid',
      'lr-rich-text-editor',
      'lr-code-editor',
      'lr-tree',
      'lr-date-picker',
      'lr-chart',
    ];
    const t0 = performance.now();
    for (let cycle = 0; cycle < 25; cycle++) {
      const frag = document.createDocumentFragment();
      const els = [];
      for (const tag of heavyTags) {
        const el = document.createElement(tag);
        frag.appendChild(el);
        els.push(el);
      }
      stage.appendChild(frag);
      await Promise.all(els.map(e => e.updateComplete));
      clearStage();
    }
    await nextFrame();
    const ms = performance.now() - t0;
    return { ms, cycles: 25, componentsPerCycle: heavyTags.length };
  },
};

export async function mountSingleComponent(tag) {
  clearStage();
  const t0 = performance.now();
  const el = document.createElement(tag);
  stage.appendChild(el);
  if (el.updateComplete) await el.updateComplete;
  await nextFrame();
  return { tag, ms: Number((performance.now() - t0).toFixed(2)) };
}

export async function mountAllComponents(tagNames) {
  clearStage();
  const grid = document.createElement('div');
  grid.className = 'kitchen-grid';
  stage.appendChild(grid);

  const timings = [];
  const errors = [];
  for (const tag of tagNames) {
    const card = document.createElement('div');
    card.className = 'kitchen-card';
    const h4 = document.createElement('h4');
    h4.textContent = tag;
    card.appendChild(h4);

    const t0 = performance.now();
    try {
      const el = document.createElement(tag);
      card.appendChild(el);
      grid.appendChild(card);
      if (el.updateComplete) {
        await el.updateComplete;
      }
      const ms = performance.now() - t0;
      timings.push({ tag, ms: Number(ms.toFixed(2)) });
    } catch (err) {
      errors.push({ tag, error: String(err?.message ?? err) });
    }
  }
  await nextFrame();
  timings.sort((a, b) => b.ms - a.ms);
  return {
    total: tagNames.length,
    mounted: timings.length,
    errors,
    totalMs: Number(timings.reduce((s, r) => s + r.ms, 0).toFixed(2)),
    slowest20: timings.slice(0, 20),
  };
}

window.__LYRA_PROFILER__ = {
  BENCHMARKS,
  mountAllComponents,
  mountSingleComponent,
  async runBenchmark(name) {
    setStatus(`Running ${name}...`);
    const result = await BENCHMARKS[name]();
    setStatus(`Done ${name}: ${result.ms.toFixed(1)} ms`);
    return result;
  },
};

document.getElementById('btn-bench')?.addEventListener('click', async () => {
  const out = {};
  for (const name of Object.keys(BENCHMARKS)) {
    out[name] = await window.__LYRA_PROFILER__.runBenchmark(name);
  }
  console.table(out);
});

document.getElementById('btn-all')?.addEventListener('click', async () => {
  const tags = await fetch('/api/tags.json').then(r => r.json());
  const res = await mountAllComponents(tags);
  setStatus(`Mounted ${res.mounted}/${res.total} (${res.errors.length} errors) in ${res.totalMs} ms`);
  console.log(res);
});
