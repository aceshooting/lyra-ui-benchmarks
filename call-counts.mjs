#!/usr/bin/env node
/**
 * Counts how often each function runs for one user action, for every lyra-ui component.
 *
 * The component's own story supplies realistic data. Source modules are served unbundled, so function
 * names, files and lines are the real ones. V8 precise coverage gives exact call counts; page-side
 * wrappers add the counts coverage cannot attribute (updates per element and what caused them,
 * geometry and style reads per element, messages, formatters, listeners, observers).
 * Counts do not depend on machine speed. Nothing here measures time.
 *
 *   node call-counts.mjs --repo ../lyra-ui --out-dir results/calls [--workers 7] [--only lr-a,lr-b]
 *                        [--story lr-a=ExportName] [--max-props 40] [--resume]
 *   node call-counts.mjs --out-dir results/calls --summarize      (prints the ranked candidates)
 *
 * The checkout needs `pnpm install` and built lyra-map and lyra-3d packages. No build of lyra-ui.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const arg = (flag, fallback) => {
  const at = process.argv.indexOf(flag);
  return at >= 0 && process.argv[at + 1] ? process.argv[at + 1] : fallback;
};
const repoDir = path.resolve(arg('--repo', process.env.LYRA_UI_REPO ?? path.join(here, '../lyra-ui')));
const outDir = path.resolve(arg('--out-dir', path.join(here, 'results/calls')));
const workers = Math.max(1, Number(arg('--workers', '7')));
const only = arg('--only', '').split(',').filter(Boolean);
const maxProps = Number(arg('--max-props', '40'));
const storyOverrides = new Map(arg('--story', '').split(',').filter(Boolean).map(s => s.split('=')));
const uiDir = path.join(repoDir, 'packages/lyra-ui');

/* ---------------------------------------------------------------- page-side instrumentation */

