import { countAllElements, createFrameSampler, oneFrame, twoFrames } from './data.js';
import { COMPONENT_WORKLOADS } from './components.js';

const ROUNDS = 5;
const CYCLES = 20;
const settle = elements => Promise.all(elements.map(el => el.updateComplete));
const isVisible = el => el.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && el.getBoundingClientRect().height > 0;

/** Waits, frame by frame, until the page's own content is shown or gone: the same end point for every library. */
async function until(find, shown) {
  for (let frame = 0; frame < 120; frame++) {
    await oneFrame();
    const probe = find();
    if (Boolean(probe && isVisible(probe)) === shown) return;
  }
  throw new Error(`The content did not ${shown ? 'appear' : 'disappear'}`);
}

export function makeComponentScenario(workload, lib, setup) {
  const { count, each, open, close, libs } = COMPONENT_WORKLOADS[workload];
  const { html, tag, init, ...own } = libs[lib];
  const update = own.each ?? each;
  const show = own.open ?? open;
  const hide = own.close ?? close;
  const probe = el => () => (own.probe ? own.probe(el) : document.querySelector('.probe'));
  return {
    async mount(ctx, stage) {
      setup?.();
      stage.innerHTML = '';
      const wrap = document.createElement('div');
      wrap.style.width = '1200px';
      stage.append(wrap);
      const t0 = performance.now();
      wrap.innerHTML = Array.from({ length: count }, (_, i) => html(i)).join('');
      const elements = [...wrap.querySelectorAll(tag)];
      if (init) elements.forEach(init);
      await settle(elements);
      await twoFrames();
      const mountMs = Number((performance.now() - t0).toFixed(2));
      if (elements.length !== count) throw new Error(`${elements.length} of ${count} elements`);
      Object.assign(ctx, { wrap, elements });
      return { mountMs, meta: { count, height: Math.round(wrap.getBoundingClientRect().height), totalDomElements: countAllElements(wrap) } };
    },
    async present({ elements }) {
      if (!show) return;
      await show(elements[0]);
      await until(probe(elements[0]), true);
    },
    async stress({ wrap, elements }) {
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();
      if (show) {
        for (let cycle = 0; cycle < CYCLES; cycle++) {
          await show(elements[0]);
          await until(probe(elements[0]), true);
          await hide(elements[0]);
          await until(probe(elements[0]), false);
        }
      } else if (update) {
        for (let tick = 1; tick <= ROUNDS; tick++) {
          elements.forEach((el, i) => update(el, tick, i));
          await settle(elements);
          await oneFrame();
        }
      }
      const stressMs = Number((performance.now() - t0).toFixed(2));
      return { stressMs, frames: sampler.stop(), details: { cycles: show ? CYCLES : 0, updates: !show && update ? ROUNDS * count : 0, totalDomElements: countAllElements(wrap) } };
    },
    async teardown(ctx, stage) {
      ctx.wrap = ctx.elements = null;
      stage.innerHTML = '';
      await twoFrames();
    },
  };
}
