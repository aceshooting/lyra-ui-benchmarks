import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  COMP_DIR,
  LYRA_UI_DIR,
  NODE_BUILTINS,
  createWorkspaceResolverPlugin,
  loadEsbuild,
  loadPlaywright,
  readInstalledVersions,
} from './lib/resolve.mjs';
import { RUNTIME_SCENARIOS } from './src/registry.mjs';

const esbuild = loadEsbuild();
const workspacePlugin = createWorkspaceResolverPlugin(NODE_BUILTINS);

const DIST_DIR = path.join(COMP_DIR, '.dist-bench');
const MB = 1024 * 1024;
const KB = 1024;

function getArg(flag, fallback) {
  const idx = process.argv.indexOf(flag);
  return idx >= 0 && process.argv[idx + 1] ? process.argv[idx + 1] : fallback;
}

function round(v, digits = 2) {
  const f = 10 ** digits;
  return Math.round((Number(v) || 0) * f) / f;
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function slugify(id) {
  return id.replace(/[^a-z0-9]+/gi, '_');
}

function metricsMap(list) {
  const m = Object.create(null);
  for (const item of list) m[item.name] = item.value;
  return m;
}

async function collectGc(cdp, passes = 2) {
  for (let i = 0; i < passes; i++) {
    await cdp.send('HeapProfiler.collectGarbage');
    if (i + 1 < passes) await sleep(35);
  }
}

async function getMetrics(cdp) {
  const res = await cdp.send('Performance.getMetrics');
  return metricsMap(res.metrics);
}

function withTimeout(promise, ms, labelText) {
  let timer;
  const tp = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`Timeout after ${ms}ms in ${labelText}`)), ms);
  });
  return Promise.race([promise, tp]).finally(() => clearTimeout(timer));
}

async function buildCssAsset(srcPath, destName) {
  const res = await esbuild.build({
    stdin: {
      contents: `@import ${JSON.stringify(srcPath)};`,
      resolveDir: COMP_DIR,
      loader: 'css',
      sourcefile: destName,
    },
    bundle: true,
    minify: true,
    outfile: path.join(DIST_DIR, 'assets', destName),
    loader: {
      '.woff': 'dataurl',
      '.woff2': 'dataurl',
      '.ttf': 'dataurl',
      '.svg': 'dataurl',
      '.png': 'dataurl',
    },
    logLevel: 'silent',
  });
  return res;
}

async function buildAllScenarios(scenarios) {
  fs.rmSync(DIST_DIR, { recursive: true, force: true });
  fs.mkdirSync(path.join(DIST_DIR, 'assets'), { recursive: true });
  fs.mkdirSync(path.join(DIST_DIR, 'scenarios'), { recursive: true });

  // Pre-build shared CSS assets
  const cssMap = [
    [path.join(LYRA_UI_DIR, 'dist/theme.css'), 'lyra-theme.css'],
    [path.join(LYRA_UI_DIR, 'dist/theme-core.css'), 'lyra-theme-core.css'],
    [path.join(COMP_DIR, 'node_modules/@shoelace-style/shoelace/dist/themes/light.css'), 'shoelace-light.css'],
    [path.join(COMP_DIR, 'node_modules/@awesome.me/webawesome/dist/styles/themes/default.css'), 'wa-default.css'],
    [path.join(COMP_DIR, 'node_modules/uplot/dist/uPlot.min.css'), 'uplot.min.css'],
  ];
  await Promise.all(cssMap.map(([src, dest]) => buildCssAsset(src, dest)));

  // Build each scenario as an isolated production ESM module
  const built = [];
  for (const s of scenarios) {
    const slug = slugify(s.id);
    const outFile = path.join(DIST_DIR, 'scenarios', `${slug}.js`);
    try {
      await esbuild.build({
        stdin: {
          contents: s.entryCode,
          resolveDir: COMP_DIR,
          loader: 'js',
          sourcefile: `${slug}.entry.js`,
        },
        bundle: true,
        format: 'esm',
        platform: 'browser',
        target: 'es2022',
        minify: true,
        treeShaking: true,
        outfile: outFile,
        conditions: ['module', 'browser', 'production'],
        define: { 'process.env.NODE_ENV': '"production"' },
        external: NODE_BUILTINS,
        plugins: [workspacePlugin],
        logLevel: 'silent',
      });
      built.push({ ...s, slug, bundleUrl: `/scenarios/${slug}.js`, buildError: null });
    } catch (err) {
      built.push({ ...s, slug, bundleUrl: null, buildError: String(err?.message ?? err) });
    }
  }
  return built;
}