function installCounters() {
  Error.stackTraceLimit = 40;
  const ids = new WeakMap();
  let nextId = 0;
  const describe = target => {
    if (target === window) return 'window';
    if (target === document) return 'document';
    if (!target || typeof target !== 'object') return String(target);
    let id = ids.get(target);
    if (!id) {
      const name = target.localName ?? target.constructor?.name ?? 'object';
      const part = target.getAttribute?.('part');
      const host = target.getRootNode?.()?.host?.localName;
      id = `${host ? `${host}>` : ''}${name}${part ? `[${part}]` : ''}#${++nextId}`;
      ids.set(target, id);
    }
    return id;
  };
  let log = null;
  let frame = 0;
  const nativeRaf = window.requestAnimationFrame.bind(window);
  const nativeTimeout = window.setTimeout.bind(window);
  const tick = () => { frame += 1; nativeRaf(tick); };
  nativeRaf(tick);
  let activity = 0;

  // Library frames only: `function url:line:column`, innermost first.
  const stack = (depth = 5) => {
    const out = [];
    for (const line of new Error().stack.split('\n')) {
      const match = /at (?:(.*?) \()?(https?:\/\/[^)]*?\/packages\/[^)]*?):(\d+):(\d+)\)?$/.exec(line.trim());
      if (!match || match[2].includes('/node_modules/')) continue;
      out.push(`${(match[1] ?? '(anonymous)').replace(/^async /, '')}|${match[2].replace(/^https?:\/\/[^/]+\//, '').replace(/\?.*$/, '')}:${match[3]}:${match[4]}`);
      if (out.length === depth) break;
    }
    return out;
  };
  const add = (kind, key, extra) => {
    if (!log) return;
    const from = stack();
    if (from.length === 0) return;
    const bucket = (log[kind] ??= {});
    const id = `${key}\n${from.join('\n')}`;
    const entry = (bucket[id] ??= { key, from, count: 0, ...extra });
    entry.count += 1;
  };
  const read = (api, element) => {
    if (!log) return;
    const from = stack();
    if (from.length === 0) return;
    log.reads.push([api, describe(element), frame, from]);
  };

  const wrapMethod = (owner, name, before) => {
    const native = owner?.[name];
    if (typeof native !== 'function') return;
    owner[name] = function (...args) {
      before(this, args);
      return Reflect.apply(native, this, args);
    };
  };
  const wrapGetter = (owner, name, before) => {
    const descriptor = Object.getOwnPropertyDescriptor(owner, name);
    if (!descriptor?.get) return;
    Object.defineProperty(owner, name, { ...descriptor, get() { before(this); return descriptor.get.call(this); } });
  };
  wrapMethod(window, 'getComputedStyle', (_self, [element, pseudo]) => read(`getComputedStyle${pseudo ?? ''}`, element));
  for (const name of ['getBoundingClientRect', 'getClientRects', 'checkVisibility'])
    wrapMethod(Element.prototype, name, self => read(name, self));
  for (const name of ['getBoundingClientRect', 'getClientRects'])
    wrapMethod(Range.prototype, name, self => read(`Range.${name}`, self));
  for (const name of ['offsetWidth', 'offsetHeight', 'offsetTop', 'offsetLeft', 'offsetParent'])
    wrapGetter(HTMLElement.prototype, name, self => read(name, self));
  for (const name of ['clientWidth', 'clientHeight', 'clientTop', 'clientLeft', 'scrollWidth', 'scrollHeight', 'scrollTop', 'scrollLeft'])
    wrapGetter(Element.prototype, name, self => read(name, self));
  wrapMethod(EventTarget.prototype, 'addEventListener', (self, [type]) => add('listeners', `${type} @ ${self === window || self === document ? describe(self) : self?.localName ?? self?.constructor?.name}`));
  wrapMethod(EventTarget.prototype, 'dispatchEvent', (self, [event]) => add('dispatched', `${event?.type} @ ${describe(self)}`));
  wrapMethod(window, 'matchMedia', (_self, [query]) => add('other', `matchMedia ${query}`));
  wrapMethod(window, 'setInterval', () => add('timers', 'setInterval'));
  wrapMethod(window, 'setTimeout', () => add('timers', 'setTimeout'));
  wrapMethod(window, 'requestAnimationFrame', () => add('timers', 'requestAnimationFrame'));
  for (const type of [Number, Date, BigInt])
    for (const name of ['toLocaleString', 'toLocaleDateString', 'toLocaleTimeString'])
      if (Object.hasOwn(type.prototype, name)) wrapMethod(type.prototype, name, () => add('intl', `${type.name}.${name}`));
  for (const name of Object.getOwnPropertyNames(Intl)) {
    const Native = Intl[name];
    if (typeof Native !== 'function' || !Native.prototype || name === 'Locale') continue;
    Intl[name] = new Proxy(Native, {
      construct(target, args, newTarget) {
        add('intl', `${name} ${JSON.stringify(args)}`);
        return Reflect.construct(target, args, newTarget);
      },
      apply(target, self, args) {
        add('intl', `${name} ${JSON.stringify(args)}`);
        return Reflect.apply(target, self, args);
      },
    });
  }
  for (const name of ['MutationObserver', 'ResizeObserver', 'IntersectionObserver']) {
    const Native = window[name];
    window[name] = class extends Native {
      constructor(callback, options) {
        const origin = stack(3);
        super((records, observer) => {
          if (log && origin.length) {
            const bucket = (log.callbacks ??= {});
            const id = `${name}\n${origin.join('\n')}`;
            (bucket[id] ??= { key: name, from: origin, count: 0 }).count += 1;
          }
          return callback(records, observer);
        }, options);
        add('observers', name);
      }
      observe(target, options) {
        add('observes', `${name} ${target?.localName ?? target?.constructor?.name}`);
        return super.observe(target, options);
      }
    };
  }

  // A bounded structural comparison: does the new value carry the same content under a new identity?
  const sameContent = (a, b, budget = { left: 4000 }) => {
    if (Object.is(a, b)) return true;
    if (--budget.left < 0) return false;
    if (typeof a === 'function' && typeof b === 'function') return String(a) === String(b);
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
    if (Object.getPrototypeOf(a) !== Object.getPrototypeOf(b)) return false;
    if (a instanceof Node || a instanceof Date) return a instanceof Date && +a === +b;
    if (a instanceof Map || a instanceof Set) return sameContent([...a], [...b], budget);
    const keys = Object.keys(a);
    return keys.length === Object.keys(b).length && keys.every(key => sameContent(a[key], b[key], budget));
  };

  const phases = [];
  const pendingCause = new WeakMap();
  window.__calls = {
    /** Called with Lit's classes before any component module is evaluated. */
    instrument({ ReactiveElement, LitElement, LyraElement }) {
      const update = LitElement.prototype.update;
      LitElement.prototype.update = function (changed) {
        activity += 1;
        if (log) {
          const props = [];
          for (const [name, old] of changed) {
            let same = '';
            if (old !== null && (typeof old === 'object' || typeof old === 'function') && typeof name === 'string') {
              const now = this[name];
              if (now !== old && sameContent(old, now)) same = typeof old === 'function' ? '=fn' : '=content';
            }
            props.push(String(name) + same);
          }
          log.updates.push({ el: describe(this), frame, first: !this.hasUpdated, props, cause: pendingCause.get(this) ?? null });
        }
        phases.push([this, 'render']);
        try { return Reflect.apply(update, this, [changed]); } finally { phases.pop(); }
      };
      const didUpdate = ReactiveElement.prototype._$didUpdate;
      ReactiveElement.prototype._$didUpdate = function (changed) {
        phases.push([this, 'updated']);
        try { return Reflect.apply(didUpdate, this, [changed]); } finally { phases.pop(); }
      };
      const requestUpdate = ReactiveElement.prototype.requestUpdate;
      ReactiveElement.prototype.requestUpdate = function (...args) {
        const before = this.isUpdatePending;
        const result = Reflect.apply(requestUpdate, this, args);
        if (log) {
          log.requestUpdate += 1;
          if (!before && this.isUpdatePending) {
            const top = phases.at(-1);
            pendingCause.set(this, {
              name: args[0] === undefined ? '' : String(args[0]),
              phase: top ? `${top[0] === this ? 'own' : describe(top[0])} ${top[1]}` : '',
              from: stack(6),
            });
          }
        }
        return result;
      };
      const localize = LyraElement.prototype.localize;
      LyraElement.prototype.localize = function (key, fallback, values) {
        if (log) {
          const id = `${describe(this)} ${key}${values ? ` ${JSON.stringify(values)}` : ''}`;
          const entry = (log.localize[id] ??= { count: 0, from: {} });
          entry.count += 1;
          const from = stack(2).slice(1).join('');
          entry.from[from] = (entry.from[from] ?? 0) + 1;
        }
        return Reflect.apply(localize, this, [key, fallback, values]);
      };
    },
    begin() { log = { reads: [], updates: [], localize: {}, requestUpdate: 0, frame }; },
    end() {
      const done = log;
      log = null;
      done.frames = frame - done.frame;
      delete done.frame;
      return done;
    },
    /** Resolves once no element has updated for three frames; animations are cut off at `limit`. */
    async settle(limit = 1500) {
      const start = performance.now();
      let seen = activity;
      let quiet = 0;
      while (quiet < 3 && performance.now() - start < limit) {
        await new Promise(resolve => nativeRaf(() => nativeTimeout(resolve, 0)));
        quiet = activity === seen ? quiet + 1 : 0;
        seen = activity;
      }
      await new Promise(resolve => nativeTimeout(resolve, 60));
      if (activity !== seen && performance.now() - start < limit) return window.__calls.settle(limit - (performance.now() - start));
    },
  };
}

