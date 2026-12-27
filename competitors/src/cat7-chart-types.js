import { countAllElements, createFrameSampler, oneFrame, twoFrames } from './data.js';
import { CHART_WORKLOADS } from './chart-types.js';

const UPDATES = 10;

/** `create(cell, data)` draws one chart in a sized cell and returns { update(data), destroy() }. */
export function makeChartTypeScenario(workload, create) {
  const { count = 1, data } = CHART_WORKLOADS[workload];
  return {
    async mount(ctx, stage) {
      stage.innerHTML = '';
      const wrap = document.createElement('div');
      wrap.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:8px;width:1100px;';
      if (count === 1) wrap.style.gridTemplateColumns = '1fr';
      stage.append(wrap);
      const values = data(0);
      const t0 = performance.now();
      const cells = Array.from({ length: count }, () => {
        const cell = document.createElement('div');
        cell.style.cssText = `position:relative;min-width:0;height:${count === 1 ? 400 : 180}px;`;
        wrap.append(cell);
        return cell;
      });
      const charts = cells.map(cell => create(cell, values));
      await Promise.all(charts.map(chart => chart.ready?.()));
      await twoFrames();
      const mountMs = Number((performance.now() - t0).toFixed(2));
      Object.assign(ctx, { wrap, charts });
      return { mountMs, meta: { count, totalDomElements: countAllElements(wrap) } };
    },
    async stress({ wrap, charts }) {
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();
      for (let tick = 1; tick <= UPDATES; tick++) {
        const values = data(tick);
        for (const chart of charts) chart.update(values);
        await Promise.all(charts.map(chart => chart.ready?.()));
        await oneFrame();
      }
      const stressMs = Number((performance.now() - t0).toFixed(2));
      return { stressMs, frames: sampler.stop(), details: { updates: UPDATES * count, totalDomElements: countAllElements(wrap) } };
    },
    async teardown(ctx, stage) {
      for (const chart of ctx.charts ?? []) chart.destroy?.();
      ctx.wrap = ctx.charts = null;
      stage.innerHTML = '';
      await twoFrames();
    },
  };
}

export const lyraElement = ({ tag, set }) => (cell, values) => {
  const el = document.createElement(tag);
  el.style.cssText = 'display:block;width:100%;height:100%;';
  if ('height' in el) el.height = `${cell.clientHeight}px`;
  set(el, values);
  cell.append(el);
  return { update: next => set(el, next), ready: () => el.updateComplete };
};
