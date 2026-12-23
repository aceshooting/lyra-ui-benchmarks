import {
  countAllElements,
  createFrameSampler,
  makeGraphFixture,
  oneFrame,
  pauseMs,
  twoFrames,
} from './data.js';

export function makeGraph10kScenario({
  id,
  library,
  label,
  cssLinks,
  nodeCount = 10000,
  edgeCount = 20000,
  mountGraph,
  panZoomStep,
  hoverTarget,
  destroyGraph,
}) {
  return {
    id,
    category: 'graphs',
    workload: 'graph-10k-20k',
    library,
    label,
    cssLinks: cssLinks ?? [],
    async mount(ctx, stage) {
      stage.innerHTML = '';
      const fixture = makeGraphFixture(nodeCount, edgeCount, 7, 600);
      const wrap = document.createElement('div');
      wrap.style.cssText = 'width:1100px;height:600px;position:relative;overflow:hidden;';
      stage.appendChild(wrap);

      const t0 = performance.now();
      const instance = await mountGraph(wrap, fixture, ctx);
      await twoFrames();
      const mountMs = Number((performance.now() - t0).toFixed(2));

      ctx.wrap = wrap;
      ctx.instance = instance;
      ctx.fixture = fixture;
      return {
        mountMs,
        meta: {
          nodes: nodeCount,
          edges: edgeCount,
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

      // 20 camera pan/zoom steps
      for (let step = 0; step < 20; step++) {
        await panZoomStep(instance, step, ctx);
        await oneFrame();
      }

      // 20 pointer hover hit-test sweeps across canvas
      const target = hoverTarget ? hoverTarget(instance, wrap, ctx) : wrap.querySelector('canvas');
      let hoverEvents = 0;
      if (target) {
        const rect = target.getBoundingClientRect();
        for (let h = 0; h < 20; h++) {
          const clientX = rect.left + rect.width * (0.2 + ((h * 37) % 60) / 100);
          const clientY = rect.top + rect.height * (0.2 + ((h * 53) % 60) / 100);
          target.dispatchEvent(
            new PointerEvent('pointermove', {
              clientX,
              clientY,
              bubbles: true,
              composed: true,
              pointerId: 1,
              pointerType: 'mouse',
            }),
          );
          target.dispatchEvent(
            new MouseEvent('mousemove', {
              clientX,
              clientY,
              bubbles: true,
              composed: true,
            }),
          );
          hoverEvents++;
          if (h % 2 === 1) await oneFrame();
        }
      }

      const stressMs = Number((performance.now() - t0).toFixed(2));
      return {
        stressMs,
        frames: sampler.stop(),
        details: {
          panZoomSteps: 20,
          hoverSteps: hoverEvents,
          ...(ctx.stressMeta ?? {}),
          totalDomElements: countAllElements(wrap),
        },
      };
    },
    async teardown(ctx, stage) {
      if (destroyGraph && ctx.instance) {
        try {
          await destroyGraph(ctx.instance, ctx);
        } catch {
          // ignore
        }
      }
      ctx.instance = null;
      ctx.fixture = null;
      ctx.wrap = null;
      stage.innerHTML = '';
      await pauseMs(30);
      await twoFrames();
    },
  };
}