/** Browser entry: loads the library and renders stories. Served as a Vite module. */
const PAGE_MODULE = `
import { LitElement, ReactiveElement, render, html } from 'lit';
import { LyraElement } from '/packages/lyra-ui/src/internal/lyra-element.ts';
import '/.storybook/layer-order.css';
import '/packages/lyra-ui/src/theme.css';
import { setLyraStyle } from '/packages/lyra-ui/src/theme/theme.ts';
window.__calls.instrument({ LitElement, ReactiveElement, LyraElement });
const stories = import.meta.glob('/packages/lyra-ui/src/components/**/*.stories.ts');
const entries = import.meta.glob('/packages/lyra-ui/src/components/lr-*.ts');
setLyraStyle({ look: 'lyra', surface: 'glass', density: 'comfortable', mode: 'light', accent: 'emerald' });
let current;
const slots = { a: document.getElementById('a'), b: document.getElementById('b') };
const deep = function* (root) {
  for (const node of root.querySelectorAll('*')) { yield node; if (node.shadowRoot) yield* deep(node.shadowRoot); }
};
const find = (root, tag) => { for (const node of deep(root)) if (node.localName === tag) return node; return null; };
const visible = node => { const r = node.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.top < innerHeight && r.left < innerWidth && r.bottom > 0 && r.right > 0 && node.checkVisibility(); };
const point = node => { const r = node.getBoundingClientRect(); return [Math.round(Math.max(1, Math.min(innerWidth - 2, r.left + Math.min(r.width / 2, 400)))), Math.round(Math.max(1, Math.min(innerHeight - 2, r.top + Math.min(r.height / 2, 200))))]; };
const copy = value => {
  if (Array.isArray(value)) return value.map(copy);
  if (value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype)
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, copy(v)]));
  return value;
};
let target;
window.__page = {
  async load({ tag, file, story }) {
    await import('/packages/lyra-ui/src/all.ts');
    for (const [name, load] of Object.entries(entries)) if (!name.includes('.test.') && !name.includes('-core.ts')) await load();
    for (const name of ['lr-code-block-core','lr-markdown-core','lr-streaming-text-core','lr-histogram-core'])
      await entries['/packages/lyra-ui/src/components/' + name + '.ts']?.();
    const module = file ? await stories['/' + file]() : {};
    const meta = module.default ?? {};
    const entry = module[story] ?? {};
    current = { tag, meta, story: entry, args: { ...meta.args, ...entry.args } };
  },
  draw(slot) {
    const { tag, meta, story, args } = current;
    const context = { args, globals: { theme: 'light' }, parameters: {}, id: tag, canvasElement: slots[slot] };
    const run = typeof story === 'function' ? story : story.render ?? meta.render;
    let draw = run ? () => run(args, context) : () => { const el = document.createElement(meta.component ?? tag); Object.assign(el, args); return el; };
    for (const decorate of [...[story.decorators ?? []].flat(), ...[meta.decorators ?? []].flat()]) { const inner = draw; draw = () => decorate(inner, context); }
    const result = draw();
    if (result instanceof Node) { if (slots[slot].firstChild) return; slots[slot].append(result); }
    else render(typeof result === 'string' ? html([result]) : result, slots[slot]);
  },
  clear(slot) { const next = document.createElement('div'); next.id = slot; slots[slot].replaceWith(next); slots[slot] = next; },
  pick() { target = find(slots.a, current.tag) ?? find(document.body, current.tag); return Boolean(target); },
  properties() {
    const out = [];
    for (const [name, declaration] of target.constructor.elementProperties) {
      if (typeof name !== 'string' || declaration.state || /^_/.test(name)) continue;
      const value = target[name];
      out.push({ name, type: value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value, declared: declaration.type?.name ?? '', value: typeof value === 'object' || typeof value === 'function' ? undefined : value });
    }
    return out;
  },
  set(name, value) { target[name] = value; },
  same(name) { target[name] = target[name]; },
  equal(name) { target[name] = copy(target[name]); },
  remember(name) { this.kept = target[name]; },
  restore(name) { target[name] = this.kept; },
  size(width) { slots.a.style.width = width; },
  style(mode) { setLyraStyle({ look: 'lyra', surface: 'glass', density: 'comfortable', mode, accent: 'emerald' }); },
  lang(value) { document.documentElement.lang = value; },
  dir(value) { document.documentElement.dir = value; },
  scrollIntoView() { target.scrollIntoView({ block: 'start' }); },
  center() { return visible(target) ? point(target) : null; },
  interactive() {
    const nodes = [target, ...(target.shadowRoot ? deep(target.shadowRoot) : []), ...deep(target)];
    const hit = nodes.find(n => n.matches('button,input:not([type=hidden]),textarea,select,a[href],[tabindex="0"],[role=button],[role=option],[role=tab],[role=slider],[contenteditable=true]') && !n.disabled && visible(n));
    return hit ? point(hit) : null;
  },
  scrollable() {
    const nodes = [target, ...(target.shadowRoot ? deep(target.shadowRoot) : []), ...deep(target)];
    const hit = nodes.find(n => (n.scrollHeight > n.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(n).overflowY) || n.scrollWidth > n.clientWidth + 4 && /auto|scroll/.test(getComputedStyle(n).overflowX)) && visible(n));
    return hit ? { at: point(hit), y: hit.scrollHeight > hit.clientHeight + 4 } : null;
  },
  focusStart() { document.getElementById('before').focus(); },
  editing() { let a = document.activeElement; while (a?.shadowRoot?.activeElement) a = a.shadowRoot.activeElement; return Boolean(a && a.id !== 'before' && (a.localName === 'textarea' || a.isContentEditable || a.localName === 'input' && !/checkbox|radio|range|button|file|color/.test(a.type))); },
  inside() { let a = document.activeElement; return Boolean(a && a !== document.body && a.id !== 'before'); },
};
window.__ready = true;
`;

