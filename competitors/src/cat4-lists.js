import {
  countAllElements,
  createFrameSampler,
  makeVirtualListItem,
  oneFrame,
  twoFrames,
} from './data.js';

export function makeVirtualList100kScenario({
  id,
  library,
  label,
  cssLinks,
  count = 100000,
  rowHeight = 40,
  prepareData,
  mountList,
  getScroller,
  countRenderedRows,
  afterScrollStep,
  replaceData,
  destroyList,
}) {
  return {
    id,
    category: 'virtual-lists',
    workload: 'virtual-100k',
    library,
    label,
    cssLinks: cssLinks ?? [],
    async mount(ctx, stage) {
      stage.innerHTML = '';
      const initialData = prepareData ? prepareData(count, 1) : null;
      const wrap = document.createElement('div');
      wrap.style.cssText = 'width:900px;height:520px;position:relative;';
      stage.appendChild(wrap);

      const t0 = performance.now();
      const instance = await mountList(wrap, { count, rowHeight, data: initialData }, ctx);
      await twoFrames();
      const mountMs = Number((performance.now() - t0).toFixed(2));

      ctx.wrap = wrap;
      ctx.instance = instance;
      return {
        mountMs,
        meta: {
          count,
          rowHeight,
          initialRenderedRows: countRenderedRows ? countRenderedRows(instance, wrap) : 0,
          totalDomElements: countAllElements(wrap),
        },
      };
    },
    async stress(ctx) {
      const { wrap, instance } = ctx;
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();

      const scroller = getScroller(instance, wrap);
      const totalH = Math.max(count * rowHeight - 520, 1000);
      let maxRenderedRows = 0;

      // 60 rapid scroll sweeps across the 4,000,000px range
      for (let step = 1; step <= 60; step++) {
        const frac =
          step <= 40 ? step / 40 : step <= 50 ? 1 - (step - 40) / 10 : ((step * 17) % 100) / 100;
        if (scroller) {
          scroller.scrollTop = Math.floor(totalH * frac);
          scroller.dispatchEvent(new Event('scroll'));
        }
        if (afterScrollStep) await afterScrollStep(instance, ctx);
        const cnt = countRenderedRows ? countRenderedRows(instance, wrap) : 0;
        if (cnt > maxRenderedRows) maxRenderedRows = cnt;
        if (step % 2 === 0) await oneFrame();
      }

      // 5 full source replacements while scrolled mid-list
      if (scroller) {
        scroller.scrollTop = Math.floor(totalH * 0.5);
        scroller.dispatchEvent(new Event('scroll'));
        if (afterScrollStep) await afterScrollStep(instance, ctx);
      }
      for (let rev = 2; rev <= 6; rev++) {
        const nextData = prepareData ? prepareData(count, rev) : null;
        await replaceData(instance, { count, rowHeight, rev, data: nextData }, ctx);
        await oneFrame();
      }

      const stressMs = Number((performance.now() - t0).toFixed(2));
      return {
        stressMs,
        frames: sampler.stop(),
        details: {
          scrollSteps: 60,
          sourceReplacements: 5,
          maxRenderedRows,
          totalDomElements: countAllElements(wrap),
        },
      };
    },
    async teardown(ctx, stage) {
      if (destroyList && ctx.instance) {
        try {
          await destroyList(ctx.instance, ctx);
        } catch {
          // ignore
        }
      }
      ctx.instance = null;
      ctx.wrap = null;
      stage.innerHTML = '';
      await twoFrames();
    },
  };
}

export { makeVirtualListItem };