function renderBenchHtml(cssLinks) {
  const links = (cssLinks ?? []).map(href => `<link rel="stylesheet" href="${href}">`).join('\n    ');
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Competitor Benchmark Runner</title>
    ${links}
    <style>
      *, *::before, *::after { box-sizing: border-box; }
      body { margin: 0; padding: 16px; font-family: system-ui, -apple-system, sans-serif; background: #fff; color: #111; }
      #stage { width: 1280px; min-height: 600px; position: relative; }
    </style>
  </head>
  <body>
    <main id="stage"></main>
    <script type="module">
      const stage = document.getElementById('stage');
      let activeScenario = null;
      let activeCtx = {};
      window.__COMP_BENCH__ = {
        async load(bundleUrl) {
          const t0 = performance.now();
          const mod = await import(bundleUrl);
          activeScenario = mod.scenario;
          return { importMs: Number((performance.now() - t0).toFixed(2)) };
        },
        async mount() {
          activeCtx = {};
          return activeScenario.mount(activeCtx, stage);
        },
        async stress() {
          return activeScenario.stress(activeCtx, stage);
        },
        async present() {
          await activeScenario.present?.(activeCtx);
        },
        async teardown() {
          if (activeScenario?.teardown) {
            await activeScenario.teardown(activeCtx, stage);
          } else {
            stage.innerHTML = '';
          }
          activeCtx = {};
        },
      };
    </script>
  </body>
</html>`;
}

function startStaticServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const parsed = new URL(req.url, 'http://127.0.0.1');
      if (parsed.pathname === '/bench.html') {
        const cssParam = parsed.searchParams.get('css') || '';
        const cssLinks = cssParam ? cssParam.split(',').filter(Boolean) : [];
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
        res.end(renderBenchHtml(cssLinks));
        return;
      }
      if (parsed.pathname === '/favicon.ico') {
        res.writeHead(204);
        res.end();
        return;
      }
      const rel = parsed.pathname.replace(/^\/+/, '');
      const full = path.resolve(DIST_DIR, rel);
      if (!full.startsWith(DIST_DIR) || !fs.existsSync(full) || !fs.statSync(full).isFile()) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = path.extname(full);
      const mime =
        ext === '.js' ? 'application/javascript; charset=utf-8'
          : ext === '.css' ? 'text/css; charset=utf-8'
          : 'application/octet-stream';
      res.writeHead(200, { 'content-type': mime, 'cache-control': 'no-store' });
      fs.createReadStream(full).pipe(res);
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, url: `http://127.0.0.1:${addr.port}` });
    });
  });
}

const screenshotDir = getArg('--screenshots', '');