/* ---------------------------------------------------------------- server */

const requireFrom = createRequire(path.join(repoDir, 'package.json'));

async function serve() {
  const load = file => import(pathToFileURL(path.join(repoDir, file)).href);
  const { createServer } = await import(pathToFileURL(requireFrom.resolve('vite')).href);
  const { sourcePackageExportsPlugin } = await load('.storybook/source-package-exports.js');
  const { sourceShikiWasmPlugin } = await load('.storybook/source-shiki-wasm.js');
  const { lyraMapWorkerPlugin } = await load('packages/lyra-map/src/vite.mjs');
  const statics = {
    '/story-image.svg': '.storybook/story-image.svg',
    '/fixtures/story-image.svg': '.storybook/story-image.svg',
    '/fixtures/sample.pdf': 'packages/lyra-ui/src/components/viewers/pdf-viewer/fixtures/sample.pdf',
    '/fixtures/form.pdf': 'packages/lyra-ui/src/components/viewers/pdf-viewer/fixtures/form.pdf',
    '/fixtures/sample-video.mp4': 'packages/lyra-ui/src/components/media/media-card/fixtures/sample.mp4',
  };
  const server = await createServer({
    configFile: false,
    root: repoDir,
    cacheDir: path.join(outDir, '.vite'),
    logLevel: 'error',
    server: { host: '127.0.0.1', port: 0, hmr: false, watch: null, fs: { allow: [repoDir, outDir] } },
    optimizeDeps: {
      entries: ['packages/lyra-ui/src/components/**/*.stories.ts', 'packages/lyra-ui/src/all.ts', 'packages/lyra-ui/src/components/lr-*.ts'],
      exclude: ['@aceshooting/lyra-ui', '@aceshooting/lyra-map', '@aceshooting/lyra-3d', '@aceshooting/lyra-gen', '@aceshooting/lyra-live', '@aceshooting/lyra-flags', '@aceshooting/lyra-docs'],
    },
    resolve: { dedupe: ['lit', '@lit/reactive-element', 'lit-html', 'lit-element'] },
    plugins: [
      {
        name: 'call-counts-page',
        enforce: 'pre',
        resolveId(id) {
          if (id === '/call-counts-page.js') return id;
          // Without development diagnostics: those run once per element and are not shipped work.
          const module = id === '#lyra-dev-warning' ? 'dev-warning' : id === '#lyra-dev-attributes' ? 'dev-mode-attribute-warning' : null;
          return module ? path.join(uiDir, `src/internal/${module}.production.ts`) : null;
        },
        load: id => (id === '/call-counts-page.js' ? PAGE_MODULE : null),
        configureServer(vite) {
          vite.middlewares.use(async (req, res, next) => {
            const url = req.url.split('?')[0];
            if (statics[url]) return void res.end(fs.readFileSync(path.join(repoDir, statics[url])));
            if (url !== '/calls.html') return next();
            res.setHeader('content-type', 'text/html');
            res.end(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>calls</title>
<style>body{margin:0;padding:12px;font-family:system-ui}#a,#b{position:relative;width:1100px}</style></head><body>
<button id="before">before</button><div id="a"></div><div id="b"></div>
<script type="module" src="/call-counts-page.js"></script></body></html>`);
          });
        },
      },
      sourcePackageExportsPlugin(),
      sourceShikiWasmPlugin(),
      lyraMapWorkerPlugin(),
    ],
  });
  await server.listen();
  return { server, url: `http://127.0.0.1:${server.httpServer.address().port}` };
}

/* ---------------------------------------------------------------- components, stories, values */

function discover() {
  const registrations = JSON.parse(fs.readFileSync(path.join(uiDir, 'registrations.json'), 'utf8'));
  const tags = [...new Set(registrations.entries.map(e => e.tag))].sort();
  const files = fs.globSync('src/components/**/*.stories.ts', { cwd: uiDir }).map(file => {
    const source = fs.readFileSync(path.join(uiDir, file), 'utf8');
    const component = /component:\s*['"](lr-[a-z0-9-]+)['"]/.exec(source)?.[1];
    const parts = source.split(/^export const (\w+)/m);
    const stories = [];
    for (let i = 1; i < parts.length; i += 2) stories.push({ name: parts[i], body: parts[i + 1] });
    return { file: `packages/lyra-ui/${file}`, source, component, stories };
  });
  const rank = (story, tag) => (story.body.includes(`<${tag}`) ? 100 : 0) + (/^(Default|Basic|Playground|Overview)$/.test(story.name) ? 10 : 0) - (/Narrow|Empty|Error|Loading|Disabled/.test(story.name) ? 20 : 0);
  return tags.map(tag => {
    const own = files.filter(f => f.component === tag);
    const candidates = own.length ? own : files.filter(f => f.source.includes(`<${tag}`)).slice(0, 1);
    let best = null;
    for (const file of candidates)
      for (const story of file.stories) {
        const score = rank(story, tag);
        if (!best || score > best.score) best = { score, file: file.file, story: story.name };
      }
    const story = storyOverrides.get(tag) ?? best?.story ?? null;
    return { tag, file: best?.file ?? null, story };
  });
}

function propertyTypes() {
  const manifest = JSON.parse(fs.readFileSync(path.join(uiDir, 'custom-elements.json'), 'utf8'));
  const types = new Map();
  for (const module of manifest.modules)
    for (const declaration of module.declarations ?? [])
      if (declaration.tagName)
        types.set(declaration.tagName, new Map((declaration.members ?? []).filter(m => m.kind === 'field').map(m => [m.name, m.type?.text ?? ''])));
  return types;
}

const SKIP = /^(locale|strings|name|autofocus|dir|lang|title|id)$|src|href|url|icon|worker|download|target|accept|pattern|filename|autocomplete|inputmode/i;

/** A different valid value for a property of simple type, or undefined. */
function otherValue(property, typeText = '') {
  if (SKIP.test(property.name) || typeText.includes('=>')) return undefined;
  if (property.type === 'boolean') return !property.value;
  const literals = [...typeText.matchAll(/['"]([^'"]+)['"]/g)].map(m => m[1]);
  if (literals.length) return literals.find(l => l !== property.value);
  if (property.type === 'number') return property.value + 1;
  if (property.type === 'string') return /date|value|time|color|country|currency|zone|selected|active|key/i.test(property.name) && !property.value ? undefined : `${property.value}x`;
  if (property.type === 'undefined' || property.type === 'null') {
    if (/\bboolean\b/.test(typeText) || property.declared === 'Boolean') return true;
    if (/\bnumber\b/.test(typeText) || property.declared === 'Number') return 3;
    if (/label|heading|hint|text|description|placeholder/i.test(property.name)) return 'Changed';
  }
  return undefined;
}

/* ---------------------------------------------------------------- one component */

async function countComponent(browser, url, spec, types) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(String(error.message).slice(0, 300)));
  page.on('dialog', dialog => dialog.dismiss().catch(() => {}));
  const actions = {};
  try {
    await page.addInitScript(installCounters);
    // A clicked story link must not replace the page under test.
    await page.route('**/*', route => (route.request().isNavigationRequest() && route.request().frame() === page.mainFrame() && !route.request().url().endsWith('/calls.html') ? route.fulfill({ status: 204 }) : route.fallback()));
    await page.goto(`${url}/calls.html`);
    await page.waitForFunction(() => window.__ready, null, { timeout: 120_000 });
    await page.evaluate(s => window.__page.load(s), spec);
    const cdp = await context.newCDPSession(page);
    await cdp.send('Profiler.enable');
    await cdp.send('Performance.enable');
    await cdp.send('Profiler.startPreciseCoverage', { callCount: true, detailed: true, allowTriggeredUpdates: false });
    const metrics = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m => [m.name, m.value]));
    const settle = limit => page.evaluate(l => window.__calls.settle(l), limit ?? 1500);
    const act = async (name, run, limit) => {
      await page.evaluate(() => window.__calls.begin());
      const before = await metrics();
      await cdp.send('Profiler.takePreciseCoverage');
      try { await run(); } catch (error) { errors.push(`${name}: ${String(error.message).slice(0, 200)}`); }
      await settle(limit);
      const coverage = await cdp.send('Profiler.takePreciseCoverage');
      const after = await metrics();
      const log = await page.evaluate(() => window.__calls.end());
      const calls = [];
      for (const script of coverage.result) {
        const at = script.url.indexOf('/packages/');
        if (at < 0 || script.url.includes('/node_modules/') || script.url.includes('.stories.')) continue;
        for (const fn of script.functions) {
          const { count, startOffset, endOffset } = fn.ranges[0];
          if (count > 0 && startOffset > 0) calls.push([script.url.slice(at + 1).replace(/\?.*$/, ''), fn.functionName, startOffset, count, endOffset - startOffset]);
        }
      }
      calls.sort((a, b) => b[3] - a[3]);
      actions[name] = { layouts: after.LayoutCount - before.LayoutCount, styles: after.RecalcStyleCount - before.RecalcStyleCount, ...log, calls };
    };
    const call = (method, ...args) => page.evaluate(([m, a]) => window.__page[m](...a), [method, args]);

    await act('mount 1', () => call('draw', 'a'), 4000);
    await act('mount 2', () => call('draw', 'b'), 3000);
    await act('unmount 2', () => call('clear', 'b'));
    if (!(await call('pick'))) throw new Error('component not found in its story');
    await page.waitForTimeout(400);
    await act('idle 1 s', () => page.waitForTimeout(1000));
    await act('parent re-render', () => call('draw', 'a'));
    await call('pick');

    const properties = await call('properties');
    const known = types.get(spec.tag) ?? new Map();
    let used = 0;
    for (const property of properties) {
      const value = otherValue(property, known.get(property.name));
      if (value === undefined || used >= maxProps) continue;
      used += 1;
      await call('remember', property.name);
      await act(`set ${property.name}`, () => call('set', property.name, value), 1000);
      if (property.name === 'open' && value === true) {
        const at = await call('center');
        await act('open: arrow keys', async () => { for (const key of ['ArrowDown', 'ArrowDown', 'ArrowUp']) await page.keyboard.press(key); });
        if (at) await act('open: pointer move', async () => { await page.mouse.move(at[0], at[1]); await page.mouse.move(at[0] + 20, at[1] + 20); });
      }
      if (property.name === 'open') await act('restore open', () => call('restore', 'open'), 1000);
      else { await call('restore', property.name); await settle(600); }
    }
    for (const property of properties) {
      if (SKIP.test(property.name) && property.name !== 'strings') continue;
      await act(`same ${property.name}`, () => call('same', property.name), 300);
      if (actions[`same ${property.name}`].updates.length === 0 && actions[`same ${property.name}`].reads.length === 0) delete actions[`same ${property.name}`];
      if (property.type === 'array' || property.type === 'object') await act(`equal ${property.name}`, () => call('equal', property.name), 800);
    }

    await call('scrollIntoView');
    await page.mouse.move(1, 1);
    await settle();
    const center = await call('center');
    if (center) {
      await act('pointer in', () => page.mouse.move(center[0], center[1]));
      await act('pointer move x4', async () => { for (let i = 1; i <= 4; i++) await page.mouse.move(center[0] + i * 3, center[1] + i); });
      await act('pointer out', () => page.mouse.move(1, 1));
      const hit = await call('interactive');
      if (hit) {
        await page.mouse.move(hit[0], hit[1]);
        await settle();
        await act('click', () => page.mouse.click(hit[0], hit[1]));
        await act('escape', () => page.keyboard.press('Escape'));
      }
    }
    await call('focusStart');
    await settle();
    await act('tab in', () => page.keyboard.press('Tab'));
    if (await call('inside')) {
      for (const key of ['ArrowDown', 'ArrowRight', 'End']) await act(key, () => page.keyboard.press(key));
      if (await call('editing')) await act('type abcde', async () => { for (const key of 'abcde') await page.keyboard.press(key); });
      await act('escape 2', () => page.keyboard.press('Escape'));
      await act('blur', () => call('focusStart'));
    }
    const area = await call('scrollable');
    if (area) {
      await page.mouse.move(area.at[0], area.at[1]);
      await settle();
      await act('wheel x3', async () => { for (let i = 0; i < 3; i++) { await page.mouse.wheel(area.y ? 0 : 60, area.y ? 60 : 0); await page.waitForTimeout(50); } });
    }
    await act('resize', () => call('size', '700px'));
    await act('theme', () => call('style', 'dark'));
    await act('lang fr', () => call('lang', 'fr'));
    await act('dir rtl', () => call('dir', 'rtl'));
    await act('remove', () => call('clear', 'a'));
    await act('idle after removal', () => page.waitForTimeout(500));
  } catch (error) {
    errors.push(`fatal: ${String(error.message).slice(0, 400)}`);
  } finally {
    await context.close();
  }
  return { ...spec, errors: [...new Set(errors)], actions };
}

/* ---------------------------------------------------------------- source positions */

function positionMapper(url) {
  const nested = createRequire(requireFrom.resolve('vite'));
  let tracing;
  try { tracing = nested('@jridgewell/trace-mapping'); } catch {
    const pnpm = path.join(repoDir, 'node_modules/.pnpm');
    const found = fs.readdirSync(pnpm).find(name => name.startsWith('@jridgewell+trace-mapping@'));
    tracing = createRequire(path.join(pnpm, found, 'node_modules/@jridgewell/trace-mapping/package.json'))('@jridgewell/trace-mapping');
  }
  const files = new Map();
  const load = async file => {
    const code = await (await fetch(`${url}/${file}`, { headers: { accept: '*/*' } })).text();
    const encoded = /sourceMappingURL=data:application\/json;(?:charset=[^;]+;)?base64,([A-Za-z0-9+/=]+)/.exec(code)?.[1];
    const lines = [0];
    for (let i = code.indexOf('\n'); i >= 0; i = code.indexOf('\n', i + 1)) lines.push(i + 1);
    return { map: encoded ? new tracing.TraceMap(Buffer.from(encoded, 'base64').toString()) : null, lines };
  };
  const get = file => files.get(file) ?? files.set(file, load(file)).get(file);
  const short = file => file.replace(/^packages\/lyra-ui\/src\//, '');
  const original = (info, line, column) => (info.map ? tracing.originalPositionFor(info.map, { line, column }).line ?? line : line);
  return {
    async offset(file, offset) {
      const info = await get(file);
      let low = 0;
      let high = info.lines.length - 1;
      while (low < high) { const mid = (low + high + 1) >> 1; if (info.lines[mid] <= offset) low = mid; else high = mid - 1; }
      return `${short(file)}:${original(info, low + 1, offset - info.lines[low])}`;
    },
    async frame(text) {
      const [, name, file, line, column] = /^(.*)\|(.*):(\d+):(\d+)$/.exec(text);
      return `${name} ${short(file)}:${original(await get(file), Number(line), Number(column) - 1)}`;
    },
  };
}

async function resolvePositions(result, mapper) {
  const frames = async list => Promise.all(list.map(text => mapper.frame(text)));
  for (const action of Object.values(result.actions)) {
    const calls = new Map();
    for (const [file, name, offset, count, length] of action.calls) {
      const key = `${name || '(anonymous)'} ${await mapper.offset(file, offset)}`;
      calls.set(key, [(calls.get(key)?.[0] ?? 0) + count, length]);
    }
    action.calls = Object.fromEntries(calls);
    for (const read of action.reads) read[3] = await frames(read[3]);
    for (const update of action.updates) if (update.cause) update.cause.from = await frames(update.cause.from);
    for (const kind of ['listeners', 'dispatched', 'other', 'timers', 'intl', 'callbacks', 'observers', 'observes'])
      if (action[kind]) {
        action[kind] = Object.values(action[kind]);
        for (const entry of action[kind]) entry.from = await frames(entry.from);
      }
    for (const entry of Object.values(action.localize)) {
      const from = {};
      for (const [text, count] of Object.entries(entry.from)) from[text ? await mapper.frame(text) : ''] = count;
      entry.from = from;
    }
  }
}

/* ---------------------------------------------------------------- summary */

/** Groups the raw records by cause, so one shared helper is one line with all its components. */
function summarize() {
  const groups = new Map();
  // Class names and the base-class plumbing would split one cause over many lines.
  const tidy = text => text.replace(/\b(?:new )?Lyra\w+\./g, '').replace(/\bObject\./g, '')
    .replace(/(?:requestUpdate|update) (?:internal\/lyra-element|components\/[^ ]*\.class)\.ts:\d+ < /g, '');
  const note = (kind, rawCause, tag, action, count, needed) => {
    const cause = tidy(rawCause);
    const key = `${kind}\t${cause}`;
    const group = groups.get(key) ?? groups.set(key, { kind, cause, tags: new Set(), extra: 0, worst: null }).get(key);
    group.tags.add(tag);
    group.extra += count - needed;
    if (!group.worst || count - needed > group.worst.count - group.worst.needed) group.worst = { tag, action, count, needed };
  };
  for (const file of fs.readdirSync(outDir).filter(f => /^lr-.*\.json$/.test(f))) {
    const { tag, actions } = JSON.parse(fs.readFileSync(path.join(outDir, file), 'utf8'));
    for (const [name, action] of Object.entries(actions)) {
      const seen = new Map();
      for (const update of action.updates) {
        const times = (seen.get(update.el) ?? 0) + 1;
        seen.set(update.el, times);
        const where = `${update.cause?.phase.replace(/#\d+/, '') ?? ''} | ${update.cause?.from.slice(0, 5).join(' < ') ?? 'first'} | ${update.el.replace(/#\d+/, '').split('>').at(-1)} [${update.props}]`;
        if (/^(set|restore|mount|open|equal|parent|resize|theme|lang|dir)/.test(name) && times > 1) note('update again', where, tag, name, times, 1);
        if (/^same/.test(name)) note('same value updates', where, tag, name, 1, 0);
        if (name.startsWith('idle')) note('idle update', where, tag, name, 1, 0);
        if (update.props.length && update.props.every(p => p.includes('='))) note('same content, new identity', where, tag, name, 1, 0);
      }
      const reads = new Map();
      for (const [api, element, frame, from] of action.reads) {
        const key = `${api} ${element} ${frame}`;
        const list = reads.get(key) ?? reads.set(key, []).get(key);
        list.push(from);
      }
      for (const [key, list] of reads)
        if (list.length > 1) note('read again in one frame', `${key.split(' ')[0]} | ${[...new Set(list.map(f => f.slice(0, 2).join(' < ')))].slice(0, 3).join(' || ')}`, tag, name, list.length, 1);
      const updates = action.updates.reduce((m, u) => m.set(u.el, (m.get(u.el) ?? 0) + 1), new Map());
      for (const [id, entry] of Object.entries(action.localize)) {
        const allowed = updates.get(id.split(' ')[0]) ?? 1;
        if (entry.count > allowed) note('message again', `${id.split(' ')[1]} | ${Object.keys(entry.from).slice(0, 3).join(' || ')}`, tag, name, entry.count, allowed);
      }
      for (const entry of action.intl ?? []) if (name !== 'mount 1') note('formatter built', `${entry.key} | ${entry.from.slice(0, 3).join(' < ')}`, tag, name, entry.count, 0);
      if (name === 'mount 2') {
        for (const entry of action.listeners ?? []) if (/window|document/.test(entry.key)) note('global listener per instance', `${entry.key} | ${entry.from.slice(0, 3).join(' < ')}`, tag, name, entry.count, 0);
        for (const entry of action.observers ?? []) note('observer per instance', `${entry.key} | ${entry.from.slice(0, 3).join(' < ')}`, tag, name, entry.count, 0);
      }
      if (name.startsWith('idle')) for (const entry of action.timers ?? []) note('idle timer', `${entry.key} | ${entry.from.slice(0, 3).join(' < ')}`, tag, name, entry.count, 0);
    }
  }
  const lines = [...groups.values()].sort((a, b) => b.tags.size - a.tags.size || b.extra - a.extra);
  for (const g of lines) console.log(`${g.kind}\t${g.tags.size}\t${g.extra}\t${g.worst.tag} / ${g.worst.action}: ${g.worst.count} for ${g.worst.needed}\t${g.cause}\t${[...g.tags].slice(0, 6).join(' ')}`);
}

/* ---------------------------------------------------------------- main */

if (process.argv.includes('--summarize')) {
  summarize();
} else {
  fs.mkdirSync(outDir, { recursive: true });
  const { chromium } = requireFrom('playwright');
  const { server, url } = await serve();
  const mapper = positionMapper(url);
  const types = propertyTypes();
  let queue = discover().filter(spec => only.length === 0 || only.includes(spec.tag));
  if (process.argv.includes('--resume')) queue = queue.filter(spec => !fs.existsSync(path.join(outDir, `${spec.tag}.json`)));
  // One throwaway page lets Vite finish discovering dependencies before counts are taken.
  {
    const browser = await chromium.launch();
    const page = await browser.newPage();
    await page.addInitScript(installCounters);
    for (let i = 0; i < 3; i++) {
      await page.goto(`${url}/calls.html`);
      await page.waitForFunction(() => window.__ready, null, { timeout: 180_000 });
      await page.evaluate(s => window.__page.load(s), queue[0]).catch(error => console.log(`warm-up: ${error.message.split('\n')[0]}`));
      await page.waitForTimeout(3000);
    }
    await browser.close();
  }
  const total = queue.length;
  let done = 0;
  await Promise.all(Array.from({ length: Math.min(workers, total) }, async () => {
    const browser = await chromium.launch();
    for (let spec = queue.shift(); spec; spec = queue.shift()) {
      const result = await countComponent(browser, url, spec, types);
      await resolvePositions(result, mapper);
      fs.writeFileSync(path.join(outDir, `${spec.tag}.json`), JSON.stringify(result));
      console.log(`${++done}/${total} ${spec.tag} ${spec.story ?? '(bare)'} actions=${Object.keys(result.actions).length}${result.errors.length ? ` errors=${JSON.stringify(result.errors.slice(0, 3))}` : ''}`);
    }
    await browser.close();
  }));
  await server.close();
}
