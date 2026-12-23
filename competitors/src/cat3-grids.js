import {
  GRID_20_SPECS,
  countAllElements,
  createFrameSampler,
  makeGrid20Rows,
  oneFrame,
  twoFrames,
} from './data.js';

export function makeDataGridScenario({
  id,
  workload,
  library,
  label,
  cssLinks,
  rowsCount,
  mountGrid,
  scrollGrid,
  sortGrid,
  filterGrid,
  destroyGrid,
}) {
  return {
    id,
    category: 'data-grids',
    workload,
    library,
    label,
    cssLinks: cssLinks ?? [],
    async mount(ctx, stage) {
      stage.innerHTML = '';
      const rows = makeGrid20Rows(rowsCount);
      const wrap = document.createElement('div');
      wrap.style.cssText = 'width:1120px;height:520px;position:relative;';
      stage.appendChild(wrap);

      const t0 = performance.now();
      const instance = await mountGrid(wrap, rows, GRID_20_SPECS, ctx);
      await twoFrames();
      const mountMs = Number((performance.now() - t0).toFixed(2));

      ctx.wrap = wrap;
      ctx.instance = instance;
      ctx.rows = rows;
      return {
        mountMs,
        meta: {
          rowsCount,
          colsCount: GRID_20_SPECS.length,
          ...(ctx.mountMeta ?? {}),
          totalDomElements: countAllElements(wrap),
        },
      };
    },
    async stress(ctx) {
      const { wrap, instance } = ctx;
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();

      // 1. Virtual scroll sweeps (30 vertical + 8 horizontal)
      const scrollStats = await scrollGrid(instance, wrap, ctx);

      // 2. Sort churn (3 sorts + clear)
      const sorts = [
        { colId: 'latencyMs', desc: true },
        { colId: 'region', desc: false },
        { colId: 'name', desc: true },
        null,
      ];
      for (const s of sorts) {
        await sortGrid(instance, s, ctx);
        await oneFrame();
      }

      // 3. Column filter churn (region === 'EMEA', then clear)
      await filterGrid(instance, { colId: 'region', value: 'EMEA' }, ctx);
      await oneFrame();
      await filterGrid(instance, null, ctx);
      await oneFrame();

      const stressMs = Number((performance.now() - t0).toFixed(2));
      return {
        stressMs,
        frames: sampler.stop(),
        details: {
          ...(scrollStats ?? {}),
          sorts: 3,
          filters: 2,
          totalDomElements: countAllElements(wrap),
        },
      };
    },
    async teardown(ctx, stage) {
      if (destroyGrid && ctx.instance) {
        try {
          await destroyGrid(ctx.instance, ctx);
        } catch {
          // ignore
        }
      }
      ctx.instance = null;
      ctx.rows = null;
      ctx.wrap = null;
      stage.innerHTML = '';
      await twoFrames();
    },
  };
}
