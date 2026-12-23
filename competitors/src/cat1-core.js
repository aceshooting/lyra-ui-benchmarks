import { countAllElements, createFrameSampler, oneFrame, twoFrames } from './data.js';

function waitEventOrMs(el, eventName, timeoutMs = 400) {
  return new Promise(resolve => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      el.removeEventListener(eventName, finish);
      resolve();
    };
    el.addEventListener(eventName, finish, { once: true });
    setTimeout(finish, timeoutMs);
  });
}

/* --------------------- Buttons 500 factory --------------------- */
export function makeButtons500Scenario({ id, library, label, cssLinks, tag, setup, settle }) {
  return {
    id,
    category: 'core-ui',
    workload: 'buttons-500',
    library,
    label,
    cssLinks: cssLinks ?? [],
    reducedMotion: true,
    async mount(ctx, stage) {
      stage.innerHTML = '';
      if (setup) await setup();
      const wrap = document.createElement('div');
      wrap.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;width:1200px;';
      stage.appendChild(wrap);

      const t0 = performance.now();
      const buttons = new Array(500);
      const frag = document.createDocumentFragment();
      for (let i = 0; i < 500; i++) {
        const btn = document.createElement(tag);
        btn.textContent = `Action #${i}`;
        buttons[i] = btn;
        frag.appendChild(btn);
      }
      wrap.appendChild(frag);
      if (settle) await settle(buttons);
      await twoFrames();
      const mountMs = Number((performance.now() - t0).toFixed(2));

      ctx.wrap = wrap;
      ctx.buttons = buttons;
      return {
        mountMs,
        meta: { count: 500, totalDomElements: countAllElements(wrap) },
      };
    },
    async stress(ctx) {
      const { wrap, buttons } = ctx;
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();

      for (let tick = 1; tick <= 5; tick++) {
        for (let i = 0; i < buttons.length; i++) {
          const btn = buttons[i];
          btn.textContent = `Updated ${tick}-${i}`;
          btn.disabled = (i + tick) % 3 === 0;
        }
        if (settle) await settle(buttons);
        await oneFrame();
      }

      for (const w of [420, 900, 1200]) {
        wrap.style.width = `${w}px`;
        void wrap.offsetHeight;
        await oneFrame();
      }

      const stressMs = Number((performance.now() - t0).toFixed(2));
      return {
        stressMs,
        frames: sampler.stop(),
        details: { mutations: 2500, resizes: 3, totalDomElements: countAllElements(wrap) },
      };
    },
    async teardown(ctx, stage) {
      ctx.buttons = null;
      ctx.wrap = null;
      stage.innerHTML = '';
      await twoFrames();
    },
  };
}

/* --------------------- Inputs 200 factory --------------------- */
export function makeInputs200Scenario({ id, library, label, cssLinks, tag, setup, configure, settle }) {
  return {
    id,
    category: 'core-ui',
    workload: 'inputs-200',
    library,
    label,
    cssLinks: cssLinks ?? [],
    reducedMotion: true,
    async mount(ctx, stage) {
      stage.innerHTML = '';
      if (setup) await setup();
      const wrap = document.createElement('div');
      wrap.style.cssText = 'display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;width:1200px;';
      stage.appendChild(wrap);

      const t0 = performance.now();
      const inputs = new Array(200);
      const frag = document.createDocumentFragment();
      for (let i = 0; i < 200; i++) {
        const el = document.createElement(tag);
        if (configure) configure(el, i);
        inputs[i] = el;
        frag.appendChild(el);
      }
      wrap.appendChild(frag);
      if (settle) await settle(inputs);
      await twoFrames();
      const mountMs = Number((performance.now() - t0).toFixed(2));

      ctx.wrap = wrap;
      ctx.inputs = inputs;
      return {
        mountMs,
        meta: { count: 200, totalDomElements: countAllElements(wrap) },
      };
    },
    async stress(ctx) {
      const { wrap, inputs } = ctx;
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();

      for (let tick = 1; tick <= 5; tick++) {
        for (let i = 0; i < inputs.length; i++) {
          inputs[i].value = `val-${tick}-${i}`;
        }
        if (settle) await settle(inputs);
        await oneFrame();
      }

      const stressMs = Number((performance.now() - t0).toFixed(2));
      return {
        stressMs,
        frames: sampler.stop(),
        details: { mutations: 1000, totalDomElements: countAllElements(wrap) },
      };
    },
    async teardown(ctx, stage) {
      ctx.inputs = null;
      ctx.wrap = null;
      stage.innerHTML = '';
      await twoFrames();
    },
  };
}

/* --------------------- Dialog 20-cycle churn factory --------------------- */
export function makeDialogChurnScenario({
  id,
  library,
  label,
  cssLinks,
  setup,
  createDialog,
  openDialog,
  closeDialog,
  cycles = 20,
}) {
  return {
    id,
    category: 'core-ui',
    workload: 'dialog-churn',
    library,
    label,
    cssLinks: cssLinks ?? [],
    reducedMotion: true,
    async mount(ctx, stage) {
      stage.innerHTML = '';
      if (setup) await setup();
      const trigger = document.createElement('button');
      trigger.textContent = 'Open Dialog';
      stage.appendChild(trigger);
      trigger.focus();

      const t0 = performance.now();
      const dlg = createDialog();
      stage.appendChild(dlg);
      if (dlg.updateComplete) await dlg.updateComplete;
      await twoFrames();
      const mountMs = Number((performance.now() - t0).toFixed(2));

      ctx.dlg = dlg;
      ctx.trigger = trigger;
      return {
        mountMs,
        meta: { totalDomElements: countAllElements(stage) },
      };
    },
    async stress(ctx) {
      const { dlg } = ctx;
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();

      for (let i = 0; i < cycles; i++) {
        await openDialog(dlg);
        await oneFrame();
        await closeDialog(dlg);
        await oneFrame();
      }

      const stressMs = Number((performance.now() - t0).toFixed(2));
      return {
        stressMs,
        frames: sampler.stop(),
        details: { cycles, totalDomElements: countAllElements(dlg) },
      };
    },
    async teardown(ctx, stage) {
      try {
        if (ctx.dlg) await closeDialog(ctx.dlg);
      } catch {
        // ignore if already closed
      }
      ctx.dlg = null;
      ctx.trigger = null;
      stage.innerHTML = '';
      await twoFrames();
    },
  };
}

export { waitEventOrMs };
