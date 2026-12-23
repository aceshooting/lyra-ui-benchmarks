import {
  countAllElements,
  createFrameSampler,
  makeSeriesData,
  makeSparklineGridData,
  oneFrame,
  pauseMs,
  twoFrames,
} from './data.js';

export function makeBar10kScenario({ id, library, label, cssLinks, mountChart, updateChart, resizeChart, destroyChart }) {
  return {
    id,
    category: 'charts',
    workload: 'bar-10k',
    library,
    label,
    cssLinks: cssLinks ?? [],
    async mount(ctx, stage) {
      stage.innerHTML = '';
      const data = makeSeriesData(10000, 2, 10001);
      const wrap = document.createElement('div');
      wrap.style.cssText = 'width:1100px;height:320px;position:relative;';
      stage.appendChild(wrap);

      const t0 = performance.now();
      const instance = await mountChart(wrap, data, ctx);
      await twoFrames();
      const mountMs = Number((performance.now() - t0).toFixed(2));

      ctx.wrap = wrap;
      ctx.instance = instance;
      ctx.data = data;
      return {
        mountMs,
        meta: {
          points: 10000,
          series: 2,
          ...(ctx.mountMeta ?? {}),
          totalDomElements: countAllElements(wrap),
        },
      };
    },
    async stress(ctx) {
      const { wrap, instance, data } = ctx;
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();

      // 4 resize steps
      for (const w of [480, 760, 1200, 1100]) {
        wrap.style.width = `${w}px`;
        void wrap.offsetWidth;
        if (resizeChart) await resizeChart(instance, wrap, w, 320, ctx);
        await oneFrame();
      }

      // 3 data updates (shifting values slightly)
      for (let u = 1; u <= 3; u++) {
        for (let i = 0; i < data.series[0].length; i++) {
          data.series[0][i] = Math.round((Math.sin((i + u * 50) * 0.02) * 40 + 55) * 10) / 10;
        }
        await updateChart(instance, data, ctx);
        await oneFrame();
      }

      const stressMs = Number((performance.now() - t0).toFixed(2));
      return {
        stressMs,
        frames: sampler.stop(),
        details: { resizes: 4, dataUpdates: 3, totalDomElements: countAllElements(wrap) },
      };
    },
    async teardown(ctx, stage) {
      if (destroyChart && ctx.instance) {
        try {
          await destroyChart(ctx.instance, ctx);
        } catch {
          // ignore
        }
      }
      ctx.instance = null;
      ctx.data = null;
      ctx.wrap = null;
      stage.innerHTML = '';
      await twoFrames();
    },
  };
}

export function makeLine50kStreamScenario({
  id,
  library,
  label,
  cssLinks,
  mountChart,
  streamStep,
  resizeChart,
  destroyChart,
}) {
  return {
    id,
    category: 'charts',
    workload: 'line-50k-stream',
    library,
    label,
    cssLinks: cssLinks ?? [],
    async mount(ctx, stage) {
      stage.innerHTML = '';
      const data = makeSeriesData(50000, 2, 50002);
      const wrap = document.createElement('div');
      wrap.style.cssText = 'width:1100px;height:320px;position:relative;';
      stage.appendChild(wrap);

      const t0 = performance.now();
      const instance = await mountChart(wrap, data, ctx);
      await twoFrames();
      const mountMs = Number((performance.now() - t0).toFixed(2));

      ctx.wrap = wrap;
      ctx.instance = instance;
      ctx.data = data;
      return {
        mountMs,
        meta: {
          points: 50000,
          series: 2,
          ...(ctx.mountMeta ?? {}),
          totalDomElements: countAllElements(wrap),
        },
      };
    },
    async stress(ctx) {
      const { wrap, instance, data } = ctx;
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();

      // 60-frame live streaming append (rolling 50k window)
      for (let f = 0; f < 60; f++) {
        const xVal = 50000 + f;
        const y0 = Math.round((Math.sin(xVal * 0.05) * 40 + 55) * 10) / 10;
        const y1 = Math.round((Math.sin(xVal * 0.05 + 1) * 40 + 55) * 10) / 10;
        await streamStep(instance, data, f, xVal, [y0, y1], ctx);
        if (f % 2 === 1) await oneFrame();
      }

      // 4 resize steps
      for (const w of [480, 760, 1200, 1100]) {
        wrap.style.width = `${w}px`;
        void wrap.offsetWidth;
        if (resizeChart) await resizeChart(instance, wrap, w, 320, ctx);
        await oneFrame();
      }

      const stressMs = Number((performance.now() - t0).toFixed(2));
      return {
        stressMs,
        frames: sampler.stop(),
        details: { streamFrames: 60, resizes: 4, totalDomElements: countAllElements(wrap) },
      };
    },
    async teardown(ctx, stage) {
      if (destroyChart && ctx.instance) {
        try {
          await destroyChart(ctx.instance, ctx);
        } catch {
          // ignore
        }
      }
      ctx.instance = null;
      ctx.data = null;
      ctx.wrap = null;
      stage.innerHTML = '';
      await twoFrames();
    },
  };
}

export function makeSparkline500Scenario({
  id,
  library,
  label,
  cssLinks,
  mountGrid,
  updateGrid,
  destroyGrid,
}) {
  return {
    id,
    category: 'charts',
    workload: 'sparkline-500',
    library,
    label,
    cssLinks: cssLinks ?? [],
    async mount(ctx, stage) {
      stage.innerHTML = '';
      const seriesList = makeSparklineGridData(500, 120);
      const grid = document.createElement('div');
      grid.style.cssText = 'display:grid;grid-template-columns:repeat(10,minmax(0,1fr));gap:6px;width:1200px;';
      stage.appendChild(grid);

      const t0 = performance.now();
      const instances = await mountGrid(grid, seriesList, ctx);
      await twoFrames();
      const mountMs = Number((performance.now() - t0).toFixed(2));

      ctx.grid = grid;
      ctx.instances = instances;
      ctx.seriesList = seriesList;
      return {
        mountMs,
        meta: { count: 500, pointsPerSpark: 120, totalDomElements: countAllElements(grid) },
      };
    },
    async stress(ctx) {
      const { grid, instances, seriesList } = ctx;
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();

      for (let tick = 1; tick <= 5; tick++) {
        for (let i = 0; i < seriesList.length; i++) {
          const arr = new Array(120);
          for (let k = 0; k < 120; k++) {
            arr[k] = Math.round((Math.sin((k + i + tick) * 0.15) * 30 + 50) * 10) / 10;
          }
          seriesList[i] = arr;
        }
        await updateGrid(instances, seriesList, tick, ctx);
        await oneFrame();
      }

      const stressMs = Number((performance.now() - t0).toFixed(2));
      return {
        stressMs,
        frames: sampler.stop(),
        details: { ticks: 5, sparklinesUpdated: 500, totalDomElements: countAllElements(grid) },
      };
    },
    async teardown(ctx, stage) {
      if (destroyGrid && ctx.instances) {
        try {
          await destroyGrid(ctx.instances, ctx);
        } catch {
          // ignore
        }
      }
      ctx.instances = null;
      ctx.seriesList = null;
      ctx.grid = null;
      stage.innerHTML = '';
      await pauseMs(20);
      await twoFrames();
    },
  };
}
