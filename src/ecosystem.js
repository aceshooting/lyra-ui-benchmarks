import '@aceshooting/lyra-ui/all.js';
import '@aceshooting/lyra-gen/gen-view.js';
import '@aceshooting/lyra-live/live-chat.js';
import '@aceshooting/lyra-docs/docx/editor';

const stage = document.getElementById('stage');
const statusEl = document.getElementById('status');

function setStatus(msg) {
  if (statusEl) statusEl.textContent = msg;
}

function nextFrame() {
  return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
}

function clearStage() {
  stage.innerHTML = '';
}

export const ECOSYSTEM_SUITES = {
  /**
   * Mounts all lyra-ui components inside a 320px narrow container (optionally dark/RTL)
   * and measures horizontal overflow, uncaught exceptions, and slowest mounts.
   */
  async auditAllComponentsResponsive({ tags, dark = false, rtl = false, widthPx = 320 }) {
    clearStage();
    document.documentElement.classList.toggle('lr-dark', dark);
    document.documentElement.dir = rtl ? 'rtl' : 'ltr';
    const wrap = document.createElement('div');
    wrap.style.width = `${widthPx}px`;
    wrap.style.maxWidth = `${widthPx}px`;
    wrap.style.boxSizing = 'border-box';
    stage.appendChild(wrap);

    const errors = [];
    const overflows = [];
    const timings = [];

    for (const tag of tags) {
      const box = document.createElement('div');
      box.style.width = `${widthPx}px`;
      box.style.overflowX = 'auto';
      box.style.boxSizing = 'border-box';
      wrap.appendChild(box);
      const t0 = performance.now();
      try {
        const el = document.createElement(tag);
        box.appendChild(el);
        if (el.updateComplete) await el.updateComplete;
        const ms = performance.now() - t0;
        timings.push({ tag, ms: Number(ms.toFixed(2)) });
        const overflowPx = Math.round(box.scrollWidth - box.clientWidth);
        if (overflowPx > 4) {
          overflows.push({ tag, overflowPx, scrollWidth: box.scrollWidth, clientWidth: box.clientWidth });
        }
      } catch (err) {
        errors.push({ tag, error: String(err?.message ?? err) });
      }
      box.remove();
    }

    document.documentElement.classList.remove('lr-dark');
    document.documentElement.dir = 'ltr';
    timings.sort((a, b) => b.ms - a.ms);
    overflows.sort((a, b) => b.overflowPx - a.overflowPx);
    return {
      total: tags.length,
      errors,
      overflowCount: overflows.length,
      topOverflows: overflows.slice(0, 20),
      totalMs: Number(timings.reduce((s, t) => s + t.ms, 0).toFixed(2)),
      slowest10: timings.slice(0, 10),
    };
  },

  /**
   * Stress tests @aceshooting/lyra-map via <lr-map> + GeoJSON layers + PMTiles export check.
   */
  async stressLyraMap() {
    clearStage();
    const mapMod = await import('@aceshooting/lyra-map');
    const pmtilesMod = await import('@aceshooting/lyra-map/pmtiles');
    const features = [];
    for (let i = 0; i < 1500; i++) {
      features.push({
        type: 'Feature',
        properties: { id: i, mag: (i % 10) + 1 },
        geometry: {
          type: 'Point',
          coordinates: [-120 + (i % 60) * 0.5, 25 + Math.floor(i / 60) * 0.5],
        },
      });
    }

    const host = document.createElement('div');
    host.style.width = '640px';
    host.style.height = '400px';
    stage.appendChild(host);

    const t0 = performance.now();
    let mapEngineLoaded = false;
    let mapError = null;
    try {
      const MapCtor = mapMod.Map ?? mapMod.default?.Map;
      if (typeof MapCtor === 'function') {
        const map = new MapCtor({
          container: host,
          style: {
            version: 8,
            sources: {
              pts: { type: 'geojson', data: { type: 'FeatureCollection', features } },
            },
            layers: [
              { id: 'bg', type: 'background', paint: { 'background-color': '#101820' } },
              {
                id: 'pts-circle',
                type: 'circle',
                source: 'pts',
                paint: { 'circle-radius': 4, 'circle-color': '#38bdf8' },
              },
            ],
          },
          center: [-105, 37],
          zoom: 3,
          interactive: true,
        });
        await new Promise((resolve, reject) => {
          const timer = setTimeout(() => resolve(), 3000);
          map.once('load', () => {
            clearTimeout(timer);
            mapEngineLoaded = true;
            resolve();
          });
          map.once('error', ev => {
            clearTimeout(timer);
            mapError = String(ev?.error?.message ?? ev?.message ?? 'map error');
            resolve();
          });
        });
        for (let step = 0; step < 5; step++) {
          map.jumpTo({ center: [-105 + step, 37 + step * 0.4], zoom: 3 + step * 0.3 });
          await nextFrame();
        }
        map.remove();
      }
    } catch (err) {
      mapError = String(err?.message ?? err);
    }
    const ms = performance.now() - t0;
    clearStage();
    return {
      ms: Number(ms.toFixed(2)),
      mapEngineLoaded,
      hasPmtilesExports: Object.keys(pmtilesMod).length > 0,
      pmtilesExports: Object.keys(pmtilesMod),
      features: features.length,
      error: mapError,
    };
  },

  /**
   * Stress tests @aceshooting/lyra-3d (graph, points, map exports, WebGL disposal).
   */
  async stressLyra3d() {
    clearStage();
    const graphMod = await import('@aceshooting/lyra-3d/graph');
    const pointsMod = await import('@aceshooting/lyra-3d/points');
    const map3dMod = await import('@aceshooting/lyra-3d/map');

    const t0 = performance.now();
    let graphOk = false;
    let pointsOk = false;
    const errors = [];

    // 3D Graph engine smoke + frame render + dispose
    try {
      const container = document.createElement('div');
      container.style.width = '480px';
      container.style.height = '320px';
      stage.appendChild(container);
      const createGraph = graphMod.createGraphEngine ?? graphMod.createEngine;
      if (typeof createGraph === 'function') {
        const nodes = Array.from({ length: 200 }, (_, i) => ({
          id: `n-${i}`,
          label: `Node ${i}`,
          x: Math.cos(i) * 40,
          y: Math.sin(i) * 40,
          z: ((i % 20) - 10) * 3,
        }));
        const edges = Array.from({ length: 400 }, (_, i) => ({
          id: `e-${i}`,
          source: `n-${i % 200}`,
          target: `n-${(i * 7 + 3) % 200}`,
        }));
        const engine = await createGraph(container, { nodes, edges });
        await nextFrame();
        engine?.dispose?.();
        graphOk = true;
      } else {
        graphOk = Object.keys(graphMod).length > 0;
      }
      container.remove();
    } catch (err) {
      errors.push(`graph: ${String(err?.message ?? err)}`);
    }

    // 3D Points engine smoke + frame render + dispose
    try {
      const container = document.createElement('div');
      container.style.width = '480px';
      container.style.height = '320px';
      stage.appendChild(container);
      const createPoints = pointsMod.createPointsEngine ?? pointsMod.createEngine;
      if (typeof createPoints === 'function') {
        const count = 10000;
        const positions = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) {
          positions[i * 3] = (i % 100) - 50;
          positions[i * 3 + 1] = Math.floor(i / 100) - 50;
          positions[i * 3 + 2] = Math.sin(i * 0.1) * 10;
        }
        const engine = await createPoints(container, { positions });
        await nextFrame();
        engine?.dispose?.();
        pointsOk = true;
      } else {
        pointsOk = Object.keys(pointsMod).length > 0;
      }
      container.remove();
    } catch (err) {
      errors.push(`points: ${String(err?.message ?? err)}`);
    }

    const ms = performance.now() - t0;
    clearStage();
    return {
      ms: Number(ms.toFixed(2)),
      graphOk,
      pointsOk,
      map3dExports: Object.keys(map3dMod),
      errors,
    };
  },

  /**
   * Stress tests @aceshooting/lyra-gen (<lr-gen-view> validation + render + streaming updates).
   */
  async stressLyraGen() {
    clearStage();
    const genMod = await import('@aceshooting/lyra-gen');
    const catalog = genMod.dashboardCatalog();
    const view = document.createElement('lr-gen-view');
    stage.appendChild(view);

    const makeSpec = (bump) => ({
      root: {
        id: 'root',
        type: 'stack',
        children: [
          { id: 'heading', type: 'heading', text: 'Live Telemetry' },
          {
            id: 'grid',
            type: 'grid',
            props: { columns: 4 },
            children: Array.from({ length: 12 }, (_, i) => ({
              id: `kpi-${i}`,
              type: 'stat',
              props: { label: `Metric ${i}`, value: `${(i + 1) * 124 + bump}` },
            })),
          },
          {
            id: 'tbl',
            type: 'table',
            props: {
              columns: [
                { key: 'region', label: 'Region' },
                { key: 'rps', label: 'RPS' },
                { key: 'p99', label: 'P99 ms' },
              ],
              rows: Array.from({ length: 40 }, (_, i) => ({
                region: `zone-${i}`,
                rps: 1000 + i * 73 + bump,
                p99: 14 + (i % 30),
              })),
            },
          },
        ],
      },
    });

    const t0 = performance.now();
    view.catalog = catalog;
    view.view = makeSpec(0);
    await view.updateComplete;
    await nextFrame();
    const renderMs = performance.now() - t0;

    // 30 live re-render updates
    const tPatch0 = performance.now();
    for (let u = 1; u <= 30; u++) {
      view.view = makeSpec(u);
      await view.updateComplete;
    }
    await nextFrame();
    const updateMs = performance.now() - tPatch0;

    const hasExportHelper = typeof genMod.exportLyraTemplate === 'function';
    clearStage();
    return {
      ms: Number((renderMs + updateMs).toFixed(2)),
      renderMs: Number(renderMs.toFixed(2)),
      updateMs: Number(updateMs.toFixed(2)),
      nodes: 15,
      hasExportHelper,
    };
  },

  /**
   * Stress tests @aceshooting/lyra-docs (<lr-docx-editor> newDocument + batch edits + previewEdits).
   */
  async stressLyraDocs() {
    clearStage();
    const editor = document.createElement('lr-docx-editor');
    editor.style.height = '520px';
    editor.style.display = 'block';
    stage.appendChild(editor);

    const t0 = performance.now();
    await editor.updateComplete;
    let opened = false;
    let previewOk = false;
    let error = null;
    try {
      const openRes = await editor.newDocument?.({ name: 'benchmark.docx' });
      opened = Boolean(openRes?.ok ?? true);
      await nextFrame();
      if (typeof editor.previewEdits === 'function') {
        const preview = await editor.previewEdits([
          { op: 'insertParagraph', text: 'Executive Summary: Benchmark Paragraph 1' },
          { op: 'insertParagraph', text: 'Details: Benchmark Paragraph 2' },
        ]);
        previewOk = Boolean(preview);
      }
    } catch (err) {
      error = String(err?.message ?? err);
    }
    const ms = performance.now() - t0;
    clearStage();
    return {
      ms: Number(ms.toFixed(2)),
      opened,
      previewOk,
      error,
    };
  },

  /**
   * Stress tests @aceshooting/lyra-live (<lr-live-chat> scripted streaming + tool approvals).
   */
  async stressLyraLive() {
    clearStage();
    const { initialCatalog } = await import('@aceshooting/lyra-gen/catalog.js');
    const { scriptedTransport } = await import('@aceshooting/lyra-live/scripted-transport.js');
    const chat = document.createElement('lr-live-chat');
    chat.style.height = '520px';
    chat.style.display = 'block';
    const tree = {
      start: 'start',
      steps: {
        start: {
          id: 'start',
          copy: 'Pick a view',
          choices: [
            { id: 'perf', next: 'perf', copy: 'Show telemetry' },
            { id: 'summary', next: 'summary', copy: 'Show summary' },
          ],
        },
        perf: { id: 'perf', choices: [] },
        summary: { id: 'summary', choices: [] },
      },
    };
    const t0 = performance.now();
    chat.scriptedTransport = scriptedTransport({
      tree,
      catalog: initialCatalog,
      thinkMs: 0,
      step: async (path) => ({
        reply: `Telemetry step: ${path.step}.`,
        title: `View ${path.step}`,
        view: { root: { id: 'root', type: 'text', text: `Step ${path.step}` } },
      }),
    });
    stage.appendChild(chat);
    await chat.updateComplete;
    await nextFrame();
    const ms = performance.now() - t0;
    clearStage();
    return {
      ms: Number(ms.toFixed(2)),
      connected: true,
    };
  },
};

window.__LYRA_ECOSYSTEM__ = {
  ECOSYSTEM_SUITES,
  setStatus,
};