async function runOneScenario(browser, baseUrl, meta, timeoutMs) {
  if (meta.buildError) {
    return {
      id: meta.id,
      category: meta.category,
      workload: meta.workload,
      library: meta.library,
      label: meta.label,
      fatalError: `buildError: ${meta.buildError}`,
      errors: [],
    };
  }

  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    reducedMotion: meta.reducedMotion ? 'reduce' : 'no-preference',
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', err => errors.push(`pageerror: ${String(err?.message ?? err)}`));
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
  });

  const cdp = await context.newCDPSession(page);
  await cdp.send('Performance.enable');
  await cdp.send('HeapProfiler.enable');

  let pollTimer = null;
  try {
    const cssQuery = (meta.cssLinks ?? []).join(',');
    await page.goto(`${baseUrl}/bench.html?css=${encodeURIComponent(cssQuery)}`, { waitUntil: 'load' });
    await collectGc(cdp, 2);
    const mPreImport = await getMetrics(cdp);

    // Phase 1: Cold production ESM import
    const imp = await withTimeout(
      page.evaluate(url => window.__COMP_BENCH__.load(url), meta.bundleUrl),
      timeoutMs,
      `${meta.id}:import`,
    );
    await collectGc(cdp, 2);
    const mBefore = await getMetrics(cdp);

    const heapPreImportMb = round((mPreImport.JSHeapUsedSize || 0) / MB);
    const heapBeforeMb = round((mBefore.JSHeapUsedSize || 0) / MB);
    const moduleHeapMb = round(((mBefore.JSHeapUsedSize || 0) - (mPreImport.JSHeapUsedSize || 0)) / MB);
    const nodesBefore = Math.round(mBefore.Nodes || 0);
    const listenersBefore = Math.round(mBefore.JSEventListeners || 0);

    let peakHeapBytes = mBefore.JSHeapUsedSize || 0;
    let peakNodes = nodesBefore;
    let peakListeners = listenersBefore;
    const recordPeak = m => {
      if ((m.JSHeapUsedSize || 0) > peakHeapBytes) peakHeapBytes = m.JSHeapUsedSize;
      if ((m.Nodes || 0) > peakNodes) peakNodes = Math.round(m.Nodes);
      if ((m.JSEventListeners || 0) > peakListeners) peakListeners = Math.round(m.JSEventListeners);
    };

    // Phase 2: Mount
    const mountRes = await withTimeout(
      page.evaluate(() => window.__COMP_BENCH__.mount()),
      timeoutMs,
      `${meta.id}:mount`,
    );
    const mAfterMount = await getMetrics(cdp);
    recordPeak(mAfterMount);
    // Only to check that the libraries show the same thing: the picture is taken between the measured phases.
    if (screenshotDir) {
      await page.evaluate(() => window.__COMP_BENCH__.present());
      await page.screenshot({ path: path.join(screenshotDir, `${slugify(meta.id)}.png`) });
    }

    // Phase 3: Stress workload with 200ms peak sampling
    let polling = false;
    pollTimer = setInterval(async () => {
      if (polling) return;
      polling = true;
      try {
        recordPeak(await getMetrics(cdp));
      } catch {
        // page closed
      } finally {
        polling = false;
      }
    }, 200);

    const stressRes = await withTimeout(
      page.evaluate(() => window.__COMP_BENCH__.stress()),
      timeoutMs,
      `${meta.id}:stress`,
    );
    clearInterval(pollTimer);
    pollTimer = null;

    const mAfterStress = await getMetrics(cdp);
    recordPeak(mAfterStress);

    // Phase 4: Teardown + GC (Cycle 1)
    await withTimeout(
      page.evaluate(() => window.__COMP_BENCH__.teardown()),
      timeoutMs,
      `${meta.id}:teardown`,
    );
    await collectGc(cdp, 2);
    let mAfterGc = await getMetrics(cdp);
    if ((mAfterGc.JSHeapUsedSize || 0) - (mBefore.JSHeapUsedSize || 0) > 256 * KB) {
      await sleep(60);
      await collectGc(cdp, 2);
      mAfterGc = await getMetrics(cdp);
    }

    // Phase 5: Cycle 2 clean mount + teardown + GC (isolates true per-lifecycle retention from one-time caches)
    await withTimeout(
      page.evaluate(() => window.__COMP_BENCH__.mount()),
      timeoutMs,
      `${meta.id}:cycle2-mount`,
    );
    await withTimeout(
      page.evaluate(() => window.__COMP_BENCH__.teardown()),
      timeoutMs,
      `${meta.id}:cycle2-teardown`,
    );
    await collectGc(cdp, 2);
    let mAfterCycle2Gc = await getMetrics(cdp);
    if ((mAfterCycle2Gc.JSHeapUsedSize || 0) - (mAfterGc.JSHeapUsedSize || 0) > 256 * KB) {
      await sleep(60);
      await collectGc(cdp, 2);
      mAfterCycle2Gc = await getMetrics(cdp);
    }

    const heapPeakMb = round(peakHeapBytes / MB);
    const peakInstanceMb = round((peakHeapBytes - (mBefore.JSHeapUsedSize || 0)) / MB);
    const heapAfterGcMb = round((mAfterGc.JSHeapUsedSize || 0) / MB);
    const firstCycleRetainedMb = round(((mAfterGc.JSHeapUsedSize || 0) - (mBefore.JSHeapUsedSize || 0)) / MB, 3);
    const retainedMb = round(((mAfterCycle2Gc.JSHeapUsedSize || 0) - (mAfterGc.JSHeapUsedSize || 0)) / MB, 3);

    const scriptDurationMs = round(((mAfterStress.ScriptDuration || 0) - (mBefore.ScriptDuration || 0)) * 1000);
    const layoutDurationMs = round(((mAfterStress.LayoutDuration || 0) - (mBefore.LayoutDuration || 0)) * 1000);
    const recalcStyleDurationMs = round(((mAfterStress.RecalcStyleDuration || 0) - (mBefore.RecalcStyleDuration || 0)) * 1000);
    const taskDurationMs = round(((mAfterStress.TaskDuration || 0) - (mBefore.TaskDuration || 0)) * 1000);
    const layoutCount = Math.round((mAfterStress.LayoutCount || 0) - (mBefore.LayoutCount || 0));
    const recalcStyleCount = Math.round((mAfterStress.RecalcStyleCount || 0) - (mBefore.RecalcStyleCount || 0));

    return {
      id: meta.id,
      category: meta.category,
      workload: meta.workload,
      library: meta.library,
      label: meta.label,
      timedOut: false,
      importMs: imp.importMs,
      mountMs: mountRes.mountMs,
      stressMs: stressRes.stressMs,
      totalMs: round(imp.importMs + mountRes.mountMs + stressRes.stressMs),
      taskDurationMs,
      scriptDurationMs,
      layoutDurationMs,
      recalcStyleDurationMs,
      layoutCount,
      recalcStyleCount,
      frames: stressRes.frames,
      heapPreImportMb,
      moduleHeapMb,
      heapBeforeMb,
      heapPeakMb,
      peakInstanceMb,
      heapAfterGcMb,
      firstCycleRetainedMb,
      retainedMb,
      nodesBefore,
      nodesPeak: peakNodes,
      nodesAfterGc: Math.round(mAfterCycle2Gc.Nodes || 0),
      nodesRetained: Math.round(mAfterCycle2Gc.Nodes || 0) - Math.round(mAfterGc.Nodes || 0),
      listenersPeak: peakListeners,
      listenersRetained: Math.round(mAfterCycle2Gc.JSEventListeners || 0) - Math.round(mAfterGc.JSEventListeners || 0),
      mountMeta: mountRes.meta ?? {},
      stressDetails: stressRes.details ?? {},
      errors,
    };
  } catch (err) {
    if (pollTimer) clearInterval(pollTimer);
    return {
      id: meta.id,
      category: meta.category,
      workload: meta.workload,
      library: meta.library,
      label: meta.label,
      timedOut: String(err?.message ?? err).includes('Timeout'),
      fatalError: String(err?.message ?? err),
      errors,
    };
  } finally {
    if (pollTimer) clearInterval(pollTimer);
    await cdp.detach().catch(() => {});
    await page.close().catch(() => {});
    await context.close().catch(() => {});
  }
}

const median = values => {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return round(sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2, 3);
};

const SPREAD_FIELDS = ['importMs', 'mountMs', 'stressMs', 'taskDurationMs', 'scriptDurationMs', 'peakInstanceMb'];

/** Median of every numeric field over all runs, plus the min and max of the headline fields. */
function summarizeRuns(samples) {
  const failed = samples.find(sample => sample.fatalError);
  if (failed) return { ...failed, runs: samples.length };
  const [first] = samples;
  const summary = { ...first, runs: samples.length, errors: samples.flatMap(sample => sample.errors) };
  for (const [key, value] of Object.entries(first)) {
    if (typeof value === 'number') summary[key] = median(samples.map(sample => sample[key]));
  }
  if (first.frames) {
    summary.frames = Object.fromEntries(Object.entries(first.frames).map(([key, value]) =>
      [key, typeof value === 'number' ? median(samples.map(sample => sample.frames[key])) : value]));
  }
  summary.spread = Object.fromEntries(SPREAD_FIELDS.map(key => {
    const values = samples.map(sample => sample[key]);
    return [key, [Math.min(...values), Math.max(...values)]];
  }));
  return summary;
}

/** Seeded Fisher-Yates, so no library always runs first or last and a run order can be repeated. */
function shuffled(items, seed) {
  const out = [...items];
  let state = seed >>> 0;
  for (let i = out.length - 1; i > 0; i--) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const j = Math.floor((state / 2 ** 32) * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** `software` rasterizes on the CPU and works everywhere; `gpu` needs a host GPU. */
const GRAPHICS = {
  software: { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
  gpu: { channel: 'chromium', args: ['--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] },
};

async function readRenderer(browser) {
  const page = await browser.newPage();
  const renderer = await page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2');
    const info = gl?.getExtension('WEBGL_debug_renderer_info');
    return info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'unavailable';
  });
  await page.close();
  return renderer;
}

export async function runRuntimeBenchmarks({
  categoryFilter = 'all',
  timeoutMs = 120000,
  runs = Math.max(1, Math.trunc(Number(getArg('--runs', '5'))) || 5),
  graphics = getArg('--graphics', 'software'),
} = {}) {
  if (!Object.hasOwn(GRAPHICS, graphics)) throw new Error(`--graphics must be one of: ${Object.keys(GRAPHICS).join(', ')}`);
  const selected =
    categoryFilter === 'all'
      ? RUNTIME_SCENARIOS
      : RUNTIME_SCENARIOS.filter(s => categoryFilter.split(',').some(f => s.category === f || s.workload === f || s.id.includes(f)));

  console.log(`\n=== Building ${selected.length} isolated production ESM scenario bundles ===`);
  const built = await buildAllScenarios(selected);
  const buildErrors = built.filter(b => b.buildError);
  if (buildErrors.length > 0) {
    console.warn(`  [WARN] ${buildErrors.length} scenario(s) failed esbuild:`);
    for (const b of buildErrors) console.warn(`    ${b.id}: ${b.buildError}`);
  }

  const { server, url } = await startStaticServer();
  const chromium = await loadPlaywright();
  const browser = await chromium.launch({
    headless: true,
    ...GRAPHICS[graphics],
  });
  const browserVersion = browser.version();
  const renderer = await readRenderer(browser);
  if (graphics === 'gpu' && /swiftshader|llvmpipe|unavailable/i.test(renderer)) {
    await browser.close();
    server.close();
    throw new Error(`--graphics gpu found no hardware renderer (${renderer})`);
  }

  const samples = new Map(built.map(meta => [meta.id, []]));
  try {
    console.log(`\n=== Running ${built.length} CDP Chromium runtime scenarios × ${runs} (${graphics}: ${renderer}) ===`);
    for (let run = 1; run <= runs; run++) {
      for (const meta of shuffled(built, run)) {
        process.stdout.write(`  ${run}/${runs} ${meta.id.padEnd(46)} ... `);
        const r = await runOneScenario(browser, url, meta, timeoutMs);
        samples.get(meta.id).push(r);
        console.log(r.fatalError
          ? `FAILED: ${r.fatalError}`
          : `imp=${r.importMs}ms mnt=${r.mountMs}ms str=${r.stressMs}ms task=${r.taskDurationMs}ms ` +
            `p95=${r.frames?.p95Ms ?? 0}ms peak=${r.heapPeakMb}MB${r.errors.length ? ` [err:${r.errors.length}]` : ''}`);
      }
    }
  } finally {
    await browser.close();
    await new Promise(resolve => server.close(resolve));
    fs.rmSync(DIST_DIR, { recursive: true, force: true });
  }

  return {
    timestamp: new Date().toISOString(),
    versions: readInstalledVersions(),
    categoryFilter,
    runs,
    graphics,
    renderer,
    browserVersion,
    scenarios: built.map(meta => summarizeRuns(samples.get(meta.id))),
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const categoryFilter = getArg('--category', 'all');
  const timeoutMs = Number(getArg('--timeout-ms', '120000')) || 120000;
  const out = await runRuntimeBenchmarks({ categoryFilter, timeoutMs });
  const outPath = path.join(COMP_DIR, 'runtime-results.json');
  fs.writeFileSync(outPath, JSON.stringify(out, null, 2));
  console.log(`\nSaved -> ${outPath}`);
}
